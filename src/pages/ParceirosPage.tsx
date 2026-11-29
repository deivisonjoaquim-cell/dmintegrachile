import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { MotionConfig } from 'motion/react';
import {
  ArrowRight,
  BadgeCheck,
  Briefcase,
  Building2,
  Check,
  Copy,
  ExternalLink,
  Heart,
  MapPin,
  MessageCircle,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { ClientTestimonialsCarousel } from '../components/ClientTestimonialsCarousel';
import { OptimizedImage } from '../components/OptimizedImage';
import { getPartnerCategoryIcon } from '../components/partners/PartnerCategoryIcon';
import { TrustedPartnersShowcase } from '../components/partners/TrustedPartnersShowcase';
import type { PartnerSynergyResult } from '../components/PartnerSynergyAnalyzer';
import { useApp } from '../contexts/AppContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useFavoritePartners } from '../hooks/useFavoritePartners';
import type { PartnerPublic } from '../types/domain';
import { lazyWithRetry } from '../utils/dynamicImportRecovery';
import { buildWhatsAppUrl } from '../utils/formatters';
import {
  computePartnerNetworkMetrics,
  filterAndSortPublicPartners,
  isRecruitmentPartner,
  matchesPartnerMacroGroup,
  normalizePartnerExternalUrl,
  PARTNER_CATEGORIES,
  PARTNER_MACRO_GROUPS,
  sanitizePartnerImageUrl,
  translatePartnerCategory,
  translatePartnerCountry,
  type PartnerMacroGroupId,
  type PublicPartnerSort,
} from '../utils/partnerHelpers';
import { resolvePartnerQueryIntent } from '../utils/partnerProgramConfig';
import { prefetchRouteChunk } from '../utils/routePrefetch';
import {
  buildPartnerValidationSeals,
  filterRecruitmentPartners,
  resolvePartnerDisplayPhoto,
  type RecruitmentFocusFilter,
} from '../utils/trustedPartnersShowcase';

const PartnerGeolocationMap = lazyWithRetry(() =>
  import('../components/PartnerGeolocationMap').then((m) => ({ default: m.PartnerGeolocationMap })),
);
const PartnerSynergyAnalyzer = lazyWithRetry(() =>
  import('../components/PartnerSynergyAnalyzer').then((m) => ({ default: m.PartnerSynergyAnalyzer })),
);

const CLIENT_HERO_IMAGE = '/src/assets/images/relocation_lifestyle_chile_1795635433413.jpg';
const HR_CAREERS_IMAGE = '/src/assets/images/partners_hr_careers_chile_1795948405435.jpg';

type EcosystemTab = 'diretorio' | 'rh' | 'sinergia';

interface ParceirosPageProps {
  onNavigate: (path: string) => void;
}

export const ParceirosPage: React.FC<ParceirosPageProps> = ({ onNavigate }) => {
  const { partnersPublic, empresa } = useApp();
  const { locale } = useLanguage();
  const isEs = locale === 'es-CL';

  const [ecosystemTab, setEcosystemTab] = useState<EcosystemTab>('diretorio');
  const [search, setSearch] = useState('');
  const [filterPais, setFilterPais] = useState<'Todos' | 'Brasil' | 'Chile' | 'Ambos'>('Todos');
  const [filterCat, setFilterCat] = useState('Todas');
  const [filterMacroGroup, setFilterMacroGroup] = useState<PartnerMacroGroupId>('Todos');
  const [sortBy, setSortBy] = useState<PublicPartnerSort>('avaliacao');
  const [rhSearch, setRhSearch] = useState('');
  const [rhFocus, setRhFocus] = useState<RecruitmentFocusFilter>('todos');
  const [selectedPartner, setSelectedPartner] = useState<PartnerPublic | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [synergyResult, setSynergyResult] = useState<PartnerSynergyResult | null>(null);
  const { favoriteIds, isFavorite, toggleFavorite, removeFavorite, clearFavorites } = useFavoritePartners();

  const scrollToSection = (sectionId: string) => {
    window.setTimeout(() => {
      const el = document.getElementById(sectionId);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  useEffect(() => {
    if (!selectedPartner) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedPartner(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedPartner]);

  useEffect(() => {
    const intent = resolvePartnerQueryIntent(window.location.search, window.location.hash);
    if (intent.redirectToB2B) {
      const nextRoute = intent.targetArea
        ? `/seja-parceiro?area=${encodeURIComponent(intent.targetArea)}`
        : '/seja-parceiro';
      onNavigate(nextRoute);
      return undefined;
    }

    setEcosystemTab(intent.initialTab);
    if (intent.macroGroup) {
      setFilterMacroGroup(intent.macroGroup);
    }

    if (intent.scrollTargetId) {
      const targetId = intent.scrollTargetId;
      const timer = window.setTimeout(() => {
        const el = document.getElementById(targetId);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 180);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [onNavigate]);

  const metrics = useMemo(() => computePartnerNetworkMetrics(partnersPublic), [partnersPublic]);

  const macroGroupCounts = useMemo(() => {
    const counts = new Map<PartnerMacroGroupId, number>();
    for (const group of PARTNER_MACRO_GROUPS) {
      counts.set(
        group.id,
        group.id === 'Todos'
          ? partnersPublic.length
          : partnersPublic.filter((p) => matchesPartnerMacroGroup(p.categoria, group.id)).length,
      );
    }
    return counts;
  }, [partnersPublic]);

  const savedPartners = useMemo(() => {
    if (favoriteIds.length === 0) return [];
    const byId = new Map(partnersPublic.map((p) => [p.id, p]));
    return favoriteIds
      .map((id) => byId.get(id))
      .filter((partner): partner is PartnerPublic => Boolean(partner));
  }, [favoriteIds, partnersPublic]);

  const synergyByPartnerId = useMemo(() => {
    const map = new Map<string, { score: number; prioridade: string }>();
    if (!synergyResult) return map;
    for (const rec of synergyResult.recomendacoes) {
      map.set(rec.partnerId, { score: rec.scoreSinergia, prioridade: rec.prioridade });
    }
    return map;
  }, [synergyResult]);

  const activeCategories = useMemo(() => {
    const present = new Set(partnersPublic.map((p) => p.categoria));
    return PARTNER_CATEGORIES.filter((c) => present.has(c));
  }, [partnersPublic]);

  const allRhPartners = useMemo(
    () => partnersPublic.filter((p) => isRecruitmentPartner(p)),
    [partnersPublic],
  );

  const filteredRhPartners = useMemo(
    () => filterRecruitmentPartners(partnersPublic, { search: rhSearch, focus: rhFocus }),
    [partnersPublic, rhSearch, rhFocus],
  );

  const filteredPartners = useMemo(
    () =>
      filterAndSortPublicPartners(partnersPublic, {
        search,
        pais: filterPais,
        categoria: filterCat,
        macroGroup: filterMacroGroup,
        sortBy,
      }),
    [partnersPublic, search, filterPais, filterCat, filterMacroGroup, sortBy],
  );

  const hasActiveFilters =
    search.trim() !== '' || filterPais !== 'Todos' || filterCat !== 'Todas' || filterMacroGroup !== 'Todos';

  const resetFilters = () => {
    setSearch('');
    setFilterPais('Todos');
    setFilterCat('Todas');
    setFilterMacroGroup('Todos');
    setSortBy('avaliacao');
  };

  const buildReferralMessage = (partner: PartnerPublic): string =>
    isEs
      ? `¡Hola! Recibí la recomendación oficial de D&M Integra Chile para contactar a ${partner.nome}. Me gustaría consultar por sus servicios.`
      : `Olá! Recebi a indicação oficial da D&M Integra Chile para falar com ${partner.nome}. Gostaria de solicitar informações sobre atendimento.`;

  const handleCopyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      window.setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 2200);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="bg-[#F7F8FA] dark:bg-[#070B12] text-[#0B1628] dark:text-white">
        {/* 1. CLIENT-FOCUSED PARTNER NETWORK HERO */}
        <section className="bg-[#070E1C] text-white border-b border-white/10">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 pt-12 pb-10 lg:pt-16 lg:pb-14">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
              <div className="lg:col-span-7 flex flex-col justify-between space-y-8 py-2">
                <div className="space-y-5">
                  <div className="flex items-center gap-3">
                    <span aria-hidden="true" className="h-px w-8 bg-[#E5C77B]" />
                    <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#E5C77B]">
                      {isEs
                        ? 'Red Homologada D&M · Atención al Cliente'
                        : 'Rede Homologada D&M · Indicação para Clientes'}
                    </p>
                  </div>

                  <h1 className="font-display text-[clamp(2.1rem,3.9vw,3.3rem)] font-bold tracking-tight leading-[1.06] text-white text-balance">
                    {isEs
                      ? 'Especialistas de confianza para cada etapa de tu traslado a Chile'
                      : 'Especialistas de confiança para cada etapa da sua mudança ao Chile'}
                  </h1>

                  <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl">
                    {isEs
                      ? 'D&M Integra Chile gestiona exclusivamente tu Visa SERMIG y RUT. Para resolver vivienda, empleabilidad, traducciones juradas, contabilidad, asesoría legal, salud y colegios sin improvisaciones, conectamos directamente con aliados independientes validados.'
                      : 'A D&M Integra Chile conduz exclusivamente o seu Visto SERMIG e RUT. Para apoiar sua família com moradia, recolocação profissional, traduções juramentadas, contabilidade, jurídico, saúde e escolas sem improviso, conectamos você diretamente a parceiros independentes verificados.'}
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                    <button
                      type="button"
                      onClick={() => {
                        setEcosystemTab('diretorio');
                        scrollToSection('ecossistema-parceiros');
                      }}
                      className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-lg bg-[#E5C77B] hover:bg-[#F0D692] text-[#070E1C] text-sm font-bold transition-colors whitespace-nowrap min-h-[44px]"
                    >
                      {isEs ? 'Explorar directorio de aliados' : 'Explorar diretório de parceiros'}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEcosystemTab('sinergia');
                        scrollToSection('ecossistema-parceiros');
                      }}
                      className="inline-flex items-center gap-2 px-4 py-3 rounded-lg border border-white/15 bg-white/[0.04] hover:bg-white/[0.08] text-sm font-medium text-slate-100 transition-colors whitespace-nowrap min-h-[44px]"
                    >
                      <Sparkles className="w-4 h-4 text-[#E5C77B]" />
                      {isEs ? 'Analizar Sinergia IA' : 'Analisar Sinergia IA'}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                    <span>
                      {isEs
                        ? 'Contratación 100% directa con el aliado · Sin recargo de intermediación por parte de D&M'
                        : 'Contratação 100% direta com o parceiro · Sem cobrança extra de intermediação pela D&M'}
                    </span>
                    <button
                      type="button"
                      onMouseEnter={() => prefetchRouteChunk('/seja-parceiro')}
                      onClick={() => onNavigate('/seja-parceiro')}
                      className="inline-flex items-center gap-1 font-semibold text-[#E5C77B] hover:text-white transition-colors"
                    >
                      {isEs ? '¿Representas una empresa? Programa B2B' : 'É empresa e quer se credenciar? Programa B2B'}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 relative rounded-2xl overflow-hidden border border-white/10 min-h-[260px] sm:min-h-[320px] lg:min-h-0">
                <OptimizedImage
                  src={CLIENT_HERO_IMAGE}
                  alt={
                    isEs
                      ? 'Familia brasileña llegando a Santiago con asesoría curada de D&M Integra Chile'
                      : 'Vida e chegada planejada em Santiago do Chile com indicação curada da D&M'
                  }
                  priority
                  placeholderTone="dark"
                  sizes="(max-width: 1024px) 100vw, 42vw"
                  containerClassName="w-full h-full"
                  className="w-full h-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#070E1C]/85 via-[#070E1C]/15 to-transparent"
                />
                <div className="absolute bottom-4 left-5 right-5">
                  <p className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#E5C77B]">
                    {isEs ? 'Indicación transparente · Brasil y Chile' : 'Indicação transparente · Brasil & Chile'}
                  </p>
                  <p className="text-sm font-medium text-white mt-0.5">
                    {isEs
                      ? 'Tú eliges, comparas y contratas directo con total autonomía'
                      : 'Você compara especialidades, fala no WhatsApp e contrata com autonomia total'}
                  </p>
                </div>
              </div>
            </div>

            {/* Client Trust Proof Strip */}
            <div className="mt-10 pt-8 border-t border-white/15 grid grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
              <div>
                <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#E5C77B] tabular-nums">
                  {metrics.totalPartners > 0 ? metrics.totalPartners : 8}
                </p>
                <p className="text-xs text-slate-300 mt-1">
                  {isEs ? 'Aliados homologados activos' : 'Parceiros verificados ativos'}
                </p>
              </div>
              <div>
                <p className="font-mono text-2xl sm:text-3xl font-semibold text-white tabular-nums">0%</p>
                <p className="text-xs text-slate-300 mt-1">
                  {isEs ? 'Recargo de D&M al cliente' : 'Taxa extra cobrada pela D&M'}
                </p>
              </div>
              <div>
                <p className="font-mono text-2xl sm:text-3xl font-semibold text-white tabular-nums">
                  {PARTNER_MACRO_GROUPS.length - 1} {isEs ? 'Pilares' : 'Áreas'}
                </p>
                <p className="text-xs text-slate-300 mt-1">
                  {isEs ? 'Soporte integral en tu traslado' : 'Frentes de apoio na mudança'}
                </p>
              </div>
              <div>
                <p className="font-mono text-2xl sm:text-3xl font-semibold text-white tabular-nums">
                  {metrics.averageRating > 0 ? metrics.averageRating.toFixed(1) : '5.0'}
                </p>
                <p className="text-xs text-slate-300 mt-1">
                  {isEs ? 'Calificación media de clientes' : 'Avaliação média dos clientes'}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 2. CLIENT PARTNER ECOSYSTEM: DIRECTORY & MAP + HR & EMPLOYABILITY + AI SYNERGY */}
        <section
          id="ecossistema-parceiros"
          className="scroll-mt-20 border-b border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0B1220]"
        >
          <div className="max-w-7xl mx-auto px-5 sm:px-8 pt-12 pb-5 space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#0F3D91] dark:text-[#60A5FA]">
                  {isEs ? 'Directorio para clientes' : 'Vitrine para clientes'}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1628] dark:text-white text-balance">
                  {isEs
                    ? 'Encuentra al especialista ideal por área, ciudad o perfil migratorio'
                    : 'Encontre o especialista ideal por área, cidade ou perfil migratório'}
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-[#4B5563] dark:text-slate-300 max-w-md leading-relaxed">
                {isEs
                  ? 'Filtra por especialidad, guarda favoritos, explora el mapa interactivo de Chile o pide una recomendación con Sinergia IA.'
                  : 'Filtre por especialidade, salve seus favoritos, navegue no mapa interativo do Chile ou receba recomendações com a Sinergia IA.'}
              </p>
            </div>

            {/* Clean 3-Tab Client Switcher */}
            <div className="flex items-center gap-6 sm:gap-8 border-b border-[#E5E7EB] dark:border-[#1E293B] overflow-x-auto" role="tablist">
              {[
                {
                  id: 'diretorio' as const,
                  label:
                    partnersPublic.length > 0
                      ? isEs
                        ? `Directorio y Mapa (${partnersPublic.length})`
                        : `Diretório & Mapa (${partnersPublic.length})`
                      : isEs
                        ? 'Directorio y Mapa'
                        : 'Diretório & Mapa',
                },
                {
                  id: 'rh' as const,
                  label:
                    allRhPartners.length > 0
                      ? isEs
                        ? `Empresas de RR.HH. (${allRhPartners.length})`
                        : `Empresas de RH (${allRhPartners.length})`
                      : isEs
                        ? 'Empresas de RR.HH. y Empleo'
                        : 'Empresas de RH & Emprego',
                },
                {
                  id: 'sinergia' as const,
                  label: isEs ? 'Sinergia IA' : 'Sinergia IA',
                },
              ].map((tab) => {
                const active = ecosystemTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setEcosystemTab(tab.id)}
                    className={`py-3.5 text-sm whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                      active
                        ? 'border-[#0F3D91] dark:border-[#E5C77B] text-[#0B1628] dark:text-white font-semibold'
                        : 'border-transparent text-[#4B5563] dark:text-slate-400 font-medium hover:text-[#0B1628] dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-10 lg:py-14 space-y-14">
            {/* TAB 1: DIRECTORY & MAP */}
            {ecosystemTab === 'diretorio' && (
              <>
                {savedPartners.length > 0 && (
                  <section
                    id="parceiros-salvos"
                    className="bg-[#F7F8FA] dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-6 space-y-4"
                  >
                    <div className="flex items-center justify-between gap-4">
                      <h3 className="text-sm font-bold text-[#0B1628] dark:text-white">
                        {isEs ? 'Aliados Guardados' : 'Parceiros Salvos'} ({savedPartners.length})
                      </h3>
                      <button
                        type="button"
                        onClick={clearFavorites}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B7280] hover:text-[#B91C1C] transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        {isEs ? 'Limpiar' : 'Limpar'}
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {savedPartners.map((partner) => (
                        <div
                          key={partner.id}
                          className="p-4 rounded-lg bg-white dark:bg-[#151F32] border border-[#E5E7EB] dark:border-[#1E293B] flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-xs text-[#6B7280] dark:text-slate-400 truncate">
                              {translatePartnerCategory(partner.categoria, locale)}
                            </p>
                            <p className="text-sm font-semibold text-[#0B1628] dark:text-white truncate">
                              {partner.nome}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => setSelectedPartner(partner)}
                              className="text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline"
                            >
                              {isEs ? 'Ver' : 'Abrir'}
                            </button>
                            <button
                              type="button"
                              onClick={() => removeFavorite(partner.id)}
                              aria-label={`Remover ${partner.nome}`}
                              className="p-1 text-[#B91C1C]"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                <div id="diretorio-parceiros" className="scroll-mt-28">
                  <TrustedPartnersShowcase
                    variant="directory"
                    locale={locale}
                    whatsapp={empresa.whatsapp}
                    partnersPublic={partnersPublic}
                    onSelectPartner={(partner) => setSelectedPartner(partner)}
                    onOpenProposalTab={() => onNavigate('/seja-parceiro')}
                  />
                </div>

                {partnersPublic.length > 0 && (
                  <section className="space-y-8">
                    <div className="bg-[#F7F8FA] dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 sm:p-6 space-y-5">
                      <div className="flex flex-wrap items-center gap-2">
                        {PARTNER_MACRO_GROUPS.map((group) => {
                          const count = macroGroupCounts.get(group.id) || 0;
                          const active = filterMacroGroup === group.id;
                          return (
                            <button
                              key={group.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => {
                                setFilterMacroGroup(group.id);
                                setFilterCat('Todas');
                              }}
                              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap tabular-nums ${
                                active
                                  ? 'bg-[#0B1628] dark:bg-white text-white dark:text-[#0B1628]'
                                  : 'bg-white dark:bg-[#151F32] border border-[#E5E7EB] dark:border-[#24324A] text-[#4B5563] dark:text-slate-300 hover:text-[#0B1628] dark:hover:text-white'
                              }`}
                            >
                              {isEs ? group.labelEs : group.labelPt} ({count})
                            </button>
                          );
                        })}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-4 border-t border-[#E5E7EB] dark:border-[#1E293B]">
                        <div className="md:col-span-5 relative">
                          <Search className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="search"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder={
                              isEs ? 'Buscar por nombre, ciudad o especialidad...' : 'Buscar por nome, cidade ou especialidade...'
                            }
                            className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-white dark:bg-[#151F32] text-sm text-[#0B1628] dark:text-white focus:border-[#0F3D91] focus:outline-none"
                          />
                        </div>
                        <select
                          aria-label="Filtrar por país"
                          value={filterPais}
                          onChange={(e) => setFilterPais(e.target.value as typeof filterPais)}
                          className="md:col-span-2 px-3 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-white dark:bg-[#151F32] text-xs font-medium text-[#0B1628] dark:text-white"
                        >
                          <option value="Todos">{isEs ? 'Todos los países' : 'Todos os países'}</option>
                          <option value="Chile">Chile</option>
                          <option value="Brasil">Brasil</option>
                          <option value="Ambos">{isEs ? 'Brasil y Chile' : 'Brasil e Chile'}</option>
                        </select>
                        <select
                          aria-label="Filtrar por especialidade"
                          value={filterCat}
                          onChange={(e) => setFilterCat(e.target.value)}
                          className="md:col-span-3 px-3 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-white dark:bg-[#151F32] text-xs font-medium text-[#0B1628] dark:text-white"
                        >
                          <option value="Todas">{isEs ? 'Todas las especialidades' : 'Todas as especialidades'}</option>
                          {activeCategories.map((cat) => (
                            <option key={cat} value={cat}>
                              {translatePartnerCategory(cat, locale)}
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label="Ordenar resultados"
                          value={sortBy}
                          onChange={(e) => setSortBy(e.target.value as PublicPartnerSort)}
                          className="md:col-span-2 px-3 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-white dark:bg-[#151F32] text-xs font-medium text-[#0B1628] dark:text-white"
                        >
                          <option value="avaliacao">{isEs ? 'Mejor evaluados' : 'Melhor avaliação'}</option>
                          <option value="nome">{isEs ? 'Nombre A–Z' : 'Nome A–Z'}</option>
                        </select>
                      </div>

                      {hasActiveFilters && (
                        <div className="flex items-center justify-between text-xs text-[#6B7280] dark:text-slate-400">
                          <span className="tabular-nums">
                            {filteredPartners.length} {isEs ? 'resultados encontrados' : 'resultados encontrados'}
                          </span>
                          <button
                            type="button"
                            onClick={resetFilters}
                            className="font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline"
                          >
                            {isEs ? 'Limpiar filtros' : 'Limpar filtros'}
                          </button>
                        </div>
                      )}
                    </div>

                    {filteredPartners.length === 0 ? (
                      <div className="bg-[#F7F8FA] dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-12 text-center space-y-3">
                        <p className="text-base font-semibold text-[#0B1628] dark:text-white">
                          {isEs ? 'Ningún aliado coincide con los filtros.' : 'Nenhum parceiro encontrado para esses filtros.'}
                        </p>
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="px-4 py-2 rounded-lg text-xs font-semibold text-white dark:text-[#0B1628] bg-[#0B1628] dark:bg-white"
                        >
                          {isEs ? 'Mostrar todos' : 'Ver todos os parceiros'}
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {filteredPartners.map((partner) => {
                          const CatIcon = getPartnerCategoryIcon(partner.categoria);
                          const displayPhoto = resolvePartnerDisplayPhoto(partner);
                          const safeLogo = sanitizePartnerImageUrl(partner.logoUrl);
                          const seals = buildPartnerValidationSeals(partner, locale);
                          const fav = isFavorite(partner.id);
                          const synergy = synergyByPartnerId.get(partner.id);

                          return (
                            <article
                              key={partner.id}
                              className="bg-[#F7F8FA] dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] hover:border-[#0F3D91]/50 dark:hover:border-[#60A5FA]/50 rounded-xl overflow-hidden flex flex-col justify-between transition-all hover:shadow-[0_12px_32px_rgba(11,22,40,0.06)] dark:hover:shadow-[0_12px_32px_rgba(0,0,0,0.35)]"
                            >
                              <div>
                                <div className="relative aspect-[16/9] w-full bg-[#070E1C] overflow-hidden">
                                  <OptimizedImage
                                    src={displayPhoto.url}
                                    alt={partner.nome}
                                    sizes="(max-width: 768px) 100vw, 33vw"
                                    className={
                                      displayPhoto.source === 'logo'
                                        ? 'w-full h-full object-contain bg-white p-6'
                                        : 'w-full h-full object-cover object-top'
                                    }
                                  />
                                  {displayPhoto.source !== 'logo' && (
                                    <div
                                      aria-hidden="true"
                                      className="absolute inset-0 bg-gradient-to-t from-[#070E1C]/85 via-transparent to-transparent"
                                    />
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => toggleFavorite(partner.id)}
                                    aria-label={fav ? `Remover ${partner.nome} dos salvos` : `Salvar ${partner.nome}`}
                                    className="absolute top-2.5 right-2.5 p-1.5 rounded-lg bg-[#070E1C]/75 text-white hover:text-[#FCA5A5] transition-colors"
                                  >
                                    <Heart className={`w-4 h-4 ${fav ? 'fill-[#EF4444] text-[#EF4444]' : ''}`} />
                                  </button>
                                  <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2">
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#070E1C]/85 border border-[#E5C77B]/40 text-[10px] font-mono font-semibold text-[#E5C77B] truncate">
                                      <BadgeCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
                                      <span className="truncate">{seals[0]}</span>
                                    </span>
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#070E1C]/85 text-[11px] font-mono font-semibold text-white tabular-nums shrink-0">
                                      <Star className="w-3 h-3 fill-[#E5C77B] text-[#E5C77B]" />
                                      {Number(partner.avaliacao || 5).toFixed(1)}
                                      {synergy ? ` · IA ${synergy.score}%` : ''}
                                    </span>
                                  </div>
                                </div>

                                <div className="p-5 space-y-3.5">
                                  <div className="flex items-center gap-3 min-w-0">
                                    {safeLogo && displayPhoto.source !== 'logo' ? (
                                      <div className="w-10 h-10 rounded-lg bg-white border border-[#E5E7EB] dark:border-[#24324A] flex items-center justify-center overflow-hidden shrink-0">
                                        <OptimizedImage
                                          src={safeLogo}
                                          alt={partner.nome}
                                          sizes="40px"
                                          containerClassName="relative w-full h-full flex items-center justify-center bg-white"
                                          className="max-w-full max-h-full object-contain p-1"
                                        />
                                      </div>
                                    ) : (
                                      <div className="w-10 h-10 rounded-lg bg-white dark:bg-[#151F32] border border-[#E5E7EB] dark:border-[#1E293B] flex items-center justify-center shrink-0">
                                        <CatIcon className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA]" />
                                      </div>
                                    )}
                                    <div className="min-w-0">
                                      <p className="text-[11px] font-semibold text-[#0F3D91] dark:text-[#60A5FA] truncate">
                                        {translatePartnerCategory(partner.categoria, locale)} ·{' '}
                                        {translatePartnerCountry(partner.pais, locale)}
                                      </p>
                                      <h3 className="font-display text-base font-bold text-[#0B1628] dark:text-white leading-snug line-clamp-2 mt-0.5">
                                        {partner.nome}
                                      </h3>
                                    </div>
                                  </div>

                                  <p className="text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed line-clamp-3">
                                    {partner.descricaoPublica}
                                  </p>

                                  {seals.length > 1 && (
                                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-medium text-[#6B7280] dark:text-slate-400">
                                      {seals.slice(1, 3).map((seal) => (
                                        <span key={seal} className="inline-flex items-center gap-1">
                                          <BadgeCheck className="w-3 h-3 text-[#8C6D14] dark:text-[#E5C77B] shrink-0" />
                                          <span>{seal}</span>
                                        </span>
                                      ))}
                                    </div>
                                  )}

                                  <div className="flex items-center gap-1.5 text-xs text-[#6B7280] dark:text-slate-400">
                                    <MapPin className="w-3.5 h-3.5 shrink-0 text-[#9CA3AF]" aria-hidden="true" />
                                    <span className="truncate">{partner.cidadeRegiao}</span>
                                  </div>
                                </div>
                              </div>

                              <div className="px-5 py-4 border-t border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0D1422] flex items-center justify-between gap-3 text-xs">
                                {partner.whatsapp ? (
                                  <a
                                    href={buildWhatsAppUrl(partner.whatsapp, buildReferralMessage(partner))}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 font-semibold text-[#047857] dark:text-emerald-400 hover:underline whitespace-nowrap"
                                  >
                                    <MessageCircle className="w-3.5 h-3.5" />
                                    {isEs ? 'Indicación WhatsApp' : 'Solicitar via WhatsApp'}
                                  </a>
                                ) : (
                                  <span className="text-[#6B7280] dark:text-slate-500">
                                    {isEs ? 'Consulta directa' : 'Indicação consultiva'}
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setSelectedPartner(partner)}
                                  className="font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline whitespace-nowrap"
                                >
                                  {isEs ? 'Ver perfil →' : 'Ver detalhes →'}
                                </button>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </section>
                )}

                <Suspense
                  fallback={
                    <div className="rounded-2xl border border-[#E5DFD2] dark:border-[#1C324B] bg-[#F7F8FA] dark:bg-[#0D1E31] p-12 text-center text-xs font-medium text-[#4A5A6D] dark:text-slate-300">
                      {isEs ? 'Cargando mapa interactivo en Chile...' : 'Carregando mapa interativo no Chile...'}
                    </div>
                  }
                >
                  <PartnerGeolocationMap
                    partners={partnersPublic}
                    locale={locale}
                    externalMacroGroup={filterMacroGroup}
                    onSelectPartner={(partner) => setSelectedPartner(partner)}
                    buildReferralMessage={buildReferralMessage}
                  />
                </Suspense>
              </>
            )}

            {/* TAB 2: DEDICATED HR & EMPLOYABILITY SECTION */}
            {ecosystemTab === 'rh' && (
              <section
                id="empresas-rh-empregabilidade"
                data-testid="hr-partners-section"
                className="scroll-mt-28 rounded-2xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0D1422] overflow-hidden"
              >
                <div className="bg-[#070E1C] text-white grid grid-cols-1 lg:grid-cols-12 items-stretch border-b border-white/10">
                  <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-[0.08em] text-[#E5C77B]">
                        <Briefcase className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>
                          {isEs
                            ? 'Complemento de Empleabilidad · Red de Empresas de RR.HH.'
                            : 'Complemento de Empregabilidade · Rede de Empresas de RH'}
                        </span>
                      </div>
                      <h3 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight text-balance">
                        {isEs
                          ? 'Especialistas en Reclutamiento y Colocación Profesional en Chile'
                          : 'Empresas de RH & Especialistas em Colocação Profissional no Chile'}
                      </h3>
                      <p className="text-sm text-slate-300 leading-relaxed">
                        {isEs
                          ? 'Mientras D&M Integra Chile gestiona tu Visa (SERMIG) y tu Cédula (RUT), estas consultoras de RR.HH. independientes complementan tu llegada con adaptación de CV chileno, entrevistas y conexión con vacantes locales.'
                          : 'Enquanto a D&M Integra Chile cuida exclusivamente do seu Visto (SERMIG) e RUT, estas empresas de RH independentes complementam sua mudança com adequação de currículo chileno, entrevistas e conexão com vagas.'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-4">
                      <a
                        href={buildWhatsAppUrl(
                          empresa.whatsapp,
                          isEs
                            ? '¡Hola! Quisiera solicitar indicación curada de empresas de RR.HH. y empleabilidad aliadas en Chile como complemento a mi Visa y RUT.'
                            : 'Olá! Gostaria de solicitar indicação curada de empresas de RH e recolocação profissional parceiras no Chile como complemento ao meu Visto e RUT.',
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#E5C77B] hover:bg-[#F0D692] text-[#070E1C] text-xs font-bold transition-colors whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        {isEs ? 'Solicitar indicación de RR.HH.' : 'Pedir indicação de RH via WhatsApp'}
                      </a>
                      <button
                        type="button"
                        onClick={() => onNavigate(`/seja-parceiro?area=${encodeURIComponent('Recrutamento / RH')}`)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-[#E5C77B] transition-colors whitespace-nowrap"
                      >
                        {isEs ? '¿Eres consultora de RR.HH.? Postular →' : 'É empresa de RH? Credencie-se →'}
                      </button>
                      <span className="font-mono text-xs text-slate-400 tabular-nums">
                        {allRhPartners.length > 0
                          ? isEs
                            ? `${allRhPartners.length} consultora(s) activa(s)`
                            : `${allRhPartners.length} empresa(s) ativa(s)`
                          : isEs
                            ? 'Curaduría bajo demanda'
                            : 'Indicação curada sob demanda'}
                      </span>
                    </div>
                  </div>

                  <div className="lg:col-span-5 relative min-h-[210px] lg:min-h-0">
                    <OptimizedImage
                      src={HR_CAREERS_IMAGE}
                      alt={
                        isEs
                          ? 'Asesoría de carrera y reclutamiento ejecutivo en Santiago'
                          : 'Consultoria de carreira e recrutamento executivo em Santiago'
                      }
                      sizes="(max-width: 1024px) 100vw, 40vw"
                      containerClassName="w-full h-full"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>

                {/* Quick HR Search & Focus Filters */}
                <div className="p-5 sm:p-6 bg-white dark:bg-[#0A111E] border-b border-[#E5E7EB] dark:border-[#1E293B] space-y-4">
                  <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={rhSearch}
                        onChange={(e) => setRhSearch(e.target.value)}
                        aria-label={
                          isEs
                            ? 'Buscar empresa de RR.HH. por especialidad, ciudad o foco'
                            : 'Buscar empresa de RH por especialidade, cidade ou área'
                        }
                        placeholder={
                          isEs
                            ? 'Buscar por especialidad (TI, finanzas, CV, entrevistas, Santiago, remoto)...'
                            : 'Buscar especialista de RH (TI, engenharia, currículo, entrevistas, Santiago, remoto)...'
                        }
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F7F8FA] dark:bg-[#111C30] text-sm text-[#0B1628] dark:text-white focus:border-[#0F3D91] focus:outline-none"
                      />
                    </div>
                    {(rhSearch.trim() !== '' || rhFocus !== 'todos') && (
                      <button
                        type="button"
                        onClick={() => {
                          setRhSearch('');
                          setRhFocus('todos');
                        }}
                        className="px-3.5 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:bg-[#F7F8FA] dark:hover:bg-[#152036] whitespace-nowrap"
                      >
                        {isEs ? 'Limpiar búsqueda' : 'Limpar filtros'}
                      </button>
                    )}
                  </div>

                  <div
                    role="group"
                    aria-label={isEs ? 'Filtros rápidos de empleabilidad' : 'Filtros rápidos de empregabilidade'}
                    className="flex flex-wrap items-center gap-2"
                  >
                    {(
                      [
                        { id: 'todos', pt: 'Todas as Empresas de RH', es: 'Todas las Consultoras' },
                        { id: 'chile', pt: 'Atuação no Chile', es: 'Operación en Chile' },
                        { id: 'binacional', pt: 'Brasil & Chile', es: 'Brasil y Chile' },
                        { id: 'curriculo', pt: 'Currículo & Entrevistas', es: 'CV y Entrevistas' },
                        { id: 'ti_remoto', pt: 'TI & Trabalho Remoto', es: 'TI y Trabajo Remoto' },
                        { id: 'executivo', pt: 'Headhunting Executivo', es: 'Headhunting Ejecutivo' },
                      ] as const
                    ).map((chip) => {
                      const active = rhFocus === chip.id;
                      return (
                        <button
                          key={chip.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setRhFocus(chip.id)}
                          className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-[#070E1C] dark:bg-[#E5C77B] text-white dark:text-[#070E1C] border-[#070E1C] dark:border-[#E5C77B]'
                              : 'bg-[#F7F8FA] dark:bg-[#111C30] text-[#374151] dark:text-slate-300 border-[#D1D5DB] dark:border-[#24324A] hover:border-[#0F3D91]'
                          }`}
                        >
                          {isEs ? chip.es : chip.pt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* HR Partner Results */}
                <div className="p-6 sm:p-8 space-y-6">
                  {filteredRhPartners.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {filteredRhPartners.map((partner) => {
                        const displayPhoto = resolvePartnerDisplayPhoto(partner);
                        const seals = buildPartnerValidationSeals(partner, locale);
                        return (
                          <article
                            key={partner.id}
                            className="bg-white dark:bg-[#0A111E] border border-[#E5E7EB] dark:border-[#1E293B] hover:border-[#0F3D91]/60 dark:hover:border-[#60A5FA]/60 rounded-xl overflow-hidden flex flex-col justify-between transition-all"
                          >
                            <div>
                              <div className="relative aspect-[16/9] w-full bg-[#070E1C] overflow-hidden">
                                <OptimizedImage
                                  src={displayPhoto.url}
                                  alt={partner.nome}
                                  sizes="(max-width: 768px) 100vw, 33vw"
                                  className={
                                    displayPhoto.source === 'logo'
                                      ? 'w-full h-full object-contain bg-white p-6'
                                      : 'w-full h-full object-cover object-top'
                                  }
                                />
                                {displayPhoto.source !== 'logo' && (
                                  <div
                                    aria-hidden="true"
                                    className="absolute inset-0 bg-gradient-to-t from-[#070E1C]/85 via-transparent to-transparent"
                                  />
                                )}
                                <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2">
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#070E1C]/85 border border-[#E5C77B]/40 text-[10px] font-mono font-semibold text-[#E5C77B] truncate">
                                    <BadgeCheck className="w-3 h-3 shrink-0" />
                                    <span className="truncate">{seals[0]}</span>
                                  </span>
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#070E1C]/85 text-[11px] font-mono font-semibold text-white tabular-nums shrink-0">
                                    <Star className="w-3 h-3 fill-[#E5C77B] text-[#E5C77B]" />
                                    {Number(partner.avaliacao || 5).toFixed(1)}
                                  </span>
                                </div>
                              </div>

                              <div className="p-5 space-y-3">
                                <div>
                                  <p className="text-[11px] font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
                                    {translatePartnerCategory(partner.categoria, locale)} ·{' '}
                                    {translatePartnerCountry(partner.pais, locale)}
                                  </p>
                                  <h4 className="font-display text-base font-bold text-[#0B1628] dark:text-white mt-0.5">
                                    {partner.nome}
                                  </h4>
                                  {partner.cidadeRegiao && (
                                    <p className="text-xs text-[#6B7280] dark:text-slate-400 mt-0.5 inline-flex items-center gap-1">
                                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                                      {partner.cidadeRegiao}
                                    </p>
                                  )}
                                </div>

                                <p className="text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed line-clamp-3">
                                  {partner.descricaoPublica}
                                </p>

                                {seals.length > 1 && (
                                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#6B7280] dark:text-slate-400">
                                    {seals.slice(1, 3).map((seal) => (
                                      <span key={seal} className="inline-flex items-center gap-1">
                                        <BadgeCheck className="w-3 h-3 text-[#8C6D14] dark:text-[#E5C77B]" />
                                        {seal}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="px-5 py-3.5 border-t border-[#E5E7EB] dark:border-[#1E293B] flex items-center justify-between gap-2 text-xs">
                              {partner.whatsapp ? (
                                <a
                                  href={buildWhatsAppUrl(partner.whatsapp, buildReferralMessage(partner))}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 font-semibold text-[#047857] dark:text-emerald-400 hover:underline whitespace-nowrap"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                  {isEs ? 'Contactar RR.HH.' : 'Falar com RH'}
                                </a>
                              ) : (
                                <span className="text-[#6B7280] dark:text-slate-400">
                                  {isEs ? 'Indicación directa' : 'Indicação direta'}
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => setSelectedPartner(partner)}
                                className="font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline whitespace-nowrap"
                              >
                                {isEs ? 'Ver perfil →' : 'Ver detalhes →'}
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-[#CBD5E1] dark:border-[#24324A] bg-white dark:bg-[#0A111E] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                      <div className="space-y-2 max-w-2xl">
                        <p className="text-sm font-bold text-[#0B1628] dark:text-white">
                          {allRhPartners.length === 0
                            ? isEs
                              ? 'Solicita derivación personalizada a consultoras de RR.HH. en Chile'
                              : 'Solicite indicação curada de empresas de RH e recolocação no Chile'
                            : isEs
                              ? 'Ninguna consultora de RR.HH. coincide con el filtro actual.'
                              : 'Nenhuma empresa de RH encontrada para o filtro atual.'}
                        </p>
                        <p className="text-xs sm:text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">
                          {allRhPartners.length === 0
                            ? isEs
                              ? 'Nuestra red de empleabilidad está en homologación activa. Si ya estás tramitando tu Visa y RUT con nosotros, pídenos por WhatsApp el contacto de especialistas en CV chileno, LinkedIn y procesos selectivos.'
                              : 'Nossa rede de empregabilidade passa por homologação contínua. Se você já está organizando seu Visto e RUT, solicite nossa ponte de indicação com especialistas em currículo chileno, entrevistas e recolocação.'
                            : isEs
                              ? 'Limpia el filtro o prueba otro término de búsqueda para ver todas las empresas de RR.HH. disponibles.'
                              : 'Limpe o filtro rápido ou ajuste o termo de busca para visualizar todas as empresas de RH cadastradas.'}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        {allRhPartners.length > 0 ? (
                          <button
                            type="button"
                            onClick={() => {
                              setRhSearch('');
                              setRhFocus('todos');
                            }}
                            className="px-4 py-2.5 rounded-lg bg-[#070E1C] dark:bg-white text-white dark:text-[#070E1C] text-xs font-semibold"
                          >
                            {isEs ? 'Ver todas las empresas de RR.HH.' : 'Mostrar todas as empresas de RH'}
                          </button>
                        ) : (
                          <a
                            href={buildWhatsAppUrl(
                              empresa.whatsapp,
                              isEs
                                ? '¡Hola! Quisiera solicitar indicación de empresas de RR.HH. y empleabilidad aliadas en Chile como complemento a mi proceso de Visa y RUT.'
                                : 'Olá! Gostaria de solicitar indicação de empresas de RH e recolocação profissional parceiras no Chile como complemento ao meu processo de Visto e RUT.',
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#070E1C] dark:bg-[#E5C77B] text-white dark:text-[#070E1C] text-xs font-semibold hover:opacity-90 whitespace-nowrap"
                          >
                            <MessageCircle className="w-4 h-4" />
                            {isEs ? 'Solicitar indicación de RR.HH.' : 'Pedir indicação de RH via WhatsApp'}
                          </a>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="pt-4 border-t border-[#E5E7EB] dark:border-[#1E293B] flex items-start gap-2.5 text-xs text-[#4B5563] dark:text-slate-400">
                    <ShieldCheck className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA] shrink-0 mt-0.5" />
                    <p className="leading-relaxed">
                      {isEs
                        ? 'Transparencia de alcance: D&M Integra Chile actúa exclusivamente en inmigración (Visa SERMIG y RUT) y no garantiza empleo ni vivienda. Todas las empresas aliadas operan de forma independiente con contratación directa.'
                        : 'Transparência de escopo: a D&M Integra Chile atua exclusivamente na assessoria de imigração (Visto SERMIG e RUT) e não garante emprego ou moradia. Todos os parceiros operam de forma independente com contratação direta.'}
                    </p>
                  </div>
                </div>
              </section>
            )}

            {/* TAB 3: AI SYNERGY ANALYZER */}
            {ecosystemTab === 'sinergia' && (
              <section id="sinergia-ia">
                <Suspense
                  fallback={
                    <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0D1422] p-10 text-center text-xs text-[#4B5563] dark:text-slate-400">
                      {isEs ? 'Cargando analizador de sinergia...' : 'Carregando analisador de sinergia...'}
                    </div>
                  }
                >
                  <PartnerSynergyAnalyzer
                    partnersPublic={partnersPublic}
                    locale={locale}
                    onSelectPartner={(partner) => setSelectedPartner(partner)}
                    onResultChange={(res) => setSynergyResult(res)}
                  />
                </Suspense>
              </section>
            )}
          </div>
        </section>

        {/* 3. SOCIAL PROOF & CLIENT TESTIMONIALS */}
        <section
          id="depoimentos-clientes"
          className="max-w-7xl mx-auto px-5 sm:px-8 py-14 lg:py-20"
        >
          <ClientTestimonialsCarousel locale={locale} />
        </section>

        {/* 4. DEDICATED B2B ESCAPE HATCH FOR PROSPECTIVE PARTNER COMPANIES */}
        <section
          data-testid="partner-b2b-redirect-banner"
          className="border-t border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0B1220]"
        >
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-12 lg:py-16">
            <div className="rounded-2xl bg-[#070E1C] text-white p-7 sm:p-10 border border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <div className="inline-flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-[0.08em] text-[#E5C77B]">
                  <Building2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{isEs ? 'Portal Corporativo B2B' : 'Programa Corporativo B2B'}</span>
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-white leading-snug text-balance">
                  {isEs
                    ? '¿Tu empresa atiende brasileños en Chile o Brasil y quiere ser aliado oficial?'
                    : 'Sua empresa atende brasileiros no Chile ou no Brasil e quer integrar nossa rede?'}
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  {isEs
                    ? 'Separamos un espacio exclusivo para empresas y especialistas interesados en acreditarse sin cuota mensual y recibir derivaciones cualificadas.'
                    : 'Criamos um portal exclusivo para empresas e especialistas que desejam credenciar-se sem mensalidade fixa e receber indicações qualificadas.'}
                </p>
              </div>
              <button
                type="button"
                onMouseEnter={() => prefetchRouteChunk('/seja-parceiro')}
                onClick={() => onNavigate('/seja-parceiro')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg bg-[#E5C77B] hover:bg-[#F0D692] text-[#070E1C] text-sm font-bold transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
              >
                {isEs ? 'Ir al Portal de Postulación B2B' : 'Acessar Programa para Parceiros (B2B)'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>

        {/* PARTNER DETAIL MODAL */}
        {selectedPartner && (
          <div
            className="fixed inset-0 z-50 bg-[#070B12]/75 backdrop-blur-[2px] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label={selectedPartner.nome}
            onClick={(e) => {
              if (e.target === e.currentTarget) setSelectedPartner(null);
            }}
          >
            <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl">
              {(() => {
                const modalPhoto = resolvePartnerDisplayPhoto(selectedPartner);
                const modalLogo = sanitizePartnerImageUrl(selectedPartner.logoUrl);
                const ModalCatIcon = getPartnerCategoryIcon(selectedPartner.categoria);
                const modalSeals = buildPartnerValidationSeals(selectedPartner, locale);
                return (
                  <>
                    {modalPhoto.source !== 'logo' && (
                      <div className="relative h-44 w-full bg-[#070E1C] overflow-hidden">
                        <OptimizedImage
                          src={modalPhoto.url}
                          alt={selectedPartner.nome}
                          sizes="520px"
                          className="w-full h-full object-cover object-top"
                        />
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 bg-gradient-to-t from-[#0B1628] via-[#0B1628]/25 to-transparent"
                        />
                        <button
                          type="button"
                          onClick={() => setSelectedPartner(null)}
                          aria-label="Fechar detalhes"
                          className="absolute top-3 right-3 p-1.5 rounded-lg bg-[#070E1C]/80 text-slate-200 hover:text-white transition-colors"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      </div>
                    )}
                    <div className="bg-[#0B1628] text-white p-6 flex items-start justify-between gap-4">
                      <div className="flex items-start gap-3.5 min-w-0">
                        <div className="w-12 h-12 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center overflow-hidden shrink-0">
                          {modalLogo ? (
                            <OptimizedImage
                              src={modalLogo}
                              alt={selectedPartner.nome}
                              sizes="48px"
                              containerClassName="relative w-full h-full flex items-center justify-center bg-white"
                              className="max-w-full max-h-full object-contain p-1"
                            />
                          ) : (
                            <ModalCatIcon className="w-5 h-5 text-[#E5C77B]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-mono font-semibold text-[#C9A86A]">
                            {translatePartnerCategory(selectedPartner.categoria, locale)} ·{' '}
                            {translatePartnerCountry(selectedPartner.pais, locale)}
                          </p>
                          <h3 className="font-display text-xl font-bold text-white mt-1 leading-snug">
                            {selectedPartner.nome}
                          </h3>
                          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300 mt-1.5">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-[#C9A86A]" />
                              {selectedPartner.cidadeRegiao}
                            </span>
                            <span className="inline-flex items-center gap-1 font-mono tabular-nums text-white">
                              <Star className="w-3.5 h-3.5 fill-[#C9A86A] text-[#C9A86A]" />
                              {Number(selectedPartner.avaliacao || 5).toFixed(1)}/5
                            </span>
                          </div>
                        </div>
                      </div>
                      {modalPhoto.source === 'logo' && (
                        <button
                          type="button"
                          onClick={() => setSelectedPartner(null)}
                          aria-label="Fechar detalhes"
                          className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white transition-colors shrink-0"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      )}
                    </div>

                    <div className="p-6 space-y-5 text-sm">
                      <div className="flex flex-wrap gap-x-3 gap-y-1.5">
                        {modalSeals.map((seal) => (
                          <span
                            key={seal}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#8C6D14] dark:text-[#E5C77B]"
                          >
                            <BadgeCheck className="w-3.5 h-3.5 shrink-0" />
                            {seal}
                          </span>
                        ))}
                      </div>

                      <p className="text-[#4B5563] dark:text-slate-300 leading-relaxed">
                        {selectedPartner.descricaoPublica}
                      </p>

                      <div className="rounded-xl bg-[#F7F8FA] dark:bg-[#111A2B] border border-[#E5E7EB] dark:border-[#1E293B] p-4 space-y-1.5">
                        <div className="flex items-center gap-1.5 text-[11px] font-mono font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>{isEs ? 'DERIVACIÓN TRANSPARENTE' : 'INDICAÇÃO TRANSPARENTE'}</span>
                        </div>
                        <p className="text-xs text-[#4B5563] dark:text-slate-300 leading-relaxed">
                          {isEs
                            ? 'Este especialista opera de forma independiente. D&M Integra Chile realiza la recomendación y tú contratas directamente sin obligación.'
                            : 'Este profissional ou empresa atua de forma independente. A D&M realiza a indicação qualificada e você negocia e contrata diretamente.'}
                        </p>
                      </div>
                    </div>
                  </>
                );
              })()}

              <div className="px-6 pb-6">
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  {selectedPartner.whatsapp && (
                    <a
                      href={buildWhatsAppUrl(selectedPartner.whatsapp, buildReferralMessage(selectedPartner))}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B1628] dark:bg-white text-white dark:text-[#0B1628] text-xs font-semibold hover:opacity-90 transition-opacity"
                    >
                      <MessageCircle className="w-4 h-4" />
                      {isEs ? 'Contactar por WhatsApp' : 'Falar via indicação D&M'}
                    </a>
                  )}
                  {selectedPartner.whatsapp && (
                    <button
                      type="button"
                      onClick={() => handleCopyText(selectedPartner.whatsapp, 'whatsapp')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] text-xs font-medium text-[#0B1628] dark:text-slate-200 hover:border-[#0B1628] dark:hover:border-white transition-colors"
                    >
                      {copiedId === 'whatsapp' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedId === 'whatsapp' ? (isEs ? 'Copiado' : 'Copiado') : selectedPartner.whatsapp}
                    </button>
                  )}
                  {(() => {
                    const safeSiteUrl = normalizePartnerExternalUrl(selectedPartner.siteInstagram);
                    if (!safeSiteUrl) return null;
                    return (
                      <a
                        href={safeSiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] text-xs font-medium text-[#0B1628] dark:text-slate-200 hover:border-[#0B1628] dark:hover:border-white transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Website / Instagram
                      </a>
                    );
                  })()}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </MotionConfig>
  );
};
