export interface CachedChileIndicators {
  brlToClp: number;
  clpToBrl: number;
  clp1000ToBrl: number;
  /** Valor oficial da Unidad de Fomento (UF) em CLP — Banco Central de Chile */
  ufClp: number;
  /** Valor oficial da Unidad Tributaria Mensual (UTM) em CLP — SII / Banco Central */
  utmClp: number;
  /** Valor atual de US$ 1 em CLP */
  usdClp: number;
  /** Valor atual de US$ 1 em BRL */
  usdBrl: number;
  /** Valor atual de € 1 em CLP */
  eurClp: number;
  /** Valor atual de € 1 em BRL */
  eurBrl: number;
  /** Variação mensal do IPC Chile (%) — INE / Banco Central */
  ipcPct: number | null;
  /** Tasa de Política Monetaria Chile (% a.a.) — Banco Central de Chile */
  tpmPct: number | null;
  /** Ingreso Mínimo Mensual Chile (CLP) — Ley Nº 21.751 (2026) */
  immClp: number;
  /** Salário Mínimo Brasil (BRL) — referência 2026 */
  salarioMinimoBrl: number;
  /** Variação percentual diária de BRL/CLP (quando disponível) */
  changePct: number | null;
  provider: string;
  isLive: boolean;
  sources: string[];
  updatedAt: string;
  marketDate: string | null;
  ufDate: string | null;
  utmDate: string | null;
}

export const CHILE_IMM_2026_CLP = 539000;
export const BRASIL_SALARIO_MINIMO_2026_BRL = 1621;

export const FALLBACK_CHILE_INDICATORS: Omit<CachedChileIndicators, 'updatedAt'> = {
  brlToClp: 180.05,
  clpToBrl: Number((1 / 180.05).toFixed(6)),
  clp1000ToBrl: Number((1000 / 180.05).toFixed(2)),
  ufClp: 41534,
  utmClp: 72802,
  usdClp: 1023,
  usdBrl: 5.76,
  eurClp: 1111,
  eurBrl: 6.2,
  ipcPct: -0.2,
  tpmPct: 4.5,
  immClp: CHILE_IMM_2026_CLP,
  salarioMinimoBrl: BRASIL_SALARIO_MINIMO_2026_BRL,
  changePct: null,
  provider: 'Referência base dez/2026',
  isLive: false,
  sources: ['Referência base dez/2026'],
  marketDate: null,
  ufDate: null,
  utmDate: null,
};

let chileIndicatorsCache: {
  data: CachedChileIndicators;
  fetchedAtMs: number;
} | null = null;
let lastForcedIndicatorRefreshMs = 0;

export const INDICATORS_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const INDICATORS_REFRESH_COOLDOWN_MS = 15 * 1000; // 15 seconds burst protection

export function resetEconomicIndicatorsCacheForTests(): void {
  chileIndicatorsCache = null;
  lastForcedIndicatorRefreshMs = 0;
}

function isValidNumberInRange(val: unknown, min: number, max: number): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val >= min && val <= max;
}

function parseNumericStringInRange(val: unknown, min: number, max: number): number | null {
  const num =
    typeof val === 'number'
      ? val
      : typeof val === 'string'
        ? Number(val.replace(',', '.').trim())
        : NaN;
  return isValidNumberInRange(num, min, max) ? num : null;
}

