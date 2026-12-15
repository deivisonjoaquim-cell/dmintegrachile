import type { ClientCostSimulation } from '../types/domain';
import { clpToBrl } from '../utils/chileCostOfLiving';
import {
  buildAnchoredFallbackHistory,
  type ExchangeHistoryPayload,
  type ExchangeHistoryRange,
} from '../utils/exchangeRateHistory';

export interface LiveClpBrlRate {
  pair: 'CLP/BRL';
  /** Quantos Pesos Chilenos (CLP) equivalem a R$ 1,00 (ex.: 180.05) */
  brlToClp: number;
  /** Quantos Reais (BRL) equivalem a CLP 1,00 (ex.: 0.005554) */
  clpToBrl: number;
  /** Quantos Reais (BRL) equivalem a CLP 1.000 (ex.: 5.55) */
  clp1000ToBrl: number;
  /** Valor oficial de 1 UF em CLP (Banco Central de Chile) */
  ufClp: number;
  /** Valor oficial de 1 UTM em CLP (SII / Banco Central — base para multas SERMIG e impostos) */
  utmClp: number;
  /** Valor atual de US$ 1 em CLP */
  usdClp: number;
  /** Valor atual de US$ 1 em BRL */
  usdBrl: number;
  /** Valor atual de € 1 em CLP */
  eurClp: number;
  /** Valor atual de € 1 em BRL */
  eurBrl: number;
  /** Variação mensal do IPC Chile (%) */
  ipcPct: number | null;
  /** Tasa de Política Monetaria Chile (% a.a.) */
  tpmPct: number | null;
  /** Ingreso Mínimo Mensual Chile (CLP — Ley Nº 21.751) */
  immClp: number;
  /** Salário Mínimo Brasil (BRL — referência 2026) */
  salarioMinimoBrl: number;
  /** Variação percentual diária de BRL/CLP (quando disponível pela fonte) */
  changePct: number | null;
  /** Nome legível da fonte principal que retornou CLP/BRL */
  provider: string;
  /** Lista de fontes consultadas com sucesso */
  sources: string[];
  /** Verdadeiro quando obtido de API pública em tempo real */
  isLive: boolean;
  /** ISO timestamp da consulta */
  updatedAt: string;
  /** Data/hora oficial reportada pelo provedor de mercado */
  marketDate: string | null;
  /** Data oficial da cotação da UF (Banco Central) */
  ufDate: string | null;
  /** Data oficial de vigência da UTM */
  utmDate: string | null;
}

export interface RevaluedSimulationAmounts {
  monthlyBrlLive: number;
  arrivalReserveBrlLive: number;
  savedMonthlyBrl: number;
  monthlyDeltaBrl: number;
  liveRateBrlClp: number;
  savedRateBrlClp: number;
  rateChanged: boolean;
}

export const FALLBACK_BRL_TO_CLP = 180.05;
export const FALLBACK_UF_CLP = 41534;
export const FALLBACK_UTM_CLP = 72802;
export const FALLBACK_USD_CLP = 1023;
export const FALLBACK_USD_BRL = 5.76;
export const FALLBACK_EUR_CLP = 1111;
export const FALLBACK_EUR_BRL = 6.2;
export const CHILE_IMM_CLP = 539000;
export const BRASIL_SALARIO_MINIMO_BRL = 1621;

export function computeBidirectionalClpBrl(brlToClpRaw: number): {
  brlToClp: number;
  clpToBrl: number;
  clp1000ToBrl: number;
} {
  const safeBrlToClp =
    typeof brlToClpRaw === 'number' &&
    Number.isFinite(brlToClpRaw) &&
    brlToClpRaw >= 50 &&
    brlToClpRaw <= 500
      ? Number(brlToClpRaw.toFixed(2))
      : FALLBACK_BRL_TO_CLP;

  return {
    brlToClp: safeBrlToClp,
    clpToBrl: Number((1 / safeBrlToClp).toFixed(6)),
    clp1000ToBrl: Number((1000 / safeBrlToClp).toFixed(2)),
  };
}

