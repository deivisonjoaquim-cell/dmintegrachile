import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import multer from 'multer';

import {
  buildAnalisarDocumentoSpec,
  buildCustosSpec,
  buildDiagnosticoSpec,
  buildNormaSpec,
  buildNormaVerificarSpec,
  buildParecerSpec,
  buildPropostaSpec,
  enrichBodyWithRemoteAttachment,
  getAiEngineHealthStatus,
  getAiPublicRuntimeStatus,
  runAiRouteExecution,
  type AiRouteDependencies,
} from './server/geminiRoutes.ts';
import {
  dispatchProcessPushNotification,
  type ProcessNotificationType,
} from './server/fcmService.ts';
import {
  dispatchClientSelfExpirationAlert,
  dispatchExpirationReminderEmails,
  EmailReminderScheduler,
  getSmtpConfigFromEnv,
  sendTestExpirationEmail,
  verifySmtpConnection,
  type EmailReminderItemPayload,
} from './server/emailReminderService.ts';
import {
  normalizeEmailReminderPolicy,
  validateEmailReminderPolicy,
} from './src/utils/emailReminderSchedule.ts';
import {
  runBatchOfficialLegalCheck,
  type SermigSourceCheckInput,
} from './server/sermigLegalService.ts';
import { generateStudioPortraitAlphaMask } from './server/sermigPhotoCutoutService.ts';
import { loadFirebaseServerConfig } from './server/firebaseServerConfig.ts';
import {
  assertPathInsideBaseDir,
  getCompanionMobileWebpFilename,
  isRasterImageUpload,
  preprocessUploadedImageToWebp,
} from './server/imagePreprocessor.ts';
import {
  analyzePartnerSynergy,
  sanitizeSynergyInput,
} from './server/partnerSynergyService.ts';
import {
  answerFaqFromLegalBase,
  sanitizeFaqLegalInput,
} from './server/faqLegalService.ts';
import {
  isAllowedTestimonialVideoMime,
  MAX_TESTIMONIAL_VIDEO_BYTES,
  saveValidatedTestimonialVideo,
} from './server/testimonialVideoService.ts';
import {
  deleteValidatedExplainerVideo,
  isAllowedExplainerVideoMime,
  MAX_EXPLAINER_VIDEO_BYTES,
  saveValidatedExplainerVideo,
} from './server/explainerVideoService.ts';
import type { CommunicationLog } from './src/types/domain.ts';
import {
  getLocalSqliteStore,
  type LocalBatchOp,
  type LocalOrderByClause,
  type LocalWhereFilter,
} from './server/localSqliteDb.ts';
import {
  canQueryCollection,
  canReadDocument,
  canWriteDocument,
  filterReadableDocs,
  resolveDbActor,
} from './server/localDbAuthz.ts';
import {
  generateSpanishB2BDraft,
  getB2BEngineStatus,
  searchVerifiedChileB2BLeads,
} from './server/geminiB2BSearch.ts';
import {
  clearPinnedB2BAttachment,
  getB2BMailTransportStatus,
  getPinnedB2BAttachment,
  MAX_B2B_PDF_BYTES,
  PinnedAttachmentMissingError,
  savePinnedB2BAttachment,
  sendB2BProposalEmail,
  sendB2BTestEmail,
} from './server/b2bProspectionService.ts';
import {
  buildSafePublicTrackingPixelUrl,
  generateTrackingToken,
  getB2BTrackingSummary,
  isValidTrackingToken,
  recordB2BOpenEvent,
  registerB2BTrackedDelivery,
  TRANSPARENT_1X1_GIF_BUFFER,
} from './server/b2bTrackingStore.ts';

const firebaseConfig = loadFirebaseServerConfig();

const IS_VERCEL = Boolean(process.env.VERCEL);
const PORT = Number(process.env.PORT || 3000);
const PROJECT_ID = firebaseConfig.projectId;
const DATABASE_ID = firebaseConfig.firestoreDatabaseId || '(default)';
const UPLOAD_DIR = IS_VERCEL
  ? path.join(os.tmpdir(), 'dm-integra-uploads')
  : path.resolve(process.cwd(), 'uploads');
try {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
} catch {
  // Ignore mkdir failures on restricted read-only environments
}

// =============================================================================
// Admin emails bootstrap list (from Secrets ADMIN_EMAILS + runtime owner fallback)
// =============================================================================
function getAdminEmails(): Set<string> {
  const raw = process.env.ADMIN_EMAILS || '';
  const list = raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  // Ensure runtime bootstrapped owner email is recognized
  list.push('deivisonjoaquim@gmail.com');
  return new Set(list);
}

// =============================================================================
// Firebase ID Token Verifier (via official Google x509 public certs)
// =============================================================================
interface DecodedToken {
  uid: string;
  email: string;
  email_verified: boolean;
  name?: string;
  picture?: string;
}

class FirebaseCertFetchError extends Error {
  readonly statusCode = 503;
  constructor(message = 'Não foi possível obter os certificados públicos do Firebase Auth.') {
    super(message);
    this.name = 'FirebaseCertFetchError';
  }
}

let cachedCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

async function getFirebasePublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  if (!forceRefresh && cachedCerts && Date.now() < cachedCerts.expiresAt) {
    return cachedCerts.certs;
  }
  const certUrl = 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
  let lastErr: unknown = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const resp = await fetch(certUrl, { signal: controller.signal });
      if (!resp.ok) {
        lastErr = new Error(`HTTP ${resp.status}`);
        if (resp.status >= 500 && attempt < 2) {
          await new Promise((r) => setTimeout(r, 300 * Math.pow(2, attempt)));
          continue;
        }
        throw new FirebaseCertFetchError();
      }
      const cacheControl = resp.headers.get('cache-control') || '';
      const maxAgeMatch = /max-age=(\d+)/.exec(cacheControl);
      const maxAgeMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600 * 1000;
      const certs = (await resp.json()) as Record<string, string>;
      cachedCerts = { certs, expiresAt: Date.now() + maxAgeMs };
      return certs;
    } catch (err) {
      if (err instanceof FirebaseCertFetchError) throw err;
      lastErr = err;
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 300 * Math.pow(2, attempt)));
        continue;
      }
    } finally {
      clearTimeout(timer);
    }
  }
  // If we have stale cached certs during a transient Google x509 outage, prefer them over blocking authenticated staff
  if (cachedCerts && Object.keys(cachedCerts.certs).length > 0) {
    console.warn('[AUTH] Usando cache de certificados Firebase durante instabilidade temporária:', lastErr instanceof Error ? lastErr.message : lastErr);
    return cachedCerts.certs;
  }
  console.error('[AUTH] Falha ao obter certificados públicos do Firebase Auth:', lastErr instanceof Error ? lastErr.message : lastErr);
  throw new FirebaseCertFetchError();
}

async function verifyFirebaseIdToken(idToken: string): Promise<DecodedToken> {
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Sessão inválida ou expirada. Faça login novamente.');
  }
  const [headerB64, payloadB64, sigB64] = parts;
  let header: { alg?: string; kid?: string };
  let payload: {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
  };
  try {
    header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as typeof payload;
  } catch {
    throw new Error('Sessão inválida ou expirada. Faça login novamente.');
  }
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Sessão inválida ou expirada. Faça login novamente.');
  }
  let certs = await getFirebasePublicCerts(false);
  let cert = certs[header.kid];
  if (!cert) {
    certs = await getFirebasePublicCerts(true);
    cert = certs[header.kid];
  }
  if (!cert) {
    throw new Error('Chave de assinatura do token não encontrada. Faça login novamente.');
  }
  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signature = Buffer.from(sigB64, 'base64url');
  if (!verifier.verify(cert, signature)) {
    throw new Error('Assinatura do token inválida. Faça login novamente.');
  }
  // Tolerância de 120s para pequenas diferenças de relógio entre servidor e cliente
  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.aud !== PROJECT_ID) {
    throw new Error('Audiência do token incompatível.');
  }
  if (payload.iss !== `https://securetoken.google.com/${PROJECT_ID}`) {
    throw new Error('Emissor do token inválido.');
  }
  if (!payload.sub || !payload.exp || payload.exp < nowSec - 120) {
    throw new Error('Token expirado ou sem identificador de usuário.');
  }
  return {
    uid: payload.sub,
    email: (payload.email || '').toLowerCase(),
    email_verified: Boolean(payload.email_verified),
    name: payload.name,
    picture: payload.picture,
  };
}

function fetchUserRoleFromLocalDb(uid: string): { role: string; status: string } | null {
  try {
    const doc = getLocalSqliteStore().getDoc(`users/${uid}`);
    if (!doc) return null;
    const role = typeof doc.data.role === 'string' ? doc.data.role.trim().toLowerCase() : 'cliente';
    const status = typeof doc.data.status === 'string' ? doc.data.status.trim().toLowerCase() : 'pendente';
    return { role, status };
  } catch {
    return null;
  }
}

interface AuthedRequest extends Request {
  authUser?: DecodedToken & { role: string; status: string; rawToken: string };
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Autenticação obrigatória. Faça login para utilizar este recurso.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  try {
    const decoded = await verifyFirebaseIdToken(token);
    const adminEmails = getAdminEmails();
    const userDoc = fetchUserRoleFromLocalDb(decoded.uid);
    // Elevação para papéis internos (admin/consultor/assistente) exige sempre e-mail verificado.
    // Contas de cliente criadas com e-mail/senha fora do Gmail entram sempre como 'cliente'.
    const canElevateStaff = decoded.email_verified === true;
    const role = canElevateStaff
      ? adminEmails.has(decoded.email)
        ? 'admin'
        : userDoc?.role || 'cliente'
      : 'cliente';
    const status =
      canElevateStaff && adminEmails.has(decoded.email)
        ? 'ativo'
        : userDoc?.status || 'ativo';
    req.authUser = { ...decoded, role, status, rawToken: token };
    next();
  } catch (err) {
    const isTransientCertFailure = err instanceof FirebaseCertFetchError;
    const message = err instanceof Error ? err.message : 'Sessão inválida ou expirada.';
    console.warn(`[AUTH] Falha na verificação de token em ${req.path}: ${message}`);
    res.status(isTransientCertFailure ? 503 : 401).json({ error: message });
  }
}

function requireRole(allowed: string[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    const role = req.authUser?.role || '';
    const status = req.authUser?.status || '';
    if (status === 'inativo') {
      res.status(403).json({ error: 'Usuário inativo. Contate o administrador.' });
      return;
    }
    const isStaffOnlyEndpoint = !allowed.includes('cliente');
    if (isStaffOnlyEndpoint && req.authUser?.email_verified !== true) {
      res.status(403).json({ error: 'Acesso administrativo exige conta com e-mail verificado.' });
      return;
    }
    if (!allowed.includes(role)) {
      res.status(403).json({ error: 'Seu papel de acesso não possui permissão para esta operação.' });
      return;
    }
    next();
  };
}

async function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    next();
    return;
  }
  const token = authHeader.slice(7).trim();
  try {
    const decoded = await verifyFirebaseIdToken(token);
    const adminEmails = getAdminEmails();
    const userDoc = fetchUserRoleFromLocalDb(decoded.uid);
    const canElevateStaff = decoded.email_verified === true;
    const role = canElevateStaff
      ? adminEmails.has(decoded.email)
        ? 'admin'
        : userDoc?.role || 'cliente'
      : 'cliente';
    const status =
      canElevateStaff && adminEmails.has(decoded.email)
        ? 'ativo'
        : userDoc?.status || 'ativo';
    req.authUser = { ...decoded, role, status, rawToken: token };
  } catch {
    // Public route fallback: proceed as anonymous visitor if token is absent or expired
  }
  next();
}

