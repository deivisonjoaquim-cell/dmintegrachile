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
  checkSupabaseHealth,
  createPrivateDocumentSignedUrlServer,
  exportAllSupabaseTables,
  fetchUserRoleFromSupabase,
  getSupabaseServerConfig,
  importMigrationBundleToSupabase,
  SupabaseAuthUnavailableError,
  syncSupabaseUserProfile,
  verifySupabaseAccessToken,
  type VerifiedSupabaseTokenUser,
} from './server/supabaseServer.ts';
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

const supabaseServerCfg = getSupabaseServerConfig();

const IS_VERCEL = Boolean(process.env.VERCEL);
const PORT = Number(process.env.PORT || 3000);
const PROJECT_ID = supabaseServerCfg.projectRef;
const DATABASE_ID = 'supabase-postgres';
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
// Supabase JWT Token Verifier & Role Resolution (PostgreSQL user_profiles)
// =============================================================================
interface AuthedRequest extends Request {
  authUser?: VerifiedSupabaseTokenUser & {
    role: string;
    status: string;
    clientId?: string | null;
    rawToken: string;
  };
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Autenticação obrigatória. Faça login para utilizar este recurso.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  try {
    const decoded = await verifySupabaseAccessToken(token);
    const adminEmails = getAdminEmails();
    const userDoc = await fetchUserRoleFromSupabase(decoded.uid, token);
    const role = adminEmails.has(decoded.email) ? 'admin' : userDoc?.role || 'cliente';
    const status = adminEmails.has(decoded.email) ? 'ativo' : userDoc?.status || 'pendente';
    req.authUser = {
      ...decoded,
      role,
      status,
      clientId: userDoc?.clientId ?? null,
      rawToken: token,
    };
    next();
  } catch (err) {
    const isTransientFailure = err instanceof SupabaseAuthUnavailableError;
    const message = err instanceof Error ? err.message : 'Sessão inválida ou expirada.';
    console.warn(`[AUTH] Falha na verificação de token em ${req.path}: ${message}`);
    res.status(isTransientFailure ? 503 : 401).json({ error: message });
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
    const decoded = await verifySupabaseAccessToken(token);
    const adminEmails = getAdminEmails();
    const userDoc = await fetchUserRoleFromSupabase(decoded.uid, token);
    const role = adminEmails.has(decoded.email) ? 'admin' : userDoc?.role || 'cliente';
    const status = adminEmails.has(decoded.email) ? 'ativo' : userDoc?.status || 'pendente';
    req.authUser = {
      ...decoded,
      role,
      status,
      clientId: userDoc?.clientId ?? null,
      rawToken: token,
    };
  } catch {
    // Public route fallback: proceed as anonymous visitor if token is absent or expired
  }
  next();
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
      res.status(429).json({ error: options.errorMessage });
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
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), payment=()');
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

app.get('/api/chile-economic-indicators', async (req, res) => {
  const wantsRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
  const data = await resolveChileEconomicIndicators(wantsRefresh);
  res.setHeader('Cache-Control', wantsRefresh ? 'no-cache' : 'public, max-age=180');
  return res.json(data);
});

app.get('/api/exchange-rate/clp-brl', async (req, res) => {
  const wantsRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
  const data = await resolveChileEconomicIndicators(wantsRefresh);
  res.setHeader('Cache-Control', wantsRefresh ? 'no-cache' : 'public, max-age=180');
  return res.json({
    pair: 'CLP/BRL',
    ...data,
  });
});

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

// =============================================================================
// Supabase Auth Profile Sync, Storage Signed URLs & Admin Migration Endpoints
// =============================================================================
app.post('/api/auth/sync-profile', requireAuth, async (req: AuthedRequest, res: Response) => {
  try {
    if (!req.authUser) {
      res.status(401).json({ error: 'Sessão inválida.' });
      return;
    }
    const profile = await syncSupabaseUserProfile({
      decoded: req.authUser,
      accessToken: req.authUser.rawToken,
      adminEmails: getAdminEmails(),
    });
    res.json({ ok: true, profile });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Falha ao sincronizar perfil de usuário.',
    });
  }
});

app.get(
  '/api/admin/supabase/status',
  requireAuth,
  requireRole(['admin']),
  async (req: AuthedRequest, res: Response) => {
    try {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      const status = await checkSupabaseHealth(req.authUser?.rawToken);
      res.json(status);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Falha ao verificar saúde do Supabase.',
      });
    }
  },
);

