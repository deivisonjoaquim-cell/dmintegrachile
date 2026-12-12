import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Download,
  MessageCircle,
  ShieldAlert,
  ShieldCheck,
  Square,
} from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useLiveExchangeRate } from '../../hooks/useLiveExchangeRate';
import {
  evaluateSermigRejectionRisk,
  type ExtendedToolId,
  type LeadMagnetDossierPayload,
  SERMIG_RISK_FACTORS,
  type SermigRiskFactorId,
} from '../../utils/breakthroughToolsEngine';
import { buildWhatsAppUrl } from '../../utils/formatters';

interface SermigRiskScannerToolProps {
  whatsapp: string;
  onNavigate: (path: string) => void;
  onRequestPdf: (payload: LeadMagnetDossierPayload) => void;
  onSelectTool?: (toolId: ExtendedToolId) => void;
}

const SCENARIO_PRESETS: Array<{
  id: string;
  label: string;
  factors: SermigRiskFactorId[];
}> = [
  { id: 'limpo', label: 'Protocolo Limpo', factors: [] },
  {
    id: 'turista',
    label: 'Turista no Chile',
    factors: ['turista_no_chile', 'sem_apostila_haia', 'sem_revisao_tecnica'],
  },
  {
    id: 'familia_filhos',
    label: 'Mudança c/ Filhos',
    factors: ['menor_sem_um_genitor', 'antecedentes_vencendo', 'sem_plano_cedula_30d'],
  },
  {
    id: 'terceiro_pais',
    label: 'Morou em 3º País',
    factors: ['terceiro_pais_sem_antecedentes', 'sem_apostila_haia'],
  },
];