function asyncRoute(
  handler: (req: AuthedRequest, res: Response, next: NextFunction) => Promise<unknown>,
) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

// =============================================================================
// Bounded in-memory rate limiter (auto-prunes expired entries to prevent leaks)
// =============================================================================
function createBoundedRateLimiter(options: {
  windowMs: number;
  maxReqs: number | ((req: AuthedRequest) => number);
  keyFn: (req: AuthedRequest) => string;
  errorMessage: string;
  maxEntries?: number;
}) {
  const buckets = new Map<string, number[]>();
  const maxEntries = options.maxEntries ?? 2000;

  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    const key = options.keyFn(req);
    const now = Date.now();
    const limit = typeof options.maxReqs === 'function' ? options.maxReqs(req) : options.maxReqs;
    const hits = (buckets.get(key) || []).filter((ts) => now - ts < options.windowMs);

    if (hits.length >= limit) {
      const oldestHit = hits[0] ?? now;
      const retryAfterSeconds = Math.max(1, Math.ceil((options.windowMs - (now - oldestHit)) / 1000));
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.status(429).json({
        error: options.errorMessage,
        retryAfterSeconds,
      });
      return;
    }

    hits.push(now);
    buckets.set(key, hits);

    if (buckets.size > maxEntries) {
      for (const [bucketKey, timestamps] of buckets.entries()) {
        const fresh = timestamps.filter((ts) => now - ts < options.windowMs);
        if (fresh.length === 0) {
          buckets.delete(bucketKey);
        }
        if (buckets.size <= maxEntries) break;
      }
      while (buckets.size > maxEntries) {
        const oldest = buckets.keys().next().value;
        if (!oldest) break;
        buckets.delete(oldest);
      }
    }

    next();
  };
}

const aiRateLimit = createBoundedRateLimiter({
  windowMs: 5 * 60 * 1000,
  maxReqs: 25,
  keyFn: (req) => req.authUser?.uid || req.ip || 'anon',
  errorMessage: 'Limite temporário de requisições de IA atingido. Aguarde alguns minutos.',
});

const publicDiagnosticoRateLimit = createBoundedRateLimiter({
  windowMs: 5 * 60 * 1000,
  maxReqs: (req) => (req.authUser?.uid ? 25 : 15),
  keyFn: (req) => (req.authUser?.uid ? `uid:${req.authUser.uid}` : `ip:${req.ip || 'anon_diag'}`),
  errorMessage: 'Limite temporário de requisições de IA atingido. Aguarde alguns minutos.',
});

const photoCutoutRateLimit = createBoundedRateLimiter({
  windowMs: 10 * 60 * 1000,
  maxReqs: 40,
  keyFn: (req) => (req.authUser?.uid ? `uid:${req.authUser.uid}` : `ip:${req.ip || 'anon_photo'}`),
  errorMessage: 'Muitas solicitações de recorte de fotografia em sequência. Aguarde alguns instantes.',
});

const publicSynergyRateLimit = createBoundedRateLimiter({
  windowMs: 5 * 60 * 1000,
  maxReqs: 15,
  keyFn: (req) => req.ip || 'anon_synergy',
  errorMessage: 'Limite temporário de análises de sinergia atingido. Aguarde alguns minutos e tente novamente.',
});

const publicFaqRateLimit = createBoundedRateLimiter({
  windowMs: 5 * 60 * 1000,
  maxReqs: 20,
  keyFn: (req) => req.ip || 'anon_faq',
  errorMessage: 'Limite temporário de consultas ao FAQ Jurídico atingido. Aguarde alguns minutos e tente novamente.',
});

const publicAiStatusRateLimit = createBoundedRateLimiter({
  windowMs: 60 * 1000,
  maxReqs: 60,
  keyFn: (req) => req.ip || 'anon_ai_status',
  errorMessage: 'Limite temporário de verificações de status da IA atingido.',
});

const testimonialVideoRateLimit = createBoundedRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxReqs: 6,
  keyFn: (req) => req.ip || 'anon_video',
  errorMessage: 'Limite temporário de envio de vídeos atingido. Aguarde alguns minutos e tente novamente.',
});

const uploadRateLimit = createBoundedRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxReqs: 30,
  keyFn: (req) => req.authUser?.uid || req.ip || 'anon_upload',
  errorMessage: 'Limite temporário de envios de arquivos atingido. Aguarde alguns minutos.',
});

const uploadTestimonialVideo = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_TESTIMONIAL_VIDEO_BYTES },
  fileFilter: (_req, file, cb) => {
    if (!isAllowedTestimonialVideoMime(file.mimetype)) {
      cb(new Error('Formato de vídeo inválido. Use WebM ou MP4 de até 8 MB.'));
      return;
    }
    cb(null, true);
  },
});

const uploadExplainerVideo = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_EXPLAINER_VIDEO_BYTES },
  fileFilter: (_req, file, cb) => {
    if (!isAllowedExplainerVideoMime(file.mimetype)) {
      cb(new Error('Formato de vídeo inválido. Envie MP4, WebM ou MOV de até 25 MB.'));
      return;
    }
    cb(null, true);
  },
});

// =============================================================================
// Gemini Route Dependencies (config resolved via env in server/geminiWrapper.ts)
// =============================================================================
const aiRouteDeps: AiRouteDependencies = {
  uploadDir: UPLOAD_DIR,
  projectId: PROJECT_ID,
  databaseId: DATABASE_ID,
};

