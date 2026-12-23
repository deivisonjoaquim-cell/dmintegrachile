import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  FileCheck2,
  FileSignature,
  Handshake,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import type {
  ClientActionCenterResult,
  ClientNextAction,
  PortalActionTab,
} from '../../utils/clientPortalIntelligence';
import { computeClientSmartForecast } from '../../utils/platformIntelligenceEngine';

interface ClientActionCenterCardProps {
  center: ClientActionCenterResult;
  clientName?: string;
  visaLabel?: string;
  onSelectTab: (tab: PortalActionTab) => void;
  onOpenSignDoc?: (genDocId: string) => void;
  onOpenLgpd?: () => void;
  onNavigateToPartners?: (macroGroup: string) => void;
}

export const ClientActionCenterCard: React.FC<ClientActionCenterCardProps> = ({
  center,
  clientName,
  visaLabel,
  onSelectTab,
  onOpenSignDoc,
  onOpenLgpd,
  onNavigateToPartners,
}) => {
  const { kpis, actions, allClearMessage } = center;
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const forecast = useMemo(
    () =>
      computeClientSmartForecast({
        clientName: clientName || 'Cliente D&M',
        visaLabel: visaLabel || 'Residência no Chile',
        pipelineStage: kpis.pipelineStage,
        pipelineTotal: kpis.pipelineTotal,
        statusSermig: kpis.statusSermig,
        approvedDocsCount: kpis.approvedDocsCount,
        mandatoryDocsCount: kpis.mandatoryDocsCount,
        reprovedDocsCount: kpis.reprovedDocsCount,
        unsignedDocsCount: kpis.unsignedDocsCount,
        nextMilestoneLabel: kpis.nextMilestoneLabel,
      }),
    [clientName, visaLabel, kpis],
  );

  const handleCopyFamilySummary = async () => {
    try {
      await navigator.clipboard.writeText(forecast.shareableFamilySummary);
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2400);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleActionClick = (action: ClientNextAction) => {
    if (action.category === 'lgpd' && onOpenLgpd) {
      onOpenLgpd();
      return;
    }
    if (action.targetGenDocId && onOpenSignDoc) {
      onOpenSignDoc(action.targetGenDocId);
      return;
    }
    onSelectTab(action.targetTab);
  };

  return (
    <section
      data-testid="client-action-center"
      aria-label="O que fazer agora no seu processo"
      className="space-y-3"
    >
      {/* Foco Principal: O que fazer agora (superfície limpa sem card aninhado) */}
      <div className="space-y-1">
        <div className="pb-2.5 border-b border-[#E5E7EB] dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-[#0B1628] dark:text-white">
              O que fazer agora
            </h2>
            {actions.length > 0 && (
              <span className="font-mono text-xs font-semibold tabular-nums text-[#8C6D14] dark:text-[#C9A86A]">
                ({actions.length})
              </span>
            )}
          </div>
          <span
            className="inline-flex items-center gap-1.5 text-xs text-[#475569] dark:text-slate-300"
            title={kpis.nextMilestoneSub}
          >
            <Calendar className="w-3.5 h-3.5 text-[#C9A86A] shrink-0" />
            <span className="truncate max-w-[240px] sm:max-w-none">
              Próximo marco: <strong className="font-semibold text-[#0B1628] dark:text-white">{kpis.nextMilestoneLabel}</strong>
            </span>
          </span>
        </div>

        {actions.length === 0 ? (
          <div className="p-4 sm:px-5 flex items-center gap-3 text-sm text-emerald-800 dark:text-emerald-200 bg-emerald-50/40 dark:bg-emerald-950/15">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <p className="text-xs sm:text-sm leading-relaxed">{allClearMessage}</p>
          </div>
        ) : (
          (() => {
            const primaryAction = actions[0];
            const secondaryActions = actions.slice(1);
            const resolveIcon = (action: ClientNextAction) =>
              action.priority === 'critica'
                ? ShieldAlert
                : action.category === 'cadastro'
                  ? UserCheck
                  : action.category === 'assinatura'
                    ? FileSignature
                    : action.category === 'simulador'
                      ? Compass
                      : action.category === 'documento'
                        ? FileCheck2
                        : AlertTriangle;
            const resolveBadgeStyle = (action: ClientNextAction) =>
              action.priority === 'critica'
                ? 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800/60'
                : action.priority === 'alta'
                  ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800/60'
                  : 'bg-slate-100 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700';

            const PrimaryIcon = resolveIcon(primaryAction);

            return (
              <div className="space-y-2.5 pt-1">
                {/* Dominant single next action */}
                <div
                  data-testid="client-primary-next-action"
                  className="rounded-xl border border-[#CBD5E1] dark:border-[#2B3E5E] bg-white dark:bg-[#0D1422] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${resolveBadgeStyle(primaryAction)}`}
                    >
                      <PrimaryIcon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0F3D91] dark:text-[#E5C77B]">
                        {primaryAction.priority === 'critica'
                          ? 'Prioridade imediata'
                          : 'Sua próxima ação'}
                      </p>
                      <p className="text-sm sm:text-base font-bold text-[#0B1628] dark:text-white leading-snug">
                        {primaryAction.title}
                      </p>
                      <p className="text-xs sm:text-sm text-[#475569] dark:text-slate-300 leading-relaxed">
                        {primaryAction.detail}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    data-testid="client-primary-next-action-btn"
                    onClick={() => handleActionClick(primaryAction)}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors bg-[#0B1628] hover:bg-[#152847] dark:bg-[#E5C77B] dark:hover:bg-[#F0D692] text-white dark:text-[#070E1C]"
                  >
                    {primaryAction.ctaLabel}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Secondary queue in calm list form */}
                {secondaryActions.length > 0 && (
                  <div className="pt-1">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-slate-400 pb-1">
                      Depois desta ({secondaryActions.length})
                    </p>
                    <div className="divide-y divide-[#E5E7EB] dark:divide-[#1E293B]">
                      {secondaryActions.map((action) => {
                        const Icon = resolveIcon(action);
                        return (
                          <div
                            key={action.id}
                            className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                          >
                            <div className="flex items-start gap-2.5 min-w-0">
                              <Icon className="w-4 h-4 text-[#64748B] dark:text-slate-400 shrink-0 mt-0.5" />
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-[#0B1628] dark:text-slate-100 leading-snug">
                                  {action.title}
                                </p>
                                <p className="text-[11px] text-[#475569] dark:text-slate-400 leading-relaxed">
                                  {action.detail}
                                </p>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleActionClick(action)}
                              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-[#0B1628] dark:text-slate-100 hover:bg-[#F7F8FA] dark:hover:bg-[#192842]"
                            >
                              {action.ctaLabel}
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })()
        )}
      </div>

      {/* Detalhes opcionais recolhíveis: Previsão, Resumo p/ Família e Apoio Recomendado */}
      <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-[#F8FAFC] dark:bg-[#0B1324] overflow-hidden no-print">
        <button
          type="button"
          data-testid="client-forecast-toggle"
          aria-expanded={detailsOpen}
          onClick={() => setDetailsOpen((prev) => !prev)}
          className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-100/70 dark:hover:bg-[#111C30] transition-colors cursor-pointer"
        >
          <span className="text-xs font-semibold text-[#334155] dark:text-slate-200 truncate">
            Previsão do processo, resumo para família e apoio recomendado
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F3D91] dark:text-[#60A5FA] shrink-0">
            <span>{detailsOpen ? 'Ocultar' : 'Ver detalhes'}</span>
            {detailsOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </span>
        </button>

        {detailsOpen && (
          <div className="p-4 pt-3 border-t border-[#E5E7EB] dark:border-[#1E2E47] grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-7 rounded-xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0F3D91] dark:text-[#60A5FA]">
                  Previsão de Prontidão
                </p>
                <p className="text-sm font-semibold text-[#0B1628] dark:text-white">
                  {forecast.readinessLabel}
                </p>
                <p className="text-xs text-[#475569] dark:text-slate-300 leading-relaxed">
                  {forecast.stageAdvice}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyFamilySummary}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] hover:bg-slate-50 dark:hover:bg-[#192842] text-xs font-semibold text-[#0B1628] dark:text-slate-100 whitespace-nowrap shrink-0 self-start sm:self-center transition-colors cursor-pointer"
              >
                {copiedSummary ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    Resumo copiado
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
                    Copiar resumo p/ família
                  </>
                )}
              </button>
            </div>

            <div className="lg:col-span-5 rounded-xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-4 flex flex-col justify-between gap-2.5">
              <div className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C6D14] dark:text-[#E5C77B] inline-flex items-center gap-1">
                  <Handshake className="w-3.5 h-3.5" />
                  Apoio recomendado para esta etapa
                </p>
                <p className="text-sm font-semibold text-[#0B1628] dark:text-white">
                  {forecast.recommendedPartnerTitle}
                </p>
                <p className="text-xs text-[#475569] dark:text-slate-300 leading-relaxed">
                  {forecast.recommendedPartnerReason}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (onNavigateToPartners) {
                    onNavigateToPartners(forecast.recommendedPartnerMacro);
                  } else {
                    window.location.hash = `#/parceiros?area=${forecast.recommendedPartnerMacro}`;
                  }
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F3D91] dark:text-[#E5C77B] hover:underline underline-offset-4 self-start cursor-pointer"
              >
                Ver parceiros credenciados desta área
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

