import React, { useMemo } from 'react';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Info,
  MapPin,
  Plus,
  Snowflake,
  TrendingDown,
  Wallet,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  ChileCityId,
  CostDisplayCurrency,
} from '../../types/domain';
import {
  CHILE_CITY_PROFILES,
  CHILE_MACRO_ZONES,
  clpToBrl,
  DEFAULT_UF_CLP_RATE,
  formatBrl,
  formatClp,
  formatClpCompact,
  formatDisplayCurrency,
  formatUf,
  type CostSimulatorInput,
} from '../../utils/chileCostOfLiving';
import {
  buildMultiCityChartData,
  buildMultiCityComparison,
  COMPARISON_TRIO_PRESETS,
  MAX_COMPARISON_CITIES,
  pickNextAvailableCityId,
  replaceComparisonSlot,
} from '../../utils/chileMultiCityCompare';

interface ChileMultiCityComparePanelProps {
  selectedCityIds: ChileCityId[];
  simulatorInput: Omit<CostSimulatorInput, 'cityId' | 'compareCityId'>;
  primaryCityId: ChileCityId;
  displayCurrency: CostDisplayCurrency;
  onChangeSelectedCityIds: (nextIds: ChileCityId[]) => void;
  onSetPrimaryCity: (cityId: ChileCityId) => void;
}

const WINTER_LABELS: Record<'leve' | 'moderado' | 'frio' | 'rigoroso', string> = {
  leve: 'Leve',
  moderado: 'Moderado',
  frio: 'Frio',
  rigoroso: 'Rigoroso',
};

