import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  Home,
  MessageCircle,
  Scale,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useLiveExchangeRate } from '../../hooks/useLiveExchangeRate';
import type { ChileCityId } from '../../types/domain';
import type {
  ExtendedToolId,
  LeadMagnetDossierPayload,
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
  calculatePurchasingPower,
  type IncomeCurrencyMode,
  type SimpleHouseholdProfile,
} from '../../utils/relocationToolsEngine';
import type { ToolsSharedProfile } from '../../utils/toolsSharedProfile';

interface SalaryPurchasingPowerToolProps {
  whatsapp: string;
  onNavigate: (path: string) => void;
  onRequestPdf?: (payload: LeadMagnetDossierPayload) => void;
  sharedProfile?: ToolsSharedProfile;
  onUpdateProfile?: (patch: Partial<ToolsSharedProfile>) => void;
  onSelectTool?: (toolId: ExtendedToolId) => void;
}

function formatUsd(value: number): string {
  return `US$ ${Math.round(value).toLocaleString('pt-BR')}`;
}

export const SalaryPurchasingPowerTool: React.FC<SalaryPurchasingPowerToolProps> = ({
  whatsapp,
  onNavigate,
  onRequestPdf,
  sharedProfile,
  onUpdateProfile,
  onSelectTool,
}) => {
  const { isEsCL } = useLanguage();
  const { rate } = useLiveExchangeRate({ autoRefreshMs: 5 * 60 * 1000 });

  const [mode, setMode] = useState<IncomeCurrencyMode>('brl');
  const [amount, setAmount] = useState<number>(sharedProfile?.monthlyIncomeBrl ?? 12000);
  const [cityId, setCityId] = useState<ChileCityId>(
    sharedProfile?.cityId ?? 'santiago_providencia',
  );
  const [household, setHousehold] = useState<SimpleHouseholdProfile>(
    sharedProfile?.household ?? 'casal',
  );

  useEffect(() => {
    if (!sharedProfile) return;
    if (sharedProfile.cityId !== cityId) setCityId(sharedProfile.cityId);
    if (sharedProfile.household !== household) setHousehold(sharedProfile.household);
    // Only sync income back when in BRL mode to avoid fighting USD/CLP typing
    if (mode === 'brl' && sharedProfile.monthlyIncomeBrl !== amount) {
      setAmount(sharedProfile.monthlyIncomeBrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sharedProfile?.cityId, sharedProfile?.household, sharedProfile?.monthlyIncomeBrl]);

  const result = useMemo(
    () =>
      calculatePurchasingPower({
        mode,
        amount,
        cityId,
        household,
        exchangeRateBrlClp: rate.brlToClp,
        ufRateClp: rate.ufClp,
        usdToBrlRate: rate.usdBrl,
      }),
    [mode, amount, cityId, household, rate.brlToClp, rate.ufClp, rate.usdBrl],
  );

  // Convert current value cleanly instead of resetting to hardcoded defaults
  const handleModeSwitch = (nextMode: IncomeCurrencyMode) => {
    if (nextMode === mode) return;
    let converted = amount;
    if (nextMode === 'brl') {
      converted = Math.max(1500, Math.round(result.incomeBrl / 100) * 100);
    } else if (nextMode === 'usd') {
      converted = Math.max(300, Math.round(result.incomeUsd / 50) * 50);
    } else {
      converted = Math.max(300000, Math.round(result.incomeClp / 50000) * 50000);
    }
    setMode(nextMode);
    setAmount(converted);
  };

  const handleAmountChange = (nextVal: number) => {
    const safeVal = Math.max(0, nextVal);
    setAmount(safeVal);
    const brlEquivalent =
      mode === 'brl'
        ? Math.round(safeVal)
        : mode === 'usd'
          ? Math.round(safeVal * rate.usdBrl)
          : Math.round(safeVal / Math.max(1, rate.brlToClp));
    if (brlEquivalent >= 1500) {
      onUpdateProfile?.({ monthlyIncomeBrl: brlEquivalent });
    }
  };

  const sliderMin = mode === 'brl' ? 3500 : mode === 'usd' ? 700 : 700000;
  const sliderMax = mode === 'brl' ? 40000 : mode === 'usd' ? 8000 : 7500000;
  const sliderStep = mode === 'brl' ? 500 : mode === 'usd' ? 100 : 100000;

  return (
    <div
      data-testid="tool-purchasing-power"
      className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
    >
      {/* Left 5 Columns: Income Inputs */}
      <div className="lg:col-span-5 rounded-2xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-6 sm:p-7 space-y-6">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold tracking-[0.06em] text-[#0F3D91] dark:text-[#60A5FA]">
            {isEsCL
              ? '08. Poder Adquisitivo Brasil → Chile'
              : '08. Poder de Compra Brasil → Chile'}
          </p>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#0B1628] dark:text-white leading-tight">
            {isEsCL
              ? '¿Cuánto rinde tu ingreso en Chile?'
              : 'Quanto vale sua renda morando no Chile?'}
          </h2>
          <p className="text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">
            {isEsCL
              ? 'Compara tu ingreso en reales, dólares o pesos chilenos contra el costo real de vida y la regla de 3x alquiler.'
              : 'Converta sua renda em Reais, Dólares (remoto/exterior) ou Pesos Chilenos e valide tanto o custo de vida quanto a regra chilena de 3x o aluguel.'}
          </p>
        </div>

        {/* 3-Way Currency Mode Switch (preserves converted value!) */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#0B1628] dark:text-slate-200">
            {isEsCL ? 'Moneda de tu ingreso mensual' : 'Moeda da sua renda mensal'}
          </p>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'brl', label: 'Reais (R$)' },
                { id: 'usd', label: 'Dólar (US$)' },
                { id: 'clp', label: 'Chile (CLP)' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-testid={`currency-mode-${opt.id}`}
                onClick={() => handleModeSwitch(opt.id)}
                className={`px-2.5 py-2.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                  mode === opt.id
                    ? 'border-[#070E1C] dark:border-[#E5C77B] bg-[#070E1C] dark:bg-[#E5C77B] text-white dark:text-[#070E1C]'
                    : 'border-[#E5E7EB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#131D30] text-[#475569] dark:text-slate-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Numeric + Range Income Input */}
        <div className="space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <label
              htmlFor="purchasing-power-amount"
              className="text-xs font-semibold text-[#0B1628] dark:text-slate-200"
            >
              {isEsCL ? 'Ingreso mensual líquido' : 'Renda mensal líquida'}
            </label>
            <span
              className="font-mono text-base font-bold text-[#0F3D91] dark:text-[#E5C77B] tabular-nums"
              data-testid="purchasing-power-active-amount"
            >
              {mode === 'brl'
                ? formatBrl(amount)
                : mode === 'usd'
                  ? formatUsd(amount)
                  : formatClp(amount)}
            </span>
          </div>
          <input
            id="purchasing-power-amount"
            type="range"
            min={sliderMin}
            max={sliderMax}
            step={sliderStep}
            value={Math.min(sliderMax, Math.max(sliderMin, amount))}
            onChange={(e) => handleAmountChange(Number(e.target.value))}
            className="w-full accent-[#0F3D91] dark:accent-[#E5C77B] cursor-pointer"
          />
          <input
            type="number"
            min={mode === 'usd' ? 200 : 1000}
            step={mode === 'brl' ? 250 : mode === 'usd' ? 50 : 50000}
            value={amount}
            aria-label={isEsCL ? 'Valor exacto del ingreso' : 'Valor exato da renda'}
            onChange={(e) => handleAmountChange(Number(e.target.value))}
            className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#131D30] text-sm font-mono font-semibold text-[#0B1628] dark:text-slate-100 tabular-nums"
          />
        </div>

        {/* City Selector */}
        <div className="space-y-2">
          <label
            htmlFor="purchasing-power-city"
            className="block text-xs font-semibold text-[#0B1628] dark:text-slate-200"
          >
            {isEsCL ? 'Ciudad de referencia en Chile' : 'Cidade de destino no Chile'}
          </label>
          <select
            id="purchasing-power-city"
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

        {/* Household */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#0B1628] dark:text-slate-200">
            {isEsCL ? 'Composición del hogar' : 'Para quantas pessoas?'}
          </p>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'solo', pt: '1 pessoa', es: '1 persona' },
                { id: 'casal', pt: 'Casal', es: 'Pareja' },
                { id: 'familia', pt: 'Família', es: 'Familia' },
              ] as const
            ).map((opt) => {
              const active = household === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setHousehold(opt.id);
                    onUpdateProfile?.({ household: opt.id });
                  }}
                  className={`px-3 py-2.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'border-[#0F3D91] dark:border-[#60A5FA] bg-[#EFF6FF] dark:bg-[#13223D] text-[#0B1628] dark:text-white'
                      : 'border-[#E5E7EB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#131D30] text-[#475569] dark:text-slate-300'
                  }`}
                >
                  {isEsCL ? opt.es : opt.pt}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right 7 Columns: Live Purchasing Power Breakdown */}
      <div className="lg:col-span-7 space-y-5">
        {/* Live Conversion Matrix (4 currencies: BRL · USD · CLP · UF) */}
        <div className="rounded-2xl bg-[#070E1C] text-white border border-white/10 p-6 sm:p-7 space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-4 border-b border-white/10">
            <div>
              <p className="text-[11px] text-slate-400">Reais (BRL)</p>
              <p
                className="font-mono text-lg font-bold text-white tabular-nums mt-0.5"
                data-testid="purchasing-power-brl"
              >
                {formatBrl(result.incomeBrl)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400">Dólar (USD)</p>
              <p
                className="font-mono text-lg font-bold text-emerald-300 tabular-nums mt-0.5"
                data-testid="purchasing-power-usd"
              >
                {formatUsd(result.incomeUsd)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400">Pesos (CLP)</p>
              <p className="font-mono text-lg font-bold text-[#E5C77B] tabular-nums mt-0.5">
                {formatClpCompact(result.incomeClp)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400">Unidade (UF)</p>
              <p className="font-mono text-lg font-bold text-[#60A5FA] tabular-nums mt-0.5">
                {result.incomeUf.toLocaleString('pt-BR')} UF
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E5C77B]">
              <Scale className="w-3.5 h-3.5" aria-hidden="true" />
              {isEsCL ? 'Diagnóstico financiero instantáneo' : 'Leitura de poder de compra'}
            </p>
            <h3 className="font-display text-xl font-bold text-white leading-snug">
              {result.verdictHeadline}
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {result.verdictExplanation}
            </p>
          </div>

          {/* Chilean 3x Rent Qualification Indicator + Arrival Reserve + Route */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-white/10 text-xs">
            <div className="space-y-1" data-testid="purchasing-power-3x-rule">
              <p className="text-slate-400 flex items-center gap-1.5">
                <Home className="w-3.5 h-3.5 text-[#E5C77B]" aria-hidden="true" />
                Regra 3x Aluguel (Chile)
              </p>
              <p
                className={`font-semibold inline-flex items-center gap-1 ${
                  result.meets3xRentRule ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {result.meets3xRentRule ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                )}
                {result.meets3xRentRule ? 'Aprovado p/ locação' : 'Exige aval / depósito'}
              </p>
              <p className="text-[11px] text-slate-400 font-mono tabular-nums">
                Exige {formatBrl(result.required3xRentBrl)} (3× {formatBrl(result.monthlyRentBrl)})
              </p>
            </div>

            <div className="space-y-1">
              <p className="text-slate-400 flex items-center gap-1.5">
                <Wallet className="w-3.5 h-3.5 text-[#E5C77B]" aria-hidden="true" />
                Reserva de chegada
              </p>
              <p className="font-mono text-sm font-bold text-white tabular-nums">
                {formatBrl(result.arrivalReserveBrl)}
              </p>
              <p className="text-[11px] text-slate-400">
                {result.monthsToSaveArrivalReserve
                  ? `Monta em ~${result.monthsToSaveArrivalReserve} meses de sobra`
                  : 'Avaliar cidade mais econômica'}
              </p>
            </div>

            <div className="space-y-1">
              <p className="text-slate-400 flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-[#60A5FA]" aria-hidden="true" />
                Rota migratória aderente
              </p>
              <p className="text-xs text-slate-200 leading-relaxed">{result.suggestedVisaRoute}</p>
            </div>
          </div>
        </div>

        {/* 3 Lifestyle Tiers Visual Coverage */}
        <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-6 space-y-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h4 className="font-display text-base font-bold text-[#0B1628] dark:text-white">
              {isEsCL
                ? `Comparativa de 3 estilos de vida en ${result.city.shortName}`
                : `Quanto sua renda compromete em ${result.city.shortName}`}
            </h4>
            <span className="font-mono text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums">
              1 BRL = CLP {rate.brlToClp.toFixed(2).replace('.', ',')} · 1 USD = R${' '}
              {rate.usdBrl.toFixed(2).replace('.', ',')}
            </span>
          </div>

          <div className="space-y-4">
            {result.tiers.map((tier) => {
              const barPct = Math.min(100, tier.percentOfIncome);
              const barColor =
                tier.percentOfIncome <= 75
                  ? 'bg-emerald-600 dark:bg-emerald-500'
                  : tier.percentOfIncome <= 100
                    ? 'bg-[#0F3D91] dark:bg-[#3B82F6]'
                    : 'bg-rose-600 dark:bg-rose-500';
              return (
                <div key={tier.tierId} className="space-y-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#0B1628] dark:text-white inline-flex items-center gap-1.5">
                      {tier.covered && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      )}
                      {tier.label}
                    </span>
                    <span className="font-mono tabular-nums text-[#374151] dark:text-slate-300">
                      Custo: <strong>{formatBrl(tier.monthlyBrl)}</strong> (
                      {formatClpCompact(tier.monthlyClp)}) ·{' '}
                      <strong
                        className={
                          tier.covered
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }
                      >
                        {tier.covered
                          ? `Sobra ${formatBrl(tier.surplusBrl)}`
                          : `Faltam ${formatBrl(Math.abs(tier.surplusBrl))}`}
                      </strong>
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[#E5E7EB] dark:bg-[#1E2E47] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                  <p className="text-[11px] font-mono tabular-nums text-[#64748B] dark:text-slate-400">
                    {tier.percentOfIncome}% da renda mensal comprometida
                  </p>
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t border-[#E5E7EB] dark:border-[#1E2E47] flex flex-wrap items-center gap-3">
            {onRequestPdf && (
              <button
                type="button"
                onClick={() =>
                  onRequestPdf({
                    toolId: 'renda',
                    toolTitle: 'Estudo de Poder de Compra Brasil -> Chile',
                    headline: result.verdictHeadline,
                    subtitle: `Renda analisada: ${formatBrl(result.incomeBrl)}/mês (${formatUsd(result.incomeUsd)} · ${formatClpCompact(result.incomeClp)} · ${result.incomeUf} UF) em ${result.city.shortName}.`,
                    recommendedRoute: result.suggestedVisaRoute,
                    leadTemperature:
                      result.recommendedTier === 'confortavel' ||
                      result.recommendedTier === 'equilibrado'
                        ? 'Quente'
                        : 'Morno',
                    kpis: [
                      {
                        label: 'Renda Convertida',
                        value: formatBrl(result.incomeBrl),
                        sublabel: `${formatUsd(result.incomeUsd)} · ${formatClpCompact(result.incomeClp)}`,
                      },
                      {
                        label: 'Regra 3x Aluguel',
                        value: result.meets3xRentRule ? 'Aprovada' : 'Abaixo de 3x',
                        sublabel: `Exige ${formatBrl(result.required3xRentBrl)}/mês`,
                      },
                      {
                        label: 'Reserva Chegada',
                        value: formatBrl(result.arrivalReserveBrl),
                        sublabel: result.monthsToSaveArrivalReserve
                          ? `~${result.monthsToSaveArrivalReserve} meses de sobra`
                          : 'Avaliar outra cidade',
                      },
                    ],
                    sections: [
                      {
                        title: 'Cobertura por Padrão de Vida',
                        bullets: result.tiers.map(
                          (t) =>
                            `${t.label}: custo ${formatBrl(t.monthlyBrl)}/mês (${t.percentOfIncome}% da renda) · ${
                              t.covered
                                ? `Sobra ${formatBrl(t.surplusBrl)}`
                                : `Faltam ${formatBrl(Math.abs(t.surplusBrl))}`
                            }`,
                        ),
                      },
                      {
                        title: 'Regra de Locação & Enquadramento Migratório',
                        bullets: [
                          `Aluguel médio estimado: ${formatBrl(result.monthlyRentBrl)}/mês (${formatClpCompact(result.monthlyRentClp)}). Regra 3x das imobiliárias chilenas: ${result.meets3xRentRule ? 'Atendida' : `Requer ${formatBrl(result.required3xRentBrl)}/mês ou garantia adicional`}.`,
                          result.verdictExplanation,
                          result.suggestedVisaRoute,
                        ],
                      },
                    ],
                    consultantNotesSummary: `Poder de Compra: renda ${formatBrl(result.incomeBrl)}/mês (${formatUsd(result.incomeUsd)}) em ${result.city.shortName} (${household}), nível=${result.recommendedTier}, regra 3x=${result.meets3xRentRule ? 'OK' : 'Não'}.`,
                    whatsappSummary: result.whatsappSummary,
                    exchangeRateBrlClp: rate.brlToClp,
                    ufRateClp: rate.ufClp,
                  })
                }
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-xs font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                {isEsCL ? 'Descargar Estudio PDF Gratis' : 'Baixar Estudo de Renda PDF Grátis'}
              </button>
            )}
            {onSelectTool && (
              <button
                type="button"
                onClick={() => onSelectTool('residencia_fiscal')}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-lg text-xs font-semibold border border-[#D1D5DB] dark:border-[#2B3D5B] bg-[#F8FAFC] dark:bg-[#131D30] text-[#0B1628] dark:text-slate-100 hover:bg-[#F1F5F9] dark:hover:bg-[#1B2A44] transition-colors whitespace-nowrap"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" aria-hidden="true" />
                Simular Residência Fiscal
              </button>
            )}
            <a
              href={buildWhatsAppUrl(whatsapp, result.whatsappSummary)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-3 rounded-lg text-xs font-semibold border border-[#D1D5DB] dark:border-[#2B3D5B] bg-[#F8FAFC] dark:bg-[#131D30] text-[#0B1628] dark:text-slate-100 hover:bg-[#F1F5F9] dark:hover:bg-[#1B2A44] transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" aria-hidden="true" />
              WhatsApp
            </a>
            <button
              type="button"
              onClick={() => onNavigate('/diagnostico')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline whitespace-nowrap"
            >
              Diagnóstico
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
