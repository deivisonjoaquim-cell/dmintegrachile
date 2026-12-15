import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Calculator,
  Compass,
  FileSearch,
  Handshake,
  MapPin,
  MessageSquareText,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useLiveExchangeRate } from '../hooks/useLiveExchangeRate';
import type { ChileCityId } from '../types/domain';
import {
  formatBrl,
  formatClp,
  formatClpCompact,
  formatUf,
  getCityProfile,
} from '../utils/chileCostOfLiving';
import {
  EXPLAINER_CATEGORY_META,
  getLocalizedEpisodeCopy,
  resolveExplainerVideos,
} from '../utils/explainerVideos';
import {
  parseLiveCurrencyQuery,
  searchChileCitiesIntelligent,
} from '../utils/interactiveIntelligenceEngine';
import {
  localizePartnerPublicDescription,
  translatePartnerCategory,
  translatePartnerCountry,
} from '../utils/partnerHelpers';
import { prefetchRouteChunk } from '../utils/routePrefetch';
import { TOOLS_CATALOG, TOOL_PILLARS } from '../utils/toolsCatalog';
import {
  normalizeToolsSharedProfile,
  readStoredToolsSharedProfile,
  saveStoredToolsSharedProfile,
} from '../utils/toolsSharedProfile';

interface PublicQuickSearchModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (path: string) => void;
  onAskCopilot?: (question: string) => void;
}

interface SearchItem {
  id: string;
  group: 'cidade' | 'ferramenta' | 'pagina' | 'parceiro' | 'video';
  title: string;
  subtitle: string;
  meta: string;
  path: string;
  keywords: string;
  cityId?: ChileCityId;
}

const TOOL_EXTRA_KEYWORDS: Record<string, string> = {
  quiz_visto: 'visto mercosul trabalho estudante aposentado rentista digital nomade comparar subcategoria',
  radar_risco: 'rejeicao sermig ley 21325 auditoria risco antecedentes passaporte parecer pdf',
  embarque: 'cronograma calendario reverso passagem embarque rut pdi 60 dias certidoes',
  checklist: 'documentos taxas oficiais apostila haia traducao juramentada cartorio custos',
  mapa_chile: 'mapa 27 cidades 16 regioes santiago vina del mar valparaiso arica iquique calama atacama antofagasta copiapo la serena chillan concepcion los angeles temuco pucon villarrica valdivia osorno puerto varas puerto montt castro chiloe coyhaique puerto natales punta arenas clima',
  cidades: 'cidade ideal orcamento estilo de vida familia praia cordilheira osorno valdivia pucon chillan puerto montt chiloe coyhaique arica',
  capital_total: 'capital total custo familiar aluguel caucao fonasa isapre plano saude reserva mudanca cambio',
  renda: 'poder de compra salario clp brl cambio peso chileno imposto renda',
  residencia_fiscal: 'imposto receita federal sii saida definitiva 183 dias bitributacao dl 824 isencao 3 anos tributario',
};

