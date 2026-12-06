import React, { Suspense, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  Briefcase,
  Building2,
  Check,
  Copy,
  ExternalLink,
  Heart,
  LayoutGrid,
  Map as MapIcon,
  MapPin,
  MessageCircle,
  Scale,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useFavoritePartners } from '../../hooks/useFavoritePartners';
import type { PartnerCategory, PartnerPublic } from '../../types/domain';
import { buildVipMultiPartnerIntroMessage } from '../../utils/attractionUpgradesEngine';
import { lazyWithRetry } from '../../utils/dynamicImportRecovery';
import { buildWhatsAppUrl } from '../../utils/formatters';
import {
  filterAndSortPublicPartners,
  isRecruitmentPartner,
  matchesPartnerMacroGroup,
  normalizePartnerExternalUrl,
  PARTNER_MACRO_GROUPS,
  sanitizePartnerImageUrl,
  translatePartnerCategory,
  translatePartnerCountry,
  type PartnerMacroGroupId,
  type PublicPartnerSort,
} from '../../utils/partnerHelpers';
import type { ClientDirectorySubTab } from '../../utils/partnerProgramConfig';
import {
  buildPartnerValidationSeals,
  filterRecruitmentPartners,
  resolvePartnerDisplayPhoto,
  type RecruitmentFocusFilter,
} from '../../utils/trustedPartnersShowcase';
import { OptimizedImage } from '../OptimizedImage';
import type { PartnerSynergyResult } from '../PartnerSynergyAnalyzer';
import { getPartnerCategoryIcon } from './PartnerCategoryIcon';

const PartnerGeolocationMap = lazyWithRetry(() =>
  import('../PartnerGeolocationMap').then((m) => ({ default: m.PartnerGeolocationMap })),
);
const PartnerSynergyAnalyzer = lazyWithRetry(() =>
  import('../PartnerSynergyAnalyzer').then((m) => ({ default: m.PartnerSynergyAnalyzer })),
);

const HR_CAREERS_IMAGE = '/src/assets/images/partners_hr_careers_chile_1795948405435.jpg';

interface AccreditedPartnersTabProps {
  subTab: ClientDirectorySubTab;
  onSubTabChange: (tab: ClientDirectorySubTab) => void;
  initialMacroGroup?: PartnerMacroGroupId | null;
  initialPartnerId?: string | null;
  onConsumeInitialPartnerId?: () => void;
  onOpenApplicationTab: (prefillArea?: PartnerCategory) => void;
}

