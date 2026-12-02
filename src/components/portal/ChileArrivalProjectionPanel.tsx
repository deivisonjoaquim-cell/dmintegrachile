import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, CheckCircle2, Info, ShieldCheck, Snowflake } from 'lucide-react';
import type { CostDisplayCurrency } from '../../types/domain';
import {
  buildAnnualSeasonalProjection,
  clpToBrl,
  DEFAULT_UF_CLP_RATE,
  formatBrl,
  formatClp,
  formatClpCompact,
  formatDisplayCurrency,
  formatUf,
  type CostComparisonEstimate,
  type CostSimulatorInput,
} from '../../utils/chileCostOfLiving';

interface ChileArrivalProjectionPanelProps {
  simulatorInput: CostSimulatorInput;
  comparison: CostComparisonEstimate;
  displayCurrency: CostDisplayCurrency;
  withoutLocalGuarantor: boolean;
  onToggleWithoutLocalGuarantor: (value: boolean) => void;
}

export const ChileArrivalProjectionPanel: React.FC<ChileArrivalProjectionPanelProps> = ({
  simulatorInput,
  comparison,
  displayCurrency,
  withoutLocalGuarantor,
  onToggleWithoutLocalGuarantor,
}) => {
  const rate = simulatorInput.exchangeRateBrlClp;
  const ufRate = simulatorInput.ufRateClp || DEFAULT_UF_CLP_RATE;

  const seasonalSeries = useMemo(
    () => buildAnnualSeasonalProjection(simulatorInput),
    [simulatorInput],
  );

  const primaryAnnualClp = useMemo(
    () => seasonalSeries.reduce((acc, p) => acc + p.primaryClp, 0),
    [seasonalSeries],
  );
  const compareAnnualClp = useMemo(
    () =>
      comparison.compare
        ? seasonalSeries.reduce((acc, p) => acc + (p.compareClp || 0), 0)
        : null,
    [seasonalSeries, comparison.compare],
  );

  const winterPeakMonth = useMemo(
    () => seasonalSeries.reduce((best, p) => (p.primaryClp > best.primaryClp ? p : best), seasonalSeries[0]),
    [seasonalSeries],
  );
  const summerLowMonth = useMemo(
    () => seasonalSeries.reduce((best, p) => (p.primaryClp < best.primaryClp ? p : best), seasonalSeries[0]),
    [seasonalSeries],
  );
  const winterDeltaClp = Math.max(0, winterPeakMonth.primaryClp - summerLowMonth.primaryClp);

  const primaryName = comparison.primary.city.shortName;
  const compareName = comparison.compare?.city.shortName || '';

  const chartData = useMemo(
    () =>
      seasonalSeries.map((pt) => ({
        month: pt.monthLabel,
        [primaryName]:
          displayCurrency === 'BRL'
            ? pt.primaryBrl
            : displayCurrency === 'UF'
              ? Math.round((pt.primaryClp / ufRate) * 10) / 10
              : pt.primaryClp,
        ...(comparison.compare && typeof pt.compareClp === 'number'
          ? {
              [compareName]:
                displayCurrency === 'BRL'
                  ? pt.compareBrl
                  : displayCurrency === 'UF'
                    ? Math.round((pt.compareClp / ufRate) * 10) / 10
                    : pt.compareClp,
            }
          : {}),
      })),
    [seasonalSeries, displayCurrency, primaryName, compareName, comparison.compare, ufRate],
  );

  const arrival = comparison.primary.arrival;

  const arrivalItems = [
    {
      label: '1º Mês de Aluguel (Adiantado)',
      detail: 'Pago na assinatura do contrato de arriendo',
      clp: arrival.firstMonthRentClp,
    },
    {
      label: `Garantia (Mes de Garantía · ${arrival.guaranteeMonths}× aluguel)`,
      detail: withoutLocalGuarantor
        ? 'Sem aval/RUT local é comum exigir 2 meses de garantia'
        : 'Padrão com comprovação de renda ou aval chileno',
      clp: arrival.guaranteeDepositClp,
    },
    {
      label: 'Comissão Corretora (50% + 19% IVA)',
      detail:
        arrival.brokerFeeWithIvaClp > 0
          ? 'Taxa de corretagem padrão no Chile (59,5% de 1 aluguel)'
          : 'Isento em quartos/coliving negociados diretamente',
      clp: arrival.brokerFeeWithIvaClp,
    },
    {
      label: 'Notaría & Setup Inicial de Entrada',
      detail: 'Reconhecimento de firma, enxoval básico e ativação de serviços',
      clp: arrival.notaryAndSetupClp,
    },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" data-testid="chile-arrival-projection-panel">
      {/* Caixa de Chegada Detalhado + Regra 3x Aluguel */}
      <div className="lg:col-span-6 bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
          <div>
            <h3 className="font-display text-base font-bold text-[#0B1628] dark:text-white">
              Caixa de Chegada — {primaryName}
            </h3>
            <p className="text-xs text-[#475569] dark:text-slate-400">
              Detalhamento real do capital exigido para assinar contrato e se estabilizar nos 3 primeiros meses.
            </p>
          </div>
        </div>

        <label className="flex items-start gap-2.5 p-3 rounded-lg bg-[#F7F8FA] dark:bg-[#0B1220] border border-[#E5E7EB] dark:border-[#1E293B] cursor-pointer text-xs">
          <input
            type="checkbox"
            checked={withoutLocalGuarantor}
            onChange={(e) => onToggleWithoutLocalGuarantor(e.target.checked)}
            className="mt-0.5 rounded border-[#D1D5DB] dark:border-[#2C3F5E]"
          />
          <span className="text-[#0B1628] dark:text-slate-200 leading-snug">
            <strong>Chegada sem aval (fiador) ou histórico de RUT chileno</strong> — simula 2 meses de garantia em vez de 1 mês.
          </span>
        </label>

        <div className="divide-y divide-[#E5E7EB] dark:divide-[#1E293B]">
          {arrivalItems.map((row) => (
            <div key={row.label} className="py-2.5 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#0B1628] dark:text-white">{row.label}</p>
                <p className="text-[11px] text-[#64748B] dark:text-slate-400">{row.detail}</p>
              </div>
              <div className="text-right font-mono tabular-nums shrink-0">
                <p className="text-xs font-bold text-[#0B1628] dark:text-white">
                  {formatDisplayCurrency(row.clp, displayCurrency, rate, ufRate)}
                </p>
                <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                  {displayCurrency === 'BRL' ? formatClpCompact(row.clp) : formatBrl(clpToBrl(row.clp, rate))}
                </p>
              </div>
            </div>
          ))}

          <div className="py-3 flex items-center justify-between gap-3 bg-[#F7F8FA]/70 dark:bg-[#0B1220]/70 px-2.5 rounded-lg my-1">
            <span className="text-xs font-bold text-[#0B1628] dark:text-white">
              Total imediato para pegar as chaves (Mês 1)
            </span>
            <span className="font-mono text-sm font-bold tabular-nums text-[#0F3D91] dark:text-[#60A5FA]">
              {formatDisplayCurrency(arrival.moveInTotalClp, displayCurrency, rate, ufRate)}
            </span>
          </div>

          <div className="py-2.5 flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#0B1628] dark:text-white">
                Colchão de Segurança (3 meses de custo de vida)
              </p>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                Margem recomendada durante emissão do RUT, abertura bancária e adaptação
              </p>
            </div>
            <div className="text-right font-mono tabular-nums shrink-0">
              <p className="text-xs font-bold text-[#0B1628] dark:text-white">
                {formatDisplayCurrency(arrival.threeMonthsCushionClp, displayCurrency, rate, ufRate)}
              </p>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                {formatBrl(clpToBrl(arrival.threeMonthsCushionClp, rate))}
              </p>
            </div>
          </div>

          <div className="pt-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-[#0B1628] dark:text-white">
                Reserva Completa Recomendada (Entrada + 3 meses)
              </p>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400 font-mono tabular-nums">
                {formatClp(arrival.arrivalReserveClp)} · {formatBrl(arrival.arrivalReserveBrl)}
              </p>
            </div>
            <p className="font-mono text-lg font-bold tabular-nums text-[#070E1C] dark:text-white shrink-0">
              {formatDisplayCurrency(arrival.arrivalReserveClp, displayCurrency, rate, ufRate)}
            </p>
          </div>
        </div>

        {/* Regra 3x Aluguel das Imobiliárias Chilenas */}
        <div className="p-3.5 rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] space-y-1.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-[#0B1628] dark:text-white inline-flex items-center gap-1.5">
              {comparison.primary.meetsRentIncomeRule === true ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : comparison.primary.meetsRentIncomeRule === false ? (
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA] shrink-0" />
              )}
              Exigência de Renda p/ Aluguel (Regra 3×)
            </span>
            <span className="font-mono font-bold tabular-nums text-[#0B1628] dark:text-white">
              {formatBrl(comparison.primary.requiredMonthlyIncomeRentRuleBrl)}/mês
            </span>
          </div>
          <p className="text-[11px] text-[#475569] dark:text-slate-400 leading-relaxed">
            {comparison.primary.meetsRentIncomeRule === true
              ? `Sua renda informada atende ao piso de ${formatClp(comparison.primary.requiredMonthlyIncomeRentRuleClp)}/mês (3× o aluguel) exigido por corredoras chilenas.`
              : comparison.primary.meetsRentIncomeRule === false
                ? `A renda informada está abaixo de ${formatClp(comparison.primary.requiredMonthlyIncomeRentRuleClp)}/mês (3× o aluguel). Avalie coliving inicial, bairro alternativo ou comprovação conjunta (complementar renta).`
                : `Imobiliárias chilenas exigem renda líquida comprovada de pelo menos 3× o aluguel (${formatClp(comparison.primary.requiredMonthlyIncomeRentRuleClp)}). Informe sua renda mensal acima para validar.`}
          </p>
        </div>
      </div>

      {/* Projeção 12 Meses (Curva de Inverno / Calefação) */}
      <div className="lg:col-span-6 bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 space-y-4 min-w-0">
        <div>
          <h3 className="font-display text-base font-bold text-[#0B1628] dark:text-white flex items-center gap-2">
            <Snowflake className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA] shrink-0" />
            Projeção Sazonal 12 Meses (Verão vs. Inverno)
          </h3>
          <p className="text-xs text-[#475569] dark:text-slate-400">
            Variação real mês a mês incluindo o pico de aquecimento doméstico entre maio e setembro.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 border-y border-[#E5E7EB] dark:border-[#1E293B] py-3">
          <div>
            <p className="text-[11px] text-[#64748B] dark:text-slate-400">Orçamento Anual ({primaryName})</p>
            <p className="font-mono text-sm font-bold tabular-nums text-[#0B1628] dark:text-white">
              {formatDisplayCurrency(primaryAnnualClp, displayCurrency, rate, ufRate)}
            </p>
            <p className="text-[11px] font-mono tabular-nums text-[#64748B] dark:text-slate-400">
              {formatBrl(clpToBrl(primaryAnnualClp, rate))}/ano
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#64748B] dark:text-slate-400">Impacto Pico de Inverno (Jul)</p>
            <p className="font-mono text-sm font-bold tabular-nums text-[#0F3D91] dark:text-[#60A5FA]">
              +{formatClpCompact(winterDeltaClp)}/mês
            </p>
            <p className="text-[11px] font-mono tabular-nums text-[#64748B] dark:text-slate-400">
              +{formatBrl(clpToBrl(winterDeltaClp, rate))} vs. Jan
            </p>
          </div>
          {compareAnnualClp !== null && comparison.compare && (
            <div className="col-span-2 sm:col-span-1">
              <p className="text-[11px] text-[#64748B] dark:text-slate-400">Diferença Anual vs. {compareName}</p>
              <p
                className={`font-mono text-sm font-bold tabular-nums ${
                  compareAnnualClp < primaryAnnualClp
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                {compareAnnualClp < primaryAnnualClp ? '-' : '+'}
                {formatBrl(Math.abs(clpToBrl(compareAnnualClp - primaryAnnualClp, rate)))}
              </p>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                {compareAnnualClp < primaryAnnualClp
                  ? `${compareName} economiza no ano`
                  : `${primaryName} economiza no ano`}
              </p>
            </div>
          )}
        </div>

        <div className="w-full h-64 min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 12, left: 4, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
              <XAxis dataKey="month" interval={0} tick={{ fontSize: 11 }} />
              <YAxis
                tick={{ fontSize: 11 }}
                width={78}
                domain={[
                  (dataMin: number) => Math.max(0, Math.floor(dataMin * 0.86)),
                  (dataMax: number) => Math.ceil(dataMax * 1.06),
                ]}
                tickFormatter={(val: number) =>
                  displayCurrency === 'CLP'
                    ? formatClpCompact(val)
                    : displayCurrency === 'BRL'
                      ? `R$ ${Math.round(val / 1000)}k`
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
              <Area
                type="monotone"
                dataKey={primaryName}
                stroke="#3B82F6"
                fill="#3B82F6"
                fillOpacity={0.2}
                strokeWidth={2.2}
              />
              {comparison.compare && compareName && (
                <Area
                  type="monotone"
                  dataKey={compareName}
                  stroke="#D4B475"
                  fill="#D4B475"
                  fillOpacity={0.18}
                  strokeWidth={2.2}
                />
              )}
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="p-3 rounded-lg bg-[#F7F8FA] dark:bg-[#0B1220] border border-[#E5E7EB] dark:border-[#1E293B] text-[11px] text-[#475569] dark:text-slate-400 flex items-start gap-2">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#0F3D91] dark:text-[#60A5FA]" />
          <span>
            No Centro-Sul (Concepción, Temuco, Valdivia e Puerto Varas), calefação a pellet, parafina ou gás eleva as contas de maio a setembro. Em Punta Arenas, o gás natural estatal subsidiado mantém a curva mais suave.
          </span>
        </div>
      </div>
    </div>
  );
};