export const FALLBACK_LIVE_CLP_BRL_RATE: LiveClpBrlRate = {
  pair: 'CLP/BRL',
  ...computeBidirectionalClpBrl(FALLBACK_BRL_TO_CLP),
  ufClp: FALLBACK_UF_CLP,
  utmClp: FALLBACK_UTM_CLP,
  usdClp: FALLBACK_USD_CLP,
  usdBrl: FALLBACK_USD_BRL,
  eurClp: FALLBACK_EUR_CLP,
  eurBrl: FALLBACK_EUR_BRL,
  ipcPct: -0.2,
  tpmPct: 4.5,
  immClp: CHILE_IMM_CLP,
  salarioMinimoBrl: BRASIL_SALARIO_MINIMO_BRL,
  changePct: null,
  provider: 'Referência base dez/2026',
  sources: ['Referência base dez/2026'],
  isLive: false,
  updatedAt: new Date().toISOString(),
  marketDate: null,
  ufDate: null,
  utmDate: null,
};

function parseValidNumber(value: unknown, min: number, max: number): number | null {
  const num =
    typeof value === 'number'
      ? value
      : typeof value === 'string'
        ? Number(value.replace(',', '.').trim())
        : NaN;
  return Number.isFinite(num) && num >= min && num <= max ? num : null;
}

export function parseAwesomeApiClpBrl(
  raw: {
    BRLCLP?: { bid?: string | number; ask?: string | number; pctChange?: string | number; create_date?: string };
    USDBRL?: { bid?: string | number };
    EURBRL?: { bid?: string | number };
  } | null | undefined,
): Partial<LiveClpBrlRate> | null {
  if (!raw?.BRLCLP) return null;
  const bid = parseValidNumber(raw.BRLCLP.bid, 50, 500);
  const ask = parseValidNumber(raw.BRLCLP.ask, 50, 500);
  const mid = bid !== null && ask !== null ? (bid + ask) / 2 : bid ?? ask;
  if (mid === null) return null;

  const usdBrl = parseValidNumber(raw.USDBRL?.bid, 2, 12);
  const eurBrl = parseValidNumber(raw.EURBRL?.bid, 2.5, 15);
  const changePct = parseValidNumber(raw.BRLCLP.pctChange, -50, 50);

  return {
    pair: 'CLP/BRL',
    ...computeBidirectionalClpBrl(mid),
    usdBrl: usdBrl !== null ? Number(usdBrl.toFixed(2)) : undefined,
    eurBrl: eurBrl !== null ? Number(eurBrl.toFixed(2)) : undefined,
    changePct: changePct !== null ? Number(changePct.toFixed(2)) : null,
    provider: 'AwesomeAPI (Mercado Comercial)',
    sources: ['AwesomeAPI (BRL/CLP)'],
    isLive: true,
    updatedAt: new Date().toISOString(),
    marketDate: typeof raw.BRLCLP.create_date === 'string' ? raw.BRLCLP.create_date : null,
  };
}

export function parseOpenErApiClpBrl(
  raw: {
    result?: string;
    time_last_update_utc?: string;
    rates?: Record<string, number>;
  } | null | undefined,
): Partial<LiveClpBrlRate> | null {
  if (!raw || raw.result !== 'success' || !raw.rates) return null;
  const brlToClp = parseValidNumber(raw.rates.CLP, 50, 500);
  if (brlToClp === null) return null;

  const brlToUsd = parseValidNumber(raw.rates.USD, 0.05, 1);
  const usdBrl = brlToUsd !== null ? parseValidNumber(1 / brlToUsd, 2, 12) : null;
  const brlToEur = parseValidNumber(raw.rates.EUR, 0.04, 1);
  const eurBrl = brlToEur !== null ? parseValidNumber(1 / brlToEur, 2.5, 15) : null;

  return {
    pair: 'CLP/BRL',
    ...computeBidirectionalClpBrl(brlToClp),
    usdBrl: usdBrl !== null ? Number(usdBrl.toFixed(2)) : undefined,
    eurBrl: eurBrl !== null ? Number(eurBrl.toFixed(2)) : undefined,
    changePct: null,
    provider: 'ExchangeRate API (Open ER)',
    sources: ['ExchangeRate API (BRL/CLP)'],
    isLive: true,
    updatedAt: new Date().toISOString(),
    marketDate: typeof raw.time_last_update_utc === 'string' ? raw.time_last_update_utc : null,
  };
}

