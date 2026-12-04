import { useCallback, useEffect, useState } from 'react';

export type AiServiceHealthState = 'operational' | 'fallback' | 'unavailable';

export interface AiServerStatusPayload {
  ok: boolean;
  state: AiServiceHealthState;
  geminiConfigured: boolean;
  cloudAiConfigured: boolean;
  activeProvider: 'gemini' | 'groq' | 'openrouter' | 'local_rules';
  primaryModel: string;
  fallbackModel: string;
  activeEngine: string;
  inCooldown: boolean;
  cooldownRemainingSec: number;
  lastCheckedAt: string;
  reasonCode: string;
  messagePt: string;
  messageEs: string;
  lastOutcome?: {
    route: string;
    outcome: 'primary_success' | 'backup_success' | 'alt_provider_success' | 'fallback_rules' | 'error';
    model: string;
    latencyMs: number;
    attempts: number;
    reason?: string;
    at: string;
  };
  stats?: {
    windowMinutes: number;
    totalCalls: number;
    primarySuccesses: number;
    fallbackActivations: number;
    failures: number;
    consecutiveFailures: number;
    avgLatencyMs: number | null;
  };
}

export interface AiClientHealthSignal {
  route: string;
  state: AiServiceHealthState;
  reason?: string;
  model?: string;
  statusCode?: number;
  traceId?: string;
  timestampMs: number;
}

export interface EffectiveAiHealthSnapshot {
  state: AiServiceHealthState;
  initialized: boolean;
  source: 'server' | 'client_signal' | 'browser_offline' | 'initial';
  activeEngine: string;
  primaryModel: string;
  fallbackModel: string;
  inCooldown: boolean;
  cooldownRemainingSec: number;
  reasonCode: string;
  messagePt: string;
  messageEs: string;
  lastCheckedAt: string | null;
  lastTraceId?: string;
  consecutiveFailures: number;
}

const CLIENT_DEGRADED_TTL_MS = 90_000;
const CLIENT_OK_TTL_MS = 60_000;
const POLL_INTERVAL_MS = 60_000;
const MIN_REFRESH_GAP_MS = 4_000;

