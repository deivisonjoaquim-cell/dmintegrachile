import React, { useMemo, useState } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowUpRight, CalendarClock, CheckCircle2, FileCheck2, TrendingUp } from 'lucide-react';
import type {
  Case,
  CaseDocument,
  Deadline,
  Lead,
  PaidConsultancyModality,
  ViabilityAssessment,
} from '../../types/domain';
import {
  buildProcessEvolutionModel,
  type ProcessEvolutionPoint,
} from '../../utils/processEvolutionModel';
import { useTheme } from '../../contexts/ThemeContext';

type MetricView = 'combined' | 'process' | 'readiness';

export interface ProcessEvolutionChartProps {
  activeCase: Case | null;
  docs: CaseDocument[];
  assessments?: ViabilityAssessment[];
  lead?: Lead | null;
  deadlines?: Deadline[];
  modality: PaidConsultancyModality;
  currentReadinessPct?: number;
  onGoToDocuments?: () => void;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    dataKey?: string;
    value?: number;
    payload?: ProcessEvolutionPoint;
  }>;
}

const EvolutionTooltip: React.FC<CustomTooltipProps> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="rounded-xl border border-[#CBD5E1] dark:border-[#334155] bg-white/95 dark:bg-[#0B1220]/95 shadow-xl px-3.5 py-3 max-w-[260px] space-y-2 backdrop-blur-md">
      <div className="flex items-center justify-between gap-2 border-b border-[#E5E7EB] dark:border-[#1E293B] pb-1.5">
        <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#0F3D91] dark:text-[#60A5FA]">
          {point.isProjection ? `Projeção · ${point.fullDateLabel}` : point.fullDateLabel}
        </span>
        <span className="text-[10px] font-mono font-semibold text-[#64748B] dark:text-slate-400">
          Etapa {point.etapaNumero}
        </span>
      </div>
      <div>
        <p className="text-xs font-bold text-[#0B1628] dark:text-white leading-snug">
          {point.evento}
        </p>
        <p className="text-[11px] text-[#475569] dark:text-slate-300 mt-0.5 leading-snug">
          {point.detalhe}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2 pt-1">
        <div className="rounded-lg bg-[#F7F8FA] dark:bg-[#111C30] px-2 py-1.5">
          <p className="text-[10px] text-[#64748B] dark:text-slate-400">Processo</p>
          <p className="text-sm font-bold font-mono tabular-nums text-[#0F3D91] dark:text-[#60A5FA]">
            {point.progressoProcessoPct}%
          </p>
        </div>
        <div className="rounded-lg bg-[#F7F8FA] dark:bg-[#111C30] px-2 py-1.5">
          <p className="text-[10px] text-[#64748B] dark:text-slate-400">Documentos</p>
          <p className="text-sm font-bold font-mono tabular-nums text-[#9A742B] dark:text-[#C9A86A]">
            {point.prontidaoDocumentalPct}%
          </p>
        </div>
      </div>
    </div>
  );
};