export function parseFawazCurrencyClpBrl(
  raw: {
    date?: string;
    brl?: Record<string, number>;
  } | null | undefined,
): Partial<LiveClpBrlRate> | null {
  const brlToClp = parseValidNumber(raw?.brl?.clp, 50, 500);
  if (brlToClp === null) return null;

  return {
    pair: 'CLP/BRL',
    ...computeBidirectionalClpBrl(brlToClp),
    changePct: null,
    provider: 'Currency API (CDN Público)',
    sources: ['Currency API (BRL/CLP)'],
    isLive: true,
    updatedAt: new Date().toISOString(),
    marketDate: typeof raw?.date === 'string' ? raw.date : null,
  };
}

export function sanitizeLiveClpBrlRate(
  raw: Partial<LiveClpBrlRate> | null | undefined,
): LiveClpBrlRate {
  if (!raw || typeof raw !== 'object') {
    return { ...FALLBACK_LIVE_CLP_BRL_RATE, updatedAt: new Date().toISOString() };
  }

  const brlToClp = parseValidNumber(raw.brlToClp, 50, 500) ?? FALLBACK_LIVE_CLP_BRL_RATE.brlToClp;
  const bidirectional = computeBidirectionalClpBrl(brlToClp);
  const ufClp = Math.round(parseValidNumber(raw.ufClp, 25000, 90000) ?? FALLBACK_LIVE_CLP_BRL_RATE.ufClp);
  const utmClp = Math.round(parseValidNumber(raw.utmClp, 45000, 150000) ?? FALLBACK_LIVE_CLP_BRL_RATE.utmClp);
  const usdClp = Math.round(parseValidNumber(raw.usdClp, 400, 2000) ?? FALLBACK_LIVE_CLP_BRL_RATE.usdClp);
  const usdBrl = Number((parseValidNumber(raw.usdBrl, 2, 12) ?? FALLBACK_LIVE_CLP_BRL_RATE.usdBrl).toFixed(2));
  const eurClp = Math.round(parseValidNumber(raw.eurClp, 500, 2500) ?? FALLBACK_LIVE_CLP_BRL_RATE.eurClp);
  const eurBrl = Number((parseValidNumber(raw.eurBrl, 2.5, 15) ?? FALLBACK_LIVE_CLP_BRL_RATE.eurBrl).toFixed(2));
  const ipcPct = parseValidNumber(raw.ipcPct, -10, 25);
  const tpmPct = parseValidNumber(raw.tpmPct, 0, 25);
  const immClp = Math.round(parseValidNumber(raw.immClp, 350000, 1500000) ?? CHILE_IMM_CLP);
  const salarioMinimoBrl = Math.round(
    parseValidNumber(raw.salarioMinimoBrl, 1000, 5000) ?? BRASIL_SALARIO_MINIMO_BRL,
  );
  const changePct = parseValidNumber(raw.changePct, -50, 50);

  const sources =
    Array.isArray(raw.sources) && raw.sources.length > 0
      ? raw.sources.map(String)
      : FALLBACK_LIVE_CLP_BRL_RATE.sources;

  const provider =
    typeof raw.provider === 'string' && raw.provider.trim().length > 0
      ? raw.provider.trim()
      : sources[0] || FALLBACK_LIVE_CLP_BRL_RATE.provider;

  return {
    pair: 'CLP/BRL',
    ...bidirectional,
    ufClp,
    utmClp,
    usdClp,
    usdBrl,
    eurClp,
    eurBrl,
    ipcPct: ipcPct !== null ? Number(ipcPct.toFixed(2)) : FALLBACK_LIVE_CLP_BRL_RATE.ipcPct,
    tpmPct: tpmPct !== null ? Number(tpmPct.toFixed(2)) : FALLBACK_LIVE_CLP_BRL_RATE.tpmPct,
    immClp,
    salarioMinimoBrl,
    changePct: changePct !== null ? Number(changePct.toFixed(2)) : null,
    provider,
    sources,
    isLive: Boolean(raw.isLive),
    updatedAt: typeof raw.updatedAt === 'string' && raw.updatedAt ? raw.updatedAt : new Date().toISOString(),
    marketDate: typeof raw.marketDate === 'string' ? raw.marketDate : null,
    ufDate: typeof raw.ufDate === 'string' ? raw.ufDate : null,
    utmDate: typeof raw.utmDate === 'string' ? raw.utmDate : null,
  };
}

