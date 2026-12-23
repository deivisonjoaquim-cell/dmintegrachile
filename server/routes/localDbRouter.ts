import crypto from 'node:crypto';
import { Router, type Request, type RequestHandler, type Response } from 'express';
import {
  getLocalSqliteStore,
  type LocalBatchOp,
  type LocalOrderByClause,
  type LocalWhereFilter,
} from '../localSqliteDb.ts';
import {
  canQueryCollection,
  canReadDocument,
  canWriteDocument,
  filterReadableDocs,
  resolveDbActor,
} from '../localDbAuthz.ts';

interface DbAuthedRequest extends Request {
  authUser?: { uid: string; email?: string; email_verified?: boolean; role: string; status: string; rawToken: string };
}

interface LocalDbRouterDeps {
  requireAuth: RequestHandler;
  optionalAuth: RequestHandler;
  requireRole: (roles: string[]) => RequestHandler;
  getAdminEmails: () => Set<string>;
}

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
const SSE_TICKET_TTL_MS = 60_000;
const MAX_SSE_TICKETS = 500;

export function createLocalDbRouter({
  requireAuth,
  optionalAuth,
  requireRole,
  getAdminEmails,
}: LocalDbRouterDeps): Router {
  const router = Router();
  let activeSseClients = 0;
  const sseAuthTickets = new Map<string, { uid: string; expiresAt: number }>();

  const pruneExpiredSseTickets = (now = Date.now()): void => {
    for (const [key, entry] of sseAuthTickets) {
      if (entry.expiresAt <= now) {
        sseAuthTickets.delete(key);
      }
    }
  };

  router.get('/api/db/health', (_req, res) => {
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

  router.post('/api/db/events-ticket', requireAuth, (req: DbAuthedRequest, res: Response) => {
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

  router.get('/api/db/events', optionalAuth, (req: DbAuthedRequest, res: Response) => {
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
      sseAuthTickets.delete(rawTicket);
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

  router.post('/api/db/get', optionalAuth, (req: DbAuthedRequest, res: Response) => {
    try {
      const docPath = typeof req.body?.path === 'string' ? req.body.path : '';
      const store = getLocalSqliteStore();
      const actor = resolveDbActor(
        store,
        req.authUser
          ? { uid: req.authUser.uid, email: req.authUser.email || '', emailVerified: req.authUser.email_verified === true }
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

  router.post('/api/db/query', optionalAuth, (req: DbAuthedRequest, res: Response) => {
    try {
      const collectionPath = typeof req.body?.collectionPath === 'string' ? req.body.collectionPath : '';
      const whereFilters = Array.isArray(req.body?.where) ? (req.body.where as LocalWhereFilter[]) : [];
      const orderByClauses = Array.isArray(req.body?.orderBy) ? (req.body.orderBy as LocalOrderByClause[]) : [];
      const limitNum = typeof req.body?.limit === 'number' && Number.isFinite(req.body.limit) ? req.body.limit : undefined;

      const store = getLocalSqliteStore();
      const actor = resolveDbActor(
        store,
        req.authUser
          ? { uid: req.authUser.uid, email: req.authUser.email || '', emailVerified: req.authUser.email_verified === true }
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

  router.post('/api/db/write', optionalAuth, (req: DbAuthedRequest, res: Response) => {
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
          ? { uid: req.authUser.uid, email: req.authUser.email || '', emailVerified: req.authUser.email_verified === true }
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

  router.post('/api/db/batch', optionalAuth, (req: DbAuthedRequest, res: Response) => {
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
          ? { uid: req.authUser.uid, email: req.authUser.email || '', emailVerified: req.authUser.email_verified === true }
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

  router.get('/api/db/stats', requireAuth, requireRole(['admin', 'consultor', 'assistente']), (_req, res) => {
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

  router.get('/api/db/export', requireAuth, requireRole(['admin']), (_req, res) => {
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

  router.post('/api/db/import', requireAuth, requireRole(['admin']), (req, res) => {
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

  return router;
}
