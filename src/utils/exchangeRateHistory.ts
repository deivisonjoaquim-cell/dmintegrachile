export type ExchangeHistoryRange = '7d' | '30d' | '90d' | '1y';

export interface ExchangeHistoryPoint {
  /** ISO calendar date YYYY-MM-DD */
  date: string;
  /** Short human-readable tick label (e.g. "12/12" or "out/26") */
  label: string;
  /** Full date formatted for tooltip (e.g. "12/12/2026") */
  fullDate: string;
  /** How many Chilean Pesos (CLP) equal R$ 1.00 */
  brlToClp: number;
  /** How many Brazilian Reais (BRL) equal CLP 1,000 */
  clp1000ToBrl: number;
}

export interface ExchangeHistoryPayload {
  range: ExchangeHistoryRange;
  points: ExchangeHistoryPoint[];
  provider: string;
  isLive: boolean;
  updatedAt: string;
}

export interface ExchangeHistoryStats {
  current: number;
  start: number;
  min: number;
  max: number;
  avg: number;
  changeAbs: number;
  changePct: number;
  bestDateLabel: string;
}

export const EXCHANGE_HISTORY_RANGES: Array<{
  id: ExchangeHistoryRange;
  days: number;
  labelPt: string;
  labelEs: string;
  labelEn: string;
}> = [
  { id: '7d', days: 7, labelPt: '7D', labelEs: '7D', labelEn: '7D' },
  { id: '30d', days: 30, labelPt: '30D', labelEs: '30D', labelEn: '30D' },
  { id: '90d', days: 90, labelPt: '90D', labelEs: '90D', labelEn: '90D' },
  { id: '1y', days: 365, labelPt: '1A', labelEs: '1A', labelEn: '1Y' },
];

export function normalizeExchangeHistoryRange(raw?: string | null): ExchangeHistoryRange {
  const clean = (raw || '').trim().toLowerCase();
  if (clean === '7d' || clean === '30d' || clean === '90d' || clean === '1y') {
    return clean;
  }
  return '30d';
}

export function getDaysForHistoryRange(range: ExchangeHistoryRange): number {
  const match = EXCHANGE_HISTORY_RANGES.find((item) => item.id === range);
  return match ? match.days : 30;
}

const SHORT_MONTHS_PT = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
];

