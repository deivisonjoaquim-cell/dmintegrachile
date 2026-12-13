import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Download,
  FileCheck2,
  MessageCircle,
  Receipt,
  Square,
} from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useLiveExchangeRate } from '../../hooks/useLiveExchangeRate';
import type { ExtendedToolId, LeadMagnetDossierPayload } from '../../utils/breakthroughToolsEngine';
import { formatBrl, formatClp } from '../../utils/chileCostOfLiving';
import {
  DOCUMENT_LEGALIZATION_CATALOG,
  EXTRA_DOCUMENT_CATEGORY_LABELS,
} from '../../utils/documentLegalizationCatalog';
import { buildWhatsAppUrl } from '../../utils/formatters';
import {
  estimateDocumentChecklistAndFees,
  type PlannerVisaRoute,
} from '../../utils/relocationToolsEngine';
import type { ToolsSharedProfile } from '../../utils/toolsSharedProfile';

interface DocumentFeeEstimatorToolProps {
  whatsapp: string;
  onNavigate: (path: string) => void;
  onRequestPdf?: (payload: LeadMagnetDossierPayload) => void;
  sharedProfile?: ToolsSharedProfile;
  onUpdateProfile?: (patch: Partial<ToolsSharedProfile>) => void;
  onSelectTool?: (toolId: ExtendedToolId) => void;
}

const FEATURED_EXTRA_DOC_IDS = [
  'doc_diploma_universitario',
  'doc_historico_ementa_superior',
  'doc_certificado_tecnico_curso',
  'doc_historico_escolar_basico',
  'doc_conselho_classe',
  'doc_cnh_canje',
  'doc_antecedentes_terceiro_pais',
  'doc_aposentadoria_inss',
  'doc_irpf_receita',
  'doc_autorizacao_menor_guarda',
];

