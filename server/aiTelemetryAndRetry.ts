import crypto from 'node:crypto';

export type AiRuntimeHealthState = 'operational' | 'fallback' | 'unavailable';

export type AiLifecycleEventPhase =
  | 'request_start'
  | 'attempt_start'
  | 'attempt_success'
  | 'attempt_error'
  | 'retry_backoff'
  | 'malformed_json_retry'
  | 'thinking_config_retry'
  | 'model_failover'
  | 'fallback_rules'
  | 'request_failed'
  | 'late_promise_rejection';

export interface AiLifecycleLogEntry {
  timestamp: string;
  traceId: string;
  route: string;
  phase: AiLifecycleEventPhase;
  level: 'info' | 'warn' | 'error';
  model?: string;
  tier?: 'principal' | 'reserva' | 'regras';
  attempt?: number;
  maxAttempts?: number;
  latencyMs?: number;
  delayMs?: number;
  statusCode?: number;
  reason?: string;
  detail?: string;
}

export interface AiOutcomeRecord {
  route: string;
  traceId: string;
  outcome: 'primary_success' | 'backup_success' | 'alt_provider_success' | 'fallback_rules' | 'error';
  model: string;
  latencyMs: number;
  attempts: number;
  statusCode?: number;
  reason?: string;
  timestampMs?: number;
}

export interface AiPublicRuntimeStatus {
  ok: true;
  state: AiRuntimeHealthState;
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
    outcome: AiOutcomeRecord['outcome'];
    model: string;
    latencyMs: number;
    attempts: number;
    reason?: string;
    at: string;
  };
  stats: {
    windowMinutes: number;
    totalCalls: number;
    primarySuccesses: number;
    fallbackActivations: number;
    failures: number;
    consecutiveFailures: number;
    avgLatencyMs: number | null;
  };
}

const MAX_RECENT_LOGS = 60;
const MAX_RECENT_OUTCOMES = 50;
const HEALTH_WINDOW_MS = 10 * 60 * 1000; // 10-minute sliding health window

const recentLogs: AiLifecycleLogEntry[] = [];
const recentOutcomes: Array<AiOutcomeRecord & { timestampMs: number }> = [];
let consecutiveFailureCount = 0;

export function createAiTraceId(): string {
  const ts = Date.now().toString(36);
  const rand = crypto.randomBytes(3).toString('hex');
  return `ai_${ts}_${rand}`;
}

export function redactSensitiveAiText(raw: unknown, maxLen = 220): string {
  const str = raw instanceof Error ? raw.message : typeof raw === 'string' ? raw : String(raw ?? '');
  return str
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, '[REDACTED_KEY]')
    .replace(/gsk_[0-9A-Za-z_-]{10,}/g, '[REDACTED_KEY]')
    .replace(/sk-or-[0-9A-Za-z_-]{10,}/g, '[REDACTED_KEY]')
    .replace(/Bearer\s+[A-Za-z0-9._-]{12,}/gi, 'Bearer [REDACTED]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function logAiLifecycleEvent(
  entry: Omit<AiLifecycleLogEntry, 'timestamp' | 'detail'> & { detail?: unknown; silentConsole?: boolean },
): AiLifecycleLogEntry {
  const record: AiLifecycleLogEntry = {
    timestamp: new Date().toISOString(),
    traceId: entry.traceId,
    route: entry.route,
    phase: entry.phase,
    level: entry.level,
    ...(entry.model ? { model: entry.model } : {}),
    ...(entry.tier ? { tier: entry.tier } : {}),
    ...(typeof entry.attempt === 'number' ? { attempt: entry.attempt } : {}),
    ...(typeof entry.maxAttempts === 'number' ? { maxAttempts: entry.maxAttempts } : {}),
    ...(typeof entry.latencyMs === 'number' ? { latencyMs: Math.max(0, Math.round(entry.latencyMs)) } : {}),
    ...(typeof entry.delayMs === 'number' ? { delayMs: Math.max(0, Math.round(entry.delayMs)) } : {}),
    ...(typeof entry.statusCode === 'number' ? { statusCode: entry.statusCode } : {}),
    ...(entry.reason ? { reason: entry.reason } : {}),
    ...(entry.detail !== undefined && entry.detail !== ''
      ? { detail: redactSensitiveAiText(entry.detail, 220) }
      : {}),
  };

  recentLogs.push(record);
  if (recentLogs.length > MAX_RECENT_LOGS) {
    recentLogs.splice(0, recentLogs.length - MAX_RECENT_LOGS);
  }

  if (!entry.silentConsole) {
    const kv = [
      `trace=${record.traceId}`,
      `phase=${record.phase}`,
      record.model ? `model=${record.model}` : null,
      record.tier ? `tier=${record.tier}` : null,
      record.attempt !== undefined
        ? `attempt=${record.attempt}${record.maxAttempts !== undefined ? `/${record.maxAttempts}` : ''}`
        : null,
      record.latencyMs !== undefined ? `latencyMs=${record.latencyMs}` : null,
      record.delayMs !== undefined ? `backoffMs=${record.delayMs}` : null,
      record.statusCode !== undefined ? `http=${record.statusCode}` : null,
      record.reason ? `reason=${record.reason}` : null,
      record.detail ? `detail="${record.detail}"` : null,
    ]
      .filter(Boolean)
      .join(' ');
    const line = `[Gemini][${record.route}] ${kv}`;
    if (record.level === 'error') {
      console.error(line);
    } else if (record.level === 'warn') {
      console.warn(line);
    } else {
      console.info(line);
    }
  }

  return record;
}