export function deriveEffectiveAiHealth(params: {
  serverStatus: AiServerStatusPayload | null;
  clientSignal: AiClientHealthSignal | null;
  isOnline: boolean;
  nowMs?: number;
}): EffectiveAiHealthSnapshot {
  const now = params.nowMs ?? Date.now();
  const { serverStatus, clientSignal, isOnline } = params;

  const baseEngine = serverStatus?.activeEngine || 'IA Gemini';
  const basePrimary = serverStatus?.primaryModel || 'gemini-4-hydrogen';
  const baseFallback = serverStatus?.fallbackModel || 'gemini-3.1-flash-lite';

  if (!isOnline) {
    return {
      state: 'unavailable',
      initialized: true,
      source: 'browser_offline',
      activeEngine: 'Sem conexão de rede',
      primaryModel: basePrimary,
      fallbackModel: baseFallback,
      inCooldown: false,
      cooldownRemainingSec: 0,
      reasonCode: 'browser_offline',
      messagePt:
        'Seu dispositivo está sem conexão com a internet. Os recursos de IA em nuvem voltarão automaticamente quando a rede for restabelecida.',
      messageEs:
        'Tu dispositivo está sin conexión a internet. Las funciones de IA en la nube volverán automáticamente cuando se restablezca la red.',
      lastCheckedAt: new Date(now).toISOString(),
      consecutiveFailures: 1,
    };
  }

  const serverCheckedMs = serverStatus?.lastCheckedAt ? Date.parse(serverStatus.lastCheckedAt) : 0;
  const signalAgeMs = clientSignal ? Math.max(0, now - clientSignal.timestampMs) : Infinity;
  const signalTtlMs = clientSignal?.state === 'operational' ? CLIENT_OK_TTL_MS : CLIENT_DEGRADED_TTL_MS;
  const signalIsFresh = Boolean(
    clientSignal &&
      signalAgeMs <= signalTtlMs &&
      (!serverCheckedMs || clientSignal.timestampMs >= serverCheckedMs - 500),
  );

  if (signalIsFresh && clientSignal) {
    if (clientSignal.state === 'unavailable') {
      const detailSuffix = clientSignal.reason ? ` (${clientSignal.reason})` : '';
      return {
        state: 'unavailable',
        initialized: true,
        source: 'client_signal',
        activeEngine: baseEngine,
        primaryModel: basePrimary,
        fallbackModel: baseFallback,
        inCooldown: Boolean(serverStatus?.inCooldown),
        cooldownRemainingSec: serverStatus?.cooldownRemainingSec ?? 0,
        reasonCode: clientSignal.reason || 'client_request_failed',
        messagePt:
          clientSignal.reason && /[à-úãõç]/i.test(clientSignal.reason)
            ? clientSignal.reason
            : `Instabilidade detectada na comunicação com a IA${detailSuffix}. Você pode tentar reconectar ou usar as regras locais.`,
        messageEs: `Inestabilidad detectada al comunicar con el servicio de IA${detailSuffix}. Puedes intentar reconectar o usar las reglas locales.`,
        lastCheckedAt: new Date(clientSignal.timestampMs).toISOString(),
        lastTraceId: clientSignal.traceId,
        consecutiveFailures: Math.max(1, serverStatus?.stats?.consecutiveFailures ?? 1),
      };
    }

    if (clientSignal.state === 'fallback') {
      const isRulesFallback =
        clientSignal.model === 'regras' ||
        clientSignal.model === 'motor-local-gratuito' ||
        clientSignal.reason === 'fallback_rules' ||
        clientSignal.reason === 'local_free_engine';
      const isIntentionalKeylessMode = Boolean(
        isRulesFallback &&
          serverStatus &&
          serverStatus.cloudAiConfigured === false &&
          serverStatus.reasonCode === 'missing_api_key_local_rules',
      );
      return {
        state: 'fallback',
        initialized: true,
        source: 'client_signal',
        activeEngine: isIntentionalKeylessMode
          ? serverStatus?.activeEngine || 'Motor Local Gratuito (SERMIG/BCN)'
          : isRulesFallback
            ? 'Assistente de Regras SERMIG/BCN'
            : clientSignal.model
              ? `Modelo reserva (${clientSignal.model})`
              : `Modelo reserva (${baseFallback})`,
        primaryModel: basePrimary,
        fallbackModel: baseFallback,
        inCooldown: Boolean(serverStatus?.inCooldown),
        cooldownRemainingSec: serverStatus?.cooldownRemainingSec ?? 0,
        reasonCode: isIntentionalKeylessMode
          ? 'missing_api_key_local_rules'
          : clientSignal.reason || (isRulesFallback ? 'fallback_rules_active' : 'backup_model_active'),
        messagePt: isIntentionalKeylessMode
          ? serverStatus?.messagePt ||
            'Motor Local (SERMIG/BCN) em operação — todas as análises funcionam sem precisar de API key.'
          : isRulesFallback
            ? 'IA operando em modo de fallback pelas regras migratórias SERMIG/BCN enquanto a conexão principal se estabiliza.'
            : `IA operando em modo de fallback pelo modelo reserva (${clientSignal.model || baseFallback}) para manter o atendimento contínuo.`,
        messageEs: isIntentionalKeylessMode
          ? serverStatus?.messageEs ||
            'Motor Local (SERMIG/BCN) en operación — todos los análisis funcionan sin necesitar API key.'
          : isRulesFallback
            ? 'IA operando en modo de respaldo con las reglas migratorias SERMIG/BCN mientras se estabiliza la conexión principal.'
            : `IA operando en modo de respaldo mediante el modelo alternativo (${clientSignal.model || baseFallback}) para mantener la continuidad.`,
        lastCheckedAt: new Date(clientSignal.timestampMs).toISOString(),
        lastTraceId: clientSignal.traceId,
        consecutiveFailures: 0,
      };
    }

    if (clientSignal.state === 'operational') {
      return {
        state: 'operational',
        initialized: true,
        source: 'client_signal',
        activeEngine: clientSignal.model ? `IA Gemini (${clientSignal.model})` : baseEngine,
        primaryModel: clientSignal.model || basePrimary,
        fallbackModel: baseFallback,
        inCooldown: false,
        cooldownRemainingSec: 0,
        reasonCode: 'healthy',
        messagePt: `Serviço de IA operacional (${clientSignal.model || basePrimary}).`,
        messageEs: `Servicio de IA operativo (${clientSignal.model || basePrimary}).`,
        lastCheckedAt: new Date(clientSignal.timestampMs).toISOString(),
        lastTraceId: clientSignal.traceId,
        consecutiveFailures: 0,
      };
    }
  }

  if (serverStatus) {
    const defaultMsgPt =
      serverStatus.state === 'unavailable'
        ? 'Serviço de IA temporariamente indisponível. O portal continua operando com as regras locais.'
        : serverStatus.state === 'fallback'
          ? 'IA operando em modo de fallback para manter o atendimento contínuo.'
          : `Serviço de IA operacional (${serverStatus.primaryModel || basePrimary}).`;
    const defaultMsgEs =
      serverStatus.state === 'unavailable'
        ? 'Servicio de IA temporalmente no disponible. El portal continúa operando con reglas locales.'
        : serverStatus.state === 'fallback'
          ? 'IA operando en modo de respaldo para mantener la continuidad.'
          : `Servicio de IA operativo (${serverStatus.primaryModel || basePrimary}).`;

    return {
      state: serverStatus.state,
      initialized: true,
      source: 'server',
      activeEngine: serverStatus.activeEngine || baseEngine,
      primaryModel: serverStatus.primaryModel || basePrimary,
      fallbackModel: serverStatus.fallbackModel || baseFallback,
      inCooldown: Boolean(serverStatus.inCooldown),
      cooldownRemainingSec: serverStatus.cooldownRemainingSec ?? 0,
      reasonCode: serverStatus.reasonCode || 'unknown',
      messagePt: serverStatus.messagePt || defaultMsgPt,
      messageEs: serverStatus.messageEs || defaultMsgEs,
      lastCheckedAt: serverStatus.lastCheckedAt || new Date(now).toISOString(),
      consecutiveFailures: serverStatus.stats?.consecutiveFailures ?? 0,
    };
  }

  return {
    state: 'operational',
    initialized: false,
    source: 'initial',
    activeEngine: baseEngine,
    primaryModel: basePrimary,
    fallbackModel: baseFallback,
    inCooldown: false,
    cooldownRemainingSec: 0,
    reasonCode: 'initializing',
    messagePt: 'Verificando conexão com o serviço de IA…',
    messageEs: 'Verificando conexión con el servicio de IA…',
    lastCheckedAt: null,
    consecutiveFailures: 0,
  };
}

