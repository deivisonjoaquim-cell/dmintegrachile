import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  Check,
  Coins,
  Scale,
  Search,
  X,
} from 'lucide-react';
import type { EmpresaConfig, VisaCategory } from '../../types/domain';
import { formatCurrency, formatDateBR } from '../../utils/formatters';
import {
  buildSermigFeeBreakdown,
  buildSermigTimelineProjection,
  resolveSimulatedVisa,
  SERMIG_GLOSSARY_TERMS,
  SERMIG_TRAMITE_OPTIONS,
  type SermigGlossaryTerm,
  type SermigTramiteType,
} from '../../utils/sermigSimulator';

interface SermigTimelineFeesPlannerProps {
  visaCategories: VisaCategory[];
  selectedVisaId: string;
  tramiteType: SermigTramiteType;
  dependentsCount: number;
  empresa?: Partial<EmpresaConfig>;
  onSelectVisaForPortal?: (visaId: string) => void;
}

export const SermigTimelineFeesPlanner: React.FC<SermigTimelineFeesPlannerProps> = ({
  visaCategories,
  selectedVisaId,
  tramiteType,
  dependentsCount,
  empresa,
  onSelectVisaForPortal,
}) => {
  const activeVisas = useMemo(
    () => visaCategories.filter((v) => v.ativo !== false),
    [visaCategories],
  );

  const [plannerVisaId, setPlannerVisaId] = useState<string>(selectedVisaId);
  const [plannerTramite, setPlannerTramite] = useState<SermigTramiteType>(tramiteType);
  const [filingDateIso, setFilingDateIso] = useState<string>(() =>
    new Date(Date.now() + 20 * 86_400_000).toISOString().slice(0, 10),
  );
  const [plannerDependents, setPlannerDependents] = useState<number>(dependentsCount);
  const [glossaryQuery, setGlossaryQuery] = useState<string>('');
  const [glossaryPhase, setGlossaryPhase] = useState<'all' | SermigGlossaryTerm['fase']>('all');

  const visa = useMemo(
    () => resolveSimulatedVisa(activeVisas, plannerVisaId),
    [activeVisas, plannerVisaId],
  );

  const fees = useMemo(
    () => buildSermigFeeBreakdown(visa, plannerDependents, empresa),
    [visa, plannerDependents, empresa],
  );

  const timeline = useMemo(
    () =>
      buildSermigTimelineProjection({
        filingDateIso,
        visa,
        tramiteType: plannerTramite,
        dependentsCount: plannerDependents,
      }),
    [filingDateIso, visa, plannerTramite, plannerDependents],
  );

  const filteredGlossary = useMemo(() => {
    const q = glossaryQuery.trim().toLowerCase();
    return SERMIG_GLOSSARY_TERMS.filter((item) => {
      if (glossaryPhase !== 'all' && item.fase !== glossaryPhase) return false;
      if (!q) return true;
      return (
        item.termoEs.toLowerCase().includes(q) ||
        item.traducaoPt.toLowerCase().includes(q) ||
        item.explicacao.toLowerCase().includes(q)
      );
    });
  }, [glossaryQuery, glossaryPhase]);

  const inputClass =
    'w-full px-3 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#1E293B] bg-white dark:bg-[#090F1A] text-xs font-medium text-[#0F172A] dark:text-slate-100 focus:outline-none focus:border-[#0039A6]';

  return (
    <div className="space-y-6" data-testid="sermig-timeline-fees-planner">
      {/* Barra de Parâmetros do Planejador */}
      <section className="rounded-xl border border-[#CBD5E1] dark:border-[#1E293B] bg-white dark:bg-[#0D1524] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base sm:text-lg font-bold text-[#0F172A] dark:text-white">
              Planejador de Cronograma e Taxas Oficiais SERMIG
            </h3>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Simule datas reais desde a emissão da Polícia Federal (60d) até o Estampado, Cédula RUT e Residência Definitiva.
            </p>
          </div>
          {onSelectVisaForPortal && (
            <button
              type="button"
              onClick={() => onSelectVisaForPortal(visa.id)}
              className="px-3.5 py-2 rounded-lg bg-[#0039A6] hover:bg-[#002F87] text-white text-xs font-semibold whitespace-nowrap transition-colors"
            >
              Treinar esta subcategoria no Portal →
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="space-y-1">
            <label htmlFor="planner-visa" className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
              Subcategoria Migratória
            </label>
            <select
              id="planner-visa"
              value={visa.id}
              onChange={(e) => setPlannerVisaId(e.target.value)}
              className={inputClass}
            >
              {activeVisas.map((v) => (
                <option key={v.id} value={v.id}>
                  [{v.codigo}] {v.nomePortugues}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="planner-tramite" className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
              Modalidade do Trâmite
            </label>
            <select
              id="planner-tramite"
              value={plannerTramite}
              onChange={(e) => setPlannerTramite(e.target.value as SermigTramiteType)}
              className={inputClass}
            >
              {SERMIG_TRAMITE_OPTIONS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.tituloEs}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="planner-date" className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
              Data prevista do protocolo
            </label>
            <input
              id="planner-date"
              type="date"
              value={filingDateIso}
              onChange={(e) => setFilingDateIso(e.target.value)}
              className={`${inputClass} font-mono`}
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="planner-deps" className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
              Dependentes incluídos ({plannerDependents})
            </label>
            <div className="flex items-center gap-2 pt-1">
              <input
                id="planner-deps"
                type="range"
                min={0}
                max={6}
                step={1}
                value={plannerDependents}
                onChange={(e) => setPlannerDependents(Number(e.target.value))}
                className="flex-1 accent-[#0039A6]"
              />
              <span className="font-mono text-xs font-bold tabular-nums text-[#0039A6] dark:text-blue-400 w-16 text-right">
                {1 + plannerDependents} pess.
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Grid Principal: Cronograma (7 cols) + Detalhamento de Taxas Oficiais (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <section className="lg:col-span-7 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0D1524] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0] dark:border-[#1E293B]">
            <h4 className="text-sm font-bold text-[#0F172A] dark:text-white flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-[#0039A6] dark:text-blue-400" aria-hidden="true" />
              Linha do Tempo Projetada ({timeline.length} marcos)
            </h4>
            <span className="font-mono text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums">
              Protocolo: {formatDateBR(filingDateIso)}
            </span>
          </div>

          <ol className="space-y-3.5">
            {timeline.map((m) => (
              <li
                key={m.id}
                className="p-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC]/70 dark:bg-[#0B1320] space-y-1.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-[#0F172A] dark:text-white">
                    {m.ordem}. {m.titulo}
                  </p>
                  <span className="font-mono text-[11px] font-semibold text-[#0039A6] dark:text-blue-400 tabular-nums">
                    {formatDateBR(m.dataInicioIso)}
                    {m.dataFimIso && m.dataFimIso !== m.dataInicioIso ? ` → ${formatDateBR(m.dataFimIso)}` : ''}
                  </span>
                </div>
                <p className="text-[11px] font-semibold text-[#475569] dark:text-slate-400">{m.prazoLabel}</p>
                <p className="text-[#334155] dark:text-slate-300 leading-relaxed">{m.descricao}</p>
                {m.alertaCritico && (
                  <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5 pt-0.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    {m.alertaCritico}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </section>

        <section className="lg:col-span-5 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0D1524] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0] dark:border-[#1E293B]">
            <h4 className="text-sm font-bold text-[#0F172A] dark:text-white flex items-center gap-1.5">
              <Coins className="w-4 h-4 text-[#0039A6] dark:text-blue-400" aria-hidden="true" />
              Custos Governamentais &amp; Documentais
            </h4>
            <span className="font-mono text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums">
              {fees.totalPessoas} pessoa(s)
            </span>
          </div>

          <div className="space-y-3 text-xs">
            <div className="p-3 rounded-lg bg-[#F8FAFC] dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between gap-2">
              <div>
                <p className="font-semibold text-[#0F172A] dark:text-white">Taxa SERMIG (Orden de Giro)</p>
                <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                  {formatCurrency(fees.taxaSermigUnitUsd, 'USD')} × {fees.totalPessoas} · paga só após aprovação
                </p>
              </div>
              <div className="text-right font-mono tabular-nums">
                <p className="font-bold text-[#0039A6] dark:text-blue-400">
                  {formatCurrency(fees.taxaSermigTotalUsd, 'USD')}
                </p>
                <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                  ≈ {formatCurrency(fees.taxaSermigTotalBrl, 'BRL')}
                </p>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#F8FAFC] dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between gap-2">
              <div>
                <p className="font-semibold text-[#0F172A] dark:text-white">Cédula de Identidade (RUT)</p>
                <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                  Registro Civil no Chile · CLP {fees.cedulaRutUnitClp.toLocaleString('pt-BR')} × {fees.totalPessoas}
                </p>
              </div>
              <div className="text-right font-mono tabular-nums">
                <p className="font-bold text-[#0F172A] dark:text-white">
                  CLP {fees.cedulaRutTotalClp.toLocaleString('pt-BR')}
                </p>
                <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                  ≈ {formatCurrency(fees.cedulaRutTotalBrl, 'BRL')}
                </p>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#F8FAFC] dark:bg-[#0B1320] border border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between gap-2">
              <div>
                <p className="font-semibold text-[#0F172A] dark:text-white">Apostilas de Haia CNJ (estimativa BR)</p>
                <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                  ~{fees.apostilasEstimadasQtd} selo(s) de cartório (PF + certidões)
                </p>
              </div>
              <div className="text-right font-mono tabular-nums">
                <p className="font-bold text-[#0F172A] dark:text-white">
                  {formatCurrency(fees.apostilasTotalBrl, 'BRL')}
                </p>
                <p className="text-[11px] text-[#64748B] dark:text-slate-400">Varia por UF no Brasil</p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#070E1C] text-white flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] text-slate-300">Estimativa total (taxas + apostilas)</p>
                <p className="text-xs text-[#C9A86A] font-medium">Não inclui honorários consultivos</p>
              </div>
              <p className="font-mono text-lg font-bold tabular-nums text-white">
                {formatCurrency(fees.totalEstimadoBrl, 'BRL')}
              </p>
            </div>
          </div>

          <p className="text-[11px] text-[#64748B] dark:text-slate-400 leading-relaxed">
            {fees.observacaoPagamento}
          </p>
        </section>
      </div>

      {/* Comparador Rápido de Subcategorias SERMIG */}
      <section className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0D1524] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8F0] dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-bold text-[#0F172A] dark:text-white flex items-center gap-1.5">
            <Scale className="w-4 h-4 text-[#0039A6] dark:text-blue-400" aria-hidden="true" />
            Comparador de Subcategorias Migratórias (Decreto Nº 177/2022)
          </h4>
          <span className="text-xs text-[#64748B] dark:text-slate-400">
            Clique em uma subcategoria para projetar prazos e taxas acima
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse min-w-[680px]">
            <thead>
              <tr className="bg-[#F8FAFC] dark:bg-[#0B1320] text-[#475569] dark:text-slate-400 border-b border-[#E2E8F0] dark:border-[#1E293B]">
                <th className="py-2.5 px-4 font-semibold">Subcategoria</th>
                <th className="py-2.5 px-3 font-semibold">Vigência</th>
                <th className="py-2.5 px-3 font-semibold">Dentro do Chile?</th>
                <th className="py-2.5 px-3 font-semibold">Permite Trabalhar</th>
                <th className="py-2.5 px-3 font-semibold">Exige Renda?</th>
                <th className="py-2.5 px-3 font-semibold">Leva à Definitiva</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] dark:divide-[#1E293B]">
              {activeVisas.slice(0, 8).map((v) => {
                const selected = v.id === visa.id;
                return (
                  <tr
                    key={v.id}
                    onClick={() => setPlannerVisaId(v.id)}
                    className={`cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[#EFF6FF] dark:bg-blue-950/30'
                        : 'hover:bg-[#F8FAFC] dark:hover:bg-[#0B1320]'
                    }`}
                  >
                    <td className="py-2.5 px-4">
                      <span className="font-mono text-[11px] font-bold text-[#0039A6] dark:text-blue-400 mr-1.5">
                        [{v.codigo}]
                      </span>
                      <span className="font-semibold text-[#0F172A] dark:text-white">{v.nomePortugues}</span>
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-[#334155] dark:text-slate-300">
                      {v.codigo === 'DEF' ? 'Indefinida' : `${v.vigenciaMeses || 24} meses`}
                    </td>
                    <td className="py-2.5 px-3 text-[#334155] dark:text-slate-300">
                      {v.permiteDentroChile || 'Não'}
                    </td>
                    <td className="py-2.5 px-3">
                      {v.permiteTrabalhar ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                          <Check className="w-3.5 h-3.5" aria-hidden="true" /> Sim
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[#64748B] dark:text-slate-400">
                          <X className="w-3.5 h-3.5" aria-hidden="true" /> Restrito
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-[#334155] dark:text-slate-300">
                      {v.exigeRenda ? 'Sim' : 'Não'}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-[#334155] dark:text-slate-300">
                      {v.levaDefinitiva ? `Sim (${v.mesesDefinitiva || 24}m)` : 'Não direta'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Dicionário Prático SERMIG (Espanhol → Português) */}
      <section className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0D1524] p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-bold text-[#0F172A] dark:text-white flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-[#0039A6] dark:text-blue-400" aria-hidden="true" />
              Dicionário Prático SERMIG (Espanhol → Português)
            </h4>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Entenda exatamente o significado de cada termo oficial exibido nas telas e e-mails do SERMIG.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="text"
                value={glossaryQuery}
                onChange={(e) => setGlossaryQuery(e.target.value)}
                placeholder="Buscar termo (ex.: Subsanación)..."
                className="pl-8 pr-3 py-1.5 rounded-lg border border-[#CBD5E1] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#090F1A] text-xs text-[#0F172A] dark:text-slate-100 w-56"
              />
            </div>
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#F1F5F9] dark:bg-[#090F1A]">
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'acceso', label: 'Acesso' },
                  { id: 'tramite', label: 'Trâmite' },
                  { id: 'documentos', label: 'Docs' },
                  { id: 'pos_protocolo', label: 'Pós-Protocolo' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setGlossaryPhase(f.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors ${
                    glossaryPhase === f.id
                      ? 'bg-white dark:bg-[#131F33] text-[#0F172A] dark:text-white shadow-xs'
                      : 'text-[#64748B] dark:text-slate-400'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredGlossary.map((term) => (
            <div
              key={term.id}
              className="p-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC]/70 dark:bg-[#0B1320] space-y-1 text-xs"
            >
              <p className="font-bold text-[#0039A6] dark:text-blue-400">{term.termoEs}</p>
              <p className="font-semibold text-[#0F172A] dark:text-white">{term.traducaoPt}</p>
              <p className="text-[#475569] dark:text-slate-300 leading-relaxed">{term.explicacao}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
