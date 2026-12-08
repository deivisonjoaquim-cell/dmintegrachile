import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  FileCheck2,
  FileSignature,
  Handshake,
  ShieldAlert,
  Sparkles,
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
  onNavigateToPartners?: (macroGroup: string) => void;
}

export const ClientActionCenterCard: React.FC<ClientActionCenterCardProps> = ({
  center,
  clientName,
  visaLabel,
  onSelectTab,
  onOpenSignDoc,
  onNavigateToPartners,
}) => {
  const { kpis, actions, allClearMessage } = center;
  const [copiedSummary, setCopiedSummary] = useState(false);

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
    if (action.targetGenDocId && onOpenSignDoc) {
      onOpenSignDoc(action.targetGenDocId);
      return;
    }
    onSelectTab(action.targetTab);
  };

  return (
    <section
      data-testid="client-action-center"
      aria-label="Resumo executivo e próximas ações do cliente"
      className="space-y-4"
    >
      {/* 4 Indicadores Executivos Interativos (KPI Strip) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => onSelectTab('processo')}
          className="text-left rounded-xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] hover:border-[#0F3D91]/50 dark:hover:border-[#3B82F6]/60 p-4 space-y-1.5 transition-colors"
        >
          <p className="text-[11px] font-medium text-[#64748B] dark:text-slate-400">
            Etapa do Processo
          </p>
          <p className="font-mono text-2xl font-bold tabular-nums text-[#0B1628] dark:text-white">
            {kpis.pipelineStage}
            <span className="text-sm font-normal text-slate-400">/{kpis.pipelineTotal}</span>
          </p>
          <div className="h-1.5 rounded-full bg-[#E5E7EB] dark:bg-[#1E2E47] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#0F3D91] dark:bg-[#3B82F6] transition-all duration-300"
              style={{
                width: `${Math.min(100, Math.max(6, Math.round((kpis.pipelineStage / Math.max(1, kpis.pipelineTotal)) * 100)))}%`,
              }}
            />
          </div>
          <p className="text-xs text-[#475569] dark:text-slate-300 truncate">{kpis.statusSermig}</p>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('documentos')}
          className="text-left rounded-xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] hover:border-[#0F3D91]/50 dark:hover:border-[#3B82F6]/60 p-4 space-y-1.5 transition-colors"
        >
          <p className="text-[11px] font-medium text-[#64748B] dark:text-slate-400">
            Prontidão Documental
          </p>
          <p className="font-mono text-2xl font-bold tabular-nums text-[#0F3D91] dark:text-[#60A5FA]">
            {kpis.readinessPct}%
          </p>
          <div className="h-1.5 rounded-full bg-[#E5E7EB] dark:bg-[#1E2E47] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#C9A86A] transition-all duration-300"
              style={{ width: `${Math.min(100, Math.max(4, kpis.readinessPct))}%` }}
            />
          </div>
          <p className="text-xs text-[#475569] dark:text-slate-300 tabular-nums">
            {kpis.mandatoryDocsCount > 0
              ? `${kpis.approvedDocsCount} de ${kpis.mandatoryDocsCount} obrigatórios`
              : 'Checklist em preparação'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            if (actions[0]) {
              handleActionClick(actions[0]);
            } else {
              onSelectTab('documentos');
            }
          }}
          className="text-left rounded-xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] hover:border-amber-500/60 dark:hover:border-amber-400/60 p-4 space-y-1.5 transition-colors"
        >
          <p className="text-[11px] font-medium text-[#64748B] dark:text-slate-400">
            Pendências Prioritárias
          </p>
          <p
            className={`font-mono text-2xl font-bold tabular-nums ${
              kpis.pendingActionsCount > 0
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {kpis.pendingActionsCount}
          </p>
          <p className="text-xs text-[#475569] dark:text-slate-300 truncate pt-1">
            {kpis.reprovedDocsCount > 0
              ? `${kpis.reprovedDocsCount} doc(s) para reenvio`
              : kpis.unsignedDocsCount > 0
                ? `${kpis.unsignedDocsCount} assinatura(s) pendente(s)`
                : 'Nenhuma trava crítica'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('processo')}
          className="text-left rounded-xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] hover:border-[#C9A86A]/70 p-4 space-y-1.5 transition-colors"
        >
          <p className="text-[11px] font-medium text-[#64748B] dark:text-slate-400 flex items-center gap-1">
            <Calendar className="w-3 h-3 text-[#C9A86A]" />
            Próximo Marco
          </p>
          <p className="font-mono text-lg sm:text-xl font-bold tabular-nums text-[#0B1628] dark:text-white leading-tight pt-0.5">
            {kpis.nextMilestoneLabel}
          </p>
          <p className="text-xs text-[#475569] dark:text-slate-300 truncate pt-0.5" title={kpis.nextMilestoneSub}>
            {kpis.nextMilestoneSub}
          </p>
        </button>
      </div>

      {/* Central de Próximas Ações Recomendadas */}
      <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0D1422] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E5E7EB] dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-2 bg-[#F7F8FA] dark:bg-[#111A2C]">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#C9A86A] shrink-0" />
            <h2 className="text-sm font-semibold text-[#0B1628] dark:text-white">
              Central de Próximas Ações
            </h2>
          </div>
          <span className="text-[11px] font-medium text-[#64748B] dark:text-slate-400">
            Ordenado automaticamente por prioridade
          </span>
        </div>

        {actions.length === 0 ? (
          <div className="p-5 flex items-center gap-3 text-sm text-emerald-800 dark:text-emerald-200 bg-emerald-50/40 dark:bg-emerald-950/15">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <p className="text-xs sm:text-sm leading-relaxed">{allClearMessage}</p>
          </div>
        ) : (
          <div className="divide-y divide-[#E5E7EB] dark:divide-[#1E293B]">
            {actions.map((action) => {
              const Icon =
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

              const badgeStyle =
                action.priority === 'critica'
                  ? 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800/60'
                  : action.priority === 'alta'
                    ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800/60'
                    : 'bg-slate-100 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700';

              return (
                <div
                  key={action.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F7F8FA]/60 dark:hover:bg-[#111A2C]/50 transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${badgeStyle}`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-semibold text-[#0B1628] dark:text-white leading-snug">
                        {action.title}
                      </p>
                      <p className="text-xs text-[#475569] dark:text-slate-300 leading-relaxed">
                        {action.detail}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleActionClick(action)}
                    className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      action.priority === 'critica'
                        ? 'bg-[#0B1628] hover:bg-[#152847] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white'
                        : 'border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-[#0B1628] dark:text-slate-100 hover:bg-[#F7F8FA] dark:hover:bg-[#192842]'
                    }`}
                  >
                    {action.ctaLabel}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Previsão Inteligente + Resumo para Família + Parceiro Ideal para esta Etapa */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 no-print">
        <div className="lg:col-span-7 rounded-xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-[#F8FAFC] dark:bg-[#0B1324] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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

        <div className="lg:col-span-5 rounded-xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-[#F8FAFC] dark:bg-[#0B1324] p-4 flex flex-col justify-between gap-2.5">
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
    </section>
  );
};