// =============================================================================
// Shared Singleton Reactive Store (prevents duplicate polling across views)
// =============================================================================
type Listener = () => void;

let latestServerStatus: AiServerStatusPayload | null = null;
let latestClientSignal: AiClientHealthSignal | null = null;
let checkingStatus = false;
let lastFetchStartedMs = 0;
let inflightFetch: Promise<AiServerStatusPayload | null> | null = null;
let pollTimer: number | null = null;
let activeSubscribers = 0;
let browserListenersAttached = false;
const listeners = new Set<Listener>();

function isBrowserOnline(): boolean {
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine !== false;
}

function notifyAll(): void {
  for (const fn of listeners) {
    try {
      fn();
    } catch {
      // Ignore subscriber render error
    }
  }
}

export function getCurrentAiHealthSnapshot(): EffectiveAiHealthSnapshot {
  return deriveEffectiveAiHealth({
    serverStatus: latestServerStatus,
    clientSignal: latestClientSignal,
    isOnline: isBrowserOnline(),
  });
}

export function reportAiClientOutcome(signal: Omit<AiClientHealthSignal, 'timestampMs'>): void {
  latestClientSignal = {
    ...signal,
    timestampMs: Date.now(),
  };
  notifyAll();
}

export async function fetchAiServiceStatus(options?: { force?: boolean }): Promise<AiServerStatusPayload | null> {
  if (typeof fetch === 'undefined') return null;
  if (!isBrowserOnline()) {
    notifyAll();
    return null;
  }

  const now = Date.now();
  if (!options?.force && inflightFetch) {
    return inflightFetch;
  }
  if (!options?.force && now - lastFetchStartedMs < MIN_REFRESH_GAP_MS && latestServerStatus) {
    return latestServerStatus;
  }

  lastFetchStartedMs = now;
  checkingStatus = true;
  notifyAll();

  const run = (async (): Promise<AiServerStatusPayload | null> => {
    const controller = new AbortController();
    const timer =
      typeof window !== 'undefined' ? window.setTimeout(() => controller.abort(), 8000) : null;
    try {
      const resp = await fetch('/api/ai/status', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
        signal: controller.signal,
      });

      if (!resp.ok) {
        const unreachablePayload: AiServerStatusPayload = {
          ok: false,
          state: 'unavailable',
          geminiConfigured: Boolean(latestServerStatus?.geminiConfigured),
          cloudAiConfigured: Boolean(latestServerStatus?.cloudAiConfigured),
          activeProvider: latestServerStatus?.activeProvider || 'local_rules',
          primaryModel: latestServerStatus?.primaryModel || 'gemini-4-hydrogen',
          fallbackModel: latestServerStatus?.fallbackModel || 'gemini-3.1-flash-lite',
          activeEngine: 'Servidor de IA indisponível',
          inCooldown: false,
          cooldownRemainingSec: 0,
          lastCheckedAt: new Date().toISOString(),
          reasonCode: `status_http_${resp.status}`,
          messagePt: `O serviço de IA não respondeu adequadamente (HTTP ${resp.status}). Tente reconectar em instantes.`,
          messageEs: `El servicio de IA no respondió adecuadamente (HTTP ${resp.status}). Intenta reconectar en unos instantes.`,
        };
        latestServerStatus = unreachablePayload;
        return unreachablePayload;
      }

      const data = (await resp.json()) as AiServerStatusPayload;
      if (data && (data.state === 'operational' || data.state === 'fallback' || data.state === 'unavailable')) {
        latestServerStatus = data;
        // Clear stale client failure signal if manual refresh confirms server is operational
        if (options?.force && data.state === 'operational' && latestClientSignal?.state !== 'operational') {
          latestClientSignal = null;
        }
        return data;
      }
      return latestServerStatus;
    } catch {
      const offlineLikePayload: AiServerStatusPayload = {
        ok: false,
        state: 'unavailable',
        geminiConfigured: Boolean(latestServerStatus?.geminiConfigured),
        cloudAiConfigured: Boolean(latestServerStatus?.cloudAiConfigured),
        activeProvider: latestServerStatus?.activeProvider || 'local_rules',
        primaryModel: latestServerStatus?.primaryModel || 'gemini-4-hydrogen',
        fallbackModel: latestServerStatus?.fallbackModel || 'gemini-3.1-flash-lite',
        activeEngine: 'Conexão indisponível',
        inCooldown: false,
        cooldownRemainingSec: 0,
        lastCheckedAt: new Date().toISOString(),
        reasonCode: 'status_endpoint_unreachable',
        messagePt: 'Não foi possível verificar a conexão com o serviço de IA no servidor. Tente reconectar em instantes.',
        messageEs: 'No fue posible verificar la conexión con el servicio de IA en el servidor. Intenta reconectar en unos instantes.',
      };
      latestServerStatus = offlineLikePayload;
      return offlineLikePayload;
    } finally {
      if (timer !== null && typeof window !== 'undefined') {
        window.clearTimeout(timer);
      }
      checkingStatus = false;
      inflightFetch = null;
      notifyAll();
    }
  })();

  inflightFetch = run;
  return run;
}

