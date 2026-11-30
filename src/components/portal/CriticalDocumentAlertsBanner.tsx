import React, { useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Clock,
  FileWarning,
  MessageCircle,
  Radio,
  Upload,
} from 'lucide-react';
import type {
  CriticalAlertSeverity,
  CriticalDocumentAlertItem,
  CriticalDocumentAlertsSnapshot,
} from '../../utils/criticalDocumentAlerts';

export interface CriticalDocumentAlertsBannerProps {
  snapshot: CriticalDocumentAlertsSnapshot;
  isLiveSynced?: boolean;
  onUpdateDocument: (item: CriticalDocumentAlertItem) => void;
  onOpenAlertCenter?: () => void;
  onAskConsultant?: (item: CriticalDocumentAlertItem) => void;
}

function getSeverityStyles(severity: CriticalAlertSeverity) {
  if (severity === 'expired') {
    return {
      container:
        'border-red-300/90 dark:border-red-800/80 bg-red-50/90 dark:bg-[#1E0F14]',
      rail: 'bg-[#A61C2B] dark:bg-red-500',
      iconWrap: 'bg-[#A61C2B] text-white',
      heading: 'text-[#7F1D1D] dark:text-red-200',
      badge:
        'bg-red-100 dark:bg-red-950/70 text-[#991B1B] dark:text-red-300 border-red-200 dark:border-red-800/70',
      rowBorder: 'border-red-200/80 dark:border-red-900/60 bg-white/90 dark:bg-[#140B10]',
    };
  }
  if (severity === 'critical') {
    return {
      container:
        'border-red-200 dark:border-red-900/70 bg-red-50/70 dark:bg-[#1A1014]',
      rail: 'bg-red-600 dark:bg-red-500',
      iconWrap: 'bg-red-600 text-white',
      heading: 'text-[#991B1B] dark:text-red-200',
      badge:
        'bg-red-100/90 dark:bg-red-950/60 text-red-800 dark:text-red-300 border-red-200 dark:border-red-800/60',
      rowBorder: 'border-red-200/70 dark:border-red-900/50 bg-white/95 dark:bg-[#130D11]',
    };
  }
  return {
    container:
      'border-amber-300/90 dark:border-amber-800/70 bg-amber-50/85 dark:bg-[#1B160C]',
    rail: 'bg-amber-600 dark:bg-amber-500',
    iconWrap: 'bg-amber-600 text-white',
    heading: 'text-amber-950 dark:text-amber-200',
    badge:
      'bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-300 border-amber-200 dark:border-amber-800/70',
    rowBorder: 'border-amber-200/80 dark:border-amber-900/55 bg-white/95 dark:bg-[#141009]',
  };
}

