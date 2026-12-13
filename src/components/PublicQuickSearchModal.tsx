import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Compass,
  FileSearch,
  Handshake,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { useLanguage } from '../contexts/LanguageContext';
import {
  EXPLAINER_CATEGORY_META,
  getLocalizedEpisodeCopy,
  resolveExplainerVideos,
} from '../utils/explainerVideos';
import { translatePartnerCategory, translatePartnerCountry } from '../utils/partnerHelpers';
import { TOOLS_CATALOG, TOOL_PILLARS } from '../utils/toolsCatalog';
import { prefetchRouteChunk } from '../utils/routePrefetch';

interface PublicQuickSearchModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (path: string) => void;
}

interface SearchItem {
  id: string;
  group: 'ferramenta' | 'pagina' | 'parceiro' | 'video';
  title: string;
  subtitle: string;
  meta: string;
  path: string;
  keywords: string;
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
}) => {
  const { diagnosticCache, partnersPublic, siteContent } = useApp();
  const { locale, isEsCL, pickLocale } = useLanguage();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const quickTopics = pickLocale({
    'pt-BR': ['Mercosul', 'Custo familiar', 'Impostos', 'Imobiliária', 'RUT', 'Mapa'],
    'es-CL': ['Mercosur', 'Costo familiar', 'Impuestos', 'Inmobiliaria', 'RUT', 'Mapa'],
    'en-US': ['Mercosur', 'Family cost', 'Taxes', 'Real estate', 'RUT', 'Map'],
    'fr-FR': ['Mercosur', 'Coût familial', 'Impôts', 'Immobilier', 'RUT', 'Carte'],
    'it-IT': ['Mercosur', 'Costo familiare', 'Tasse', 'Immobiliare', 'RUT', 'Mappa'],
  });

  const activeDraft = diagnosticCache.draft && diagnosticCache.draft.completionPct > 0
    ? diagnosticCache.draft
    : null;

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
          'pt-BR': 'Simuladores de visto, custo familiar, impostos, mapa de cidades e câmbio ao vivo',
          'es-CL': 'Simuladores de visa, costo familiar, impuestos, mapa de ciudades y cambio en vivo',
          'en-US': 'Visa, family cost, taxes, city map, and live exchange rate calculators',
          'fr-FR': 'Simulateurs de visa, coût familial, impôts, carte des villes et taux en direct',
          'it-IT': 'Simulatori di visto, costo familiare, tasse, mappa città e cambio in tempo reale',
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
      return {
        id: `partner_${p.id}`,
        group: 'parceiro',
        title: p.nome,
        subtitle: p.descricaoPublica || `${catLabel} · ${p.cidadeRegiao || countryLabel}`,
        meta: `${catLabel} · ${p.cidadeRegiao || countryLabel}`,
        path: `/parceiros?parceiro=${encodeURIComponent(p.id)}`,
        keywords: `${p.nome} ${p.categoria} ${catLabel} ${p.pais} ${p.cidadeRegiao || ''} ${p.descricaoPublica || ''} parceiro aliado`,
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

  const filtered = useMemo(() => {
    const q = normalizeSearch(query.trim());
    if (!q) {
      // Keep default empty-query view focused on diagnostic, tools, and primary pages (plus up to 3 top partners)
      const core = items.filter((item) => item.group === 'pagina' || item.group === 'ferramenta');
      const featuredPartners = items.filter((item) => item.group === 'parceiro').slice(0, 3);
      return [...core, ...featuredPartners];
    }
    const tokens = q.split(/\s+/).filter(Boolean);
    return items.filter((item) => {
      const haystack = normalizeSearch(`${item.title} ${item.subtitle} ${item.meta} ${item.keywords}`);
      return tokens.every((tok) => haystack.includes(tok));
    });
  }, [items, query]);

  useEffect(() => {
    if (!open) return;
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
      } else if (e.key === 'Enter' && filtered[selectedIndex]) {
        e.preventDefault();
        const chosen = filtered[selectedIndex];
        onClose();
        onNavigate(chosen.path);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, filtered, selectedIndex, onClose, onNavigate]);

  if (!open) return null;

  const handleSelect = (item: SearchItem) => {
    onClose();
    onNavigate(item.path);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#071422]/75 backdrop-blur-sm flex items-start justify-center p-4 sm:pt-16"
      role="dialog"
      aria-modal="true"
      aria-label={pickLocale({
        'pt-BR': 'Busca rápida de ferramentas e páginas',
        'es-CL': 'Búsqueda rápida de herramientas y páginas',
        'en-US': 'Quick search for tools and pages',
        'fr-FR': 'Recherche rapide des outils et pages',
        'it-IT': 'Ricerca rapida di strumenti e pagine',
      })}
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-[#0D1422] border border-[#E5DFD2] dark:border-[#1E2E47] rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Barra de busca */}
        <div className="flex items-center gap-3 px-4 sm:px-5 py-3.5 border-b border-[#ECE6DA] dark:border-[#1E2E47]">
          <Search className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA] shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={pickLocale({
              'pt-BR': 'Buscar ferramenta, visto, impostos, custo familiar, apostila ou página...',
              'es-CL': 'Buscar herramienta, visa, impuestos, costo familiar o página...',
              'en-US': 'Search tool, visa, taxes, family cost, or page...',
              'fr-FR': 'Rechercher un outil, visa, impôts, coût familial ou une page...',
              'it-IT': 'Cerca strumento, visto, tasse, costo familiare o pagina...',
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
            className="p-1.5 rounded-lg text-slate-400 hover:text-[#0B1F33] dark:hover:text-white hover:bg-[#F1F4F8] dark:hover:bg-[#162238] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Atalhos rápidos de filtro quando a busca está vazia */}
        {!query.trim() && (
          <div className="px-4 sm:px-5 py-2.5 bg-[#FAF9F6] dark:bg-[#0A101D] border-b border-[#ECE6DA] dark:border-[#1E2E47] flex items-center gap-1.5 overflow-x-auto">
            <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 whitespace-nowrap shrink-0 mr-1">
              {pickLocale({
                'pt-BR': 'Mais buscados:',
                'es-CL': 'Populares:',
                'en-US': 'Popular:',
                'fr-FR': 'Populaires :',
                'it-IT': 'Popolari:',
              })}
            </span>
            {quickTopics.map((topic) => (
              <button
                key={topic}
                type="button"
                onClick={() => setQuery(topic)}
                className="px-2.5 py-1 rounded-md border border-[#E5DFD2] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] hover:border-[#0F3D91]/40 dark:hover:border-[#60A5FA]/40 text-[11px] font-medium text-[#0B1F33] dark:text-slate-200 transition-colors whitespace-nowrap shrink-0"
              >
                {topic}
              </button>
            ))}
          </div>
        )}

        {/* Lista de resultados */}
        <div
          ref={listRef}
          className="max-h-[58vh] overflow-y-auto divide-y divide-[#F1EDE4] dark:divide-[#17253B]"
        >
          {filtered.length === 0 ? (
            <div className="py-10 px-6 text-center space-y-2">
              <FileSearch className="w-7 h-7 text-slate-400 mx-auto" aria-hidden="true" />
              <p className="text-sm font-semibold text-[#0B1F33] dark:text-slate-100">
                {pickLocale({
                  'pt-BR': 'Nenhum resultado encontrado',
                  'es-CL': 'Sin resultados para esa búsqueda',
                  'en-US': 'No results found',
                  'fr-FR': 'Aucun résultat trouvé',
                  'it-IT': 'Nessun risultato trovato',
                })}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {pickLocale({
                  'pt-BR': 'Tente termos como "Mercosul", "impostos", "custo familiar", "apostila" ou "mapa".',
                  'es-CL': 'Prueba con "Mercosur", "impuestos", "costo", "mapa" o "diagnóstico".',
                  'en-US': 'Try searching for "Mercosur", "taxes", "family cost", "map", or "visa".',
                  'fr-FR': 'Essayez « Mercosur », « impôts », « coût familial », « carte » ou « visa ».',
                  'it-IT': 'Prova con "Mercosur", "tasse", "costo familiare", "mappa" o "visto".',
                })}
              </p>
            </div>
          ) : (
            filtered.map((item, idx) => {
              const active = idx === selectedIndex;
              const Icon =
                item.id === 'resume_diagnostico_draft'
                  ? RotateCcw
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
                item.group === 'parceiro'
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
                  className={`w-full text-left px-4 sm:px-5 py-3 flex items-center justify-between gap-3 transition-colors ${
                    active
                      ? 'bg-[#F5F7FA] dark:bg-[#132036]'
                      : 'hover:bg-[#FAF9F6] dark:hover:bg-[#101A2B]'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={`mt-0.5 w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${
                        active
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
                      <p className="text-xs text-[#4A5A6D] dark:text-slate-400 truncate mt-0.5">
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

        {/* Rodapé discreto com dicas de teclado */}
        <div className="px-4 sm:px-5 py-2.5 bg-[#FAF9F6] dark:bg-[#0A101D] border-t border-[#ECE6DA] dark:border-[#1E2E47] flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <span className="font-mono tabular-nums">
            {filtered.length}{' '}
            {pickLocale({
              'pt-BR': 'atalhos disponíveis',
              'es-CL': 'accesos disponibles',
              'en-US': 'shortcuts available',
              'fr-FR': 'raccourcis disponibles',
              'it-IT': 'scorciatoie disponibili',
            })}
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
