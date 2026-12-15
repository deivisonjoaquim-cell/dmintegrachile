import React, { useEffect, useId, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowDownRight, ArrowUpRight, RefreshCw, TrendingUp } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { fetchClpBrlHistory } from '../../services/exchangeRateService';
import {
  EXCHANGE_HISTORY_RANGES,
  buildAnchoredFallbackHistory,
  computeExchangeHistoryStats,
  type ExchangeHistoryPayload,
  type ExchangeHistoryPoint,
  type ExchangeHistoryRange,
} from '../../utils/exchangeRateHistory';

interface BrlClpHistoryChartProps {
  currentBrlToClp: number;
  compact?: boolean;
}

type ChartDisplayMode = 'brl_to_clp' | 'clp1000_to_brl';

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: ExchangeHistoryPoint }>;
  mode: ChartDisplayMode;
  locale: string;
}

const CustomChartTooltip: React.FC<CustomTooltipProps> = ({ active, payload, mode, locale }) => {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  const isEs = locale === 'es-CL';
  const equivalent10k = Math.round(point.brlToClp * 10000);

  return (
    <div className="rounded-xl border border-[#CBD5E1] dark:border-[#24344E] bg-white/95 dark:bg-[#09101D]/95 backdrop-blur-sm px-3.5 py-2.5 shadow-lg text-xs space-y-1.5">
      <p className="font-mono text-[11px] font-semibold text-[#64748B] dark:text-slate-400 tabular-nums">
        {point.fullDate}
      </p>
      <div className="space-y-0.5 font-mono tabular-nums">
        <p className="text-sm font-bold text-[#0B1628] dark:text-white">
          {mode === 'brl_to_clp'
            ? `R$ 1,00 = CLP ${point.brlToClp.toFixed(2).replace('.', ',')}`
            : `CLP 1.000 = R$ ${point.clp1000ToBrl.toFixed(2).replace('.', ',')}`}
        </p>
        <p className="text-[11px] text-[#475569] dark:text-slate-300">
          {mode === 'brl_to_clp'
            ? `CLP 1.000 = R$ ${point.clp1000ToBrl.toFixed(2).replace('.', ',')}`
            : `R$ 1,00 = CLP ${point.brlToClp.toFixed(2).replace('.', ',')}`}
        </p>
      </div>
      <p className="pt-1 border-t border-[#E5E7EB] dark:border-[#1E293B] text-[10px] font-mono text-[#0F3D91] dark:text-[#E5C77B] tabular-nums">
        {isEs ? 'R$ 10.000 ≈' : 'R$ 10.000 ≈'} CLP {equivalent10k.toLocaleString('pt-BR')}
      </p>
    </div>
  );
};

