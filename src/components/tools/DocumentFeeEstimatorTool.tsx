import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckSquare,
  Download,
  FileCheck2,
  MessageCircle,
  Receipt,
  Square,
} from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useLiveExchangeRate } from '../../hooks/useLiveExchangeRate';
import type { LeadMagnetDossierPayload } from '../../utils/breakthroughToolsEngine';
import { formatBrl, formatClp } from '../../utils/chileCostOfLiving';
import { buildWhatsAppUrl } from '../../utils/formatters';
import {
  estimateDocumentChecklistAndFees,
  type PlannerVisaRoute,
} from '../../utils/relocationToolsEngine';

interface DocumentFeeEstimatorToolProps {
  whatsapp: string;
  onNavigate: (path: string) => void;
  onRequestPdf?: (payload: LeadMagnetDossierPayload) => void;
}

export const DocumentFeeEstimatorTool: React.FC<DocumentFeeEstimatorToolProps> = ({
  whatsapp,
  onNavigate,
  onRequestPdf,
}) => {
  const { isEsCL } = useLanguage();
  const { rate } = useLiveExchangeRate({ autoRefreshMs: 5 * 60 * 1000 });

  const [route, setRoute] = useState<PlannerVisaRoute>('mercosul');
  const [adults, setAdults] = useState<number>(1);
  const [dependents, setDependents] = useState<number>(0);
  const [maritalStatus, setMaritalStatus] = useState<'solteiro' | 'casado'>('solteiro');
  const [hasValidPassport, setHasValidPassport] = useState<boolean>(true);
  const [checkedIds, setCheckedIds] = useState<string[]>(['passaporte']);

  const toggleDoc = (id: string) => {
    setCheckedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const result = useMemo(
    () =>
      estimateDocumentChecklistAndFees({
        route,
        adults,
        dependents,
        maritalStatus,
        hasValidPassport,
        checkedIds,
        exchangeRateBrlClp: rate.brlToClp,
      }),
    [route, adults, dependents, maritalStatus, hasValidPassport, checkedIds, rate.brlToClp],
  );

  const routeOptions: Array<{ id: PlannerVisaRoute; pt: string; es: string }> = [
    { id: 'mercosul', pt: 'Mercosul', es: 'Mercosur' },
    { id: 'trabalho', pt: 'Trabalho', es: 'Trabajo' },
    { id: 'familia', pt: 'Família', es: 'Familia' },
    { id: 'renda', pt: 'Renda / Aposentado', es: 'Rentista' },
    { id: 'estudante', pt: 'Estudante', es: 'Estudiante' },
  ];

  return (
    <div
      data-testid="tool-checklist-fees"
      className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
    >
      {/* Left 5 Columns: Profile & Fee Estimator */}
      <div className="lg:col-span-5 space-y-5">
        <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-6 sm:p-7 space-y-5">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold tracking-[0.06em] text-[#0F3D91] dark:text-[#60A5FA]">
              {isEsCL ? '04. Checklist y Tasas Oficiales' : '04. Checklist & Taxas Oficiais'}
            </p>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#0B1628] dark:text-white leading-tight">
              {isEsCL
                ? 'Documentos exigidos y tasas gubernamentales'
                : 'O que você precisa reunir e quanto custam as taxas oficiais'}
            </h2>
            <p className="text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">
              {isEsCL
                ? 'Marca los documentos que ya tienes y calcula el costo estimado en tasas SERMIG, Registro Civil y apostillas.'
                : 'Marque os documentos que você já tem e visualize a estimativa transparente das taxas de governo, cartório e apostilamento.'}
            </p>
          </div>

          {/* Visa Route */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#0B1628] dark:text-slate-200">
              {isEsCL ? 'Tipo de visa' : 'Subcategoria de visto'}
            </p>
            <div className="flex flex-wrap gap-2">
              {routeOptions.map((opt) => {
                const active = route === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setRoute(opt.id)}
                    className={`px-3 py-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'border-[#070E1C] dark:border-[#E5C77B] bg-[#070E1C] dark:bg-[#E5C77B] text-white dark:text-[#070E1C]'
                        : 'border-[#E5E7EB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#131D30] text-[#475569] dark:text-slate-300'
                    }`}
                  >
                    {isEsCL ? opt.es : opt.pt}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Adults & Dependents */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="checklist-adults"
                className="block text-xs font-semibold text-[#0B1628] dark:text-slate-200"
              >
                {isEsCL ? 'Adultos (18+)' : 'Adultos (18+)'}
              </label>
              <select
                id="checklist-adults"
                value={adults}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setAdults(val);
                  if (val === 2) setMaritalStatus('casado');
                }}
                className="w-full px-3 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#131D30] text-sm font-medium text-[#0B1628] dark:text-slate-100"
              >
                <option value={1}>1 adulto</option>
                <option value={2}>2 adultos (casal)</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="checklist-dependents"
                className="block text-xs font-semibold text-[#0B1628] dark:text-slate-200"
              >
                {isEsCL ? 'Hijos / menores' : 'Filhos / menores'}
              </label>
              <select
                id="checklist-dependents"
                value={dependents}
                onChange={(e) => setDependents(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#131D30] text-sm font-medium text-[#0B1628] dark:text-slate-100"
              >
                <option value={0}>Sem filhos</option>
                <option value={1}>1 dependente</option>
                <option value={2}>2 dependentes</option>
                <option value={3}>3 dependentes</option>
                <option value={4}>4 dependentes</option>
              </select>
            </div>
          </div>

          {/* Marital Status & Passport */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#0B1628] dark:text-slate-200">
                {isEsCL ? 'Estado civil' : 'Estado civil'}
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setMaritalStatus('solteiro')}
                  className={`py-2 px-2.5 rounded-lg border text-xs font-semibold transition-colors ${
                    maritalStatus === 'solteiro'
                      ? 'border-[#0F3D91] dark:border-[#60A5FA] bg-[#EFF6FF] dark:bg-[#13223D] text-[#0B1628] dark:text-white'
                      : 'border-[#E5E7EB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#131D30] text-[#475569] dark:text-slate-300'
                  }`}
                >
                  Solteiro(a)
                </button>
                <button
                  type="button"
                  onClick={() => setMaritalStatus('casado')}
                  className={`py-2 px-2.5 rounded-lg border text-xs font-semibold transition-colors ${
                    maritalStatus === 'casado'
                      ? 'border-[#0F3D91] dark:border-[#60A5FA] bg-[#EFF6FF] dark:bg-[#13223D] text-[#0B1628] dark:text-white'
                      : 'border-[#E5E7EB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#131D30] text-[#475569] dark:text-slate-300'
                  }`}
                >
                  Casado(a)
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#0B1628] dark:text-slate-200">
                {isEsCL ? '¿Pasaporte vigente?' : 'Passaporte válido (>1 ano)?'}
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setHasValidPassport(true)}
                  className={`py-2 px-2.5 rounded-lg border text-xs font-semibold transition-colors ${
                    hasValidPassport
                      ? 'border-[#0F3D91] dark:border-[#60A5FA] bg-[#EFF6FF] dark:bg-[#13223D] text-[#0B1628] dark:text-white'
                      : 'border-[#E5E7EB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#131D30] text-[#475569] dark:text-slate-300'
                  }`}
                >
                  Sim
                </button>
                <button
                  type="button"
                  onClick={() => setHasValidPassport(false)}
                  className={`py-2 px-2.5 rounded-lg border text-xs font-semibold transition-colors ${
                    !hasValidPassport
                      ? 'border-[#0F3D91] dark:border-[#60A5FA] bg-[#EFF6FF] dark:bg-[#13223D] text-[#0B1628] dark:text-white'
                      : 'border-[#E5E7EB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#131D30] text-[#475569] dark:text-slate-300'
                  }`}
                >
                  Preciso tirar
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Official Fee Summary Card */}
        <div className="rounded-2xl bg-[#070E1C] text-white border border-white/10 p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-mono text-[#E5C77B]">
                {isEsCL ? 'Estimación de tasas oficiales' : 'Estimativa de taxas oficiais & cartório'}
              </p>
              <p
                className="font-mono text-2xl font-bold text-white tabular-nums mt-1"
                data-testid="checklist-total-fees-brl"
              >
                {formatBrl(result.totalBrl)}
              </p>
              <p className="font-mono text-xs text-slate-400 tabular-nums">
                ≈ {formatClp(result.totalClp)} · Governo Chile ({formatBrl(result.totalChileGovBrl)}) + Brasil ({formatBrl(result.totalBrazilDocsBrl)})
              </p>
            </div>
            <Receipt className="w-5 h-5 text-[#E5C77B] shrink-0" aria-hidden="true" />
          </div>

          <div className="divide-y divide-white/10 border-t border-white/10 text-xs">
            {result.feeLines.map((line) => (
              <div key={line.id} className="py-3 flex items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="font-semibold text-white">{line.label}</p>
                  <p className="text-[11px] text-slate-400 leading-relaxed">{line.detail}</p>
                </div>
                <div className="text-right font-mono tabular-nums shrink-0">
                  <p className="font-semibold text-[#E5C77B]">{formatBrl(line.amountBrl)}</p>
                  <p className="text-[10px] text-slate-400">{formatClp(line.amountClp)}</p>
                </div>
              </div>
            ))}
          </div>

          <p className="text-[11px] text-slate-400 leading-relaxed">
            {isEsCL
              ? 'Valores de referencia para tasas gubernamentales y apostillas (no incluyen honorarios de asesoría, que se cotizan aparte según tu diagnóstico).'
              : 'Valores referenciais pagos diretamente a órgãos públicos e cartórios. Os honorários da assessoria D&M são informados com transparência após o diagnóstico.'}
          </p>
        </div>
      </div>

      {/* Right 7 Columns: Interactive Personalized Document Checklist */}
      <div className="lg:col-span-7 rounded-2xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-6 sm:p-7 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E5E7EB] dark:border-[#1E2E47]">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] inline-flex items-center gap-1.5">
              <FileCheck2 className="w-3.5 h-3.5" aria-hidden="true" />
              {result.routeLabel}
            </p>
            <h3 className="font-display text-xl font-bold text-[#0B1628] dark:text-white">
              {isEsCL ? 'Tu Checklist Interactivo de Documentos' : 'Seu Checklist Interativo de Documentos'}
            </h3>
          </div>
          <div className="sm:text-right shrink-0">
            <p className="font-mono text-lg font-bold text-[#0B1628] dark:text-white tabular-nums">
              {result.readinessPercent}%{' '}
              <span className="text-xs font-sans font-normal text-[#64748B] dark:text-slate-400">
                ({result.completedCount}/{result.totalCount})
              </span>
            </p>
            <p className="text-[11px] text-[#64748B] dark:text-slate-400">
              {isEsCL ? 'Prontitud documental' : 'Prontidão documental'}
            </p>
          </div>
        </div>

        {/* Visual Readiness Bar */}
        <div className="h-2.5 w-full rounded-full bg-[#E5E7EB] dark:bg-[#1E2E47] overflow-hidden">
          <div
            className="h-full rounded-full bg-[#0F3D91] dark:bg-[#E5C77B] transition-all duration-300"
            style={{ width: `${result.readinessPercent}%` }}
          />
        </div>

        {/* Checkable Document Items */}
        <div className="divide-y divide-[#E5E7EB] dark:divide-[#1E2E47] border-y border-[#E5E7EB] dark:border-[#1E2E47]">
          {result.documents.map((doc) => (
            <button
              key={doc.id}
              type="button"
              onClick={() => toggleDoc(doc.id)}
              aria-pressed={doc.checked}
              className="w-full py-4 text-left flex items-start gap-3.5 hover:bg-[#F8FAFC] dark:hover:bg-[#131D30]/70 px-2 -mx-2 rounded-lg transition-colors"
            >
              <span className="mt-0.5 shrink-0">
                {doc.checked ? (
                  <CheckSquare className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Square className="w-5 h-5 text-[#94A3B8] dark:text-slate-500" />
                )}
              </span>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p
                    className={`text-sm font-semibold ${
                      doc.checked
                        ? 'text-emerald-800 dark:text-emerald-300 line-through decoration-emerald-500/60'
                        : 'text-[#0B1628] dark:text-white'
                    }`}
                  >
                    {doc.title}
                  </p>
                  <span className="text-[11px] font-mono text-[#64748B] dark:text-slate-400">
                    {doc.ownerLabel}
                    {doc.requiresApostille ? ' · Exige Apostila de Haia' : ' · Sem apostila'}
                  </span>
                </div>
                <p className="text-xs font-medium text-[#0F3D91] dark:text-[#60A5FA]">
                  {doc.validityNote}
                </p>
                <p className="text-xs text-[#4B5563] dark:text-slate-300 leading-relaxed">{doc.tip}</p>
              </div>
            </button>
          ))}
        </div>

        {/* Conversion CTA Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-3">
            {onRequestPdf && (
              <button
                type="button"
                onClick={() =>
                  onRequestPdf({
                    toolId: 'checklist',
                    toolTitle: `Checklist & Taxas Oficiais — ${result.routeLabel}`,
                    headline: `Prontidão documental: ${result.readinessPercent}% (${result.completedCount}/${result.totalCount}) · Taxas estimadas: ${formatBrl(result.totalBrl)}`,
                    subtitle: `${adults} adulto(s)${dependents > 0 ? ` + ${dependents} dependente(s)` : ''} · Referência de taxas governamentais e cartório.`,
                    recommendedRoute: result.routeLabel,
                    viabilityScore: result.readinessPercent,
                    leadTemperature: result.readinessPercent >= 50 ? 'Quente' : 'Morno',
                    kpis: [
                      {
                        label: 'Prontidão',
                        value: `${result.readinessPercent}%`,
                        sublabel: `${result.completedCount} de ${result.totalCount} itens`,
                      },
                      {
                        label: 'Total Estimado',
                        value: formatBrl(result.totalBrl),
                        sublabel: `≈ ${formatClp(result.totalClp)}`,
                      },
                      {
                        label: 'Governo Chile',
                        value: formatBrl(result.totalChileGovBrl),
                        sublabel: `Brasil/Cartório: ${formatBrl(result.totalBrazilDocsBrl)}`,
                      },
                    ],
                    sections: [
                      {
                        title: 'Checklist de Documentos Exigidos',
                        bullets: result.documents.map(
                          (d) =>
                            `[${d.checked ? 'OK' : 'PENDENTE'}] ${d.title} (${d.ownerLabel}${
                              d.requiresApostille ? ' · Apostila de Haia' : ''
                            }) — ${d.validityNote}`,
                        ),
                      },
                      {
                        title: 'Detalhamento de Taxas Oficiais e Cartório',
                        bullets: result.feeLines.map(
                          (f) => `${f.label}: ${formatBrl(f.amountBrl)} (${formatClp(f.amountClp)}) — ${f.detail}`,
                        ),
                      },
                    ],
                    consultantNotesSummary: `Checklist & Taxas: rota ${result.routeLabel}, ${adults} adulto(s), ${dependents} dependente(s), prontidão ${result.readinessPercent}%, taxas ${formatBrl(result.totalBrl)}.`,
                    whatsappSummary: result.whatsappSummary,
                    exchangeRateBrlClp: rate.brlToClp,
                    ufRateClp: rate.ufClp,
                  })
                }
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-xs sm:text-sm font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] transition-colors whitespace-nowrap"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                {isEsCL ? 'Descargar Checklist PDF Gratis' : 'Baixar Checklist PDF Grátis'}
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('/diagnostico')}
              className={`inline-flex items-center gap-2 px-4 py-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                onRequestPdf
                  ? 'border border-[#D1D5DB] dark:border-[#2B3D5B] bg-[#F8FAFC] dark:bg-[#131D30] text-[#0B1628] dark:text-slate-100 hover:bg-[#F1F5F9] dark:hover:bg-[#1B2A44]'
                  : 'text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692]'
              }`}
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              {isEsCL ? 'Validar en Diagnóstico' : 'Validar no Diagnóstico'}
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <a
              href={buildWhatsAppUrl(whatsapp, result.whatsappSummary)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-3 rounded-lg text-xs sm:text-sm font-semibold border border-[#D1D5DB] dark:border-[#2B3D5B] bg-[#F8FAFC] dark:bg-[#131D30] text-[#0B1628] dark:text-slate-100 hover:bg-[#F1F5F9] dark:hover:bg-[#1B2A44] transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA]" aria-hidden="true" />
              {isEsCL ? 'Enviar checklist por WhatsApp' : 'Enviar checklist no WhatsApp'}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
