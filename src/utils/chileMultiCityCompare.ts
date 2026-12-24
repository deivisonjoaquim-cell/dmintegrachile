import type {
  ChileCityId,
  CostCategoryKey,
  CostDisplayCurrency,
} from '../types/domain';
import {
  calculateCityCostEstimate,
  CHILE_CITY_PROFILES,
  clpToBrl,
  type CityCostEstimate,
  type CostSimulatorInput,
} from './chileCostOfLiving';

export const MAX_COMPARISON_CITIES = 3;
export const MULTI_CITY_COMPARE_STORAGE_KEY = 'dm_chile_cost_compare_ids_v1';

const VALID_CITY_IDS = new Set<ChileCityId>(CHILE_CITY_PROFILES.map((c) => c.id));

const DEFAULT_FALLBACK_ORDER: ChileCityId[] = [
  'santiago_centro',
  'vina_valparaiso',
  'concepcion',
  'santiago_nunoa',
  'valdivia',
];

export interface ComparisonTrioPreset {
  id: string;
  label: string;
  cityIds: [ChileCityId, ChileCityId, ChileCityId];
}

export const COMPARISON_TRIO_PRESETS: ComparisonTrioPreset[] = [
  {
    id: 'grande_santiago',
    label: 'Santiago: Centro · Ñuñoa · Las Condes',
    cityIds: ['santiago_centro', 'santiago_nunoa', 'santiago_providencia_las_condes'],
  },
  {
    id: 'eixos_principais',
    label: 'Eixos: Santiago · Viña · Concepción',
    cityIds: ['santiago_centro', 'vina_valparaiso', 'concepcion'],
  },
  {
    id: 'litoral_sul',
    label: 'Litoral & Sul: Viña · Valdivia · Puerto Varas',
    cityIds: ['vina_valparaiso', 'valdivia', 'puerto_varas'],
  },
];

export const MULTI_CITY_SERIES_COLORS = ['#0F3D91', '#C9A86A', '#059669'] as const;

export const MULTI_CITY_CATEGORY_ORDER: CostCategoryKey[] = [
  'moradia',
  'gastosComunesServicos',
  'alimentacao',
  'transporte',
  'saude',
  'educacao',
  'lazerReserva',
];

export const MULTI_CITY_SHORT_LABELS: Record<CostCategoryKey, string> = {
  moradia: 'Aluguel',
  gastosComunesServicos: 'Contas/GC',
  alimentacao: 'Mercado',
  transporte: 'Transporte',
  saude: 'Saúde',
  educacao: 'Educação',
  lazerReserva: 'Lazer/Extra',
};

export interface MultiCityEvaluatedColumn {
  slotIndex: number;
  cityId: ChileCityId;
  accentColor: string;
  estimate: CityCostEstimate;
  winterMonthlyClp: number;
  winterMonthlyBrl: number;
  diffVsFirstMonthlyClp: number;
  diffVsFirstMonthlyBrl: number;
  diffVsFirstPercent: number;
  diffVsCheapestMonthlyClp: number;
  diffVsCheapestMonthlyBrl: number;
  diffVsCheapestPercent: number;
  isCheapestMonthly: boolean;
  isPriciestMonthly: boolean;
  isCheapestArrival: boolean;
  isCheapestRent: boolean;
}

export interface MultiCityCategoryRow {
  key: CostCategoryKey;
  label: string;
  values: Array<{
    cityId: ChileCityId;
    clp: number;
    brl: number;
    uf: number;
    sharePercent: number;
    isLowest: boolean;
    isHighest: boolean;
  }>;
  spreadClp: number;
  spreadBrl: number;
}

export interface MultiCityComparisonResult {
  columns: MultiCityEvaluatedColumn[];
  categoryRows: MultiCityCategoryRow[];
  cheapestMonthlyCityId: ChileCityId;
  priciestMonthlyCityId: ChileCityId;
  cheapestArrivalCityId: ChileCityId;
  cheapestRentCityId: ChileCityId;
  maxMonthlySavingsClp: number;
  maxMonthlySavingsBrl: number;
  maxMonthlySavingsPercent: number;
  hasMultipleCities: boolean;
}

/**
 * Deduplicates, validates against known Chilean localities, and clamps to [1, 3] cities.
 */
export function normalizeComparisonCityIds(
  rawIds: readonly string[],
  fallbackPrimary: ChileCityId = 'santiago_centro',
): ChileCityId[] {
  const safeFallback = VALID_CITY_IDS.has(fallbackPrimary)
    ? fallbackPrimary
    : DEFAULT_FALLBACK_ORDER[0];
  const unique: ChileCityId[] = [];
  for (const id of rawIds) {
    if (VALID_CITY_IDS.has(id as ChileCityId) && !unique.includes(id as ChileCityId)) {
      unique.push(id as ChileCityId);
      if (unique.length >= MAX_COMPARISON_CITIES) break;
    }
  }
  return unique.length > 0 ? unique : [safeFallback];
}

/**
 * Builds a smart initial trio (up to 3 distinct cities) seeded from primary and compare cities.
 */