// =============================================================================
// Multer upload validation (PDF/JPG/PNG/WEBP/SVG/ICO <= 10 MB)
// =============================================================================
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeBase = path
      .basename(file.originalname, ext)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 48);
    cb(null, `${Date.now()}_${safeBase}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = [
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/svg+xml',
      'image/x-icon',
      'image/vnd.microsoft.icon',
    ];
    if (!allowed.includes(file.mimetype)) {
      cb(new Error('Formato inválido. Envie PDF, PNG, JPG, WEBP, SVG ou ICO até 10 MB.'));
      return;
    }
    cb(null, true);
  },
});

function sanitizeSvgContent(raw: string): string {
  let clean = raw;
  let prev = '';
  let passes = 0;
  while (clean !== prev && passes < 5) {
    prev = clean;
    clean = clean
      .replace(/<(script|foreignObject|iframe|object|embed|animate|set)[\s\S]*?>[\s\S]*?<\/\1>/gi, '')
      .replace(/<(script|foreignObject|iframe|object|embed|animate|set)[^>]*\/?>/gi, '')
      .replace(/\son[a-z]+\s*=\s*(['"])[\s\S]*?\1/gi, '')
      .replace(/\son[a-z]+\s*=\s*[^\s>]+/gi, '')
      .replace(/(?:xlink:)?href\s*=\s*(['"]?)\s*(?:javascript|vbscript|data\s*:\s*text\/html)[^'">\s]*\1/gi, '')
      .replace(/javascript:/gi, '')
      .replace(/vbscript:/gi, '');
    passes += 1;
  }
  return clean;
}

// =============================================================================
// Express App
// =============================================================================
const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), payment=()');
  if (req.path.startsWith('/api/db/') || req.path.startsWith('/api/b2b/') || req.path.startsWith('/api/emails/')) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  }
  next();
});

// Compressão HTTP leve (gzip via node:zlib) para respostas JSON/HTML/JS/CSS/SVG > 1 KB
app.use((req, res, next) => {
  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (IS_VERCEL || !acceptEncoding.includes('gzip') || req.headers['x-ai-progress'] === '1') {
    next();
    return;
  }
  const origJson = res.json.bind(res);
  res.json = ((body: unknown) => {
    try {
      const payload = Buffer.from(JSON.stringify(body), 'utf8');
      if (payload.length >= 1024 && !res.headersSent) {
        const compressed = zlib.gzipSync(payload, { level: 6 });
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Length', String(compressed.length));
        return res.send(compressed);
      }
    } catch {
      // Fallback to uncompressed JSON
    }
    return origJson(body);
  }) as Response['json'];
  next();
});

app.use(express.json({ limit: '12mb' }));
app.use(
  '/uploads',
  express.static(UPLOAD_DIR, {
    maxAge: '365d',
    setHeaders: (res, filePath) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      if (/\.svg$/i.test(filePath)) {
        res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
      }
      if (/\.(webp|svg|png|jpe?g|ico)$/i.test(filePath)) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      } else if (/\.(webm|mp4|mov)$/i.test(filePath)) {
        res.setHeader('Cache-Control', 'public, max-age=604800');
        res.setHeader('Content-Disposition', 'inline');
      }
    },
  }),
);

const MEDIAPIPE_WASM_DIR = path.join(process.cwd(), 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
if (fs.existsSync(MEDIAPIPE_WASM_DIR)) {
  app.use(
    '/assets/mediapipe/wasm',
    express.static(MEDIAPIPE_WASM_DIR, {
      maxAge: '365d',
      setHeaders: (res, filePath) => {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        if (/\.wasm$/i.test(filePath)) {
          res.setHeader('Content-Type', 'application/wasm');
        } else if (/\.js$/i.test(filePath)) {
          res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        }
      },
    }),
  );
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

app.get('/sitemap.xml', (req, res) => {
  const forwardedProto = (req.get('x-forwarded-proto') || req.protocol || 'https').split(',')[0].trim();
  const host = (req.get('x-forwarded-host') || req.get('host') || 'dmintegrachile.com').split(',')[0].trim();
  const safeBase = `${forwardedProto === 'http' || forwardedProto === 'https' ? forwardedProto : 'https'}://${host.replace(/[^\w.:-]/g, '')}`;
  const today = new Date().toISOString().slice(0, 10);
  const publicRoutes = [
    { path: '/', changefreq: 'weekly', priority: '1.0' },
    { path: '/diagnostico', changefreq: 'weekly', priority: '0.95' },
    { path: '/ferramentas', changefreq: 'weekly', priority: '0.95' },
    { path: '/quem-somos', changefreq: 'monthly', priority: '0.8' },
    { path: '/videos', changefreq: 'weekly', priority: '0.8' },
    { path: '/parceiros', changefreq: 'weekly', priority: '0.8' },
    { path: '/seja-parceiro', changefreq: 'monthly', priority: '0.75' },
    { path: '/acompanhar', changefreq: 'monthly', priority: '0.7' },
  ];
  const urlsXml = publicRoutes
    .map(
      (r) =>
        `  <url>\n    <loc>${safeBase}${r.path}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${r.changefreq}</changefreq>\n    <priority>${r.priority}</priority>\n  </url>`,
    )
    .join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n</urlset>\n`;
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.status(200).send(xml);
});

interface CachedChileIndicators {
  brlToClp: number;
  clpToBrl: number;
  clp1000ToBrl: number;
  ufClp: number;
  usdClp: number;
  usdBrl: number;
  changePct: number | null;
  provider: string;
  isLive: boolean;
  sources: string[];
  updatedAt: string;
  marketDate: string | null;
}

const FALLBACK_CHILE_INDICATORS: Omit<CachedChileIndicators, 'updatedAt'> = {
  brlToClp: 186,
  clpToBrl: Number((1 / 186).toFixed(6)),
  clp1000ToBrl: Number((1000 / 186).toFixed(2)),
  ufClp: 39500,
  usdClp: 1020,
  usdBrl: 5.55,
  changePct: null,
  provider: 'Referência base 2026',
  isLive: false,
  sources: ['Referência base 2026'],
  marketDate: null,
};

let chileIndicatorsCache: {
  data: CachedChileIndicators;
  fetchedAtMs: number;
} | null = null;
let lastForcedIndicatorRefreshMs = 0;

const INDICATORS_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes for real-time exchange accuracy
const INDICATORS_REFRESH_COOLDOWN_MS = 15 * 1000; // 15 seconds burst protection

function isValidNumberInRange(val: unknown, min: number, max: number): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val >= min && val <= max;
}

function parseNumericStringInRange(val: unknown, min: number, max: number): number | null {
  const num = typeof val === 'number' ? val : typeof val === 'string' ? Number(val.replace(',', '.')) : NaN;
  return isValidNumberInRange(num, min, max) ? num : null;
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 4500): Promise<T | null> {
  try {
    const resp = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!resp.ok) return null;
    return (await resp.json()) as T;
  } catch {
    return null;
  }
}

async function loadLiveChileEconomicIndicators(): Promise<CachedChileIndicators> {
  const [awesomeFeed, brlFeed, clfFeed, dolarFeed] = await Promise.all([
    fetchJsonWithTimeout<{
      BRLCLP?: { bid?: string; ask?: string; pctChange?: string; create_date?: string };
      USDBRL?: { bid?: string; ask?: string; create_date?: string };
    }>('https://economia.awesomeapi.com.br/json/last/BRL-CLP,USD-BRL'),
    fetchJsonWithTimeout<{
      result?: string;
      time_last_update_utc?: string;
      rates?: Record<string, number>;
    }>('https://open.er-api.com/v6/latest/BRL'),
    fetchJsonWithTimeout<{
      result?: string;
      time_last_update_utc?: string;
      rates?: Record<string, number>;
    }>('https://open.er-api.com/v6/latest/CLF'),
    fetchJsonWithTimeout<{
      compra?: number;
      venta?: number;
      fechaActualizacion?: string;
    }>('https://cl.dolarapi.com/v1/cotizaciones/usd'),
  ]);

  let brlToClp = FALLBACK_CHILE_INDICATORS.brlToClp;
  let ufClp = FALLBACK_CHILE_INDICATORS.ufClp;
  let usdClp = FALLBACK_CHILE_INDICATORS.usdClp;
  let usdBrl = FALLBACK_CHILE_INDICATORS.usdBrl;
  let changePct: number | null = null;
  let provider = FALLBACK_CHILE_INDICATORS.provider;
  const sources: string[] = [];
  let marketDate: string | null = null;
  let fxLive = false;
  let liveHits = 0;

  // 1. Primary real-time commercial CLP/BRL quote: AwesomeAPI
  const awesomeBid = parseNumericStringInRange(awesomeFeed?.BRLCLP?.bid, 50, 500);
  const awesomeAsk = parseNumericStringInRange(awesomeFeed?.BRLCLP?.ask, 50, 500);
  const awesomeBrlClp =
    awesomeBid !== null && awesomeAsk !== null
      ? (awesomeBid + awesomeAsk) / 2
      : awesomeBid ?? awesomeAsk;
  if (awesomeBrlClp !== null) {
    brlToClp = Number(awesomeBrlClp.toFixed(2));
    fxLive = true;
    liveHits += 1;
    provider = 'AwesomeAPI (Mercado Comercial)';
    sources.push('AwesomeAPI (BRL/CLP)');
    const pct = parseNumericStringInRange(awesomeFeed?.BRLCLP?.pctChange, -50, 50);
    if (pct !== null) {
      changePct = Number(pct.toFixed(2));
    }
    if (awesomeFeed?.BRLCLP?.create_date) {
      marketDate = awesomeFeed.BRLCLP.create_date;
    }
  }
  const awesomeUsdBrl = parseNumericStringInRange(awesomeFeed?.USDBRL?.bid, 2, 12);
  if (awesomeUsdBrl !== null) {
    usdBrl = Number(awesomeUsdBrl.toFixed(2));
  }

  // 2. Secondary global public API: ExchangeRate API (Open ER)
  if (brlFeed?.result === 'success' && brlFeed.rates) {
    const rawBrlClp = brlFeed.rates.CLP;
    const rawBrlUsd = brlFeed.rates.USD;
    if (!fxLive && isValidNumberInRange(rawBrlClp, 50, 500)) {
      brlToClp = Number(rawBrlClp.toFixed(2));
      fxLive = true;
      liveHits += 1;
      provider = 'ExchangeRate API (Open ER)';
      sources.push('ExchangeRate API (BRL/CLP)');
    }
    if (
      awesomeUsdBrl === null &&
      isValidNumberInRange(rawBrlUsd, 0.05, 1) &&
      isValidNumberInRange(1 / rawBrlUsd, 2, 12)
    ) {
      usdBrl = Number((1 / rawBrlUsd).toFixed(2));
    }
    if (!marketDate && brlFeed.time_last_update_utc) {
      marketDate = brlFeed.time_last_update_utc;
    }
  }

  // 3. Tertiary fallback for BRL/CLP if both primary & secondary failed
  if (!fxLive) {
    const fawazFeed = await fetchJsonWithTimeout<{
      date?: string;
      brl?: Record<string, number>;
    }>('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/brl.json');
    const rawFawazClp = fawazFeed?.brl?.clp;
    if (isValidNumberInRange(rawFawazClp, 50, 500)) {
      brlToClp = Number(rawFawazClp.toFixed(2));
      fxLive = true;
      liveHits += 1;
      provider = 'Currency API (CDN Público)';
      sources.push('Currency API (BRL/CLP)');
      if (!marketDate && fawazFeed?.date) {
        marketDate = fawazFeed.date;
      }
    }
  }

  // 4. UF Oficial (CLF/CLP) with Mindicador.cl fallback
  let ufLive = false;
  if (clfFeed?.result === 'success' && clfFeed.rates) {
    const rawUfClp = clfFeed.rates.CLP;
    if (isValidNumberInRange(rawUfClp, 25000, 90000)) {
      ufClp = Math.round(rawUfClp);
      ufLive = true;
      liveHits += 1;
      sources.push('UF Oficial (CLF/CLP)');
    }
    if (!marketDate && clfFeed.time_last_update_utc) {
      marketDate = clfFeed.time_last_update_utc;
    }
  }
  if (!ufLive) {
    const mindicadorUf = await fetchJsonWithTimeout<{
      serie?: Array<{ valor?: number; fecha?: string }>;
    }>('https://mindicador.cl/api/uf', 3500);
    const firstUf = mindicadorUf?.serie?.[0]?.valor;
    if (isValidNumberInRange(firstUf, 25000, 90000)) {
      ufClp = Math.round(firstUf);
      ufLive = true;
      liveHits += 1;
      sources.push('Mindicador.cl (UF Banco Central)');
    }
  }

  // 5. USD/CLP via DolarAPI Chile
  if (dolarFeed) {
    const compra = dolarFeed.compra;
    const venta = dolarFeed.venta;
    const mid =
      isValidNumberInRange(compra, 400, 2000) && isValidNumberInRange(venta, 400, 2000)
        ? (compra + venta) / 2
        : isValidNumberInRange(venta, 400, 2000)
          ? venta
          : isValidNumberInRange(compra, 400, 2000)
            ? compra
            : null;
    if (mid !== null) {
      usdClp = Math.round(mid);
      liveHits += 1;
      sources.push('DolarAPI Chile');
      if (!marketDate && dolarFeed.fechaActualizacion) {
        marketDate = dolarFeed.fechaActualizacion;
      }
    }
  }

  if (liveHits === 0 && chileIndicatorsCache?.data.isLive) {
    return chileIndicatorsCache.data;
  }

  const clpToBrl = Number((1 / brlToClp).toFixed(6));
  const clp1000ToBrl = Number((1000 / brlToClp).toFixed(2));

  return {
    brlToClp,
    clpToBrl,
    clp1000ToBrl,
    ufClp,
    usdClp,
    usdBrl,
    changePct,
    provider: liveHits > 0 ? provider : FALLBACK_CHILE_INDICATORS.provider,
    isLive: liveHits > 0,
    sources: liveHits > 0 ? sources : FALLBACK_CHILE_INDICATORS.sources,
    updatedAt: new Date().toISOString(),
    marketDate,
  };
}

async function resolveChileEconomicIndicators(wantsRefresh: boolean): Promise<CachedChileIndicators> {
  const now = Date.now();
  if (
    chileIndicatorsCache &&
    !wantsRefresh &&
    now - chileIndicatorsCache.fetchedAtMs < INDICATORS_CACHE_TTL_MS
  ) {
    return chileIndicatorsCache.data;
  }

  if (
    wantsRefresh &&
    chileIndicatorsCache &&
    now - lastForcedIndicatorRefreshMs < INDICATORS_REFRESH_COOLDOWN_MS
  ) {
    return chileIndicatorsCache.data;
  }

  if (wantsRefresh) {
    lastForcedIndicatorRefreshMs = now;
  }

  const data = await loadLiveChileEconomicIndicators();
  chileIndicatorsCache = { data, fetchedAtMs: Date.now() };
  return data;
}

app.get('/api/chile-economic-indicators', asyncRoute(async (req, res) => {
  const wantsRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
  const data = await resolveChileEconomicIndicators(wantsRefresh);
  res.setHeader('Cache-Control', wantsRefresh ? 'no-cache' : 'public, max-age=180');
  return res.json(data);
}));

app.get('/api/exchange-rate/clp-brl', asyncRoute(async (req, res) => {
  const wantsRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
  const data = await resolveChileEconomicIndicators(wantsRefresh);
  res.setHeader('Cache-Control', wantsRefresh ? 'no-cache' : 'public, max-age=180');
  return res.json({
    pair: 'CLP/BRL',
    ...data,
  });
}));

app.get('/api/ai/status', publicAiStatusRateLimit, (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.json(getAiPublicRuntimeStatus());
});

app.get(
  '/api/ai/health',
  requireAuth,
  requireRole(['admin', 'consultor', 'assistente']),
  (_req: AuthedRequest, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json(getAiEngineHealthStatus());
  },
);

app.get(
  '/api/notifications/health',
  requireAuth,
  requireRole(['admin', 'consultor', 'assistente']),
  (_req: AuthedRequest, res: Response) => {
    res.json({
      ok: true,
      vapidEnvConfigured: Boolean((process.env.VITE_FIREBASE_VAPID_KEY || '').trim()),
      projectId: PROJECT_ID,
    });
  },
);

app.post(
  '/api/notifications/process-update',
  requireAuth,
  requireRole(['admin', 'consultor', 'assistente']),
  asyncRoute(async (req: AuthedRequest, res: Response) => {
    const body = (req.body || {}) as {
      clientId?: string;
      caseId?: string;
      notificationId?: string;
      tipo?: ProcessNotificationType;
      titulo?: string;
      mensagem?: string;
      etapaPipeline?: number;
      statusSermig?: string;
      targetUrl?: string;
    };

    if (!body.clientId || !body.titulo || !body.mensagem) {
      res.status(400).json({ error: 'Campos clientId, titulo e mensagem são obrigatórios.' });
      return;
    }

    const result = await dispatchProcessPushNotification({
      clientId: body.clientId,
      caseId: body.caseId,
      notificationId: body.notificationId,
      tipo: body.tipo || 'geral',
      titulo: body.titulo,
      mensagem: body.mensagem,
      etapaPipeline: body.etapaPipeline,
      statusSermig: body.statusSermig,
      targetUrl: body.targetUrl || '/portal',
    });

    res.json(result);
  }),
);

const emailReminderScheduler = new EmailReminderScheduler();
if (!IS_VERCEL) {
  emailReminderScheduler.start(60_000);
}

app.get(
  '/api/emails/health',
  requireAuth,
  requireRole(['admin', 'consultor', 'assistente']),
  (_req: AuthedRequest, res: Response) => {
    const smtp = getSmtpConfigFromEnv();
    res.json({
      ok: true,
      smtpConfigured: smtp.configured,
      hostConfigured: Boolean(smtp.host),
      host: smtp.host || '',
      port: smtp.port,
      secure: smtp.secure,
      from: smtp.from,
      replyTo: smtp.replyTo || '',
      missingVars: smtp.missingVars,
      alertDays: smtp.alertDays,
      cooldownDays: smtp.cooldownDays,
      scheduler: emailReminderScheduler.getStatus(),
    });
  },
);

app.post(
  '/api/emails/schedule',
  requireAuth,
  requireRole(['admin']),
  (req: AuthedRequest, res: Response) => {
    const body = (req.body || {}) as {
      policy?: Record<string, unknown>;
      items?: EmailReminderItemPayload[];
      communicationLogs?: CommunicationLog[];
      brandName?: string;
      portalUrl?: string;
    };

    if (!body.policy || typeof body.policy !== 'object') {
      res.status(400).json({ error: 'Informe a política de agendamento de lembretes.' });
      return;
    }

    const normalizedPolicy = normalizeEmailReminderPolicy(body.policy);
    const validationErrors = validateEmailReminderPolicy(normalizedPolicy);
    if (validationErrors.length > 0) {
      res.status(400).json({ error: validationErrors[0], errors: validationErrors });
      return;
    }

    const appUrl = (process.env.APP_URL || '').trim().replace(/\/$/, '');
    const portalUrl = body.portalUrl || (appUrl ? `${appUrl}/portal` : '');

    const status = emailReminderScheduler.syncSchedule({
      policy: normalizedPolicy,
      items: Array.isArray(body.items) ? body.items.slice(0, 150) : [],
      communicationLogs: Array.isArray(body.communicationLogs) ? body.communicationLogs.slice(0, 500) : [],
      brandName: typeof body.brandName === 'string' ? body.brandName.slice(0, 140) : undefined,
      portalUrl,
      copyConsultantEmail: req.authUser?.email,
    });

    res.json({
      ok: true,
      smtpConfigured: getSmtpConfigFromEnv().configured,
      scheduler: status,
    });
  },
);

app.post(
  '/api/emails/verify-smtp',
  requireAuth,
  requireRole(['admin', 'consultor']),
  asyncRoute(async (_req: AuthedRequest, res: Response) => {
    const result = await verifySmtpConnection();
    res.json(result);
  }),
);

app.post(
  '/api/emails/test',
  requireAuth,
  requireRole(['admin', 'consultor']),
  asyncRoute(async (req: AuthedRequest, res: Response) => {
    const body = (req.body || {}) as {
      toEmail?: string;
      brandName?: string;
      portalUrl?: string;
      subjectTemplate?: string;
      introTemplate?: string;
      alertDays?: number;
    };
    const targetEmail = (body.toEmail || req.authUser?.email || '').trim();
    const appUrl = (process.env.APP_URL || '').trim().replace(/\/$/, '');
    const portalUrl = body.portalUrl || (appUrl ? `${appUrl}/portal` : '');

    const result = await sendTestExpirationEmail({
      toEmail: targetEmail,
      brandName: body.brandName,
      portalUrl,
      subjectTemplate: typeof body.subjectTemplate === 'string' ? body.subjectTemplate.slice(0, 200) : undefined,
      introTemplate: typeof body.introTemplate === 'string' ? body.introTemplate.slice(0, 1500) : undefined,
      alertDays: typeof body.alertDays === 'number' ? body.alertDays : undefined,
    });
    res.status(result.ok ? 200 : 400).json(result);
  }),
);

app.post(
  '/api/emails/expiration-reminders',
  requireAuth,
  requireRole(['admin', 'consultor', 'assistente']),
  asyncRoute(async (req: AuthedRequest, res: Response) => {
    const body = (req.body || {}) as {
      items?: EmailReminderItemPayload[];
      communicationLogs?: CommunicationLog[];
      brandName?: string;
      portalUrl?: string;
      copyConsultant?: boolean;
      copyCustomEmail?: string;
      forceSend?: boolean;
      previewOnly?: boolean;
      alertDaysOverride?: number;
      cooldownDaysOverride?: number;
      subjectTemplate?: string;
      introTemplate?: string;
    };

    if (!Array.isArray(body.items)) {
      res.status(400).json({ error: 'Informe a lista de documentos para verificação de vencimento.' });
      return;
    }

    const appUrl = (process.env.APP_URL || '').trim().replace(/\/$/, '');
    const portalUrl = body.portalUrl || (appUrl ? `${appUrl}/portal` : '');

    const result = await dispatchExpirationReminderEmails({
      items: body.items.slice(0, 100),
      communicationLogs: Array.isArray(body.communicationLogs) ? body.communicationLogs.slice(0, 500) : [],
      brandName: body.brandName,
      portalUrl,
      copyConsultantEmail: body.copyConsultant ? req.authUser?.email : undefined,
      copyCustomEmail: typeof body.copyCustomEmail === 'string' ? body.copyCustomEmail.trim().slice(0, 200) : undefined,
      forceSend: Boolean(body.forceSend),
      previewOnly: Boolean(body.previewOnly),
      alertDaysOverride: typeof body.alertDaysOverride === 'number' ? body.alertDaysOverride : undefined,
      cooldownDaysOverride: typeof body.cooldownDaysOverride === 'number' ? body.cooldownDaysOverride : undefined,
      subjectTemplate: typeof body.subjectTemplate === 'string' ? body.subjectTemplate.slice(0, 200) : undefined,
      introTemplate: typeof body.introTemplate === 'string' ? body.introTemplate.slice(0, 1500) : undefined,
      staffUid: req.authUser?.uid,
      staffName: req.authUser?.name || req.authUser?.email || 'Equipe D&M Integra Chile',
      rawToken: req.authUser?.rawToken,
      projectId: PROJECT_ID,
      databaseId: DATABASE_ID,
    });

    res.json(result);
  }),
);

// -----------------------------------------------------------------------------
// Portal do Cliente — Monitoramento de Prazos com Alertas Automáticos via SMTP
// Segurança: o destinatário é SEMPRE fixado no e-mail verificado do token Firebase (req.authUser.email)
// -----------------------------------------------------------------------------
const clientEmailAutoCooldowns = new Map<string, number>();

const clientEmailAlertRateLimit = createBoundedRateLimiter({
  windowMs: 60 * 60 * 1000,
  maxReqs: 15,
  keyFn: (req) => req.authUser?.uid || req.ip || 'anon',
  errorMessage: 'Limite temporário de solicitações de alerta por e-mail atingido. Tente novamente em breve.',
});

app.get(
  '/api/portal/expiration-alerts/status',
  requireAuth,
  (req: AuthedRequest, res: Response) => {
    const smtp = getSmtpConfigFromEnv();
    res.json({
      ok: true,
      smtpConfigured: smtp.configured,
      defaultAlertDays: smtp.alertDays,
      cooldownDays: smtp.cooldownDays,
      clientEmail: req.authUser?.email || '',
    });
  },
);

app.post(
  '/api/portal/expiration-alerts/dispatch',
  requireAuth,
  clientEmailAlertRateLimit,
  asyncRoute(async (req: AuthedRequest, res: Response) => {
    const body = (req.body || {}) as {
      items?: EmailReminderItemPayload[];
      alertDays?: number;
      mode?: 'preview' | 'auto' | 'manual';
      clientName?: string;
      caseTitle?: string;
      brandName?: string;
      portalUrl?: string;
    };

    if (!Array.isArray(body.items)) {
      res.status(400).json({ error: 'Informe a lista de prazos/documentos para gerar o alerta.' });
      return;
    }

    const mode: 'preview' | 'auto' | 'manual' =
      body.mode === 'preview' || body.mode === 'auto' || body.mode === 'manual'
        ? body.mode
        : 'preview';
    if (mode !== 'preview' && req.authUser?.email_verified !== true) {
      res.status(403).json({
        error: 'O envio externo de alertas por e-mail requer confirmação prévia do endereço de e-mail.',
      });
      return;
    }
    const verifiedEmail = (req.authUser?.email || '').trim().toLowerCase();
    const safeAlertDays = Math.min(180, Math.max(1, Math.round(Number(body.alertDays) || 30)));
    const safeItems = body.items.slice(0, 30);

    // Cooldown server-side de 12h para disparos automáticos idênticos por usuário
    if (mode === 'auto') {
      const fp = `${req.authUser?.uid || verifiedEmail}::${safeAlertDays}::${safeItems
        .map((i) => `${i.docId}:${i.dataValidadeEfetiva}`)
        .sort()
        .join('|')}`;
      const lastSent = clientEmailAutoCooldowns.get(fp) || 0;
      if (Date.now() - lastSent < 12 * 60 * 60 * 1000) {
        res.json({
          ok: true,
          mode: 'auto',
          smtpConfigured: getSmtpConfigFromEnv().configured,
          sent: false,
          skippedCooldown: true,
          alertDays: safeAlertDays,
          recipientEmail: verifiedEmail,
          eligibleCount: safeItems.filter((i) => typeof i.daysRemaining === 'number' && i.daysRemaining <= safeAlertDays).length,
          subject: '',
          previewHtml: '',
          message: 'Alerta automático já enviado recentemente para estes prazos.',
        });
        return;
      }
    }

    const appUrl = (process.env.APP_URL || '').trim().replace(/\/$/, '');
    const portalUrl = body.portalUrl || (appUrl ? `${appUrl}/portal` : '');

    const result = await dispatchClientSelfExpirationAlert({
      recipientEmail: verifiedEmail,
      clientName: String(body.clientName || req.authUser?.name || 'Cliente').slice(0, 140),
      caseTitle: typeof body.caseTitle === 'string' ? body.caseTitle.slice(0, 180) : undefined,
      brandName: typeof body.brandName === 'string' ? body.brandName.slice(0, 140) : undefined,
      portalUrl,
      alertDays: safeAlertDays,
      mode,
      items: safeItems,
    });

    if (mode === 'auto' && result.sent) {
      const fp = `${req.authUser?.uid || verifiedEmail}::${safeAlertDays}::${safeItems
        .map((i) => `${i.docId}:${i.dataValidadeEfetiva}`)
        .sort()
        .join('|')}`;
      clientEmailAutoCooldowns.set(fp, Date.now());
      if (clientEmailAutoCooldowns.size > 1000) {
        const oldestKey = clientEmailAutoCooldowns.keys().next().value;
        if (oldestKey) clientEmailAutoCooldowns.delete(oldestKey);
      }
    }

    res.json({ ...result, skippedCooldown: false });
  }),
);

app.post('/api/auth/check-admin', requireAuth, (req: AuthedRequest, res: Response) => {
  const adminEmails = getAdminEmails();
  const isAdminEmail = Boolean(
    req.authUser && req.authUser.email_verified === true && adminEmails.has(req.authUser.email),
  );
  res.json({
    isAdminEmail,
    email: req.authUser?.email || '',
  });
});

app.post(
  '/api/sermig/remove-background',
  optionalAuth,
  photoCutoutRateLimit,
  asyncRoute(async (req: AuthedRequest, res: Response) => {
    const body = (req.body || {}) as {
      imageBase64?: unknown;
      targetWidth?: unknown;
      targetHeight?: unknown;
      width?: unknown;
      height?: unknown;
    };

    if (typeof body.imageBase64 !== 'string' || body.imageBase64.trim().length < 32) {
      res.status(400).json({ error: 'Envie uma imagem válida em base64 para remoção de fundo.' });
      return;
    }

    const rawW = body.targetWidth ?? body.width;
    const rawH = body.targetHeight ?? body.height;
    const parsedW = typeof rawW === 'number' && Number.isFinite(rawW) ? rawW : undefined;
    const parsedH = typeof rawH === 'number' && Number.isFinite(rawH) ? rawH : undefined;

    try {
      const result = await generateStudioPortraitAlphaMask({
        imageBase64: body.imageBase64,
        targetWidth: parsedW,
        targetHeight: parsedH,
      });
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        ok: true,
        ...result,
      });
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Não foi possível concluir a remoção de fundo de estúdio.';
      console.warn('[SERMIG Cutout API] Falha ao remover fundo:', message);
      const status = /inválid|limite|obrigatóri/i.test(message) ? 400 : 422;
      res.status(status).json({ error: message });
    }
  }),
);

app.post('/api/upload', requireAuth, uploadRateLimit, (req: AuthedRequest, res: Response) => {
  if (req.authUser?.status === 'inativo') {
    res.status(403).json({ error: 'Usuário inativo. Contate o administrador.' });
    return;
  }
  upload.single('file')(req, res, async (err: unknown) => {
    if (err) {
      const msg = err instanceof Error ? err.message : 'Falha no upload do arquivo.';
      res.status(400).json({ error: msg });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'Nenhum arquivo enviado.' });
      return;
    }
    if (req.file.mimetype === 'image/svg+xml' || req.file.originalname.toLowerCase().endsWith('.svg')) {
      try {
        const safeSvgPath = assertPathInsideBaseDir(req.file.path, UPLOAD_DIR);
        const rawSvg = fs.readFileSync(safeSvgPath, 'utf8');
        fs.writeFileSync(safeSvgPath, sanitizeSvgContent(rawSvg), 'utf8');
      } catch {
        // ignore if read fails
      }
      res.json({
        url: `/uploads/${req.file.filename}`,
        filename: req.file.originalname,
        size: req.file.size,
        mimeType: req.file.mimetype,
        convertedToWebp: false,
      });
      return;
    }

    const preserveFormat =
      String(req.query.preserveFormat || '').toLowerCase() === '1' ||
      String(req.query.preserveFormat || '').toLowerCase() === 'true';

    if (!preserveFormat && isRasterImageUpload(req.file.mimetype, req.file.originalname)) {
      try {
        const processed = await preprocessUploadedImageToWebp({
          inputPath: req.file.path,
          uploadDir: UPLOAD_DIR,
        });
        const originalBase = path.basename(req.file.originalname, path.extname(req.file.originalname));
        res.json({
          url: processed.url,
          mobileUrl: processed.mobileUrl,
          filename: `${originalBase}.webp`,
          size: processed.sizeBytes,
          originalSize: processed.originalSizeBytes,
          savedPercent: processed.savedPercent,
          width: processed.width,
          height: processed.height,
          mimeType: processed.mimeType,
          convertedToWebp: true,
        });
        return;
      } catch (conversionErr) {
        try {
          const orphanPath = assertPathInsideBaseDir(req.file.path, UPLOAD_DIR);
          if (fs.existsSync(orphanPath)) fs.unlinkSync(orphanPath);
        } catch {
          // ignore cleanup failure
        }
        const msg =
          conversionErr instanceof Error
            ? conversionErr.message
            : 'Falha ao pré-processar a imagem enviada para WebP.';
        res.status(400).json({ error: msg });
        return;
      }
    }

    if (IS_VERCEL && req.file.size <= 620 * 1024) {
      try {
        const safePath = assertPathInsideBaseDir(req.file.path, UPLOAD_DIR);
        const fileBuffer = fs.readFileSync(safePath);
        try {
          if (fs.existsSync(safePath)) fs.unlinkSync(safePath);
        } catch {
          // ignore cleanup failure
        }
        const safeMime = req.file.mimetype || 'application/octet-stream';
        res.json({
          url: `data:${safeMime};base64,${fileBuffer.toString('base64')}`,
          filename: req.file.originalname,
          size: req.file.size,
          mimeType: safeMime,
          convertedToWebp: false,
          storageBackend: 'inline_data_url',
        });
        return;
      } catch {
        // fall back to standard response if read failed
      }
    }

    res.json({
      url: `/uploads/${req.file.filename}`,
      filename: req.file.originalname,
      size: req.file.size,
      mimeType: req.file.mimetype,
      convertedToWebp: false,
    });
  });
});

app.get('/api/media', requireAuth, requireRole(['admin', 'consultor', 'assistente']), (_req: AuthedRequest, res: Response) => {
  try {
    const entries = fs.readdirSync(UPLOAD_DIR, { withFileTypes: true });
    const items = entries
      .filter(
        (e) =>
          e.isFile() &&
          /\.(png|jpe?g|webp|svg|ico)$/i.test(e.name) &&
          !e.name.toLowerCase().endsWith('-640w.webp'),
      )
      .map((e) => {
        const st = fs.statSync(assertPathInsideBaseDir(path.join(UPLOAD_DIR, e.name), UPLOAD_DIR));
        return {
          filename: e.name,
          url: `/uploads/${e.name}`,
          size: st.size,
          createdAt: st.mtime.toISOString(),
          updatedAt: st.mtime.toISOString(),
        };
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    res.json({ items, files: items });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Erro ao listar mídias.' });
  }
});

function deleteUploadedFileWithCompanion(rawFilename: string): boolean {
  const safeName = path.basename(rawFilename || '');
  if (!safeName || safeName.includes('..') || safeName !== rawFilename) {
    throw new Error('Nome de arquivo inválido.');
  }
  const fullPath = assertPathInsideBaseDir(path.join(UPLOAD_DIR, safeName), UPLOAD_DIR);
  if (!fs.existsSync(fullPath)) {
    return false;
  }
  fs.unlinkSync(fullPath);
  const companion = getCompanionMobileWebpFilename(safeName);
  if (companion) {
    const companionPath = assertPathInsideBaseDir(path.join(UPLOAD_DIR, companion), UPLOAD_DIR);
    if (fs.existsSync(companionPath)) {
      fs.unlinkSync(companionPath);
    }
  }
  return true;
}

app.delete('/api/media/:filename', requireAuth, requireRole(['admin']), (req: AuthedRequest, res: Response) => {
  try {
    const deleted = deleteUploadedFileWithCompanion(req.params.filename || '');
    if (!deleted) {
      res.status(404).json({ error: 'Arquivo não encontrado.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Nome de arquivo inválido.' });
  }
});

app.delete('/api/uploads/:filename', requireAuth, requireRole(['admin', 'consultor']), (req: AuthedRequest, res: Response) => {
  try {
    const deleted = deleteUploadedFileWithCompanion(req.params.filename || '');
    res.json({ ok: true, deleted });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Nome de arquivo inválido.' });
  }
});

// -----------------------------------------------------------------------------
// Módulo Prospecção B2B (exclusivo Admin) — Busca Grounded Gemini, PDF Fixo e Envio
// -----------------------------------------------------------------------------
const b2bSearchRateLimit = createBoundedRateLimiter({
  windowMs: 10 * 60 * 1000,
  maxReqs: 120,
  keyFn: (req) => req.authUser?.uid || req.ip || 'anon',
  errorMessage: 'Muitas buscas B2B em sequência. Aguarde cerca de 1 minuto e tente novamente.',
});

const b2bDraftRateLimit = createBoundedRateLimiter({
  windowMs: 10 * 60 * 1000,
  maxReqs: 300,
  keyFn: (req) => req.authUser?.uid || req.ip || 'anon',
  errorMessage: 'Muitas personalizações de rascunho em sequência. Aguarde instantes e tente novamente.',
});

const b2bUtilityRateLimit = createBoundedRateLimiter({
  windowMs: 10 * 60 * 1000,
  maxReqs: 60,
  keyFn: (req) => req.authUser?.uid || req.ip || 'anon',
  errorMessage: 'Muitas ações de teste em sequência. Aguarde instantes e tente novamente.',
});

const b2bSendRateLimit = createBoundedRateLimiter({
  windowMs: 60 * 60 * 1000,
  maxReqs: 200,
  keyFn: (req) => req.authUser?.uid || req.ip || 'anon',
  errorMessage: 'Limite horário de envios B2B atingido. Aguarde antes de continuar os disparos.',
});

const b2bPdfUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_B2B_PDF_BYTES },
});

app.get('/api/b2b/status', requireAuth, requireRole(['admin']), (_req: AuthedRequest, res: Response) => {
  const mail = getB2BMailTransportStatus();
  const pinned = getPinnedB2BAttachment(UPLOAD_DIR);
  const engine = getB2BEngineStatus();
  res.json({
    ok: true,
    mail,
    geminiReady: engine.geminiReady,
    engine,
    pinnedAttachment: pinned.config,
  });
});

app.post(
  '/api/b2b/search',
  requireAuth,
  requireRole(['admin']),
  b2bSearchRateLimit,
  asyncRoute(async (req: AuthedRequest, res: Response) => {
    try {
      const body = (req.body || {}) as {
        regiao?: unknown;
        nicho?: unknown;
        quantidade?: unknown;
        existingEmails?: unknown;
        corporateOnly?: unknown;
        searchMode?: unknown;
        pageOffset?: unknown;
      };
      const regiao = typeof body.regiao === 'string' ? body.regiao.trim() : '';
      const nicho = typeof body.nicho === 'string' ? body.nicho.trim() : '';
      const quantidade = Math.min(25, Math.max(1, Math.round(Number(body.quantidade) || 10)));
      const existingEmails = Array.isArray(body.existingEmails)
        ? body.existingEmails.filter((item): item is string => typeof item === 'string').slice(0, 2000)
        : [];
      const corporateOnly = body.corporateOnly === true;
      const searchMode = body.searchMode === 'deep' ? 'deep' : 'fast';
      const pageOffset = Math.max(0, Math.min(15, Math.floor(Number(body.pageOffset) || 0)));

      const result = await searchVerifiedChileB2BLeads({
        regiao,
        nicho,
        quantidade,
        existingEmails,
        corporateOnly,
        searchMode,
        pageOffset,
      });
      res.json({ ok: true, ...result });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Falha ao buscar empresas reais no Chile.';
      res.status(400).json({ error: message });
    }
  }),
);

app.post(
  '/api/b2b/draft',
  requireAuth,
  requireRole(['admin']),
  b2bDraftRateLimit,
  asyncRoute(async (req: AuthedRequest, res: Response) => {
    try {
      const body = (req.body || {}) as {
        empresa?: unknown;
        responsavel?: unknown;
        regiao?: unknown;
        nicho?: unknown;
        siteOuRede?: unknown;
        stage?: unknown;
        tone?: unknown;
      };
      const stage =
        body.stage === 'followup_1' || body.stage === 'followup_2' ? body.stage : 'initial';
      const tone =
        body.tone === 'consultivo' || body.tone === 'direto' ? body.tone : 'executivo';
      const result = await generateSpanishB2BDraft({
        empresa: typeof body.empresa === 'string' ? body.empresa : '',
        responsavel: typeof body.responsavel === 'string' ? body.responsavel : '',
        regiao: typeof body.regiao === 'string' ? body.regiao : 'Chile',
        nicho: typeof body.nicho === 'string' ? body.nicho : 'Servicios Profesionales',
        siteOuRede: typeof body.siteOuRede === 'string' ? body.siteOuRede : undefined,
        stage,
        tone,
      });
      res.json({ ok: true, ...result });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Falha ao gerar rascunho em espanhol.';
      res.status(400).json({ error: message });
    }
  }),
);

app.post(
  '/api/b2b/attachment',
  requireAuth,
  requireRole(['admin']),
  uploadRateLimit,
  (req: AuthedRequest, res: Response) => {
    b2bPdfUpload.single('file')(req, res, (uploadErr) => {
      if (uploadErr) {
        const message = uploadErr instanceof Error ? uploadErr.message : 'Falha no upload do PDF institucional.';
        res.status(400).json({ error: message });
        return;
      }
      if (!req.file || !req.file.buffer) {
        res.status(400).json({ error: 'Selecione um arquivo PDF institucional (até 10 MB).' });
        return;
      }
      try {
        const config = savePinnedB2BAttachment({
          uploadDir: UPLOAD_DIR,
          buffer: req.file.buffer,
          originalFilename: req.file.originalname || 'DM Integra Chile - Alianza B2B (ES).pdf',
          uploadedBy: req.authUser?.email || req.authUser?.uid || 'admin',
        });
        res.json({ ok: true, pinnedAttachment: config });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'PDF inválido.' });
      }
    });
  },
);

app.delete('/api/b2b/attachment', requireAuth, requireRole(['admin']), (_req: AuthedRequest, res: Response) => {
  clearPinnedB2BAttachment(UPLOAD_DIR);
  res.json({ ok: true });
});

app.get('/api/b2b/attachment/download', requireAuth, requireRole(['admin']), (_req: AuthedRequest, res: Response) => {
  const pinned = getPinnedB2BAttachment(UPLOAD_DIR);
  if (!pinned.config || (!pinned.filePath && !pinned.buffer)) {
    res.status(404).json({ code: 'PINNED_PDF_MISSING', error: 'Nenhum PDF institucional fixado no servidor.' });
    return;
  }
  const safeName = pinned.config.filename.replace(/["\\\r\n]/g, '');
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (pinned.filePath) {
    res.sendFile(pinned.filePath);
    return;
  }
  res.end(pinned.buffer);
});

app.post(
  '/api/b2b/test-mail',
  requireAuth,
  requireRole(['admin']),
  b2bUtilityRateLimit,
  asyncRoute(async (req: AuthedRequest, res: Response) => {
    try {
      const body = (req.body || {}) as { to?: unknown };
      const target =
        typeof body.to === 'string' && body.to.trim()
          ? body.to.trim()
          : req.authUser?.email || '';
      const result = await sendB2BTestEmail({
        to: target,
        uploadDir: UPLOAD_DIR,
      });
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Falha ao enviar e-mail de teste.';
      res.status(400).json({ error: message });
    }
  }),
);

const b2bTrackRateLimit = createBoundedRateLimiter({
  windowMs: 60 * 1000,
  maxReqs: 240,
  keyFn: (req) => req.ip || 'anon',
  errorMessage: 'Muitas requisições de rastreamento.',
});

// Pixel 1x1 transparente para rastreamento real de abertura de e-mails B2B
app.get('/api/b2b/track/open/:tokenFile', b2bTrackRateLimit, (req: Request, res: Response) => {
  const rawParam = String(req.params.tokenFile || '').trim();
  const token = rawParam.endsWith('.gif') ? rawParam.slice(0, -4) : rawParam;
  if (isValidTrackingToken(token)) {
    try {
      recordB2BOpenEvent(UPLOAD_DIR, token, String(req.headers['user-agent'] || ''));
    } catch {
      // Never fail pixel response
    }
  }
  res.status(200);
  res.setHeader('Content-Type', 'image/gif');
  res.setHeader('Content-Length', String(TRANSPARENT_1X1_GIF_BUFFER.length));
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.end(TRANSPARENT_1X1_GIF_BUFFER);
});

app.get(
  '/api/b2b/tracking/summary',
  requireAuth,
  requireRole(['admin']),
  (_req: AuthedRequest, res: Response) => {
    const summary = getB2BTrackingSummary(UPLOAD_DIR);
    res.json(summary);
  },
);

app.post(
  '/api/b2b/tracking/register',
  requireAuth,
  requireRole(['admin']),
  b2bSendRateLimit,
  (req: AuthedRequest, res: Response) => {
    const body = (req.body || {}) as {
      campaignId?: unknown;
      campaignName?: unknown;
      prospectId?: unknown;
      prospectName?: unknown;
      prospectEmpresa?: unknown;
      to?: unknown;
      subject?: unknown;
      stepOrder?: unknown;
      stepTitle?: unknown;
      transport?: unknown;
    };
    const to = typeof body.to === 'string' ? body.to.trim().toLowerCase() : '';
    const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
    if (!to || !subject) {
      res.status(400).json({ error: 'Destinatário e assunto são obrigatórios para registrar rastreamento.' });
      return;
    }
    const allowedTransports = new Set(['smtp', 'brevo', 'resend', 'gmail_web', 'mailto']);
    const transport =
      typeof body.transport === 'string' && allowedTransports.has(body.transport)
        ? (body.transport as 'smtp' | 'brevo' | 'resend' | 'gmail_web' | 'mailto')
        : 'gmail_web';

    const record = registerB2BTrackedDelivery(UPLOAD_DIR, {
      campaignId: typeof body.campaignId === 'string' ? body.campaignId : undefined,
      campaignName: typeof body.campaignName === 'string' ? body.campaignName : undefined,
      prospectId: typeof body.prospectId === 'string' ? body.prospectId : undefined,
      prospectName: typeof body.prospectName === 'string' ? body.prospectName : undefined,
      prospectEmpresa: typeof body.prospectEmpresa === 'string' ? body.prospectEmpresa : undefined,
      to,
      subject,
      stepOrder: Number(body.stepOrder) || 1,
      stepTitle: typeof body.stepTitle === 'string' ? body.stepTitle : undefined,
      transport,
    });
    res.json({ ok: true, record });
  },
);

app.post(
  '/api/b2b/tracking/test-open',
  requireAuth,
  requireRole(['admin']),
  b2bUtilityRateLimit,
  (req: AuthedRequest, res: Response) => {
    const body = (req.body || {}) as { token?: unknown };
    const token = typeof body.token === 'string' ? body.token.trim() : '';
    if (!isValidTrackingToken(token)) {
      res.status(400).json({ error: 'Token de rastreamento inválido.' });
      return;
    }
    const result = recordB2BOpenEvent(UPLOAD_DIR, token, 'dm-admin-test');
    if (!result.found) {
      res.status(404).json({ error: 'Registro de envio não encontrado para este token.' });
      return;
    }
    res.json({ ok: true, record: result.record });
  },
);

app.post(
  '/api/b2b/send',
  requireAuth,
  requireRole(['admin']),
  b2bSendRateLimit,
  asyncRoute(async (req: AuthedRequest, res: Response) => {
    try {
      const body = (req.body || {}) as {
        to?: unknown;
        cc?: unknown;
        subject?: unknown;
        body?: unknown;
        attachPinnedPdf?: unknown;
        requirePinnedPdf?: unknown;
        campaignId?: unknown;
        campaignName?: unknown;
        prospectId?: unknown;
        prospectName?: unknown;
        prospectEmpresa?: unknown;
        stepOrder?: unknown;
        stepTitle?: unknown;
      };
      const trackingToken = generateTrackingToken();
      const forwardedProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https')
        .split(',')[0]
        .trim();
      const requestHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
        .split(',')[0]
        .trim();
      const trackingPixelUrl = buildSafePublicTrackingPixelUrl({
        token: trackingToken,
        requestProtocol: forwardedProto,
        requestHost,
      });

      const result = await sendB2BProposalEmail({
        to: typeof body.to === 'string' ? body.to : '',
        cc: typeof body.cc === 'string' ? body.cc : undefined,
        subject: typeof body.subject === 'string' ? body.subject : '',
        body: typeof body.body === 'string' ? body.body : '',
        uploadDir: UPLOAD_DIR,
        attachPinnedPdf: body.attachPinnedPdf !== false,
        requirePinnedPdf: body.requirePinnedPdf === true,
        trackingPixelUrl,
      });

      registerB2BTrackedDelivery(UPLOAD_DIR, {
        token: trackingToken,
        campaignId: typeof body.campaignId === 'string' ? body.campaignId : undefined,
        campaignName: typeof body.campaignName === 'string' ? body.campaignName : undefined,
        prospectId: typeof body.prospectId === 'string' ? body.prospectId : undefined,
        prospectName: typeof body.prospectName === 'string' ? body.prospectName : undefined,
        prospectEmpresa: typeof body.prospectEmpresa === 'string' ? body.prospectEmpresa : undefined,
        to: typeof body.to === 'string' ? body.to : '',
        subject: typeof body.subject === 'string' ? body.subject : '',
        stepOrder: Number(body.stepOrder) || 1,
        stepTitle: typeof body.stepTitle === 'string' ? body.stepTitle : undefined,
        transport: result.transport,
        sentAt: result.sentAt,
      });

      res.json({
        ...result,
        trackingToken,
        trackingPixelActive: Boolean(trackingPixelUrl),
      });
    } catch (err) {
      if (err instanceof PinnedAttachmentMissingError) {
        res.status(409).json({ code: err.code, error: err.message });
        return;
      }
      const message = err instanceof Error ? err.message : 'Falha ao disparar o e-mail B2B.';
      res.status(400).json({ error: message });
    }
  }),
);

// -----------------------------------------------------------------------------
// 1. /api/ai/diagnostico — Refina parecer orientativo (público ou autenticado)
// -----------------------------------------------------------------------------
app.post('/api/ai/diagnostico', optionalAuth, publicDiagnosticoRateLimit, asyncRoute(async (req: AuthedRequest, res: Response) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const rawSize = Buffer.byteLength(JSON.stringify(body), 'utf8');
  if (rawSize > 256 * 1024) {
    res.status(413).json({ error: 'Carga de dados do diagnóstico excede o limite máximo permitido (256 KB).' });
    return;
  }
  if (!body.answers || !Array.isArray(body.regrasAcionadas)) {
    res.status(400).json({ error: 'Dados do diagnóstico incompletos.' });
    return;
  }
  const wantsStream = req.headers['x-ai-progress'] === '1';
  const effectiveUser = req.authUser || {
    uid: `anon_${crypto.createHash('sha256').update(String(req.ip || 'public')).digest('hex').slice(0, 12)}`,
    email: 'public@dm-integra.local',
    role: 'cliente',
  };
  await runAiRouteExecution(effectiveUser, wantsStream, res, buildDiagnosticoSpec(body), aiRouteDeps);
}));

// -----------------------------------------------------------------------------
// 2. /api/ai/parecer — Parecer Técnico confrontado com Base Legal (admin/consultor)
// -----------------------------------------------------------------------------
app.post(
  '/api/ai/parecer',
  requireAuth,
  requireRole(['admin', 'consultor']),
  aiRateLimit,
  asyncRoute(async (req: AuthedRequest, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const wantsStream = req.headers['x-ai-progress'] === '1';
    await runAiRouteExecution(req.authUser, wantsStream, res, buildParecerSpec(body), aiRouteDeps);
  }),
);

// -----------------------------------------------------------------------------
// 3. /api/ai/analisar-documento — Análise multimodal sugestiva (staff, com anexo)
// -----------------------------------------------------------------------------
app.post(
  '/api/ai/analisar-documento',
  requireAuth,
  requireRole(['admin', 'consultor', 'assistente']),
  aiRateLimit,
  asyncRoute(async (req: AuthedRequest, res: Response) => {
    const rawBody = (req.body || {}) as Record<string, unknown>;
    const body = await enrichBodyWithRemoteAttachment(rawBody);
    const wantsStream = req.headers['x-ai-progress'] === '1';
    await runAiRouteExecution(req.authUser, wantsStream, res, buildAnalisarDocumentoSpec(body, UPLOAD_DIR), aiRouteDeps);
  }),
);

// -----------------------------------------------------------------------------
// 4. /api/ai/custos — Referência estimada de taxas SERMIG / CNJ / Tradução
// -----------------------------------------------------------------------------
app.post(
  '/api/ai/custos',
  requireAuth,
  requireRole(['admin', 'consultor']),
  aiRateLimit,
  asyncRoute(async (req: AuthedRequest, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const wantsStream = req.headers['x-ai-progress'] === '1';
    await runAiRouteExecution(req.authUser, wantsStream, res, buildCustosSpec(body), aiRouteDeps);
  }),
);

// -----------------------------------------------------------------------------
// 5. /api/ai/proposta — Parecer de proposta de parceiro confrontado com legalSources
// -----------------------------------------------------------------------------
app.post(
  '/api/ai/proposta',
  requireAuth,
  requireRole(['admin', 'consultor']),
  aiRateLimit,
  asyncRoute(async (req: AuthedRequest, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const wantsStream = req.headers['x-ai-progress'] === '1';
    await runAiRouteExecution(req.authUser, wantsStream, res, buildPropostaSpec(body), aiRouteDeps);
  }),
);

// -----------------------------------------------------------------------------
// 6. /api/ai/norma — Análise e comparação de atualização normativa (texto e/ou anexo)
// -----------------------------------------------------------------------------
app.post(
  '/api/ai/norma',
  requireAuth,
  requireRole(['admin', 'consultor']),
  aiRateLimit,
  asyncRoute(async (req: AuthedRequest, res: Response) => {
    const rawBody = (req.body || {}) as Record<string, unknown>;
    const body = await enrichBodyWithRemoteAttachment(rawBody);
    const wantsStream = req.headers['x-ai-progress'] === '1';
    await runAiRouteExecution(req.authUser, wantsStream, res, buildNormaSpec(body, UPLOAD_DIR), aiRouteDeps);
  }),
);

// -----------------------------------------------------------------------------
// 7. /api/ai/norma-verificar — Verificação online SERMIG/BCN via Google Search Grounding
// -----------------------------------------------------------------------------
app.post(
  '/api/ai/norma-verificar',
  requireAuth,
  requireRole(['admin', 'consultor']),
  aiRateLimit,
  asyncRoute(async (req: AuthedRequest, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    if (!body.currentSource || typeof body.currentSource !== 'object') {
      res.status(400).json({ error: 'Informe a norma atual para consulta oficial.' });
      return;
    }
    const wantsStream = req.headers['x-ai-progress'] === '1';
    await runAiRouteExecution(req.authUser, wantsStream, res, buildNormaVerificarSpec(body), aiRouteDeps);
  }),
);

// -----------------------------------------------------------------------------
// 7b. /api/ai/parceiros-sinergia — Análise de sinergia perfil x parceiros (público)
// -----------------------------------------------------------------------------
app.post('/api/ai/parceiros-sinergia', publicSynergyRateLimit, asyncRoute(async (req: Request, res: Response) => {
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const rawSize = Buffer.byteLength(JSON.stringify(body), 'utf8');
  if (rawSize > 64 * 1024) {
    res.status(413).json({ error: 'Dados enviados excedem o limite permitido (64 KB).' });
    return;
  }

  const sanitized = sanitizeSynergyInput(body);
  if (!sanitized.ok) {
    res.status(400).json({ error: sanitized.error });
    return;
  }

  const outcome = await analyzePartnerSynergy({
    profile: sanitized.profile,
    partners: sanitized.partners,
  });

  res.setHeader('X-AI-Trace-Id', outcome.traceId);
  if (!outcome.ok) {
    res.setHeader('X-AI-Mode', 'error');
    res.status(outcome.statusCode).json({ error: outcome.error, code: outcome.code, traceId: outcome.traceId });
    return;
  }

  res.setHeader(
    'X-AI-Mode',
    outcome.localFallback ? 'fallback_rules' : outcome.usedFallbackModel ? 'reserva' : 'principal',
  );
  res.status(200).json(outcome.data);
}));

// -----------------------------------------------------------------------------
// 7b2. /api/ai/faq — FAQ Inteligente estritamente ancorado na Base Legal interna
// -----------------------------------------------------------------------------
app.post('/api/ai/faq', publicFaqRateLimit, asyncRoute(async (req: Request, res: Response) => {
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const rawSize = Buffer.byteLength(JSON.stringify(body), 'utf8');
  if (rawSize > 64 * 1024) {
    res.status(413).json({ error: 'Dados enviados excedem o limite permitido (64 KB).' });
    return;
  }

  const sanitized = sanitizeFaqLegalInput(body);
  if (!sanitized.ok) {
    res.status(400).json({ error: sanitized.error });
    return;
  }

  const outcome = await answerFaqFromLegalBase({
    input: sanitized.input,
  });

  res.setHeader('X-AI-Trace-Id', outcome.traceId);
  if (!outcome.ok) {
    res.setHeader('X-AI-Mode', 'error');
    res.status(outcome.statusCode).json({ error: outcome.error, code: outcome.code, traceId: outcome.traceId });
    return;
  }

  res.setHeader(
    'X-AI-Mode',
    outcome.localFallback ? 'fallback_rules' : outcome.usedFallbackModel ? 'reserva' : 'principal',
  );
  res.status(200).json(outcome.data);
}));

// -----------------------------------------------------------------------------
// 7c. /api/testimonials/upload-video — Upload de vídeo curto gravado via webcam
// -----------------------------------------------------------------------------
app.post('/api/testimonials/upload-video', testimonialVideoRateLimit, (req: Request, res: Response) => {
  uploadTestimonialVideo.single('video')(req, res, (err: unknown) => {
    if (err) {
      const msg = err instanceof Error ? err.message : 'Falha ao enviar o vídeo do depoimento.';
      const statusCode = msg.toLowerCase().includes('large') ? 413 : 400;
      res.status(statusCode).json({ error: msg });
      return;
    }
    if (!req.file || !req.file.buffer) {
      res.status(400).json({ error: 'Nenhum arquivo de vídeo enviado.' });
      return;
    }

    const saved = saveValidatedTestimonialVideo({
      buffer: req.file.buffer,
      declaredMime: req.file.mimetype,
      uploadDir: UPLOAD_DIR,
    });

    if (!saved.ok) {
      res.status(saved.statusCode).json({ error: saved.error });
      return;
    }

    res.status(201).json({
      url: saved.url,
      filename: saved.filename,
      mimeType: saved.mimeType,
      size: saved.size,
    });
  });
});

// -----------------------------------------------------------------------------
// 7d. /api/explainer-videos/upload — Upload autenticado de vídeos explicativos (Admin/Consultor)
// -----------------------------------------------------------------------------
app.post(
  '/api/explainer-videos/upload',
  requireAuth,
  requireRole(['admin', 'consultor']),
  (req: AuthedRequest, res: Response) => {
    uploadExplainerVideo.single('video')(req, res, (err: unknown) => {
      if (err) {
        const msg = err instanceof Error ? err.message : 'Falha ao enviar o vídeo explicativo.';
        const statusCode = msg.toLowerCase().includes('large') ? 413 : 400;
        res.status(statusCode).json({ error: msg });
        return;
      }
      if (!req.file || !req.file.buffer) {
        res.status(400).json({ error: 'Nenhum arquivo de vídeo enviado.' });
        return;
      }

      const saved = saveValidatedExplainerVideo({
        buffer: req.file.buffer,
        declaredMime: req.file.mimetype,
        uploadDir: UPLOAD_DIR,
      });

      if (!saved.ok) {
        res.status(saved.statusCode).json({ error: saved.error });
        return;
      }

      res.status(201).json({
        url: saved.url,
        filename: saved.filename,
        mimeType: saved.mimeType,
        size: saved.size,
      });
    });
  },
);

app.delete(
  '/api/explainer-videos/:filename',
  requireAuth,
  requireRole(['admin', 'consultor']),
  (req: AuthedRequest, res: Response) => {
    try {
      const deleted = deleteValidatedExplainerVideo({
        filename: req.params.filename || '',
        uploadDir: UPLOAD_DIR,
      });
      if (!deleted) {
        res.status(404).json({ error: 'Vídeo não encontrado.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Nome de arquivo de vídeo inválido.',
      });
    }
  },
);

// -----------------------------------------------------------------------------
// 8. /api/legal/sermig-check — Verificação HTTP ao vivo dos portais oficiais SERMIG / BCN / Gov
// -----------------------------------------------------------------------------
app.post(
  '/api/legal/sermig-check',
  requireAuth,
  requireRole(['admin', 'consultor']),
  asyncRoute(async (req: AuthedRequest, res: Response) => {
    const body = (req.body || {}) as { sources?: unknown };
    if (!Array.isArray(body.sources) || body.sources.length === 0) {
      res.status(400).json({ error: 'Informe ao menos uma norma oficial para verificação.' });
      return;
    }
    const cleanSources: SermigSourceCheckInput[] = body.sources
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item) => ({
        id: typeof item.id === 'string' ? item.id.slice(0, 128) : '',
        titulo: typeof item.titulo === 'string' ? item.titulo.slice(0, 240) : 'Norma oficial',
        url: typeof item.url === 'string' ? item.url.slice(0, 600) : '',
      }))
      .filter((item) => Boolean(item.id));

    if (cleanSources.length === 0) {
      res.status(400).json({ error: 'Nenhuma norma válida encontrada na solicitação.' });
      return;
    }

    try {
      const report = await runBatchOfficialLegalCheck(cleanSources);
      res.json(report);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Erro ao verificar disponibilidade das fontes SERMIG/BCN.',
      });
    }
  }),
);

app.get('/api/legal/sermig-check/health', (_req, res) => {
  res.json({ ok: true, mode: IS_VERCEL ? 'vercel-serverless' : 'node-server' });
});

// =============================================================================
// Banco de Dados Local Embarcado (SQLite via node:sqlite) — Sem Limite de Cota
// =============================================================================
app.get('/api/db/health', (_req, res) => {
  try {
    getLocalSqliteStore();
    res.json({
      ok: true,
      engine: 'sqlite',
      quotaLimited: false,
      realtime: 'sse',
    });
  } catch {
    res.status(500).json({ ok: false, error: 'Banco de dados local indisponível.' });
  }
});

// Server-Sent Events (SSE): envia apenas sinal de alteração (coleção/docId) — sem payloads sensíveis
const SSE_PUBLIC_COLLECTIONS = new Set([
  'siteContent',
  'partnersPublic',
  'legalSources',
  'visaCategories',
  'visaRequirements',
  'diagnosticRuleVersions',
  'mediaAssets',
  'clientTestimonials',
  'config',
]);
const MAX_SSE_CLIENTS = 200;
let activeSseClients = 0;

// Short-lived one-time tickets so EventSource authenticates without placing JWTs in URLs
const SSE_TICKET_TTL_MS = 60_000;
const MAX_SSE_TICKETS = 500;
const sseAuthTickets = new Map<string, { uid: string; expiresAt: number }>();

function pruneExpiredSseTickets(now = Date.now()): void {
  for (const [key, entry] of sseAuthTickets) {
    if (entry.expiresAt <= now) {
      sseAuthTickets.delete(key);
    }
  }
}

app.post('/api/db/events-ticket', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.authUser?.uid || '';
  if (!uid) {
    res.status(401).json({ error: 'Autenticação necessária.' });
    return;
  }
  const now = Date.now();
  pruneExpiredSseTickets(now);
  while (sseAuthTickets.size >= MAX_SSE_TICKETS) {
    const oldest = sseAuthTickets.keys().next().value;
    if (!oldest) break;
    sseAuthTickets.delete(oldest);
  }
  const ticket = crypto.randomBytes(24).toString('base64url');
  sseAuthTickets.set(ticket, { uid, expiresAt: now + SSE_TICKET_TTL_MS });
  res.json({ ticket, expiresInMs: SSE_TICKET_TTL_MS });
});

app.get('/api/db/events', optionalAuth, (req: AuthedRequest, res: Response) => {
  if (activeSseClients >= MAX_SSE_CLIENTS) {
    res.status(503).json({ error: 'Limite de conexões em tempo real atingido. Tente novamente em instantes.' });
    return;
  }
  activeSseClients += 1;
  let cleaned = false;

  let ticketAuthed = false;
  const rawTicket = typeof req.query.ticket === 'string' ? req.query.ticket.trim() : '';
  if (rawTicket) {
    const entry = sseAuthTickets.get(rawTicket);
    sseAuthTickets.delete(rawTicket); // single-use consumption
    if (entry && entry.expiresAt > Date.now() && entry.uid) {
      ticketAuthed = true;
    }
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();
  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, ts: Date.now() })}\n\n`);

  const isAuthenticatedSubscriber = Boolean(req.authUser?.uid) || ticketAuthed;
  const store = getLocalSqliteStore();
  const unsubscribe = store.subscribeChanges((ev) => {
    const rootCollection = String(ev.collectionPath || '').split('/')[0];
    if (!isAuthenticatedSubscriber && !SSE_PUBLIC_COLLECTIONS.has(rootCollection)) {
      return;
    }
    try {
      res.write(`event: change\ndata: ${JSON.stringify(ev)}\n\n`);
    } catch {
      // client disconnected
    }
  });

  const keepAlive = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      // ignore
    }
  }, 25000);

  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    activeSseClients = Math.max(0, activeSseClients - 1);
    clearInterval(keepAlive);
    unsubscribe();
    try {
      res.end();
    } catch {
      // ignore already closed socket
    }
  };

  req.on('close', cleanup);
  req.on('error', cleanup);
});

