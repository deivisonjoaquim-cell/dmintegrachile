import React, { useEffect, useRef } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Compass,
} from 'lucide-react';
import type { OperationalWorkflowStage } from '../../utils/panelNavigation';
import {
  getAdjacentWorkflowStages,
  type PanelStageCadenceSnapshot,
  type StageCadenceItem,
  type StageHealthTone,
} from '../../utils/panelWorkflowCadence';

function toneTextClass(tone: StageHealthTone, isActive: boolean): string {
  if (isActive) {
    return 'text-[#E5C76B] dark:text-[#0B1523]';
  }
  switch (tone) {
    case 'critical':
      return 'text-[#C82333] dark:text-red-400';
    case 'warning':
      return 'text-amber-700 dark:text-amber-400';
    case 'ok':
      return 'text-[#1E7E34] dark:text-emerald-400';
    default:
      return 'text-[#4A5A6D] dark:text-slate-400';
  }
}

export interface PanelStageCadenceBarProps {
  cadence: PanelStageCadenceSnapshot;
  activeStageId: OperationalWorkflowStage['id'];
  onSelectStage: (stage: OperationalWorkflowStage) => void;
  onOpenSimulator?: () => void;
}

/**
 * Barra de Cadência Operacional exibida no topo das Etapas 1 → 6:
 * - Linha 1: Régua horizontal conectada com as etapas em ordem cronológica real e pulso numérico.
 * - Linha 2: Contexto da etapa ativa (objetivo + métrica) e controles de transição Anterior / Próxima etapa.
 */