export const ProcessEvolutionChart: React.FC<ProcessEvolutionChartProps> = ({
  activeCase,
  docs,
  assessments = [],
  lead = null,
  deadlines = [],
  modality,
  currentReadinessPct,
  onGoToDocuments,
}) => {
  const { isDark } = useTheme();
  const [metricView, setMetricView] = useState<MetricView>('combined');

  const model = useMemo(
    () =>
      buildProcessEvolutionModel({
        activeCase,
        docs,
        assessments,
        lead,
        deadlines,
        modality,
        currentReadinessPct,
      }),
    [activeCase, docs, assessments, lead, deadlines, modality, currentReadinessPct],
  );

  const todayPoint = model.points.find((p) => p.label === 'Hoje');
  const gridStroke = isDark ? '#1E293B' : '#E2E8F0';
  const axisTickColor = isDark ? '#94A3B8' : '#475569';
  const processStroke = isDark ? '#60A5FA' : '#0F3D91';
  const readinessStroke = isDark ? '#E0BE7D' : '#B58938';

  return (
    <section
      aria-label="Evolução do progresso do processo migratório ao longo do tempo"
      data-testid="portal-process-evolution-chart"
      className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 sm:p-6 shadow-[0_6px_24px_rgba(7,14,28,0.05)] space-y-5"
    >
      {/* Cabeçalho + Seletor de Métrica */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0 max-w-xl">
          <p className="brand-kicker">Análise Histórica · Progresso no Tempo</p>
          <h2 className="text-lg sm:text-xl font-bold text-[#070E1C] dark:text-white leading-snug">
            Evolução do Processo Migratório
          </h2>
          <p className="text-xs text-[#475569] dark:text-slate-400">
            Acompanhe o avanço das etapas oficiais e da prontidão documental desde a abertura do seu diagnóstico até a próxima meta.
          </p>
        </div>

        <div
          role="group"
          aria-label="Filtrar séries do gráfico de evolução"
          className="grid grid-cols-3 sm:inline-flex sm:flex-nowrap items-center gap-1 p-1 rounded-lg bg-[#F1F5F9] dark:bg-[#111C30] border border-[#E2E8F0] dark:border-[#24324A] w-full sm:w-auto shrink-0"
        >
          {(
            [
              { id: 'combined', label: 'Visão Combinada', shortLabel: 'Combinada' },
              { id: 'process', label: 'Etapas do Processo', shortLabel: 'Etapas' },
              { id: 'readiness', label: 'Prontidão Documental', shortLabel: 'Documentos' },
            ] as const
          ).map((opt) => {
            const active = metricView === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-label={opt.label}
                aria-pressed={active}
                onClick={() => setMetricView(opt.id)}
                className={`px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap text-center ${
                  active
                    ? 'bg-white dark:bg-[#0F3D91] text-[#0B1628] dark:text-white shadow-xs'
                    : 'text-[#475569] dark:text-slate-300 hover:text-[#0B1628] dark:hover:text-white'
                }`}
              >
                <span className="sm:hidden">{opt.shortLabel}</span>
                <span className="hidden sm:inline">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* KPIs Executivos */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] p-3.5 space-y-1">
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#475569] dark:text-slate-400">
            <span>Etapa Atual</span>
            <TrendingUp className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#0B1628] dark:text-white">
            {model.summary.currentProcessPct}%
          </p>
          <p className="text-[11px] text-[#475569] dark:text-slate-400 truncate">
            Etapa {model.summary.currentStageNumber}/{model.summary.totalStages} · {model.summary.currentStageName}
          </p>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] p-3.5 space-y-1">
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#475569] dark:text-slate-400">
            <span>Prontidão Documental</span>
            <FileCheck2 className="w-3.5 h-3.5 text-[#B58938] dark:text-[#C9A86A]" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#0B1628] dark:text-white">
            {model.summary.currentReadinessPct}%
          </p>
          <p className="text-[11px] text-[#475569] dark:text-slate-400 tabular-nums">
            {model.summary.approvedDocsCount} aprovado(s)
            {model.summary.totalMandatoryDocsCount > 0
              ? ` de ${model.summary.totalMandatoryDocsCount} obrigatórios`
              : ''}
          </p>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] p-3.5 space-y-1">
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#475569] dark:text-slate-400">
            <span>Evolução (30 dias)</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {model.summary.deltaProcess30d > 0 ? `+${model.summary.deltaProcess30d} p.p.` : 'Estável'}
          </p>
          <p className="text-[11px] text-[#475569] dark:text-slate-400 tabular-nums">
            {model.summary.deltaReadiness30d > 0
              ? `+${model.summary.deltaReadiness30d} p.p. em documentos`
              : 'Sincronizado com o checklist'}
          </p>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] p-3.5 space-y-1">
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#475569] dark:text-slate-400">
            <span>Próximo Marco</span>
            <CalendarClock className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" aria-hidden="true" />
          </div>
          <p className="text-sm font-bold text-[#0B1628] dark:text-white line-clamp-2 leading-snug pt-0.5">
            {model.summary.nextMilestoneLabel}
          </p>
          <p className="text-[11px] font-mono tabular-nums text-[#475569] dark:text-slate-400">
            {model.summary.nextMilestoneDateBR
              ? `Meta estimada: ${model.summary.nextMilestoneDateBR}`
              : 'Jornada concluída'}
          </p>
        </div>
      </div>

      {/* Gráfico Recharts Responsivo */}
      <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFBFD] dark:bg-[#09101C] p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3 px-1">
          <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-[#334155] dark:text-slate-300">
            {(metricView === 'combined' || metricView === 'process') && (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: processStroke }}
                  aria-hidden="true"
                />
                Progresso das Etapas (%)
              </span>
            )}
            {(metricView === 'combined' || metricView === 'readiness') && (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: readinessStroke }}
                  aria-hidden="true"
                />
                Prontidão Documental (%)
              </span>
            )}
          </div>
          {onGoToDocuments && (
            <button
              type="button"
              onClick={onGoToDocuments}
              className="text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline whitespace-nowrap"
            >
              Acelerar prontidão documental →
            </button>
          )}
        </div>

        <div className="w-full h-[260px] sm:h-[300px]" data-testid="recharts-evolution-container">
          <ResponsiveContainer width="100%" height="100%" minWidth={240} minHeight={240}>
            <ComposedChart
              data={model.points}
              margin={{ top: 12, right: 16, left: -12, bottom: 4 }}
            >
              <defs>
                <linearGradient id="dmProcessAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={processStroke} stopOpacity={isDark ? 0.34 : 0.22} />
                  <stop offset="95%" stopColor={processStroke} stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="dmReadinessAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={readinessStroke} stopOpacity={isDark ? 0.28 : 0.18} />
                  <stop offset="95%" stopColor={readinessStroke} stopOpacity={0.02} />
                </linearGradient>
              </defs>

              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
              <XAxis
                dataKey="label"
                interval="preserveStartEnd"
                minTickGap={24}
                tick={{ fill: axisTickColor, fontSize: 11 }}
                axisLine={{ stroke: gridStroke }}
                tickLine={false}
                dy={6}
              />
              <YAxis
                domain={[0, 100]}
                ticks={[0, 25, 50, 75, 100]}
                tickFormatter={(v) => `${v}%`}
                tick={{ fill: axisTickColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<EvolutionTooltip />} />

              {todayPoint && (
                <ReferenceLine
                  x={todayPoint.label}
                  stroke={isDark ? '#475569' : '#94A3B8'}
                  strokeDasharray="4 4"
                  label={{
                    value: 'Atual',
                    position: 'insideTopRight',
                    fill: axisTickColor,
                    fontSize: 10,
                    fontWeight: 600,
                  }}
                />
              )}

              {(metricView === 'combined' || metricView === 'process') && (
                <Area
                  type="monotone"
                  dataKey="progressoProcessoPct"
                  name="Progresso do Processo"
                  stroke={processStroke}
                  strokeWidth={2.5}
                  fill="url(#dmProcessAreaGrad)"
                  dot={{ r: 4, fill: processStroke, strokeWidth: 2, stroke: isDark ? '#09101C' : '#FFFFFF' }}
                  activeDot={{ r: 6, fill: processStroke, strokeWidth: 2, stroke: '#FFFFFF' }}
                  isAnimationActive={false}
                />
              )}

              {metricView === 'readiness' ? (
                <Area
                  type="monotone"
                  dataKey="prontidaoDocumentalPct"
                  name="Prontidão Documental"
                  stroke={readinessStroke}
                  strokeWidth={2.5}
                  fill="url(#dmReadinessAreaGrad)"
                  dot={{ r: 4, fill: readinessStroke, strokeWidth: 2, stroke: isDark ? '#09101C' : '#FFFFFF' }}
                  activeDot={{ r: 6, fill: readinessStroke, strokeWidth: 2, stroke: '#FFFFFF' }}
                  isAnimationActive={false}
                />
              ) : metricView === 'combined' ? (
                <Line
                  type="monotone"
                  dataKey="prontidaoDocumentalPct"
                  name="Prontidão Documental"
                  stroke={readinessStroke}
                  strokeWidth={2.25}
                  strokeDasharray="5 3"
                  dot={{ r: 3.5, fill: readinessStroke, strokeWidth: 1.5, stroke: isDark ? '#09101C' : '#FFFFFF' }}
                  activeDot={{ r: 5.5, fill: readinessStroke, strokeWidth: 2, stroke: '#FFFFFF' }}
                  isAnimationActive={false}
                />
              ) : null}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Últimos Marcos Registrados (Resumo acessível para leitura rápida / mobile) */}
      {model.recentMilestones.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
            Últimos marcos registrados no histórico
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {model.recentMilestones.map((m) => (
              <div
                key={m.id}
                className="rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] px-3 py-2.5 space-y-1"
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#0F3D91] dark:text-[#60A5FA] tabular-nums">
                    <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                    {m.fullDateLabel}
                  </span>
                  <span className="font-mono font-bold text-[#475569] dark:text-slate-300 tabular-nums">
                    {m.progressoProcessoPct}%
                  </span>
                </div>
                <p className="text-xs font-semibold text-[#0B1628] dark:text-white leading-snug">
                  {m.evento}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