/**
 * Reavalia uma simulação de custo do cliente (salva em CLP) utilizando a taxa de câmbio CLP/BRL em tempo real.
 * Garante que valores exibidos em BRL reflitam sempre a cotação atual do mercado.
 */
export function revalueSimulationWithLiveRate(
  sim: Pick<
    ClientCostSimulation,
    'monthlyClpTotal' | 'monthlyBrlTotal' | 'arrivalReserveClp' | 'exchangeRateBrlClp'
  >,
  liveRateBrlClp: number,
): RevaluedSimulationAmounts {
  const safeLiveRate = computeBidirectionalClpBrl(liveRateBrlClp).brlToClp;
  const savedRate = computeBidirectionalClpBrl(sim.exchangeRateBrlClp).brlToClp;
  const monthlyBrlLive = clpToBrl(sim.monthlyClpTotal, safeLiveRate);
  const arrivalReserveBrlLive = clpToBrl(sim.arrivalReserveClp, safeLiveRate);
  const savedMonthlyBrl =
    typeof sim.monthlyBrlTotal === 'number' && Number.isFinite(sim.monthlyBrlTotal)
      ? Math.round(sim.monthlyBrlTotal * 100) / 100
      : clpToBrl(sim.monthlyClpTotal, savedRate);
  const monthlyDeltaBrl = Math.round((monthlyBrlLive - savedMonthlyBrl) * 100) / 100;
  const rateChanged = Math.abs(safeLiveRate - savedRate) >= 0.5;

  return {
    monthlyBrlLive,
    arrivalReserveBrlLive,
    savedMonthlyBrl,
    monthlyDeltaBrl,
    liveRateBrlClp: safeLiveRate,
    savedRateBrlClp: savedRate,
    rateChanged,
  };
}

const CLIENT_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes client freshness

let cachedRate: { data: LiveClpBrlRate; fetchedAtMs: number } | null = null;
let inFlightPromise: Promise<LiveClpBrlRate> | null = null;
const listeners = new Set<(rate: LiveClpBrlRate) => void>();

function notifyListeners(rate: LiveClpBrlRate) {
  listeners.forEach((cb) => {
    try {
      cb(rate);
    } catch {
      // ignore listener errors
    }
  });
}

export function getCachedLiveClpBrlRate(): LiveClpBrlRate {
  return cachedRate?.data || FALLBACK_LIVE_CLP_BRL_RATE;
}

export function subscribeLiveExchangeRate(listener: (rate: LiveClpBrlRate) => void): () => void {
  listeners.add(listener);
  if (cachedRate?.data) {
    listener(cachedRate.data);
  }
  return () => {
    listeners.delete(listener);
  };
}