export function buildInitialComparisonTrio(
  primaryCityId: ChileCityId,
  secondaryCityId?: ChileCityId,
): ChileCityId[] {
  const seeds: string[] = [primaryCityId];
  if (secondaryCityId && secondaryCityId !== primaryCityId) {
    seeds.push(secondaryCityId);
  }
  for (const candidate of DEFAULT_FALLBACK_ORDER) {
    if (seeds.length >= MAX_COMPARISON_CITIES) break;
    if (!seeds.includes(candidate)) {
      seeds.push(candidate);
    }
  }
  return normalizeComparisonCityIds(seeds, primaryCityId);
}

/**
 * Replaces a single comparison slot while keeping all slots unique (swapping if already selected).
 */
export function replaceComparisonSlot(
  current: readonly ChileCityId[],
  slotIndex: number,
  nextId: ChileCityId,
): ChileCityId[] {
  if (!VALID_CITY_IDS.has(nextId)) return normalizeComparisonCityIds(current);
  const next = [...current];
  if (slotIndex < 0 || slotIndex >= next.length) {
    return normalizeComparisonCityIds(next);
  }
  const existingIdx = next.indexOf(nextId);
  if (existingIdx === slotIndex) return next;
  if (existingIdx >= 0) {
    const previous = next[slotIndex];
    next[slotIndex] = nextId;
    next[existingIdx] = previous;
  } else {
    next[slotIndex] = nextId;
  }
  return normalizeComparisonCityIds(next);
}

/**
 * Adds a city if fewer than 3 are selected, or removes it if already present (keeping at least 1).
 */
export function toggleComparisonCity(
  current: readonly ChileCityId[],
  targetId: ChileCityId,
): ChileCityId[] {
  if (!VALID_CITY_IDS.has(targetId)) return normalizeComparisonCityIds(current);
  const normalized = normalizeComparisonCityIds(current);
  const existingIdx = normalized.indexOf(targetId);
  if (existingIdx >= 0) {
    if (normalized.length <= 1) return normalized;
    return normalized.filter((id) => id !== targetId);
  }
  if (normalized.length >= MAX_COMPARISON_CITIES) {
    return normalized;
  }
  return [...normalized, targetId];
}

/**
 * Picks the next suggested city not yet in the comparison list.
 */
export function pickNextAvailableCityId(current: readonly ChileCityId[]): ChileCityId | null {
  if (current.length >= MAX_COMPARISON_CITIES) return null;
  for (const id of DEFAULT_FALLBACK_ORDER) {
    if (!current.includes(id)) return id;
  }
  const fallback = CHILE_CITY_PROFILES.find((c) => !current.includes(c.id));
  return fallback ? fallback.id : null;
}

/**
 * Computes an apples-to-apples side-by-side comparison for up to 3 Chilean cities
 * using the exact same household, housing, lifestyle, health, mobility, education,
 * season, exchange rate, and UF parameters.
 */