export const CriticalDocumentAlertsBanner: React.FC<CriticalDocumentAlertsBannerProps> = ({
  snapshot,
  isLiveSynced = false,
  onUpdateDocument,
  onOpenAlertCenter,
  onAskConsultant,
}) => {
  const [expanded, setExpanded] = useState(false);

  if (!snapshot.hasAlerts || !snapshot.highestSeverity || snapshot.items.length === 0) {
    return null;
  }

  const topTone = getSeverityStyles(snapshot.highestSeverity);
  const visibleItems = expanded ? snapshot.items : snapshot.items.slice(0, 2);
  const hiddenCount = Math.max(0, snapshot.items.length - visibleItems.length);

  const summaryParts: string[] = [];
  if (snapshot.counts.expired > 0) {
    summaryParts.push(
      snapshot.counts.expired === 1
        ? '1 vencido'
        : `${snapshot.counts.expired} vencidos`,
    );
  }
  if (snapshot.counts.critical > 0) {
    summaryParts.push(
      snapshot.counts.critical === 1
        ? `1 crítico (≤ ${snapshot.criticalThresholdDays}d)`
        : `${snapshot.counts.critical} críticos (≤ ${snapshot.criticalThresholdDays}d)`,
    );
  }
  if (snapshot.counts.warning > 0) {
    summaryParts.push(
      snapshot.counts.warning === 1
        ? `1 em atenção (≤ ${snapshot.warningThresholdDays}d)`
        : `${snapshot.counts.warning} em atenção (≤ ${snapshot.warningThresholdDays}d)`,
    );
  }

  return (
    <section
      role="region"
      aria-label="Alertas críticos de validade de documentos"
      data-testid="portal-critical-alerts-banner"
      className={`relative rounded-xl border overflow-hidden shadow-[0_6px_22px_rgba(7,14,28,0.06)] no-print ${topTone.container}`}
    >
      <div className={`absolute inset-y-0 left-0 w-1.5 ${topTone.rail}`} aria-hidden="true" />

      <div className="pl-5 pr-4 sm:pl-6 sm:pr-5 py-4 space-y-3.5">
        {/* Cabeçalho do Alerta Crítico */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${topTone.iconWrap}`}
              aria-hidden="true"
            >
              {snapshot.highestSeverity === 'expired' ? (
                <AlertOctagon className="w-5 h-5" />
              ) : (
                <AlertTriangle className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <h2 className={`text-sm sm:text-base font-bold leading-snug ${topTone.heading}`}>
                  Alertas Críticos de Validade
                </h2>
                <span
                  aria-live="polite"
                  className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-bold font-mono tabular-nums ${topTone.badge}`}
                >
                  {summaryParts.join(' · ')}
                </span>
                {isLiveSynced && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#475569] dark:text-slate-400">
                    <Radio className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                    Monitoramento automático ativo
                  </span>
                )}
              </div>
              <p className="text-xs text-[#334155] dark:text-slate-300 leading-relaxed">
                Detectamos documento(s) vencido(s) ou prestes a expirar na sua pasta oficial. Atualize antes do protocolo no SERMIG para evitar exigências ou indeferimento.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onOpenAlertCenter && (
              <button
                type="button"
                onClick={onOpenAlertCenter}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-white dark:bg-[#0D1422] text-xs font-semibold text-[#0B1628] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#152036] transition-colors whitespace-nowrap"
              >
                Ver Central de Prazos
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
            {snapshot.items.length > 2 && (
              <button
                type="button"
                data-testid="critical-alerts-expand-btn"
                aria-expanded={expanded}
                onClick={() => setExpanded((prev) => !prev)}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-white dark:bg-[#0D1422] text-xs font-semibold text-[#0B1628] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#152036] transition-colors whitespace-nowrap"
              >
                {expanded ? 'Recolher lista' : `Ver todos (${snapshot.items.length})`}
                {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>
        </div>

        {/* Lista dos documentos em alerta */}
        <ul className="space-y-2" aria-label="Documentos com validade crítica ou expirando">
          {visibleItems.map((item) => {
            const itemStyles = getSeverityStyles(item.severity);
            return (
              <li
                key={item.id}
                data-testid="critical-alert-item"
                className={`rounded-lg border px-3.5 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 ${itemStyles.rowBorder}`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <FileWarning
                      className={`w-4 h-4 shrink-0 ${
                        item.severity === 'warning'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-[#A61C2B] dark:text-red-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="text-xs sm:text-sm font-bold text-[#0B1628] dark:text-white break-words">
                      {item.titulo}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-bold font-mono tabular-nums ${itemStyles.badge}`}
                    >
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      {item.countdownLabel}
                    </span>
                    <span className="text-[11px] text-[#64748B] dark:text-slate-400">
                      {item.sourceLabel} · {item.titular}
                    </span>
                  </div>
                  <p className="text-xs text-[#475569] dark:text-slate-300 leading-relaxed">
                    <span className="font-mono font-semibold text-[#0B1628] dark:text-slate-100 tabular-nums">
                      Validade: {item.dataValidadeBR}
                    </span>
                    {' · '}
                    {item.guidance}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onUpdateDocument(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B1628] hover:bg-[#152847] dark:bg-[#0F3D91] dark:hover:bg-[#1D4ED8] text-xs font-semibold text-white transition-colors whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    Atualizar documento
                  </button>
                  {onAskConsultant && (
                    <button
                      type="button"
                      onClick={() => onAskConsultant(item)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-white dark:bg-[#111C30] text-xs font-semibold text-[#0B1628] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#192842] transition-colors whitespace-nowrap"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" aria-hidden="true" />
                      Falar com consultor
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>

        {!expanded && hiddenCount > 0 && (
          <div className="pt-0.5 flex items-center justify-between gap-2 text-xs text-[#475569] dark:text-slate-400">
            <span>
              + {hiddenCount} outro(s) documento(s) com vencimento próximo no seu checklist.
            </span>
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline whitespace-nowrap"
            >
              Exibir lista completa
            </button>
          </div>
        )}
      </div>
    </section>
  );
};