export const PanelStageCadenceBar: React.FC<PanelStageCadenceBarProps> = ({
  cadence,
  activeStageId,
  onSelectStage,
  onOpenSimulator,
}) => {
  const { prevStage, currentStage, nextStage, totalStages } = getAdjacentWorkflowStages(
    cadence.stages,
    activeStageId,
  );

  const activeStepRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    activeStepRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
      inline: 'center',
    });
  }, [activeStageId]);

  if (!currentStage) return null;

  return (
    <section
      aria-label="Cadência operacional por etapas"
      className="bg-white dark:bg-[#0D1E31] border border-[#E5DFD2] dark:border-[#1C324B] rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(11,31,51,0.03)] no-print"
    >
      {/* Linha 1: Régua sequencial 1 → N */}
      <nav
        aria-label="Etapas do fluxo operacional"
        className="flex items-stretch overflow-x-auto scroll-smooth divide-x divide-[#EFECE4] dark:divide-[#1C324B]"
      >
        {cadence.stages.map((item) => {
          const isActive = item.stage.id === activeStageId;
          const isCompletedStep = item.displayStep < currentStage.displayStep;

          return (
            <button
              key={item.stage.id}
              ref={isActive ? activeStepRef : undefined}
              type="button"
              aria-current={isActive ? 'step' : undefined}
              onClick={() => onSelectStage(item.stage)}
              title={`Etapa ${item.displayStep}: ${item.stage.label} — ${item.statusSummary}`}
              className={`flex-1 min-w-[138px] px-3 py-2.5 text-left transition-colors flex flex-col justify-between gap-1 ${
                isActive
                  ? 'bg-[#0B1F33] dark:bg-[#E5C76B] text-white dark:text-[#0B1523]'
                  : 'bg-transparent hover:bg-[#FAF9F6] dark:hover:bg-[#11263D] text-[#0B1F33] dark:text-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5 min-w-0">
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <span
                    className={`font-mono text-[11px] font-bold tabular-nums shrink-0 ${
                      isActive
                        ? 'text-[#E5C76B] dark:text-[#0B1523]'
                        : isCompletedStep
                          ? 'text-[#1E7E34] dark:text-emerald-400'
                          : 'text-[#8C6D14] dark:text-[#E5C76B]'
                    }`}
                  >
                    0{item.displayStep}
                  </span>
                  <span className="text-xs font-semibold truncate whitespace-nowrap">
                    {item.stage.shortLabel}
                  </span>
                </span>
                <span
                  className={`font-mono text-xs font-bold tabular-nums shrink-0 ${toneTextClass(
                    item.tone,
                    isActive,
                  )}`}
                >
                  {item.volumeCount}
                </span>
              </div>
              <p
                className={`text-[11px] truncate leading-tight tabular-nums ${
                  isActive
                    ? 'text-slate-200 dark:text-[#0B1523]/80'
                    : item.tone === 'critical'
                      ? 'text-[#C82333] dark:text-red-400 font-medium'
                      : item.tone === 'warning'
                        ? 'text-amber-800 dark:text-amber-300'
                        : 'text-[#4A5A6D] dark:text-slate-400'
                }`}
              >
                {item.statusSummary}
              </p>
            </button>
          );
        })}
      </nav>

      {/* Linha 2: Contexto da Etapa Atual & Controles de Transição */}
      <div className="px-4 py-2.5 bg-[#FAF9F6]/70 dark:bg-[#0B1929]/70 border-t border-[#EFECE4] dark:border-[#1C324B] flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] tabular-nums">
            <span className="font-mono font-bold text-[#8C6D14] dark:text-[#E5C76B]">
              Etapa 0{currentStage.displayStep} de 0{totalStages}
            </span>
            <span aria-hidden="true" className="text-[#C5BCB0] dark:text-[#2A4666]">·</span>
            <span className="font-semibold text-[#0B1F33] dark:text-slate-100">
              {currentStage.stage.phaseLabel}
            </span>
            <span aria-hidden="true" className="text-[#C5BCB0] dark:text-[#2A4666] hidden sm:inline">·</span>
            <span className="text-[#4A5A6D] dark:text-slate-400 hidden sm:inline">
              {currentStage.detailMetric}
            </span>
          </div>
          <p className="text-xs text-[#4A5A6D] dark:text-slate-300 leading-snug">
            {currentStage.stage.objective}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {currentStage.stage.id === 'etapa_5_processos' && onOpenSimulator && (
            <button
              type="button"
              onClick={onOpenSimulator}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] bg-white dark:bg-[#0D1E31] text-xs font-semibold text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#142942] whitespace-nowrap transition-colors"
            >
              <Compass className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C76B] shrink-0" />
              Simulador SERMIG
            </button>
          )}

          {prevStage && (
            <button
              type="button"
              onClick={() => onSelectStage(prevStage.stage)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] bg-white dark:bg-[#0D1E31] text-xs font-semibold text-[#4A5A6D] dark:text-slate-300 hover:text-[#0B1F33] dark:hover:text-white hover:bg-[#FAF9F6] dark:hover:bg-[#142942] whitespace-nowrap transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span>0{prevStage.displayStep}. {prevStage.stage.shortLabel}</span>
            </button>
          )}

          {nextStage && (
            <button
              type="button"
              onClick={() => onSelectStage(nextStage.stage)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white whitespace-nowrap transition-opacity hover:opacity-95"
              style={{ backgroundColor: 'var(--color-primary)' }}
            >
              <span>Próxima: 0{nextStage.displayStep}. {nextStage.stage.shortLabel}</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#E5C76B] shrink-0" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
};

export interface PanelWorkflowCadenceOverviewProps {
  cadence: PanelStageCadenceSnapshot;
  onSelectStage: (stage: OperationalWorkflowStage) => void;
  onOpenFunnelKanban?: () => void;
}

/**
 * Painel de Cadência das 6 Etapas exibido na Central Diária (Hoje):
 * Oferece visão panorâmica de ponta a ponta da operação com clique direto em cada etapa.
 */
export const PanelWorkflowCadenceOverview: React.FC<PanelWorkflowCadenceOverviewProps> = ({
  cadence,
  onSelectStage,
  onOpenFunnelKanban,
}) => {
  const priority = cadence.priorityStage;

  return (
    <section
      aria-label="Cadência operacional em etapas"
      className="bg-white dark:bg-[#0D1E31] border border-[#E5DFD2] dark:border-[#1C324B] rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(11,31,51,0.04)]"
    >
      <div className="px-5 py-3.5 border-b border-[#EFECE4] dark:border-[#1C324B] flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-[#0B1F33] dark:text-slate-100">
            Fluxo da Consultoria por Etapas (1 → {cadence.stages.length})
          </h2>
          <p className="text-xs text-[#4A5A6D] dark:text-slate-400">
            Cadência completa do atendimento — clique em qualquer etapa para atuar diretamente na fila
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          {priority ? (
            <button
              type="button"
              onClick={() => onSelectStage(priority.stage)}
              className={`inline-flex items-center gap-1.5 font-semibold hover:underline whitespace-nowrap tabular-nums ${
                priority.tone === 'critical'
                  ? 'text-[#C82333] dark:text-red-400'
                  : 'text-amber-700 dark:text-amber-400'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>
                Foco: Etapa 0{priority.displayStep} ({priority.statusSummary})
              </span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#1E7E34] dark:text-emerald-400 whitespace-nowrap">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>Todas as etapas em dia</span>
            </span>
          )}

          {onOpenFunnelKanban && (
            <>
              <span aria-hidden="true" className="text-[#C5BCB0] dark:text-[#2A4666]">·</span>
              <button
                type="button"
                onClick={onOpenFunnelKanban}
                className="font-semibold text-[var(--color-primary)] dark:text-[#E5C76B] hover:underline whitespace-nowrap"
              >
                Ver Funil Kanban →
              </button>
            </>
          )}
        </div>
      </div>

      <div
        className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 ${
          cadence.stages.length === 6 ? 'xl:grid-cols-6' : 'xl:grid-cols-5'
        } divide-y sm:divide-y-0 sm:divide-x divide-[#EFECE4] dark:divide-[#1C324B]`}
      >
        {cadence.stages.map((item: StageCadenceItem, idx: number) => {
          const isPriority = priority?.stage.id === item.stage.id;

          return (
            <button
              key={item.stage.id}
              type="button"
              onClick={() => onSelectStage(item.stage)}
              className={`group relative p-4 text-left transition-colors flex flex-col justify-between gap-2.5 min-w-0 ${
                isPriority
                  ? 'bg-amber-50/40 dark:bg-amber-950/15 hover:bg-amber-50/80 dark:hover:bg-amber-950/25'
                  : 'hover:bg-[#FAF9F6] dark:hover:bg-[#11263D]'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold text-[#8C6D14] dark:text-[#E5C76B] tabular-nums">
                    ETAPA 0{item.displayStep}
                  </span>
                  <span className="text-xl font-bold font-mono tabular-nums text-[#0B1F33] dark:text-slate-100 leading-none">
                    {item.volumeCount}
                  </span>
                </div>
                <p className="text-xs font-bold text-[#0B1F33] dark:text-slate-100 group-hover:text-[var(--color-primary)] dark:group-hover:text-[#E5C76B] transition-colors truncate">
                  {item.stage.label}
                </p>
                <p className="text-[11px] text-[#4A5A6D] dark:text-slate-400 truncate">
                  {item.stage.phaseLabel}
                </p>
              </div>

              <div className="pt-2 border-t border-[#F1EDE4] dark:border-[#1C324B] flex items-center justify-between gap-1.5">
                <span
                  className={`text-[11px] font-semibold truncate tabular-nums ${toneTextClass(
                    item.tone,
                    false,
                  )}`}
                >
                  {item.statusSummary}
                </span>
                {idx < cadence.stages.length - 1 ? (
                  <ChevronRight
                    className="w-3.5 h-3.5 text-[#C5BCB0] dark:text-[#2A4666] group-hover:text-[#8C6D14] dark:group-hover:text-[#E5C76B] shrink-0 transition-colors"
                    aria-hidden="true"
                  />
                ) : (
                  <ArrowRight
                    className="w-3.5 h-3.5 text-[#C5BCB0] dark:text-[#2A4666] group-hover:text-[#8C6D14] dark:group-hover:text-[#E5C76B] shrink-0 transition-colors"
                    aria-hidden="true"
                  />
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