app.post('/api/db/get', optionalAuth, (req: AuthedRequest, res: Response) => {
  try {
    const docPath = typeof req.body?.path === 'string' ? req.body.path : '';
    const store = getLocalSqliteStore();
    const actor = resolveDbActor(
      store,
      req.authUser
        ? { uid: req.authUser.uid, email: req.authUser.email, emailVerified: req.authUser.email_verified === true }
        : null,
      getAdminEmails(),
    );
    const existing = store.getDoc(docPath);
    const decision = canReadDocument(store, actor, docPath, existing?.data || null);
    if (!decision.allowed) {
      res.status(403).json({
        code: 'permission-denied',
        error: decision.reason || 'Permissão insuficiente para leitura.',
      });
      return;
    }
    if (!existing) {
      res.json({ exists: false, id: docPath.split('/').pop() || '', data: null });
      return;
    }
    res.json({ exists: true, id: existing.id, path: existing.path, data: existing.data });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Caminho inválido.' });
  }
});

app.post('/api/db/query', optionalAuth, (req: AuthedRequest, res: Response) => {
  try {
    const collectionPath = typeof req.body?.collectionPath === 'string' ? req.body.collectionPath : '';
    const whereFilters = Array.isArray(req.body?.where) ? (req.body.where as LocalWhereFilter[]) : [];
    const orderByClauses = Array.isArray(req.body?.orderBy) ? (req.body.orderBy as LocalOrderByClause[]) : [];
    const limitNum = typeof req.body?.limit === 'number' && Number.isFinite(req.body.limit) ? req.body.limit : undefined;

    const store = getLocalSqliteStore();
    const actor = resolveDbActor(
      store,
      req.authUser
        ? { uid: req.authUser.uid, email: req.authUser.email, emailVerified: req.authUser.email_verified === true }
        : null,
      getAdminEmails(),
    );
    const decision = canQueryCollection(actor, collectionPath);
    if (!decision.allowed) {
      res.status(403).json({
        code: 'permission-denied',
        error: decision.reason || 'Permissão insuficiente para consultar esta coleção.',
      });
      return;
    }

    const rawDocs = store.listCollection(collectionPath, {
      where: whereFilters,
      orderBy: orderByClauses,
    });
    let readable = filterReadableDocs(store, actor, collectionPath, rawDocs);
    if (limitNum && limitNum > 0 && readable.length > limitNum) {
      readable = readable.slice(0, limitNum);
    }

    res.json({
      docs: readable.map((d) => ({
        id: d.id,
        path: d.path,
        data: d.data,
      })),
    });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Consulta inválida.' });
  }
});