export function recordAiCallOutcome(record: AiOutcomeRecord): void {
  const ts = record.timestampMs ?? Date.now();
  recentOutcomes.push({ ...record, timestampMs: ts });
  if (recentOutcomes.length > MAX_RECENT_OUTCOMES) {
    recentOutcomes.splice(0, recentOutcomes.length - MAX_RECENT_OUTCOMES);
  }

  if (record.outcome === 'primary_success') {
    consecutiveFailureCount = 0;
  } else if (record.outcome === 'error') {
    consecutiveFailureCount += 1;
  } else {
    // Backup or rule fallback means service responded, not a hard outage, so cap consecutive hard errors
    consecutiveFailureCount = 0;
  }
}

export function getRecentAiLifecycleLogs(limit = 25): AiLifecycleLogEntry[] {
  const safeLimit = Math.max(1, Math.min(MAX_RECENT_LOGS, limit));
  return recentLogs.slice(-safeLimit).reverse();
}

export function resetAiTelemetryForTests(): void {
  recentLogs.length = 0;
  recentOutcomes.length = 0;
  consecutiveFailureCount = 0;
}

/**
 * Exponential Backoff with bounded jitter and Retry-After support.
 * Formula: min(maxDelayMs, baseDelayMs * 2^(attempt - 1) + uniform(0, jitterCap))
 */
export function computeExponentialBackoffMs(params: {
  attempt: number;
  baseDelayMs: number;
  maxDelayMs?: number;
  retryAfterMs?: number;
  rng?: () => number;
}): number {
  const { attempt, baseDelayMs, maxDelayMs = 30000, retryAfterMs, rng = Math.random } = params;
  const safeAttempt = Math.max(1, Math.floor(attempt));
  const safeBase = Math.max(0, baseDelayMs);
  const exponential = safeBase * Math.pow(2, safeAttempt - 1);
  const jitterMax = Math.min(400, Math.round(exponential * 0.25));
  const jitter = Math.round(Math.max(0, Math.min(1, rng())) * jitterMax);
  const computed = exponential + jitter;
  if (retryAfterMs && Number.isFinite(retryAfterMs) && retryAfterMs > 0) {
    return Math.min(maxDelayMs, Math.max(computed, Math.round(retryAfterMs)));
  }
  return Math.min(maxDelayMs, computed);
}

