import { Router, type NextFunction, type Request, type RequestHandler, type Response } from 'express';
import { resolveChileEconomicIndicators } from '../economicIndicatorsService.ts';
import {
  buildAnchoredFallbackHistory,
  getDaysForHistoryRange,
  normalizeExchangeHistoryRange,
  parseAwesomeApiDailyHistory,
  type ExchangeHistoryPayload,
  type ExchangeHistoryRange,
} from '../../src/utils/exchangeRateHistory.ts';

type AsyncRouteWrapper = (
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
) => RequestHandler;

const exchangeHistoryCache = new Map<
  ExchangeHistoryRange,
  { payload: ExchangeHistoryPayload; fetchedAtMs: number }
>();
const EXCHANGE_HISTORY_CACHE_TTL_MS = 30 * 60 * 1000;

export function createPublicIndicatorsRouter(asyncRoute: AsyncRouteWrapper): Router {
  const router = Router();

  router.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  router.get('/sitemap.xml', (req, res) => {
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

  router.get('/api/chile-economic-indicators', asyncRoute(async (req, res) => {
    const wantsRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    const data = await resolveChileEconomicIndicators(wantsRefresh);
    res.setHeader('Cache-Control', wantsRefresh ? 'no-cache' : 'public, max-age=180');
    return res.json(data);
  }));

  router.get('/api/exchange-rate/clp-brl', asyncRoute(async (req, res) => {
    const wantsRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    const data = await resolveChileEconomicIndicators(wantsRefresh);
    res.setHeader('Cache-Control', wantsRefresh ? 'no-cache' : 'public, max-age=180');
    return res.json({
      pair: 'CLP/BRL',
      ...data,
    });
  }));

  router.get('/api/exchange-rate/clp-brl/history', asyncRoute(async (req, res) => {
    const range = normalizeExchangeHistoryRange(String(req.query.range || '30d'));
    const cached = exchangeHistoryCache.get(range);
    if (cached && Date.now() - cached.fetchedAtMs < EXCHANGE_HISTORY_CACHE_TTL_MS) {
      res.setHeader('Cache-Control', 'public, max-age=900');
      return res.json(cached.payload);
    }

    const days = getDaysForHistoryRange(range);
    try {
      const resp = await fetch(`https://economia.awesomeapi.com.br/json/daily/BRL-CLP/${days}`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(5000),
      });
      if (resp.ok) {
        const raw = await resp.json();
        const points = parseAwesomeApiDailyHistory(raw, range);
        if (points.length >= 4) {
          const payload: ExchangeHistoryPayload = {
            range,
            points,
            provider: 'AwesomeAPI (Histórico Diário BRL/CLP)',
            isLive: true,
            updatedAt: new Date().toISOString(),
          };
          exchangeHistoryCache.set(range, { payload, fetchedAtMs: Date.now() });
          res.setHeader('Cache-Control', 'public, max-age=900');
          return res.json(payload);
        }
      }
    } catch {
      // Fall through cleanly to anchored reference history
    }

    const live = await resolveChileEconomicIndicators(false);
    const fallback = buildAnchoredFallbackHistory(live.brlToClp, range);
    exchangeHistoryCache.set(range, { payload: fallback, fetchedAtMs: Date.now() - 20 * 60 * 1000 });
    res.setHeader('Cache-Control', 'public, max-age=300');
    return res.json(fallback);
  }));

  return router;
}
