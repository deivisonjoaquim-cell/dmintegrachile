import multer from 'multer';
import { Router, type Request, type RequestHandler, type Response } from 'express';
import {
  generateSpanishB2BDraft,
  getB2BEngineStatus,
  searchVerifiedChileB2BLeads,
} from '../geminiB2BSearch.ts';
import {
  clearPinnedB2BAttachment,
  getB2BMailTransportStatus,
  getPinnedB2BAttachment,
  MAX_B2B_PDF_BYTES,
  PinnedAttachmentMissingError,
  savePinnedB2BAttachment,
  sendB2BProposalEmail,
  sendB2BTestEmail,
} from '../b2bProspectionService.ts';
import {
  buildSafePublicTrackingPixelUrl,
  generateTrackingToken,
  getB2BTrackingSummary,
  isValidTrackingToken,
  recordB2BOpenEvent,
  registerB2BTrackedDelivery,
  TRANSPARENT_1X1_GIF_BUFFER,
} from '../b2bTrackingStore.ts';

interface B2BAuthedRequest extends Request {
  authUser?: { uid: string; email?: string; email_verified?: boolean; role: string; status: string; rawToken: string };
}

type AsyncRouteFn = (handler: (req: B2BAuthedRequest, res: Response) => Promise<void>) => RequestHandler;

type BoundedRateLimiterFactory = (options: {
  windowMs: number;
  maxReqs: number;
  keyFn: (req: B2BAuthedRequest) => string;
  errorMessage: string;
}) => RequestHandler;

interface B2BRouterDeps {
  uploadDir: string;
  requireAuth: RequestHandler;
  requireRole: (roles: string[]) => RequestHandler;
  uploadRateLimit: RequestHandler;
  asyncRoute: AsyncRouteFn;
  createBoundedRateLimiter: BoundedRateLimiterFactory;
}

export function createB2BRouter({
  uploadDir,
  requireAuth,
  requireRole,
  uploadRateLimit,
  asyncRoute,
  createBoundedRateLimiter,
}: B2BRouterDeps): Router {
  const router = Router();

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

  const b2bTrackRateLimit = createBoundedRateLimiter({
    windowMs: 60 * 1000,
    maxReqs: 240,
    keyFn: (req) => req.ip || 'anon',
    errorMessage: 'Muitas requisições de rastreamento.',
  });

  const b2bPdfUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_B2B_PDF_BYTES },
  });

  router.get('/api/b2b/status', requireAuth, requireRole(['admin']), (_req: B2BAuthedRequest, res: Response) => {
    const mail = getB2BMailTransportStatus();
    const pinned = getPinnedB2BAttachment(uploadDir);
    const engine = getB2BEngineStatus();
    res.json({
      ok: true,
      mail,
      geminiReady: engine.geminiReady,
      engine,
      pinnedAttachment: pinned.config,
    });
  });

  router.post(
    '/api/b2b/search',
    requireAuth,
    requireRole(['admin']),
    b2bSearchRateLimit,
    asyncRoute(async (req: B2BAuthedRequest, res: Response) => {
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

  router.post(
    '/api/b2b/draft',
    requireAuth,
    requireRole(['admin']),
    b2bDraftRateLimit,
    asyncRoute(async (req: B2BAuthedRequest, res: Response) => {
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

  router.post(
    '/api/b2b/attachment',
    requireAuth,
    requireRole(['admin']),
    uploadRateLimit,
    (req: B2BAuthedRequest, res: Response) => {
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
            uploadDir,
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

  router.delete('/api/b2b/attachment', requireAuth, requireRole(['admin']), (_req: B2BAuthedRequest, res: Response) => {
    clearPinnedB2BAttachment(uploadDir);
    res.json({ ok: true });
  });

  router.get('/api/b2b/attachment/download', requireAuth, requireRole(['admin']), (_req: B2BAuthedRequest, res: Response) => {
    const pinned = getPinnedB2BAttachment(uploadDir);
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

  router.post(
    '/api/b2b/test-mail',
    requireAuth,
    requireRole(['admin']),
    b2bUtilityRateLimit,
    asyncRoute(async (req: B2BAuthedRequest, res: Response) => {
      try {
        const body = (req.body || {}) as { to?: unknown };
        const target =
          typeof body.to === 'string' && body.to.trim()
            ? body.to.trim()
            : req.authUser?.email || '';
        const result = await sendB2BTestEmail({
          to: target,
          uploadDir,
        });
        res.json(result);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Falha ao enviar e-mail de teste.';
        res.status(400).json({ error: message });
      }
    }),
  );

  // Pixel 1x1 transparente para rastreamento real de abertura de e-mails B2B
  router.get('/api/b2b/track/open/:tokenFile', b2bTrackRateLimit, (req: Request, res: Response) => {
    const rawParam = String(req.params.tokenFile || '').trim();
    const token = rawParam.endsWith('.gif') ? rawParam.slice(0, -4) : rawParam;
    if (isValidTrackingToken(token)) {
      try {
        recordB2BOpenEvent(uploadDir, token, String(req.headers['user-agent'] || ''));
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

  router.get(
    '/api/b2b/tracking/summary',
    requireAuth,
    requireRole(['admin']),
    (_req: B2BAuthedRequest, res: Response) => {
      const summary = getB2BTrackingSummary(uploadDir);
      res.json(summary);
    },
  );

  router.post(
    '/api/b2b/tracking/register',
    requireAuth,
    requireRole(['admin']),
    b2bSendRateLimit,
    (req: B2BAuthedRequest, res: Response) => {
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

      const record = registerB2BTrackedDelivery(uploadDir, {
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

  router.post(
    '/api/b2b/tracking/test-open',
    requireAuth,
    requireRole(['admin']),
    b2bUtilityRateLimit,
    (req: B2BAuthedRequest, res: Response) => {
      const body = (req.body || {}) as { token?: unknown };
      const token = typeof body.token === 'string' ? body.token.trim() : '';
      if (!isValidTrackingToken(token)) {
        res.status(400).json({ error: 'Token de rastreamento inválido.' });
        return;
      }
      const result = recordB2BOpenEvent(uploadDir, token, 'dm-admin-test');
      if (!result.found) {
        res.status(404).json({ error: 'Registro de envio não encontrado para este token.' });
        return;
      }
      res.json({ ok: true, record: result.record });
    },
  );

  router.post(
    '/api/b2b/send',
    requireAuth,
    requireRole(['admin']),
    b2bSendRateLimit,
    asyncRoute(async (req: B2BAuthedRequest, res: Response) => {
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
          uploadDir,
          attachPinnedPdf: body.attachPinnedPdf !== false,
          requirePinnedPdf: body.requirePinnedPdf === true,
          trackingPixelUrl,
        });

        registerB2BTrackedDelivery(uploadDir, {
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

  return router;
}
