import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Download,
  FileCheck2,
  MessageCircle,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useLiveExchangeRate } from '../../hooks/useLiveExchangeRate';
import type { ExtendedToolId, LeadMagnetDossierPayload } from '../../utils/breakthroughToolsEngine';
import { formatBrl, formatClpCompact } from '../../utils/chileCostOfLiving';
import { trackFunnelEvent } from '../../utils/analyticsTracker';
import { buildWhatsAppUrl } from '../../utils/formatters';
import {
  evaluateVisaQuizComparison,
  type VisaQuizAnswers,
} from '../../utils/strategicUpgradesEngine';
import {
  mapQuizRouteToPlannerRoute,
  type ToolsSharedProfile,
} from '../../utils/toolsSharedProfile';

interface VisaQuizComparatorToolProps {
  whatsapp: string;
  onNavigate: (path: string) => void;
  onRequestPdf: (payload: LeadMagnetDossierPayload) => void;
  sharedProfile?: ToolsSharedProfile;
  onUpdateProfile?: (patch: Partial<ToolsSharedProfile>) => void;
  onSelectTool?: (toolId: ExtendedToolId) => void;
  isPreviewMode?: boolean;
  answersOverride?: VisaQuizAnswers;
  onAnswersChange?: (next: VisaQuizAnswers) => void;
  onPreviewInteract?: (step: string) => void;
  onRequestUnlock?: (
    reason: 'pdf' | 'tool',
    targetTool?: ExtendedToolId,
    pdfPayload?: LeadMagnetDossierPayload,
  ) => void;
}

const GOAL_OPTIONS: Array<{
  id: VisaQuizAnswers['mainGoal'];
  label: string;
  labelEs: string;
  sub: string;
  subEs: string;
}> = [
  {
    id: 'morar_trabalhar',
    label: 'Morar e trabalhar no Chile',
    labelEs: 'Vivir y trabajar en Chile',
    sub: 'Mercado local ou atuação autônoma',
    subEs: 'Mercado local o trabajo independiente',
  },
  {
    id: 'trabalho_remoto',
    label: 'Trabalhar remoto (R$ / USD)',
    labelEs: 'Trabajar remoto (BRL / USD)',
    sub: 'Renda externa ou prestação de serviços',
    subEs: 'Ingresos del exterior o servicios remotos',
  },
  {
    id: 'aposentadoria_renda',
    label: 'Viver de renda / aposentadoria',
    labelEs: 'Vivir de rentas / jubilación',
    sub: 'Renda passiva ou benefício do INSS',
    subEs: 'Ingresos pasivos o pensión',
  },
  {
    id: 'empreender',
    label: 'Empreender / abrir empresa',
    labelEs: 'Emprender / abrir empresa',
    sub: 'Empresa no Chile (SpA, SII ou consultoria)',
    subEs: 'Sociedad en Chile (SpA, SII o consultoría)',
  },
  {
    id: 'estudar',
    label: 'Estudar (graduação / pós)',
    labelEs: 'Estudiar (pregrado / posgrado)',
    sub: 'Universidade ou curso reconhecido pelo MINEDUC',
    subEs: 'Universidad o curso reconocido por MINEDUC',
  },
];

