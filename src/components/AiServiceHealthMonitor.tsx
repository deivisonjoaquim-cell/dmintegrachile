import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CloudOff,
  RefreshCw,
  X,
} from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useAiServiceHealth } from '../utils/aiHealthMonitor';

interface AiServiceHealthMonitorProps {
  /**
   * "banner": Global floating alert — completely hidden when operational,
   * visibly informs the user whenever AI enters fallback or unavailable state.
   * "inline": Compact contextual status bar embedded directly inside AI widgets.
   */
  variant?: 'banner' | 'inline';
  /**
   * "public": Client and partner-facing screens — hides internal keyless free-mode notices.
   * "staff": Internal admin/consultant panel — displays full engine diagnostics.
   */
  audience?: 'public' | 'staff';
  className?: string;
}

function formatCheckTime(iso: string | null, isEs: boolean): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleTimeString(isEs ? 'es-CL' : 'pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const AiServiceHealthMonitor: React.FC<AiServiceHealthMonitorProps> = ({
  variant = 'banner',
  audience = 'public',
  className = '',
}) => {
  const { locale } = useLanguage();
  const isEs = locale === 'es-CL';
  const { health, checking, dismissed, refresh, dismiss } = useAiServiceHealth();

  const message = isEs ? health.messageEs : health.messagePt;
  const checkedTime = formatCheckTime(health.lastCheckedAt, isEs);

  const isFreeLocalMode =
    health.state === 'fallback' && health.reasonCode === 'missing_api_key_local_rules';

  if (variant === 'banner') {
    if (!health.initialized || health.state === 'operational' || isFreeLocalMode || dismissed) {
      return null;
    }

    const isUnavailable = health.state === 'unavailable';
    const title = isUnavailable
      ? isEs
        ? 'Servicio de IA no disponible'
        : 'Serviço de IA indisponível'
      : isEs
        ? 'IA operando en modo de respaldo (fallback)'
        : 'IA operando em modo de fallback';

    const actionLabel = checking
      ? isEs
        ? 'Verificando…'
        : 'Verificando…'
      : isUnavailable
        ? isEs
          ? 'Intentar reconectar'
          : 'Tentar reconectar'
        : isEs
          ? 'Verificar conexión'
          : 'Verificar conexão';

    return (
      <aside
        role="status"
        aria-live="polite"
        data-ai-health-state={health.state}
        data-testid="ai-health-banner"
        className={`fixed bottom-4 left-4 right-4 sm:right-auto sm:max-w-md z-50 rounded-xl border shadow-[0_14px_38px_rgba(11,22,40,0.18)] backdrop-blur-md transition-all ${
          isUnavailable
            ? 'bg-white/95 dark:bg-[#1B1014]/95 border-red-300 dark:border-red-800/70 border-l-4 border-l-[#C82333] dark:border-l-red-500'
            : 'bg-white/95 dark:bg-[#1A160B]/95 border-amber-300 dark:border-amber-700/70 border-l-4 border-l-amber-600 dark:border-l-amber-400'
        } ${className}`}
      >
        <div className="px-4 py-3 flex items-start gap-3">
          <div className="pt-0.5 shrink-0">
            {isUnavailable ? (
              <CloudOff className="w-4 h-4 text-[#C82333] dark:text-red-400" aria-hidden="true" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400" aria-hidden="true" />
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              <p
                className={`text-xs font-bold leading-snug ${
                  isUnavailable
                    ? 'text-[#991B1B] dark:text-red-300'
                    : 'text-amber-950 dark:text-amber-200'
                }`}
              >
                {title}
              </p>
              <button
                type="button"
                onClick={dismiss}
                aria-label={isEs ? 'Ocultar aviso de estado de IA' : 'Ocultar aviso de status da IA'}
                className="p-0.5 -mr-1 rounded text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 transition-colors"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">
              {message}
            </p>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                {[
                  health.activeEngine,
                  checkedTime,
                  health.inCooldown && health.cooldownRemainingSec > 0
                    ? `${health.cooldownRemainingSec}s`
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>

              <button
                type="button"
                disabled={checking}
                onClick={() => void refresh()}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors disabled:opacity-60 ${
                  isUnavailable
                    ? 'bg-[#C82333] hover:bg-[#A71D2A] text-white'
                    : 'bg-amber-900 hover:bg-amber-950 dark:bg-amber-500 dark:hover:bg-amber-400 text-white dark:text-slate-950'
                }`}
              >
                <RefreshCw className={`w-3 h-3 ${checking ? 'animate-spin' : ''}`} aria-hidden="true" />
                {actionLabel}
              </button>
            </div>
          </div>
        </div>
      </aside>
    );
  }

  // Hide internal keyless local-engine status message (and avoid initial flash) on public client & partner views
  if (audience === 'public' && (!health.initialized || isFreeLocalMode)) {
    return null;
  }

  // Inline contextual variant — always clean, scannable, zero static pills
  const isOperational = health.state === 'operational';
  const isFallback = health.state === 'fallback' && !isFreeLocalMode;
  const isUnavailable = health.state === 'unavailable';

  const statusLabel = isUnavailable
    ? isEs
      ? 'IA temporalmente no disponible'
      : 'IA temporariamente indisponível'
    : isFreeLocalMode
      ? isEs
        ? 'Modo gratuito local activo'
        : 'Modo gratuito local ativo'
      : isFallback
        ? isEs
          ? 'IA en modo de respaldo'
          : 'IA em modo de fallback'
        : isEs
          ? 'Conexión de IA activa'
          : 'Conexão de IA ativa';

  const inlineDetail = (isOperational ? health.activeEngine : message)?.trim() || '';

  return (
    <div
      role="status"
      aria-live="polite"
      data-ai-health-state={health.state}
      data-ai-free-mode={isFreeLocalMode ? 'true' : 'false'}
      data-testid="ai-health-inline"
      className={`rounded-lg border px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs transition-colors ${
        isUnavailable
          ? 'bg-red-50/90 dark:bg-red-950/35 border-red-200 dark:border-red-800/60 text-[#991B1B] dark:text-red-300'
          : isFallback
            ? 'bg-amber-50/90 dark:bg-amber-950/35 border-amber-200 dark:border-amber-800/60 text-amber-950 dark:text-amber-200'
            : isFreeLocalMode
              ? 'bg-slate-50/90 dark:bg-[#0D1A2D]/85 border-slate-200/90 dark:border-[#1E3554] text-slate-700 dark:text-slate-200'
              : 'bg-white/80 dark:bg-[#0D1628]/80 border-slate-200/80 dark:border-[#1E2E47] text-slate-600 dark:text-slate-300'
      } ${className}`}
    >
      <div className="flex items-start sm:items-center gap-2 min-w-0 flex-1">
        {isUnavailable ? (
          <CloudOff className="w-3.5 h-3.5 shrink-0 mt-0.5 sm:mt-0 text-[#C82333] dark:text-red-400" aria-hidden="true" />
        ) : isFallback ? (
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 sm:mt-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
        ) : (
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 sm:mt-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
        )}

        <div className="min-w-0 flex-1">
          <span className="font-semibold">{statusLabel}</span>
          {inlineDetail && (
            <>
              <span className="mx-1.5 opacity-50" aria-hidden="true">·</span>
              <span className={isOperational || isFreeLocalMode ? 'text-slate-500 dark:text-slate-400' : ''}>
                {inlineDetail}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {checkedTime && (
          <span className="text-[11px] opacity-75 tabular-nums hidden sm:inline">
            {checkedTime}
          </span>
        )}
        <button
          type="button"
          disabled={checking}
          onClick={() => void refresh()}
          className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-semibold transition-colors disabled:opacity-50 ${
            isUnavailable
              ? 'border-red-300 dark:border-red-700 bg-white dark:bg-[#1B1014] text-[#991B1B] dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/60'
              : isFallback
                ? 'border-amber-300 dark:border-amber-700 bg-white dark:bg-[#1A160B] text-amber-950 dark:text-amber-200 hover:bg-amber-50 dark:hover:bg-amber-950/60'
                : 'border-slate-200 dark:border-[#243652] bg-white dark:bg-[#0D1422] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <RefreshCw className={`w-3 h-3 ${checking ? 'animate-spin' : ''}`} aria-hidden="true" />
          {checking
            ? isEs
              ? 'Verificando'
              : 'Verificando'
            : isUnavailable
              ? isEs
                ? 'Reconectar'
                : 'Reconectar'
              : isEs
                ? 'Verificar'
                : 'Verificar'}
        </button>
      </div>
    </div>
  );
};