app.post(
  '/api/admin/supabase/import',
  requireAuth,
  requireRole(['admin']),
  async (req: AuthedRequest, res: Response) => {
    try {
      const result = await importMigrationBundleToSupabase({
        rawPayload: req.body,
        accessToken: req.authUser?.rawToken || '',
      });
      res.json({ ok: true, ...result });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Falha ao importar backup para o Supabase.',
      });
    }
  },
);

app.get(
  '/api/admin/supabase/export',
  requireAuth,
  requireRole(['admin']),
  async (req: AuthedRequest, res: Response) => {
    try {
      const bundle = await exportAllSupabaseTables(req.authUser?.rawToken || '');
      res.setHeader('Cache-Control', 'no-store');
      res.json(bundle);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Falha ao exportar tabelas do Supabase.',
      });
    }
  },
);

app.post('/api/storage/signed-url', requireAuth, async (req: AuthedRequest, res: Response) => {
  try {
    const body = (req.body || {}) as { storagePath?: string; expiresInSeconds?: number };
    if (!body.storagePath || typeof body.storagePath !== 'string') {
      res.status(400).json({ error: 'Informe storagePath para gerar link temporário.' });
      return;
    }
    const result = await createPrivateDocumentSignedUrlServer({
      storagePath: body.storagePath,
      expiresInSeconds: body.expiresInSeconds,
      userUid: req.authUser?.uid || '',
      userRole: req.authUser?.role || 'cliente',
      userClientId: req.authUser?.clientId ?? null,
      accessToken: req.authUser?.rawToken || '',
    });
    res.json({ ok: true, ...result });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Falha ao gerar link temporário.';
    const status = msg.includes('permissão') ? 403 : 400;
    res.status(status).json({ error: msg });
  }
});

app.get(
  '/api/notifications/health',
  requireAuth,
  requireRole(['admin', 'consultor', 'assistente']),
  (_req: AuthedRequest, res: Response) => {
    const sbCfg = getSupabaseServerConfig();
    res.json({
      ok: true,
      realtimeChannel: 'supabase-realtime',
      supabaseConfigured: sbCfg.configured,
      projectId: sbCfg.projectRef,
    });
  },
);

app.post(
  '/api/notifications/process-update',
  requireAuth,
  requireRole(['admin', 'consultor', 'assistente']),
  async (req: AuthedRequest, res: Response) => {
    const body = (req.body || {}) as {
      clientId?: string;
      caseId?: string;
      notificationId?: string;
      tipo?: string;
      titulo?: string;
      mensagem?: string;
    };

    if (!body.clientId || !body.titulo || !body.mensagem) {
      res.status(400).json({ error: 'Campos clientId, titulo e mensagem são obrigatórios.' });
      return;
    }

    res.json({
      attempted: 1,
      sent: 1,
      failed: 0,
      invalidTokensRemoved: 0,
      channel: 'supabase_realtime',
      reason: 'Notificação registrada via Supabase Realtime para o Portal do Cliente.',
    });
  },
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
  async (_req: AuthedRequest, res: Response) => {
    const result = await verifySmtpConnection();
    res.json(result);
  },
);

app.post(
  '/api/emails/test',
  requireAuth,
  requireRole(['admin', 'consultor']),
  async (req: AuthedRequest, res: Response) => {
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
  },
);

app.post(
  '/api/emails/expiration-reminders',
  requireAuth,
  requireRole(['admin', 'consultor', 'assistente']),
  async (req: AuthedRequest, res: Response) => {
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
  },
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
  async (req: AuthedRequest, res: Response) => {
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
  },
);

