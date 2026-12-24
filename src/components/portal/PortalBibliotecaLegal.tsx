import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  FileText,
  Globe,
  RotateCcw,
  Scale,
  Search,
  X,
} from 'lucide-react';
import { BrandRibbon } from '../BrandLogo';
import { useLanguage } from '../../contexts/LanguageContext';
import type { Case, LegalSource, VisaCategory, VisaRequirement } from '../../types/domain';
import { formatDateBR, getSafeHref } from '../../utils/formatters';
import { getJurisdictionTextClass } from '../../utils/legalJurisdiction';
import { localizeSermigRouteName } from '../../utils/diagnosticoI18n';
import { localizeSermigDocumentName } from '../../utils/sermigDocumentI18n';
import { localizePermiteDentroShort } from '../../utils/diagnosticReportI18n';
import {
  buildLocalizedProceduralGuideSteps,
  localizeFileBadgeLabel,
  localizeLegalSource,
  localizeLegalSourceStatus,
  localizeLegalSourceType,
  localizeVisaCategoryDescription,
  localizeVisaRequirementMeta,
} from '../../utils/legalSourcesI18n';
import {
  getPortalLegalLibraryCopy,
  localizeJurisdictionLabel,
  localizeLegalExpirationLabel,
} from '../../utils/portalLegalLibraryI18n';
import {
  buildProceduralGuideSteps,
  filterLegalLibrarySources,
  getApplicableVisaCategories,
  LEGAL_DOC_KIND_FILTERS,
  LEGAL_EXPIRATION_FILTERS,
  LEGAL_FILE_FORMAT_FILTERS,
  resolveActiveCaseVisaCategory,
  resolveLegalSourceExpirationMeta,
  resolveLegalSourceFileFormat,
  VISA_LIBRARY_GROUPS,
  type LegalDocKindFilter,
  type LegalExpirationFilter,
  type LegalFileFormatFilter,
  type VisaLibraryGroupId,
} from '../../utils/legalLibrary';

interface PortalBibliotecaLegalProps {
  legalSources: LegalSource[];
  visaCategories: VisaCategory[];
  visaRequirements: VisaRequirement[];
  activeCase: Case | null;
}

type LibraryViewMode = 'acervo' | 'guia_sermig';