app.post('/api/db/write', optionalAuth, (req: AuthedRequest, res: Response) => {
  try {
    const op = req.body?.op as 'set' | 'update' | 'delete';
    const docPath = typeof req.body?.path === 'string' ? req.body.path : '';
    const data =
      req.body?.data && typeof req.body.data === 'object' && !Array.isArray(req.body.data)
        ? (req.body.data as Record<string, unknown>)
        : undefined;
    const merge = Boolean(req.body?.merge);

    if (op !== 'set' && op !== 'update' && op !== 'delete') {
      res.status(400).json({ error: 'Operação de escrita inválida.' });
      return;
    }

    const store = getLocalSqliteStore();
    const actor = resolveDbActor(
      store,
      req.authUser
        ? { uid: req.authUser.uid, email: req.authUser.email, emailVerified: req.authUser.email_verified === true }
        : null,
      getAdminEmails(),
    );
    const decision = canWriteDocument(store, actor, op, docPath, data);
    if (!decision.allowed) {
      res.status(403).json({
        code: 'permission-denied',
        error: decision.reason || 'Permissão insuficiente para escrita.',
      });
      return;
    }

    if (op === 'set') {
      const saved = store.setDoc(docPath, data || {}, { merge });
      res.json({ ok: true, id: saved.id, path: saved.path });
      return;
    }
    if (op === 'update') {
      const updated = store.updateDoc(docPath, data || {});
      res.json({ ok: true, id: updated.id, path: updated.path });
      return;
    }
    const deleted = store.deleteDoc(docPath);
    res.json({ ok: true, deleted });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erro ao gravar registro.';
    const status = msg.startsWith('not-found:') ? 404 : 400;
    res.status(status).json({ error: msg });
  }
});