export function resetExchangeRateCacheForTests(): void {
  cachedRate = null;
  inFlightPromise = null;
}

async function fetchJsonSafe<T>(
  fetchImpl: typeof fetch,
  url: string,
  timeoutMs = 5000,
): Promise<T | null> {
  try {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const resp = await fetchImpl(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller?.signal,
      });
      if (!resp.ok) return null;
      return (await resp.json()) as T;
    } finally {
      if (timer) clearTimeout(timer);
    }
  } catch {
    return null;
  }
}

export interface FetchLiveRateOptions {
  forceRefresh?: boolean;
  fetchImpl?: typeof fetch;
  /** Opcionalmente desabilita fallback direto no cliente para API pública (padrão: true) */
  allowDirectPublicFallback?: boolean;
}

/**
 * Busca em tempo real os indicadores Chile–Brasil (CLP/BRL, UF Oficial, UTM, USD, EUR, IPC, TPM, IMM).
 * 1º tenta o proxy backend `/api/exchange-rate/clp-brl` (Banco Central Mindicador.cl + DolarAPI + AwesomeAPI + Open ER);
 * 2º em caso de falha do proxy local, faz failover direto para API pública CORS-friendly (`open.er-api.com` / `awesomeapi`);
 * 3º garante fallback seguro se o dispositivo estiver offline.
 */
export async function fetchLiveClpBrlRate(
  options: FetchLiveRateOptions | boolean = false,
): Promise<LiveClpBrlRate> {
  const opts: FetchLiveRateOptions =
    typeof options === 'boolean' ? { forceRefresh: options } : options;
  const forceRefresh = Boolean(opts.forceRefresh);
  const fetchImpl = opts.fetchImpl || (typeof fetch !== 'undefined' ? fetch : undefined);
  const allowDirectFallback = opts.allowDirectPublicFallback !== false;

  const now = Date.now();
  if (!forceRefresh && cachedRate && now - cachedRate.fetchedAtMs < CLIENT_CACHE_TTL_MS) {
    return cachedRate.data;
  }

  if (!forceRefresh && inFlightPromise) {
    return inFlightPromise;
  }

  if (!fetchImpl) {
    return cachedRate?.data || FALLBACK_LIVE_CLP_BRL_RATE;
  }

  const runFetch = async (): Promise<LiveClpBrlRate> => {
    // 1. Primary: server-side multi-provider aggregator endpoint
    const endpoint = forceRefresh
      ? '/api/exchange-rate/clp-brl?refresh=1'
      : '/api/exchange-rate/clp-brl';
    const backendJson = await fetchJsonSafe<Partial<LiveClpBrlRate>>(fetchImpl, endpoint, 5500);
    if (backendJson && typeof backendJson.brlToClp === 'number' && backendJson.isLive) {
      const sanitized = sanitizeLiveClpBrlRate(backendJson);
      cachedRate = { data: sanitized, fetchedAtMs: Date.now() };
      notifyListeners(sanitized);
      return sanitized;
    }

    // 2. Direct public API failover (CORS-enabled reliable public sources)
    if (allowDirectFallback) {
      const openErJson = await fetchJsonSafe<{
        result?: string;
        time_last_update_utc?: string;
        rates?: Record<string, number>;
      }>(fetchImpl, 'https://open.er-api.com/v6/latest/BRL', 5000);
      const parsedOpenEr = parseOpenErApiClpBrl(openErJson);
      if (parsedOpenEr) {
        const sanitized = sanitizeLiveClpBrlRate({
          ...(cachedRate?.data || FALLBACK_LIVE_CLP_BRL_RATE),
          ...parsedOpenEr,
        });
        cachedRate = { data: sanitized, fetchedAtMs: Date.now() };
        notifyListeners(sanitized);
        return sanitized;
      }

      const awesomeJson = await fetchJsonSafe<{
        BRLCLP?: { bid?: string; ask?: string; pctChange?: string; create_date?: string };
        USDBRL?: { bid?: string };
        EURBRL?: { bid?: string };
      }>(fetchImpl, 'https://economia.awesomeapi.com.br/json/last/BRL-CLP,USD-BRL,EUR-BRL', 4500);
      const parsedAwesome = parseAwesomeApiClpBrl(awesomeJson);
      if (parsedAwesome) {
        const sanitized = sanitizeLiveClpBrlRate({
          ...(cachedRate?.data || FALLBACK_LIVE_CLP_BRL_RATE),
          ...parsedAwesome,
        });
        cachedRate = { data: sanitized, fetchedAtMs: Date.now() };
        notifyListeners(sanitized);
        return sanitized;
      }
    }

    // 3. Backend returned non-live fallback or previous live cache exists
    if (cachedRate?.data.isLive) {
      return cachedRate.data;
    }
    if (backendJson && typeof backendJson.brlToClp === 'number') {
      const sanitized = sanitizeLiveClpBrlRate(backendJson);
      cachedRate = { data: sanitized, fetchedAtMs: Date.now() };
      notifyListeners(sanitized);
      return sanitized;
    }

    const fallback = { ...FALLBACK_LIVE_CLP_BRL_RATE, updatedAt: new Date().toISOString() };
    cachedRate = { data: fallback, fetchedAtMs: Date.now() };
    return fallback;
  };

  const promise = runFetch().finally(() => {
    if (inFlightPromise === promise) {
      inFlightPromise = null;
    }
  });
  inFlightPromise = promise;
  return promise;
}