export function buildAiPublicRuntimeStatus(params: {
  geminiConfigured: boolean;
  cloudAiConfigured: boolean;
  activeProvider: 'gemini' | 'groq' | 'openrouter' | 'local_rules';
  primaryModel: string;
  fallbackModel: string;
  activeEngine: string;
  primaryCooldownUntilMs?: number;
  nowMs?: number;
}): AiPublicRuntimeStatus {
  const now = params.nowMs ?? Date.now();
  const cutoff = now - HEALTH_WINDOW_MS;
  const windowed = recentOutcomes.filter((o) => o.timestampMs >= cutoff);

  let primarySuccesses = 0;
  let fallbackActivations = 0;
  let failures = 0;
  let latencySum = 0;
  let latencyCount = 0;

  for (const item of windowed) {
    if (item.outcome === 'primary_success') {
      primarySuccesses += 1;
    } else if (
      item.outcome === 'backup_success' ||
      item.outcome === 'alt_provider_success' ||
      item.outcome === 'fallback_rules'
    ) {
      fallbackActivations += 1;
    } else if (item.outcome === 'error') {
      failures += 1;
    }
    if (Number.isFinite(item.latencyMs) && item.latencyMs > 0) {
      latencySum += item.latencyMs;
      latencyCount += 1;
    }
  }

  const last = windowed.length > 0 ? windowed[windowed.length - 1] : undefined;
  const cooldownUntil = params.primaryCooldownUntilMs ?? 0;
  const inCooldown = cooldownUntil > now;
  const cooldownRemainingSec = inCooldown ? Math.max(1, Math.ceil((cooldownUntil - now) / 1000)) : 0;

  let state: AiRuntimeHealthState = 'operational';
  let reasonCode = 'healthy';
  let messagePt = `Serviço de IA operacional (${params.primaryModel}).`;
  let messageEs = `Servicio de IA operativo (${params.primaryModel}).`;

  const lastWasAuthFailure = Boolean(
    last &&
      last.outcome === 'error' &&
      (last.statusCode === 401 || last.statusCode === 403 || last.reason === 'auth_api_error'),
  );

  if (!params.cloudAiConfigured) {
    state = 'fallback';
    reasonCode = 'missing_api_key_local_rules';
    messagePt =
      'IA em nuvem não configurada no servidor. O sistema está operando em modo de fallback pelas regras SERMIG/BCN.';
    messageEs =
      'IA en la nube no configurada en el servidor. El sistema opera en modo de respaldo mediante reglas SERMIG/BCN.';
  } else if (lastWasAuthFailure || consecutiveFailureCount >= 2) {
    state = 'unavailable';
    reasonCode = last?.reason || 'upstream_unavailable';
    messagePt = lastWasAuthFailure
      ? 'Serviço de IA temporariamente indisponível por falha de autenticação no servidor.'
      : 'Serviço de IA temporariamente indisponível após múltiplas tentativas automáticas. Tente novamente em instantes.';
    messageEs = lastWasAuthFailure
      ? 'Servicio de IA temporalmente no disponible por error de autenticación en el servidor.'
      : 'Servicio de IA temporalmente no disponible tras múltiples intentos automáticos. Intenta nuevamente en unos instantes.';
  } else if (
    inCooldown ||
    (last &&
      (last.outcome === 'fallback_rules' ||
        last.outcome === 'backup_success' ||
        last.outcome === 'alt_provider_success'))
  ) {
    state = 'fallback';
    if (last?.outcome === 'fallback_rules') {
      reasonCode = last.reason || 'fallback_rules_active';
      messagePt =
        'IA em modo de fallback: utilizando o motor de regras migratórias SERMIG/BCN enquanto a conexão principal se estabiliza.';
      messageEs =
        'IA en modo de respaldo: utilizando el motor de reglas migratorias SERMIG/BCN mientras la conexión principal se estabiliza.';
    } else if (inCooldown) {
      reasonCode = 'primary_cooldown_backup_active';
      messagePt = `IA em modo de fallback: alta demanda no modelo principal; respostas sendo atendidas pelo modelo reserva (${params.fallbackModel}).`;
      messageEs = `IA en modo de respaldo: alta demanda en el modelo principal; respuestas atendidas por el modelo de respaldo (${params.fallbackModel}).`;
    } else {
      reasonCode = last?.reason || 'backup_model_active';
      messagePt = `IA operando em modo de fallback pelo modelo reserva (${last?.model || params.fallbackModel}) para manter a disponibilidade.`;
      messageEs = `IA operando en modo de respaldo mediante el modelo alternativo (${last?.model || params.fallbackModel}) para mantener la disponibilidad.`;
    }
  } else if (last && last.outcome === 'error') {
    state = 'unavailable';
    reasonCode = last.reason || 'last_call_failed';
    messagePt =
      'A última comunicação com a IA apresentou instabilidade. Novas tentativas com reconexão automática estão ativas.';
    messageEs =
      'La última comunicación con la IA presentó inestabilidad. Los reintentos automáticos siguen activos.';
  }

  return {
    ok: true,
    state,
    geminiConfigured: params.geminiConfigured,
    cloudAiConfigured: params.cloudAiConfigured,
    activeProvider: params.activeProvider,
    primaryModel: params.primaryModel,
    fallbackModel: params.fallbackModel,
    activeEngine: params.activeEngine,
    inCooldown,
    cooldownRemainingSec,
    lastCheckedAt: new Date(now).toISOString(),
    reasonCode,
    messagePt,
    messageEs,
    ...(last
      ? {
          lastOutcome: {
            route: last.route,
            outcome: last.outcome,
            model: last.model,
            latencyMs: last.latencyMs,
            attempts: last.attempts,
            ...(last.reason ? { reason: last.reason } : {}),
            at: new Date(last.timestampMs).toISOString(),
          },
        }
      : {}),
    stats: {
      windowMinutes: Math.round(HEALTH_WINDOW_MS / 60000),
      totalCalls: windowed.length,
      primarySuccesses,
      fallbackActivations,
      failures,
      consecutiveFailures: consecutiveFailureCount,
      avgLatencyMs: latencyCount > 0 ? Math.round(latencySum / latencyCount) : null,
    },
  };
}