app.post('/api/db/batch', optionalAuth, (req: AuthedRequest, res: Response) => {
  try {
    const ops = Array.isArray(req.body?.ops) ? (req.body.ops as LocalBatchOp[]) : [];
    if (ops.length === 0) {
      res.json({ ok: true, count: 0 });
      return;
    }
    if (ops.length > 500) {
      res.status(400).json({ error: 'Limite de 500 operações por lote excedido.' });
      return;
    }

    const store = getLocalSqliteStore();
    const actor = resolveDbActor(
      store,
      req.authUser
        ? { uid: req.authUser.uid, email: req.authUser.email, emailVerified: req.authUser.email_verified === true }
        : null,
      getAdminEmails(),
    );

    for (const op of ops) {
      if (!op || (op.type !== 'set' && op.type !== 'update' && op.type !== 'delete')) {
        res.status(400).json({ error: 'Operação inválida no lote.' });
        return;
      }
      const decision = canWriteDocument(store, actor, op.type, op.path, op.data);
      if (!decision.allowed) {
        res.status(403).json({
          code: 'permission-denied',
          error: decision.reason || `Permissão insuficiente para ${op.path}.`,
        });
        return;
      }
    }

    const count = store.runBatch(ops);
    res.json({ ok: true, count });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erro ao executar lote.';
    const status = msg.startsWith('not-found:') ? 404 : 400;
    res.status(status).json({ error: msg });
  }
});