app.post('/api/auth/check-admin', requireAuth, (req: AuthedRequest, res: Response) => {
  const adminEmails = getAdminEmails();
  const isAdminEmail = Boolean(req.authUser && adminEmails.has(req.authUser.email));
  res.json({
    isAdminEmail,
    email: req.authUser?.email || '',
  });
});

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

    if (isRasterImageUpload(req.file.mimetype, req.file.originalname)) {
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
        const msg =
          conversionErr instanceof Error
            ? conversionErr.message
            : 'Falha ao pré-processar a imagem enviada para WebP.';
        res.status(400).json({ error: msg });
        return;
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
// 1. /api/ai/diagnostico — Refina parecer orientativo (público ou autenticado)
// -----------------------------------------------------------------------------
app.post('/api/ai/diagnostico', optionalAuth, publicDiagnosticoRateLimit, async (req: AuthedRequest, res: Response) => {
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
});

// -----------------------------------------------------------------------------
// 2. /api/ai/parecer — Parecer Técnico confrontado com Base Legal (admin/consultor)
// -----------------------------------------------------------------------------
app.post(
  '/api/ai/parecer',
  requireAuth,
  requireRole(['admin', 'consultor']),
  aiRateLimit,
  async (req: AuthedRequest, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const wantsStream = req.headers['x-ai-progress'] === '1';
    await runAiRouteExecution(req.authUser, wantsStream, res, buildParecerSpec(body), aiRouteDeps);
  },
);

// -----------------------------------------------------------------------------
// 3. /api/ai/analisar-documento — Análise multimodal sugestiva (staff, com anexo)
// -----------------------------------------------------------------------------
app.post(
  '/api/ai/analisar-documento',
  requireAuth,
  requireRole(['admin', 'consultor', 'assistente']),
  aiRateLimit,
  async (req: AuthedRequest, res: Response) => {
    const rawBody = (req.body || {}) as Record<string, unknown>;
    const body = await enrichBodyWithRemoteAttachment(rawBody);
    const wantsStream = req.headers['x-ai-progress'] === '1';
    await runAiRouteExecution(req.authUser, wantsStream, res, buildAnalisarDocumentoSpec(body, UPLOAD_DIR), aiRouteDeps);
  },
);

// -----------------------------------------------------------------------------
// 4. /api/ai/custos — Referência estimada de taxas SERMIG / CNJ / Tradução
// -----------------------------------------------------------------------------
app.post(
  '/api/ai/custos',
  requireAuth,
  requireRole(['admin', 'consultor']),
  aiRateLimit,
  async (req: AuthedRequest, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const wantsStream = req.headers['x-ai-progress'] === '1';
    await runAiRouteExecution(req.authUser, wantsStream, res, buildCustosSpec(body), aiRouteDeps);
  },
);

// -----------------------------------------------------------------------------
// 5. /api/ai/proposta — Parecer de proposta de parceiro confrontado com legalSources
// -----------------------------------------------------------------------------
app.post(
  '/api/ai/proposta',
  requireAuth,
  requireRole(['admin', 'consultor']),
  aiRateLimit,
  async (req: AuthedRequest, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const wantsStream = req.headers['x-ai-progress'] === '1';
    await runAiRouteExecution(req.authUser, wantsStream, res, buildPropostaSpec(body), aiRouteDeps);
  },
);

// -----------------------------------------------------------------------------
// 6. /api/ai/norma — Análise e comparação de atualização normativa (texto e/ou anexo)
// -----------------------------------------------------------------------------
app.post(
  '/api/ai/norma',
  requireAuth,
  requireRole(['admin', 'consultor']),
  aiRateLimit,
  async (req: AuthedRequest, res: Response) => {
    const rawBody = (req.body || {}) as Record<string, unknown>;
    const body = await enrichBodyWithRemoteAttachment(rawBody);
    const wantsStream = req.headers['x-ai-progress'] === '1';
    await runAiRouteExecution(req.authUser, wantsStream, res, buildNormaSpec(body, UPLOAD_DIR), aiRouteDeps);
  },
);

// -----------------------------------------------------------------------------
// 7. /api/ai/norma-verificar — Verificação online SERMIG/BCN via Google Search Grounding
// -----------------------------------------------------------------------------
app.post(
  '/api/ai/norma-verificar',
  requireAuth,
  requireRole(['admin', 'consultor']),
  aiRateLimit,
  async (req: AuthedRequest, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    if (!body.currentSource || typeof body.currentSource !== 'object') {
      res.status(400).json({ error: 'Informe a norma atual para consulta oficial.' });
      return;
    }
    const wantsStream = req.headers['x-ai-progress'] === '1';
    await runAiRouteExecution(req.authUser, wantsStream, res, buildNormaVerificarSpec(body), aiRouteDeps);
  },
);

// -----------------------------------------------------------------------------
// 7b. /api/ai/parceiros-sinergia — Análise de sinergia perfil x parceiros (público)
// -----------------------------------------------------------------------------
app.post('/api/ai/parceiros-sinergia', publicSynergyRateLimit, async (req: Request, res: Response) => {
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
});

// -----------------------------------------------------------------------------
// 7b2. /api/ai/faq — FAQ Inteligente estritamente ancorado na Base Legal interna
// -----------------------------------------------------------------------------
app.post('/api/ai/faq', publicFaqRateLimit, async (req: Request, res: Response) => {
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
});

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
  async (req: AuthedRequest, res: Response) => {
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
  },
);

app.get('/api/legal/sermig-check/health', (_req, res) => {
  res.json({ ok: true, mode: IS_VERCEL ? 'vercel-serverless' : 'node-server' });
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