export function buildMultiCityComparison(
  rawCityIds: readonly ChileCityId[],
  sharedInput: Omit<CostSimulatorInput, 'cityId' | 'compareCityId'>,
): MultiCityComparisonResult {
  const cityIds = normalizeComparisonCityIds(rawCityIds);
  const rate = sharedInput.exchangeRateBrlClp;

  const baseEvaluated = cityIds.map((cityId, slotIndex) => {
    const estimate = calculateCityCostEstimate(cityId, sharedInput, false);
    const winterEstimate = calculateCityCostEstimate(
      cityId,
      { ...sharedInput, seasonMode: 'inverno' },
      false,
    );
    return {
      slotIndex,
      cityId,
      accentColor: MULTI_CITY_SERIES_COLORS[slotIndex % MULTI_CITY_SERIES_COLORS.length],
      estimate,
      winterMonthlyClp: winterEstimate.monthlyClpTotal,
      winterMonthlyBrl: winterEstimate.monthlyBrlTotal,
    };
  });

  const firstTotalClp = baseEvaluated[0].estimate.monthlyClpTotal;
  const minMonthly = Math.min(...baseEvaluated.map((c) => c.estimate.monthlyClpTotal));
  const maxMonthly = Math.max(...baseEvaluated.map((c) => c.estimate.monthlyClpTotal));
  const minArrival = Math.min(...baseEvaluated.map((c) => c.estimate.arrivalReserveClp));
  const minRent = Math.min(...baseEvaluated.map((c) => c.estimate.rentClp));

  const cheapestMonthlyItem =
    baseEvaluated.find((c) => c.estimate.monthlyClpTotal === minMonthly) || baseEvaluated[0];
  const priciestMonthlyItem =
    baseEvaluated.find((c) => c.estimate.monthlyClpTotal === maxMonthly) || baseEvaluated[0];
  const cheapestArrivalItem =
    baseEvaluated.find((c) => c.estimate.arrivalReserveClp === minArrival) || baseEvaluated[0];
  const cheapestRentItem =
    baseEvaluated.find((c) => c.estimate.rentClp === minRent) || baseEvaluated[0];

  const hasSpread = baseEvaluated.length > 1 && maxMonthly > minMonthly;

  const columns: MultiCityEvaluatedColumn[] = baseEvaluated.map((item) => {
    const diffFirstClp = item.estimate.monthlyClpTotal - firstTotalClp;
    const diffCheapestClp = item.estimate.monthlyClpTotal - minMonthly;
    return {
      ...item,
      diffVsFirstMonthlyClp: diffFirstClp,
      diffVsFirstMonthlyBrl: clpToBrl(diffFirstClp, rate),
      diffVsFirstPercent:
        firstTotalClp > 0 ? Math.round((diffFirstClp / firstTotalClp) * 1000) / 10 : 0,
      diffVsCheapestMonthlyClp: diffCheapestClp,
      diffVsCheapestMonthlyBrl: clpToBrl(diffCheapestClp, rate),
      diffVsCheapestPercent:
        minMonthly > 0 ? Math.round((diffCheapestClp / minMonthly) * 1000) / 10 : 0,
      isCheapestMonthly: hasSpread && item.cityId === cheapestMonthlyItem.cityId,
      isPriciestMonthly: hasSpread && item.cityId === priciestMonthlyItem.cityId,
      isCheapestArrival: baseEvaluated.length > 1 && item.cityId === cheapestArrivalItem.cityId,
      isCheapestRent: baseEvaluated.length > 1 && item.cityId === cheapestRentItem.cityId,
    };
  });

  const categoryRows: MultiCityCategoryRow[] = MULTI_CITY_CATEGORY_ORDER.map((key) => {
    const rawValues = columns.map((col) => {
      const entry = col.estimate.breakdown.find((b) => b.key === key);
      return {
        cityId: col.cityId,
        label: entry?.label || MULTI_CITY_SHORT_LABELS[key],
        clp: entry?.clp || 0,
        brl: entry?.brl || 0,
        uf: entry?.uf || 0,
        sharePercent: entry?.sharePercent || 0,
      };
    });
    const minVal = Math.min(...rawValues.map((v) => v.clp));
    const maxVal = Math.max(...rawValues.map((v) => v.clp));
    const spreadClp = maxVal - minVal;
    const markBounds = columns.length > 1 && spreadClp > 0;

    return {
      key,
      label: rawValues[0]?.label || MULTI_CITY_SHORT_LABELS[key],
      spreadClp,
      spreadBrl: clpToBrl(spreadClp, rate),
      values: rawValues.map((v) => ({
        cityId: v.cityId,
        clp: v.clp,
        brl: v.brl,
        uf: v.uf,
        sharePercent: v.sharePercent,
        isLowest: markBounds && v.clp === minVal,
        isHighest: markBounds && v.clp === maxVal,
      })),
    };
  });

  const maxMonthlySavingsClp = Math.max(0, maxMonthly - minMonthly);

  return {
    columns,
    categoryRows,
    cheapestMonthlyCityId: cheapestMonthlyItem.cityId,
    priciestMonthlyCityId: priciestMonthlyItem.cityId,
    cheapestArrivalCityId: cheapestArrivalItem.cityId,
    cheapestRentCityId: cheapestRentItem.cityId,
    maxMonthlySavingsClp,
    maxMonthlySavingsBrl: clpToBrl(maxMonthlySavingsClp, rate),
    maxMonthlySavingsPercent:
      maxMonthly > 0 ? Math.round((maxMonthlySavingsClp / maxMonthly) * 1000) / 10 : 0,
    hasMultipleCities: columns.length >= 2,
  };
}

/**
 * Formats Recharts grouped-bar data for the selected comparison cities in the active currency.
 */
export function buildMultiCityChartData(
  comparison: MultiCityComparisonResult,
  displayCurrency: CostDisplayCurrency,
): Array<Record<string, string | number>> {
  return comparison.categoryRows
    .filter((row) => row.values.some((v) => v.clp > 0))
    .map((row) => {
      const point: Record<string, string | number> = {
        name: MULTI_CITY_SHORT_LABELS[row.key],
      };
      comparison.columns.forEach((col, idx) => {
        const val = row.values[idx];
        point[col.cityId] =
          displayCurrency === 'BRL'
            ? val.brl
            : displayCurrency === 'UF'
              ? val.uf
              : val.clp;
      });
      return point;
    });
}

export function readStoredComparisonCityIds(fallbackTrio: ChileCityId[]): ChileCityId[] {
  if (typeof window === 'undefined') return fallbackTrio;
  try {
    const raw = window.localStorage.getItem(MULTI_CITY_COMPARE_STORAGE_KEY);
    if (!raw) return fallbackTrio;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return fallbackTrio;
    return normalizeComparisonCityIds(parsed.map(String), fallbackTrio[0]);
  } catch {
    return fallbackTrio;
  }
}

export function saveStoredComparisonCityIds(cityIds: readonly ChileCityId[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      MULTI_CITY_COMPARE_STORAGE_KEY,
      JSON.stringify(normalizeComparisonCityIds(cityIds)),
    );
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}
