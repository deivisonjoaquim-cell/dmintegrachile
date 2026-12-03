import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  MessageCircle,
  Users,
} from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useLiveExchangeRate } from '../../hooks/useLiveExchangeRate';
import type { LeadMagnetDossierPayload } from '../../utils/breakthroughToolsEngine';
import { buildWhatsAppUrl } from '../../utils/formatters';
import {
  calculateReverseRelocationPlan,
  type DocumentReadinessLevel,
  type PlannerVisaRoute,
} from '../../utils/relocationToolsEngine';

interface RelocationTimelinePlannerProps {
  whatsapp: string;
  onNavigate: (path: string) => void;
  onRequestPdf?: (payload: LeadMagnetDossierPayload) => void;
}

const MONTH_OPTIONS = [
  { value: 1, pt: 'Janeiro', es: 'Enero' },
  { value: 2, pt: 'Fevereiro', es: 'Febrero' },
  { value: 3, pt: 'Março', es: 'Marzo' },
  { value: 4, pt: 'Abril', es: 'Abril' },
  { value: 5, pt: 'Maio', es: 'Mayo' },
  { value: 6, pt: 'Junho', es: 'Junio' },
  { value: 7, pt: 'Julho', es: 'Julio' },
  { value: 8, pt: 'Agosto', es: 'Agosto' },
  { value: 9, pt: 'Setembro', es: 'Septiembre' },
  { value: 10, pt: 'Outubro', es: 'Octubre' },
  { value: 11, pt: 'Novembro', es: 'Noviembre' },
  { value: 12, pt: 'Dezembro', es: 'Diciembre' },
];