function formatDateParts(date: Date, range: ExchangeHistoryRange): {
  iso: string;
  label: string;
  fullDate: string;
} {
  const year = date.getUTCFullYear();
  const monthIdx = date.getUTCMonth();
  const month = String(monthIdx + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  const iso = `${year}-${month}-${day}`;
  const fullDate = `${day}/${month}/${year}`;
  const label =
    range === '1y'
      ? `${SHORT_MONTHS_PT[monthIdx]}/${String(year).slice(-2)}`
      : `${day}/${month}`;
  return { iso, label, fullDate };
}

function makeHistoryPoint(date: Date, brlToClpRaw: number, range: ExchangeHistoryRange): ExchangeHistoryPoint {
  const safeRate = Number(Math.max(50, Math.min(500, brlToClpRaw)).toFixed(2));
  const { iso, label, fullDate } = formatDateParts(date, range);
  return {
    date: iso,
    label,
    fullDate,
    brlToClp: safeRate,
    clp1000ToBrl: Number((1000 / safeRate).toFixed(2)),
  };
}

export interface AwesomeApiDailyItem {
  bid?: string | number;
  ask?: string | number;
  timestamp?: string | number;
  create_date?: string;
}

/**
 * Parses AwesomeAPI `/json/daily/BRL-CLP/{days}` array into chronologically sorted,
 * deduplicated daily ExchangeHistoryPoint records.
 */
export function parseAwesomeApiDailyHistory(
  raw: unknown,
  range: ExchangeHistoryRange,
): ExchangeHistoryPoint[] {
  if (!Array.isArray(raw) || raw.length === 0) return [];

  const byIsoDate = new Map<string, ExchangeHistoryPoint>();

  for (const entry of raw as AwesomeApiDailyItem[]) {
    if (!entry || typeof entry !== 'object') continue;
    const bid = Number(String(entry.bid ?? '').replace(',', '.'));
    const ask = Number(String(entry.ask ?? '').replace(',', '.'));
    const validBid = Number.isFinite(bid) && bid >= 50 && bid <= 500 ? bid : null;
    const validAsk = Number.isFinite(ask) && ask >= 50 && ask <= 500 ? ask : null;
    const mid =
      validBid !== null && validAsk !== null
        ? (validBid + validAsk) / 2
        : validBid ?? validAsk;
    if (mid === null) continue;

    let dateObj: Date | null = null;
    const tsNum = Number(entry.timestamp);
    if (Number.isFinite(tsNum) && tsNum > 1_000_000_000) {
      dateObj = new Date(tsNum * 1000);
    } else if (typeof entry.create_date === 'string' && entry.create_date.trim()) {
      const parsed = Date.parse(entry.create_date.replace(' ', 'T') + 'Z');
      if (Number.isFinite(parsed)) {
        dateObj = new Date(parsed);
      }
    }
    if (!dateObj || Number.isNaN(dateObj.getTime())) continue;

    const point = makeHistoryPoint(dateObj, mid, range);
    if (!byIsoDate.has(point.date)) {
      byIsoDate.set(point.date, point);
    }
  }

  const sorted = Array.from(byIsoDate.values()).sort((a, b) => a.date.localeCompare(b.date));

  // For 1-year series, downsample cleanly to ~52 weekly points while always keeping first and last point
  if (range === '1y' && sorted.length > 65) {
    const step = Math.ceil(sorted.length / 52);
    const sampled: ExchangeHistoryPoint[] = [];
    for (let i = 0; i < sorted.length; i += step) {
      sampled.push(sorted[i]);
    }
    const last = sorted[sorted.length - 1];
    if (sampled[sampled.length - 1]?.date !== last.date) {
      sampled.push(last);
    }
    return sampled;
  }

  return sorted;
}

/**
 * Deterministic historical reference curve anchored smoothly to the live BRL/CLP rate
 * when external historical market APIs are temporarily unavailable or rate-limited.
 */
export function buildAnchoredFallbackHistory(
  currentBrlToClp: number,
  range: ExchangeHistoryRange,
  nowMs: number = Date.now(),
): ExchangeHistoryPayload {
  const anchor =
    typeof currentBrlToClp === 'number' &&
    Number.isFinite(currentBrlToClp) &&
    currentBrlToClp >= 50 &&
    currentBrlToClp <= 500
      ? Number(currentBrlToClp.toFixed(2))
      : 180.05;

  const totalDays = getDaysForHistoryRange(range);
  const sampleCount = range === '7d' ? 7 : range === '30d' ? 30 : range === '90d' ? 30 : 26;
  const stepDays = totalDays / Math.max(1, sampleCount - 1);
  const amplitude = range === '7d' ? 0.012 : range === '30d' ? 0.025 : range === '90d' ? 0.038 : 0.055;

  const points: ExchangeHistoryPoint[] = [];
  for (let i = 0; i < sampleCount; i++) {
    const daysAgo = Math.round((sampleCount - 1 - i) * stepDays);
    const d = new Date(nowMs - daysAgo * 86_400_000);
    const progress = i / Math.max(1, sampleCount - 1);
    const fadeToAnchor = 1 - Math.pow(progress, 2.2);
    const wave =
      Math.sin(i * 0.65 + totalDays * 0.07) * 0.6 +
      Math.cos(i * 1.15 - 0.8) * 0.4;
    const rateVal = i === sampleCount - 1 ? anchor : anchor * (1 + wave * amplitude * fadeToAnchor);
    points.push(makeHistoryPoint(d, rateVal, range));
  }

  return {
    range,
    points,
    provider: 'Série de referência ancorada à cotação atual',
    isLive: false,
    updatedAt: new Date(nowMs).toISOString(),
  };
}

export function computeExchangeHistoryStats(
  points: ExchangeHistoryPoint[],
  mode: 'brl_to_clp' | 'clp1000_to_brl' = 'brl_to_clp',
): ExchangeHistoryStats {
  if (!Array.isArray(points) || points.length === 0) {
    return {
      current: 0,
      start: 0,
      min: 0,
      max: 0,
      avg: 0,
      changeAbs: 0,
      changePct: 0,
      bestDateLabel: '—',
    };
  }

  const pick = (pt: ExchangeHistoryPoint) =>
    mode === 'brl_to_clp' ? pt.brlToClp : pt.clp1000ToBrl;

  const values = points.map(pick);
  const start = values[0];
  const current = values[values.length - 1];
  let min = values[0];
  let max = values[0];
  let sum = 0;
  let bestIdx = 0;

  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    sum += v;
    if (v < min) min = v;
    if (v > max) max = v;
    // For Brazilians converting BRL -> CLP, higher BRL/CLP (or lower CLP 1.000 -> BRL) is better
    const isBetter = mode === 'brl_to_clp' ? v > values[bestIdx] : v < values[bestIdx];
    if (isBetter) bestIdx = i;
  }

  const avg = Number((sum / values.length).toFixed(2));
  const changeAbs = Number((current - start).toFixed(2));
  const changePct = start > 0 ? Number((((current - start) / start) * 100).toFixed(2)) : 0;

  return {
    current: Number(current.toFixed(2)),
    start: Number(start.toFixed(2)),
    min: Number(min.toFixed(2)),
    max: Number(max.toFixed(2)),
    avg,
    changeAbs,
    changePct,
    bestDateLabel: points[bestIdx]?.fullDate || '—',
  };
}
