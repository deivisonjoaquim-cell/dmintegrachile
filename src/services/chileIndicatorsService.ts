export interface ChileEconomicIndicators {
  brlToClp: number;
  ufClp: number;
  usdClp: number;
  usdBrl: number;
  isLive: boolean;
  sources: string[];
  updatedAt: string;
  marketDate: string | null;
}

export const FALLBACK_CHILE_INDICATORS: ChileEconomicIndicators = {
  brlToClp: 186,
  ufClp: 39500,
  usdClp: 1020,
  usdBrl: 5.55,
  isLive: false,
  sources: ['Referência base 2026'],
  updatedAt: new Date().toISOString(),
  marketDate: null,
};

let clientCache: {
  data: ChileEconomicIndicators;
  fetchedAt: number;
} | null = null;

const CLIENT_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes

function sanitizePayload(raw: Partial<ChileEconomicIndicators> | null | undefined): ChileEconomicIndicators {
  if (!raw || typeof raw !== 'object') {
    return FALLBACK_CHILE_INDICATORS;
  }
  const brlToClp =
    typeof raw.brlToClp === 'number' && Number.isFinite(raw.brlToClp) && raw.brlToClp >= 50 && raw.brlToClp <= 500
      ? Number(raw.brlToClp.toFixed(2))
      : FALLBACK_CHILE_INDICATORS.brlToClp;
  const ufClp =
    typeof raw.ufClp === 'number' && Number.isFinite(raw.ufClp) && raw.ufClp >= 25000 && raw.ufClp <= 90000
      ? Math.round(raw.ufClp)
      : FALLBACK_CHILE_INDICATORS.ufClp;
  const usdClp =
    typeof raw.usdClp === 'number' && Number.isFinite(raw.usdClp) && raw.usdClp >= 400 && raw.usdClp <= 2000
      ? Math.round(raw.usdClp)
      : FALLBACK_CHILE_INDICATORS.usdClp;
  const usdBrl =
    typeof raw.usdBrl === 'number' && Number.isFinite(raw.usdBrl) && raw.usdBrl >= 2 && raw.usdBrl <= 12
      ? Number(raw.usdBrl.toFixed(2))
      : FALLBACK_CHILE_INDICATORS.usdBrl;

  return {
    brlToClp,
    ufClp,
    usdClp,
    usdBrl,
    isLive: Boolean(raw.isLive),
    sources: Array.isArray(raw.sources) && raw.sources.length > 0 ? raw.sources.map(String) : FALLBACK_CHILE_INDICATORS.sources,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    marketDate: typeof raw.marketDate === 'string' ? raw.marketDate : null,
  };
}

export async function fetchChileEconomicIndicators(forceRefresh = false): Promise<ChileEconomicIndicators> {
  const now = Date.now();
  if (!forceRefresh && clientCache && now - clientCache.fetchedAt < CLIENT_CACHE_TTL_MS) {
    return clientCache.data;
  }

  try {
    const url = forceRefresh
      ? '/api/chile-economic-indicators?refresh=1'
      : '/api/chile-economic-indicators';
    const resp = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!resp.ok) {
      return clientCache?.data || FALLBACK_CHILE_INDICATORS;
    }
    const json = (await resp.json()) as Partial<ChileEconomicIndicators>;
    const sanitized = sanitizePayload(json);
    clientCache = { data: sanitized, fetchedAt: Date.now() };
    return sanitized;
  } catch {
    return clientCache?.data || FALLBACK_CHILE_INDICATORS;
  }
}

export function formatIndicatorsUpdatedLabel(updatedAt: string): string {
  try {
    const d = new Date(updatedAt);
    if (Number.isNaN(d.getTime())) return 'agora';
    return d.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'agora';
  }
}