export const SermigRiskScannerTool: React.FC<SermigRiskScannerToolProps> = ({
  whatsapp,
  onNavigate,
  onRequestPdf,
  onSelectTool,
}) => {
  const { isEsCL } = useLanguage();
  const { rate } = useLiveExchangeRate({ autoRefreshMs: 5 * 60 * 1000 });
  const [selectedIds, setSelectedIds] = useState<SermigRiskFactorId[]>([
    'sem_apostila_haia',
    'sem_revisao_tecnica',
  ]);

  const toggleFactor = (id: SermigRiskFactorId) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const evaluation = useMemo(() => evaluateSermigRejectionRisk(selectedIds), [selectedIds]);

  const gaugeRadius = 46;
  const gaugeCircumference = 2 * Math.PI * gaugeRadius;
  const gaugeOffset = gaugeCircumference * (1 - evaluation.safetyScore / 100);

  const gaugeStroke =
    evaluation.riskLevel === 'critico'
      ? '#EF4444'
      : evaluation.riskLevel === 'moderado'
        ? '#F59E0B'
        : '#10B981';

  const statusTone =
    evaluation.riskLevel === 'critico'
      ? {
          label: isEsCL ? 'Riesgo Crítico de Rechazo' : 'Risco Crítico de Inadmissibilidade',
          textClass: 'text-rose-400',
          icon: AlertOctagon,
        }
      : evaluation.riskLevel === 'moderado'
        ? {
            label: isEsCL ? 'Riesgo Moderado de Subsanación' : 'Risco Moderado de Exigência (5d úteis)',
            textClass: 'text-amber-300',
            icon: AlertTriangle,
          }
        : {
            label: isEsCL ? 'Bajo Riesgo · Escenario Limpio' : 'Baixo Risco · Protocolo Limpo',
            textClass: 'text-emerald-400',
            icon: ShieldCheck,
          };

  const StatusIcon = statusTone.icon;

  const buildDossierPayload = (): LeadMagnetDossierPayload => ({
    toolId: 'radar_risco',
    toolTitle: 'Radar Anti-Rejeição SERMIG (Ley Nº 21.325)',
    headline: evaluation.headline,
    subtitle: 'Auditoria preventiva de inadmissibilidade, subsanación (5 dias úteis · Ley 19.880) e prazos SERMIG.',
    recommendedRoute: 'Análise Preventiva · Residência Temporária SERMIG',
    viabilityScore: evaluation.safetyScore,
    leadTemperature: evaluation.leadTemperature,
    riskFlags: evaluation.triggeredFactors.map((f) => f.titlePt),
    kpis: [
      {
        label: 'Índice de Segurança',
        value: `${evaluation.safetyScore}/100`,
        sublabel: statusTone.label,
      },
      {
        label: 'Pontos Detectados',
        value: `${evaluation.triggeredFactors.length} de ${SERMIG_RISK_FACTORS.length}`,
        sublabel: `${evaluation.criticalCount} crítico(s) · ${evaluation.highCount} alto(s)`,
      },
      {
        label: 'Atraso Evitável',
        value:
          evaluation.estimatedDaysDelayRisk > 0
            ? `~${evaluation.estimatedDaysDelayRisk} dias`
            : '0 dias',
        sublabel: 'Risco estimado de retrabalho',
      },
    ],
    sections: [
      {
        title: 'Diagnóstico Preventivo',
        bullets: [evaluation.guidance],
      },
      {
        title:
          evaluation.triggeredFactors.length > 0
            ? 'Bloqueios Detectados e Plano de Correção Jurídica'
            : 'Boas Práticas para Protocolo Limpo',
        bullets:
          evaluation.triggeredFactors.length > 0
            ? evaluation.triggeredFactors.map(
                (f) => `${f.titlePt} (${f.legalBasis}): ${f.fixActionPt}`,
              )
            : [
                'Conferir validade de 60 dias dos Antecedentes PF na data exata do protocolo.',
                'Validar Apostila de Haia em todas as certidões civis antes do upload no SERMIG.',
                'Monitorar notificações do portal SERMIG (prazo peremptório de 5 dias úteis pela Ley Nº 19.880 Art. 31).',
                'Planejar o registro na PDI e solicitação da Cédula (RUT) dentro de 30 dias após chegar (Art. 43 Ley 21.325).',
              ],
      },
    ],
    consultantNotesSummary: `Riscos marcados (${evaluation.triggeredFactors.length}/${SERMIG_RISK_FACTORS.length}): ${
      evaluation.triggeredFactors.map((f) => f.titlePt).join(' | ') || 'Nenhum bloqueio marcado'
    }. Atraso evitável estimado: ${evaluation.estimatedDaysDelayRisk} dias.`,
    whatsappSummary: evaluation.whatsappSummary,
    exchangeRateBrlClp: rate.brlToClp,
    ufRateClp: rate.ufClp,
  });

  return (
    <div
      data-testid="tool-sermig-risk-radar"
      className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
    >
      {/* Left 6 Columns: 10 Interactive Ley 21.325 Risk Checkboxes + Quick Presets */}
      <div className="lg:col-span-6 rounded-2xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-6 sm:p-7 space-y-5">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold tracking-[0.06em] text-[#0F3D91] dark:text-[#60A5FA]">
            {isEsCL
              ? '02. Auditoría Preventiva · Ley Nº 21.325'
              : '02. Auditoria Preventiva · Ley Nº 21.325'}
          </p>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#0B1628] dark:text-white leading-tight">
            {isEsCL
              ? 'Radar Anti-Rechazo SERMIG: ¿tu visa corre peligro?'
              : 'Radar Anti-Rejeição SERMIG: seu visto pode ser barrado?'}
          </h2>
          <p className="text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">
            {isEsCL
              ? 'Marca las situaciones que aplican a tu caso o prueba un escenario rápido abajo.'
              : 'Marque as situações do seu cenário ou teste um perfil rápido abaixo. Detectamos causas reais de inadmissibilidade e exigências de 5 dias úteis.'}
          </p>
        </div>

        {/* 1-Click Scenario Presets */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-[#64748B] dark:text-slate-400 mr-1">
            Simular cenário:
          </span>
          {SCENARIO_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              data-testid={`risk-preset-${preset.id}`}
              onClick={() => setSelectedIds(preset.factors)}
              className="px-2.5 py-1.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#131D30] hover:border-[#0F3D91] dark:hover:border-[#E5C77B] text-[11px] font-semibold text-[#0B1628] dark:text-slate-200 transition-colors whitespace-nowrap"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="divide-y divide-[#E5E7EB] dark:divide-[#1E2E47] border-y border-[#E5E7EB] dark:border-[#1E2E47]">
          {SERMIG_RISK_FACTORS.map((factor) => {
            const active = selectedIds.includes(factor.id);
            const sevLabel =
              factor.severity === 'critico'
                ? 'Crítico'
                : factor.severity === 'alto'
                  ? 'Alto'
                  : 'Moderado';
            const sevColor =
              factor.severity === 'critico'
                ? 'text-rose-700 dark:text-rose-400'
                : factor.severity === 'alto'
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-[#0F3D91] dark:text-[#60A5FA]';

            return (
              <button
                key={factor.id}
                type="button"
                data-testid={`risk-factor-${factor.id}`}
                aria-pressed={active}
                onClick={() => toggleFactor(factor.id)}
                className={`w-full py-3 px-2.5 -mx-2.5 rounded-lg text-left flex items-start gap-3 transition-colors ${
                  active
                    ? 'bg-rose-50/70 dark:bg-rose-950/25'
                    : 'hover:bg-[#F8FAFC] dark:hover:bg-[#131D30]/70'
                }`}
              >
                <span className="mt-0.5 shrink-0">
                  {active ? (
                    <CheckSquare className="w-5 h-5 text-rose-600 dark:text-rose-400" />
                  ) : (
                    <Square className="w-5 h-5 text-[#94A3B8] dark:text-slate-500" />
                  )}
                </span>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-xs sm:text-sm font-semibold text-[#0B1628] dark:text-white leading-snug">
                      {isEsCL ? factor.titleEs : factor.titlePt}
                    </p>
                    <span className={`font-mono text-[11px] font-bold ${sevColor} whitespace-nowrap`}>
                      {sevLabel} · +{factor.estimatedDelayDays}d
                    </span>
                  </div>
                  <p className="text-xs text-[#4B5563] dark:text-slate-300 leading-relaxed">
                    {isEsCL ? factor.questionEs : factor.questionPt}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2 text-xs text-[#64748B] dark:text-slate-400">
          <span>
            {selectedIds.length === 0
              ? isEsCL
                ? 'Ningún factor de riesgo marcado'
                : 'Nenhum fator de risco marcado'
              : `${selectedIds.length} de ${SERMIG_RISK_FACTORS.length} ${selectedIds.length === 1 ? 'fator marcado' : 'fatores marcados'}`}
          </span>
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline"
            >
              {isEsCL ? 'Limpiar selección' : 'Limpar seleção'}
            </button>
          )}
        </div>
      </div>

      {/* Right 6 Columns: Live Radial Gauge + Legal Remedies + PDF Lead Magnet */}
      <div className="lg:col-span-6 space-y-5">
        <div className="rounded-2xl bg-[#070E1C] text-white border border-white/10 p-6 sm:p-7 space-y-6">
          <div className="flex flex-col sm:flex-row items-center gap-6">
            {/* Crisp SVG Radial Safety Meter */}
            <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
              <svg className="w-28 h-28 -rotate-90" viewBox="0 0 112 112" aria-hidden="true">
                <circle
                  cx="56"
                  cy="56"
                  r={gaugeRadius}
                  fill="none"
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth="8"
                />
                <circle
                  cx="56"
                  cy="56"
                  r={gaugeRadius}
                  fill="none"
                  stroke={gaugeStroke}
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={gaugeCircumference}
                  strokeDashoffset={gaugeOffset}
                  className="transition-all duration-500 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span
                  className="font-mono text-2xl font-bold text-white tabular-nums leading-none"
                  data-testid="risk-safety-score"
                >
                  {evaluation.safetyScore}
                </span>
                <span className="text-[10px] font-mono text-slate-400 mt-0.5">/ 100</span>
              </div>
            </div>

            <div className="space-y-1.5 text-center sm:text-left">
              <p className={`text-xs font-mono font-bold ${statusTone.textClass}`}>
                {statusTone.label}
              </p>
              <h3 className="font-display text-xl font-bold text-white leading-snug">
                {evaluation.headline}
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">{evaluation.guidance}</p>
            </div>
          </div>

          {/* Quantified Impact Bar */}
          <div className="grid grid-cols-3 gap-3 pt-4 border-t border-white/10 text-center">
            <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3">
              <p className="text-[10px] text-slate-400">Críticos</p>
              <p className="font-mono text-lg font-bold text-rose-400 tabular-nums mt-0.5">
                {evaluation.criticalCount}
              </p>
            </div>
            <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3">
              <p className="text-[10px] text-slate-400">Altos / Médios</p>
              <p className="font-mono text-lg font-bold text-amber-300 tabular-nums mt-0.5">
                {evaluation.highCount + evaluation.moderateCount}
              </p>
            </div>
            <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3">
              <p className="text-[10px] text-slate-400">Atraso Evitável</p>
              <p className="font-mono text-lg font-bold text-[#E5C77B] tabular-nums mt-0.5">
                {evaluation.estimatedDaysDelayRisk > 0 ? `${evaluation.estimatedDaysDelayRisk}d` : '0d'}
              </p>
            </div>
          </div>

          {/* Primary Lead Magnet CTA: Download Branded PDF Audit */}
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              data-testid="risk-download-pdf-btn"
              onClick={() => onRequestPdf(buildDossierPayload())}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg text-xs sm:text-sm font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] transition-colors shadow-[0_10px_28px_rgba(201,168,106,0.28)]"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              {isEsCL
                ? 'Descargar Parecer Anti-Rechazo + Plan de Corrección (PDF Gratis)'
                : 'Baixar Parecer Anti-Rejeição + Plano de Correção (PDF Grátis)'}
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <a
                href={buildWhatsAppUrl(whatsapp, evaluation.whatsappSummary)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold border border-white/20 bg-white/[0.05] hover:bg-white/10 text-white transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#E5C77B]" />
                {isEsCL ? 'Corregir por WhatsApp' : 'Corrigir no WhatsApp'}
              </a>
              {onSelectTool ? (
                <button
                  type="button"
                  onClick={() => onSelectTool('embarque')}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold border border-white/20 bg-white/[0.05] hover:bg-white/10 text-white transition-colors"
                >
                  <Calendar className="w-3.5 h-3.5 text-[#E5C77B]" />
                  Montar Cronograma Seguro
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate('/diagnostico')}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold border border-white/20 bg-white/[0.05] hover:bg-white/10 text-white transition-colors"
                >
                  Fazer Diagnóstico Completo
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Specific Legal Remedies List */}
        <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-6 space-y-4">
          <div className="flex items-center gap-2">
            {evaluation.triggeredFactors.length > 0 ? (
              <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400" />
            ) : (
              <StatusIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            )}
            <h4 className="font-display text-base font-bold text-[#0B1628] dark:text-white">
              {evaluation.triggeredFactors.length > 0
                ? isEsCL
                  ? 'Soluciones jurídicas para los riesgos detectados'
                  : 'Como blindar cada ponto detectado no seu caso'
                : isEsCL
                  ? 'Checklist preventivo antes de protocolar'
                  : 'Boas práticas antes de enviar seu pedido ao SERMIG'}
            </h4>
          </div>

          {evaluation.triggeredFactors.length > 0 ? (
            <div className="divide-y divide-[#E5E7EB] dark:divide-[#1E2E47]">
              {evaluation.triggeredFactors.map((factor) => (
                <div key={factor.id} className="py-4 first:pt-1 last:pb-0 space-y-1.5">
                  <p className="text-xs font-mono font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
                    {factor.legalBasis}
                  </p>
                  <p className="text-sm font-bold text-[#0B1628] dark:text-white">{factor.titlePt}</p>
                  <p className="text-xs text-[#4B5563] dark:text-slate-300 leading-relaxed">
                    <strong className="text-rose-700 dark:text-rose-400">Risco:</strong>{' '}
                    {factor.consequencePt}
                  </p>
                  <p className="text-xs text-[#0B1628] dark:text-slate-200 leading-relaxed">
                    <strong className="text-emerald-700 dark:text-emerald-400">Solução D&M:</strong>{' '}
                    {factor.fixActionPt}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <ul className="space-y-2 text-xs text-[#4B5563] dark:text-slate-300">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  Mantenha seu passaporte com mais de 12 meses de validade e digitalização de alta nitidez.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  Emita os Antecedentes Criminais PF apenas na semana do apostilamento e protocolo no SERMIG (validade de 60 dias).
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  Acompanhe semanalmente as notificações (prazo de 5 dias úteis pela Ley Nº 19.880 Art. 31) e agende PDI + RUT para os primeiros 30 dias no Chile.
                </span>
              </li>
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