export const BrlClpHistoryChart: React.FC<BrlClpHistoryChartProps> = ({
  currentBrlToClp,
  compact = false,
}) => {
  const { locale, pickLocale } = useLanguage();
  const gradientId = useId().replace(/:/g, '');
  const [range, setRange] = useState<ExchangeHistoryRange>('30d');
  const [mode, setMode] = useState<ChartDisplayMode>('brl_to_clp');
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<ExchangeHistoryPayload>(() =>
    buildAnchoredFallbackHistory(currentBrlToClp, '30d'),
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    void fetchClpBrlHistory(range, currentBrlToClp)
      .then((data) => {
        if (active && data.points.length > 0) {
          setHistory(data);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [range, currentBrlToClp]);

  const dataKey = mode === 'brl_to_clp' ? 'brlToClp' : 'clp1000ToBrl';
  const stats = useMemo(
    () => computeExchangeHistoryStats(history.points, mode),
    [history.points, mode],
  );

  const yDomain = useMemo<[number, number]>(() => {
    if (stats.min <= 0 || stats.max <= 0) return [0, 200];
    const span = Math.max(stats.max - stats.min, mode === 'brl_to_clp' ? 3 : 0.12);
    const pad = span * 0.2;
    return [
      Number(Math.max(0, stats.min - pad).toFixed(2)),
      Number((stats.max + pad).toFixed(2)),
    ];
  }, [stats.min, stats.max, mode]);

  const formatMetricValue = (val: number): string =>
    mode === 'brl_to_clp'
      ? `CLP ${val.toFixed(2).replace('.', ',')}`
      : `R$ ${val.toFixed(2).replace('.', ',')}`;

  const isPositiveForBrl = mode === 'brl_to_clp' ? stats.changePct >= 0 : stats.changePct <= 0;

  return (
    <div
      data-testid="brl-clp-history-chart"
      className={
        compact
          ? 'p-5 sm:p-6 bg-white dark:bg-[#0D1422] space-y-4'
          : 'p-6 sm:p-8 bg-white dark:bg-[#0D1422] space-y-5'
      }
    >
      {/* Header Row: Title + Interactive Timeframe & Pair Direction Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F3D91] dark:text-[#E5C77B]">
              <TrendingUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {pickLocale({
                'pt-BR': 'Histórico da Taxa de Câmbio · Real (BRL) × Peso Chileno (CLP)',
                'es-CL': 'Histórico del Tipo de Cambio · Real (BRL) × Peso Chileno (CLP)',
                'en-US': 'Exchange Rate History · Brazilian Real (BRL) × Chilean Peso (CLP)',
                'fr-FR': 'Historique du Taux de Change · Real (BRL) × Peso Chilien (CLP)',
                'it-IT': 'Storico del Cambio · Real (BRL) × Peso Cileno (CLP)',
              })}
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
              ·
            </span>
            <span className="text-[11px] text-[#64748B] dark:text-slate-400">
              {history.isLive
                ? pickLocale({
                    'pt-BR': 'Dados diários de mercado',
                    'es-CL': 'Datos diarios de mercado',
                    'en-US': 'Daily market data',
                    'fr-FR': 'Données quotidiennes de marché',
                    'it-IT': 'Dati giornalieri di mercato',
                  })
                : pickLocale({
                    'pt-BR': 'Curva de referência ancorada à cotação atual',
                    'es-CL': 'Curva de referencia anclada al cambio actual',
                    'en-US': 'Reference curve anchored to live rate',
                    'fr-FR': 'Courbe de référence ancrée au cours actuel',
                    'it-IT': 'Curva di riferimento ancorata al cambio attuale',
                  })}
            </span>
          </div>
          <p className="text-xs text-[#475569] dark:text-slate-400">
            {pickLocale({
              'pt-BR':
                'Acompanhe a evolução do câmbio para escolher o melhor momento de remessa e planejar sua reserva de chegada.',
              'es-CL':
                'Sigue la evolución del tipo de cambio para planificar transferencias y tu reserva de llegada a Chile.',
              'en-US':
                'Track BRL/CLP movements across timeframes to plan transfers and your Chile arrival reserve.',
              'fr-FR':
                'Suivez l’évolution BRL/CLP pour optimiser vos transferts et votre réserve d’arrivée.',
              'it-IT':
                'Monitora l’andamento BRL/CLP per pianificare i trasferimenti e la riserva di arrivo.',
            })}
          </p>
        </div>

        {/* Interactive Controls: Direction Toggle + Timeframe Tabs */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label={pickLocale({
              'pt-BR': 'Direção da conversão no gráfico',
              'es-CL': 'Dirección de conversión en el gráfico',
              'en-US': 'Chart conversion direction',
              'fr-FR': 'Sens de conversion du graphique',
              'it-IT': 'Direzione di conversione del grafico',
            })}
            className="inline-flex rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#0A111E] p-0.5 text-[11px]"
          >
            <button
              type="button"
              data-testid="chart-mode-brl-clp"
              onClick={() => setMode('brl_to_clp')}
              className={`px-2.5 py-1.5 rounded-md font-mono font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'brl_to_clp'
                  ? 'bg-[#070E1C] dark:bg-[#0F3D91] text-white'
                  : 'text-[#475569] dark:text-slate-300 hover:text-[#0B1628] dark:hover:text-white'
              }`}
            >
              R$ 1 → CLP
            </button>
            <button
              type="button"
              data-testid="chart-mode-clp-brl"
              onClick={() => setMode('clp1000_to_brl')}
              className={`px-2.5 py-1.5 rounded-md font-mono font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'clp1000_to_brl'
                  ? 'bg-[#070E1C] dark:bg-[#0F3D91] text-white'
                  : 'text-[#475569] dark:text-slate-300 hover:text-[#0B1628] dark:hover:text-white'
              }`}
            >
              CLP 1.000 → R$
            </button>
          </div>

          <div
            role="tablist"
            aria-label={pickLocale({
              'pt-BR': 'Período do histórico de câmbio',
              'es-CL': 'Período del histórico cambiario',
              'en-US': 'Exchange history timeframe',
              'fr-FR': 'Période de l’historique de change',
              'it-IT': 'Periodo dello storico cambi',
            })}
            className="inline-flex rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#0A111E] p-0.5 text-[11px]"
          >
            {EXCHANGE_HISTORY_RANGES.map((item) => {
              const isSelected = item.id === range;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  data-testid={`chart-range-${item.id}`}
                  onClick={() => setRange(item.id)}
                  className={`px-2.5 py-1.5 rounded-md font-mono font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    isSelected
                      ? 'bg-[#E5C77B] text-[#070E1C]'
                      : 'text-[#475569] dark:text-slate-300 hover:text-[#0B1628] dark:hover:text-white'
                  }`}
                >
                  {locale === 'en-US' ? item.labelEn : locale === 'es-CL' ? item.labelEs : item.labelPt}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Period Summary KPIs — clean hairline bar, tabular numerals, zero pills */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[#E5E7EB] dark:border-[#1E293B]">
        <div>
          <p className="text-[11px] text-[#64748B] dark:text-slate-400">
            {pickLocale({
              'pt-BR': 'Variação no período',
              'es-CL': 'Variación del período',
              'en-US': 'Period change',
              'fr-FR': 'Variation sur la période',
              'it-IT': 'Variazione nel periodo',
            })}
          </p>
          <p
            className={`mt-0.5 inline-flex items-center gap-1 font-mono text-sm font-bold tabular-nums ${
              isPositiveForBrl
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-amber-700 dark:text-amber-300'
            }`}
          >
            {stats.changePct >= 0 ? (
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <ArrowDownRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            {stats.changePct > 0 ? '+' : ''}
            {stats.changePct.toFixed(2).replace('.', ',')}%
          </p>
        </div>

        <div>
          <p className="text-[11px] text-[#64748B] dark:text-slate-400">
            {pickLocale({
              'pt-BR': 'Mínima',
              'es-CL': 'Mínimo',
              'en-US': 'Low',
              'fr-FR': 'Minimum',
              'it-IT': 'Minimo',
            })}
          </p>
          <p className="mt-0.5 font-mono text-sm font-bold text-[#0B1628] dark:text-white tabular-nums">
            {formatMetricValue(stats.min)}
          </p>
        </div>

        <div>
          <p className="text-[11px] text-[#64748B] dark:text-slate-400">
            {pickLocale({
              'pt-BR': 'Média do período',
              'es-CL': 'Promedio',
              'en-US': 'Average',
              'fr-FR': 'Moyenne',
              'it-IT': 'Media',
            })}
          </p>
          <p className="mt-0.5 font-mono text-sm font-bold text-[#0F3D91] dark:text-[#E5C77B] tabular-nums">
            {formatMetricValue(stats.avg)}
          </p>
        </div>

        <div>
          <p className="text-[11px] text-[#64748B] dark:text-slate-400">
            {pickLocale({
              'pt-BR': 'Máxima',
              'es-CL': 'Máximo',
              'en-US': 'High',
              'fr-FR': 'Maximum',
              'it-IT': 'Massimo',
            })}
          </p>
          <p className="mt-0.5 font-mono text-sm font-bold text-[#0B1628] dark:text-white tabular-nums">
            {formatMetricValue(stats.max)}
          </p>
        </div>
      </div>

      {/* Recharts Interactive Area Chart */}
      <div
        className={`relative w-full ${compact ? 'h-[210px] sm:h-[230px]' : 'h-[240px] sm:h-[270px]'}`}
        data-testid="brl-clp-recharts-container"
      >
        {loading && (
          <div className="pointer-events-none absolute top-2 right-2 z-10 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#64748B] dark:text-slate-400">
            <RefreshCw className="w-3 h-3 animate-spin" aria-hidden="true" />
            <span>
              {pickLocale({
                'pt-BR': 'Atualizando série...',
                'es-CL': 'Actualizando serie...',
                'en-US': 'Updating series...',
                'fr-FR': 'Actualisation...',
                'it-IT': 'Aggiornamento...',
              })}
            </span>
          </div>
        )}

        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={history.points}
            margin={{ top: 10, right: 12, left: mode === 'brl_to_clp' ? 0 : -4, bottom: 0 }}
          >
            <defs>
              <linearGradient id={`brlClpArea_${gradientId}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#C9A86A" stopOpacity={0.34} />
                <stop offset="95%" stopColor="#0F3D91" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" strokeOpacity={0.6} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: '#64748B' }}
              tickLine={false}
              axisLine={false}
              minTickGap={24}
            />
            <YAxis
              domain={yDomain}
              tick={{ fontSize: 11, fill: '#64748B' }}
              tickLine={false}
              axisLine={false}
              width={mode === 'brl_to_clp' ? 48 : 44}
              tickFormatter={(v: number) =>
                mode === 'brl_to_clp'
                  ? v.toFixed(0)
                  : v.toFixed(2).replace('.', ',')
              }
            />
            <Tooltip
              content={<CustomChartTooltip mode={mode} locale={locale} />}
              cursor={{ stroke: '#C9A86A', strokeWidth: 1, strokeDasharray: '4 4' }}
            />
            <ReferenceLine
              y={stats.avg}
              stroke="#64748B"
              strokeDasharray="4 4"
              strokeOpacity={0.65}
            />
            <Area
              type="monotone"
              dataKey={dataKey}
              stroke="#C9A86A"
              strokeWidth={2.25}
              fill={`url(#brlClpArea_${gradientId})`}
              activeDot={{ r: 5, fill: '#0F3D91', stroke: '#E5C77B', strokeWidth: 2 }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Subtle Footer Attribution */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B] dark:text-slate-400">
        <span>
          {pickLocale({
            'pt-BR': `Melhor taxa do período para remessa em R$: ${stats.bestDateLabel}`,
            'es-CL': `Mejor tasa del período para envío desde BRL: ${stats.bestDateLabel}`,
            'en-US': `Best BRL conversion date in range: ${stats.bestDateLabel}`,
            'fr-FR': `Meilleur taux BRL sur la période : ${stats.bestDateLabel}`,
            'it-IT': `Miglior cambio BRL nel periodo: ${stats.bestDateLabel}`,
          })}
        </span>
        <span className="font-mono text-[10px] tabular-nums">
          {history.provider} · {pickLocale({
            'pt-BR': 'Linha tracejada: média do período',
            'es-CL': 'Línea punteada: promedio del período',
            'en-US': 'Dashed line: period average',
            'fr-FR': 'Ligne pointillée : moyenne',
            'it-IT': 'Linea tratteggiata: media',
          })}
        </span>
      </div>
    </div>
  );
};