export const RelocationTimelinePlanner: React.FC<RelocationTimelinePlannerProps> = ({
  whatsapp,
  onNavigate,
  onRequestPdf,
}) => {
  const { isEsCL } = useLanguage();
  const { rate } = useLiveExchangeRate({ autoRefreshMs: 5 * 60 * 1000 });
  const defaultTarget = useMemo(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 8);
    return { year: d.getFullYear(), month: d.getMonth() + 1 };
  }, []);

  const [targetYear, setTargetYear] = useState<number>(defaultTarget.year);
  const [targetMonth, setTargetMonth] = useState<number>(defaultTarget.month);
  const [route, setRoute] = useState<PlannerVisaRoute>('mercosul');
  const [readiness, setReadiness] = useState<DocumentReadinessLevel>('passaporte_ok');
  const [hasFamily, setHasFamily] = useState<boolean>(false);
  const [copied, setCopied] = useState(false);

  const currentYear = new Date().getFullYear();
  const yearOptions = [currentYear, currentYear + 1, currentYear + 2];

  const applyQuickOffset = (monthsAhead: number) => {
    const d = new Date();
    d.setMonth(d.getMonth() + monthsAhead);
    setTargetYear(d.getFullYear());
    setTargetMonth(d.getMonth() + 1);
  };

  const plan = useMemo(
    () =>
      calculateReverseRelocationPlan({
        targetYear,
        targetMonth,
        route,
        readiness,
        hasFamily,
      }),
    [targetYear, targetMonth, route, readiness, hasFamily],
  );

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(plan.whatsappSummary);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  const routeButtons: Array<{ id: PlannerVisaRoute; labelPt: string; labelEs: string }> = [
    { id: 'mercosul', labelPt: 'Mercosul (Mais comum)', labelEs: 'Mercosur (Más común)' },
    { id: 'trabalho', labelPt: 'Trabalho / Oferta', labelEs: 'Trabajo / Oferta' },
    { id: 'familia', labelPt: 'Vínculo Familiar', labelEs: 'Vínculo Familiar' },
    { id: 'renda', labelPt: 'Renda / Aposentado', labelEs: 'Rentista / Jubilado' },
    { id: 'estudante', labelPt: 'Estudante', labelEs: 'Estudiante' },
  ];

  const readinessButtons: Array<{ id: DocumentReadinessLevel; labelPt: string; labelEs: string }> = [
    { id: 'zero', labelPt: 'Começando do zero', labelEs: 'Empezando de cero' },
    { id: 'passaporte_ok', labelPt: 'Passaporte válido', labelEs: 'Pasaporte vigente' },
    { id: 'certidoes_prontas', labelPt: 'Certidões recentes', labelEs: 'Certificados listos' },
  ];

  const statusVisual =
    plan.urgencyStatus === 'ideal'
      ? {
          icon: CheckCircle2,
          toneClass:
            'border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-950/35 text-emerald-900 dark:text-emerald-200',
          iconClass: 'text-emerald-600 dark:text-emerald-400',
          label: isEsCL ? 'En plazo ideal' : 'No prazo ideal',
        }
      : plan.urgencyStatus === 'apertado'
        ? {
            icon: Clock,
            toneClass:
              'border-amber-200 dark:border-amber-500/35 bg-amber-50/75 dark:bg-amber-950/35 text-amber-950 dark:text-amber-200',
            iconClass: 'text-amber-600 dark:text-amber-400',
            label: isEsCL ? 'Inicio recomendado ahora' : 'Hora ideal de começar',
          }
        : {
            icon: AlertTriangle,
            toneClass:
              'border-rose-200 dark:border-rose-500/35 bg-rose-50/75 dark:bg-rose-950/35 text-rose-950 dark:text-rose-200',
            iconClass: 'text-rose-600 dark:text-rose-400',
            label: isEsCL ? 'Plazo ajustado' : 'Atenção ao prazo',
          };

  const StatusIcon = statusVisual.icon;

  return (
    <div
      data-testid="tool-timeline-planner"
      className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
    >
      {/* Left 5 Columns: Configuration Controls */}
      <div className="lg:col-span-5 rounded-2xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-6 sm:p-7 space-y-6">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold tracking-[0.06em] text-[#0F3D91] dark:text-[#60A5FA]">
            {isEsCL ? '01. Planificador Inverso de Viaje' : '01. Planejador Reverso de Embarque'}
          </p>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#0B1628] dark:text-white leading-tight">
            {isEsCL ? '¿Cuándo debes empezar tu visa?' : 'Quando você precisa começar seu visto?'}
          </h2>
          <p className="text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">
            {isEsCL
              ? 'Elige el mes en que quieres llegar a Chile y calculamos el calendario inverso desde los documentos en Brasil hasta tu RUT.'
              : 'Informe o mês em que pretende desembarcar no Chile e montamos o cronograma regressivo das certidões no Brasil até o seu RUT.'}
          </p>
        </div>

        {/* Target Month & Year */}
        <div className="space-y-2.5">
          <label className="block text-xs font-semibold text-[#0B1628] dark:text-slate-200">
            {isEsCL ? 'Meta de llegada a Chile' : 'Quando você quer chegar ao Chile?'}
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            <select
              aria-label={isEsCL ? 'Mes objetivo' : 'Mês desejado de chegada'}
              value={targetMonth}
              onChange={(e) => setTargetMonth(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#131D30] text-sm font-medium text-[#0B1628] dark:text-slate-100"
            >
              {MONTH_OPTIONS.map((m) => (
                <option key={m.value} value={m.value}>
                  {isEsCL ? m.es : m.pt}
                </option>
              ))}
            </select>
            <select
              aria-label={isEsCL ? 'Año objetivo' : 'Ano desejado de chegada'}
              value={targetYear}
              onChange={(e) => setTargetYear(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#131D30] text-sm font-mono font-semibold text-[#0B1628] dark:text-slate-100"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {[4, 6, 9, 12].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => applyQuickOffset(m)}
                className="px-2.5 py-1.5 rounded-md text-xs font-medium border border-[#E5E7EB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#131D30] text-[#475569] dark:text-slate-300 hover:border-[#0F3D91] dark:hover:border-[#60A5FA] hover:text-[#0B1628] dark:hover:text-white transition-colors whitespace-nowrap"
              >
                {isEsCL ? `En ${m} meses` : `Em ${m} meses`}
              </button>
            ))}
          </div>
        </div>

        {/* Visa Route */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#0B1628] dark:text-slate-200">
            {isEsCL ? 'Subcategoría de residencia estimada' : 'Rota de visto pretendida'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {routeButtons.map((opt) => {
              const active = route === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRoute(opt.id)}
                  className={`px-3 py-2.5 rounded-lg border text-left text-xs font-medium transition-colors flex items-center justify-between gap-2 ${
                    active
                      ? 'border-[#0F3D91] dark:border-[#60A5FA] bg-[#EFF6FF] dark:bg-[#13223D] text-[#0B1628] dark:text-white font-semibold'
                      : 'border-[#E5E7EB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#131D30] text-[#475569] dark:text-slate-300 hover:border-[#94A3B8]'
                  }`}
                >
                  <span className="truncate">{isEsCL ? opt.labelEs : opt.labelPt}</span>
                  {active && <Check className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA] shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Document Readiness */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#0B1628] dark:text-slate-200">
            {isEsCL ? 'Situación documental actual' : 'Como estão seus documentos hoje?'}
          </p>
          <div className="grid grid-cols-1 gap-2">
            {readinessButtons.map((opt) => {
              const active = readiness === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setReadiness(opt.id)}
                  className={`px-3.5 py-2.5 rounded-lg border text-left text-xs font-medium transition-colors flex items-center justify-between gap-2 ${
                    active
                      ? 'border-[#070E1C] dark:border-[#E5C77B] bg-[#070E1C] dark:bg-[#E5C77B] text-white dark:text-[#070E1C] font-semibold'
                      : 'border-[#E5E7EB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#131D30] text-[#475569] dark:text-slate-300 hover:border-[#94A3B8]'
                  }`}
                >
                  <span>{isEsCL ? opt.labelEs : opt.labelPt}</span>
                  {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Family Toggle */}
        <div className="pt-2 border-t border-[#E5E7EB] dark:border-[#1E2E47] flex items-center justify-between gap-4">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-[#0B1628] dark:text-white flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" aria-hidden="true" />
              {isEsCL ? '¿Viajas con pareja o hijos?' : 'Mudança com cônjuge ou filhos?'}
            </p>
            <p className="text-[11px] text-[#64748B] dark:text-slate-400">
              {isEsCL
                ? 'Agrega margen para certificados familiares apostillados.'
                : 'Inclui margem para certidões familiares e apostilas extras.'}
            </p>
          </div>
          <div className="inline-flex rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#131D30] p-0.5 text-xs shrink-0">
            <button
              type="button"
              onClick={() => setHasFamily(false)}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors whitespace-nowrap ${
                !hasFamily
                  ? 'bg-[#070E1C] dark:bg-[#0F3D91] text-white'
                  : 'text-[#475569] dark:text-slate-300'
              }`}
            >
              {isEsCL ? 'Solo' : 'Individual'}
            </button>
            <button
              type="button"
              onClick={() => setHasFamily(true)}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors whitespace-nowrap ${
                hasFamily
                  ? 'bg-[#070E1C] dark:bg-[#0F3D91] text-white'
                  : 'text-[#475569] dark:text-slate-300'
              }`}
            >
              {isEsCL ? 'Familia' : 'Família'}
            </button>
          </div>
        </div>
      </div>

      {/* Right 7 Columns: Live Backward Roadmap */}
      <div className="lg:col-span-7 space-y-5">
        {/* Executive Summary Banner */}
        <div className="rounded-2xl bg-[#070E1C] text-white border border-white/10 p-6 sm:p-7 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-mono text-[#E5C77B]">{plan.legalBasis}</p>
              <h3 className="font-display text-xl sm:text-2xl font-bold text-white leading-snug">
                {isEsCL ? 'Inicio recomendado:' : 'Início recomendado:'}{' '}
                <span className="text-[#E5C77B]" data-testid="timeline-recommended-start">
                  {plan.recommendedStartLabel}
                </span>
              </h3>
              <p className="text-xs text-slate-300">
                {isEsCL ? 'Meta de llegada:' : 'Meta de chegada:'}{' '}
                <strong className="text-white">{plan.targetMonthLabel}</strong> ·{' '}
                {isEsCL ? 'Ciclo total estimado:' : 'Ciclo total estimado:'}{' '}
                <span className="font-mono tabular-nums text-[#E5C77B]">
                  {plan.totalEstimatedMonthsMin}–{plan.totalEstimatedMonthsMax}{' '}
                  {isEsCL ? 'meses' : 'meses'}
                </span>
              </p>
            </div>
            <Calendar className="w-6 h-6 text-[#E5C77B] shrink-0 hidden sm:block" aria-hidden="true" />
          </div>

          <div className={`rounded-xl border p-4 flex items-start gap-3 ${statusVisual.toneClass}`}>
            <StatusIcon className={`w-5 h-5 shrink-0 mt-0.5 ${statusVisual.iconClass}`} aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-xs font-bold">
                {statusVisual.label} · {plan.urgencyHeadline}
              </p>
              <p className="text-xs leading-relaxed opacity-90">{plan.urgencyGuidance}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {onRequestPdf && (
              <button
                type="button"
                onClick={() =>
                  onRequestPdf({
                    toolId: 'embarque',
                    toolTitle: 'Planejador Reverso de Embarque (Brasil -> Chile)',
                    headline: `Início recomendado: ${plan.recommendedStartLabel} (Meta: ${plan.targetMonthLabel})`,
                    subtitle: `${plan.routeLabel} · ${plan.legalBasis}`,
                    recommendedRoute: plan.routeLabel,
                    leadTemperature: plan.urgencyStatus === 'ideal' ? 'Morno' : 'Quente',
                    kpis: [
                      {
                        label: 'Início Ideal',
                        value: plan.recommendedStartLabel,
                        sublabel: statusVisual.label,
                      },
                      {
                        label: 'Meta de Chegada',
                        value: plan.targetMonthLabel,
                        sublabel: hasFamily ? 'Mudança em família' : 'Mudança individual',
                      },
                      {
                        label: 'Ciclo Estimado',
                        value: `${plan.totalEstimatedMonthsMin}-${plan.totalEstimatedMonthsMax} meses`,
                        sublabel: 'Até Estampado + RUT',
                      },
                    ],
                    sections: [
                      {
                        title: 'Diagnóstico da Janela de Prazo',
                        bullets: [plan.urgencyHeadline, plan.urgencyGuidance],
                      },
                      {
                        title: 'Cronograma em 5 Fases (Brasil -> Chile)',
                        bullets: plan.milestones.map(
                          (m) => `${m.phaseNumber}. ${m.title} (${m.dateWindowLabel} · ${m.locationLabel}): ${m.summary}`,
                        ),
                      },
                    ],
                    consultantNotesSummary: `Cronograma reverso: meta ${plan.targetMonthLabel}, início ${plan.recommendedStartLabel}, rota ${plan.routeLabel}, família=${hasFamily}.`,
                    whatsappSummary: plan.whatsappSummary,
                    exchangeRateBrlClp: rate.brlToClp,
                    ufRateClp: rate.ufClp,
                  })
                }
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-xs sm:text-sm font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] transition-colors whitespace-nowrap"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                {isEsCL ? 'Descargar Cronograma PDF Gratis' : 'Baixar Cronograma PDF Grátis'}
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('/diagnostico')}
              className={`inline-flex items-center gap-2 px-4 py-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                onRequestPdf
                  ? 'border border-white/20 bg-white/[0.05] hover:bg-white/10 text-white'
                  : 'text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692]'
              }`}
            >
              {isEsCL ? 'Validar en el Diagnóstico' : 'Validar no Diagnóstico'}
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <a
              href={buildWhatsAppUrl(whatsapp, plan.whatsappSummary)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-3 rounded-lg text-xs sm:text-sm font-medium border border-white/20 bg-white/[0.05] hover:bg-white/10 text-white transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4 text-[#E5C77B]" aria-hidden="true" />
              {isEsCL ? 'Enviar cronograma por WhatsApp' : 'Enviar cronograma no WhatsApp'}
            </a>
            <button
              type="button"
              onClick={handleCopySummary}
              className="inline-flex items-center gap-1.5 px-3.5 py-3 rounded-lg text-xs font-medium text-slate-300 hover:text-white border border-white/15 hover:border-white/30 transition-colors whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? (isEsCL ? 'Copiado' : 'Copiado!') : isEsCL ? 'Copiar resumen' : 'Copiar resumo'}
            </button>
          </div>
        </div>

        {/* 5-Phase Calendar Milestones */}
        <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] divide-y divide-[#E5E7EB] dark:divide-[#1E2E47]">
          {plan.milestones.map((m) => (
            <div key={m.phaseNumber} className="p-5 sm:p-6 space-y-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-2.5">
                  <span className="font-mono text-xs font-bold text-[#8C6D14] dark:text-[#E5C77B] tabular-nums">
                    {m.phaseNumber}.
                  </span>
                  <h4 className="font-display text-base font-bold text-[#0B1628] dark:text-white">
                    {m.title}
                  </h4>
                </div>
                <p className="font-mono text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] tabular-nums whitespace-nowrap">
                  {m.dateWindowLabel} · {m.locationLabel}
                </p>
              </div>
              <p className="text-xs sm:text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">
                {m.summary}
              </p>
              <ul className="space-y-1.5 pt-1">
                {m.deliverables.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 text-xs text-[#374151] dark:text-slate-300"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