export const DocumentFeeEstimatorTool: React.FC<DocumentFeeEstimatorToolProps> = ({
  whatsapp,
  onNavigate,
  onRequestPdf,
  sharedProfile,
  onUpdateProfile,
}) => {
  const { isEsCL } = useLanguage();
  const { rate } = useLiveExchangeRate({ autoRefreshMs: 5 * 60 * 1000 });

  const [route, setRoute] = useState<PlannerVisaRoute>(sharedProfile?.route ?? 'mercosul');
  const [adults, setAdults] = useState<number>(sharedProfile?.adults ?? 1);
  const [dependents, setDependents] = useState<number>(sharedProfile?.dependents ?? 0);
  const [maritalStatus, setMaritalStatus] = useState<'solteiro' | 'casado'>(
    (sharedProfile?.adults ?? 1) >= 2 ? 'casado' : 'solteiro',
  );
  const [hasValidPassport, setHasValidPassport] = useState<boolean>(true);
  const [checkedIds, setCheckedIds] = useState<string[]>(['passaporte']);
  const [extraDocIds, setExtraDocIds] = useState<string[]>([]);
  const [showExtraCatalog, setShowExtraCatalog] = useState<boolean>(false);

  useEffect(() => {
    if (!sharedProfile) return;
    setRoute(sharedProfile.route);
    setAdults(sharedProfile.adults);
    setDependents(sharedProfile.dependents);
    if (sharedProfile.adults >= 2) setMaritalStatus('casado');
  }, [sharedProfile]);

  // Keep hasValidPassport <-> 'passaporte' checkbox strictly synchronized
  const handlePassportToggle = (valid: boolean) => {
    setHasValidPassport(valid);
    setCheckedIds((prev) => {
      if (valid) return prev.includes('passaporte') ? prev : [...prev, 'passaporte'];
      return prev.filter((item) => item !== 'passaporte');
    });
  };

  const toggleDoc = (id: string) => {
    setCheckedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      if (id === 'passaporte') {
        setHasValidPassport(next.includes('passaporte'));
      }
      return next;
    });
  };

  const toggleExtraDoc = (catalogId: string) => {
    setExtraDocIds((prev) =>
      prev.includes(catalogId) ? prev.filter((item) => item !== catalogId) : [...prev, catalogId],
    );
  };

  const catalogOptions = useMemo(
    () =>
      FEATURED_EXTRA_DOC_IDS.map((id) =>
        DOCUMENT_LEGALIZATION_CATALOG.find((item) => item.id === id),
      ).filter((item): item is NonNullable<typeof item> => Boolean(item)),
    [],
  );

  const liveUsdToClp = rate.usdClp > 400 ? rate.usdClp : rate.usdBrl * rate.brlToClp;

  const result = useMemo(
    () =>
      estimateDocumentChecklistAndFees({
        route,
        adults,
        dependents,
        maritalStatus,
        hasValidPassport,
        checkedIds,
        extraDocumentIds: extraDocIds,
        exchangeRateBrlClp: rate.brlToClp,
        usdToClpRate: liveUsdToClp,
      }),
    [route, adults, dependents, maritalStatus, hasValidPassport, checkedIds, extraDocIds, rate.brlToClp, liveUsdToClp],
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
                : 'Documentos, apostilas, traduções e taxas oficiais'}
            </h2>
            <p className="text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">
              {isEsCL
                ? 'Marca lo que ya tienes, agrega diplomas o CNH y calcula el costo real de tasas SERMIG, RUT, apostillas y traducciones.'
                : 'Marque os documentos prontos, inclua diplomas/CNH se quiser e veja a estimativa transparente de taxas SERMIG, RUT, cartório e tradução.'}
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
                    onClick={() => {
                      setRoute(opt.id);
                      onUpdateProfile?.({ route: opt.id });
                    }}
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
                Adultos (18+)
              </label>
              <select
                id="checklist-adults"
                value={adults}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setAdults(val);
                  if (val === 2) setMaritalStatus('casado');
                  onUpdateProfile?.({ adults: val, dependents });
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
                Filhos / menores
              </label>
              <select
                id="checklist-dependents"
                value={dependents}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setDependents(val);
                  onUpdateProfile?.({ adults, dependents: val });
                }}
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
              <p className="text-xs font-semibold text-[#0B1628] dark:text-slate-200">Estado civil</p>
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
                Passaporte válido (&gt;1 ano)?
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  data-testid="checklist-passport-yes"
                  onClick={() => handlePassportToggle(true)}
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
                  data-testid="checklist-passport-no"
                  onClick={() => handlePassportToggle(false)}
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

          {/* Collapsible Extra Documents Legalization Selector (Diplomas, CNH, Certificados...) */}
          <div className="pt-3 border-t border-[#E5E7EB] dark:border-[#1E2E47] space-y-2.5">
            <button
              type="button"
              data-testid="checklist-toggle-extra-docs"
              onClick={() => setShowExtraCatalog((prev) => !prev)}
              className="w-full flex items-center justify-between gap-2 text-left text-xs font-semibold text-[#0F3D91] dark:text-[#E5C77B]"
            >
              <span className="inline-flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                Incluir documentos extras (Diplomas, CNH, Certificados)
                {extraDocIds.length > 0 && (
                  <span className="font-mono text-[11px]">({extraDocIds.length})</span>
                )}
              </span>
              {showExtraCatalog ? (
                <ChevronUp className="w-4 h-4 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 shrink-0" />
              )}
            </button>

            {showExtraCatalog && (
              <div className="space-y-2 pt-1">
                <p className="text-[11px] text-[#4B5563] dark:text-slate-400 leading-relaxed">
                  Selecione o que pretende levar ao Chile para calcular Apostila de Haia e Tradução Oficial conforme Decreto Nº 5.852/2006 e CPC Art. 345 bis.
                </p>
                <div className="grid grid-cols-1 gap-1.5 max-h-60 overflow-y-auto pr-1">
                  {catalogOptions.map((item) => {
                    const selected = extraDocIds.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`extra-doc-${item.id}`}
                        aria-pressed={selected}
                        onClick={() => toggleExtraDoc(item.id)}
                        className={`px-3 py-2 rounded-lg border text-left transition-colors flex items-start gap-2.5 ${
                          selected
                            ? 'border-[#0F3D91] dark:border-[#E5C77B] bg-[#EFF6FF] dark:bg-[#13223D]'
                            : 'border-[#E5E7EB] dark:border-[#24324A] bg-[#FAFBFD] dark:bg-[#0B1220] hover:border-[#94A3B8]'
                        }`}
                      >
                        <span className="mt-0.5 shrink-0">
                          {selected ? (
                            <CheckSquare className="w-4 h-4 text-[#0F3D91] dark:text-[#E5C77B]" />
                          ) : (
                            <Square className="w-4 h-4 text-[#94A3B8]" />
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-xs font-semibold text-[#0B1628] dark:text-white leading-snug">
                            {item.nomeCurto}
                          </span>
                          <span className="block text-[10px] text-[#64748B] dark:text-slate-400">
                            {EXTRA_DOCUMENT_CATEGORY_LABELS[item.categoria]} ·{' '}
                            {item.exigeApostila === 'obrigatoria' ? 'Apostila obrig.' : 'Apostila recom.'}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Official Fee Summary Card */}
        <div className="rounded-2xl bg-[#070E1C] text-white border border-white/10 p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-mono text-[#E5C77B]">
                {isEsCL ? 'Estimación de tasas oficiales' : 'Estimativa de taxas oficiais, cartório & tradução'}
              </p>
              <p
                className="font-mono text-2xl font-bold text-white tabular-nums mt-1"
                data-testid="checklist-total-fees-brl"
              >
                {formatBrl(result.totalBrl)}
              </p>
              <p className="font-mono text-xs text-slate-400 tabular-nums">
                ≈ {formatClp(result.totalClp)} · Gov. Chile ({formatBrl(result.totalChileGovBrl)}) + Brasil ({formatBrl(result.totalBrazilDocsBrl)})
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
            Valores referenciais pagos diretamente a órgãos públicos, cartórios e tradutores. Os honorários da assessoria D&amp;M são informados com transparência após o diagnóstico.
          </p>
        </div>
      </div>

      {/* Right 7 Columns: Interactive Personalized Document Checklist */}
      <div className="lg:col-span-7 rounded-2xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-6 sm:p-7 space-y-5">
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
              Prontidão documental
            </p>
          </div>
        </div>

        {/* Legal Rule Banner for Translation (Decreto 5.852/2006) */}
        <p className="text-xs text-[#4B5563] dark:text-slate-300 leading-relaxed bg-[#F8FAFC] dark:bg-[#0B1220] border border-[#E5E7EB] dark:border-[#1E2E47] rounded-xl px-4 py-3">
          {result.extraDocsPlan.resumoLegalTraducao}
        </p>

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
              data-testid={`checklist-item-${doc.id}`}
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
                    {doc.requiresApostille ? ' · Apostila de Haia' : ''}
                    {doc.requiresTranslation ? ' · Tradução oficial' : ''}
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
        <div className="flex flex-wrap items-center gap-3 pt-1">
          {onRequestPdf && (
            <button
              type="button"
              onClick={() =>
                onRequestPdf({
                  toolId: 'checklist',
                  toolTitle: `Checklist & Taxas Oficiais — ${result.routeLabel}`,
                  headline: `Prontidão documental: ${result.readinessPercent}% (${result.completedCount}/${result.totalCount}) · Taxas estimadas: ${formatBrl(result.totalBrl)}`,
                  subtitle: `${adults} adulto(s)${dependents > 0 ? ` + ${dependents} dependente(s)` : ''} · Referência de taxas governamentais, cartório e traduções.`,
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
                      title: 'Checklist de Documentos Exigidos e Extras',
                      bullets: result.documents.map(
                        (d) =>
                          `[${d.checked ? 'OK' : 'PENDENTE'}] ${d.title} (${d.ownerLabel}${
                            d.requiresApostille ? ' · Apostila de Haia' : ''
                          }${d.requiresTranslation ? ' · Tradução Oficial' : ''}) — ${d.validityNote}`,
                      ),
                    },
                    {
                      title: 'Detalhamento de Taxas Oficiais, Cartório e Traduções',
                      bullets: result.feeLines.map(
                        (f) => `${f.label}: ${formatBrl(f.amountBrl)} (${formatClp(f.amountClp)}) — ${f.detail}`,
                      ),
                    },
                  ],
                  consultantNotesSummary: `Checklist & Taxas: rota ${result.routeLabel}, ${adults} adulto(s), ${dependents} dependente(s), ${extraDocIds.length} doc(s) extras, prontidão ${result.readinessPercent}%, taxas ${formatBrl(result.totalBrl)}.`,
                  whatsappSummary: result.whatsappSummary,
                  exchangeRateBrlClp: rate.brlToClp,
                  ufRateClp: rate.ufClp,
                })
              }
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-xs sm:text-sm font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              {isEsCL ? 'Descargar Checklist PDF' : 'Baixar Checklist PDF'}
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('/diagnostico')}
            className="inline-flex items-center gap-2 px-4 py-3 rounded-lg text-xs sm:text-sm font-semibold border border-[#D1D5DB] dark:border-[#2B3D5B] bg-[#F8FAFC] dark:bg-[#131D30] text-[#0B1628] dark:text-slate-100 hover:bg-[#F1F5F9] dark:hover:bg-[#1B2A44] transition-colors whitespace-nowrap"
          >
            <Check className="w-4 h-4" aria-hidden="true" />
            Validar no Diagnóstico
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
          <a
            href={buildWhatsAppUrl(whatsapp, result.whatsappSummary)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-3 rounded-lg text-xs sm:text-sm font-semibold border border-[#D1D5DB] dark:border-[#2B3D5B] bg-[#F8FAFC] dark:bg-[#131D30] text-[#0B1628] dark:text-slate-100 hover:bg-[#F1F5F9] dark:hover:bg-[#1B2A44] transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA]" aria-hidden="true" />
            Enviar no WhatsApp
          </a>
        </div>
      </div>
    </div>
  );
};
