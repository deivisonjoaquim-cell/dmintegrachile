import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Compass,
  Copy,
  Download,
  Eye,
  FileCheck2,
  Lock,
  MessageCircle,
  Pencil,
  RotateCcw,
  Scale,
  ShieldAlert,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { PdfPreviewModal } from '../pdf/PdfPreviewModal';
import { BrandRibbon } from '../BrandLogo';
import { DiagnosticRadarChart } from './DiagnosticRadarChart';
import { PublicWhatIfSimulator, type PublicSimLeverId } from './PublicWhatIfSimulator';
import type { DiagnosticAnswers, EmpresaConfig } from '../../types/domain';
import type { DiagnosticResult } from '../../utils/diagnosticEngine';
import {
  buildWhatsAppUrl,
  formatDateBR,
  openExternalSafe,
} from '../../utils/formatters';
import {
  buildBasicDiagnosticSummary,
  CONSULTANCY_PLANS,
} from '../../utils/portalAccess';
import { importModuleWithRetry } from '../../utils/dynamicImportRecovery';
import { buildPlainLegalRulesForProfile } from '../../utils/diagnosticLegalGuide';
import type { AiDiagnosticDraft } from '../DiagnosticReportView';
import type { SmartDiagnosticBrief } from '../../utils/smartDiagnosticInterpreter';
import type { SiteLocale } from '../../utils/i18n';
import {
  getDiagnosticPublicReportCopy,
  localizePermiteDentroShort,
  localizeProtocoloDentroLabel,
} from '../../utils/diagnosticReportI18n';
import {
  localizeConfidenceLabel,
  localizeLocationLabel,
  localizeSermigRouteName,
  localizeVerdictLabel,
  translateAxisLabel,
} from '../../utils/diagnosticoI18n';
import {
  localizeBasicDiagnosticSummary,
  localizeConsultancyPlan,
  localizeFamilyMemberDiagnosis,
  localizeLegalDisclaimer,
  localizeLegalizationMatrix,
  localizePlainLegalRules,
  localizeSmartDiagnosticBrief,
} from '../../utils/diagnosticPublicProseI18n';

export interface DiagnosticPublicReportViewProps {
  result: DiagnosticResult;
  answers: DiagnosticAnswers;
  empresa: EmpresaConfig;
  hideCosts: boolean;
  savedLeadId?: string | null;
  aiDraft?: AiDiagnosticDraft | null;
  locale: SiteLocale;
  isEsCL: boolean;
  smartBrief: SmartDiagnosticBrief;
  waMessage: string;
  onLogWhatsApp?: (assunto: string, msg: string) => Promise<void>;
  publicSimLevers: PublicSimLeverId[];
  publicSimulatedResult: DiagnosticResult | null;
  publicSimulatedDimensions: ReturnType<typeof buildBasicDiagnosticSummary>["dimensoes"] | null;
  onTogglePublicSimLever: (leverId: PublicSimLeverId) => void;
  onResetPublicSimLevers: () => void;
  onSimulatePublicAnswers?: (simAnswers: DiagnosticAnswers) => DiagnosticResult;
  copiedMsg: boolean;
  setCopiedMsg: React.Dispatch<React.SetStateAction<boolean>>;
  pdfBusy: "download" | "preview" | "download-2p" | "preview-2p" | null;
  setPdfBusy: React.Dispatch<React.SetStateAction<"download" | "preview" | "download-2p" | "preview-2p" | null>>;
  pdfFeedback: string | null;
  setPdfFeedback: React.Dispatch<React.SetStateAction<string | null>>;
  pdfPreview: { title: string; filename: string; blobUrl: string } | null;
  setPdfPreview: React.Dispatch<React.SetStateAction<{ title: string; filename: string; blobUrl: string } | null>>;
  closePdfPreview: () => void;
  onOpenLaw?: () => void;
  onOpenCalendly?: () => void;
  onEditAnswers?: () => void;
  onRestart?: () => void;
  onNavigate?: (path: string) => void;
}

