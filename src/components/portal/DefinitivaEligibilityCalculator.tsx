import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import { formatDateBR } from '../../utils/formatters';
import {
  evaluateDefinitivaEligibility,
  type DefinitivaVisaCategory,
} from '../../utils/nextLevelUpgradesEngine';

interface DefinitivaEligibilityCalculatorProps {
  defaultEstampadoDate?: string;
  compact?: boolean;
}

const CATEGORY_OPTIONS: Array<{ id: DefinitivaVisaCategory; label: string; monthsHint: string }> = [
  { id: 'mercosul', label: 'Acordo Mercosul', monthsHint: '24 meses' },
  { id: 'trabalho_contrato', label: 'Trabalho / Contrato', monthsHint: '24 meses' },
  { id: 'rentista_aposentado', label: 'Rentista / Aposentado', monthsHint: '24 meses' },
  { id: 'vinculo_chileno', label: 'Vínculo Familiar (Chileno / Definitivo)', monthsHint: '12 meses' },
  { id: 'estudante', label: 'Residência para Estudantes', monthsHint: 'Requer troca de categoria' },
];

export const DefinitivaEligibilityCalculator: React.FC<DefinitivaEligibilityCalculatorProps> = ({
  defaultEstampadoDate,
  compact = false,
}) => {
  const fallbackDate = useMemo(() => {
    if (defaultEstampadoDate && /^\d{4}-\d{2}-\d{2}/.test(defaultEstampadoDate)) {
      return defaultEstampadoDate.slice(0, 10);
    }
    const d = new Date();
    d.setUTCMonth(d.getUTCMonth() - 8);
    return d.toISOString().slice(0, 10);
  }, [defaultEstampadoDate]);

  const [category, setCategory] = useState<DefinitivaVisaCategory>('mercosul');
  const [estampadoDateIso, setEstampadoDateIso] = useState(fallbackDate);
  const [daysOutsideChile, setDaysOutsideChile] = useState(25);
  const [hasContinuousIncomeProof, setHasContinuousIncomeProof] = useState(true);

  const evaluation = useMemo(
    () =>
      evaluateDefinitivaEligibility({
        category,
        estampadoDateIso,
        daysOutsideChile,
        hasContinuousIncomeProof,
      }),
    [category, estampadoDateIso, daysOutsideChile, hasContinuousIncomeProof],
  );

  const statusToneClass =
    evaluation.status === 'elegivel_agora'
      ? 'text-emerald-700 dark:text-emerald-400'
      : evaluation.status === 'atencao_ausencias' || evaluation.status === 'trocar_subcategoria'
        ? 'text-amber-700 dark:text-amber-300'
        : 'text-[#0F3D91] dark:text-[#60A5FA]';

  return (
    <section
      aria-label="Calculadora de Elegibilidade à Residência Definitiva"
      className={`bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E2E47] rounded-xl ${
        compact ? 'p-5' : 'p-5 sm:p-6'
      } space-y-5`}
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
            Ley 21.325 · Decreto Supremo 296 · Janela Oficial de 90 a 10 Dias
          </p>
          <h3 className="text-base sm:text-lg font-bold text-[#0B1628] dark:text-slate-100">
            Calculadora da Residência Definitiva &amp; Permanência Física
          </h3>
          <p className="text-xs text-[#475569] dark:text-slate-300 leading-relaxed max-w-2xl">
            Simule a data exata de abertura da sua janela de solicitação no SERMIG e verifique se os dias viajados fora do Chile estão dentro do limite seguro.
          </p>
        </div>

        <div className="text-left sm:text-right shrink-0">
          <p className="text-[11px] text-[#64748B] dark:text-slate-400">Evolução do prazo</p>
          <p className="font-mono text-2xl font-bold text-[#0B1628] dark:text-white tabular-nums">
            {evaluation.progressPct}%
          </p>
          <p className="text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums">
            Meta: {evaluation.requiredMonths} meses
          </p>
        </div>
      </div>

      {/* Inputs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <label
            htmlFor="def-category-select"
            className="block text-xs font-semibold text-[#0B1628] dark:text-slate-200"
          >
            Subcategoria da Residência Atual
          </label>
          <select
            id="def-category-select"
            value={category}
            onChange={(e) => setCategory(e.target.value as DefinitivaVisaCategory)}
            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24344D] bg-[#FAFBFD] dark:bg-[#101A2B] text-xs font-medium text-[#0B1628] dark:text-slate-100"
          >
            {CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label} ({opt.monthsHint})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="def-estampado-date"
            className="block text-xs font-semibold text-[#0B1628] dark:text-slate-200"
          >
            Data do Estampado / Ingresso com Visto
          </label>
          <input
            id="def-estampado-date"
            type="date"
            value={estampadoDateIso}
            onChange={(e) => setEstampadoDateIso(e.target.value)}
            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24344D] bg-[#FAFBFD] dark:bg-[#101A2B] text-xs font-mono text-[#0B1628] dark:text-slate-100 tabular-nums"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="def-absence-days" className="font-semibold text-[#0B1628] dark:text-slate-200">
              Dias fora do Chile (viagens)
            </label>
            <span className="font-mono font-bold text-[#0F3D91] dark:text-[#60A5FA] tabular-nums">
              {daysOutsideChile}d / máx. {evaluation.maxRecommendedAbsenceDays}d
            </span>
          </div>
          <input
            id="def-absence-days"
            type="number"
            min={0}
            max={400}
            value={daysOutsideChile}
            onChange={(e) => setDaysOutsideChile(Math.max(0, Number(e.target.value) || 0))}
            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24344D] bg-[#FAFBFD] dark:bg-[#101A2B] text-xs font-mono font-bold text-[#0B1628] dark:text-slate-100 tabular-nums"
          />
        </div>
      </div>

      <label className="inline-flex items-center gap-2 cursor-pointer text-xs text-[#334155] dark:text-slate-300">
        <input
          type="checkbox"
          checked={hasContinuousIncomeProof}
          onChange={(e) => setHasContinuousIncomeProof(e.target.checked)}
          className="rounded border-slate-300 accent-[#0F3D91]"
        />
        <span>Possuo comprovantes contínuos de renda/sustento (AFP, SII, contrato ou extratos)</span>
      </label>

      {/* Progress Bar */}
      <div className="space-y-1.5">
        <div
          className="h-2 rounded-full bg-slate-100 dark:bg-[#162238] overflow-hidden"
          role="progressbar"
          aria-valuenow={evaluation.progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              evaluation.status === 'elegivel_agora'
                ? 'bg-emerald-600 dark:bg-emerald-400'
                : evaluation.status === 'atencao_ausencias'
                  ? 'bg-amber-500'
                  : 'bg-[#0F3D91] dark:bg-[#3B82F6]'
            }`}
            style={{ width: `${Math.max(4, evaluation.progressPct)}%` }}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className={`font-bold ${statusToneClass}`}>{evaluation.statusLabel}</span>
          <span className="font-mono text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums">
            {evaluation.daysUntilWindowOpens > 0
              ? `Faltam ${evaluation.daysUntilWindowOpens} dia(s) para abrir a janela`
              : 'Janela de solicitação já atingida'}
          </span>
        </div>
      </div>

      {/* Key Dates Grid (clean hairline separators, zero static pills) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
        <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-[#FAFBFD] dark:bg-[#101A2B] p-3.5 space-y-0.5">
          <p className="text-[11px] text-[#64748B] dark:text-slate-400 flex items-center gap-1">
            <CalendarClock className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" aria-hidden="true" />
            Abertura da Janela (90d antes)
          </p>
          <p className="font-mono text-base font-bold text-[#0B1628] dark:text-white tabular-nums">
            {formatDateBR(evaluation.windowOpensIso)}
          </p>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-[#FAFBFD] dark:bg-[#101A2B] p-3.5 space-y-0.5">
          <p className="text-[11px] text-[#64748B] dark:text-slate-400">
            Prazo Limite Seguro (10d antes)
          </p>
          <p className="font-mono text-base font-bold text-[#8C6D14] dark:text-[#E5C76B] tabular-nums">
            {formatDateBR(evaluation.windowClosesIso)}
          </p>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-[#FAFBFD] dark:bg-[#101A2B] p-3.5 space-y-0.5">
          <p className="text-[11px] text-[#64748B] dark:text-slate-400">
            Marco de {evaluation.requiredMonths} Meses
          </p>
          <p className="font-mono text-base font-bold text-[#0B1628] dark:text-white tabular-nums">
            {formatDateBR(evaluation.targetCompletionIso)}
          </p>
        </div>
      </div>

      {/* Absence Warning if exceeded */}
      {evaluation.absenceWarning && (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 dark:border-amber-800/60 bg-amber-50/75 dark:bg-amber-950/30 p-3.5 flex items-start gap-2.5 text-xs text-amber-950 dark:text-amber-200"
        >
          <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{evaluation.absenceWarning}</span>
        </div>
      )}

      {/* Guidance notes */}
      <div className="pt-3 border-t border-[#E5E7EB] dark:border-[#1E2E47] space-y-2">
        <p className="text-xs font-semibold text-[#0B1628] dark:text-slate-200 flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          Orientações jurídicas aplicadas
        </p>
        <ul className="space-y-1.5">
          {evaluation.guidanceNotes.map((note, idx) => (
            <li key={idx} className="flex items-start gap-2 text-xs text-[#475569] dark:text-slate-300 leading-relaxed">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA] shrink-0 mt-0.5" aria-hidden="true" />
              <span>{note}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};
