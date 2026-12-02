import { useCallback, useEffect, useState } from 'react';
import {
  fetchLiveClpBrlRate,
  getCachedLiveClpBrlRate,
  subscribeLiveExchangeRate,
  type LiveClpBrlRate,
} from '../services/exchangeRateService';

export interface UseLiveExchangeRateOptions {
  /** Intervalo automático de atualização em ms (padrão: 5 min; 0 desativa polling) */
  autoRefreshMs?: number;
}

export interface UseLiveExchangeRateResult {
  rate: LiveClpBrlRate;
  loading: boolean;
  refresh: () => Promise<LiveClpBrlRate>;
}

/**
 * Hook compartilhado para consumir a cotação CLP/BRL em tempo real.
 * Sincroniza automaticamente todos os componentes montados e reatualiza periodicamente.
 */
export function useLiveExchangeRate(
  options: UseLiveExchangeRateOptions = {},
): UseLiveExchangeRateResult {
  const autoRefreshMs = options.autoRefreshMs ?? 5 * 60 * 1000;
  const [rate, setRate] = useState<LiveClpBrlRate>(() => getCachedLiveClpBrlRate());
  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    const unsubscribe = subscribeLiveExchangeRate((nextRate) => {
      if (active) setRate(nextRate);
    });

    setLoading(true);
    void fetchLiveClpBrlRate(false)
      .then((fresh) => {
        if (active) setRate(fresh);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    let timer: ReturnType<typeof setInterval> | null = null;
    if (autoRefreshMs > 0 && typeof window !== 'undefined') {
      timer = setInterval(() => {
        void fetchLiveClpBrlRate(false).then((fresh) => {
          if (active) setRate(fresh);
        });
      }, autoRefreshMs);
    }

    return () => {
      active = false;
      unsubscribe();
      if (timer) clearInterval(timer);
    };
  }, [autoRefreshMs]);

  const refresh = useCallback(async (): Promise<LiveClpBrlRate> => {
    setLoading(true);
    try {
      const fresh = await fetchLiveClpBrlRate(true);
      setRate(fresh);
      return fresh;
    } finally {
      setLoading(false);
    }
  }, []);

  return { rate, loading, refresh };
}