export function formatExchangeRateUpdatedLabel(updatedAt: string): string {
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

export function formatBrlToClpLabel(brlToClp: number): string {
  return `R$ 1 = CLP ${brlToClp.toFixed(2).replace('.', ',')}`;
}

export function formatClp1000ToBrlLabel(clp1000ToBrl: number): string {
  return `CLP 1.000 = R$ ${clp1000ToBrl.toFixed(2).replace('.', ',')}`;
}

export function formatPctSigned(pct: number | null): string {
  if (pct === null || !Number.isFinite(pct)) return '—';
  const sign = pct > 0 ? '+' : '';
  return `${sign}${pct.toFixed(2).replace('.', ',')}%`;
}

const HISTORY_CLIENT_CACHE_TTL_MS = 15 * 60 * 1000;
const historyClientCache = new Map<
  ExchangeHistoryRange,
  { data: ExchangeHistoryPayload; fetchedAtMs: number }
>();

/**
 * Fetches daily BRL × CLP historical exchange rates for interactive Recharts plotting.
 * 1. Server-side proxy `/api/exchange-rate/clp-brl/history?range=...` (zero browser CORS issues)
 * 2. Smooth anchored fallback series based on current live BRL/CLP rate when offline/static
 */
export async function fetchClpBrlHistory(
  range: ExchangeHistoryRange,
  currentBrlToClp: number = FALLBACK_BRL_TO_CLP,
  fetchImpl: typeof fetch | undefined = typeof fetch !== 'undefined' ? fetch : undefined,
): Promise<ExchangeHistoryPayload> {
  const cached = historyClientCache.get(range);
  if (cached && Date.now() - cached.fetchedAtMs < HISTORY_CLIENT_CACHE_TTL_MS) {
    return cached.data;
  }

  if (fetchImpl) {
    const backendData = await fetchJsonSafe<ExchangeHistoryPayload>(
      fetchImpl,
      `/api/exchange-rate/clp-brl/history?range=${encodeURIComponent(range)}`,
      5500,
    );
    if (backendData && Array.isArray(backendData.points) && backendData.points.length >= 4) {
      historyClientCache.set(range, { data: backendData, fetchedAtMs: Date.now() });
      return backendData;
    }
  }

  return buildAnchoredFallbackHistory(currentBrlToClp, range);
}
