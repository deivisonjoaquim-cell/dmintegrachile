import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Circle,
  Compass,
  RotateCcw,
} from 'lucide-react';
import { CHILE_FIRST_90_DAYS_STEPS } from '../../utils/strategicUpgradesEngine';
import { DefinitivaEligibilityCalculator } from './DefinitivaEligibilityCalculator';

interface ChileFirst90DaysGuideProps {
  clientId?: string;
  clientName?: string;
}

export const ChileFirst90DaysGuide: React.FC<ChileFirst90DaysGuideProps> = ({
  clientId,
  clientName,
}) => {
  const storageKey = `dm_portal_90d_${clientId || 'guest'}`;

  const [completedIds, setCompletedIds] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setCompletedIds(parsed.filter((v): v is string => typeof v === 'string'));
          return;
        }
      }
      setCompletedIds([]);
    } catch {
      setCompletedIds([]);
    }
  }, [storageKey]);

  const toggleStep = (id: string) => {
    setCompletedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // Ignora erro de quota
      }
      return next;
    });
  };

  const resetChecklist = () => {
    setCompletedIds([]);
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      // noop
    }
  };

  const progress = useMemo(() => {
    const total = CHILE_FIRST_90_DAYS_STEPS.length;
    const done = CHILE_FIRST_90_DAYS_STEPS.filter((s) => completedIds.includes(s.id)).length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { total, done, pct };
  }, [completedIds]);

  return (
    <div className="space-y-5">
    <section
      aria-label="Linha do Tempo da Chegada — Primeiros 90 Dias no Chile"
      className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E2E47] rounded-xl p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
            <Compass className="w-3.5 h-3.5" aria-hidden="true" />
            Guia Pós-Estampado · Primeiros 90 Dias no Chile
          </div>
          <h3 className="text-base sm:text-lg font-bold text-[#0B1628] dark:text-slate-100">
            Linha do Tempo da Chegada{clientName ? ` · ${clientName.split(' ')[0]}` : ''}
          </h3>
          <p className="text-xs text-[#475569] dark:text-slate-300 max-w-2xl leading-relaxed">
            Acompanhe passo a passo as obrigações legais e práticas após a aprovação e o Estampado Eletrônico — com destaque para a janela legal de 30 dias da PDI e do Registro Civil (RUT).
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="text-right">
            <p className="text-[11px] font-medium text-[#64748B] dark:text-slate-400">Conclusão</p>
            <p className="font-mono text-xl font-bold text-[#0B1628] dark:text-white tabular-nums">
              {progress.done}/{progress.total}{' '}
              <span className="text-xs font-semibold text-[#146B43] dark:text-emerald-400">
                ({progress.pct}%)
              </span>
            </p>
          </div>
          {progress.done > 0 && (
            <button
              type="button"
              onClick={resetChecklist}
              title="Reiniciar checklist dos 90 dias"
              className="p-2 rounded-lg border border-[#E5E7EB] dark:border-[#24344D] text-[#64748B] dark:text-slate-300 hover:bg-[#F7F8FA] dark:hover:bg-[#132038] transition-colors no-print"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Barra de progresso */}
      <div className="space-y-1.5">
        <div
          className="h-2 rounded-full bg-slate-100 dark:bg-[#162238] overflow-hidden"
          role="progressbar"
          aria-valuenow={progress.pct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full bg-[#0F3D91] dark:bg-[#3B82F6] transition-all duration-300"
            style={{ width: `${Math.max(4, progress.pct)}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[11px] text-[#64748B] dark:text-slate-400">
          <span>Dia 1 (Estampado & Ingresso)</span>
          <span className="font-semibold text-amber-700 dark:text-amber-300">
            Prazo legal crítico: 30 dias (PDI + RUT)
          </span>
          <span>Dia 90+ (Rotina & Definitiva)</span>
        </div>
      </div>

      {/* Lista de marcos */}
      <ol className="space-y-3">
        {CHILE_FIRST_90_DAYS_STEPS.map((step, idx) => {
          const isDone = completedIds.includes(step.id);
          const isCritical = Boolean(step.criticalDeadlineDays);
          return (
            <li
              key={step.id}
              className={`rounded-xl border p-4 transition-colors ${
                isDone
                  ? 'border-emerald-200 dark:border-emerald-800/50 bg-emerald-50/40 dark:bg-emerald-950/20'
                  : isCritical
                    ? 'border-amber-200 dark:border-amber-800/50 bg-amber-50/35 dark:bg-amber-950/15'
                    : 'border-[#E5E7EB] dark:border-[#1E2E47] bg-[#FAFBFD] dark:bg-[#101A2B]'
              }`}
            >
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => toggleStep(step.id)}
                  aria-pressed={isDone}
                  aria-label={`${isDone ? 'Desmarcar' : 'Marcar'} etapa ${step.title}`}
                  className="mt-0.5 shrink-0 text-[#0F3D91] dark:text-[#60A5FA] hover:opacity-80 transition-opacity"
                >
                  {isDone ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Circle className="w-5 h-5 text-slate-400 dark:text-slate-500" />
                  )}
                </button>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-[#182742] text-slate-700 dark:text-slate-200 tabular-nums">
                      0{idx + 1} · {step.windowLabel}
                    </span>
                    <span className="text-[11px] font-semibold text-[#0F3D91] dark:text-[#93C5FD]">
                      {step.agency}
                    </span>
                    {isCritical && !isDone && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                        <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                        Prazo legal obrigatório ({step.criticalDeadlineDays}d)
                      </span>
                    )}
                  </div>

                  <p
                    className={`text-sm font-bold ${
                      isDone
                        ? 'text-emerald-900 dark:text-emerald-200 line-through decoration-emerald-500/60'
                        : 'text-[#0B1628] dark:text-slate-100'
                    }`}
                  >
                    {step.title}
                  </p>
                  <p className="text-xs text-[#475569] dark:text-slate-300 leading-relaxed">
                    {step.summary}
                  </p>
                  <p className="text-[11px] text-[#64748B] dark:text-slate-400 flex items-center gap-1.5 pt-0.5">
                    <CalendarClock className="w-3.5 h-3.5 shrink-0 text-[#8C6D14] dark:text-[#E5C76B]" aria-hidden="true" />
                    <span>
                      <strong className="text-slate-700 dark:text-slate-200">Dica prática:</strong>{' '}
                      {step.actionTip}
                    </span>
                  </p>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </section>

    <DefinitivaEligibilityCalculator compact />
    </div>
  );
};
