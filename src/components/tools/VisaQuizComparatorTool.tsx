import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Download,
  MessageCircle,
  Sparkles,
  Users,
} from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useLiveExchangeRate } from '../../hooks/useLiveExchangeRate';
import type { LeadMagnetDossierPayload } from '../../utils/breakthroughToolsEngine';
import { formatBrl, formatClpCompact } from '../../utils/chileCostOfLiving';
import { buildWhatsAppUrl } from '../../utils/formatters';
import {
  evaluateVisaQuizComparison,
  type VisaQuizAnswers,
} from '../../utils/strategicUpgradesEngine';

interface VisaQuizComparatorToolProps {
  whatsapp: string;
  onNavigate: (path: string) => void;
  onRequestPdf: (payload: LeadMagnetDossierPayload) => void;
}

const GOAL_OPTIONS: Array<{ id: VisaQuizAnswers['mainGoal']; label: string; sub: string }> = [
  { id: 'morar_trabalhar', label: 'Morar e trabalhar no Chile', sub: 'Mercado local ou liberdade total' },
  { id: 'trabalho_remoto', label: 'Trabalhar remoto (R$ / USD)', sub: 'Nômade digital ou prestador remoto' },
  { id: 'aposentadoria_renda', label: 'Viver de renda / aposentadoria', sub: 'Renda passiva ou benefício' },
  { id: 'empreender', label: 'Empreender / abrir empresa', sub: 'SII, comércio ou consultoria' },
  { id: 'estudar', label: 'Estudar (graduação / pós)', sub: 'Universidade ou curso reconhecido' },
];