app.get('/api/db/stats', requireAuth, requireRole(['admin', 'consultor', 'assistente']), (_req, res) => {
  try {
    const stats = getLocalSqliteStore().getStats();
    res.json({
      ok: true,
      engine: 'sqlite',
      quotaLimited: false,
      ...stats,
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Erro ao ler estatísticas.' });
  }
});

app.get('/api/db/export', requireAuth, requireRole(['admin']), (_req, res) => {
  try {
    const collections = getLocalSqliteStore().exportAllCollections();
    res.json({
      exportedAt: new Date().toISOString(),
      engine: 'sqlite',
      collections,
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Erro ao exportar banco.' });
  }
});

app.post('/api/db/import', requireAuth, requireRole(['admin']), (req, res) => {
  try {
    const raw = req.body?.collections ?? req.body;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      res.status(400).json({ error: 'Formato JSON inválido. Esperado objeto com coleções.' });
      return;
    }
    const merge = req.body?.merge !== false;
    const result = getLocalSqliteStore().importCollections(
      raw as Record<string, Record<string, Record<string, unknown>> | Array<Record<string, unknown>>>,
      { merge },
    );
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Erro ao importar JSON.' });
  }
});

// Garantir resposta JSON limpa para qualquer rota /api/* inexistente (evita HTML 404)
app.all('/api/*', (_req, res) => {
  res.status(404).json({ error: 'Rota de API não encontrada.' });
});

// Middleware de erro para rotas /api/* (ex.: 413 Payload Too Large ou JSON malformado)
app.use('/api', (err: unknown, _req: express.Request, res: Response, next: NextFunction) => {
  const e = err as { type?: string; status?: number; statusCode?: number; message?: string };
  if (e?.type === 'entity.too.large' || e?.status === 413 || e?.statusCode === 413) {
    res.status(413).json({ error: 'Os dados ou arquivo enviados excedem o limite permitido pelo servidor (12 MB).' });
    return;
  }
  if (err instanceof SyntaxError && (e?.status === 400 || e?.statusCode === 400)) {
    res.status(400).json({ error: 'Formato JSON inválido na solicitação enviada.' });
    return;
  }
  if (!res.headersSent && err) {
    res.status(e?.status || 500).json({ error: 'Falha interna ao processar a solicitação na API.' });
    return;
  }
  next(err);
});

// =============================================================================
// Vite Dev Middleware / Production Static Serving (somente fora da Vercel)
// Na Vercel, arquivos estáticos são servidos pelo CDN (dist/) e /api/* via api/index.ts
// =============================================================================
async function startServer() {
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const vitePkg = 'vite';
    const { createServer: createViteServer } = await import(/* @vite-ignore */ vitePkg);
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      plugins: disableHmr
        ? [
            {
              name: 'disable-vite-client-ws-when-hmr-off',
              transform(code: string, id: string) {
                if (id.includes('vite/dist/client/client.mjs')) {
                  return code
                    .replace('await wsTransport.connect(handlers);', 'return;')
                    .replace('await wsTransport.disconnect();', 'return;')
                    .replace('wsTransport.send(data);', 'return;');
                }
                return null;
              },
            },
          ]
        : [],
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : { server: httpServer },
        ws: disableHmr ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(
      express.static(distDir, {
        maxAge: '365d',
        immutable: true,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (/\.(webp|svg|png|jpe?g|woff2|js|css)$/i.test(filePath)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      }),
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Servidor D&M Integra Chile ativo em http://localhost:${PORT}`);
  });
}

if (!IS_VERCEL && process.env.NODE_ENV !== 'test' && process.env.DM_SKIP_LISTEN !== '1') {
  void startServer();
}

export { app };
export default app;