function handleOnline() {
  notifyAll();
  void fetchAiServiceStatus({ force: true });
}

function handleOffline() {
  notifyAll();
}

function handleVisibilityChange() {
  if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
    void fetchAiServiceStatus();
  }
}

function ensurePollingStarted() {
  if (typeof window === 'undefined') return;
  if (!browserListenersAttached) {
    browserListenersAttached = true;
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }
  if (pollTimer === null) {
    pollTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible' && isBrowserOnline()) {
        void fetchAiServiceStatus();
      }
    }, POLL_INTERVAL_MS);
  }
}

function stopPollingIfUnused() {
  if (typeof window === 'undefined') return;
  if (activeSubscribers > 0) return;
  if (pollTimer !== null) {
    window.clearInterval(pollTimer);
    pollTimer = null;
  }
  if (browserListenersAttached) {
    browserListenersAttached = false;
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('offline', handleOffline);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
  }
}

export function useAiServiceHealth() {
  const [snapshot, setSnapshot] = useState<EffectiveAiHealthSnapshot>(() => getCurrentAiHealthSnapshot());
  const [checking, setChecking] = useState<boolean>(() => checkingStatus);
  const [dismissedStateKey, setDismissedStateKey] = useState<string | null>(null);

  useEffect(() => {
    const onUpdate = () => {
      setSnapshot(getCurrentAiHealthSnapshot());
      setChecking(checkingStatus);
    };
    listeners.add(onUpdate);
    activeSubscribers += 1;
    ensurePollingStarted();

    if (!latestServerStatus) {
      void fetchAiServiceStatus();
    } else {
      onUpdate();
    }

    return () => {
      listeners.delete(onUpdate);
      activeSubscribers = Math.max(0, activeSubscribers - 1);
      stopPollingIfUnused();
    };
  }, []);

  const currentDegradedKey =
    snapshot.state === 'operational' ? null : `${snapshot.state}:${snapshot.reasonCode}`;
  const dismissed = Boolean(currentDegradedKey && dismissedStateKey === currentDegradedKey);

  const dismiss = useCallback(() => {
    if (currentDegradedKey) {
      setDismissedStateKey(currentDegradedKey);
    }
  }, [currentDegradedKey]);

  const refresh = useCallback(async () => {
    setDismissedStateKey(null);
    await fetchAiServiceStatus({ force: true });
  }, []);

  return {
    health: snapshot,
    checking,
    dismissed,
    refresh,
    dismiss,
  };
}
