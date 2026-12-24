import React, { useMemo, useState } from 'react';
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
import type {
  ChileCityId,
  ChileMacroZone,
  CostDisplayCurrency,
} from '../../types/domain';
import {
  CHILE_MACRO_ZONES,
  clpToBrl,
  clpToUf,
  DEFAULT_UF_CLP_RATE,
  formatBrl,
  formatClp,
  formatClpCompact,
  formatDisplayCurrency,
  formatUf,
  rankAllChileCitiesForProfile,
  type CostSimulatorInput,
} from '../../utils/chileCostOfLiving';

interface ChileCostRankingPanelProps {
  simulatorInput: Omit<CostSimulatorInput, 'compareCityId'>;
  compareCityId?: ChileCityId;
  trioCityIds?: ChileCityId[];
  displayCurrency: CostDisplayCurrency;
  onSelectPrimary: (id: ChileCityId) => void;
  onSelectCompare: (id: ChileCityId) => void;
  onToggleTrioCity?: (id: ChileCityId) => void;
}

export const ChileCostRankingPanel: React.FC<ChileCostRankingPanelProps> = ({
  simulatorInput,
  compareCityId,
  trioCityIds = [],
  displayCurrency,
  onSelectPrimary,
  onSelectCompare,
  onToggleTrioCity,
}) => {
  const [zoneFilter, setZoneFilter] = useState<ChileMacroZone | 'todas'>('todas');

  const ranked = useMemo(
    () => rankAllChileCitiesForProfile(simulatorInput, zoneFilter),
    [simulatorInput, zoneFilter],
  );

  const ufRate = simulatorInput.ufRateClp || DEFAULT_UF_CLP_RATE;

  const chartData = useMemo(
    () =>
      ranked.map((item) => ({
        id: item.city.id,
        name: item.city.shortName,
        value:
          displayCurrency === 'BRL'
            ? item.monthlyBrlTotal
            : displayCurrency === 'UF'
              ? item.monthlyUfTotal
              : item.monthlyClpTotal,
        clp: item.monthlyClpTotal,
        brl: item.monthlyBrlTotal,
        uf: item.monthlyUfTotal,
      })),
    [ranked, displayCurrency],
  );

  const chartHeight = Math.max(300, ranked.length * 32);

  return (
    <div className="space-y-5" data-testid="chile-cost-ranking-panel">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-bold text-[#0B1628] dark:text-white">
            Ranking das 16 Localidades para o Seu Perfil
          </h3>
          <p className="text-xs text-[#475569] dark:text-slate-400">
            Ordenado do menor ao maior custo mensal mantendo exatamente sua moradia, família, saúde, mobilidade e educação.
          </p>
        </div>

        <div
          className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#F7F8FA] dark:bg-[#0B1220] border border-[#E5E7EB] dark:border-[#1E293B] overflow-x-auto max-w-full shrink-0"
          role="tablist"
          aria-label="Filtrar ranking por macrorregião"
        >
          <button
            type="button"
            role="tab"
            aria-selected={zoneFilter === 'todas'}
            onClick={() => setZoneFilter('todas')}
            className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              zoneFilter === 'todas'
                ? 'bg-white dark:bg-[#111C30] text-[#0B1628] dark:text-white border border-[#D1D5DB] dark:border-[#24324A]'
                : 'text-[#475569] dark:text-slate-400 hover:text-[#0B1628] dark:hover:text-white'
            }`}
          >
            Todas (16)
          </button>
          {CHILE_MACRO_ZONES.map((z) => (
            <button
              key={z.id}
              type="button"
              role="tab"
              aria-selected={zoneFilter === z.id}
              onClick={() => setZoneFilter(z.id)}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                zoneFilter === z.id
                  ? 'bg-white dark:bg-[#111C30] text-[#0B1628] dark:text-white border border-[#D1D5DB] dark:border-[#24324A]'
                  : 'text-[#475569] dark:text-slate-400 hover:text-[#0B1628] dark:hover:text-white'
              }`}
            >
              {z.shortLabel}
            </button>
          ))}
        </div>
      </div>

      {/* Gráfico Horizontal Comparativo */}
      <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569] dark:text-slate-400">
          <span>
            Custo mensal estimado em <strong className="text-[#0B1628] dark:text-white">{displayCurrency}</strong>
          </span>
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#2563EB] inline-block" aria-hidden="true" />
              Cidade principal
            </span>
            {compareCityId && (
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#D4B475] inline-block" aria-hidden="true" />
                Cidade comparada
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#64748B] inline-block" aria-hidden="true" />
              Demais localidades
            </span>
          </div>
        </div>

        <div className="w-full min-w-0" style={{ height: `${chartHeight}px` }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" horizontal={false} />
              <XAxis
                type="number"
                tick={{ fontSize: 11 }}
                tickFormatter={(val: number) =>
                  displayCurrency === 'CLP'
                    ? formatClpCompact(val)
                    : displayCurrency === 'BRL'
                      ? `R$ ${Math.round(val).toLocaleString('pt-BR')}`
                      : `${val} UF`
                }
              />
              <YAxis type="category" dataKey="name" width={152} tick={{ fontSize: 11 }} />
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
              <Bar dataKey="value" name={`Custo Mensal (${displayCurrency})`} radius={[0, 4, 4, 0]}>
                {chartData.map((entry) => (
                  <Cell
                    key={entry.id}
                    fill={
                      entry.id === simulatorInput.cityId
                        ? '#2563EB'
                        : entry.id === compareCityId
                          ? '#D4B475'
                          : '#64748B'
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Tabela Tabular de Todas as Localidades */}
      <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F7F8FA] dark:bg-[#0B1220] border-b border-[#E5E7EB] dark:border-[#1E293B] text-[11px] font-semibold text-[#475569] dark:text-slate-400">
                <th className="py-2.5 pl-4 pr-2">#</th>
                <th className="py-2.5 pr-4">Localidade &amp; Região</th>
                <th className="py-2.5 pr-4 text-right">Aluguel (CLP / UF)</th>
                <th className="py-2.5 pr-4 text-right">Custo Mensal</th>
                <th className="py-2.5 pr-4 text-right">Pico Inverno</th>
                <th className="py-2.5 pr-4 text-right">vs. Principal</th>
                <th className="py-2.5 pr-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#1E293B]">
              {ranked.map((item) => {
                const isPrimary = item.city.id === simulatorInput.cityId;
                const isCompare = item.city.id === compareCityId && !isPrimary;
                return (
                  <tr
                    key={item.city.id}
                    className={
                      isPrimary
                        ? 'bg-[#EFF6FF]/60 dark:bg-[#13223D]/70'
                        : isCompare
                          ? 'bg-[#FEFCE8]/50 dark:bg-[#231E12]/60'
                          : 'hover:bg-[#F7F8FA]/80 dark:hover:bg-[#111C30]/50'
                    }
                  >
                    <td className="py-2.5 pl-4 pr-2 font-mono tabular-nums text-[#64748B] dark:text-slate-400">
                      {item.rank}
                    </td>
                    <td className="py-2.5 pr-4">
                      <p className="font-semibold text-[#0B1628] dark:text-white">
                        {item.city.name}
                      </p>
                      <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                        {item.city.region} · {item.city.shortTag}
                      </p>
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums whitespace-nowrap">
                      <p className="font-semibold text-[#0B1628] dark:text-slate-100">
                        {formatClpCompact(item.rentClp)}
                      </p>
                      <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                        {formatUf(item.rentUf)}
                      </p>
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums whitespace-nowrap">
                      <p className="font-bold text-[#0B1628] dark:text-white">
                        {formatDisplayCurrency(
                          item.monthlyClpTotal,
                          displayCurrency,
                          simulatorInput.exchangeRateBrlClp,
                          ufRate,
                        )}
                      </p>
                      <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                        {displayCurrency === 'BRL'
                          ? formatClpCompact(item.monthlyClpTotal)
                          : formatBrl(clpToBrl(item.monthlyClpTotal, simulatorInput.exchangeRateBrlClp))}
                      </p>
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums whitespace-nowrap text-[#475569] dark:text-slate-300">
                      {formatDisplayCurrency(
                        item.winterMonthlyClp,
                        displayCurrency,
                        simulatorInput.exchangeRateBrlClp,
                        ufRate,
                      )}
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums whitespace-nowrap">
                      {isPrimary ? (
                        <span className="font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
                          Referência
                        </span>
                      ) : (
                        <span
                          className={`font-semibold ${
                            item.diffVsPrimaryPercent < 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : item.diffVsPrimaryPercent > 0
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-[#64748B] dark:text-slate-400'
                          }`}
                        >
                          {item.diffVsPrimaryPercent > 0 ? '+' : ''}
                          {item.diffVsPrimaryPercent}%
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isPrimary}
                          onClick={() => onSelectPrimary(item.city.id)}
                          className="px-2 py-1 rounded-md border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-[11px] font-semibold text-[#0B1628] dark:text-white hover:bg-[#F1F5F9] dark:hover:bg-[#192842] disabled:opacity-40"
                        >
                          Principal
                        </button>
                        <button
                          type="button"
                          disabled={isPrimary || isCompare}
                          onClick={() => onSelectCompare(item.city.id)}
                          className="px-2 py-1 rounded-md border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-[11px] font-semibold text-[#475569] dark:text-slate-200 hover:bg-[#F1F5F9] dark:hover:bg-[#192842] disabled:opacity-40"
                        >
                          Comparar
                        </button>
                        {onToggleTrioCity && (() => {
                          const inTrio = trioCityIds.includes(item.city.id);
                          const trioFull = trioCityIds.length >= 3;
                          const onlyOneLeft = trioCityIds.length <= 1;
                          return (
                            <button
                              type="button"
                              disabled={(!inTrio && trioFull) || (inTrio && onlyOneLeft)}
                              onClick={() => onToggleTrioCity(item.city.id)}
                              title={
                                inTrio
                                  ? 'Remover do comparativo lado a lado'
                                  : trioFull
                                    ? 'Limite de 3 cidades atingido'
                                    : 'Adicionar ao comparativo lado a lado (até 3 cidades)'
                              }
                              className={`px-2 py-1 rounded-md border text-[11px] font-semibold transition-colors disabled:opacity-40 ${
                                inTrio
                                  ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50'
                                  : 'border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-[#0F3D91] dark:text-[#60A5FA] hover:bg-[#EFF6FF] dark:hover:bg-[#192842]'
                              }`}
                            >
                              {inTrio ? 'No trio' : '+ Trio'}
                            </button>
                          );
                        })()}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-2.5 bg-[#F7F8FA] dark:bg-[#0B1220] border-t border-[#E5E7EB] dark:border-[#1E293B] text-[11px] text-[#64748B] dark:text-slate-400 font-mono tabular-nums">
          Referência de conversão: 1 BRL = {simulatorInput.exchangeRateBrlClp} CLP · 1 UF ={' '}
          {formatClp(ufRate)} ({formatBrl(clpToBrl(ufRate, simulatorInput.exchangeRateBrlClp))}) · UF calculada em{' '}
          {clpToUf(ufRate, ufRate)} UF.
        </div>
      </div>
    </div>
  );
};
