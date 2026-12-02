import {
  FALLBACK_LIVE_CLP_BRL_RATE,
  fetchLiveClpBrlRate,
  formatExchangeRateUpdatedLabel,
  type LiveClpBrlRate,
} from './exchangeRateService';

export type ChileEconomicIndicators = LiveClpBrlRate;

export const FALLBACK_CHILE_INDICATORS: ChileEconomicIndicators = FALLBACK_LIVE_CLP_BRL_RATE;

export async function fetchChileEconomicIndicators(
  forceRefresh = false,
): Promise<ChileEconomicIndicators> {
  return fetchLiveClpBrlRate(forceRefresh);
}

export function formatIndicatorsUpdatedLabel(updatedAt: string): string {
  return formatExchangeRateUpdatedLabel(updatedAt);
}