export const VisaQuizComparatorTool: React.FC<VisaQuizComparatorToolProps> = ({
  whatsapp,
  onNavigate,
  onRequestPdf,
}) => {
  const { isEsCL } = useLanguage();
  const { rate } = useLiveExchangeRate({ autoRefreshMs: 5 * 60 * 1000 });

  const [answers, setAnswers] = useState<VisaQuizAnswers>({
    isMercosulCitizen: true,
    mainGoal: 'morar_trabalhar',
    hasChileJobOffer: false,
    monthlyPassiveOrRemoteBrl: 8500,
    currentLocation: 'brasil',
    bringingFamily: false,
  });

  const comparison = useMemo(
    () =>
      evaluateVisaQuizComparison(answers, {
        brlToClp: rate.brlToClp,
        usdBrl: rate.usdBrl,
      }),
    [answers, rate.brlToClp, rate.usdBrl],
  );

  const topChoice = comparison[0];

  const handleDownloadPdf = () => {
    onRequestPdf({
      toolId: 'quiz_visto',
      toolTitle: 'Comparador Estratégico de Vistos Chile (Quiz 45s)',
      headline: `Rota #1 recomendada: ${topChoice.name} (${topChoice.fitScore}% de aderência)`,
      subtitle: `Comparativo completo entre 5 rotas migratórias com estimativas em R$ e CLP (1 BRL = CLP ${rate.brlToClp.toFixed(2)}).`,
      recommendedRoute: topChoice.name,
      viabilityScore: topChoice.fitScore,
      leadTemperature: topChoice.fitScore >= 80 ? 'Quente' : 'Morno',
      kpis: [
        { label: 'Visto #1', value: topChoice.name, sublabel: `${topChoice.fitScore}% aderência` },
        { label: 'Prazo Estimado', value: topChoice.estimatedMonthsLabel, sublabel: 'Análise SERMIG' },
        {
          label: 'Custo Estimado',
          value: formatBrl(topChoice.estimatedTotalBrl),
          sublabel: `≈ ${formatClpCompact(topChoice.estimatedTotalClp)}`,
        },
      ],
      sections: [
        {
          title: `Por que ${topChoice.name} liderou seu ranking`,
          bullets: [topChoice.summary, ...topChoice.pros],
        },
        {
          title: 'Ranking Comparativo das 5 Rotas',
          bullets: comparison.map(
            (opt, idx) =>
              `#${idx + 1} ${opt.name}: ${opt.fitScore}% aderência · ${opt.estimatedMonthsLabel} · ${formatBrl(opt.estimatedTotalBrl)} (${opt.allowsWork})`,
          ),
        },
      ],
      consultantNotesSummary: `Quiz Comparador (45s): #1 ${topChoice.name} (${topChoice.fitScore}%), prazo ${topChoice.estimatedMonthsLabel}, custo estimado ${formatBrl(topChoice.estimatedTotalBrl)}.`,
      whatsappSummary: `Olá! Fiz o Quiz Comparador de Vistos (45s) e o resultado #1 foi ${topChoice.name} (${topChoice.fitScore}%). Gostaria de validar minha estratégia com a D&M Integra Chile.`,
      exchangeRateBrlClp: rate.brlToClp,
      ufRateClp: rate.ufClp,
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: 45-second Quiz Controls */}
      <div className="lg:col-span-5 rounded-2xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-6 space-y-5">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0F3D91] dark:text-[#E5C77B] inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            {isEsCL ? 'Quiz Rápido · 45 Segundos' : 'Quiz Rápido · 45 Segundos'}
          </p>
          <h2 className="font-display text-xl font-bold text-[#0B1628] dark:text-white">
            Qual visto combina melhor com o seu perfil?
          </h2>
          <p className="text-xs text-[#4B5563] dark:text-slate-300 leading-relaxed">
            Responda 5 pontos rápidos e compare Mercosul, Trabalho, Rentista, Nômade Digital e Estudante lado a lado.
          </p>
        </div>

        {/* 1. Objetivo */}
        <div className="space-y-2">
          <label className="text-xs font-semibold text-[#0B1628] dark:text-slate-100 block">
            1. Qual seu principal objetivo no Chile?
          </label>
          <div className="grid grid-cols-1 gap-2">
            {GOAL_OPTIONS.map((opt) => {
              const active = answers.mainGoal === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAnswers((prev) => ({ ...prev, mainGoal: opt.id }))}
                  className={`text-left px-3.5 py-2.5 rounded-xl border transition-all ${
                    active
                      ? 'border-[#0F3D91] dark:border-[#E5C77B] bg-[#F1F5FF] dark:bg-[#132038] text-[#0B1628] dark:text-white'
                      : 'border-[#E5E7EB] dark:border-[#1E2E47] bg-[#FAFBFD] dark:bg-[#0B1220] text-[#334155] dark:text-slate-300 hover:border-[#94A3B8]'
                  }`}
                >
                  <p className="text-xs font-bold">{opt.label}</p>
                  <p className="text-[11px] text-[#64748B] dark:text-slate-400">{opt.sub}</p>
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
                  onClick={() => setAnswers((p) => ({ ...p, isMercosulCitizen: opt.val }))}
                  className={`py-2 rounded-lg text-xs font-semibold border transition-colors ${
                    answers.isMercosulCitizen === opt.val
                      ? 'bg-[#0B1628] dark:bg-[#E5C77B] text-white dark:text-[#070E1C] border-transparent'
                      : 'border-[#E5E7EB] dark:border-[#1E2E47] text-[#475569] dark:text-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-[#0B1628] dark:text-slate-100 block">
              3. Onde você está hoje?
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { label: 'No Brasil', val: 'brasil' as const },
                { label: 'No Chile', val: 'chile_turista' as const },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => setAnswers((p) => ({ ...p, currentLocation: opt.val }))}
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

        {/* 4. Oferta + Família */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex items-center gap-2.5 p-3 rounded-xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-[#FAFBFD] dark:bg-[#0B1220] cursor-pointer">
            <input
              type="checkbox"
              checked={answers.hasChileJobOffer}
              onChange={(e) => setAnswers((p) => ({ ...p, hasChileJobOffer: e.target.checked }))}
              className="rounded"
            />
            <span className="text-xs font-medium text-[#0B1628] dark:text-slate-200">
              Já tenho proposta de emprego no Chile
            </span>
          </label>
          <label className="flex items-center gap-2.5 p-3 rounded-xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-[#FAFBFD] dark:bg-[#0B1220] cursor-pointer">
            <input
              type="checkbox"
              checked={answers.bringingFamily}
              onChange={(e) => setAnswers((p) => ({ ...p, bringingFamily: e.target.checked }))}
              className="rounded"
            />
            <span className="text-xs font-medium text-[#0B1628] dark:text-slate-200 inline-flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#E5C77B]" />
              Vou com cônjuge / filhos
            </span>
          </label>
        </div>

        {/* 5. Renda Mensal */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#0B1628] dark:text-slate-100">
              5. Renda mensal remota ou passiva (R$)
            </span>
            <span className="font-mono font-bold text-[#0F3D91] dark:text-[#E5C77B] tabular-nums">
              {formatBrl(answers.monthlyPassiveOrRemoteBrl)}/mês
            </span>
          </div>
          <input
            type="range"
            min={2000}
            max={30000}
            step={500}
            value={answers.monthlyPassiveOrRemoteBrl}
            onChange={(e) =>
              setAnswers((p) => ({ ...p, monthlyPassiveOrRemoteBrl: Number(e.target.value) }))
            }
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
                Melhor aderência para o seu perfil · {topChoice.badge}
              </p>
              <h3 className="font-display text-2xl font-bold text-white">{topChoice.name}</h3>
              <p className="text-xs text-slate-300 leading-relaxed max-w-xl">{topChoice.summary}</p>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2.5 text-center shrink-0">
              <p className="text-[10px] uppercase tracking-wider text-slate-300">Aderência</p>
              <p className="font-mono text-2xl font-bold text-[#E5C77B] tabular-nums">
                {topChoice.fitScore}%
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3">
              <p className="text-[11px] text-slate-400 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#E5C77B]" /> Prazo estimado
              </p>
              <p className="text-sm font-bold text-white mt-0.5">{topChoice.estimatedMonthsLabel}</p>
            </div>
            <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3">
              <p className="text-[11px] text-slate-400">Estimativa docs + taxas</p>
              <p className="text-sm font-bold text-white font-mono tabular-nums mt-0.5">
                {formatBrl(topChoice.estimatedTotalBrl)}
              </p>
              <p className="text-[10px] text-slate-400 font-mono tabular-nums">
                ≈ {formatClpCompact(topChoice.estimatedTotalClp)}
              </p>
            </div>
            <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3">
              <p className="text-[11px] text-slate-400">Permite trabalhar?</p>
              <p className="text-xs font-semibold text-emerald-300 mt-0.5">{topChoice.allowsWork}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Baixar Comparativo em PDF Grátis
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/diagnostico')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold text-white bg-[#142544] hover:bg-[#1E365F] border border-white/15 transition-colors"
            >
              Validar no Diagnóstico Completo
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <a
              href={buildWhatsAppUrl(
                whatsapp,
                `Olá! Fiz o Quiz de Vistos (45s) da D&M Integra Chile e meu #1 foi ${topChoice.name} (${topChoice.fitScore}%). Quero confirmar minha elegibilidade.`,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#60A5FA] hover:text-white"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              Tirar dúvida no WhatsApp
            </a>
          </div>
        </div>

        {/* Full 5-Route Comparison Cards */}
        <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-display text-sm font-bold text-[#0B1628] dark:text-white">
              Comparativo Lado a Lado (5 Categorias SERMIG)
            </h4>
            <span className="font-mono text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums">
              1 BRL = CLP {rate.brlToClp.toFixed(2).replace('.', ',')}
            </span>
          </div>

          <div className="space-y-3">
            {comparison.map((opt, idx) => (
              <div
                key={opt.id}
                className={`rounded-xl border p-4 space-y-2 transition-colors ${
                  idx === 0
                    ? 'border-[#0F3D91] dark:border-[#E5C77B] bg-[#F8FAFF] dark:bg-[#111E35]'
                    : 'border-[#E5E7EB] dark:border-[#1E2E47] bg-[#FAFBFD] dark:bg-[#0B1220]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-[#0B1628] dark:bg-[#1E2E47] text-white">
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
                      className={`font-bold px-2 py-0.5 rounded ${
                        opt.fitScore >= 80
                          ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300'
                          : opt.fitScore >= 55
                            ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {opt.fitScore}%
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-[#475569] dark:text-slate-300">{opt.locationRule}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-[11px]">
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