export const PortalBibliotecaLegal: React.FC<PortalBibliotecaLegalProps> = ({
  legalSources,
  visaCategories,
  visaRequirements,
  activeCase,
}) => {
  const { locale } = useLanguage();
  const lib = getPortalLegalLibraryCopy(locale);

  const activeCaseVisa = useMemo(
    () => resolveActiveCaseVisaCategory(visaCategories, activeCase?.visaCategoryId, activeCase?.tipoServico),
    [visaCategories, activeCase?.visaCategoryId, activeCase?.tipoServico],
  );

  const [libraryView, setLibraryView] = useState<LibraryViewMode>('acervo');
  const [query, setQuery] = useState('');
  const [visaGroup, setVisaGroup] = useState<VisaLibraryGroupId>(activeCaseVisa ? 'meu_visto' : 'all');
  const [selectedVisaId, setSelectedVisaId] = useState<string>(activeCaseVisa?.id || 'all');
  const [docKind, setDocKind] = useState<LegalDocKindFilter>('all');
  const [fileFormat, setFileFormat] = useState<LegalFileFormatFilter>('all');
  const [expirationFilter, setExpirationFilter] = useState<LegalExpirationFilter>('all');
  const [expirationBeforeDate, setExpirationBeforeDate] = useState<string>('');
  const [jurisdictionFilter, setJurisdictionFilter] = useState<'all' | LegalSource['pais']>('all');
  const [readingSource, setReadingSource] = useState<LegalSource | null>(null);

  useEffect(() => {
    if (!readingSource) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setReadingSource(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [readingSource]);

  const activeVisas = useMemo(
    () => [...visaCategories].filter((v) => v.ativo).sort((a, b) => a.codigo.localeCompare(b.codigo)),
    [visaCategories],
  );

  const selectedVisaObject = useMemo(() => {
    if (selectedVisaId && selectedVisaId !== 'all') {
      return activeVisas.find((v) => v.id === selectedVisaId) || null;
    }
    if (visaGroup === 'meu_visto' && activeCaseVisa) return activeCaseVisa;
    if (visaGroup === 'mercosul') return activeVisas.find((v) => v.codigo === '15') || null;
    if (visaGroup === 'familiar') return activeVisas.find((v) => v.codigo === '01') || null;
    if (visaGroup === 'prorrogacao_definitiva') return activeVisas.find((v) => v.codigo === 'DEF') || null;
    if (visaGroup === 'turismo') return activeVisas.find((v) => v.codigo === 'TUR') || null;
    return activeCaseVisa;
  }, [selectedVisaId, visaGroup, activeVisas, activeCaseVisa]);

  const filteredSources = useMemo(() => {
    const base = filterLegalLibrarySources({
      sources: legalSources,
      visaCategories: activeVisas,
      query,
      visaGroup,
      selectedVisaId,
      docKind,
      fileFormat,
      expirationFilter,
      expirationBeforeDate,
      activeCaseVisaId: activeCaseVisa?.id,
    });
    if (jurisdictionFilter === 'all') return base;
    return base.filter((s) => s.pais === jurisdictionFilter);
  }, [
    legalSources,
    activeVisas,
    query,
    visaGroup,
    selectedVisaId,
    docKind,
    fileFormat,
    expirationFilter,
    expirationBeforeDate,
    jurisdictionFilter,
    activeCaseVisa?.id,
  ]);

  const proceduralSteps = useMemo(() => {
    const rawSteps = buildProceduralGuideSteps(selectedVisaObject);
    return buildLocalizedProceduralGuideSteps(selectedVisaObject, locale, rawSteps);
  }, [selectedVisaObject, locale]);

  const localizedReadingSource = useMemo(
    () => (readingSource ? localizeLegalSource(readingSource, locale) : null),
    [readingSource, locale],
  );

  const visaChecklistReference = useMemo(() => {
    if (!selectedVisaObject) return [];
    return [...visaRequirements]
      .filter((r) => r.visaCategoryId === selectedVisaObject.id)
      .sort((a, b) => a.ordemPrioridadeEmissao - b.ordemPrioridadeEmissao);
  }, [visaRequirements, selectedVisaObject]);

  const sermigCircularCount = useMemo(
    () => legalSources.filter((s) => s.tipo === 'Circular' || s.tipo === 'Resolução').length,
    [legalSources],
  );

  const handleSelectVisaGroup = (groupId: VisaLibraryGroupId) => {
    setVisaGroup(groupId);
    if (groupId === 'meu_visto' && activeCaseVisa) {
      setSelectedVisaId(activeCaseVisa.id);
    } else {
      setSelectedVisaId('all');
    }
  };

  const handleSelectSpecificVisa = (visaId: string) => {
    setSelectedVisaId(visaId);
    if (visaId === 'all') {
      setVisaGroup('all');
    } else if (activeCaseVisa && visaId === activeCaseVisa.id) {
      setVisaGroup('meu_visto');
    } else {
      setVisaGroup('all');
    }
  };

  const handleResetFilters = () => {
    setQuery('');
    setVisaGroup('all');
    setSelectedVisaId('all');
    setDocKind('all');
    setFileFormat('all');
    setExpirationFilter('all');
    setExpirationBeforeDate('');
    setJurisdictionFilter('all');
  };

  const hasActiveFilters = Boolean(
    query.trim() ||
      visaGroup !== 'all' ||
      selectedVisaId !== 'all' ||
      docKind !== 'all' ||
      fileFormat !== 'all' ||
      expirationFilter !== 'all' ||
      expirationBeforeDate.trim() ||
      jurisdictionFilter !== 'all',
  );

  return (
    <div className="space-y-6" data-testid="portal-biblioteca-legal">
      {/* Cabeçalho e Alternador de Modo */}
      <section className="bg-white dark:bg-[#0D1524] border border-[#E2E8F0] dark:border-[#1E293B] rounded-2xl overflow-hidden shadow-[0_2px_10px_rgba(9,15,26,0.04)]">
        <BrandRibbon className="h-[3px] w-full" />
        <div className="p-6 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="brand-kicker">
                {lib.kicker}
              </p>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[#090F1A] dark:text-white">
                {lib.heading}
              </h1>
              <p className="text-sm text-[#475569] dark:text-slate-300 max-w-2xl leading-relaxed">
                {lib.subtitle}
              </p>
            </div>

            <div className="flex items-center p-1 bg-[#F8FAFC] dark:bg-[#090F1A] border border-[#E2E8F0] dark:border-[#1E293B] rounded-xl self-start lg:self-auto shrink-0">
              <button
                type="button"
                onClick={() => setLibraryView('acervo')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  libraryView === 'acervo'
                    ? 'bg-[#090F1A] dark:bg-[#10B981] text-white dark:text-[#041C16] shadow-xs'
                    : 'text-[#475569] dark:text-slate-300 hover:text-[#090F1A] dark:hover:text-white'
                }`}
              >
                <Scale className="w-3.5 h-3.5" />
                {lib.tabNorms(filteredSources.length)}
              </button>
              <button
                type="button"
                onClick={() => setLibraryView('guia_sermig')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  libraryView === 'guia_sermig'
                    ? 'bg-[#090F1A] dark:bg-[#10B981] text-white dark:text-[#041C16] shadow-xs'
                    : 'text-[#475569] dark:text-slate-300 hover:text-[#090F1A] dark:hover:text-white'
                }`}
              >
                <ClipboardList className="w-3.5 h-3.5" />
                {lib.tabGuide}
              </button>
            </div>
          </div>

          {/* Resumo quantitativo limpo */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-[#E2E8F0] dark:border-[#1E293B] text-xs">
            <div>
              <p className="text-[#64748B] dark:text-slate-400">{lib.kpiNorms}</p>
              <p className="font-mono text-lg font-bold text-[#090F1A] dark:text-white tabular-nums mt-0.5">
                {legalSources.length}
              </p>
            </div>
            <div>
              <p className="text-[#64748B] dark:text-slate-400">{lib.kpiCirculars}</p>
              <p className="font-mono text-lg font-bold text-[#090F1A] dark:text-white tabular-nums mt-0.5">
                {sermigCircularCount}
              </p>
            </div>
            <div>
              <p className="text-[#64748B] dark:text-slate-400">{lib.kpiFiltered}</p>
              <p className="font-mono text-lg font-bold text-[#047857] dark:text-[#34D399] tabular-nums mt-0.5">
                {filteredSources.length}
              </p>
            </div>
            <div>
              <p className="text-[#64748B] dark:text-slate-400">{lib.kpiVisaFocus}</p>
              <p className="text-sm font-bold text-[#090F1A] dark:text-white truncate mt-1">
                {selectedVisaObject
                  ? `${selectedVisaObject.codigo} · ${localizeSermigRouteName(selectedVisaObject.codigo, selectedVisaObject.nomePortugues, locale)}`
                  : lib.visaFocusGeneral}
              </p>
            </div>
          </div>

          {/* Barra de Busca em Tempo Real: Palavras-chave, Tipo de Arquivo e Data de Expiração */}
          <div className="pt-4 border-t border-[#E2E8F0] dark:border-[#1E293B] space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              {/* Busca por palavras-chave */}
              <div className="relative md:col-span-5">
                <Search className="w-4 h-4 text-[#047857] dark:text-[#34D399] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  data-testid="legal-library-search-input"
                  aria-label={lib.searchAria}
                  placeholder={lib.searchPlaceholder}
                  className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-[#CBD5E1] dark:border-[#1E293B] text-sm text-[#090F1A] dark:text-slate-100 bg-[#F8FAFC] dark:bg-[#090F1A] focus:bg-white dark:focus:bg-[#131F33] focus:border-[#10B981] focus:outline-none transition-colors"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label={lib.clearSearchAria}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] dark:text-slate-400 hover:text-[#090F1A] dark:hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Filtro por Tipo de Arquivo / Formato */}
              <div className="md:col-span-3">
                <select
                  value={fileFormat}
                  onChange={(e) => setFileFormat(e.target.value as LegalFileFormatFilter)}
                  data-testid="legal-library-file-type-select"
                  aria-label={lib.fileTypeAria}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#CBD5E1] dark:border-[#1E293B] text-xs sm:text-sm text-[#090F1A] dark:text-slate-100 bg-[#F8FAFC] dark:bg-[#090F1A] focus:border-[#10B981] focus:outline-none"
                >
                  {LEGAL_FILE_FORMAT_FILTERS.map((fmt) => (
                    <option key={fmt.id} value={fmt.id}>
                      {lib.fileTypePrefix} {lib.fileFormats[fmt.id] || fmt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Filtro por Status de Vigência / Expiração */}
              <div className="md:col-span-2">
                <select
                  value={expirationFilter}
                  onChange={(e) => setExpirationFilter(e.target.value as LegalExpirationFilter)}
                  data-testid="legal-library-expiration-select"
                  aria-label={lib.expirationAria}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#CBD5E1] dark:border-[#1E293B] text-xs sm:text-sm text-[#090F1A] dark:text-slate-100 bg-[#F8FAFC] dark:bg-[#090F1A] focus:border-[#10B981] focus:outline-none"
                >
                  {LEGAL_EXPIRATION_FILTERS.map((exp) => (
                    <option key={exp.id} value={exp.id}>
                      {lib.expirationFilters[exp.id] || exp.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Filtro por Data Limite de Expiração / Revisão */}
              <div className="md:col-span-2">
                <input
                  type="date"
                  value={expirationBeforeDate}
                  onChange={(e) => setExpirationBeforeDate(e.target.value)}
                  data-testid="legal-library-expiration-date"
                  aria-label={lib.expirationDateAria}
                  title={lib.expirationDateTitle}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#CBD5E1] dark:border-[#1E293B] text-xs font-mono text-[#090F1A] dark:text-slate-100 bg-[#F8FAFC] dark:bg-[#090F1A] focus:border-[#10B981] focus:outline-none"
                />
              </div>
            </div>

            {/* Subcategoria de visto + Botões interativos de filtro por grupo */}
            <div className="flex flex-col md:flex-row md:items-center gap-3">
              <select
                value={selectedVisaId}
                onChange={(e) => handleSelectSpecificVisa(e.target.value)}
                aria-label={lib.visaSelectAria}
                className="px-3.5 py-2 rounded-xl border border-[#CBD5E1] dark:border-[#1E293B] text-xs sm:text-sm text-[#090F1A] dark:text-slate-100 bg-[#F8FAFC] dark:bg-[#090F1A] focus:border-[#10B981] focus:outline-none md:w-72 shrink-0"
              >
                <option value="all">{lib.allSubcategories(activeVisas.length)}</option>
                {activeVisas.map((v) => (
                  <option key={v.id} value={v.id}>
                    [{v.codigo}] {localizeSermigRouteName(v.codigo, v.nomePortugues, locale)}
                  </option>
                ))}
              </select>

              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={lib.visaGroupAria}>
                {activeCaseVisa && (
                  <button
                    type="button"
                    onClick={() => handleSelectVisaGroup('meu_visto')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors border ${
                      visaGroup === 'meu_visto'
                        ? 'bg-[#090F1A] dark:bg-[#10B981] text-white dark:text-[#041C16] border-transparent'
                        : 'bg-[#F8FAFC] dark:bg-[#131F33] text-[#090F1A] dark:text-slate-200 border-[#E2E8F0] dark:border-[#1E293B] hover:border-[#10B981]/60'
                    }`}
                  >
                    {lib.myVisaBtn(activeCaseVisa.codigo)}
                  </button>
                )}
                {VISA_LIBRARY_GROUPS.map((grp) => {
                  const active = visaGroup === grp.id && (selectedVisaId === 'all' || grp.id === 'all');
                  return (
                    <button
                      key={grp.id}
                      type="button"
                      onClick={() => handleSelectVisaGroup(grp.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors border ${
                        active
                          ? 'bg-[#090F1A] dark:bg-[#10B981] text-white dark:text-[#041C16] border-transparent'
                          : 'bg-white dark:bg-[#131F33] text-[#475569] dark:text-slate-300 border-[#E2E8F0] dark:border-[#1E293B] hover:border-[#10B981]/60'
                      }`}
                    >
                      {lib.visaGroups[grp.id] || grp.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {libraryView === 'acervo' && (
              <div className="space-y-2.5 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={lib.jurisdictionGroupAria}>
                    {(
                      [
                        { id: 'all', label: lib.jurisdictionAll },
                        { id: 'Chile', label: lib.jurisdictionChile },
                        { id: 'Brasil', label: lib.jurisdictionBrazil },
                        { id: 'Mercosul', label: lib.jurisdictionMercosur },
                      ] as const
                    ).map((jur) => (
                      <button
                        key={jur.id}
                        type="button"
                        onClick={() => setJurisdictionFilter(jur.id)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors border ${
                          jurisdictionFilter === jur.id
                            ? 'bg-[#090F1A] dark:bg-[#10B981] text-white dark:text-[#041C16] border-transparent'
                            : 'bg-white dark:bg-[#131F33] text-[#475569] dark:text-slate-300 border-[#E2E8F0] dark:border-[#1E293B]'
                        }`}
                      >
                        {jur.label}
                      </button>
                    ))}
                  </div>

                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#CBD5E1] dark:border-[#1E293B] text-xs font-semibold text-[#090F1A] dark:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-[#131F33] whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      {lib.clearFiltersBtn}
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={lib.docKindGroupAria}>
                  {LEGAL_DOC_KIND_FILTERS.map((kind) => (
                    <button
                      key={kind.id}
                      type="button"
                      onClick={() => setDocKind(kind.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                        docKind === kind.id
                          ? 'bg-[#090F1A] dark:bg-[#10B981] text-[#34D399] dark:text-[#041C16] font-semibold'
                          : 'bg-[#F8FAFC] dark:bg-[#131F33] text-[#475569] dark:text-slate-300 hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B]'
                      }`}
                    >
                      {lib.docKinds[kind.id] || kind.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Ficha resumida do visto selecionado (quando houver filtro específico) */}
      {selectedVisaObject && (
        <section className="bg-white dark:bg-[#0D1524] border border-[#E2E8F0] dark:border-[#1E293B] rounded-2xl overflow-hidden shadow-xs">
          <div className="bg-[#090F1A] text-white px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#34D399] font-mono">
                {lib.subcategoryPrefix} {selectedVisaObject.codigo}{locale !== 'es-CL' && selectedVisaObject.nomeEspanhol ? ` · ${selectedVisaObject.nomeEspanhol}` : ''}
              </p>
              <h2 className="font-display text-lg font-bold text-white mt-0.5">
                {localizeSermigRouteName(selectedVisaObject.codigo, selectedVisaObject.nomePortugues, locale)}
              </h2>
            </div>
            {(() => {
              const safeFonte = getSafeHref(selectedVisaObject.fonteUrl);
              if (!safeFonte) return null;
              return (
                <a
                  href={safeFonte}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/20 bg-white/10 dark:bg-[#0D1422]/10 text-xs font-semibold text-white hover:bg-white/20 dark:hover:bg-[#162238] whitespace-nowrap shrink-0"
                >
                  {lib.officialSermigPageBtn}
                  <ExternalLink className="w-3.5 h-3.5 text-[#34D399]" />
                </a>
              );
            })()}
          </div>
          <div className="p-5 space-y-3">
            <p className="text-sm text-[#475569] dark:text-slate-300 leading-relaxed">
              {localizeVisaCategoryDescription(selectedVisaObject, locale)}
            </p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#64748B] dark:text-slate-400 pt-3 border-t border-[#E2E8F0] dark:border-[#1E293B] font-mono tabular-nums">
              <span>
                <span className="font-sans">{lib.applyInsideLabel}</span>{' '}
                <strong className="font-sans text-[#090F1A] dark:text-white">
                  {localizePermiteDentroShort(selectedVisaObject.permiteDentroChile, locale)}
                </strong>
              </span>
              <span>
                <span className="font-sans">{lib.standardTermLabel}</span>{' '}
                <strong className="text-[#090F1A] dark:text-white">{selectedVisaObject.vigenciaMeses} {lib.monthsSuffix}</strong>
              </span>
              <span>
                <span className="font-sans">{lib.workAllowedLabel}</span>{' '}
                <strong className="font-sans text-[#090F1A] dark:text-white">
                  {selectedVisaObject.permiteTrabalhar ? lib.yesLabel : lib.noLabel}
                </strong>
              </span>
              <span>
                <span className="font-sans">{lib.leadsToPermanentLabel}</span>{' '}
                <strong className="font-sans text-[#090F1A] dark:text-white">
                  {selectedVisaObject.levaDefinitiva ? lib.yesWithMonths(selectedVisaObject.mesesDefinitiva) : lib.notDirectLabel}
                </strong>
              </span>
            </div>
          </div>
        </section>
      )}

      {/* VISÃO 1: ACERVO DE NORMAS, CIRCULARES E PORTAIS */}
      {libraryView === 'acervo' && (
        <section className="space-y-4">
          {filteredSources.length === 0 ? (
            <div className="bg-white dark:bg-[#0D1524] border border-[#E2E8F0] dark:border-[#1E293B] rounded-2xl p-10 text-center space-y-3">
              <BookOpen className="w-8 h-8 text-[#10B981] mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-[#090F1A] dark:text-white">
                  {lib.emptyTitle}
                </p>
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  {lib.emptySubtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#090F1A] dark:bg-[#10B981] text-white dark:text-[#041C16] whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {lib.showAllBtn}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredSources.map((rawSrc) => {
                const src = localizeLegalSource(rawSrc, locale);
                const linkedVisas = getApplicableVisaCategories(rawSrc, activeVisas);
                const fileMeta = resolveLegalSourceFileFormat(rawSrc);
                const expMeta = resolveLegalSourceExpirationMeta(rawSrc);
                return (
                  <article
                    key={src.id}
                    className="bg-white dark:bg-[#0D1524] border border-[#E2E8F0] dark:border-[#1E293B] rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-[#10B981]/60 hover:shadow-md transition-all"
                  >
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <p className="text-[#64748B] dark:text-slate-400 font-mono tabular-nums">
                          <span className={`font-sans ${getJurisdictionTextClass(src.pais)}`}>
                            {localizeJurisdictionLabel(src.pais, locale)}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-sans">{localizeLegalSourceType(src.tipo, locale)}</span>
                          {src.numeroAno ? (
                            <>
                              <span aria-hidden="true"> · </span>
                              {src.numeroAno}
                            </>
                          ) : null}
                        </p>

                        <p className="flex items-center gap-2 shrink-0 text-[11px] font-medium">
                          <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#334155] dark:text-slate-300">
                            <FileText className="w-3 h-3 text-[#10B981]" aria-hidden="true" />
                            {localizeFileBadgeLabel(fileMeta.badgeLabel, locale)}
                          </span>
                          <span aria-hidden="true" className="text-[#CBD5E1] dark:text-slate-600">·</span>
                          <span
                            className={`inline-flex items-center gap-1 font-semibold ${
                              expMeta.statusBucket === 'expirada_revogada'
                                ? 'text-rose-700 dark:text-rose-300'
                                : expMeta.statusBucket === 'expirando_90d' || expMeta.statusBucket === 'revisao_pendente'
                                  ? 'text-amber-700 dark:text-amber-300'
                                  : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            <CalendarClock className="w-3 h-3" aria-hidden="true" />
                            {localizeLegalExpirationLabel(expMeta.label, locale)}
                          </span>
                        </p>
                      </div>

                      <h3 className="text-base font-bold text-[#090F1A] dark:text-white leading-snug">{src.titulo}</h3>

                      <p className="text-sm text-[#475569] dark:text-slate-300 leading-relaxed">
                        {src.explicacaoCliente || src.resumoPortugues}
                      </p>

                      {src.artigos && (
                        <p className="text-xs text-[#64748B] dark:text-slate-400">
                          <strong className="font-semibold text-[#090F1A] dark:text-slate-200">{lib.scopeLabel}</strong>{' '}
                          {src.artigos}
                        </p>
                      )}

                      {linkedVisas.length > 0 && (
                        <p className="text-xs text-[#64748B] dark:text-slate-400">
                          <strong className="font-semibold text-[#090F1A] dark:text-slate-200">{lib.applicableToLabel}</strong>{' '}
                          {linkedVisas
                            .slice(0, 4)
                            .map((v) => localizeSermigRouteName(v.codigo, v.nomePortugues, locale))
                            .join(' · ')}
                          {linkedVisas.length > 4 ? ` · +${linkedVisas.length - 4}` : ''}
                        </p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-[#64748B] dark:text-slate-400 font-mono tabular-nums text-[11px]">
                        {expMeta.effectiveExpirationIso
                          ? `${lib.validityRevisionPrefix} ${formatDateBR(expMeta.effectiveExpirationIso)}`
                          : src.ultimaVerificacao
                            ? `${lib.revisionPrefix} ${formatDateBR(src.ultimaVerificacao)}`
                            : src.orgaoEmissor}
                      </span>
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setReadingSource(rawSrc)}
                          className="inline-flex items-center gap-1 font-semibold text-[#090F1A] dark:text-[#34D399] hover:underline whitespace-nowrap shrink-0"
                        >
                          <BookOpen className="w-3.5 h-3.5 text-[#10B981]" />
                          {lib.readGuideBtn}
                        </button>
                        {(() => {
                          const safeLink = getSafeHref(src.linkOficial);
                          if (!safeLink) return null;
                          return (
                            <a
                              href={safeLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-medium text-[#64748B] dark:text-slate-300 hover:text-[#090F1A] dark:hover:text-white hover:underline whitespace-nowrap shrink-0"
                            >
                              {lib.officialSourceBtn}
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          );
                        })()}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Acesso direto aos portais governamentais */}
          <div className="bg-white dark:bg-[#0D1422] border border-[#E5DFD2] dark:border-[#1E2E47] rounded-2xl p-5 space-y-3.5 shadow-[0_2px_10px_rgba(11,31,51,0.03)]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-[#0B1F33] dark:text-slate-100 flex items-center gap-2">
                  <Globe className="w-4 h-4 text-[#8C6D14] dark:text-[#E5C76B]" />
                  {lib.portalsTitle}
                </h2>
                <p className="text-xs text-[#4A5A6D] dark:text-slate-300 mt-0.5">
                  {lib.portalsSubtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLibraryView('guia_sermig')}
                className="px-3.5 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#2C3F5E] bg-[#FAF9F6] dark:bg-[#111C30] text-xs font-semibold text-[#0B1F33] dark:text-slate-100 hover:bg-white dark:hover:bg-[#162238] whitespace-nowrap shrink-0"
              >
                {lib.openGuideBtn}
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs pt-3 border-t border-[#E5DFD2] dark:border-[#1E2E47]">
              {lib.portals.map((portal) => (
                <a
                  key={portal.url}
                  href={portal.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-3.5 rounded-xl border border-[#E5DFD2] dark:border-[#1E2E47] bg-[#FAF9F6]/60 dark:bg-[#111C30]/60 hover:border-[#C8A236]/60 hover:bg-white dark:hover:bg-[#162238] transition-all flex flex-col justify-between gap-2"
                >
                  <div>
                    <p className="font-bold text-[#0B1F33] dark:text-slate-100">{portal.nome}</p>
                    <p className="text-[#4A5A6D] dark:text-slate-300 mt-0.5 leading-relaxed">{portal.desc}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#0B1F33] dark:text-slate-100">
                    {lib.accessPortalBtn}
                    <ExternalLink className="w-3 h-3 text-[#8C6D14] dark:text-[#E5C76B]" />
                  </span>
                </a>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* VISÃO 2: GUIA PROCEDIMENTAL SERMIG PASSO A PASSO + REQUISITOS DO VISTO */}
      {libraryView === 'guia_sermig' && (
        <section className="space-y-6">
          <div className="bg-white dark:bg-[#0D1422] border border-[#E5DFD2] dark:border-[#1E2E47] rounded-2xl p-6 space-y-5 shadow-[0_2px_10px_rgba(11,31,51,0.03)]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="brand-kicker">{lib.guideKicker}</p>
                <h2 className="font-display text-lg font-bold text-[#0B1F33] dark:text-slate-100 mt-0.5">
                  {lib.guideHeading(
                    selectedVisaObject
                      ? localizeSermigRouteName(selectedVisaObject.codigo, selectedVisaObject.nomePortugues, locale)
                      : null,
                  )}
                </h2>
                <p className="text-xs text-[#4A5A6D] dark:text-slate-300 mt-0.5">
                  {lib.guideSubtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLibraryView('acervo')}
                className="px-3.5 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#2C3F5E] bg-[#FAF9F6] dark:bg-[#111C30] text-xs font-semibold text-[#0B1F33] dark:text-slate-100 hover:bg-white dark:hover:bg-[#162238] whitespace-nowrap shrink-0"
              >
                {lib.backToNormsBtn}
              </button>
            </div>

            <div className="divide-y divide-[#E5DFD2] dark:divide-[#1E2E47]">
              {proceduralSteps.map((step) => (
                <div key={step.numero} className="py-5 first:pt-1 last:pb-1 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                  <div className="lg:col-span-4 space-y-1">
                    <p className="text-xs font-mono font-bold text-[#8C6D14] dark:text-[#E5C76B] tabular-nums">
                      {lib.phasePrefix} {step.numero} · {step.prazoReferencia}
                    </p>
                    <h3 className="text-base font-bold text-[#0B1F33] dark:text-slate-100">{step.titulo}</h3>
                  </div>
                  <div className="lg:col-span-6 space-y-1.5">
                    <p className="text-sm text-[#4A5A6D] dark:text-slate-300 leading-relaxed">{step.resumo}</p>
                    <p className="text-xs text-[#4A5A6D] dark:text-slate-300">
                      <strong className="text-[#0B1F33] dark:text-slate-100">{lib.practicalTipLabel}</strong> {step.checklistDica}
                    </p>
                  </div>
                  <div className="lg:col-span-2 lg:text-right">
                    <a
                      href={step.linkOficial}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#2C3F5E] bg-[#FAF9F6] dark:bg-[#111C30] text-xs font-semibold text-[#0B1F33] dark:text-slate-100 hover:bg-white dark:hover:bg-[#162238] whitespace-nowrap shrink-0"
                    >
                      {step.linkLabel}
                      <ExternalLink className="w-3 h-3 text-[#8C6D14] dark:text-[#E5C76B]" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {selectedVisaObject && visaChecklistReference.length > 0 && (
            <div className="bg-white dark:bg-[#0D1422] border border-[#E5DFD2] dark:border-[#1E2E47] rounded-2xl p-6 space-y-4 shadow-[0_2px_10px_rgba(11,31,51,0.03)]">
              <div>
                <p className="brand-kicker">{lib.checklistKicker}</p>
                <h3 className="text-base font-bold text-[#0B1F33] dark:text-slate-100 mt-0.5">
                  {lib.checklistHeading(
                    localizeSermigRouteName(selectedVisaObject.codigo, selectedVisaObject.nomePortugues, locale),
                  )}
                </h3>
                <p className="text-xs text-[#4A5A6D] dark:text-slate-300 mt-0.5">
                  {lib.checklistSubtitle}
                </p>
              </div>
              <div className="divide-y divide-[#E5DFD2] dark:divide-[#1E2E47]">
                {visaChecklistReference.map((req) => {
                  const localizedMeta = localizeVisaRequirementMeta(req, locale);
                  return (
                  <div key={req.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-xs font-mono text-[#8C6D14] dark:text-[#E5C76B] tabular-nums">
                        {lib.priorityPrefix} #{req.ordemPrioridadeEmissao} · <span className="font-sans text-[#4A5A6D] dark:text-slate-300">{localizedMeta.categoriaDoc} · {localizedMeta.orgaoEmissor}</span>
                        {req.validadeDias > 0 ? ` · ${lib.validityShort(req.validadeDias)}` : ` · ${lib.noShortExpiry}`}
                      </p>
                      <p className="text-sm font-bold text-[#0B1F33] dark:text-slate-100">
                        {localizeSermigDocumentName(req.nomeDocumento, locale)}
                      </p>
                      <p className="text-xs text-[#4A5A6D] dark:text-slate-300">{localizedMeta.comoObterInstrucoes}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 shrink-0 text-xs">
                      <span className="text-[#4A5A6D] dark:text-slate-300 font-medium">
                        {req.exigeApostila ? lib.requiresApostille : lib.noApostille}
                        <span aria-hidden="true"> · </span>
                        {req.exigeTraducao
                          ? lib.officialTranslationApplies
                          : selectedVisaObject.codigo === '15'
                            ? lib.translationWaivedMercosur
                            : lib.noMandatoryTranslation}
                      </span>
                      {(() => {
                        const safeGuideUrl = getSafeHref(req.comoObterUrl);
                        if (!safeGuideUrl) return null;
                        return (
                          <a
                            href={safeGuideUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-[#0B1F33] dark:text-slate-100 hover:text-[#8C6D14] hover:underline whitespace-nowrap shrink-0"
                          >
                            {lib.howToObtainBtn}
                            <ExternalLink className="w-3 h-3 text-[#8C6D14] dark:text-[#E5C76B]" />
                          </a>
                        );
                      })()}
                    </div>
                  </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Modal de Leitura Detalhada da Norma / Circular */}
      {localizedReadingSource && (
        <div
          className="fixed inset-0 z-50 bg-[#071422]/75 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={localizedReadingSource.titulo}
          onClick={(e) => {
            if (e.target === e.currentTarget) setReadingSource(null);
          }}
        >
          <div className="bg-white dark:bg-[#0D1422] border border-[#E5DFD2] dark:border-[#1E2E47] rounded-2xl max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
            <BrandRibbon className="h-[3px] w-full shrink-0" />
            <div className="px-6 py-4 bg-[#0B1F33] text-white flex items-start justify-between gap-4 shrink-0">
              <div className="space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#E5C76B] font-mono tabular-nums">
                  {localizeJurisdictionLabel(localizedReadingSource.pais, locale)} · {localizeLegalSourceType(localizedReadingSource.tipo, locale)}
                  {localizedReadingSource.numeroAno ? ` · ${localizedReadingSource.numeroAno}` : ''} · {localizeLegalSourceStatus(localizedReadingSource.statusVigencia, locale)}
                </p>
                <h2 className="font-display text-lg font-bold text-white leading-snug">{localizedReadingSource.titulo}</h2>
              </div>
              <button
                type="button"
                onClick={() => setReadingSource(null)}
                aria-label={lib.modalCloseAria}
                className="p-2 rounded-lg text-slate-300 hover:bg-white/10 dark:hover:bg-[#162238] hover:text-white shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#8C6D14] dark:text-[#E5C76B]">{lib.modalPlainLabel}</p>
                <p className="text-sm text-[#0B1F33] dark:text-slate-100 leading-relaxed">{localizedReadingSource.explicacaoCliente}</p>
              </div>

              {localizedReadingSource.resumoPortugues && (
                <div className="space-y-1.5 pt-4 border-t border-[#E5DFD2] dark:border-[#1E2E47]">
                  <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#8C6D14] dark:text-[#E5C76B]">{lib.modalTechSummaryLabel}</p>
                  <p className="text-sm text-[#4A5A6D] dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                    {localizedReadingSource.resumoPortugues}
                  </p>
                </div>
              )}

              {localizedReadingSource.artigos && (
                <div className="space-y-1 pt-4 border-t border-[#E5DFD2] dark:border-[#1E2E47]">
                  <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#8C6D14] dark:text-[#E5C76B]">{lib.modalArticlesLabel}</p>
                  <p className="text-sm text-[#0B1F33] dark:text-slate-100">{localizedReadingSource.artigos}</p>
                </div>
              )}

              {localizedReadingSource.artigosEstruturados && localizedReadingSource.artigosEstruturados.length > 0 && (
                <div className="space-y-2.5 pt-4 border-t border-[#E5DFD2] dark:border-[#1E2E47]">
                  <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#8C6D14] dark:text-[#E5C76B]">{lib.modalStructuredLabel}</p>
                  <div className="divide-y divide-[#E5DFD2] dark:divide-[#1E2E47] border border-[#E5DFD2] dark:border-[#1E2E47] rounded-xl bg-[#FAF9F6] dark:bg-[#111C30]">
                    {localizedReadingSource.artigosEstruturados.map((art, idx) => (
                      <div key={idx} className="p-3.5 text-xs space-y-1">
                        <p className="font-bold text-[#0B1F33] dark:text-slate-100">
                          {art.numero}
                          {art.titulo ? ` — ${art.titulo}` : ''}
                        </p>
                        <p className="text-[#4A5A6D] dark:text-slate-300 leading-relaxed">{art.resumo}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {localizedReadingSource.textoIntegral && (
                <div className="space-y-1.5 pt-4 border-t border-[#E5DFD2] dark:border-[#1E2E47]">
                  <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#8C6D14] dark:text-[#E5C76B]">{lib.modalFullTextLabel}</p>
                  <div className="p-4 rounded-xl bg-[#FAF9F6] dark:bg-[#111C30] border border-[#E5DFD2] dark:border-[#1E2E47] text-xs text-[#0B1F33] dark:text-slate-100 whitespace-pre-wrap leading-relaxed max-h-64 overflow-y-auto">
                    {localizedReadingSource.textoIntegral}
                  </div>
                </div>
              )}

              {(() => {
                const visas = getApplicableVisaCategories(localizedReadingSource, activeVisas);
                if (visas.length === 0) return null;
                return (
                  <div className="pt-4 border-t border-[#E5DFD2] dark:border-[#1E2E47] space-y-1.5">
                    <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#8C6D14] dark:text-[#E5C76B]">{lib.modalRelatedVisasLabel}</p>
                    <p className="text-xs text-[#0B1F33] dark:text-slate-100 leading-relaxed">
                      {visas.map((v) => `[${v.codigo}] ${localizeSermigRouteName(v.codigo, v.nomePortugues, locale)}`).join(' · ')}
                    </p>
                  </div>
                );
              })()}
            </div>

            <div className="px-6 py-4 border-t border-[#E5DFD2] dark:border-[#1E2E47] bg-[#FAF9F6] dark:bg-[#111C30] flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
              <div className="text-[#4A5A6D] dark:text-slate-300 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#146B43] dark:text-emerald-400" />
                <span>
                  {lib.modalIssuerLabel} {localizedReadingSource.orgaoEmissor}
                  {localizedReadingSource.ultimaVerificacao ? ` · ${lib.modalReviewedOn(formatDateBR(localizedReadingSource.ultimaVerificacao))}` : ''}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {(() => {
                  const safePdf = getSafeHref(localizedReadingSource.arquivoPdfUrl, { allowSafeDataUrl: true });
                  if (!safePdf) return null;
                  return (
                    <a
                      href={safePdf}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] font-semibold text-[#0B1F33] dark:text-slate-100 hover:bg-[#FAF9F6] dark:hover:bg-[#162238] whitespace-nowrap shrink-0"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      {lib.modalOpenPdfBtn}
                    </a>
                  );
                })()}
                {(() => {
                  const safeOfficial = getSafeHref(localizedReadingSource.linkOficial);
                  if (!safeOfficial) return null;
                  return (
                    <a
                      href={safeOfficial}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg font-semibold bg-[#0B1F33] dark:bg-[#10B981] text-white dark:text-[#041C16] whitespace-nowrap shrink-0 hover:opacity-95"
                    >
                      {lib.modalConsultSourceBtn}
                      <ExternalLink className="w-3.5 h-3.5 text-[#E5C76B] dark:text-[#041C16]" />
                    </a>
                  );
                })()}
                <button
                  type="button"
                  onClick={() => setReadingSource(null)}
                  className="px-3 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] font-semibold text-[#0B1F33] dark:text-slate-100 hover:bg-[#FAF9F6] dark:hover:bg-[#162238] whitespace-nowrap shrink-0"
                >
                  {lib.modalCloseBtn}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
