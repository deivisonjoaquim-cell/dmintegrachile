import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  Landmark,
  MessageCircle,
  PiggyBank,
  Target,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useLanguage } from '../../contexts/LanguageContext';
import { useLiveExchangeRate } from '../../hooks/useLiveExchangeRate';
import type { ChileCityId } from '../../types/domain';
import {
  calculateTotalMoveCapital,
  type LeadMagnetDossierPayload,
} from '../../utils/breakthroughToolsEngine';
import {
  CHILE_CITY_PROFILES,
  formatBrl,
  formatClp,
  formatClpCompact,
} from '../../utils/chileCostOfLiving';
import { buildWhatsAppUrl } from '../../utils/formatters';
import type { SimpleHouseholdProfile } from '../../utils/relocationToolsEngine';
import { computeFamilyRelocationBudget } from '../../utils/strategicUpgradesEngine';

interface TotalMoveCapitalSimulatorProps {
  whatsapp: string;
  onNavigate: (path: string) => void;
  onRequestPdf: (payload: LeadMagnetDossierPayload) => void;
}

export const TotalMoveCapitalSimulator: React.FC<TotalMoveCapitalSimulatorProps> = ({
  whatsapp,
  onNavigate,
  onRequestPdf,
}) => {
  const { isEsCL } = useLanguage();
  const { rate } = useLiveExchangeRate({ autoRefreshMs: 5 * 60 * 1000 });

  const [cityId, setCityId] = useState<ChileCityId>('santiago_providencia');
  const [household, setHousehold] = useState<SimpleHouseholdProfile>('casal');
  const [lifestyleTier, setLifestyleTier] = useState<'economico' | 'equilibrado' | 'confortavel'>(
    'equilibrado',
  );
  const [reserveMonths, setReserveMonths] = useState<number>(3);
  const [airfarePerPersonBrl, setAirfarePerPersonBrl] = useState<number>(1850);
  const [currentSavingsBrl, setCurrentSavingsBrl] = useState<number>(30000);
  const [monthlySavingsCapacityBrl, setMonthlySavingsCapacityBrl] = useState<number>(4000);
  const [familyAdults, setFamilyAdults] = useState<number>(2);
  const [familyChildren, setFamilyChildren] = useState<number>(1);
  const [healthSystem, setHealthSystem] = useState<'fonasa' | 'isapre'>('fonasa');
  const [schoolTier, setSchoolTier] = useState<'publica' | 'subvencionada' | 'privada'>('subvencionada');

  const result = useMemo(
    () =>
      calculateTotalMoveCapital({
        cityId,
        household,
        lifestyleTier,
        reserveMonths,
        airfarePerPersonBrl,
        currentSavingsBrl,
        monthlySavingsCapacityBrl,
        exchangeRateBrlClp: rate.brlToClp,
        ufRateClp: rate.ufClp,
      }),
    [
      cityId,
      household,
      lifestyleTier,
      reserveMonths,
      airfarePerPersonBrl,
      currentSavingsBrl,
      monthlySavingsCapacityBrl,
      rate.brlToClp,
      rate.ufClp,
    ],
  );

  const familyBudget = useMemo(
    () =>
      computeFamilyRelocationBudget({
        adultsCount: familyAdults,
        childrenCount: familyChildren,
        healthSystem,
        schoolTier,
        baseMonthlyCityClp: result.monthlyLivingClp,
        brlToClp: rate.brlToClp,
        reserveMonths,
      }),
    [familyAdults, familyChildren, healthSystem, schoolTier, result.monthlyLivingClp, rate.brlToClp, reserveMonths],
  );

  const chartData = useMemo(
    () =>
      result.lines.map((line) => ({
        name:
          line.id === 'lease_entry'
            ? 'Aluguel + Caução'
            : line.id === 'safety_cushion'
              ? `Colchão (${reserveMonths}m)`
              : line.id === 'temp_housing'
                ? 'Airbnb 30d'
                : line.id === 'flights'
                  ? 'Voos + Seguro'
                  : 'Taxas + Docs',
        valorBrl: line.amountBrl,
        color: line.colorHex,
      })),
    [result.lines, reserveMonths],
  );

  const buildDossierPayload = (): LeadMagnetDossierPayload => ({
    toolId: 'capital_total',
    toolTitle: 'Plano Financeiro de Capital Total de Mudança',
    headline: `Capital recomendado para ${result.city.shortName}: ${formatBrl(result.totalCapitalBrl)}`,
    subtitle: `Inclui passagens, hospedagem inicial, entrada de aluguel, taxas oficiais e colchão de ${reserveMonths} mês(es).`,
    recommendedRoute: 'Residência Temporária Mercosul',
    viabilityScore: result.readinessPercent,
    leadTemperature: result.leadTemperature,
    kpis: [
      {
        label: 'Capital Total',
        value: formatBrl(result.totalCapitalBrl),
        sublabel: `≈ ${formatClpCompact(result.totalCapitalClp)}`,
      },
      {
        label: 'Prontidão Atual',
        value: `${result.readinessPercent}%`,
        sublabel: result.readyNow ? 'Meta atingida!' : `Faltam ${formatBrl(result.gapBrl)}`,
      },
      {
        label: 'Tempo até a Meta',
        value: result.readyNow ? 'Pronto hoje' : `${result.monthsToReachGoal} meses`,
        sublabel: `Poupando ${formatBrl(monthlySavingsCapacityBrl)}/mês`,
      },
    ],
    sections: [
      {
        title: 'Composição Completa do Capital de Embarque',
        bullets: result.lines.map(
          (l) => `${l.label}: ${formatBrl(l.amountBrl)} (${l.sharePercent}%) — ${l.detail}`,
        ),
      },
      {
        title: 'Estratégia Recomendada de Cronograma',
        bullets: [
          result.readyNow
            ? 'Você já dispõe do capital total recomendado. O passo ideal agora é iniciar o dossiê documental e protocolar no SERMIG ainda no Brasil.'
            : `Como o processo no SERMIG leva de 4 a 6 meses, você pode começar a preparar o visto antes mesmo de completar 100% da reserva, chegando no Chile com a meta batida.`,
          `Custo mensal contínuo estimado em ${result.city.shortName}: ${formatBrl(result.monthlyLivingBrl)}/mês (${formatClp(result.monthlyLivingClp)}).`,
        ],
      },
    ],
    consultantNotesSummary: `Capital Total: ${formatBrl(result.totalCapitalBrl)} para ${result.city.shortName} (${result.peopleCount} pessoas, colchão ${reserveMonths}m). Reserva atual: ${formatBrl(currentSavingsBrl)} (${result.readinessPercent}%). Capacidade poupança: ${formatBrl(monthlySavingsCapacityBrl)}/mês.`,
    whatsappSummary: result.whatsappSummary,
    exchangeRateBrlClp: rate.brlToClp,
    ufRateClp: rate.ufClp,
  });

  return (
    <div
      data-testid="tool-total-capital"
      className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
    >
      {/* Left 5 Columns: Full Financial Inputs */}
      <div className="lg:col-span-5 rounded-2xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-6 sm:p-7 space-y-5">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold tracking-[0.06em] text-[#0F3D91] dark:text-[#60A5FA]">
            {isEsCL ? 'Plan Financiero 360° · Brasil → Chile' : 'Plano Financeiro 360° · Brasil → Chile'}
          </p>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#0B1628] dark:text-white leading-tight">
            {isEsCL
              ? '¿Cuánto capital total necesitas del día 0 al mes 3?'
              : 'Quanto dinheiro juntar do zero até estar estabilizado no Chile?'}
          </h2>
          <p className="text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">
            {isEsCL
              ? 'Suma vuelos, Airbnb inicial, garantía de arriendo, tasas SERMIG y colchón de seguridad con cambio en vivo.'
              : 'Some passagens, Airbnb inicial, entrada de aluguel (caução + comissão), taxas SERMIG e colchão de segurança com câmbio ao vivo.'}
          </p>
        </div>

        {/* City */}
        <div className="space-y-1.5">
          <label
            htmlFor="capital-city"
            className="block text-xs font-semibold text-[#0B1628] dark:text-slate-200"
          >
            Cidade de destino no Chile
          </label>
          <select
            id="capital-city"
            value={cityId}
            onChange={(e) => setCityId(e.target.value as ChileCityId)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#131D30] text-sm font-medium text-[#0B1628] dark:text-slate-100"
          >
            {CHILE_CITY_PROFILES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {/* Household & Lifestyle */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[#0B1628] dark:text-slate-200">Grupo</p>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  { id: 'solo', label: '1p' },
                  { id: 'casal', label: 'Casal' },
                  { id: 'familia', label: 'Fam.' },
                ] as const
              ).map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => setHousehold(h.id)}
                  className={`py-2 rounded-lg border text-xs font-semibold transition-colors ${
                    household === h.id
                      ? 'border-[#070E1C] dark:border-[#E5C77B] bg-[#070E1C] dark:bg-[#E5C77B] text-white dark:text-[#070E1C]'
                      : 'border-[#E5E7EB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#131D30] text-[#475569] dark:text-slate-300'
                  }`}
                >
                  {h.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[#0B1628] dark:text-slate-200">Padrão de vida</p>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  { id: 'economico', label: 'Econ.' },
                  { id: 'equilibrado', label: 'Equil.' },
                  { id: 'confortavel', label: 'Conf.' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setLifestyleTier(t.id)}
                  className={`py-2 rounded-lg border text-xs font-semibold transition-colors ${
                    lifestyleTier === t.id
                      ? 'border-[#0F3D91] dark:border-[#60A5FA] bg-[#EFF6FF] dark:bg-[#13223D] text-[#0B1628] dark:text-white'
                      : 'border-[#E5E7EB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#131D30] text-[#475569] dark:text-slate-300'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Reserve Cushion Months */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs">
            <span className="font-semibold text-[#0B1628] dark:text-slate-200">
              Colchão de segurança (meses de vida no Chile)
            </span>
            <span className="font-mono font-bold text-[#0F3D91] dark:text-[#E5C77B]">
              {reserveMonths} {reserveMonths === 1 ? 'mês' : 'meses'}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {[1, 2, 3, 6].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setReserveMonths(m)}
                className={`py-2 rounded-lg border text-xs font-mono font-semibold transition-colors ${
                  reserveMonths === m
                    ? 'border-[#070E1C] dark:border-[#E5C77B] bg-[#070E1C] dark:bg-[#E5C77B] text-white dark:text-[#070E1C]'
                    : 'border-[#E5E7EB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#131D30] text-[#475569] dark:text-slate-300'
                }`}
              >
                {m}m
              </button>
            ))}
          </div>
        </div>

        {/* Current Savings & Monthly Capacity */}
        <div className="space-y-3 pt-2 border-t border-[#E5E7EB] dark:border-[#1E2E47]">
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <label htmlFor="capital-savings" className="font-semibold text-[#0B1628] dark:text-slate-200">
                Quanto você já tem guardado hoje?
              </label>
              <span className="font-mono font-bold text-[#0F3D91] dark:text-[#E5C77B] tabular-nums">
                {formatBrl(currentSavingsBrl)}
              </span>
            </div>
            <input
              id="capital-savings"
              type="range"
              min={0}
              max={150000}
              step={2500}
              value={Math.min(150000, currentSavingsBrl)}
              onChange={(e) => setCurrentSavingsBrl(Number(e.target.value))}
              className="w-full accent-[#0F3D91] dark:accent-[#E5C77B] cursor-pointer"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label
                htmlFor="capital-monthly-save"
                className="block text-[11px] font-semibold text-[#0B1628] dark:text-slate-200"
              >
                Poupança mensal (R$)
              </label>
              <input
                id="capital-monthly-save"
                type="number"
                min={0}
                step={500}
                value={monthlySavingsCapacityBrl}
                onChange={(e) => setMonthlySavingsCapacityBrl(Math.max(0, Number(e.target.value)))}
                className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#131D30] text-sm font-mono font-semibold text-[#0B1628] dark:text-white"
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="capital-airfare"
                className="block text-[11px] font-semibold text-[#0B1628] dark:text-slate-200"
              >
                Passagem aérea / pessoa (R$)
              </label>
              <input
                id="capital-airfare"
                type="number"
                min={800}
                step={150}
                value={airfarePerPersonBrl}
                onChange={(e) => setAirfarePerPersonBrl(Math.max(800, Number(e.target.value)))}
                className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#131D30] text-sm font-mono font-semibold text-[#0B1628] dark:text-white"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Right 7 Columns: Capital Blueprint + Recharts Breakdown + Readiness Thermometer */}
      <div className="lg:col-span-7 space-y-5">
        <div className="rounded-2xl bg-[#070E1C] text-white border border-white/10 p-6 sm:p-7 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-mono text-[#E5C77B]">
                CAPITAL TOTAL DE MUDANÇA · {result.city.shortName.toUpperCase()}
              </p>
              <p
                className="font-mono text-3xl sm:text-4xl font-bold text-white tabular-nums leading-none"
                data-testid="capital-total-brl"
              >
                {formatBrl(result.totalCapitalBrl)}
              </p>
              <p className="font-mono text-xs text-slate-300 tabular-nums">
                ≈ {formatClp(result.totalCapitalClp)} · Custo mensal pós-chegada:{' '}
                <strong className="text-[#E5C77B]">{formatBrl(result.monthlyLivingBrl)}/mês</strong>
              </p>
            </div>
            <Landmark className="w-6 h-6 text-[#E5C77B] shrink-0 hidden sm:block" />
          </div>

          {/* Financial Readiness Thermometer */}
          <div className="rounded-xl border border-white/12 bg-white/[0.04] p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-white inline-flex items-center gap-1.5">
                {result.readyNow ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                ) : (
                  <PiggyBank className="w-4 h-4 text-[#E5C77B]" />
                )}
                {result.readyNow
                  ? 'Você já tem 100% do capital para começar seu visto hoje!'
                  : `Prontidão Financeira: ${result.readinessPercent}% concluído`}
              </span>
              <span className="font-mono font-bold text-[#E5C77B] tabular-nums">
                {result.readyNow
                  ? 'Pronto agora'
                  : monthlySavingsCapacityBrl > 0
                    ? `Meta em ~${result.monthsToReachGoal} meses`
                    : `Faltam ${formatBrl(result.gapBrl)}`}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-white/12 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  result.readyNow ? 'bg-emerald-400' : 'bg-[#E5C77B]'
                }`}
                style={{ width: `${result.readinessPercent}%` }}
              />
            </div>
            {!result.readyNow && (
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Faltam <strong className="text-white">{formatBrl(result.gapBrl)}</strong>. Dica estratégica:
                como o visto SERMIG leva 4 a 6 meses, iniciar o protocolo antes de atingir 100% permite
                juntar o restante durante a análise oficial!
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              data-testid="capital-download-pdf-btn"
              onClick={() => onRequestPdf(buildDossierPayload())}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-xs sm:text-sm font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Baixar Plano Financeiro em PDF Grátis
            </button>
            <a
              href={buildWhatsAppUrl(whatsapp, result.whatsappSummary)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-3 rounded-lg text-xs font-semibold border border-white/20 bg-white/[0.05] hover:bg-white/10 text-white transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#E5C77B]" />
              Enviar no WhatsApp
            </a>
            <button
              type="button"
              onClick={() => onNavigate('/diagnostico')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#60A5FA] hover:text-white whitespace-nowrap"
            >
              Diagnóstico Gratuito
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Visual Bar Chart + Itemized Breakdown */}
        <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-[#0B1628] dark:text-white flex items-center gap-2">
              <Target className="w-4 h-4 text-[#0F3D91] dark:text-[#E5C77B]" />
              Para onde vai cada real da sua mudança
            </h3>
            <span className="font-mono text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums">
              1 BRL = CLP {rate.brlToClp.toFixed(2).replace('.', ',')}
            </span>
          </div>

          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v: number) => `R$${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  formatter={(val: unknown) => [formatBrl(Number(val || 0)), 'Estimativa']}
                />
                <Bar dataKey="valorBrl" radius={[6, 6, 0, 0]}>
                  {chartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="divide-y divide-[#E5E7EB] dark:divide-[#1E2E47] border-t border-[#E5E7EB] dark:border-[#1E2E47] text-xs">
            {result.lines.map((line) => (
              <div key={line.id} className="py-3 flex items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="font-semibold text-[#0B1628] dark:text-white">
                    {line.label}{' '}
                    <span className="font-mono text-[11px] font-normal text-[#64748B] dark:text-slate-400">
                      ({line.sharePercent}%)
                    </span>
                  </p>
                  <p className="text-[11px] text-[#64748B] dark:text-slate-400">{line.detail}</p>
                </div>
                <div className="text-right font-mono tabular-nums shrink-0">
                  <p className="font-bold text-[#0B1628] dark:text-white">{formatBrl(line.amountBrl)}</p>
                  <p className="text-[10px] text-[#64748B] dark:text-slate-400">
                    {formatClpCompact(line.amountClp)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Calculadora de Custo Familiar (Titular + Dependentes · Fonasa vs Isapre · Escola) */}
        <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0F3D91] dark:text-[#E5C77B] inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                Calculadora Familiar · Titular + Dependentes
              </p>
              <h3 className="font-display text-base font-bold text-[#0B1628] dark:text-white mt-0.5">
                Projeção com Saúde (Fonasa vs Isapre) e Escola em {result.city.shortName}
              </h3>
            </div>
            <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-[#F1F5FF] dark:bg-[#132038] text-[#0F3D91] dark:text-[#E5C77B] tabular-nums">
              {familyBudget.totalMembers} pessoa(s)
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="space-y-1">
              <label className="font-semibold text-[#0B1628] dark:text-slate-200 block">Adultos</label>
              <div className="grid grid-cols-2 gap-1.5">
                {[1, 2].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setFamilyAdults(n)}
                    className={`py-2 rounded-lg font-semibold border ${
                      familyAdults === n
                        ? 'bg-[#0B1628] dark:bg-[#E5C77B] text-white dark:text-[#070E1C] border-transparent'
                        : 'border-[#E5E7EB] dark:border-[#1E2E47] text-[#475569] dark:text-slate-300'
                    }`}
                  >
                    {n === 1 ? '1 adulto' : 'Casal (2)'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-[#0B1628] dark:text-slate-200 block">
                Filhos / Dependentes ({familyChildren})
              </label>
              <input
                type="range"
                min={0}
                max={4}
                value={familyChildren}
                onChange={(e) => setFamilyChildren(Number(e.target.value))}
                className="w-full accent-[#0F3D91] dark:accent-[#E5C77B] mt-2"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-[#0B1628] dark:text-slate-200 block">Sistema de Saúde</label>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'fonasa', label: 'Fonasa' },
                    { id: 'isapre', label: 'Isapre' },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setHealthSystem(s.id)}
                    className={`py-2 rounded-lg font-semibold border ${
                      healthSystem === s.id
                        ? 'bg-[#0B1628] dark:bg-[#E5C77B] text-white dark:text-[#070E1C] border-transparent'
                        : 'border-[#E5E7EB] dark:border-[#1E2E47] text-[#475569] dark:text-slate-300'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-[#0B1628] dark:text-slate-200 block">Escola dos Filhos</label>
              <select
                value={schoolTier}
                onChange={(e) => setSchoolTier(e.target.value as 'publica' | 'subvencionada' | 'privada')}
                className="w-full rounded-lg border border-[#E5E7EB] dark:border-[#1E2E47] px-2.5 py-2 text-xs bg-white dark:bg-[#111C30] text-[#0B1628] dark:text-white"
              >
                <option value="publica">Pública Municipal</option>
                <option value="subvencionada">Subvencionada</option>
                <option value="privada">Colégio Particular</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-[#FAFBFD] dark:bg-[#0B1220] p-3.5">
              <p className="text-[11px] text-[#64748B] dark:text-slate-400">Custo Mensal Familiar</p>
              <p className="font-mono text-lg font-bold text-[#0B1628] dark:text-white tabular-nums mt-0.5">
                {formatBrl(familyBudget.monthlyTotalBrl)}
              </p>
              <p className="font-mono text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums">
                {formatClp(familyBudget.monthlyTotalClp)} / mês
              </p>
            </div>
            <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-[#FAFBFD] dark:bg-[#0B1220] p-3.5">
              <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                Saúde ({healthSystem.toUpperCase()}) + Escola
              </p>
              <p className="font-mono text-lg font-bold text-[#0F3D91] dark:text-[#60A5FA] tabular-nums mt-0.5">
                {formatClpCompact(familyBudget.monthlyHealthClp + familyBudget.monthlySchoolClp)}
              </p>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                Saúde {formatClpCompact(familyBudget.monthlyHealthClp)} · Escola {formatClpCompact(familyBudget.monthlySchoolClp)}
              </p>
            </div>
            <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-[#FAFBFD] dark:bg-[#0B1220] p-3.5">
              <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                Reserva Familiar ({reserveMonths} meses)
              </p>
              <p className="font-mono text-lg font-bold text-emerald-700 dark:text-emerald-300 tabular-nums mt-0.5">
                {formatBrl(familyBudget.arrivalFamilyReserveBrl)}
              </p>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                + {formatBrl(familyBudget.visaAndDocsExtraBrl)} est. docs dependentes
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
