import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  Landmark,
  MessageCircle,
  PiggyBank,
  Scale,
  Target,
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
  type ExtendedToolId,
  type LeadMagnetDossierPayload,
} from '../../utils/breakthroughToolsEngine';
import {
  CHILE_CITY_PROFILES,
  CHILE_MACRO_ZONES,
  formatBrl,
  formatClp,
  formatClpCompact,
} from '../../utils/chileCostOfLiving';
import { buildWhatsAppUrl } from '../../utils/formatters';
import {
  deriveHouseholdFromCounts,
  type SharedEducationTier,
  type SharedHealthPlan,
  type SharedLifestyleTier,
  type ToolsSharedProfile,
} from '../../utils/toolsSharedProfile';

interface TotalMoveCapitalSimulatorProps {
  whatsapp: string;
  onNavigate: (path: string) => void;
  onRequestPdf: (payload: LeadMagnetDossierPayload) => void;
  sharedProfile?: ToolsSharedProfile;
  onUpdateProfile?: (patch: Partial<ToolsSharedProfile>) => void;
  onSelectTool?: (toolId: ExtendedToolId) => void;
}

export const TotalMoveCapitalSimulator: React.FC<TotalMoveCapitalSimulatorProps> = ({
  whatsapp,
  onNavigate,
  onRequestPdf,
  sharedProfile,
  onUpdateProfile,
  onSelectTool,
}) => {
  const { isEsCL } = useLanguage();
  const { rate } = useLiveExchangeRate({ autoRefreshMs: 5 * 60 * 1000 });

  const [cityId, setCityId] = useState<ChileCityId>(
    sharedProfile?.cityId ?? 'santiago_providencia',
  );
  const [adults, setAdults] = useState<number>(sharedProfile?.adults ?? 2);
  const [dependents, setDependents] = useState<number>(sharedProfile?.dependents ?? 0);
  const [lifestyleTier, setLifestyleTier] = useState<SharedLifestyleTier>(
    sharedProfile?.lifestyleTier ?? 'equilibrado',
  );
  const [healthPlan, setHealthPlan] = useState<SharedHealthPlan>(
    sharedProfile?.healthPlan ?? 'isapre',
  );
  const [educationTier, setEducationTier] = useState<SharedEducationTier>(
    sharedProfile?.educationTier ?? 'subvencionada',
  );
  const [reserveMonths, setReserveMonths] = useState<number>(3);
  const [airfarePerPersonBrl, setAirfarePerPersonBrl] = useState<number>(1850);
  const [currentSavingsBrl, setCurrentSavingsBrl] = useState<number>(30000);
  const [monthlySavingsCapacityBrl, setMonthlySavingsCapacityBrl] = useState<number>(4000);

  useEffect(() => {
    if (!sharedProfile) return;
    if (sharedProfile.cityId !== cityId) setCityId(sharedProfile.cityId);
    if (sharedProfile.adults !== adults) setAdults(sharedProfile.adults);
    if (sharedProfile.dependents !== dependents) setDependents(sharedProfile.dependents);
    if (sharedProfile.lifestyleTier !== lifestyleTier) setLifestyleTier(sharedProfile.lifestyleTier);
    if (sharedProfile.healthPlan !== healthPlan) setHealthPlan(sharedProfile.healthPlan);
    if (sharedProfile.educationTier !== educationTier) setEducationTier(sharedProfile.educationTier);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    sharedProfile?.cityId,
    sharedProfile?.adults,
    sharedProfile?.dependents,
    sharedProfile?.lifestyleTier,
    sharedProfile?.healthPlan,
    sharedProfile?.educationTier,
  ]);

  const derivedHousehold = deriveHouseholdFromCounts(adults, dependents);
  const usdToClpRate = rate.usdClp > 400 ? rate.usdClp : rate.usdBrl * rate.brlToClp;

  const result = useMemo(
    () =>
      calculateTotalMoveCapital({
        cityId,
        household: derivedHousehold,
        adults,
        dependents,
        lifestyleTier,
        healthPlan,
        educationTier,
        reserveMonths,
        airfarePerPersonBrl,
        currentSavingsBrl,
        monthlySavingsCapacityBrl,
        exchangeRateBrlClp: rate.brlToClp,
        ufRateClp: rate.ufClp,
        usdToClpRate,
      }),
    [
      cityId,
      derivedHousehold,
      adults,
      dependents,
      lifestyleTier,
      healthPlan,
      educationTier,
      reserveMonths,
      airfarePerPersonBrl,
      currentSavingsBrl,
      monthlySavingsCapacityBrl,
      rate.brlToClp,
      rate.ufClp,
      usdToClpRate,
    ],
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

  const educationLabelMap: Record<SharedEducationTier, string> = {
    publica_gratuita: 'Pública Municipal',
    subvencionada: 'Subvencionada',
    particular_pagada: 'Colégio Particular',
  };

  const buildDossierPayload = (): LeadMagnetDossierPayload => ({
    toolId: 'capital_total',
    toolTitle: 'Plano Financeiro de Capital Total de Mudança',
    headline: `Capital recomendado para ${result.city.shortName}: ${formatBrl(result.totalCapitalBrl)}`,
    subtitle: `${result.adults} adulto(s)${result.dependents > 0 ? ` + ${result.dependents} dependente(s)` : ''} · Saúde ${healthPlan.toUpperCase()}${result.dependents > 0 ? ` · Escola ${educationLabelMap[educationTier]}` : ''} · Colchão de ${reserveMonths} mês(es).`,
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
        label: 'Custo Mensal Pós-Chegada',
        value: `${formatBrl(result.monthlyLivingBrl)}/mês`,
        sublabel: `Aluguel ${formatBrl(result.monthlyRentBrl)} · Saúde ${formatBrl(result.monthlyHealthBrl)}`,
      },
      {
        label: 'Prontidão Atual',
        value: `${result.readinessPercent}%`,
        sublabel: result.readyNow
          ? 'Meta atingida hoje!'
          : `Meta em ~${result.monthsToReachGoal} meses`,
      },
    ],
    sections: [
      {
        title: 'Composição Completa do Capital de Embarque (5 Pilares)',
        bullets: result.lines.map(
          (l) => `${l.label}: ${formatBrl(l.amountBrl)} (${l.sharePercent}%) — ${l.detail}`,
        ),
      },
      {
        title: 'Custo Mensal Unificado & Estratégia de Cronograma',
        bullets: [
          `Moradia estimada: ${formatBrl(result.monthlyRentBrl)}/mês · Saúde (${healthPlan.toUpperCase()}): ${formatBrl(result.monthlyHealthBrl)}/mês${result.dependents > 0 ? ` · Educação (${educationLabelMap[educationTier]}): ${formatBrl(result.monthlySchoolBrl)}/mês` : ''}.`,
          result.readyNow
            ? 'Você já dispõe do capital total recomendado. O passo ideal agora é iniciar o dossiê documental e protocolar no SERMIG ainda no Brasil.'
            : 'Como o processo no SERMIG leva de 4 a 6 meses, iniciar o visto antes de completar 100% permite acumular o restante durante a tramitação oficial.',
        ],
      },
    ],
    consultantNotesSummary: `Capital Total Unificado: ${formatBrl(result.totalCapitalBrl)} para ${result.city.shortName} (${result.adults} ad. + ${result.dependents} dep., ${healthPlan}, ${educationTier}, colchão ${reserveMonths}m). Mensal: ${formatBrl(result.monthlyLivingBrl)}. Reserva atual: ${formatBrl(currentSavingsBrl)} (${result.readinessPercent}%).`,
    whatsappSummary: result.whatsappSummary,
    exchangeRateBrlClp: rate.brlToClp,
    ufRateClp: rate.ufClp,
  });

  return (
    <div
      data-testid="tool-total-capital"
      className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
    >
      {/* Left 5 Columns: Unified Financial & Family Inputs */}
      <div className="lg:col-span-5 rounded-2xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-6 sm:p-7 space-y-5">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold tracking-[0.06em] text-[#0F3D91] dark:text-[#60A5FA]">
            {isEsCL
              ? '07. Plan Financiero 360° · Brasil → Chile'
              : '07. Plano Financeiro 360° · Brasil → Chile'}
          </p>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#0B1628] dark:text-white leading-tight">
            {isEsCL
              ? '¿Cuánto capital total necesitas del día 0 al mes 3?'
              : 'Quanto dinheiro juntar do zero até estabilizar no Chile?'}
          </h2>
          <p className="text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">
            {isEsCL
              ? 'Cálculo unificado de familia, salud (Fonasa/Isapre), colegio, alquiler, vuelos, tasas SERMIG y colchón de seguridad.'
              : 'Cálculo unificado (sem duplicidade) com composição familiar, saúde (Fonasa ou Isapre), escola, aluguel, passagens, taxas SERMIG e colchão.'}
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
            onChange={(e) => {
              const nextCity = e.target.value as ChileCityId;
              setCityId(nextCity);
              onUpdateProfile?.({ cityId: nextCity });
            }}
            className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#131D30] text-sm font-medium text-[#0B1628] dark:text-slate-100"
          >
            {CHILE_MACRO_ZONES.map((zone) => (
              <optgroup key={zone.id} label={zone.label}>
                {CHILE_CITY_PROFILES.filter((c) => c.macroZone === zone.id).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.region})
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        {/* Adults & Dependents (Unified Family Composition) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[#0B1628] dark:text-slate-200">Adultos</p>
            <div className="grid grid-cols-2 gap-1.5">
              {[1, 2].map((n) => (
                <button
                  key={n}
                  type="button"
                  data-testid={`capital-adults-${n}`}
                  onClick={() => {
                    setAdults(n);
                    onUpdateProfile?.({ adults: n, dependents });
                  }}
                  className={`py-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                    adults === n
                      ? 'border-[#070E1C] dark:border-[#E5C77B] bg-[#070E1C] dark:bg-[#E5C77B] text-white dark:text-[#070E1C]'
                      : 'border-[#E5E7EB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#131D30] text-[#475569] dark:text-slate-300'
                  }`}
                >
                  {n === 1 ? '1 adulto' : 'Casal (2)'}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <label htmlFor="capital-dependents" className="font-semibold text-[#0B1628] dark:text-slate-200">
                Filhos / Menores
              </label>
              <span className="font-mono font-bold text-[#0F3D91] dark:text-[#E5C77B] tabular-nums">
                {dependents}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1">
              {[0, 1, 2, 3, 4].map((d) => (
                <button
                  key={d}
                  type="button"
                  data-testid={`capital-dependents-${d}`}
                  onClick={() => {
                    setDependents(d);
                    onUpdateProfile?.({ adults, dependents: d });
                  }}
                  className={`py-2 rounded-lg border text-xs font-mono font-semibold transition-colors ${
                    dependents === d
                      ? 'border-[#0F3D91] dark:border-[#60A5FA] bg-[#EFF6FF] dark:bg-[#13223D] text-[#0B1628] dark:text-white'
                      : 'border-[#E5E7EB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#131D30] text-[#475569] dark:text-slate-300'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Lifestyle & Health Plan */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                  onClick={() => {
                    setLifestyleTier(t.id);
                    onUpdateProfile?.({ lifestyleTier: t.id });
                  }}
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

          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[#0B1628] dark:text-slate-200">Sistema de Saúde</p>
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
                  data-testid={`capital-health-${s.id}`}
                  onClick={() => {
                    setHealthPlan(s.id);
                    onUpdateProfile?.({ healthPlan: s.id });
                  }}
                  className={`py-2 rounded-lg border text-xs font-semibold transition-colors ${
                    healthPlan === s.id
                      ? 'border-[#070E1C] dark:border-[#E5C77B] bg-[#070E1C] dark:bg-[#E5C77B] text-white dark:text-[#070E1C]'
                      : 'border-[#E5E7EB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#131D30] text-[#475569] dark:text-slate-300'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* School Tier (only relevant when dependents > 0) */}
        {dependents > 0 && (
          <div className="space-y-1.5">
            <label
              htmlFor="capital-education"
              className="block text-xs font-semibold text-[#0B1628] dark:text-slate-200"
            >
              Escola dos filhos ({dependents} dependente{dependents > 1 ? 's' : ''})
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'publica_gratuita', label: 'Pública' },
                  { id: 'subvencionada', label: 'Subvenc.' },
                  { id: 'particular_pagada', label: 'Particular' },
                ] as const
              ).map((edu) => (
                <button
                  key={edu.id}
                  type="button"
                  onClick={() => {
                    setEducationTier(edu.id);
                    onUpdateProfile?.({ educationTier: edu.id });
                  }}
                  className={`py-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                    educationTier === edu.id
                      ? 'border-[#0F3D91] dark:border-[#60A5FA] bg-[#EFF6FF] dark:bg-[#13223D] text-[#0B1628] dark:text-white'
                      : 'border-[#E5E7EB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#131D30] text-[#475569] dark:text-slate-300'
                  }`}
                >
                  {edu.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Reserve Cushion Months */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs">
            <span className="font-semibold text-[#0B1628] dark:text-slate-200">
              Colchão de segurança (meses de vida no Chile)
            </span>
            <span className="font-mono font-bold text-[#0F3D91] dark:text-[#E5C77B] tabular-nums">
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
              max={180000}
              step={2500}
              value={Math.min(180000, currentSavingsBrl)}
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
                className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#131D30] text-sm font-mono font-semibold text-[#0B1628] dark:text-white tabular-nums"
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
                className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#131D30] text-sm font-mono font-semibold text-[#0B1628] dark:text-white tabular-nums"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Right 7 Columns: Unified Capital Blueprint + Recharts Breakdown */}
      <div className="lg:col-span-7 space-y-5">
        <div className="rounded-2xl bg-[#070E1C] text-white border border-white/10 p-6 sm:p-7 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-mono text-[#E5C77B]">
                CAPITAL TOTAL UNIFICADO · {result.city.shortName.toUpperCase()} · {result.peopleCount}{' '}
                {result.peopleCount === 1 ? 'PESSOA' : 'PESSOAS'}
              </p>
              <p
                className="font-mono text-3xl sm:text-4xl font-bold text-white tabular-nums leading-none"
                data-testid="capital-total-brl"
              >
                {formatBrl(result.totalCapitalBrl)}
              </p>
              <p className="font-mono text-xs text-slate-300 tabular-nums">
                ≈ {formatClp(result.totalCapitalClp)} · Custo mensal pós-chegada:{' '}
                <strong className="text-[#E5C77B]" data-testid="capital-monthly-living">
                  {formatBrl(result.monthlyLivingBrl)}/mês
                </strong>
              </p>
            </div>
            <Landmark className="w-6 h-6 text-[#E5C77B] shrink-0 hidden sm:block" />
          </div>

          {/* Unified Monthly Cost Composition Strip (replaces old duplicate Family card) */}
          <div className="grid grid-cols-3 gap-3 pt-4 border-t border-white/10 text-xs">
            <div>
              <p className="text-[11px] text-slate-400">Aluguel médio</p>
              <p className="font-mono text-sm font-bold text-white tabular-nums mt-0.5">
                {formatBrl(result.monthlyRentBrl)}/mês
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400">Saúde ({healthPlan.toUpperCase()})</p>
              <p
                className="font-mono text-sm font-bold text-[#60A5FA] tabular-nums mt-0.5"
                data-testid="capital-monthly-health"
              >
                {formatBrl(result.monthlyHealthBrl)}/mês
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400">
                {dependents > 0 ? `Escola (${dependents}x)` : 'Educação'}
              </p>
              <p className="font-mono text-sm font-bold text-[#E5C77B] tabular-nums mt-0.5">
                {dependents > 0 ? `${formatBrl(result.monthlySchoolBrl)}/mês` : 'R$ 0/mês'}
              </p>
            </div>
          </div>

          {/* Financial Readiness Thermometer */}
          <div className="pt-4 border-t border-white/10 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-white inline-flex items-center gap-1.5">
                {result.readyNow ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                ) : (
                  <PiggyBank className="w-4 h-4 text-[#E5C77B]" />
                )}
                {result.readyNow
                  ? 'Você já tem 100% do capital para iniciar seu visto hoje!'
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
                Faltam <strong className="text-white">{formatBrl(result.gapBrl)}</strong>. Como o visto
                SERMIG leva 4 a 6 meses, iniciar o protocolo antes de atingir 100% permite acumular o
                restante durante a análise oficial.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              data-testid="capital-download-pdf-btn"
              onClick={() => onRequestPdf(buildDossierPayload())}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-xs sm:text-sm font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Baixar Plano Financeiro PDF Grátis
            </button>
            <a
              href={buildWhatsAppUrl(whatsapp, result.whatsappSummary)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-3 rounded-lg text-xs font-semibold border border-white/20 bg-white/[0.05] hover:bg-white/10 text-white transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#E5C77B]" />
              WhatsApp
            </a>
            {onSelectTool ? (
              <button
                type="button"
                onClick={() => onSelectTool('renda')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#60A5FA] hover:text-white whitespace-nowrap"
              >
                <Scale className="w-3.5 h-3.5" aria-hidden="true" />
                Testar Poder de Compra
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('/diagnostico')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#60A5FA] hover:text-white whitespace-nowrap"
              >
                Diagnóstico Gratuito
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Visual Bar Chart + Itemized Breakdown */}
        <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-[#0B1628] dark:text-white flex items-center gap-2">
              <Target className="w-4 h-4 text-[#0F3D91] dark:text-[#E5C77B]" />
              Para onde vai cada real da sua mudança
            </h3>
            <span className="font-mono text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums">
              1 BRL = CLP {rate.brlToClp.toFixed(2).replace('.', ',')} · 1 USD = CLP{' '}
              {Math.round(usdToClpRate)}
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
                    <span className="font-mono text-[11px] font-normal text-[#64748B] dark:text-slate-400 tabular-nums">
                      ({line.sharePercent}%)
                    </span>
                  </p>
                  <p className="text-[11px] text-[#64748B] dark:text-slate-400">{line.detail}</p>
                </div>
                <div className="text-right font-mono tabular-nums shrink-0">
                  <p className="font-bold text-[#0B1628] dark:text-white">
                    {formatBrl(line.amountBrl)}
                  </p>
                  <p className="text-[10px] text-[#64748B] dark:text-slate-400">
                    {formatClpCompact(line.amountClp)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