async function fetchJsonWithTimeout<T>(
  url: string,
  fetchImpl: typeof fetch,
  timeoutMs = 4500,
): Promise<T | null> {
  try {
    const resp = await fetchImpl(url, {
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

interface MindicadorSeriesPoint {
  valor?: number;
  fecha?: string;
}

interface MindicadorApiPayload {
  fecha?: string;
  uf?: MindicadorSeriesPoint;
  utm?: MindicadorSeriesPoint;
  dolar?: MindicadorSeriesPoint;
  euro?: MindicadorSeriesPoint;
  ipc?: MindicadorSeriesPoint;
  tpm?: MindicadorSeriesPoint;
}

interface DolarApiQuoteItem {
  moneda?: string;
  compra?: number | null;
  venta?: number | null;
  ultimoCierre?: number | null;
  fechaActualizacion?: string;
}

interface AwesomeApiPayload {
  BRLCLP?: { bid?: string; ask?: string; pctChange?: string; create_date?: string };
  USDBRL?: { bid?: string; ask?: string; create_date?: string };
  EURBRL?: { bid?: string; ask?: string; create_date?: string };
}

interface OpenErApiPayload {
  result?: string;
  time_last_update_utc?: string;
  rates?: Record<string, number>;
}

function pickMidQuote(item: DolarApiQuoteItem | undefined, min: number, max: number): number | null {
  if (!item) return null;
  const compra = isValidNumberInRange(item.compra, min, max) ? item.compra : null;
  const venta = isValidNumberInRange(item.venta, min, max) ? item.venta : null;
  if (compra !== null && venta !== null) return (compra + venta) / 2;
  return venta ?? compra ?? (isValidNumberInRange(item.ultimoCierre, min, max) ? item.ultimoCierre : null);
}

export async function loadLiveChileEconomicIndicators(
  fetchImpl: typeof fetch = fetch,
): Promise<CachedChileIndicators> {
  const [mindicadorFeed, dolarAllFeed, awesomeFeed, brlFeed] = await Promise.all([
    fetchJsonWithTimeout<MindicadorApiPayload>('https://mindicador.cl/api', fetchImpl, 4500),
    fetchJsonWithTimeout<DolarApiQuoteItem[]>(
      'https://cl.dolarapi.com/v1/cotizaciones',
      fetchImpl,
      4500,
    ),
    fetchJsonWithTimeout<AwesomeApiPayload>(
      'https://economia.awesomeapi.com.br/json/last/BRL-CLP,USD-BRL,EUR-BRL',
      fetchImpl,
      4500,
    ),
    fetchJsonWithTimeout<OpenErApiPayload>(
      'https://open.er-api.com/v6/latest/BRL',
      fetchImpl,
      4500,
    ),
  ]);

  let brlToClp = FALLBACK_CHILE_INDICATORS.brlToClp;
  let ufClp = FALLBACK_CHILE_INDICATORS.ufClp;
  let utmClp = FALLBACK_CHILE_INDICATORS.utmClp;
  let usdClp = FALLBACK_CHILE_INDICATORS.usdClp;
  let usdBrl = FALLBACK_CHILE_INDICATORS.usdBrl;
  let eurClp = FALLBACK_CHILE_INDICATORS.eurClp;
  let eurBrl = FALLBACK_CHILE_INDICATORS.eurBrl;
  let ipcPct: number | null = FALLBACK_CHILE_INDICATORS.ipcPct;
  let tpmPct: number | null = FALLBACK_CHILE_INDICATORS.tpmPct;
  let changePct: number | null = null;
  let provider = FALLBACK_CHILE_INDICATORS.provider;
  const sources: string[] = [];
  let marketDate: string | null = null;
  let ufDate: string | null = null;
  let utmDate: string | null = null;
  let fxLive = false;
  let ufLive = false;
  let usdClpLive = false;
  let eurClpLive = false;
  let usdBrlLive = false;
  let eurBrlLive = false;
  let liveHits = 0;

  const dolarByCode = new Map<string, DolarApiQuoteItem>();
  if (Array.isArray(dolarAllFeed)) {
    for (const item of dolarAllFeed) {
      if (item && typeof item.moneda === 'string') {
        dolarByCode.set(item.moneda.toUpperCase(), item);
      }
    }
  }

  // 1. Primary official Chilean indicators: Banco Central de Chile via Mindicador.cl
  if (mindicadorFeed && typeof mindicadorFeed === 'object') {
    let mindicadorUsed = false;

    const officialUf = parseNumericStringInRange(mindicadorFeed.uf?.valor, 25000, 90000);
    if (officialUf !== null) {
      ufClp = Math.round(officialUf);
      ufLive = true;
      mindicadorUsed = true;
      liveHits += 1;
      if (typeof mindicadorFeed.uf?.fecha === 'string') {
        ufDate = mindicadorFeed.uf.fecha;
      }
    }

    const officialUtm = parseNumericStringInRange(mindicadorFeed.utm?.valor, 45000, 150000);
    if (officialUtm !== null) {
      utmClp = Math.round(officialUtm);
      mindicadorUsed = true;
      liveHits += 1;
      if (typeof mindicadorFeed.utm?.fecha === 'string') {
        utmDate = mindicadorFeed.utm.fecha;
      }
    }

    const officialDolar = parseNumericStringInRange(mindicadorFeed.dolar?.valor, 400, 2000);
    if (officialDolar !== null) {
      usdClp = Math.round(officialDolar);
      usdClpLive = true;
      mindicadorUsed = true;
      liveHits += 1;
    }

    const officialEuro = parseNumericStringInRange(mindicadorFeed.euro?.valor, 500, 2500);
    if (officialEuro !== null) {
      eurClp = Math.round(officialEuro);
      eurClpLive = true;
      mindicadorUsed = true;
      liveHits += 1;
    }

    const officialIpc = parseNumericStringInRange(mindicadorFeed.ipc?.valor, -10, 25);
    if (officialIpc !== null) {
      ipcPct = Number(officialIpc.toFixed(2));
      mindicadorUsed = true;
    }

    const officialTpm = parseNumericStringInRange(mindicadorFeed.tpm?.valor, 0, 25);
    if (officialTpm !== null) {
      tpmPct = Number(officialTpm.toFixed(2));
      mindicadorUsed = true;
    }

    if (mindicadorUsed) {
      sources.push('Banco Central de Chile (Mindicador.cl)');
      if (!marketDate && typeof mindicadorFeed.fecha === 'string') {
        marketDate = mindicadorFeed.fecha;
      }
    }
  }

  // 2. Primary commercial BRL/CLP + USD/BRL + EUR/BRL: AwesomeAPI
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
    usdBrlLive = true;
  }

  const awesomeEurBrl = parseNumericStringInRange(awesomeFeed?.EURBRL?.bid, 2.5, 15);
  if (awesomeEurBrl !== null) {
    eurBrl = Number(awesomeEurBrl.toFixed(2));
    eurBrlLive = true;
  }

  // 3. DolarAPI Chile: live Chilean FX quotes for BRL/CLP (with ultimoCierre), USD/CLP, EUR/CLP
  const dolarBrl = dolarByCode.get('BRL');
  const dolarBrlMid = pickMidQuote(dolarBrl, 50, 500);
  if (dolarBrlMid !== null) {
    if (!fxLive) {
      brlToClp = Number(dolarBrlMid.toFixed(2));
      fxLive = true;
      liveHits += 1;
      provider = 'DolarAPI Chile (Mercado CLP)';
      sources.push('DolarAPI Chile (BRL/CLP)');
      if (dolarBrl?.fechaActualizacion) {
        marketDate = dolarBrl.fechaActualizacion;
      }
    }
    if (
      changePct === null &&
      isValidNumberInRange(dolarBrl?.ultimoCierre, 50, 500) &&
      dolarBrl.ultimoCierre > 0
    ) {
      const computedPct = ((dolarBrlMid - dolarBrl.ultimoCierre) / dolarBrl.ultimoCierre) * 100;
      if (isValidNumberInRange(computedPct, -50, 50)) {
        changePct = Number(computedPct.toFixed(2));
      }
    }
  }

  const dolarUsd = dolarByCode.get('USD');
  const dolarUsdMid = pickMidQuote(dolarUsd, 400, 2000);
  if (dolarUsdMid !== null) {
    // Prefer real-time spot USD/CLP from DolarAPI when live, keeping Banco Central as fallback
    usdClp = Math.round(dolarUsdMid);
    usdClpLive = true;
    liveHits += 1;
    if (!sources.some((s) => s.startsWith('DolarAPI Chile'))) {
      sources.push('DolarAPI Chile');
    }
    if (!marketDate && dolarUsd?.fechaActualizacion) {
      marketDate = dolarUsd.fechaActualizacion;
    }
  }

  const dolarEur = dolarByCode.get('EUR');
  const dolarEurMid = pickMidQuote(dolarEur, 500, 2500);
  if (!eurClpLive && dolarEurMid !== null) {
    eurClp = Math.round(dolarEurMid);
    eurClpLive = true;
    liveHits += 1;
    if (!sources.some((s) => s.startsWith('DolarAPI Chile'))) {
      sources.push('DolarAPI Chile');
    }
  }

  // 4. Global public API: ExchangeRate API (Open ER) for BRL/CLP fallback + USD/BRL & EUR/BRL
  if (brlFeed?.result === 'success' && brlFeed.rates) {
    const rawBrlClp = brlFeed.rates.CLP;
    const rawBrlUsd = brlFeed.rates.USD;
    const rawBrlEur = brlFeed.rates.EUR;

    if (!fxLive && isValidNumberInRange(rawBrlClp, 50, 500)) {
      brlToClp = Number(rawBrlClp.toFixed(2));
      fxLive = true;
      liveHits += 1;
      provider = 'ExchangeRate API (Open ER)';
      sources.push('ExchangeRate API (BRL/CLP)');
    }
    if (
      !usdBrlLive &&
      isValidNumberInRange(rawBrlUsd, 0.05, 1) &&
      isValidNumberInRange(1 / rawBrlUsd, 2, 12)
    ) {
      usdBrl = Number((1 / rawBrlUsd).toFixed(2));
      usdBrlLive = true;
    }
    if (
      !eurBrlLive &&
      isValidNumberInRange(rawBrlEur, 0.04, 1) &&
      isValidNumberInRange(1 / rawBrlEur, 2.5, 15)
    ) {
      eurBrl = Number((1 / rawBrlEur).toFixed(2));
      eurBrlLive = true;
    }
    if (!marketDate && brlFeed.time_last_update_utc) {
      marketDate = brlFeed.time_last_update_utc;
    }
  }

  // 5. Fallback for UF ONLY if Mindicador.cl failed
  if (!ufLive) {
    const clfFeed = await fetchJsonWithTimeout<OpenErApiPayload>(
      'https://open.er-api.com/v6/latest/CLF',
      fetchImpl,
      4000,
    );
    const rawUfClp = clfFeed?.result === 'success' ? clfFeed.rates?.CLP : undefined;
    if (isValidNumberInRange(rawUfClp, 25000, 90000)) {
      ufClp = Math.round(rawUfClp);
      ufLive = true;
      liveHits += 1;
      sources.push('Open ER (CLF/CLP)');
    }
  }

  // 6. Tertiary fallback for BRL/CLP ONLY if all primary/secondary FX feeds failed
  if (!fxLive) {
    const fawazFeed = await fetchJsonWithTimeout<{
      date?: string;
      brl?: Record<string, number>;
    }>(
      'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/brl.json',
      fetchImpl,
      4000,
    );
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

  // Cross-rate derivation if a minor pair was missing while major pairs are live
  if (!usdBrlLive && fxLive && usdClpLive && isValidNumberInRange(usdClp / brlToClp, 2, 12)) {
    usdBrl = Number((usdClp / brlToClp).toFixed(2));
  }
  if (!eurBrlLive && fxLive && eurClpLive && isValidNumberInRange(eurClp / brlToClp, 2.5, 15)) {
    eurBrl = Number((eurClp / brlToClp).toFixed(2));
  }
  if (!usdClpLive && fxLive && usdBrlLive && isValidNumberInRange(usdBrl * brlToClp, 400, 2000)) {
    usdClp = Math.round(usdBrl * brlToClp);
  }
  if (!eurClpLive && fxLive && eurBrlLive && isValidNumberInRange(eurBrl * brlToClp, 500, 2500)) {
    eurClp = Math.round(eurBrl * brlToClp);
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
    utmClp,
    usdClp,
    usdBrl,
    eurClp,
    eurBrl,
    ipcPct,
    tpmPct,
    immClp: CHILE_IMM_2026_CLP,
    salarioMinimoBrl: BRASIL_SALARIO_MINIMO_2026_BRL,
    changePct,
    provider: liveHits > 0 ? provider : FALLBACK_CHILE_INDICATORS.provider,
    isLive: liveHits > 0,
    sources: liveHits > 0 ? sources : FALLBACK_CHILE_INDICATORS.sources,
    updatedAt: new Date().toISOString(),
    marketDate,
    ufDate,
    utmDate,
  };
}

export async function resolveChileEconomicIndicators(
  wantsRefresh: boolean,
  fetchImpl: typeof fetch = fetch,
): Promise<CachedChileIndicators> {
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

  const data = await loadLiveChileEconomicIndicators(fetchImpl);
  chileIndicatorsCache = { data, fetchedAtMs: Date.now() };
  return data;
}