export const AccreditedPartnersTab: React.FC<AccreditedPartnersTabProps> = ({
  subTab,
  onSubTabChange,
  initialMacroGroup,
  initialPartnerId,
  onConsumeInitialPartnerId,
  onOpenApplicationTab,
}) => {
  const { partnersPublic, empresa } = useApp();
  const { locale } = useLanguage();
  const isEs = locale === 'es-CL';

  const [directoryView, setDirectoryView] = useState<'lista' | 'mapa'>('lista');
  const [search, setSearch] = useState('');
  const [filterPais, setFilterPais] = useState<'Todos' | 'Brasil' | 'Chile' | 'Ambos'>('Todos');
  const [filterMacroGroup, setFilterMacroGroup] = useState<PartnerMacroGroupId>(initialMacroGroup || 'Todos');
  const [sortBy, setSortBy] = useState<PublicPartnerSort>('avaliacao');
  const [rhSearch, setRhSearch] = useState('');
  const [rhFocus, setRhFocus] = useState<RecruitmentFocusFilter>('todos');
  const [selectedPartner, setSelectedPartner] = useState<PartnerPublic | null>(null);
  const [compareOpen, setCompareOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [synergyResult, setSynergyResult] = useState<PartnerSynergyResult | null>(null);
  const { favoriteIds, isFavorite, toggleFavorite, removeFavorite, clearFavorites } = useFavoritePartners();

  useEffect(() => {
    if (initialMacroGroup) {
      setFilterMacroGroup(initialMacroGroup);
    }
  }, [initialMacroGroup]);

  useEffect(() => {
    if (!initialPartnerId || partnersPublic.length === 0) return;
    const match = partnersPublic.find((p) => p.id === initialPartnerId);
    if (match) {
      setSelectedPartner(match);
      onConsumeInitialPartnerId?.();
    }
  }, [initialPartnerId, partnersPublic, onConsumeInitialPartnerId]);

  useEffect(() => {
    if (!selectedPartner && !compareOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (selectedPartner) setSelectedPartner(null);
        else if (compareOpen) setCompareOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedPartner, compareOpen]);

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
        categoria: 'Todas',
        macroGroup: filterMacroGroup,
        sortBy,
      }),
    [partnersPublic, search, filterPais, filterMacroGroup, sortBy],
  );

  const hasActiveFilters = search.trim() !== '' || filterPais !== 'Todos' || filterMacroGroup !== 'Todos';

  const resetFilters = () => {
    setSearch('');
    setFilterPais('Todos');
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

  const renderPartnerCard = (partner: PartnerPublic, surfaceClass: string) => {
    const CatIcon = getPartnerCategoryIcon(partner.categoria);
    const displayPhoto = resolvePartnerDisplayPhoto(partner);
    const safeLogo = sanitizePartnerImageUrl(partner.logoUrl);
    const fav = isFavorite(partner.id);
    const synergy = synergyByPartnerId.get(partner.id);

    return (
      <article
        key={partner.id}
        className={`${surfaceClass} border border-[#E5E7EB] dark:border-[#1E293B] hover:border-[#0F3D91]/50 dark:hover:border-[#60A5FA]/50 rounded-xl overflow-hidden flex flex-col justify-between transition-all hover:shadow-[0_12px_30px_rgba(11,22,40,0.06)] dark:hover:shadow-[0_12px_30px_rgba(0,0,0,0.35)]`}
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
            <button
              type="button"
              onClick={() => toggleFavorite(partner.id)}
              aria-label={fav ? `Remover ${partner.nome} dos salvos` : `Salvar ${partner.nome}`}
              title={fav ? (isEs ? 'Quitar de tu lista' : 'Remover da lista') : isEs ? 'Guardar en tu lista' : 'Salvar na sua lista'}
              className="absolute top-2.5 right-2.5 p-2 rounded-lg bg-[#070E1C]/70 hover:bg-[#070E1C]/90 text-white transition-colors"
            >
              <Heart className={`w-4 h-4 ${fav ? 'fill-[#EF4444] text-[#EF4444]' : ''}`} />
            </button>
          </div>

          <div className="p-5 space-y-3">
            <div className="flex items-start gap-3 min-w-0">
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
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] truncate">
                  {translatePartnerCategory(partner.categoria, locale)}
                </p>
                <h3 className="font-display text-base font-bold text-[#0B1628] dark:text-white leading-snug line-clamp-2 mt-0.5">
                  {partner.nome}
                </h3>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#6B7280] dark:text-slate-400 tabular-nums">
              <span className="inline-flex items-center gap-1 text-[#0B1628] dark:text-white font-semibold">
                <Star className="w-3.5 h-3.5 fill-[#D97706] text-[#D97706] dark:fill-[#E5C77B] dark:text-[#E5C77B]" />
                {Number(partner.avaliacao || 5).toFixed(1)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 truncate max-w-[160px]">
                <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{partner.cidadeRegiao || translatePartnerCountry(partner.pais, locale)}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-[#047857] dark:text-emerald-400 font-medium">
                <BadgeCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                {isEs ? 'Verificado' : 'Verificado'}
              </span>
              {synergy && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono font-semibold text-[#0F3D91] dark:text-[#E5C77B]">
                    IA {synergy.score}%
                  </span>
                </>
              )}
            </div>

            <p className="text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed line-clamp-3">
              {partner.descricaoPublica}
            </p>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0D1422] flex items-center justify-between gap-3 text-xs">
          {partner.whatsapp ? (
            <a
              href={buildWhatsAppUrl(partner.whatsapp, buildReferralMessage(partner))}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-semibold text-[#047857] dark:text-emerald-400 hover:underline whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              {isEs ? 'Hablar por WhatsApp' : 'Falar no WhatsApp'}
            </a>
          ) : (
            <span className="text-[#6B7280] dark:text-slate-500">
              {isEs ? 'Indicación directa' : 'Indicação consultiva'}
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
  };

  return (
    <div className="space-y-0">
      {/* SINGLE CLEAN TOOLBAR (NO SECOND GIANT HEADER) */}
      <section className="border-b border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0B1220]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 flex flex-wrap items-center justify-between gap-4">
          <div
            className="flex items-center gap-5 sm:gap-7 overflow-x-auto"
            role="tablist"
            aria-label={isEs ? 'Modos de búsqueda de aliados' : 'Modos de busca de parceiros'}
          >
            {[
              {
                id: 'diretorio' as const,
                label:
                  partnersPublic.length > 0
                    ? isEs
                      ? `Todos los Aliados (${partnersPublic.length})`
                      : `Todos os Parceiros (${partnersPublic.length})`
                    : isEs
                      ? 'Todos los Aliados'
                      : 'Todos os Parceiros',
              },
              {
                id: 'rh' as const,
                label:
                  allRhPartners.length > 0
                    ? isEs
                      ? `Empleo y RR.HH. (${allRhPartners.length})`
                      : `Emprego & RH (${allRhPartners.length})`
                    : isEs
                      ? 'Empleo y RR.HH.'
                      : 'Emprego & RH',
              },
              {
                id: 'sinergia' as const,
                label: isEs ? '¿Qué aliado necesito? (IA)' : 'Qual parceiro preciso? (IA)',
                icon: Sparkles,
              },
            ].map((tab) => {
              const active = subTab === tab.id;
              const TabIcon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSubTabChange(tab.id)}
                  className={`inline-flex items-center gap-1.5 py-4 text-sm whitespace-nowrap shrink-0 border-b-2 transition-colors min-h-[48px] ${
                    active
                      ? 'border-[#0F3D91] dark:border-[#E5C77B] text-[#0B1628] dark:text-white font-semibold'
                      : 'border-transparent text-[#4B5563] dark:text-slate-400 font-medium hover:text-[#0B1628] dark:hover:text-white'
                  }`}
                >
                  {TabIcon && <TabIcon className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#E5C77B]" aria-hidden="true" />}
                  {tab.label}
                </button>
              );
            })}
          </div>

          {subTab === 'diretorio' && partnersPublic.length > 0 && (
            <div
              role="group"
              aria-label={isEs ? 'Formato de visualización' : 'Formato de visualização'}
              className="inline-flex items-center p-1 rounded-lg bg-[#F3F4F6] dark:bg-[#111C30] border border-[#E5E7EB] dark:border-[#1E293B] my-2"
            >
              <button
                type="button"
                aria-pressed={directoryView === 'lista'}
                onClick={() => setDirectoryView('lista')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  directoryView === 'lista'
                    ? 'bg-white dark:bg-[#1E293B] text-[#0B1628] dark:text-white shadow-xs'
                    : 'text-[#4B5563] dark:text-slate-400 hover:text-[#0B1628] dark:hover:text-white'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                {isEs ? 'Lista' : 'Lista'}
              </button>
              <button
                type="button"
                aria-pressed={directoryView === 'mapa'}
                onClick={() => setDirectoryView('mapa')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  directoryView === 'mapa'
                    ? 'bg-white dark:bg-[#1E293B] text-[#0B1628] dark:text-white shadow-xs'
                    : 'text-[#4B5563] dark:text-slate-400 hover:text-[#0B1628] dark:hover:text-white'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" aria-hidden="true" />
                {isEs ? 'Ver en Mapa' : 'Ver no Mapa'}
              </button>
            </div>
          )}
        </div>
      </section>

      {/* ACTIVE CLIENT VIEW CONTENT */}
      <div className="bg-white dark:bg-[#0B1220]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-8 lg:py-10 space-y-8">
          {subTab === 'diretorio' && (
            <div id="diretorio-parceiros" className="scroll-mt-24 space-y-8">
              {/* SAVED PARTNERS / VIP INTRO BAR */}
              {savedPartners.length > 0 && (
                <section
                  id="parceiros-salvos"
                  className="bg-[#F7F8FA] dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-[#0B1628] dark:text-white">
                        {isEs ? 'Tu lista guardada' : 'Sua lista de parceiros salvos'} ({savedPartners.length})
                      </h3>
                      <p className="text-xs text-[#4B5563] dark:text-slate-400 mt-0.5">
                        {isEs
                          ? 'Solicita una presentación directa de todos estos aliados en un solo mensaje por WhatsApp.'
                          : 'Peça uma apresentação VIP de todos esses parceiros em uma única mensagem no WhatsApp.'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={buildWhatsAppUrl(
                          empresa.whatsapp,
                          buildVipMultiPartnerIntroMessage(savedPartners, locale),
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B1628] dark:bg-[#E5C77B] text-white dark:text-[#0B1628] text-xs font-bold hover:opacity-90 transition-opacity whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        {isEs ? 'Pedir Presentación VIP' : 'Pedir Apresentação VIP'}
                      </a>
                      {savedPartners.length >= 2 && (
                        <button
                          type="button"
                          onClick={() => setCompareOpen(true)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#0F3D91]/40 dark:border-[#E5C77B]/45 bg-[#F0F5FF] dark:bg-[#13223A] text-xs font-semibold text-[#0F3D91] dark:text-[#E5C77B] hover:opacity-90 whitespace-nowrap cursor-pointer"
                        >
                          <Scale className="w-3.5 h-3.5" aria-hidden="true" />
                          {isEs ? 'Comparar lado a lado' : 'Comparar lado a lado'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopyText(
                            buildVipMultiPartnerIntroMessage(savedPartners, locale),
                            'vip_saved_list',
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-white dark:bg-[#151F32] text-xs font-semibold text-[#0B1628] dark:text-slate-200 hover:bg-[#F7F8FA] dark:hover:bg-[#1E293B] whitespace-nowrap"
                      >
                        {copiedId === 'vip_saved_list' ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            {isEs ? 'Copiado' : 'Copiado'}
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            {isEs ? 'Copiar lista' : 'Copiar lista'}
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={clearFavorites}
                        className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-[#6B7280] hover:text-[#B91C1C] transition-colors whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        {isEs ? 'Limpiar' : 'Limpar'}
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {savedPartners.map((partner) => (
                      <div
                        key={partner.id}
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white dark:bg-[#151F32] border border-[#E5E7EB] dark:border-[#1E293B] text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedPartner(partner)}
                          className="font-semibold text-[#0B1628] dark:text-white hover:text-[#0F3D91] dark:hover:text-[#E5C77B]"
                        >
                          {partner.nome}
                        </button>
                        <button
                          type="button"
                          onClick={() => removeFavorite(partner.id)}
                          aria-label={`Remover ${partner.nome}`}
                          className="text-[#6B7280] hover:text-[#B91C1C]"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* SINGLE UNIFIED FILTER BAR */}
              {partnersPublic.length > 0 && (
                <div className="bg-[#F7F8FA] dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-4 sm:p-5 space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                    <div className="md:col-span-6 relative">
                      <Search className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder={
                          isEs
                            ? 'Buscar por nombre, ciudad o servicio (ej.: vivienda, Santiago, traducción)...'
                            : 'Buscar por nome, cidade ou serviço (ex.: moradia, Santiago, tradução)...'
                        }
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-white dark:bg-[#151F32] text-sm text-[#0B1628] dark:text-white focus:border-[#0F3D91] focus:outline-none"
                      />
                    </div>
                    <select
                      aria-label={isEs ? 'Filtrar por país' : 'Filtrar por país'}
                      value={filterPais}
                      onChange={(e) => setFilterPais(e.target.value as typeof filterPais)}
                      className="md:col-span-3 px-3 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-white dark:bg-[#151F32] text-xs font-medium text-[#0B1628] dark:text-white"
                    >
                      <option value="Todos">{isEs ? 'Todos los países' : 'Todos os países'}</option>
                      <option value="Chile">Chile</option>
                      <option value="Brasil">Brasil</option>
                      <option value="Ambos">{isEs ? 'Brasil y Chile' : 'Brasil e Chile'}</option>
                    </select>
                    <select
                      aria-label={isEs ? 'Ordenar resultados' : 'Ordenar resultados'}
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as PublicPartnerSort)}
                      className="md:col-span-3 px-3 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-white dark:bg-[#151F32] text-xs font-medium text-[#0B1628] dark:text-white"
                    >
                      <option value="avaliacao">{isEs ? 'Ordenar: Mejor evaluados' : 'Ordenar: Melhor avaliação'}</option>
                      <option value="nome">{isEs ? 'Ordenar: Nombre A–Z' : 'Ordenar: Nome A–Z'}</option>
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E5E7EB] dark:border-[#1E293B]">
                    <div className="flex flex-wrap items-center gap-2">
                      {PARTNER_MACRO_GROUPS.map((group) => {
                        const count = macroGroupCounts.get(group.id) || 0;
                        if (group.id !== 'Todos' && count === 0) return null;
                        const active = filterMacroGroup === group.id;
                        return (
                          <button
                            key={group.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setFilterMacroGroup(group.id)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap tabular-nums ${
                              active
                                ? 'bg-[#0B1628] dark:bg-[#E5C77B] text-white dark:text-[#0B1628]'
                                : 'bg-white dark:bg-[#151F32] border border-[#E5E7EB] dark:border-[#24324A] text-[#4B5563] dark:text-slate-300 hover:text-[#0B1628] dark:hover:text-white'
                            }`}
                          >
                            {isEs ? group.labelEs : group.labelPt} ({count})
                          </button>
                        );
                      })}
                    </div>

                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={resetFilters}
                        className="text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline whitespace-nowrap"
                      >
                        {isEs ? 'Limpiar filtros' : 'Limpar filtros'}
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* DIRECTORY CONTENT: LIST OR MAP */}
              {partnersPublic.length === 0 ? (
                <div className="bg-[#F7F8FA] dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-10 text-center space-y-3">
                  <p className="text-base font-semibold text-[#0B1628] dark:text-white">
                    {isEs
                      ? 'Estamos actualizando la vitrina de aliados acreditados.'
                      : 'Estamos atualizando a vitrine de parceiros credenciados.'}
                  </p>
                  <p className="text-sm text-[#4B5563] dark:text-slate-300 max-w-lg mx-auto">
                    {isEs
                      ? 'Si necesitas una indicación inmediata de vivienda, traducción, RR.HH. o contabilidad, escríbenos por WhatsApp.'
                      : 'Precisa de indicação imediata para moradia, tradução, RH ou contabilidade? Fale direto com nossa equipe no WhatsApp.'}
                  </p>
                  <a
                    href={buildWhatsAppUrl(
                      empresa.whatsapp,
                      isEs
                        ? '¡Hola! Quisiera solicitar una indicación de aliado acreditado en Chile.'
                        : 'Olá! Gostaria de pedir a indicação de um parceiro credenciado no Chile.',
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B1628] dark:bg-[#E5C77B] text-white dark:text-[#0B1628] text-xs font-bold"
                  >
                    <MessageCircle className="w-4 h-4" />
                    {isEs ? 'Pedir indicación por WhatsApp' : 'Pedir indicação no WhatsApp'}
                  </a>
                </div>
              ) : directoryView === 'mapa' ? (
                <Suspense
                  fallback={
                    <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0D1422] p-12 text-center text-xs font-medium text-[#4B5563] dark:text-slate-300">
                      {isEs ? 'Cargando mapa interactivo en Chile...' : 'Carregando mapa interativo no Chile...'}
                    </div>
                  }
                >
                  <PartnerGeolocationMap
                    partners={filteredPartners.length > 0 ? filteredPartners : partnersPublic}
                    locale={locale}
                    externalMacroGroup={filterMacroGroup}
                    onSelectPartner={(partner) => setSelectedPartner(partner)}
                    buildReferralMessage={buildReferralMessage}
                  />
                </Suspense>
              ) : filteredPartners.length === 0 ? (
                <div className="bg-[#F7F8FA] dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-10 text-center space-y-3">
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
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs text-[#6B7280] dark:text-slate-400">
                    <span className="tabular-nums">
                      {isEs
                        ? `Mostrando ${filteredPartners.length} de ${partnersPublic.length} aliados`
                        : `Mostrando ${filteredPartners.length} de ${partnersPublic.length} parceiros`}
                    </span>
                    <span className="hidden sm:inline">
                      {isEs
                        ? 'Haz clic en el corazón para armar tu lista VIP'
                        : 'Clique no coração para montar sua lista VIP'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredPartners.map((partner) =>
                      renderPartnerCard(partner, 'bg-[#F7F8FA] dark:bg-[#0D1422]'),
                    )}
                  </div>
                </div>
              )}

              {/* SHORT TRANSPARENCY NOTE */}
              <div className="pt-4 border-t border-[#E5E7EB] dark:border-[#1E293B] flex items-start gap-2.5 text-xs text-[#4B5563] dark:text-slate-400">
                <ShieldCheck className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA] shrink-0 mt-0.5" aria-hidden="true" />
                <p className="leading-relaxed">
                  {isEs
                    ? 'Transparencia: D&M Integra Chile gestiona exclusivamente tu Visa SERMIG y RUT. Los aliados listados operan de forma independiente y negocias directamente con ellos sin costo extra.'
                    : 'Transparência: a D&M Integra Chile cuida exclusivamente do seu Visto SERMIG e RUT. Os parceiros listados atuam de forma independente e você negocia direto com eles, sem custo adicional.'}
                </p>
              </div>
            </div>
          )}

          {subTab === 'rh' && (
            <section
              id="empresas-rh-empregabilidade"
              data-testid="hr-partners-section"
              className="scroll-mt-24 rounded-2xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0D1422] overflow-hidden"
            >
              <div className="bg-[#070E1C] text-white grid grid-cols-1 lg:grid-cols-12 items-stretch border-b border-white/10">
                <div className="lg:col-span-8 p-6 sm:p-8 flex flex-col justify-between gap-5">
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-[0.08em] text-[#E5C77B]">
                      <Briefcase className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{isEs ? 'Empleo y Carrera en Chile' : 'Emprego & Carreira no Chile'}</span>
                    </div>
                    <h3 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight text-balance">
                      {isEs
                        ? 'Consultoras de RR.HH. y Recolocación Profesional'
                        : 'Empresas de RH & Recolocação Profissional'}
                    </h3>
                    <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">
                      {isEs
                        ? 'Mientras tramitamos tu Visa y RUT, estas consultoras independientes apoyan la adaptación de CV chileno, entrevistas y conexión con vacantes locales.'
                        : 'Enquanto cuidamos do seu Visto e RUT, estas empresas independentes ajudam com currículo no padrão chileno, entrevistas e conexão com vagas.'}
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
                      {isEs ? 'Pedir indicación de RR.HH.' : 'Pedir indicação de RH no WhatsApp'}
                    </a>
                    <button
                      type="button"
                      onClick={() => onOpenApplicationTab('Recrutamento / RH')}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-[#E5C77B] transition-colors whitespace-nowrap"
                    >
                      {isEs ? '¿Eres consultora de RR.HH.? Postular →' : 'É empresa de RH? Cadastrar-se →'}
                    </button>
                  </div>
                </div>

                <div className="hidden lg:block lg:col-span-4 relative">
                  <OptimizedImage
                    src={HR_CAREERS_IMAGE}
                    alt={
                      isEs
                        ? 'Asesoría de carrera y reclutamiento ejecutivo en Santiago'
                        : 'Consultoria de carreira e recrutamento executivo em Santiago'
                    }
                    sizes="34vw"
                    containerClassName="w-full h-full"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              <div className="p-5 sm:p-6 bg-white dark:bg-[#0A111E] border-b border-[#E5E7EB] dark:border-[#1E293B] space-y-4">
                <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={rhSearch}
                      onChange={(e) => setRhSearch(e.target.value)}
                      aria-label={isEs ? 'Buscar consultora de RR.HH.' : 'Buscar empresa de RH'}
                      placeholder={
                        isEs
                          ? 'Buscar por especialidad (TI, finanzas, CV, entrevistas, Santiago, remoto)...'
                          : 'Buscar por área (TI, engenharia, currículo, entrevistas, Santiago, remoto)...'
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
                      className="px-3.5 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] whitespace-nowrap"
                    >
                      {isEs ? 'Limpiar' : 'Limpar filtros'}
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
                      { id: 'todos', pt: 'Todas', es: 'Todas' },
                      { id: 'chile', pt: 'Atuação no Chile', es: 'En Chile' },
                      { id: 'binacional', pt: 'Brasil & Chile', es: 'Brasil y Chile' },
                      { id: 'curriculo', pt: 'Currículo & Entrevistas', es: 'CV y Entrevistas' },
                      { id: 'ti_remoto', pt: 'TI & Remoto', es: 'TI y Remoto' },
                      { id: 'executivo', pt: 'Executivo', es: 'Ejecutivo' },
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

              <div className="p-5 sm:p-6 space-y-6">
                {filteredRhPartners.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredRhPartners.map((partner) =>
                      renderPartnerCard(partner, 'bg-white dark:bg-[#0A111E]'),
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-[#CBD5E1] dark:border-[#24324A] bg-white dark:bg-[#0A111E] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                    <div className="space-y-1.5 max-w-2xl">
                      <p className="text-sm font-bold text-[#0B1628] dark:text-white">
                        {allRhPartners.length === 0
                          ? isEs
                            ? 'Solicita derivación personalizada a consultoras de RR.HH.'
                            : 'Solicite indicação curada de empresas de RH no Chile'
                          : isEs
                            ? 'Ninguna consultora coincide con el filtro actual.'
                            : 'Nenhuma empresa de RH encontrada para esse filtro.'}
                      </p>
                      <p className="text-xs sm:text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">
                        {allRhPartners.length === 0
                          ? isEs
                            ? 'Escríbenos por WhatsApp y te conectamos con especialistas en CV chileno, LinkedIn y procesos selectivos.'
                            : 'Fale no WhatsApp e conectamos você a especialistas em currículo chileno, LinkedIn e recolocação.'
                          : isEs
                            ? 'Limpia el filtro o prueba otro término para ver todas las opciones.'
                            : 'Limpe o filtro para ver todas as empresas de RH disponíveis.'}
                      </p>
                    </div>

                    <div className="shrink-0">
                      {allRhPartners.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => {
                            setRhSearch('');
                            setRhFocus('todos');
                          }}
                          className="px-4 py-2.5 rounded-lg bg-[#070E1C] dark:bg-white text-white dark:text-[#070E1C] text-xs font-semibold"
                        >
                          {isEs ? 'Ver todas' : 'Mostrar todas'}
                        </button>
                      ) : (
                        <a
                          href={buildWhatsAppUrl(
                            empresa.whatsapp,
                            isEs
                              ? '¡Hola! Quisiera solicitar indicación de empresas de RR.HH. aliadas en Chile.'
                              : 'Olá! Gostaria de solicitar indicação de empresas de RH parceiras no Chile.',
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#070E1C] dark:bg-[#E5C77B] text-white dark:text-[#070E1C] text-xs font-semibold hover:opacity-90 whitespace-nowrap"
                        >
                          <MessageCircle className="w-4 h-4" />
                          {isEs ? 'Pedir indicación' : 'Pedir indicação no WhatsApp'}
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}

          {subTab === 'sinergia' && (
            <section id="sinergia-ia">
              <Suspense
                fallback={
                  <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0D1422] p-10 text-center text-xs text-[#4B5563] dark:text-slate-400">
                    {isEs ? 'Cargando asistente de recomendación...' : 'Carregando assistente de recomendação...'}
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
      </div>

      {/* COMPACT B2B SWITCH BANNER */}
      <section
        data-testid="partner-b2b-redirect-banner"
        className="border-t border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#070B12]"
      >
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-10">
          <div className="rounded-2xl bg-[#070E1C] text-white p-6 sm:p-8 border border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-1.5 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-[0.08em] text-[#E5C77B]">
                <Building2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{isEs ? '¿Tienes una empresa?' : 'Tem uma empresa?'}</span>
              </div>
              <h3 className="font-display text-lg sm:text-xl font-bold text-white leading-snug">
                {isEs
                  ? 'Integra tu empresa a nuestra red oficial de aliados sin mensualidad fija'
                  : 'Cadastre sua empresa na nossa rede oficial de parceiros sem mensalidade fixa'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onOpenApplicationTab()}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#E5C77B] hover:bg-[#F0D692] text-[#070E1C] text-sm font-bold transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
            >
              {isEs ? 'Quiero ser Aliado' : 'Quero ser Parceiro'}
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
                    {copiedId === 'whatsapp' ? 'Copiado' : selectedPartner.whatsapp}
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
                <button
                  type="button"
                  onClick={() => {
                    const shareUrl = `${window.location.origin}/parceiros?parceiro=${encodeURIComponent(selectedPartner.id)}`;
                    void handleCopyText(shareUrl, `share_${selectedPartner.id}`);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] text-xs font-medium text-[#0B1628] dark:text-slate-200 hover:border-[#0B1628] dark:hover:border-white transition-colors"
                >
                  {copiedId === `share_${selectedPartner.id}` ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      {isEs ? 'Enlace copiado' : 'Link copiado'}
                    </>
                  ) : (
                    <>
                      <Share2 className="w-3.5 h-3.5" />
                      {isEs ? 'Compartir perfil' : 'Copiar link'}
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SIDE-BY-SIDE PARTNER COMPARISON MODAL */}
      {compareOpen && savedPartners.length >= 2 && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isEs ? 'Comparar aliados seleccionados' : 'Comparar parceiros selecionados'}
          className="fixed inset-0 z-50 bg-[#070E1C]/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setCompareOpen(false)}
        >
          <div
            className="w-full max-w-5xl max-h-[88vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 bg-white/95 dark:bg-[#0D1422]/95 backdrop-blur border-b border-[#E5E7EB] dark:border-[#1E293B] px-5 sm:px-6 py-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0F3D91] dark:text-[#E5C77B]">
                  {isEs ? 'Comparación rápida' : 'Comparação lado a lado'}
                </p>
                <h3 className="font-display text-lg font-bold text-[#0B1628] dark:text-white">
                  {isEs
                    ? `Comparando ${Math.min(savedPartners.length, 3)} aliados guardados`
                    : `Comparando ${Math.min(savedPartners.length, 3)} parceiros salvos`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCompareOpen(false)}
                aria-label={isEs ? 'Cerrar comparación' : 'Fechar comparação'}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
              {savedPartners.slice(0, 3).map((partner) => (
                <div
                  key={partner.id}
                  className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0A111F] p-4 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div>
                      <p className="text-[11px] font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
                        {translatePartnerCategory(partner.categoria, locale)}
                      </p>
                      <h4 className="font-display text-base font-bold text-[#0B1628] dark:text-white mt-0.5">
                        {partner.nome}
                      </h4>
                    </div>

                    <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 border-t border-slate-200 dark:border-slate-800 pt-3">
                      <p className="flex items-center justify-between">
                        <span className="text-slate-500 dark:text-slate-400">
                          {isEs ? 'Evaluación' : 'Avaliação'}
                        </span>
                        <span className="font-semibold text-[#0B1628] dark:text-white tabular-nums inline-flex items-center gap-1">
                          <Star className="w-3.5 h-3.5 fill-[#D97706] text-[#D97706] dark:fill-[#E5C77B] dark:text-[#E5C77B]" />
                          {Number(partner.avaliacao || 5).toFixed(1)}/5
                        </span>
                      </p>
                      <p className="flex items-center justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400">
                          {isEs ? 'País' : 'País'}
                        </span>
                        <span className="font-medium text-[#0B1628] dark:text-white">
                          {translatePartnerCountry(partner.pais, locale)}
                        </span>
                      </p>
                      <p className="flex items-center justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400">
                          {isEs ? 'Ciudad' : 'Cidade'}
                        </span>
                        <span className="font-medium text-[#0B1628] dark:text-white text-right truncate">
                          {partner.cidadeRegiao || 'Chile / Online'}
                        </span>
                      </p>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-200 dark:border-slate-800 pt-3">
                      {partner.descricaoPublica}
                    </p>
                  </div>

                  <div className="flex flex-col gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    {partner.whatsapp && (
                      <a
                        href={buildWhatsAppUrl(partner.whatsapp, buildReferralMessage(partner))}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B1628] dark:bg-[#E5C77B] text-white dark:text-[#070E1C] text-xs font-semibold hover:opacity-90"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        {isEs ? 'Hablar por WhatsApp' : 'Falar via indicação D&M'}
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setCompareOpen(false);
                        setSelectedPartner(partner);
                      }}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-[#0B1628] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.05]"
                    >
                      {isEs ? 'Ver perfil completo' : 'Ver perfil completo'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