export const VisaQuizComparatorTool: React.FC<VisaQuizComparatorToolProps> = ({
  whatsapp,
  onNavigate,
  onRequestPdf,
  sharedProfile,
  onUpdateProfile,
  onSelectTool,
  isPreviewMode = false,
  answersOverride,
  onAnswersChange,
  onPreviewInteract,
  onRequestUnlock,
}) => {
  const { locale, isEsCL } = useLanguage();
  const { rate } = useLiveExchangeRate({ autoRefreshMs: 5 * 60 * 1000 });

  const [internalAnswers, setInternalAnswers] = useState<VisaQuizAnswers>(() => ({
    isMercosulCitizen: true,
    mainGoal: 'morar_trabalhar',
    hasChileJobOffer: false,
    monthlyPassiveOrRemoteBrl: sharedProfile?.monthlyIncomeBrl ?? 12000,
    currentLocation: 'brasil',
    bringingFamily: sharedProfile ? sharedProfile.adults > 1 || sharedProfile.dependents > 0 : false,
    hasChileanFamilyTie: false,
  }));

  const answers = answersOverride ?? internalAnswers;

  const updateAnswers = (
    updater: (prev: VisaQuizAnswers) => VisaQuizAnswers,
    interactionStep?: string,
  ) => {
    const next = updater(answers);
    if (onAnswersChange) {
      onAnswersChange(next);
    } else {
      setInternalAnswers(next);
    }
    if (isPreviewMode && interactionStep) {
      onPreviewInteract?.(interactionStep);
    }
  };

  useEffect(() => {
    if (!sharedProfile || isPreviewMode || answersOverride) return;
    setInternalAnswers((prev) => ({
      ...prev,
      monthlyPassiveOrRemoteBrl: sharedProfile.monthlyIncomeBrl,
      bringingFamily: sharedProfile.adults > 1 || sharedProfile.dependents > 0,
    }));
  }, [sharedProfile, isPreviewMode, answersOverride]);

  const comparison = useMemo(
    () =>
      evaluateVisaQuizComparison(answers, {
        brlToClp: rate.brlToClp,
        usdBrl: rate.usdBrl,
      }),
    [answers, rate.brlToClp, rate.usdBrl],
  );

  const topChoice = comparison[0];

  const handleApplyTopRouteAndNavigate = (targetTool: ExtendedToolId) => {
    const mappedRoute =
      answers.hasChileanFamilyTie && answers.currentLocation === 'chile_turista'
        ? 'familia'
        : mapQuizRouteToPlannerRoute(topChoice.id);
    if (isPreviewMode && onRequestUnlock) {
      onUpdateProfile?.({
        route: mappedRoute,
        monthlyIncomeBrl: answers.monthlyPassiveOrRemoteBrl,
      });
      onRequestUnlock('tool', targetTool);
      return;
    }
    onUpdateProfile?.({
      route: mappedRoute,
      monthlyIncomeBrl: answers.monthlyPassiveOrRemoteBrl,
    });
    onSelectTool?.(targetTool);
  };

  const handleDownloadPdf = () => {
    const payload: LeadMagnetDossierPayload = {
      toolId: 'quiz_visto',
      toolTitle: isEsCL
        ? 'Comparador Estratégico de Visas Chile (Quiz 45s)'
        : 'Comparador Estratégico de Vistos Chile (Quiz 45s)',
      headline: isEsCL
        ? `Ruta #1 recomendada: ${topChoice.name} (${topChoice.fitScore}% de afinidad)`
        : `Rota #1 recomendada: ${topChoice.name} (${topChoice.fitScore}% de aderência)`,
      subtitle: isEsCL
        ? `Comparativo completo entre 5 rutas migratorias con reciprocidad Brasil–Chile y estimaciones en BRL y CLP (1 BRL = CLP ${rate.brlToClp.toFixed(2)}).`
        : `Comparativo completo entre 5 rotas migratórias com reciprocidade Brasil–Chile e estimativas em R$ e CLP (1 BRL = CLP ${rate.brlToClp.toFixed(2)}).`,
      recommendedRoute: topChoice.name,
      viabilityScore: topChoice.fitScore,
      leadTemperature: topChoice.fitScore >= 80 ? 'Quente' : 'Morno',
      kpis: [
        {
          label: isEsCL ? 'Visa #1' : 'Visto #1',
          value: topChoice.name,
          sublabel: isEsCL ? `${topChoice.fitScore}% afinidad` : `${topChoice.fitScore}% aderência`,
        },
        {
          label: isEsCL ? 'Plazo Estimado' : 'Prazo Estimado',
          value: topChoice.estimatedMonthsLabel,
          sublabel: isEsCL ? 'Revisión SERMIG' : 'Análise SERMIG',
        },
        {
          label: isEsCL ? 'Ref. Tasas + Docs' : 'Ref. Taxas + Docs',
          value: formatBrl(topChoice.estimatedTotalBrl),
          sublabel: `US$ ${topChoice.officialFeeUsd} arancel · ≈ ${formatClpCompact(topChoice.estimatedTotalClp)}`,
        },
      ],
      sections: [
        {
          title: isEsCL
            ? `Por qué ${topChoice.name} lideró tu ranking`
            : `Por que ${topChoice.name} liderou seu ranking`,
          bullets: [topChoice.summary, topChoice.locationRule, ...topChoice.pros],
        },
        {
          title: isEsCL ? 'Ranking Comparativo de las 5 Rutas' : 'Ranking Comparativo das 5 Rotas',
          bullets: comparison.map(
            (opt, idx) =>
              `#${idx + 1} ${opt.name}: ${opt.fitScore}% ${isEsCL ? 'afinidad' : 'aderência'} · ${opt.estimatedMonthsLabel} · ${formatBrl(opt.estimatedTotalBrl)} (${opt.allowsWork})`,
          ),
        },
      ],
      consultantNotesSummary: `Quiz Comparador (45s): #1 ${topChoice.name} (${topChoice.fitScore}%), local=${answers.currentLocation}, vínculoCH=${Boolean(answers.hasChileanFamilyTie)}, prazo ${topChoice.estimatedMonthsLabel}, estimativa ${formatBrl(topChoice.estimatedTotalBrl)}.`,
      whatsappSummary: isEsCL
        ? `¡Hola! Hice el Quiz Comparador de Visas (45s) y el resultado #1 fue ${topChoice.name} (${topChoice.fitScore}%). Me gustaría validar mi estrategia con D&M Integra Chile.`
        : `Olá! Fiz o Quiz Comparador de Vistos (45s) e o resultado #1 foi ${topChoice.name} (${topChoice.fitScore}%). Gostaria de validar minha estratégia com a D&M Integra Chile.`,
      exchangeRateBrlClp: rate.brlToClp,
      ufRateClp: rate.ufClp,
    };

    if (isPreviewMode && onRequestUnlock) {
      onRequestUnlock('pdf', 'quiz_visto', payload);
      return;
    }

    onRequestPdf(payload);
  };

  return (
    <div
      data-testid="tool-visa-quiz"
      className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
    >
      {/* Left: 45-second Quiz Controls */}
      <div className="lg:col-span-5 rounded-2xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-6 space-y-5">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0F3D91] dark:text-[#E5C77B] inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            {isEsCL ? '01. Quiz Rápido · 45 Segundos' : '01. Quiz Rápido · 45 Segundos'}
          </p>
          <h2 className="font-display text-xl font-bold text-[#0B1628] dark:text-white">
            {isEsCL ? '¿Qué visa se adapta mejor a tu perfil?' : 'Qual visto combina melhor com o seu perfil?'}
          </h2>
          <p className="text-xs text-[#4B5563] dark:text-slate-300 leading-relaxed">
            {isEsCL
              ? 'Compara 5 subcategorías de la Ley Nº 21.325 con estimación de referencia (reciprocidad brasileña de US$ 90/adulto; menores exentos).'
              : 'Compare 5 subcategorias da Ley Nº 21.325 com estimativa de referência (taxa de reciprocidade brasileira de US$ 90/adulto; menores de 18 isentos).'}
          </p>
        </div>

        {/* 1. Objetivo */}
        <div className="space-y-2">
          <label className="text-xs font-semibold text-[#0B1628] dark:text-slate-100 block">
            {isEsCL ? '1. ¿Cuál es tu principal objetivo en Chile?' : '1. Qual seu principal objetivo no Chile?'}
          </label>
          <div className="grid grid-cols-1 gap-2">
            {GOAL_OPTIONS.map((opt) => {
              const active = answers.mainGoal === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`quiz-goal-${opt.id}`}
                  onClick={() => {
                    updateAnswers((prev) => ({ ...prev, mainGoal: opt.id }), 'main_goal');
                    if (opt.id === 'estudar') onUpdateProfile?.({ route: 'estudante' });
                    else if (opt.id === 'aposentadoria_renda') onUpdateProfile?.({ route: 'renda' });
                    else if (opt.id === 'trabalho_remoto') onUpdateProfile?.({ route: 'mercosul' });
                  }}
                  className={`text-left px-3.5 py-2.5 rounded-xl border transition-all ${
                    active
                      ? 'border-[#0F3D91] dark:border-[#E5C77B] bg-[#F1F5FF] dark:bg-[#132038] text-[#0B1628] dark:text-white'
                      : 'border-[#E5E7EB] dark:border-[#1E2E47] bg-[#FAFBFD] dark:bg-[#0B1220] text-[#334155] dark:text-slate-300 hover:border-[#94A3B8]'
                  }`}
                >
                  <p className="text-xs font-bold">{isEsCL ? opt.labelEs : opt.label}</p>
                  <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                    {isEsCL ? opt.subEs : opt.sub}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Nacionalidade + Onde está */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-[#0B1628] dark:text-slate-100 block">
              2. Cidadania Brasileira / Mercosul?
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { label: 'Sim', val: true },
                { label: 'Outra', val: false },
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() =>
                    updateAnswers((p) => ({ ...p, isMercosulCitizen: opt.val }), 'citizenship')
                  }
                  className={`py-2 rounded-lg text-xs font-semibold border transition-colors ${
                    answers.isMercosulCitizen === opt.val
                      ? 'bg-[#0B1628] dark:bg-[#E5C77B] text-white dark:text-[#070E1C] border-transparent'
                      : 'border-[#E5E7EB] dark:border-[#1E2E47] text-[#475569] dark:text-slate-300'
                  }`}
                >
                  {isEsCL ? (opt.val ? 'Sí' : 'Otra') : opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-[#0B1628] dark:text-slate-100 block">
              {isEsCL ? '3. ¿Dónde estás hoy?' : '3. Onde você está hoje?'}
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { label: isEsCL ? 'En Brasil' : 'No Brasil', val: 'brasil' as const },
                { label: isEsCL ? 'En Chile' : 'No Chile', val: 'chile_turista' as const },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() =>
                    updateAnswers((p) => ({ ...p, currentLocation: opt.val }), 'location')
                  }
                  className={`py-2 rounded-lg text-xs font-semibold border transition-colors ${
                    answers.currentLocation === opt.val
                      ? 'bg-[#0B1628] dark:bg-[#E5C77B] text-white dark:text-[#070E1C] border-transparent'
                      : 'border-[#E5E7EB] dark:border-[#1E2E47] text-[#475569] dark:text-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 4. Condições Específicas */}
        <div className="space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="flex items-center gap-2.5 p-3 rounded-xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-[#FAFBFD] dark:bg-[#0B1220] cursor-pointer">
              <input
                type="checkbox"
                checked={answers.hasChileJobOffer}
                onChange={(e) => {
                  const checked = e.target.checked;
                  updateAnswers((p) => ({ ...p, hasChileJobOffer: checked }), 'job_offer');
                  if (checked) onUpdateProfile?.({ route: 'trabalho' });
                }}
                className="rounded accent-[#0F3D91]"
              />
              <span className="text-xs font-medium text-[#0B1628] dark:text-slate-200">
                {isEsCL ? 'Tengo oferta laboral en Chile' : 'Tenho proposta de emprego no Chile'}
              </span>
            </label>
            <label className="flex items-center gap-2.5 p-3 rounded-xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-[#FAFBFD] dark:bg-[#0B1220] cursor-pointer">
              <input
                type="checkbox"
                checked={answers.bringingFamily}
                onChange={(e) => {
                  const checked = e.target.checked;
                  updateAnswers((p) => ({ ...p, bringingFamily: checked }), 'family');
                  onUpdateProfile?.({ household: checked ? 'familia' : 'solo' });
                }}
                className="rounded accent-[#0F3D91]"
              />
              <span className="text-xs font-medium text-[#0B1628] dark:text-slate-200 inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#E5C77B]" />
                {isEsCL ? 'Viajo con pareja / hijos' : 'Vou com cônjuge / filhos'}
              </span>
            </label>
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-[#FAFBFD] dark:bg-[#0B1220] cursor-pointer">
            <input
              type="checkbox"
              data-testid="quiz-chilean-family-tie"
              checked={Boolean(answers.hasChileanFamilyTie)}
              onChange={(e) => {
                const checked = e.target.checked;
                updateAnswers((p) => ({ ...p, hasChileanFamilyTie: checked }), 'family_tie');
                if (checked) onUpdateProfile?.({ route: 'familia' });
              }}
              className="mt-0.5 rounded accent-[#0F3D91]"
            />
            <span className="text-xs font-medium text-[#0B1628] dark:text-slate-200 leading-snug">
              {isEsCL
                ? 'Tengo vínculo familiar directo con chileno(a) o residente definitivo'
                : 'Tenho vínculo familiar direto com chileno(a) ou residente definitivo'}
              <span className="block text-[11px] font-normal text-[#64748B] dark:text-slate-400 mt-0.5">
                {isEsCL
                  ? 'Excepción Art. 69 Ley Nº 21.325 (permite solicitar dentro de Chile)'
                  : 'Exceção do Art. 69 da Ley Nº 21.325 (permite solicitar de dentro do Chile)'}
              </span>
            </span>
          </label>
        </div>

        {/* 5. Renda Mensal */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#0B1628] dark:text-slate-100">
              {isEsCL ? '5. Ingreso mensual remoto o pasivo (BRL)' : '5. Renda mensal remota ou passiva (R$)'}
            </span>
            <span className="font-mono font-bold text-[#0F3D91] dark:text-[#E5C77B] tabular-nums">
              {formatBrl(answers.monthlyPassiveOrRemoteBrl)}/{isEsCL ? 'mes' : 'mês'}
            </span>
          </div>
          <input
            type="range"
            min={2000}
            max={35000}
            step={500}
            value={answers.monthlyPassiveOrRemoteBrl}
            onChange={(e) => {
              const val = Number(e.target.value);
              updateAnswers((p) => ({ ...p, monthlyPassiveOrRemoteBrl: val }), 'income_slider');
              onUpdateProfile?.({ monthlyIncomeBrl: val });
            }}
            className="w-full accent-[#0F3D91] dark:accent-[#E5C77B]"
          />
        </div>
      </div>

      {/* Right: Ranked Side-by-Side Comparison */}
      <div className="lg:col-span-7 space-y-5">
        {/* Top Recommendation Hero Card */}
        <div className="rounded-2xl border border-[#1E2E47] bg-[#070E1C] text-white p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#E5C77B] inline-flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5" aria-hidden="true" />
                {isEsCL ? 'Mejor afinidad' : 'Melhor aderência'} · {topChoice.badge}
              </p>
              <h3 className="font-display text-2xl font-bold text-white" data-testid="quiz-top-visa-name">
                {topChoice.name}
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed max-w-xl">{topChoice.summary}</p>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2.5 text-center shrink-0">
              <p className="text-[10px] uppercase tracking-wider text-slate-300">
                {isEsCL ? 'Afinidad' : 'Aderência'}
              </p>
              <p className="font-mono text-2xl font-bold text-[#E5C77B] tabular-nums">
                {topChoice.fitScore}%
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3">
              <p className="text-[11px] text-slate-400 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#E5C77B]" />{' '}
                {isEsCL ? 'Plazo estimado' : 'Prazo estimado'}
              </p>
              <p className="text-xs sm:text-sm font-bold text-white mt-0.5 leading-snug">
                {topChoice.estimatedMonthsLabel}
              </p>
            </div>
            <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3">
              <p className="text-[11px] text-slate-400">
                {isEsCL ? 'Estimación tasa SERMIG + notaría' : 'Estimativa taxa SERMIG + cartório'}
              </p>
              <p className="text-sm font-bold text-white font-mono tabular-nums mt-0.5">
                {formatBrl(topChoice.estimatedTotalBrl)}
              </p>
              <p className="text-[10px] text-slate-400 font-mono tabular-nums">
                US$ {topChoice.officialFeeUsd}/{isEsCL ? 'adulto' : 'adulto'} · ≈ {formatClpCompact(topChoice.estimatedTotalClp)}
              </p>
            </div>
            <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3">
              <p className="text-[11px] text-slate-400">
                {isEsCL ? '¿Permite trabajar?' : 'Permite trabalhar?'}
              </p>
              <p className="text-xs font-semibold text-emerald-300 mt-0.5">{topChoice.allowsWork}</p>
            </div>
          </div>

          <p className="text-[11px] text-slate-400 leading-relaxed">
            {isEsCL
              ? 'Índice de alineación calculado según tus respuestas y el tipo de cambio/parámetros actuales. Estimación de referencia sujeta a variación cambiaria, número de solicitantes y tasas oficiales.'
              : 'Índice de alinhamento calculado a partir das suas respostas e do câmbio/parâmetros atuais. Estimativa de referência sujeita a variação cambial, número de requerentes e taxas oficiais.'}
          </p>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              data-testid="quiz-download-pdf-btn"
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              {isEsCL ? 'Descargar Comparativo PDF' : 'Baixar Comparativo PDF'}
            </button>
            {onSelectTool && (
              <>
                <button
                  type="button"
                  onClick={() => handleApplyTopRouteAndNavigate('checklist')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg text-xs font-semibold text-white bg-white/[0.07] hover:bg-white/[0.14] border border-white/15 transition-colors whitespace-nowrap"
                >
                  <FileCheck2 className="w-3.5 h-3.5 text-[#E5C77B]" />
                  {isEsCL ? 'Ver Checklist de esta Ruta' : 'Ver Checklist desta Rota'}
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyTopRouteAndNavigate('radar_risco')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg text-xs font-semibold text-white bg-white/[0.07] hover:bg-white/[0.14] border border-white/15 transition-colors whitespace-nowrap"
                >
                  <ShieldAlert className="w-3.5 h-3.5 text-[#E5C77B]" />
                  {isEsCL ? 'Auditar Riesgos' : 'Auditar Riscos'}
                </button>
              </>
            )}
            <a
              href={buildWhatsAppUrl(
                whatsapp,
                isEsCL
                  ? `¡Hola! Hice el Quiz de Visas (45s) de D&M Integra Chile y mi #1 fue ${topChoice.name} (${topChoice.fitScore}%). Quiero confirmar mi elegibilidad.`
                  : `Olá! Fiz o Quiz de Vistos (45s) da D&M Integra Chile e meu #1 foi ${topChoice.name} (${topChoice.fitScore}%). Quero confirmar minha elegibilidade.`,
              )}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                trackFunnelEvent('whatsapp_cta_click', {
                  tool_id: 'quiz_visto',
                  source_surface: isPreviewMode ? 'quiz_preview' : 'quiz_unlocked',
                  locale,
                });
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#60A5FA] hover:text-white ml-auto whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              WhatsApp
            </a>
          </div>
        </div>

        {/* Full 5-Route Comparison Cards */}
        <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-5 space-y-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-display text-sm font-bold text-[#0B1628] dark:text-white">
                {isEsCL
                  ? 'Comparativo Lado a Lado (5 Categorías SERMIG)'
                  : 'Comparativo Lado a Lado (5 Categorias SERMIG)'}
              </h4>
              <div className="flex items-center gap-3 text-[11px] font-mono text-[#64748B] dark:text-slate-400 tabular-nums">
                <span>1 BRL = CLP {rate.brlToClp.toFixed(2).replace('.', ',')}</span>
                <button
                  type="button"
                  onClick={() => onNavigate('/diagnostico')}
                  className="font-sans font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline inline-flex items-center gap-1"
                >
                  {isEsCL ? 'Diagnóstico completo' : 'Diagnóstico completo'}
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>
            <p className="text-[11px] text-[#64748B] dark:text-slate-400">
              {isEsCL
                ? 'Índice de alineación calculado según tus respuestas y el tipo de cambio/parámetros actuales · Los valores en BRL son estimaciones de referencia sujetas a variación cambiaria, número de solicitantes y tasas oficiales.'
                : 'Índice de alinhamento calculado a partir das suas respostas e do câmbio/parâmetros atuais · Valores em R$ são estimativas de referência sujeitas a variação cambial, número de requerentes e taxas oficiais.'}
            </p>
          </div>

          <div className="divide-y divide-[#E5E7EB] dark:divide-[#1E2E47]">
            {comparison.map((opt, idx) => (
              <div
                key={opt.id}
                className={`py-4 first:pt-2 last:pb-1 space-y-2 ${
                  idx === 0 ? 'bg-[#F8FAFF] dark:bg-[#111E35]/60 -mx-5 px-5 rounded-xl' : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#0F3D91] dark:text-[#E5C77B] tabular-nums">
                      #{idx + 1}
                    </span>
                    <p className="text-sm font-bold text-[#0B1628] dark:text-white">{opt.name}</p>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
                    <span className="text-[#475569] dark:text-slate-300">{opt.estimatedMonthsLabel}</span>
                    <span className="font-bold text-[#0B1628] dark:text-white">
                      {formatBrl(opt.estimatedTotalBrl)}
                    </span>
                    <span
                      className={`font-bold ${
                        opt.fitScore >= 80
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : opt.fitScore >= 55
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {opt.fitScore}%
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-[#475569] dark:text-slate-300">{opt.locationRule}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5 text-[11px]">
                  <ul className="space-y-1 text-emerald-800 dark:text-emerald-300">
                    {opt.pros.slice(0, 2).map((p) => (
                      <li key={p} className="flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>{p}</span>
                      </li>
                    ))}
                  </ul>
                  <ul className="space-y-1 text-amber-800 dark:text-amber-300">
                    {opt.cautions.map((c) => (
                      <li key={c} className="flex items-start gap-1.5">
                        <span className="font-bold">•</span>
                        <span>{c}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
