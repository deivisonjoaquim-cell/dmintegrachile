import React, { useMemo, useState } from 'react';
import { ArrowRight, Calculator, ShieldCheck, TrendingUp } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useLiveExchangeRate } from '../../hooks/useLiveExchangeRate';
import { FALLBACK_BRL_TO_CLP } from '../../services/exchangeRateService';
import type { CurrencyCode, PartnerCategory } from '../../types/domain';
import {
  calculatePartnerPartnershipRoi,
  getPartnerBenchmark,
  PARTNER_VERTICAL_BENCHMARKS,
} from '../../utils/attractionUpgradesEngine';
import { formatClp } from '../../utils/chileCostOfLiving';
import { translatePartnerCategory } from '../../utils/partnerHelpers';

interface PartnerRoiSimulatorProps {
  onApplyWithProjection: (payload: {
    category: PartnerCategory;
    currency: CurrencyCode;
    suggestedProposalText: string;
  }) => void;
}

function formatBrl(value: number): string {
  return `R$ ${Math.round(value).toLocaleString('pt-BR')}`;
}

export const PartnerRoiSimulator: React.FC<PartnerRoiSimulatorProps> = ({
  onApplyWithProjection,
}) => {
  const { locale } = useLanguage();
  const isEs = locale === 'es-CL';
  const { rate } = useLiveExchangeRate({ autoRefreshMs: 5 * 60 * 1000 });
  const brlToClp = rate.brlToClp > 50 ? rate.brlToClp : FALLBACK_BRL_TO_CLP;

  const [category, setCategory] = useState<PartnerCategory>('Imobiliária');
  const [averageTicketBrl, setAverageTicketBrl] = useState<number>(3800);
  const [monthlyCapacity, setMonthlyCapacity] = useState<number>(6);

  const handleSelectVertical = (nextCat: PartnerCategory) => {
    setCategory(nextCat);
    const bench = getPartnerBenchmark(nextCat);
    setAverageTicketBrl(bench.defaultTicketBrl);
    setMonthlyCapacity(bench.defaultMonthlyLeads);
  };

  const result = useMemo(
    () =>
      calculatePartnerPartnershipRoi({
        category,
        averageTicketBrl,
        monthlyReferralsCapacity: monthlyCapacity,
        brlToClp,
      }),
    [category, averageTicketBrl, monthlyCapacity, brlToClp],
  );

  const handleApply = () => {
    const suggestedProposalText = isEs
      ? `Capacidad mensual estimada: ${monthlyCapacity} familias/clientes en ${translatePartnerCategory(category, locale)} (ticket medio ref. ${formatBrl(averageTicketBrl)}). Interés en alianza con atención prioritaria y condiciones reservadas.`
      : `Capacidade mensal estimada: ${monthlyCapacity} famílias/clientes em ${category} (ticket médio ref. ${formatBrl(averageTicketBrl)}). Interesse em parceria com atendimento prioritário e condição comercial reservada.`;

    onApplyWithProjection({
      category,
      currency: result.benchmark.defaultCurrency,
      suggestedProposalText,
    });
  };

  return (
    <section
      aria-labelledby="partner-roi-sim-title"
      className="bg-[#F7F8FA] dark:bg-[#070B12] border-t border-[#E5E7EB] dark:border-[#1E293B]"
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-14 lg:py-20 space-y-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.06em] text-[#0F3D91] dark:text-[#60A5FA]">
              {isEs
                ? 'Simulador de retorno B2B · Sin cuota mensual'
                : 'Simulador de retorno B2B · Zero mensalidade fixa'}
            </p>
            <h2
              id="partner-roi-sim-title"
              className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1628] dark:text-white text-balance"
            >
              {isEs
                ? 'Estima el potencial de facturación al atender clientes de D&M Integra Chile'
                : 'Estime o potencial de faturamento atendendo clientes da D&M Integra Chile'}
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[#4B5563] dark:text-slate-300 max-w-md leading-relaxed">
            {isEs
              ? 'Selecciona tu especialidad, ticket promedio y capacidad mensual para ver el retorno estimado en BRL y CLP.'
              : 'Escolha sua especialidade, ticket médio e capacidade mensal para projetar o potencial de receita em R$ e CLP.'}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Controles à esquerda */}
          <div className="lg:col-span-7 bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-2xl p-6 sm:p-8 space-y-6 flex flex-col justify-between">
            <div className="space-y-5">
              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-[#0B1628] dark:text-slate-200">
                  {isEs ? '1. Especialidad de tu empresa' : '1. Especialidade da sua empresa'}
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {PARTNER_VERTICAL_BENCHMARKS.map((item) => {
                    const active = item.category === category;
                    return (
                      <button
                        key={item.category}
                        type="button"
                        onClick={() => handleSelectVertical(item.category)}
                        className={`px-3 py-2.5 rounded-lg border text-xs font-semibold text-left transition-colors min-h-[42px] truncate ${
                          active
                            ? 'bg-[#0B1628] dark:bg-[#E5C77B] text-white dark:text-[#0B1628] border-[#0B1628] dark:border-[#E5C77B]'
                            : 'bg-[#F7F8FA] dark:bg-[#111C30] text-[#0B1628] dark:text-slate-200 border-[#E5E7EB] dark:border-[#1E2E47] hover:border-[#0F3D91] dark:hover:border-[#60A5FA]'
                        }`}
                      >
                        {translatePartnerCategory(item.category, locale)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2 border-t border-[#E5E7EB] dark:border-[#1E293B]">
                <label className="block space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#0B1628] dark:text-slate-200">
                      {isEs ? '2. Ticket promedio (ref. BRL)' : '2. Ticket médio por cliente (R$)'}
                    </span>
                    <span className="font-mono font-bold text-[#0F3D91] dark:text-[#E5C77B] tabular-nums">
                      {formatBrl(averageTicketBrl)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={500}
                    max={15000}
                    step={250}
                    value={averageTicketBrl}
                    onChange={(e) => setAverageTicketBrl(Number(e.target.value))}
                    className="w-full accent-[#0F3D91] dark:accent-[#E5C77B]"
                  />
                  <div className="flex justify-between text-[11px] font-mono text-slate-400 tabular-nums">
                    <span>R$ 500</span>
                    <span>≈ {formatClp(averageTicketBrl * brlToClp)}</span>
                    <span>R$ 15.000</span>
                  </div>
                </label>

                <label className="block space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#0B1628] dark:text-slate-200">
                      {isEs ? '3. Derivaciones/mes que puedes atender' : '3. Indicações/mês que consegue atender'}
                    </span>
                    <span className="font-mono font-bold text-[#0F3D91] dark:text-[#E5C77B] tabular-nums">
                      {monthlyCapacity}/mês
                    </span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={20}
                    step={1}
                    value={monthlyCapacity}
                    onChange={(e) => setMonthlyCapacity(Number(e.target.value))}
                    className="w-full accent-[#0F3D91] dark:accent-[#E5C77B]"
                  />
                  <div className="flex justify-between text-[11px] font-mono text-slate-400 tabular-nums">
                    <span>2 / mês</span>
                    <span>
                      {isEs ? 'Conversión ref.' : 'Conversão ref.'} {result.benchmark.conversionRatePct}%
                    </span>
                    <span>20 / mês</span>
                  </div>
                </label>
              </div>
            </div>

            <div className="pt-4 border-t border-[#E5E7EB] dark:border-[#1E293B] space-y-2 text-xs text-[#4B5563] dark:text-slate-300">
              <p>
                <strong className="text-[#0B1628] dark:text-white">
                  {isEs ? 'Momento de la derivación:' : 'Momento exato da indicação:'}
                </strong>{' '}
                {isEs ? result.benchmark.journeyStageEs : result.benchmark.journeyStagePt}
              </p>
              <p>
                <strong className="text-[#0B1628] dark:text-white">
                  {isEs ? 'Perfil atendido:' : 'Perfil do cliente:'}
                </strong>{' '}
                {isEs ? result.benchmark.clientProfileEs : result.benchmark.clientProfilePt}
              </p>
              <p>
                <strong className="text-[#0B1628] dark:text-white">
                  {isEs ? 'Diferencial comercial:' : 'Diferencial comercial:'}
                </strong>{' '}
                {isEs ? result.benchmark.differentiatorEs : result.benchmark.differentiatorPt}
              </p>
            </div>
          </div>

          {/* Resultado executivo à direita */}
          <div className="lg:col-span-5 bg-[#070E1C] text-white border border-[#C9A86A]/45 rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#E5C77B]">
                  <Calculator className="w-4 h-4" aria-hidden="true" />
                  {isEs ? 'Proyección estimada' : 'Projeção estimada'}
                </span>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                  1 BRL ≈ {Math.round(brlToClp)} CLP
                </span>
              </div>

              <div className="space-y-1 pb-5 border-b border-white/10">
                <p className="text-xs text-slate-400">
                  {isEs ? 'Potencial anual de ingresos adicionales' : 'Potencial anual de receita adicional'}
                </p>
                <p className="font-mono text-3xl sm:text-4xl font-bold text-[#E5C77B] tabular-nums">
                  {formatBrl(result.estimatedAnnualRevenueBrl)}
                </p>
                <p className="font-mono text-xs text-slate-300 tabular-nums">
                  ≈ {formatClp(result.estimatedAnnualRevenueClp)} / {isEs ? 'año' : 'ano'}
                </p>
              </div>

              <dl className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <dt className="text-slate-400">{isEs ? 'Mensual estimado' : 'Receita mensal est.'}</dt>
                  <dd className="font-mono text-base font-bold text-white tabular-nums mt-0.5">
                    {formatBrl(result.estimatedMonthlyRevenueBrl)}
                  </dd>
                  <dd className="font-mono text-[11px] text-slate-400 tabular-nums">
                    ~{result.estimatedMonthlyClients} {isEs ? 'cierres/mes' : 'fechamentos/mês'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">{isEs ? 'Cuota mensual D&M' : 'Mensalidade fixa D&M'}</dt>
                  <dd className="font-mono text-base font-bold text-emerald-400 tabular-nums mt-0.5">
                    R$ 0
                  </dd>
                  <dd className="text-[11px] text-slate-400">
                    {isEs ? 'Sin costo fijo' : 'Zero custo fixo'}
                  </dd>
                </div>
                <div className="col-span-2 pt-3 border-t border-white/10 flex items-start gap-2.5">
                  <TrendingUp className="w-4 h-4 text-[#E5C77B] shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {isEs ? (
                      <>
                        Ahorro estimado de{' '}
                        <strong className="font-mono text-white tabular-nums">
                          {formatBrl(result.estimatedSavedAdsBudgetAnnualBrl)}/año
                        </strong>{' '}
                        frente a campañas pagas para captar familias calificadas en traslado internacional.
                      </>
                    ) : (
                      <>
                        Economia estimada de{' '}
                        <strong className="font-mono text-white tabular-nums">
                          {formatBrl(result.estimatedSavedAdsBudgetAnnualBrl)}/ano
                        </strong>{' '}
                        frente a mídia paga para captar famílias qualificadas em mudança internacional.
                      </>
                    )}
                  </p>
                </div>
              </dl>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleApply}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg bg-[#E5C77B] hover:bg-[#F0D692] text-[#070E1C] text-xs font-bold transition-colors min-h-[44px]"
              >
                {isEs
                  ? 'Prellenar mi postulación con esta proyección'
                  : 'Pré-preencher candidatura com esta projeção'}
                <ArrowRight className="w-4 h-4" />
              </button>
              <p className="text-[11px] text-slate-400 flex items-center justify-center gap-1.5 text-center">
                <ShieldCheck className="w-3.5 h-3.5 text-[#E5C77B] shrink-0" aria-hidden="true" />
                {isEs
                  ? 'Valores referenciales ilustrativos · Acuerdo comercial en sigilo'
                  : 'Projeção referencial ilustrativa · Condições definidas em sigilo'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