export const DiagnosticPublicReportView: React.FC<DiagnosticPublicReportViewProps> = ({
  result,
  answers,
  empresa,
  hideCosts,
  savedLeadId,
  aiDraft,
  locale,
  isEsCL,
  smartBrief,
  waMessage,
  onLogWhatsApp,
  publicSimLevers,
  publicSimulatedResult,
  publicSimulatedDimensions,
  onTogglePublicSimLever,
  onResetPublicSimLevers,
  onSimulatePublicAnswers,
  copiedMsg,
  setCopiedMsg,
  pdfBusy,
  setPdfBusy,
  pdfFeedback,
  setPdfFeedback,
  pdfPreview,
  setPdfPreview,
  closePdfPreview,
  onOpenLaw,
  onOpenCalendly,
  onEditAnswers,
  onRestart,
  onNavigate,
}) => {
  const togglePublicSimLever = onTogglePublicSimLever;
  const setPublicSimLevers = (_v: PublicSimLeverId[]) => onResetPublicSimLevers();
    const rc = getDiagnosticPublicReportCopy(locale);
    const basicRaw = buildBasicDiagnosticSummary(result, answers);
    const basic = localizeBasicDiagnosticSummary(basicRaw, result, answers, locale);
    const localizedSmartBrief = localizeSmartDiagnosticBrief(smartBrief, answers, result, locale);
    const localizedRouteName = result.recomendada
      ? localizeSermigRouteName(
          result.recomendada.visa.codigo,
          result.recomendada.visa.nomePortugues,
          locale,
        )
      : basic.subcategoriaNome;
    const localizedLocation = localizeLocationLabel(
      basicRaw.perfilResumo?.localizacao || answers.localizacao,
      locale,
    );
    const localizedConfidence = localizeConfidenceLabel(basic.confianca, locale);
    const localizedVerdict = localizeVerdictLabel(basicRaw.veredito, locale);
    const planOrientativa = localizeConsultancyPlan('orientativa', CONSULTANCY_PLANS.orientativa, locale);
    const planCompleta = localizeConsultancyPlan('completa', CONSULTANCY_PLANS.completa, locale);
    const isMercosulRoute = result.recomendada?.visa.codigo === '15';
    const localizedLegalMatrix = result.planoLegalizacaoDocumentos
      ? localizeLegalizationMatrix(result.planoLegalizacaoDocumentos, isMercosulRoute, locale)
      : null;
    const localizedFamily = result.diagnosticoPorPessoa?.map((p) => localizeFamilyMemberDiagnosis(p, locale));
    const localizedDisclaimer = localizeLegalDisclaimer(empresa.avisoLegal, locale);
    const protocoloRef = savedLeadId ? savedLeadId.slice(-8).toUpperCase() : rc.protocolPreliminary;
    const dataEmissao = formatDateBR(basic.dataCalculo || new Date().toISOString());

    const buildPlanWaUrl = (planLabel: string) =>
      buildWhatsAppUrl(
        empresa.whatsapp,
        rc.waPlanText(
          empresa.nome_empresa,
          protocoloRef,
          localizedRouteName,
          basic.notaViabilidade,
          planLabel,
        ),
      );

    const handleCopyPublicSummary = () => {
      const lines = [
        `${rc.copyLines.header} — ${empresa.nome_empresa}`,
        `${rc.copyLines.protocol}: #${protocoloRef} · ${rc.copyLines.issued} ${dataEmissao}`,
        basic.nome ? `${rc.copyLines.applicant}: ${basic.nome}` : null,
        `${rc.copyLines.route}: ${localizedRouteName}`,
        `${rc.copyLines.index}: ${basic.notaViabilidade}/100 (${localizedVerdict}) · ${rc.copyLines.confidence} ${localizedConfidence}`,
        `${rc.copyLines.profile}: ${localizedLocation} · ${basic.familiaResumo || ''}`,
        basic.alertaGeral ? `${rc.copyLines.attention}: ${basic.alertaGeral}` : null,
      ].filter(Boolean);
      navigator.clipboard?.writeText(lines.join('\n')).then(() => {
        setCopiedMsg(true);
        window.setTimeout(() => setCopiedMsg(false), 2600);
      }).catch(() => {});
    };

    const handleDownloadPublicDossierPdf = async () => {
      if (pdfBusy) return;
      setPdfBusy('download');
      setPdfFeedback(null);
      try {
        const { exportClientDiagnosticPdf } = await importModuleWithRetry(
          () => import('../../utils/clientDiagnosticPdf'),
        );
        const filename = await exportClientDiagnosticPdf({
          empresa,
          summary: basicRaw,
          result,
          answers,
          protocolo: protocoloRef,
          simulatedDimensions: publicSimulatedDimensions,
          hideCosts,
          locale,
          aiDraft,
        });
        setPdfFeedback(rc.pdfDownloaded(filename));
      } catch (err) {
        setPdfFeedback(err instanceof Error ? err.message : rc.pdfGenError);
      } finally {
        setPdfBusy(null);
      }
    };

    const handlePreviewPublicDossierPdf = async () => {
      if (pdfBusy) return;
      setPdfBusy('preview');
      setPdfFeedback(null);
      try {
        const { buildClientDiagnosticPdfBlob } = await importModuleWithRetry(
          () => import('../../utils/clientDiagnosticPdf'),
        );
        const { blob, filename } = await buildClientDiagnosticPdfBlob({
          empresa,
          summary: basicRaw,
          result,
          answers,
          protocolo: protocoloRef,
          simulatedDimensions: publicSimulatedDimensions,
          hideCosts,
          locale,
          aiDraft,
        });
        const blobUrl = URL.createObjectURL(blob);
        setPdfPreview((prev) => {
          if (prev?.blobUrl) URL.revokeObjectURL(prev.blobUrl);
          return {
            title: rc.pdfPreviewTitle,
            filename,
            blobUrl,
          };
        });
      } catch (err) {
        setPdfFeedback(err instanceof Error ? err.message : rc.pdfPreviewError);
      } finally {
        setPdfBusy(null);
      }
    };

    const scoreToneText =
      basic.notaViabilidade >= 75
        ? 'text-emerald-300'
        : basic.notaViabilidade >= 50
          ? 'text-[#E6C55A]'
          : 'text-amber-300';

    const scoreBarColor =
      basic.notaViabilidade >= 75
        ? '#22C55E'
        : basic.notaViabilidade >= 50
          ? '#D4AF37'
          : '#F59E0B';

    const confidenceTone =
      basic.confianca === 'Alta'
        ? 'text-emerald-300'
        : basic.confianca === 'Média'
          ? 'text-[#E6C55A]'
          : 'text-amber-300';

    const protocoloDentroLabel = localizeProtocoloDentroLabel(basic.permiteDentroChile, locale);

    return (
      <div className="space-y-8">
        {/* 1. CABEÇALHO EDITORIAL DO DOSSIÊ EXECUTIVO */}
        <section className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl overflow-hidden shadow-[0_12px_32px_rgba(7,14,28,0.06)]">
          <BrandRibbon className="h-[3px] w-full" />

          {/* Faixa Executiva Superior */}
          <div className="bg-[#070E1C] text-white px-6 sm:px-9 py-7 sm:py-9">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
              <div className="space-y-3.5 max-w-2xl">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-semibold tracking-[0.12em] uppercase text-slate-300">
                  <span className="text-[#E6C55A]">{rc.dossierTitle}</span>
                  <span className="text-slate-500 dark:text-slate-400">·</span>
                  <span className="font-mono tabular-nums">{rc.protocolLabel} #{protocoloRef}</span>
                  <span className="text-slate-500 dark:text-slate-400">·</span>
                  <span className={confidenceTone}>{rc.confidenceLabel} {localizedConfidence}</span>
                  <span className="text-slate-500 dark:text-slate-400">·</span>
                  <span className="font-mono tabular-nums">{dataEmissao}</span>
                </div>

                <div className="space-y-1.5">
                  {basic.nome && (
                    <p className="text-xs text-slate-300">
                      {rc.preparedFor} <strong className="text-white font-semibold">{basic.nome}</strong>
                    </p>
                  )}
                  <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-white leading-[1.15] text-balance">
                    {localizedRouteName}
                  </h1>
                  {basic.subcategoriaEspanhol && locale !== 'es-CL' && (
                    <p className="text-xs sm:text-sm italic text-slate-300/90">
                      {rc.officialSermigName} {basic.subcategoriaEspanhol}
                    </p>
                  )}
                </div>

                <p className="text-sm text-slate-200/90 leading-relaxed pt-1">
                  {basic.resumoBasico}
                </p>
              </div>

              {/* Bloco de Índice de Viabilidade — Âncora Visual Dominante */}
              <div className="lg:w-[276px] shrink-0 rounded-xl bg-white/[0.06] border border-white/15 p-5 space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-300">
                    {rc.viabilityIndex}
                  </p>
                  <span className={`text-[11px] font-semibold ${scoreToneText}`}>
                    {basic.vereditoNivel === 'alta'
                      ? rc.fitHigh
                      : basic.vereditoNivel === 'moderada'
                        ? rc.fitModerate
                        : rc.fitLow}
                  </span>
                </div>

                <div className="flex items-baseline gap-1.5">
                  <span className="font-mono text-5xl font-bold tabular-nums leading-none text-white">
                    {basic.notaViabilidade}
                  </span>
                  <span className="font-mono text-base font-medium text-slate-400 tabular-nums">/100</span>
                </div>

                <div className="h-2 rounded-full bg-white/15 dark:bg-[#0D1422]/15 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(8, Math.min(100, basic.notaViabilidade))}%`,
                      backgroundColor: scoreBarColor,
                    }}
                  />
                </div>

                <p className="text-xs text-slate-200 leading-snug">{localizedVerdict}</p>
              </div>
            </div>

            {/* Barra de ações utilitárias + Exportação PDF Oficial (jsPDF) */}
            <div className="no-print mt-6 pt-5 border-t border-white/15 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-300">
                <span>
                  {rc.locationLabel} <strong className="text-white">{localizedLocation}</strong>
                </span>
                <span className="text-slate-500 dark:text-slate-400">·</span>
                <span>
                  {rc.compositionLabel} <strong className="text-white">{basic.familiaResumo}</strong>
                </span>
                {basic.perfilResumo?.prazo && (
                  <>
                    <span className="text-slate-500 dark:text-slate-400">·</span>
                    <span>
                      {rc.horizonLabel} <strong className="text-white">{basic.perfilResumo.prazo}</strong>
                    </span>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={pdfBusy !== null}
                  onClick={() => void handleDownloadPublicDossierPdf()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C8A236] hover:bg-[#d6b145] text-[#0B1523] font-bold whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  {pdfBusy === 'download' ? rc.generatingPdfBtn : rc.exportPdfBtn}
                </button>
                <button
                  type="button"
                  disabled={pdfBusy !== null}
                  onClick={() => void handlePreviewPublicDossierPdf()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/10 dark:bg-[#0D1422]/10 hover:bg-white/15 dark:hover:bg-[#162238] border border-white/15 text-white font-semibold whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
                >
                  <Eye className="w-3.5 h-3.5" />
                  {pdfBusy === 'preview' ? rc.openingPdfBtn : rc.previewPdfBtn}
                </button>
                <button
                  type="button"
                  onClick={handleCopyPublicSummary}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/10 dark:bg-[#0D1422]/10 hover:bg-white/15 dark:hover:bg-[#162238] border border-white/15 text-white font-semibold whitespace-nowrap shrink-0 transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {copiedMsg ? rc.copiedSummaryBtn : rc.copySummaryBtn}
                </button>
              </div>
            </div>

            {pdfFeedback && (
              <div className="no-print mt-3 px-3.5 py-2 rounded-lg bg-white/10 dark:bg-[#0D1422]/10 border border-white/15 text-xs text-[#E6C55A] flex items-center justify-between gap-2">
                <span>{pdfFeedback}</span>
                <button
                  type="button"
                  onClick={() => setPdfFeedback(null)}
                  className="text-slate-300 hover:text-white underline text-[11px]"
                >
                  {rc.closeBtn}
                </button>
              </div>
            )}
          </div>

          {/* 4 Parâmetros Estratégicos (faixa limpa com divisórias hairline) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E5E7EB] dark:divide-[#1E293B] bg-[#F7F8FA] dark:bg-[#111A2C] border-b border-[#E5E7EB] dark:border-[#1E293B]">
            <div className="p-5 space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-500 dark:text-slate-400">
                {rc.paramLocationTitle}
              </p>
              <p className="text-sm font-bold text-[#0B1628] dark:text-white leading-snug">{protocoloDentroLabel}</p>
            </div>
            <div className="p-5 space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-500 dark:text-slate-400">
                {rc.paramWorkTitle}
              </p>
              <p className="text-sm font-bold text-[#0B1628] dark:text-white leading-snug">
                {basic.permiteTrabalhar === undefined
                  ? rc.paramWorkUnknown
                  : basic.permiteTrabalhar
                    ? rc.paramWorkYes
                    : rc.paramWorkNo}
              </p>
            </div>
            <div className="p-5 space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-500 dark:text-slate-400">
                {rc.paramPermanentTitle}
              </p>
              <p className="text-sm font-bold text-[#0B1628] dark:text-white leading-snug">
                {basic.levaDefinitiva === undefined
                  ? rc.paramPermanentUnknown
                  : basic.levaDefinitiva
                    ? rc.paramPermanentYes
                    : rc.paramPermanentNo}
              </p>
            </div>
            <div className="p-5 space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-500 dark:text-slate-400">
                {rc.paramTimelineTitle}
              </p>
              <p className="text-sm font-bold text-[#0B1628] dark:text-white leading-snug tabular-nums">
                {basic.prazoEstimadoResumo || rc.paramTimelineFallback}
              </p>
            </div>
          </div>

          {/* Corpo Analítico do Dossiê */}
          <div className="p-6 sm:p-9 space-y-9">
            {/* Alerta Crítico (quando aplicável) */}
            {basic.temAlertaCritico && basic.alertaGeral && (
              <div className="p-5 rounded-xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-amber-950 dark:text-amber-100 flex items-start gap-3.5">
                <AlertTriangle className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-xs font-bold uppercase tracking-[0.1em] text-amber-900 dark:text-amber-300">
                    {rc.criticalAlertTitle}
                  </p>
                  <p className="text-sm leading-relaxed text-amber-950 dark:text-amber-100">{basic.alertaGeral}</p>
                </div>
              </div>
            )}

            {/* Síntese Estratégica Inteligente (por que a rota líder venceu + força + gargalo + 3 movimentos) */}
            <div
              data-testid="smart-diagnostic-brief"
              className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] p-5 sm:p-6 space-y-4"
            >
              <div className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0F3D91] dark:text-[#C9A86A] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#C9A86A]" />
                  {rc.smartBriefKicker}
                </p>
                <h2 className="font-display text-base sm:text-lg font-bold text-[#0B1628] dark:text-white leading-snug">
                  {localizedSmartBrief.headline}
                </h2>
                <p className="text-xs sm:text-sm text-[#475569] dark:text-slate-300 leading-relaxed">
                  {localizedSmartBrief.whyLeaderWon}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-lg border border-emerald-200/80 dark:border-emerald-800/50 bg-white dark:bg-[#0D1422] p-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-emerald-800 dark:text-emerald-300">
                      {rc.strengthLabel} · {translateAxisLabel(localizedSmartBrief.topStrength.pillar, locale)}
                    </span>
                    <span className="font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                      {localizedSmartBrief.topStrength.scoreLabel}
                    </span>
                  </div>
                  <p className="text-xs text-[#475569] dark:text-slate-300 leading-relaxed">
                    {localizedSmartBrief.topStrength.note}
                  </p>
                </div>

                {localizedSmartBrief.primaryBottleneck ? (
                  <div className="rounded-lg border border-amber-200/80 dark:border-amber-800/50 bg-white dark:bg-[#0D1422] p-3.5 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-amber-800 dark:text-amber-300">
                        {rc.bottleneckLabel} · {translateAxisLabel(localizedSmartBrief.primaryBottleneck.pillar, locale)}
                      </span>
                      <span className="font-mono font-bold tabular-nums text-amber-700 dark:text-amber-300">
                        {localizedSmartBrief.primaryBottleneck.scoreLabel}
                      </span>
                    </div>
                    <p className="text-xs text-[#475569] dark:text-slate-300 leading-relaxed">
                      {localizedSmartBrief.primaryBottleneck.note}
                    </p>
                  </div>
                ) : (
                  <div className="rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0D1422] p-3.5 space-y-1">
                    <span className="text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
                      {rc.balancedTitle}
                    </span>
                    <p className="text-xs text-[#475569] dark:text-slate-300 leading-relaxed">
                      {rc.balancedDesc}
                    </p>
                  </div>
                )}
              </div>

              {localizedSmartBrief.smartNextMoves.length > 0 && (
                <div className="pt-2 border-t border-[#E5E7EB] dark:border-[#1E293B] space-y-2">
                  <p className="text-xs font-semibold text-[#0B1628] dark:text-white">
                    {rc.nextMovesHeading}
                  </p>
                  <ul className="space-y-1.5">
                    {localizedSmartBrief.smartNextMoves.map((move, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-[#334155] dark:text-slate-300 leading-relaxed">
                        <span className="font-mono text-[11px] font-bold text-[#0F3D91] dark:text-[#60A5FA] shrink-0 mt-0.5">
                          0{i + 1}.
                        </span>
                        <span>{move}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* 2. GRÁFICO RADAR DE 7 PILARES + DECOMPOSIÇÃO POR DIMENSÃO */}
            {basic.dimensoes && basic.dimensoes.length > 0 && (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-3 border-b border-[#E5E7EB] dark:border-[#1E293B]">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0F3D91] dark:text-[#C9A86A]">
                      {rc.radarKicker}
                    </p>
                    <h2 className="font-display text-lg sm:text-xl font-bold text-[#0B1628] dark:text-white mt-0.5">
                      {rc.radarHeading}
                    </h2>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {rc.consolidatedTotal}{' '}
                    <strong className="font-mono text-[#0B1628] dark:text-white">{basic.notaViabilidade}/100 {rc.pointsSuffix}</strong>
                  </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                  {/* Esquerda: Gráfico Radar Vetorial Interativo */}
                  <div className="lg:col-span-5">
                    <DiagnosticRadarChart
                      dimensions={basic.dimensoes}
                      simulatedDimensions={publicSimulatedDimensions}
                    />
                  </div>

                  {/* Direita: Barras detalhadas por pilar */}
                  <div className="lg:col-span-7 space-y-4">
                    {basic.dimensoes.map((dim) => {
                      const simMatch = publicSimulatedDimensions?.find((s) => s.nome === dim.nome);
                      const barFill =
                        dim.percentual >= 75
                          ? '#146B43'
                          : dim.percentual >= 50
                            ? '#0B1F33'
                            : '#B7791F';
                      return (
                        <div key={dim.nome} className="space-y-1.5">
                          <div className="flex items-baseline justify-between gap-3">
                            <span className="text-sm font-semibold text-[#0B1F33] dark:text-slate-100">
                              {translateAxisLabel(dim.nome, locale)}
                            </span>
                            <span className="font-mono text-xs font-bold tabular-nums text-slate-700 dark:text-slate-200 shrink-0">
                              {dim.pontos}/{dim.maximo} pts ({dim.percentual}%)
                              {simMatch && simMatch.percentual !== dim.percentual && (
                                <span
                                  className={`ml-1.5 ${
                                    simMatch.percentual > dim.percentual ? 'text-[#146B43] dark:text-emerald-400' : 'text-[#A61C2B] dark:text-red-400'
                                  }`}
                                >
                                  → {simMatch.percentual}%
                                </span>
                              )}
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-[#EFECE4] dark:bg-[#162238] overflow-hidden relative">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{ width: `${Math.max(4, dim.percentual)}%`, backgroundColor: barFill }}
                            />
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{dim.observacao}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* 2B. SIMULADOR INTERATIVO "E SE..." NO RESULTADO */}
            {onSimulatePublicAnswers && (
              <div className="no-print pt-1">
                <PublicWhatIfSimulator
                  baseAnswers={answers}
                  baseResult={result}
                  simulatedResult={publicSimulatedResult}
                  activeLevers={publicSimLevers}
                  onToggleLever={togglePublicSimLever}
                  onReset={() => setPublicSimLevers([])}
                />
              </div>
            )}

            {/* 3. PONTOS FORTES vs. PONTOS DE ATENÇÃO */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
              <div className="rounded-xl border border-[#E5DFD2] dark:border-[#1E2E47] bg-[#FAF9F6] dark:bg-[#111C30] p-5 sm:p-6 space-y-3.5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.1em] text-[#146B43] dark:text-emerald-400">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  {rc.strengthsTitle}
                </div>
                <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-200">
                  {(basic.pontosFortes && basic.pontosFortes.length > 0
                    ? basic.pontosFortes
                    : [rc.strengthsFallback]
                  ).map((item) => (
                    <li key={item} className="flex items-start gap-2.5 leading-relaxed">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#146B43] shrink-0 mt-2" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-[#E5DFD2] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-5 sm:p-6 space-y-3.5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.1em] text-[#8C6D14] dark:text-[#E5C76B]">
                  <Compass className="w-4 h-4 shrink-0" />
                  {rc.attentionTitle}
                </div>
                {basic.pontosAtencao && basic.pontosAtencao.length > 0 ? (
                  <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-200">
                    {basic.pontosAtencao.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 leading-relaxed">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#C9A227] shrink-0 mt-2" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                    {rc.attentionFallback}
                  </p>
                )}
              </div>
            </div>

            {/* 4. ROTEIRO MACRO EM 4 FASES */}
            {basic.roteiroMacro && basic.roteiroMacro.length > 0 && (
              <div className="space-y-4 pt-2">
                <div className="pb-3 border-b border-[#E5DFD2] dark:border-[#1E2E47]">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8C6D14] dark:text-[#E5C76B]">
                    {rc.roadmapKicker}
                  </p>
                  <h2 className="font-display text-lg sm:text-xl font-bold text-[#0B1F33] dark:text-slate-100 mt-0.5">
                    {rc.roadmapHeading}
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {basic.roteiroMacro.map((stepItem) => (
                    <div
                      key={stepItem.fase}
                      className="rounded-xl border border-[#E5DFD2] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold tabular-nums text-[#8C6D14] dark:text-[#E5C76B]">
                            {rc.phasePrefix}{stepItem.fase}
                          </span>
                          <span className="text-[11px] text-[#4A5A6D] dark:text-slate-300 truncate">{stepItem.foco}</span>
                        </div>
                        <h3 className="text-sm font-bold text-[#0B1F33] dark:text-slate-100 leading-snug">{stepItem.titulo}</h3>
                        <p className="text-xs text-[#4A5A6D] dark:text-slate-300 leading-relaxed">{stepItem.resumo}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 4B. RADAR DE PRAZOS & VALIDADES CRÍTICAS SERMIG (Especialista em Imigração) */}
            <div className="rounded-xl border border-[#E5DFD2] dark:border-[#1E2E47] bg-[#FAF9F6] dark:bg-[#111C30] overflow-hidden">
              <div className="px-5 py-3.5 bg-[#0B1F33] text-white flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#E5C76B]" />
                  <p className="text-xs font-bold uppercase tracking-[0.12em]">
                    {rc.deadlinesHeading}
                  </p>
                </div>
                <span className="text-[11px] font-mono text-slate-300">{rc.deadlinesRef}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E5DFD2] dark:divide-[#1E2E47]">
                {rc.deadlineItems.map((item, idx) => (
                  <div key={idx} className="p-4 space-y-1">
                    <p
                      className={`font-mono text-base font-bold tabular-nums ${
                        idx === 0
                          ? 'text-[#A61C2B] dark:text-red-400'
                          : idx === 1
                            ? 'text-[#8C6D14] dark:text-[#E5C76B]'
                            : idx === 2
                              ? 'text-[#0B1F33] dark:text-slate-100'
                              : 'text-[#146B43] dark:text-emerald-400'
                      }`}
                    >
                      {item.badge}
                    </p>
                    <p className="text-xs font-bold text-[#0B1F33] dark:text-slate-100">{item.title}</p>
                    <p className="text-[11px] text-[#4A5A6D] dark:text-slate-300 leading-relaxed">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* 4C. MATRIZ DE APOSTILA DE HAIA, TRADUÇÃO & VALIDADE (DOCUMENTOS COMPLEMENTARES) */}
            {localizedLegalMatrix && localizedLegalMatrix.totalDocumentos > 0 && (
              <div
                data-testid="report-public-legalization-matrix"
                className="rounded-xl border border-[#E5DFD2] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] overflow-hidden"
              >
                <div className="px-5 py-4 border-b border-[#E5DFD2] dark:border-[#1E2E47] bg-[#FAF9F6] dark:bg-[#111C30] flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8C6D14] dark:text-[#E5C76B]">
                      {rc.legalMatrixKicker}
                    </p>
                    <h2 className="font-display text-base sm:text-lg font-bold text-[#0B1F33] dark:text-slate-100 mt-0.5">
                      {rc.legalMatrixHeading(localizedLegalMatrix.totalDocumentos)}
                    </h2>
                  </div>
                  <p className="text-xs font-mono tabular-nums text-[#4A5A6D] dark:text-slate-300">
                    {rc.legalMatrixSummary(
                      localizedLegalMatrix.totalApostilaObrigatoria,
                      localizedLegalMatrix.totalTraducaoObrigatoria,
                      localizedLegalMatrix.totalDispensadosTraducaoMercosul,
                    )}
                  </p>
                </div>
                <div className="p-5 space-y-3">
                  <p className="text-xs text-[#475569] dark:text-slate-300 leading-relaxed">
                    {localizedLegalMatrix.resumoLegalTraducao}
                  </p>
                  <div className="divide-y divide-[#EFECE3] dark:divide-[#1E2E47] border border-[#EFECE3] dark:border-[#1E2E47] rounded-xl overflow-hidden">
                    {localizedLegalMatrix.itens.map((docItem) => (
                      <div key={docItem.id} className="p-3.5 text-xs space-y-1 bg-white dark:bg-[#0D1422]">
                        <p className="font-bold text-[#0B1F33] dark:text-slate-100">{docItem.nome}</p>
                        <p className="text-[11px] text-[#334155] dark:text-slate-300">
                          <strong>{rc.apostilleLabel}</strong> {docItem.apostilaLabel} · <strong>{rc.translationLabel}</strong> {docItem.traducaoLabel} ·{' '}
                          <span className="tabular-nums"><strong>{rc.validityLabel}</strong> {docItem.validadeResumo}</span>
                        </p>
                        <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                          {docItem.orgaoEmissor} · {rc.legalBasisLabel} {docItem.fundamentoLegal}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 4D. CONSOLIDADO FAMILIAR & REGRAS ETÁRIAS SERMIG (QUANDO HÁ DEPENDENTES) */}
            {localizedFamily && localizedFamily.length > 0 && (
              <div
                data-testid="report-public-family-rules"
                className="rounded-xl border border-[#E5DFD2] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-5 space-y-4"
              >
                <div className="flex items-center gap-2 border-b border-[#EFECE3] dark:border-[#1E2E47] pb-3">
                  <Users className="w-4 h-4 text-[#8C6D14] dark:text-[#E5C76B]" />
                  <div>
                    <h2 className="font-display text-base sm:text-lg font-bold text-[#0B1F33] dark:text-slate-100">
                      {rc.familyRulesHeading}
                    </h2>
                    <p className="text-xs text-[#64748B] dark:text-slate-400">
                      {rc.familyRulesSub}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {localizedFamily.map((p, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-xl border border-[#E5DFD2] dark:border-[#1E2E47] bg-[#FAF9F6] dark:bg-[#111C30] space-y-1.5 text-xs"
                    >
                      <p className="font-bold text-[#0B1F33] dark:text-slate-100">
                        {p.nome}{' '}
                        <span className="font-normal text-[#64748B] dark:text-slate-400">
                          · {p.papel} ({p.parentesco})
                        </span>
                      </p>
                      <p className="font-semibold text-[#0F3D91] dark:text-sky-300">{p.subcategoriaIndicada}</p>
                      <p className="text-[11px] text-[#475569] dark:text-slate-300 leading-relaxed">{p.observacao}</p>
                      <ul className="text-[11px] text-[#334155] dark:text-slate-300 space-y-0.5 pt-1.5 border-t border-[#E5DFD2] dark:border-[#1E2E47]">
                        {p.documentosEspecificos.map((d, j) => (
                          <li key={j}>· {d}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 4C. ORDEM OPERACIONAL RECOMENDADA DE EMISSÃO DOCUMENTAL */}
            <div className="rounded-xl border border-[#E5DFD2] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-5 space-y-3.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8C6D14] dark:text-[#E5C76B]">
                    {rc.orderKicker}
                  </p>
                  <h3 className="text-sm font-bold text-[#0B1F33] dark:text-slate-100 mt-0.5">
                    {rc.orderHeading}
                  </h3>
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">{rc.orderNote}</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {rc.orderSteps.map((st, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-[#E5DFD2] dark:border-[#1E2E47] bg-[#FAF9F6] dark:bg-[#111C30] p-3.5 space-y-1"
                  >
                    <span
                      className={`font-mono text-[11px] font-bold ${
                        idx === 2 ? 'text-[#A61C2B] dark:text-red-400' : 'text-[#8C6D14] dark:text-[#E5C76B]'
                      }`}
                    >
                      {st.tag}
                    </span>
                    <p className="text-xs font-bold text-[#0B1F33] dark:text-slate-100">{st.title}</p>
                    <p className="text-[11px] text-[#4A5A6D] dark:text-slate-300 leading-relaxed">{st.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* 4D. BASE LEGAL DO SEU CASO — EXPLICADA EM PORTUGUÊS SIMPLES */}
            {(() => {
              const plainLegalRules = localizePlainLegalRules(
                buildPlainLegalRulesForProfile(answers, result),
                answers,
                locale,
              );
              return (
                <div
                  data-testid="report-plain-legal-rules"
                  className="rounded-xl border border-[#E5DFD2] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] overflow-hidden"
                >
                  <div className="px-5 py-4 border-b border-[#E5DFD2] dark:border-[#1E2E47] bg-[#FAF9F6] dark:bg-[#111C30] flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0F3D91] dark:text-[#E5C76B] flex items-center gap-1.5">
                        <Scale className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        {rc.plainLegalKicker}
                      </p>
                      <h2 className="font-display text-base sm:text-lg font-bold text-[#0B1F33] dark:text-slate-100 mt-0.5">
                        {rc.plainLegalHeading}
                      </h2>
                    </div>
                    {onOpenLaw && (
                      <button
                        type="button"
                        data-testid="report-open-legal-base-btn"
                        onClick={onOpenLaw}
                        className="no-print inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#CBD5E1] dark:border-[#24344D] bg-white dark:bg-[#0D1422] hover:border-[#0F3D91] dark:hover:border-[#E5C76B] text-xs font-semibold text-[#0B1F33] dark:text-slate-100 whitespace-nowrap transition-colors"
                      >
                        <BookOpen className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#E5C76B]" aria-hidden="true" />
                        {rc.openLegalBaseBtn(result.fontesLegais.length)}
                      </button>
                    )}
                  </div>

                  <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {plainLegalRules.map((rule) => {
                      const toneLabel =
                        rule.tone === 'beneficio'
                          ? rc.toneBenefit
                          : rule.tone === 'atencao'
                            ? rc.toneAttention
                            : rc.toneInfo;
                      const toneTextClass =
                        rule.tone === 'beneficio'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : rule.tone === 'atencao'
                            ? 'text-amber-700 dark:text-[#E5C76B]'
                            : 'text-[#0F3D91] dark:text-[#60A5FA]';
                      return (
                        <div
                          key={rule.id}
                          className="rounded-lg border border-[#E5DFD2] dark:border-[#1E2E47] bg-[#FAF9F6] dark:bg-[#111C30] p-4 space-y-2 flex flex-col justify-between"
                        >
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                              <span className={`font-semibold ${toneTextClass}`}>
                                {toneLabel} · {rule.jurisdicao}
                              </span>
                              <span className="font-mono text-[10px] text-[#64748B] dark:text-slate-400">
                                {rule.norma}
                              </span>
                            </div>
                            <h3 className="text-sm font-bold text-[#0B1F33] dark:text-white leading-snug">
                              {rule.tituloSimples}
                            </h3>
                            <p className="text-xs text-[#334155] dark:text-slate-300 leading-relaxed">
                              {rule.regraNaPratica}
                            </p>
                          </div>
                          <p className="text-[11px] text-[#0B1F33] dark:text-slate-200 pt-2 border-t border-[#E5DFD2] dark:border-[#1E2E47] leading-relaxed">
                            <strong className="font-semibold">{rc.inPracticeLabel}</strong> {rule.oQueFazer}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {/* 5. MATRIZ COMPARATIVA: ROTA PRINCIPAL VS. ALTERNATIVAS MAPEADAS */}
            {basic.alternativasMapeadas && basic.alternativasMapeadas.length > 0 && (
              <div className="space-y-3 pt-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8C6D14] dark:text-[#E5C76B]">
                      {rc.comparisonKicker}
                    </p>
                    <h3 className="text-sm font-bold text-[#0B1F33] dark:text-slate-100 mt-0.5">
                      {rc.comparisonHeading}
                    </h3>
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">{rc.comparisonNote}</span>
                </div>
                <div className="rounded-xl border border-[#E5DFD2] dark:border-[#1E2E47] overflow-x-auto">
                  <table className="w-full min-w-[540px] text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#FAF9F6] dark:bg-[#111C30] border-b border-[#E5DFD2] dark:border-[#1E2E47] text-[11px] text-slate-500 dark:text-slate-400">
                        <th className="py-2.5 px-4 font-semibold">{rc.colSubcategory}</th>
                        <th className="py-2.5 px-4 font-semibold">{rc.colInsideChile}</th>
                        <th className="py-2.5 px-4 font-semibold w-44 text-right">{rc.colFit}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5DFD2] dark:divide-[#1E2E47] bg-white dark:bg-[#0D1422]">
                      {/* Linha 1: Rota Principal Recomendada */}
                      <tr className="bg-[#0B1F33]/[0.03]">
                        <td className="py-3 px-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-[#0B1F33] dark:text-slate-100">{localizedRouteName}</span>
                            <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#146B43] dark:text-emerald-400">
                              {rc.mainRouteTag}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4 font-medium text-[#0B1F33] dark:text-slate-100">
                          {localizePermiteDentroShort(basic.permiteDentroChile, locale)}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-2.5">
                            <div className="w-20 h-1.5 rounded-full bg-[#EFECE4] dark:bg-[#162238] overflow-hidden shrink-0">
                              <div
                                className="h-full rounded-full bg-[#146B43]"
                                style={{ width: `${Math.max(8, Math.min(100, basic.notaViabilidade))}%` }}
                              />
                            </div>
                            <span className="font-mono font-bold tabular-nums text-[#0B1F33] dark:text-slate-100 w-12 text-right">
                              {basic.notaViabilidade}/100
                            </span>
                          </div>
                        </td>
                      </tr>
                      {basic.alternativasMapeadas.map((alt) => (
                        <tr key={alt.codigo}>
                          <td className="py-3 px-4 font-medium text-slate-800 dark:text-slate-100">
                            {localizeSermigRouteName(alt.codigo, alt.nome, locale)}
                          </td>
                          <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                            {localizePermiteDentroShort(alt.permiteDentroChile, locale)}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center justify-end gap-2.5">
                              <div className="w-20 h-1.5 rounded-full bg-[#EFECE4] dark:bg-[#162238] overflow-hidden shrink-0">
                                <div
                                  className="h-full rounded-full bg-[#0B1F33]/70"
                                  style={{ width: `${Math.max(8, Math.min(100, alt.aderencia))}%` }}
                                />
                              </div>
                              <span className="font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-200 w-12 text-right">
                                {alt.aderencia}/100
                              </span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 6. O QUE É LIBERADO NA CONSULTORIA */}
            <div className="rounded-xl border border-[#E5DFD2] dark:border-[#1E2E47] bg-[#FAF9F6] dark:bg-[#111C30] p-5 sm:p-6 space-y-3.5">
              <div className="flex items-center gap-2 text-sm font-bold text-[#0B1F33] dark:text-slate-100">
                <Lock className="w-4 h-4 text-[#8C6D14] dark:text-[#E5C76B] shrink-0" />
                {rc.deliverablesHeading}
              </div>
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2.5 text-xs text-slate-700 dark:text-slate-200">
                {basic.itensBloqueados.map((item) => (
                  <li key={item} className="flex items-start gap-2 leading-relaxed">
                    <FileCheck2 className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C76B] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* 7. PRÓXIMO PASSO — COMPARATIVO DAS DUAS MODALIDADES DE CONSULTORIA */}
        <section className="no-print bg-white dark:bg-[#0D1422] border border-[#E5DFD2] dark:border-[#1E2E47] rounded-2xl p-6 sm:p-9 space-y-6">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8C6D14] dark:text-[#E5C76B]">
              {rc.nextStepKicker}
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0B1F33] dark:text-slate-100">
              {rc.nextStepHeading}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {rc.nextStepIntroLead} <strong>{rc.guidedName}</strong> {rc.nextStepIntroMid} <strong>{rc.fullName}</strong> {rc.nextStepIntroEnd}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Consultoria Orientativa */}
            <div className="rounded-2xl border border-[#E5DFD2] dark:border-[#1E2E47] bg-[#FAF9F6] dark:bg-[#111C30] p-6 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
                    {locale === 'pt-BR' ? planOrientativa.badgeLabel : rc.guidedBadge}
                  </p>
                  <h3 className="font-display text-xl font-bold text-[#0B1F33] dark:text-slate-100">
                    {locale === 'pt-BR' ? planOrientativa.nome : rc.guidedName}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {locale === 'pt-BR' ? planOrientativa.subtitulo : rc.guidedSub}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-white dark:bg-[#0D1422] border border-[#E5DFD2] dark:border-[#1E2E47] text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                  <strong className="text-[#0B1F33] dark:text-slate-100">{rc.guidedSermigLead}</strong> {rc.guidedSermigDesc}
                </div>

                <ul className="space-y-2.5 text-xs text-slate-700 dark:text-slate-200">
                  {planOrientativa.inclui.map((item) => (
                    <li key={item} className="flex items-start gap-2 leading-relaxed">
                      <CheckCircle2 className="w-4 h-4 text-[#146B43] dark:text-emerald-400 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-2">
                <a
                  href={buildPlanWaUrl(locale === 'pt-BR' ? planOrientativa.nome : rc.guidedName)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    if (onLogWhatsApp) void onLogWhatsApp('Interesse Consultoria Orientativa', waMessage);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#0B1F33] text-white text-sm font-semibold hover:bg-slate-800 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  {rc.guidedCta}
                  <ArrowRight className="w-4 h-4" />
                </a>
              </div>
            </div>

            {/* Consultoria Completa */}
            <div className="rounded-2xl border-2 border-[#0B1F33] bg-[#0B1F33] text-white p-6 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#E6C55A]">
                    {planCompleta.badgeLabel} {rc.fullBadgeSuffix}
                  </p>
                  <h3 className="font-display text-xl font-bold text-white">
                    {locale === 'pt-BR' ? planCompleta.nome : rc.fullName}
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {locale === 'pt-BR' ? planCompleta.subtitulo : rc.fullSub}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-white/10 dark:bg-[#0D1422]/10 border border-white/15 text-xs text-slate-100 leading-relaxed">
                  <strong className="text-white">{rc.fullSermigLead}</strong> {rc.fullSermigDesc}
                </div>

                <ul className="space-y-2.5 text-xs text-slate-200">
                  {planCompleta.inclui.map((item) => (
                    <li key={item} className="flex items-start gap-2 leading-relaxed">
                      <CheckCircle2 className="w-4 h-4 text-[#E6C55A] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-2">
                <a
                  href={buildPlanWaUrl(locale === 'pt-BR' ? planCompleta.nome : rc.fullName)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    if (onLogWhatsApp) void onLogWhatsApp('Interesse Consultoria Completa', waMessage);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#C9A227] text-[#0B1523] dark:text-slate-100 text-sm font-bold hover:bg-[#d6b13a] transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  {rc.fullCta}
                  <ArrowRight className="w-4 h-4" />
                </a>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-5 border-t border-[#E5DFD2] dark:border-[#1E2E47] text-xs">
            <div className="flex flex-wrap items-center gap-2.5">
              {onOpenCalendly && (
                <button
                  type="button"
                  onClick={onOpenCalendly}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#DDD6C7] dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] font-semibold text-[#0B1F33] dark:text-slate-100 hover:bg-[#FAF9F6] dark:hover:bg-[#162238] hover:border-[#C8A236]/60 transition-colors"
                >
                  <Calendar className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C76B]" />
                  {rc.scheduleBtn}
                </button>
              )}
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('/acompanhar')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#DDD6C7] dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] font-semibold text-[#0B1F33] dark:text-slate-100 hover:bg-[#FAF9F6] dark:hover:bg-[#162238] hover:border-[#C8A236]/60 transition-colors"
                >
                  <UserCheck className="w-3.5 h-3.5 text-[#0B1F33] dark:text-slate-100" />
                  {rc.portalBtn}
                </button>
              )}
            </div>
            {(onEditAnswers || onRestart) && (
              <div className="flex flex-wrap items-center gap-4">
                {onEditAnswers && (
                  <button
                    type="button"
                    data-testid="diag-edit-answers-btn"
                    onClick={onEditAnswers}
                    className="inline-flex items-center gap-1.5 text-[#0F3D91] dark:text-[#60A5FA] hover:underline font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    {rc.editAnswersBtn}
                  </button>
                )}
                {onRestart && (
                  <button
                    type="button"
                    onClick={onRestart}
                    className="inline-flex items-center gap-1.5 text-[#4A5A6D] dark:text-slate-300 hover:text-[#0B1F33] dark:hover:text-white font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {rc.restartBtn}
                  </button>
                )}
              </div>
            )}
          </div>
        </section>

        <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center max-w-3xl mx-auto leading-relaxed">
          {localizedDisclaimer}
        </p>

        <PdfPreviewModal
          open={Boolean(pdfPreview)}
          title={pdfPreview?.title || rc.pdfFallbackModalTitle}
          filename={pdfPreview?.filename || 'dossie-diagnostico.pdf'}
          blobUrl={pdfPreview?.blobUrl || null}
          onClose={closePdfPreview}
          onDownload={() => {
            if (!pdfPreview) return;
            const a = document.createElement('a');
            a.href = pdfPreview.blobUrl;
            a.download = pdfPreview.filename;
            document.body.appendChild(a);
            a.click();
            a.remove();
          }}
        />
      </div>
    );
};