function normalizeSearch(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export const PublicQuickSearchModal: React.FC<PublicQuickSearchModalProps> = ({
  open,
  onClose,
  onNavigate,
  onAskCopilot,
}) => {
  const { diagnosticCache, partnersPublic, siteContent } = useApp();
  const { locale, isEsCL, pickLocale } = useLanguage();
  const { rate } = useLiveExchangeRate({ autoRefreshMs: 5 * 60 * 1000 });
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [sharedProfile, setSharedProfile] = useState(() => readStoredToolsSharedProfile());
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const quickTopics = pickLocale({
    'pt-BR': ['Osorno', 'R$ 9.500', 'Mercosul', 'Custo familiar', 'Impostos', 'Patagônia'],
    'es-CL': ['Osorno', '25 UF', 'Mercosur', 'Costo familiar', 'Impuestos', 'Patagonia'],
    'en-US': ['Osorno', 'US$ 2500', 'Mercosur', 'Family cost', 'Taxes', 'Patagonia'],
    'fr-FR': ['Osorno', '25 UF', 'Mercosur', 'Coût familial', 'Impôts', 'Patagonie'],
    'it-IT': ['Osorno', '25 UF', 'Mercosur', 'Costo familiare', 'Tasse', 'Patagonia'],
  });

  const activeDraft =
    diagnosticCache.draft && diagnosticCache.draft.completionPct > 0
      ? diagnosticCache.draft
      : null;

  const liveRatesSnapshot = useMemo(
    () => ({
      brlToClp: rate.brlToClp,
      ufClp: rate.ufClp,
      usdToClp: rate.usdClp,
      usdToBrl: rate.usdBrl,
    }),
    [rate.brlToClp, rate.ufClp, rate.usdClp, rate.usdBrl],
  );

  const currencyAnswer = useMemo(
    () => parseLiveCurrencyQuery(query, liveRatesSnapshot, sharedProfile.household),
    [query, liveRatesSnapshot, sharedProfile.household],
  );

  const cityHits = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed || currencyAnswer) return [];
    return searchChileCitiesIntelligent(trimmed, sharedProfile.household, liveRatesSnapshot, 6);
  }, [query, currencyAnswer, sharedProfile.household, liveRatesSnapshot]);

  const activeCityProfile = useMemo(
    () => getCityProfile(sharedProfile.cityId),
    [sharedProfile.cityId],
  );

  const items = useMemo<SearchItem[]>(() => {
    const pillarLabelById = new Map(
      TOOL_PILLARS.map((p) => [p.id, isEsCL ? p.labelEs : p.labelPt]),
    );

    const toolItems: SearchItem[] = TOOLS_CATALOG.map((tool) => ({
      id: `tool_${tool.id}`,
      group: 'ferramenta',
      title: isEsCL ? tool.labelEs : tool.labelPt,
      subtitle: isEsCL ? tool.shortDescEs : tool.shortDescPt,
      meta: `${tool.num} · ${pillarLabelById.get(tool.pillarId) || ''}`,
      path: `/ferramentas?tool=${tool.id}`,
      keywords: `${tool.labelPt} ${tool.labelEs} ${tool.shortDescPt} ${TOOL_EXTRA_KEYWORDS[tool.id] || ''}`,
    }));

    const pageItems: SearchItem[] = [
      {
        id: 'page_diagnostico',
        group: 'pagina',
        title: pickLocale({
          'pt-BR': 'Diagnóstico Migratório Gratuito',
          'es-CL': 'Diagnóstico Migratorio Gratuito',
          'en-US': 'Free Immigration Assessment',
          'fr-FR': 'Diagnostic Migratoire Gratuit',
          'it-IT': 'Diagnosi Migratoria Gratuita',
        }),
        subtitle: pickLocale({
          'pt-BR': 'Avaliação completa de visto SERMIG, viabilidade e plano de ação em 2 minutos',
          'es-CL': 'Evaluación completa de visa SERMIG, viabilidad y hoja de ruta en 2 minutos',
          'en-US': 'Full SERMIG visa feasibility check and roadmap in 2 minutes',
          'fr-FR': 'Évaluation complète de visa SERMIG, faisabilité et feuille de route en 2 minutes',
          'it-IT': 'Valutazione completa del visto SERMIG, fattibilità e piano in 2 minuti',
        }),
        meta: pickLocale({
          'pt-BR': 'Avaliação oficial',
          'es-CL': 'Evaluación oficial',
          'en-US': 'Official assessment',
          'fr-FR': 'Évaluation officielle',
          'it-IT': 'Valutazione ufficiale',
        }),
        path: '/diagnostico',
        keywords:
          'diagnostico avaliacao triagem visto mercosul sermig gratuito formulario familia assessment visa free diagnostic',
      },
      {
        id: 'page_ferramentas',
        group: 'pagina',
        title: pickLocale({
          'pt-BR': 'Central das 9 Ferramentas Gratuitas',
          'es-CL': 'Hub de 9 Herramientas Gratuitas',
          'en-US': 'Hub of 9 Free Tools',
          'fr-FR': 'Hub des 9 Outils Gratuits',
          'it-IT': 'Hub dei 9 Strumenti Gratuiti',
        }),
        subtitle: pickLocale({
          'pt-BR': 'Simuladores de visto, custo familiar, impostos, mapa de 27 cidades e câmbio ao vivo',
          'es-CL': 'Simuladores de visa, costo familiar, impuestos, mapa de 27 ciudades y cambio en vivo',
          'en-US': 'Visa, family cost, taxes, 27-city map, and live exchange rate calculators',
          'fr-FR': 'Simulateurs de visa, coût familial, impôts, carte 27 villes et taux en direct',
          'it-IT': 'Simulatori di visto, costo familiare, tasse, mappa 27 città e cambio in tempo reale',
        }),
        meta: pickLocale({
          'pt-BR': '9 simuladores',
          'es-CL': '9 simuladores',
          'en-US': '9 simulators',
          'fr-FR': '9 simulateurs',
          'it-IT': '9 simulatori',
        }),
        path: '/ferramentas',
        keywords:
          'ferramentas simuladores calculadoras gratis cambio clp brl tools family cost taxes map cout familial impots carte tasse mappa',
      },
      {
        id: 'page_acompanhar',
        group: 'pagina',
        title: pickLocale({
          'pt-BR': 'Portal do Cliente',
          'es-CL': 'Portal del Cliente',
          'en-US': 'Client Portal',
          'fr-FR': 'Portail Client',
          'it-IT': 'Portale Clienti',
        }),
        subtitle: pickLocale({
          'pt-BR': 'Documentos, guia de cartório, primeiros 90 dias e elegibilidade à Residência Definitiva',
          'es-CL': 'Documentos, guía de notaría, primeros 90 días y elegibilidad a Residencia Definitiva',
          'en-US': 'Documents, notary guide, first 90 days, and Permanent Residency eligibility',
          'fr-FR': 'Documents, guide notarial, 90 premiers jours et éligibilité à la Résidence Permanente',
          'it-IT': 'Documenti, guida notarile, primi 90 giorni ed eleggibilità alla Residenza Definitiva',
        }),
        meta: pickLocale({
          'pt-BR': 'Área do cliente',
          'es-CL': 'Área del cliente',
          'en-US': 'Client area',
          'fr-FR': 'Espace client',
          'it-IT': 'Area clienti',
        }),
        path: '/acompanhar',
        keywords: 'portal cliente acompanhar processo codigo acesso documentos rut pdi definitiva client area',
      },
      {
        id: 'page_parceiros',
        group: 'pagina',
        title: pickLocale({
          'pt-BR': 'Diretório de Parceiros Brasil–Chile',
          'es-CL': 'Red de Aliados en Chile y Brasil',
          'en-US': 'Brazil–Chile Partner Directory',
          'fr-FR': 'Réseau de Partenaires Brésil–Chili',
          'it-IT': 'Rete di Partner Brasile–Cile',
        }),
        subtitle: pickLocale({
          'pt-BR': 'Imobiliárias, contabilidade fiscal, tradutores juramentados e serviços curados',
          'es-CL': 'Inmobiliarias, contabilidad fiscal, traductores juramentados y servicios verificados',
          'en-US': 'Real estate, tax accounting, sworn translators, and vetted services',
          'fr-FR': 'Immobilier, comptabilité fiscale, traducteurs assermentés et services vérifiés',
          'it-IT': 'Immobiliare, contabilità fiscale, traduttori giurati e servizi verificati',
        }),
        meta: pickLocale({
          'pt-BR': 'Rede verificada',
          'es-CL': 'Red curada',
          'en-US': 'Verified network',
          'fr-FR': 'Réseau vérifié',
          'it-IT': 'Rete verificata',
        }),
        path: '/parceiros',
        keywords:
          'parceiros imobiliaria contador tradutor juramentado mudanca cambio banco real estate immobilier immobiliare partners',
      },
      {
        id: 'page_videos',
        group: 'pagina',
        title: pickLocale({
          'pt-BR': 'Guias em Vídeo',
          'es-CL': 'Guías en Video',
          'en-US': 'Video Guides',
          'fr-FR': 'Guides Vidéo',
          'it-IT': 'Guide Video',
        }),
        subtitle: pickLocale({
          'pt-BR': 'Explicações práticas sobre Mercosul, SERMIG, PDI, RUT e mudança para o Chile',
          'es-CL': 'Explicaciones prácticas sobre Mercosur, SERMIG, PDI, RUT y planificación',
          'en-US': 'Practical guides on Mercosur, SERMIG, PDI, RUT, and moving to Chile',
          'fr-FR': 'Guides pratiques sur Mercosur, SERMIG, PDI, RUT et installation au Chili',
          'it-IT': 'Guide pratiche su Mercosur, SERMIG, PDI, RUT e trasferimento in Cile',
        }),
        meta: pickLocale({
          'pt-BR': 'Conteúdo',
          'es-CL': 'Contenido',
          'en-US': 'Content',
          'fr-FR': 'Contenu',
          'it-IT': 'Contenuti',
        }),
        path: '/videos',
        keywords: 'videos youtube aulas guias explicacao visto rut pdi',
      },
      {
        id: 'page_quem_somos',
        group: 'pagina',
        title: pickLocale({
          'pt-BR': 'Quem Somos & Metodologia',
          'es-CL': 'Quiénes Somos y Metodología',
          'en-US': 'About Us & Methodology',
          'fr-FR': 'À Propos & Méthodologie',
          'it-IT': 'Chi Siamo & Metodologia',
        }),
        subtitle: pickLocale({
          'pt-BR': 'Conheça nossa consultoria especializada em imigração sob a Ley 21.325',
          'es-CL': 'Conoce nuestra asesoría jurídica transparente bajo la Ley 21.325',
          'en-US': 'Meet our specialized immigration consultancy under Law 21.325',
          'fr-FR': 'Découvrez notre cabinet spécialisé en immigration selon la Loi 21.325',
          'it-IT': 'Scopri la nostra consulenza specializzata in immigrazione ai sensi della Legge 21.325',
        }),
        meta: pickLocale({
          'pt-BR': 'Institucional',
          'es-CL': 'Institucional',
          'en-US': 'Institutional',
          'fr-FR': 'Institutionnel',
          'it-IT': 'Istituzionale',
        }),
        path: '/quem-somos',
        keywords: 'quem somos empresa equipe metodologia ley 21325 historia contato about us a propos chi siamo',
      },
      {
        id: 'page_seja_parceiro',
        group: 'pagina',
        title: pickLocale({
          'pt-BR': 'Seja um Parceiro B2B',
          'es-CL': 'Quiero ser Aliado B2B',
          'en-US': 'Become a B2B Partner',
          'fr-FR': 'Devenir Partenaire B2B',
          'it-IT': 'Diventa Partner B2B',
        }),
        subtitle: pickLocale({
          'pt-BR': 'Cadastre sua empresa na rede de indicações da D&M Integra Chile',
          'es-CL': 'Postula tu empresa para atender brasileños en traslado a Chile',
          'en-US': 'Apply to join the D&M Integra Chile referral network',
          'fr-FR': 'Inscrivez votre entreprise au réseau de recommandations D&M Integra Chile',
          'it-IT': 'Candida la tua azienda alla rete di referral D&M Integra Chile',
        }),
        meta: 'B2B',
        path: '/seja-parceiro',
        keywords: 'seja parceiro b2b candidatura parceria comercial become partner',
      },
    ];

    const partnerItems: SearchItem[] = partnersPublic.map((p) => {
      const catLabel = translatePartnerCategory(p.categoria, locale);
      const countryLabel = translatePartnerCountry(p.pais, locale);
      const localizedDesc = localizePartnerPublicDescription(p.descricaoPublica, p.nome, locale);
      return {
        id: `partner_${p.id}`,
        group: 'parceiro',
        title: p.nome,
        subtitle: localizedDesc || `${catLabel} · ${p.cidadeRegiao || countryLabel}`,
        meta: `${catLabel} · ${p.cidadeRegiao || countryLabel}`,
        path: `/parceiros?parceiro=${encodeURIComponent(p.id)}`,
        keywords: `${p.nome} ${p.categoria} ${catLabel} ${p.pais} ${p.cidadeRegiao || ''} ${localizedDesc} parceiro aliado`,
      };
    });

    const videoItems: SearchItem[] = resolveExplainerVideos(siteContent, {
      includeDrafts: false,
    }).map((ep) => {
      const copy = getLocalizedEpisodeCopy(ep, locale);
      const cat = EXPLAINER_CATEGORY_META[ep.categoria];
      return {
        id: `video_${ep.id}`,
        group: 'video',
        title: copy.titulo,
        subtitle: copy.resumo,
        meta: `EP. ${String(ep.ordem).padStart(2, '0')} · ${isEsCL ? cat.es : cat.pt}`,
        path: `/videos?ep=${encodeURIComponent(ep.slug)}`,
        keywords: `${copy.titulo} ${copy.resumo} ${cat.pt} ${cat.es} video guia episodio`,
      };
    });

    const draftResumeItem: SearchItem[] = activeDraft
      ? [
          {
            id: 'resume_diagnostico_draft',
            group: 'pagina',
            title: pickLocale({
              'pt-BR': `Retomar meu diagnóstico (Etapa ${activeDraft.step} de 6)`,
              'es-CL': `Retomar mi diagnóstico (Paso ${activeDraft.step} de 6)`,
              'en-US': `Resume my assessment (Step ${activeDraft.step} of 6)`,
              'fr-FR': `Reprendre mon diagnostic (Étape ${activeDraft.step} sur 6)`,
              'it-IT': `Riprendi la diagnosi (Fase ${activeDraft.step} di 6)`,
            }),
            subtitle: pickLocale({
              'pt-BR': `${activeDraft.completionPct}% preenchido · Continue exatamente de onde parou`,
              'es-CL': `${activeDraft.completionPct}% completado · Continúa exactamente donde lo dejaste`,
              'en-US': `${activeDraft.completionPct}% completed · Pick up right where you left off`,
              'fr-FR': `${activeDraft.completionPct}% rempli · Reprenez exactement où vous vous êtes arrêté`,
              'it-IT': `${activeDraft.completionPct}% completato · Continua esattamente da dove hai lasciato`,
            }),
            meta: pickLocale({
              'pt-BR': 'Rascunho salvo',
              'es-CL': 'Borrador guardado',
              'en-US': 'Saved draft',
              'fr-FR': 'Brouillon enregistré',
              'it-IT': 'Bozza salvata',
            }),
            path: '/diagnostico',
            keywords: 'retomar continuar rascunho diagnostico salvo andamento visto resume draft',
          },
        ]
      : [];

    return [
      ...draftResumeItem,
      ...pageItems.slice(0, 1),
      ...toolItems,
      ...pageItems.slice(1),
      ...partnerItems,
      ...videoItems,
    ];
  }, [isEsCL, locale, pickLocale, activeDraft, partnersPublic, siteContent]);

  const filtered = useMemo<SearchItem[]>(() => {
    const q = normalizeSearch(query.trim());
    if (!q) {
      const core = items.filter((item) => item.group === 'pagina' || item.group === 'ferramenta');
      const featuredPartners = items.filter((item) => item.group === 'parceiro').slice(0, 3);
      return [...core, ...featuredPartners];
    }

    const citySearchItems: SearchItem[] = cityHits.map((hit) => ({
      id: `city_${hit.city.id}`,
      group: 'cidade',
      cityId: hit.city.id,
      title: hit.city.name,
      subtitle: `${formatBrl(hit.monthlyBrl)}/mês · ≈ ${formatClpCompact(hit.monthlyClp)} (${formatUf(hit.monthlyUf)})`,
      meta: `${hit.city.region} · ${hit.city.shortTag}`,
      path: `/ferramentas?tool=mapa_chile&city=${hit.city.id}`,
      keywords: `${hit.city.name} ${hit.city.region} ${hit.city.shortTag}`,
    }));

    const tokens = q.split(/\s+/).filter(Boolean);
    const staticMatches = items.filter((item) => {
      const haystack = normalizeSearch(`${item.title} ${item.subtitle} ${item.meta} ${item.keywords}`);
      return tokens.every((tok) => haystack.includes(tok));
    });

    return [...citySearchItems, ...staticMatches];
  }, [items, query, cityHits]);

  const canAskCopilot = Boolean(
    onAskCopilot &&
      !currencyAnswer &&
      query.trim().length >= 6 &&
      (query.includes('?') ||
        filtered.length === 0 ||
        /\b(compar|vs|versus|posso|preciso|quanto|visto|mercosul|sermig|imposto|barat|melhor)\b/i.test(
          normalizeSearch(query),
        )),
  );

  useEffect(() => {
    if (!open) return;
    setSharedProfile(readStoredToolsSharedProfile());
    setQuery('');
    setSelectedIndex(0);
    const id = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => window.clearTimeout(id);
  }, [open]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open || !listRef.current) return;
    const activeButton = listRef.current.querySelector<HTMLButtonElement>(
      `[data-search-idx="${selectedIndex}"]`,
    );
    activeButton?.scrollIntoView({ block: 'nearest' });
  }, [open, selectedIndex]);

  const navigateToCity = (cityId: ChileCityId, toolId: 'mapa_chile' | 'capital_total' = 'mapa_chile') => {
    const nextProfile = normalizeToolsSharedProfile({ cityId }, readStoredToolsSharedProfile());
    saveStoredToolsSharedProfile(nextProfile);
    onClose();
    onNavigate(`/ferramentas?tool=${toolId}&city=${cityId}`);
  };

  const handleSelect = (item: SearchItem) => {
    if (item.cityId) {
      const nextProfile = normalizeToolsSharedProfile({ cityId: item.cityId }, readStoredToolsSharedProfile());
      saveStoredToolsSharedProfile(nextProfile);
    }
    onClose();
    onNavigate(item.path);
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0,
        );
      } else if (e.key === 'Enter') {
        if (filtered[selectedIndex]) {
          e.preventDefault();
          const chosen = filtered[selectedIndex];
          if (chosen.cityId) {
            const nextProfile = normalizeToolsSharedProfile(
              { cityId: chosen.cityId },
              readStoredToolsSharedProfile(),
            );
            saveStoredToolsSharedProfile(nextProfile);
          }
          onClose();
          onNavigate(chosen.path);
        } else if (canAskCopilot && onAskCopilot && query.trim()) {
          e.preventDefault();
          const qText = query.trim();
          onClose();
          onAskCopilot(qText);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, filtered, selectedIndex, onClose, onNavigate, canAskCopilot, onAskCopilot, query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#071422]/75 backdrop-blur-sm flex items-start justify-center p-4 sm:pt-14"
      role="dialog"
      aria-modal="true"
      aria-label={pickLocale({
        'pt-BR': 'Busca inteligente de cidades, câmbio, ferramentas e páginas',
        'es-CL': 'Búsqueda inteligente de ciudades, cambio, herramientas y páginas',
        'en-US': 'Smart search for cities, currency, tools, and pages',
        'fr-FR': 'Recherche intelligente de villes, devises, outils et pages',
        'it-IT': 'Ricerca intelligente di città, cambio, strumenti e pagine',
      })}
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-[#0D1422] border border-[#E5DFD2] dark:border-[#1E2E47] rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Barra de busca inteligente */}
        <div className="flex items-center gap-3 px-4 sm:px-5 py-3.5 border-b border-[#ECE6DA] dark:border-[#1E2E47]">
          <Search className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA] shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={pickLocale({
              'pt-BR': 'Busque 27 cidades (ex: Osorno), converta valores (R$ 9.500, 25 UF) ou pergunte...',
              'es-CL': 'Busca 27 ciudades (ej: Osorno), convierte montos (25 UF, R$ 9.500) o pregunta...',
              'en-US': 'Search 27 cities (e.g. Osorno), convert currency (US$ 2500, 25 UF), or ask...',
              'fr-FR': 'Cherchez 27 villes (ex. Osorno), convertissez (25 UF) ou posez une question...',
              'it-IT': 'Cerca 27 città (es. Osorno), converti valute (25 UF) o fai una domanda...',
            })}
            className="flex-1 bg-transparent text-sm text-[#0B1F33] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label={pickLocale({
              'pt-BR': 'Fechar busca',
              'es-CL': 'Cerrar búsqueda',
              'en-US': 'Close search',
              'fr-FR': 'Fermer la recherche',
              'it-IT': 'Chiudi ricerca',
            })}
            className="p-1.5 rounded-lg text-slate-400 hover:text-[#0B1F33] dark:hover:text-white hover:bg-[#F1F4F8] dark:hover:bg-[#162238] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Atalhos rápidos + cidade sincronizada quando busca vazia */}
        {!query.trim() && (
          <div className="px-4 sm:px-5 py-2.5 bg-[#FAF9F6] dark:bg-[#0A101D] border-b border-[#ECE6DA] dark:border-[#1E2E47] space-y-2">
            <div className="flex items-center gap-1.5 overflow-x-auto">
              <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 whitespace-nowrap shrink-0 mr-1">
                {pickLocale({
                  'pt-BR': 'Experimente:',
                  'es-CL': 'Prueba:',
                  'en-US': 'Try:',
                  'fr-FR': 'Essayez :',
                  'it-IT': 'Prova:',
                })}
              </span>
              {quickTopics.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => setQuery(topic)}
                  className="px-2.5 py-1 rounded-md border border-[#E5DFD2] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] hover:border-[#0F3D91]/40 dark:hover:border-[#60A5FA]/40 text-[11px] font-medium text-[#0B1F33] dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {topic}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
              <span className="truncate">
                {pickLocale({
                  'pt-BR': 'Cidade ativa no seu plano:',
                  'es-CL': 'Ciudad activa en tu plan:',
                  'en-US': 'Active city in your plan:',
                  'fr-FR': 'Ville active dans votre plan :',
                  'it-IT': 'Città attiva nel tuo piano:',
                })}{' '}
                <strong className="text-[#0B1F33] dark:text-slate-200 font-semibold">
                  {activeCityProfile.shortName}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => navigateToCity(activeCityProfile.id, 'mapa_chile')}
                className="inline-flex items-center gap-1 font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                {pickLocale({
                  'pt-BR': 'Abrir no mapa',
                  'es-CL': 'Abrir en mapa',
                  'en-US': 'Open on map',
                  'fr-FR': 'Ouvrir sur la carte',
                  'it-IT': 'Apri sulla mappa',
                })}
                <ArrowRight className="w-3 h-3" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Conversão instantânea de câmbio / orçamento ao vivo */}
        {currencyAnswer && (
          <div
            data-testid="quicksearch-currency-card"
            className="px-4 sm:px-5 py-4 bg-[#F7F9FC] dark:bg-[#0A1324] border-b border-[#E5DFD2] dark:border-[#1E2E47] space-y-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#0F3D91] dark:text-[#E5C77B]">
                  <Calculator className="w-3 h-3" aria-hidden="true" />
                  {pickLocale({
                    'pt-BR': 'Conversão ao Vivo · CLP / BRL / UF / USD',
                    'es-CL': 'Conversión en Vivo · CLP / BRL / UF / USD',
                    'en-US': 'Live Conversion · CLP / BRL / UF / USD',
                    'fr-FR': 'Conversion en Direct · CLP / BRL / UF / USD',
                    'it-IT': 'Conversione in Diretta · CLP / BRL / UF / USD',
                  })}
                </p>
                <p className="font-mono text-sm sm:text-base font-bold text-[#0B1628] dark:text-white tabular-nums mt-1">
                  {currencyAnswer.headline}
                </p>
                <p className="font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums mt-0.5">
                  {currencyAnswer.subline}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const nextProfile = normalizeToolsSharedProfile(
                    { monthlyIncomeBrl: Math.round(currencyAnswer.brl) },
                    readStoredToolsSharedProfile(),
                  );
                  saveStoredToolsSharedProfile(nextProfile);
                  onClose();
                  onNavigate('/ferramentas?tool=renda');
                }}
                className="px-3 py-1.5 rounded-lg bg-[#0B1628] dark:bg-[#E5C77B] text-white dark:text-[#070E1C] text-[11px] font-semibold hover:opacity-95 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
              >
                {pickLocale({
                  'pt-BR': 'Simular renda',
                  'es-CL': 'Simular ingreso',
                  'en-US': 'Simulate income',
                  'fr-FR': 'Simuler revenu',
                  'it-IT': 'Simula reddito',
                })}
              </button>
            </div>

            {currencyAnswer.affordableCities.length > 0 && (
              <div className="pt-2 border-t border-[#E5DFD2] dark:border-[#1E2E47] space-y-1.5">
                <p className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  {pickLocale({
                    'pt-BR': `Cidades do Chile compatíveis com ${formatBrl(currencyAnswer.brl)}/mês (clique para abrir):`,
                    'es-CL': `Ciudades de Chile compatibles con ${formatClp(currencyAnswer.clp)}/mes (clic para abrir):`,
                    'en-US': `Chilean cities within ${formatBrl(currencyAnswer.brl)}/mo (click to inspect):`,
                    'fr-FR': `Villes du Chili compatibles avec ${formatBrl(currencyAnswer.brl)}/mois :`,
                    'it-IT': `Città del Cile compatibili con ${formatBrl(currencyAnswer.brl)}/mese:`,
                  })}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {currencyAnswer.affordableCities.map(({ city, monthlyBrl, surplusBrl }) => (
                    <button
                      key={city.id}
                      type="button"
                      onClick={() => navigateToCity(city.id, 'mapa_chile')}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-[#E5DFD2] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] hover:border-[#0F3D91]/50 dark:hover:border-[#E5C77B]/50 text-left transition-colors cursor-pointer"
                    >
                      <span className="text-xs font-semibold text-[#0B1628] dark:text-white truncate">
                        {city.shortName}
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-emerald-700 dark:text-emerald-400 whitespace-nowrap shrink-0">
                        {formatBrl(monthlyBrl)} (+{formatBrl(surplusBrl)})
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Atalho direto para o Assistente Inteligente D&M */}
        {canAskCopilot && onAskCopilot && (
          <div className="px-4 sm:px-5 py-2.5 bg-[#0B1628] dark:bg-[#111D35] text-white border-b border-[#1E2E47] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <MessageSquareText className="w-4 h-4 text-[#E5C77B] shrink-0" aria-hidden="true" />
              <p className="text-xs text-slate-200 truncate">
                {pickLocale({
                  'pt-BR': 'Perguntar ao Assistente Inteligente D&M:',
                  'es-CL': 'Preguntar al Asistente Inteligente D&M:',
                  'en-US': 'Ask the D&M Smart Assistant:',
                  'fr-FR': 'Demander à l’Assistant Intelligent D&M :',
                  'it-IT': 'Chiedi all’Assistente Intelligente D&M:',
                })}{' '}
                <strong className="text-white">“{query.trim()}”</strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const qText = query.trim();
                onClose();
                onAskCopilot(qText);
              }}
              className="px-3 py-1.5 rounded-md bg-[#E5C77B] hover:bg-[#F0D692] text-[#070E1C] text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              {pickLocale({
                'pt-BR': 'Perguntar agora',
                'es-CL': 'Preguntar ahora',
                'en-US': 'Ask now',
                'fr-FR': 'Demander',
                'it-IT': 'Chiedi ora',
              })}
            </button>
          </div>
        )}

        {/* Lista de resultados */}
        {(filtered.length > 0 || !currencyAnswer) && (
          <div
            ref={listRef}
            className="max-h-[54vh] overflow-y-auto divide-y divide-[#F1EDE4] dark:divide-[#17253B]"
          >
            {filtered.length === 0 ? (
              <div className="py-10 px-6 text-center space-y-3">
                <FileSearch className="w-7 h-7 text-slate-400 mx-auto" aria-hidden="true" />
                <p className="text-sm font-semibold text-[#0B1F33] dark:text-slate-100">
                  {pickLocale({
                    'pt-BR': 'Nenhum atalho exato encontrado',
                    'es-CL': 'Sin accesos directos exactos',
                    'en-US': 'No direct shortcut found',
                    'fr-FR': 'Aucun raccourci exact trouvé',
                    'it-IT': 'Nessuna scorciatoia esatta trovata',
                  })}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {pickLocale({
                    'pt-BR': 'Tente cidades (ex: "Osorno", "Valdivia", "Chiloé"), valores ("R$ 9.500", "25 UF") ou consulte o Assistente Inteligente.',
                    'es-CL': 'Prueba ciudades (ej. "Osorno", "Valdivia"), montos ("25 UF") o consulta al Asistente Inteligente.',
                    'en-US': 'Try cities ("Osorno", "Valdivia"), amounts ("US$ 2500"), or ask the Smart Assistant.',
                    'fr-FR': 'Essayez une ville ("Osorno", "Valdivia"), un montant ("25 UF") ou l’Assistant Intelligent.',
                    'it-IT': 'Prova una città ("Osorno", "Valdivia"), un importo ("25 UF") o l’Assistente Intelligente.',
                  })}
                </p>
              </div>
            ) : (
            filtered.map((item, idx) => {
              const active = idx === selectedIndex;
              const Icon =
                item.id === 'resume_diagnostico_draft'
                  ? RotateCcw
                  : item.group === 'cidade'
                    ? MapPin
                    : item.group === 'parceiro'
                      ? Handshake
                      : item.group === 'video'
                        ? Play
                        : item.group === 'ferramenta'
                          ? Wrench
                          : item.id === 'page_diagnostico'
                            ? Sparkles
                            : Compass;
              const groupLabel =
                item.group === 'cidade'
                  ? `${pickLocale({
                      'pt-BR': 'Cidade do Chile (27 localidades)',
                      'es-CL': 'Ciudad de Chile (27 localidades)',
                      'en-US': 'Chilean city (27 localities)',
                      'fr-FR': 'Ville du Chili (27 localités)',
                      'it-IT': 'Città del Cile (27 località)',
                    })} · ${item.meta}`
                  : item.group === 'parceiro'
                    ? `${pickLocale({
                        'pt-BR': 'Parceiro credenciado',
                        'es-CL': 'Aliado acreditado',
                        'en-US': 'Verified partner',
                        'fr-FR': 'Partenaire vérifié',
                        'it-IT': 'Partner verificato',
                      })} · ${item.meta}`
                    : item.group === 'video'
                      ? `${pickLocale({
                          'pt-BR': 'Guia em vídeo',
                          'es-CL': 'Guía en video',
                          'en-US': 'Video guide',
                          'fr-FR': 'Guide vidéo',
                          'it-IT': 'Guida video',
                        })} · ${item.meta}`
                      : item.group === 'ferramenta'
                        ? `${pickLocale({
                            'pt-BR': 'Ferramenta',
                            'es-CL': 'Herramienta',
                            'en-US': 'Tool',
                            'fr-FR': 'Outil',
                            'it-IT': 'Strumento',
                          })} ${item.meta}`
                        : `${pickLocale({
                            'pt-BR': 'Página',
                            'es-CL': 'Página',
                            'en-US': 'Page',
                            'fr-FR': 'Page',
                            'it-IT': 'Pagina',
                          })} · ${item.meta}`;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-search-idx={idx}
                  onMouseEnter={() => {
                    setSelectedIndex(idx);
                    prefetchRouteChunk(item.path.split('?')[0]);
                  }}
                  onClick={() => handleSelect(item)}
                  className={`w-full text-left px-4 sm:px-5 py-3 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#F5F7FA] dark:bg-[#132036]'
                      : 'hover:bg-[#FAF9F6] dark:hover:bg-[#101A2B]'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={`mt-0.5 w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${
                        item.group === 'cidade'
                          ? 'border-[#C9A86A]/45 bg-[#FAF6EC] dark:bg-[#1A1610] text-[#8C6D14] dark:text-[#E5C77B]'
                          : active
                            ? 'border-[#0F3D91]/30 dark:border-[#60A5FA]/40 bg-white dark:bg-[#0B1628] text-[#0F3D91] dark:text-[#60A5FA]'
                            : 'border-[#E5DFD2] dark:border-[#1E2E47] bg-[#FAF9F6] dark:bg-[#0B1628] text-[#4A5A6D] dark:text-slate-400'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0B1F33] dark:text-slate-100 truncate">
                        {item.title}
                      </p>
                      <p className="text-xs text-[#4A5A6D] dark:text-slate-400 truncate mt-0.5 font-mono tabular-nums">
                        {item.subtitle}
                      </p>
                      <p className="text-[11px] font-mono text-slate-400 dark:text-slate-500 mt-0.5 tabular-nums truncate">
                        {groupLabel}
                      </p>
                    </div>
                  </div>
                  <ArrowRight
                    className={`w-4 h-4 shrink-0 transition-transform ${
                      active
                        ? 'text-[#0F3D91] dark:text-[#60A5FA] translate-x-0.5'
                        : 'text-slate-300 dark:text-slate-600'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              );
            })
            )}
          </div>
        )}

        {/* Rodapé discreto com dicas de teclado */}
        <div className="px-4 sm:px-5 py-2.5 bg-[#FAF9F6] dark:bg-[#0A101D] border-t border-[#ECE6DA] dark:border-[#1E2E47] flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <span className="font-mono tabular-nums">
            {currencyAnswer && filtered.length === 0
              ? pickLocale({
                  'pt-BR': `Conversão ao vivo · ${currencyAnswer.affordableCities.length} cidades compatíveis`,
                  'es-CL': `Conversión en vivo · ${currencyAnswer.affordableCities.length} ciudades compatibles`,
                  'en-US': `Live conversion · ${currencyAnswer.affordableCities.length} matching cities`,
                  'fr-FR': `Conversion en direct · ${currencyAnswer.affordableCities.length} villes compatibles`,
                  'it-IT': `Conversione in diretta · ${currencyAnswer.affordableCities.length} città compatibili`,
                })
              : `${filtered.length} ${pickLocale({
                  'pt-BR': 'resultados · câmbio ao vivo',
                  'es-CL': 'resultados · cambio en vivo',
                  'en-US': 'results · live exchange rate',
                  'fr-FR': 'résultats · taux en direct',
                  'it-IT': 'risultati · cambio in diretta',
                })}`}
          </span>
          <span>
            {pickLocale({
              'pt-BR': '↑↓ navegar · Enter abrir · Esc fechar',
              'es-CL': '↑↓ navegar · Enter abrir · Esc cerrar',
              'en-US': '↑↓ navigate · Enter open · Esc close',
              'fr-FR': '↑↓ naviguer · Entrée ouvrir · Échap fermer',
              'it-IT': '↑↓ naviga · Invio apri · Esc chiudi',
            })}
          </span>
        </div>
      </div>
    </div>
  );
};