export const ChileMultiCityComparePanel: React.FC<ChileMultiCityComparePanelProps> = ({
  selectedCityIds,
  simulatorInput,
  primaryCityId,
  displayCurrency,
  onChangeSelectedCityIds,
  onSetPrimaryCity,
}) => {
  const ufRate = simulatorInput.ufRateClp || DEFAULT_UF_CLP_RATE;
  const exchangeRate = simulatorInput.exchangeRateBrlClp;

  const groupedByZone = useMemo(
    () =>
      CHILE_MACRO_ZONES.map((zone) => ({
        zone,
        cities: CHILE_CITY_PROFILES.filter((c) => c.macroZone === zone.id),
      })),
    [],
  );

  const comparison = useMemo(
    () => buildMultiCityComparison(selectedCityIds, simulatorInput),
    [selectedCityIds, simulatorInput],
  );

  const chartData = useMemo(
    () => buildMultiCityChartData(comparison, displayCurrency),
    [comparison, displayCurrency],
  );

  const cheapestCity = comparison.columns.find((c) => c.cityId === comparison.cheapestMonthlyCityId);
  const priciestCity = comparison.columns.find((c) => c.cityId === comparison.priciestMonthlyCityId);
  const cheapestArrivalCity = comparison.columns.find(
    (c) => c.cityId === comparison.cheapestArrivalCityId,
  );

  const canAddMore = comparison.columns.length < MAX_COMPARISON_CITIES;

  const handleAddSlot = () => {
    const nextId = pickNextAvailableCityId(comparison.columns.map((c) => c.cityId));
    if (!nextId) return;
    onChangeSelectedCityIds([...comparison.columns.map((c) => c.cityId), nextId]);
  };

  const handleRemoveSlot = (slotIdx: number) => {
    if (comparison.columns.length <= 1) return;
    onChangeSelectedCityIds(
      comparison.columns.filter((_, idx) => idx !== slotIdx).map((c) => c.cityId),
    );
  };

  const handleReplaceSlot = (slotIdx: number, nextCityId: ChileCityId) => {
    onChangeSelectedCityIds(
      replaceComparisonSlot(
        comparison.columns.map((c) => c.cityId),
        slotIdx,
        nextCityId,
      ),
    );
  };

  const formatSecondary = (clp: number) =>
    displayCurrency === 'BRL'
      ? formatClpCompact(clp)
      : formatBrl(clpToBrl(clp, exchangeRate));

  const gridColClass =
    comparison.columns.length === 1
      ? 'grid-cols-1 max-w-xl'
      : comparison.columns.length === 2
        ? 'grid-cols-1 md:grid-cols-2'
        : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';

  return (
    <div className="space-y-5" data-testid="chile-multi-city-compare-panel">
      {/* 1. Seletor das até 3 cidades + presets rápidos */}
      <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-[#0B1628] dark:text-white">
              Comparativo lado a lado (até {MAX_COMPARISON_CITIES} cidades)
            </h3>
            <p className="text-xs text-[#475569] dark:text-slate-400">
              Escolha livremente quais localidades comparar mantendo o mesmo perfil familiar, moradia, saúde, câmbio e UF.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {COMPARISON_TRIO_PRESETS.map((preset) => {
              const isActive =
                comparison.columns.length === preset.cityIds.length &&
                preset.cityIds.every((id, idx) => comparison.columns[idx]?.cityId === id);
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onChangeSelectedCityIds([...preset.cityIds])}
                  className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    isActive
                      ? 'border-[#0F3D91] bg-[#EFF6FF] text-[#0F3D91] dark:border-[#60A5FA] dark:bg-[#13223D] dark:text-[#93C5FD]'
                      : 'border-[#E5E7EB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#111C30] text-[#475569] dark:text-slate-300 hover:border-[#0F3D91]/50 hover:text-[#0B1628] dark:hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {comparison.columns.map((col, idx) => (
            <div
              key={`${col.cityId}-${idx}`}
              className="rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1220] p-3 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={`multi-city-slot-${idx}`}
                  className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#334155] dark:text-slate-200"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: col.accentColor }}
                    aria-hidden="true"
                  />
                  Cidade {idx + 1}
                </label>

                {comparison.columns.length > 1 && (
                  <button
                    type="button"
                    data-testid={`multi-city-remove-${idx}`}
                    onClick={() => handleRemoveSlot(idx)}
                    aria-label={`Remover ${col.estimate.city.shortName} da comparação`}
                    className="p-1 rounded-md text-[#64748B] hover:text-rose-600 hover:bg-rose-50 dark:text-slate-400 dark:hover:text-rose-400 dark:hover:bg-rose-950/40 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              <select
                id={`multi-city-slot-${idx}`}
                data-testid={`multi-city-select-${idx}`}
                value={col.cityId}
                onChange={(e) => handleReplaceSlot(idx, e.target.value as ChileCityId)}
                className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-xs font-semibold text-[#0B1628] dark:text-white focus:outline-none focus:border-[#0F3D91]"
              >
                {groupedByZone.map(({ zone, cities }) => (
                  <optgroup key={zone.id} label={zone.label}>
                    {cities.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.shortName} — {c.region}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
          ))}

          {canAddMore && (
            <button
              type="button"
              data-testid="multi-city-add-slot"
              onClick={handleAddSlot}
              className="rounded-lg border border-dashed border-[#CBD5E1] dark:border-[#2C3F5E] bg-[#F8FAFC]/60 dark:bg-[#0B1220]/60 hover:border-[#0F3D91] hover:bg-[#EFF6FF]/40 dark:hover:border-[#60A5FA] dark:hover:bg-[#13223D]/40 p-3 flex flex-col items-center justify-center gap-1.5 min-h-[82px] text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Adicionar {comparison.columns.length + 1}ª cidade</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. Resumo Executivo da Economia entre as Cidades */}
      {comparison.hasMultipleCities && cheapestCity && priciestCity && (
        <div
          className="grid grid-cols-1 md:grid-cols-3 gap-3"
          data-testid="multi-city-summary-strip"
        >
          <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-4 space-y-1">
            <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1.5">
              <TrendingDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              Menor custo mensal
            </p>
            <p className="font-display text-base font-bold text-[#0B1628] dark:text-white truncate">
              {cheapestCity.estimate.city.shortName}
            </p>
            <p className="text-xs font-mono tabular-nums text-[#475569] dark:text-slate-300">
              {formatDisplayCurrency(cheapestCity.estimate.monthlyClpTotal, displayCurrency, exchangeRate, ufRate)}/mês
              <span className="text-[#94A3B8] mx-1.5">·</span>
              {formatSecondary(cheapestCity.estimate.monthlyClpTotal)}
            </p>
          </div>

          <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-4 space-y-1">
            <p className="text-[11px] font-semibold text-[#0F3D91] dark:text-[#60A5FA] inline-flex items-center gap-1.5">
              <Wallet className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              Economia máxima mensal
            </p>
            <p className="font-display text-base font-bold font-mono tabular-nums text-[#0B1628] dark:text-white">
              {formatDisplayCurrency(comparison.maxMonthlySavingsClp, displayCurrency, exchangeRate, ufRate)}
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 ml-1.5">
                (−{comparison.maxMonthlySavingsPercent}%)
              </span>
            </p>
            <p className="text-[11px] text-[#64748B] dark:text-slate-400 truncate">
              {cheapestCity.estimate.city.shortName} vs. {priciestCity.estimate.city.shortName}
            </p>
          </div>

          <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-4 space-y-1">
            <p className="text-[11px] font-semibold text-[#B45309] dark:text-[#E5C77B] inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              Menor caixa na chegada
            </p>
            <p className="font-display text-base font-bold text-[#0B1628] dark:text-white truncate">
              {cheapestArrivalCity?.estimate.city.shortName}
            </p>
            <p className="text-xs font-mono tabular-nums text-[#475569] dark:text-slate-300">
              {cheapestArrivalCity
                ? formatDisplayCurrency(
                    cheapestArrivalCity.estimate.arrivalReserveClp,
                    displayCurrency,
                    exchangeRate,
                    ufRate,
                  )
                : '—'}
              <span className="text-[#94A3B8] mx-1.5">·</span>
              entrada + 3 meses
            </p>
          </div>
        </div>
      )}

      {/* 3. Cartões Lado a Lado */}
      <div className={`grid ${gridColClass} gap-4`}>
        {comparison.columns.map((col) => {
          const isPrimary = col.cityId === primaryCityId;
          const { city } = col.estimate;
          return (
            <article
              key={col.cityId}
              data-testid={`multi-city-card-${col.cityId}`}
              className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl overflow-hidden flex flex-col"
              style={{ borderTopWidth: '3px', borderTopColor: col.accentColor }}
            >
              <div className="p-5 flex-1 flex flex-col gap-4">
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="font-display text-base font-bold text-[#0B1628] dark:text-white leading-tight truncate">
                        {city.shortName}
                      </h4>
                      <p className="text-[11px] text-[#64748B] dark:text-slate-400 truncate mt-0.5">
                        {city.region} · {city.shortTag}
                      </p>
                    </div>
                    {col.isCheapestMonthly && (
                      <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap shrink-0">
                        Mais econômica
                      </span>
                    )}
                  </div>
                </div>

                {/* Custo Mensal Total */}
                <div className="pb-3.5 border-b border-[#E5E7EB] dark:border-[#1E293B]">
                  <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                    Custo mensal estimado
                  </p>
                  <p className="font-display text-2xl font-bold font-mono tabular-nums text-[#0B1628] dark:text-white tracking-tight mt-0.5">
                    {formatDisplayCurrency(col.estimate.monthlyClpTotal, displayCurrency, exchangeRate, ufRate)}
                  </p>
                  <p className="text-xs font-mono tabular-nums text-[#64748B] dark:text-slate-400 mt-0.5">
                    {formatSecondary(col.estimate.monthlyClpTotal)}
                    <span className="mx-1.5 text-[#CBD5E1] dark:text-slate-600">·</span>
                    {formatUf(col.estimate.monthlyUfTotal)}
                  </p>

                  {comparison.hasMultipleCities && (
                    <p
                      className={`text-[11px] font-mono font-semibold mt-2 ${
                        col.diffVsCheapestMonthlyClp === 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {col.diffVsCheapestMonthlyClp === 0
                        ? 'Referência de menor custo'
                        : `+${formatDisplayCurrency(col.diffVsCheapestMonthlyClp, displayCurrency, exchangeRate, ufRate)} (+${col.diffVsCheapestPercent}%) vs. mais econômica`}
                    </p>
                  )}
                </div>

                {/* Métricas Chave */}
                <dl className="grid grid-cols-2 gap-x-3 gap-y-2.5 text-xs">
                  <div>
                    <dt className="text-[11px] text-[#64748B] dark:text-slate-400">Aluguel</dt>
                    <dd className="font-mono font-semibold tabular-nums text-[#0B1628] dark:text-slate-100">
                      {formatDisplayCurrency(col.estimate.rentClp, displayCurrency, exchangeRate, ufRate)}
                    </dd>
                    <dd className="text-[10.5px] font-mono text-[#64748B] dark:text-slate-400">
                      {formatUf(col.estimate.rentUf)}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-[11px] text-[#64748B] dark:text-slate-400">Pico inverno</dt>
                    <dd className="font-mono font-semibold tabular-nums text-[#0B1628] dark:text-slate-100">
                      {formatDisplayCurrency(col.winterMonthlyClp, displayCurrency, exchangeRate, ufRate)}
                    </dd>
                    <dd className="text-[10.5px] text-[#64748B] dark:text-slate-400 inline-flex items-center gap-1">
                      <Snowflake className="w-2.5 h-2.5 text-sky-500" aria-hidden="true" />
                      {WINTER_LABELS[city.winterSeverity]}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-[11px] text-[#64748B] dark:text-slate-400">Caixa chegada</dt>
                    <dd className="font-mono font-semibold tabular-nums text-[#0B1628] dark:text-slate-100">
                      {formatDisplayCurrency(
                        col.estimate.arrivalReserveClp,
                        displayCurrency,
                        exchangeRate,
                        ufRate,
                      )}
                    </dd>
                    <dd className="text-[10.5px] text-[#64748B] dark:text-slate-400">
                      Entrada + 3 meses
                    </dd>
                  </div>

                  <div>
                    <dt className="text-[11px] text-[#64748B] dark:text-slate-400">Renda 3× aluguel</dt>
                    <dd className="font-mono font-semibold tabular-nums text-[#0B1628] dark:text-slate-100">
                      {formatDisplayCurrency(
                        col.estimate.requiredMonthlyIncomeRentRuleClp,
                        displayCurrency,
                        exchangeRate,
                        ufRate,
                      )}
                    </dd>
                    <dd className="text-[10.5px] text-[#64748B] dark:text-slate-400">
                      {city.leasesOftenInUf ? 'Contratos em UF' : 'Comum em CLP'}
                    </dd>
                  </div>
                </dl>

                {/* Cobertura da renda informada */}
                {col.estimate.incomeCoveragePercent !== null && (
                  <div className="pt-2 border-t border-[#E5E7EB]/80 dark:border-[#1E293B]/80 flex items-center justify-between text-xs">
                    <span className="text-[#64748B] dark:text-slate-400">Cobertura da renda</span>
                    <span
                      className={`font-mono font-bold tabular-nums ${
                        col.estimate.incomeCoveragePercent >= 100
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {col.estimate.incomeCoveragePercent}%
                    </span>
                  </div>
                )}

                {/* Destaque local */}
                <p className="text-[11px] text-[#475569] dark:text-slate-400 leading-relaxed flex items-start gap-1.5 mt-auto pt-2 border-t border-[#E5E7EB]/70 dark:border-[#1E293B]/70">
                  <Info className="w-3.5 h-3.5 text-[#C9A86A] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{city.localInsights[0]}</span>
                </p>
              </div>

              <div className="px-5 py-3 bg-[#F8FAFC] dark:bg-[#0B1220] border-t border-[#E5E7EB] dark:border-[#1E293B] flex items-center justify-between gap-2">
                <span className="text-[11px] text-[#64748B] dark:text-slate-400 inline-flex items-center gap-1 truncate">
                  <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                  {city.name.split('/')[0].trim()}
                </span>
                <button
                  type="button"
                  disabled={isPrimary}
                  onClick={() => onSetPrimaryCity(col.cityId)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline disabled:text-emerald-700 dark:disabled:text-emerald-400 disabled:no-underline whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-default"
                >
                  {isPrimary ? (
                    'Cidade principal'
                  ) : (
                    <>
                      Definir principal
                      <ArrowRight className="w-3 h-3" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* 4. Tabela Matricial Categoria por Categoria */}
      <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E5E7EB] dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="font-display text-sm font-bold text-[#0B1628] dark:text-white">
              Comparativo categoria por categoria ({displayCurrency})
            </h4>
            <p className="text-[11px] text-[#64748B] dark:text-slate-400">
              O menor valor de cada linha fica destacado em verde para facilitar a leitura das diferenças.
            </p>
          </div>
          <span className="text-[11px] font-mono tabular-nums text-[#64748B] dark:text-slate-400">
            1 BRL = {exchangeRate} CLP · 1 UF = {formatClpCompact(ufRate)}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F8FAFC] dark:bg-[#0B1220] border-b border-[#E5E7EB] dark:border-[#1E293B] text-[11px] font-semibold text-[#475569] dark:text-slate-400">
                <th className="py-2.5 pl-5 pr-4 min-w-[180px]">Categoria</th>
                {comparison.columns.map((col) => (
                  <th key={col.cityId} className="py-2.5 px-4 text-right min-w-[140px]">
                    <span className="inline-flex items-center justify-end gap-1.5 text-[#0B1628] dark:text-white font-bold">
                      <span
                        className="w-2 h-2 rounded-xs shrink-0"
                        style={{ backgroundColor: col.accentColor }}
                        aria-hidden="true"
                      />
                      {col.estimate.city.shortName}
                    </span>
                  </th>
                ))}
                {comparison.hasMultipleCities && (
                  <th className="py-2.5 pl-4 pr-5 text-right min-w-[120px]">Diferença</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#1E293B]">
              {comparison.categoryRows.map((row) => (
                <tr key={row.key} className="hover:bg-[#F8FAFC]/80 dark:hover:bg-[#111C30]/50">
                  <td className="py-2.5 pl-5 pr-4 font-semibold text-[#0B1628] dark:text-slate-100">
                    {row.label}
                  </td>
                  {row.values.map((cell) => (
                    <td
                      key={cell.cityId}
                      className={`py-2.5 px-4 text-right font-mono tabular-nums whitespace-nowrap ${
                        cell.isLowest
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 font-bold'
                          : cell.isHighest
                            ? 'text-amber-800 dark:text-amber-300'
                            : 'text-[#0B1628] dark:text-slate-200'
                      }`}
                    >
                      <p>
                        {formatDisplayCurrency(cell.clp, displayCurrency, exchangeRate, ufRate)}
                      </p>
                      <p className="text-[10.5px] opacity-75">{cell.sharePercent}%</p>
                    </td>
                  ))}
                  {comparison.hasMultipleCities && (
                    <td className="py-2.5 pl-4 pr-5 text-right font-mono tabular-nums whitespace-nowrap text-[#64748B] dark:text-slate-400">
                      {row.spreadClp > 0
                        ? formatDisplayCurrency(row.spreadClp, displayCurrency, exchangeRate, ufRate)
                        : '—'}
                    </td>
                  )}
                </tr>
              ))}
              {/* Total Mensal */}
              <tr className="bg-[#F8FAFC] dark:bg-[#0B1220] border-t-2 border-[#CBD5E1] dark:border-[#24324A] font-bold">
                <td className="py-3 pl-5 pr-4 text-[#0B1628] dark:text-white">
                  Total mensal
                </td>
                {comparison.columns.map((col) => (
                  <td
                    key={col.cityId}
                    className={`py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap ${
                      col.isCheapestMonthly
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-[#0B1628] dark:text-white'
                    }`}
                  >
                    {formatDisplayCurrency(
                      col.estimate.monthlyClpTotal,
                      displayCurrency,
                      exchangeRate,
                      ufRate,
                    )}
                  </td>
                ))}
                {comparison.hasMultipleCities && (
                  <td className="py-3 pl-4 pr-5 text-right font-mono tabular-nums whitespace-nowrap text-[#0F3D91] dark:text-[#60A5FA]">
                    {comparison.maxMonthlySavingsClp > 0
                      ? formatDisplayCurrency(
                          comparison.maxMonthlySavingsClp,
                          displayCurrency,
                          exchangeRate,
                          ufRate,
                        )
                      : '—'}
                  </td>
                )}
              </tr>
              {/* Pico no Inverno */}
              <tr>
                <td className="py-2.5 pl-5 pr-4 text-[#475569] dark:text-slate-300 font-medium">
                  Pico mensal no inverno (mai–set)
                </td>
                {comparison.columns.map((col) => (
                  <td
                    key={col.cityId}
                    className="py-2.5 px-4 text-right font-mono tabular-nums whitespace-nowrap text-[#475569] dark:text-slate-300"
                  >
                    {formatDisplayCurrency(col.winterMonthlyClp, displayCurrency, exchangeRate, ufRate)}
                  </td>
                ))}
                {comparison.hasMultipleCities && <td className="py-2.5 pl-4 pr-5" />}
              </tr>
              {/* Reserva de Chegada */}
              <tr>
                <td className="py-2.5 pl-5 pr-4 text-[#475569] dark:text-slate-300 font-medium">
                  Reserva recomendada (entrada + 3 meses)
                </td>
                {comparison.columns.map((col) => (
                  <td
                    key={col.cityId}
                    className={`py-2.5 px-4 text-right font-mono tabular-nums whitespace-nowrap ${
                      col.isCheapestArrival
                        ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                        : 'text-[#475569] dark:text-slate-300'
                    }`}
                  >
                    {formatDisplayCurrency(
                      col.estimate.arrivalReserveClp,
                      displayCurrency,
                      exchangeRate,
                      ufRate,
                    )}
                  </td>
                ))}
                {comparison.hasMultipleCities && <td className="py-2.5 pl-4 pr-5" />}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. Gráfico Agrupado por Categoria */}
      <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 space-y-3 min-w-0">
        <h4 className="font-display text-sm font-bold text-[#0B1628] dark:text-white inline-flex items-center gap-1.5">
          <BarChart3 className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA]" aria-hidden="true" />
          Comparação visual por categoria ({displayCurrency})
        </h4>
        <div className="w-full h-72 min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} />
              <YAxis
                tick={{ fontSize: 11 }}
                width={72}
                tickFormatter={(val: number) =>
                  displayCurrency === 'CLP'
                    ? formatClpCompact(val)
                    : displayCurrency === 'BRL'
                      ? `R$ ${Math.round(val).toLocaleString('pt-BR')}`
                      : `${val} UF`
                }
              />
              <Tooltip
                formatter={(val) => {
                  const num = Number(val ?? 0);
                  return displayCurrency === 'CLP'
                    ? formatClp(num)
                    : displayCurrency === 'BRL'
                      ? formatBrl(num)
                      : formatUf(num);
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              {comparison.columns.map((col) => (
                <Bar
                  key={col.cityId}
                  dataKey={col.cityId}
                  name={col.estimate.city.shortName}
                  fill={col.accentColor}
                  radius={[4, 4, 0, 0]}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
