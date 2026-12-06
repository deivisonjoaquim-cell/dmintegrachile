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
  mapa_chile: 'mapa 16 cidades santiago vina del mar valparaiso concepcion puerto varas la serena clima',
  cidades: 'cidade ideal orcamento estilo de vida familia praia cordilheira',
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
  const { locale, isEsCL } = useLanguage();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const quickTopics = isEsCL
    ? ['Mercosur', 'Costo familiar', 'Impuestos', 'Inmobiliaria', 'RUT', 'Mapa']
    : ['Mercosul', 'Custo familiar', 'Impostos', 'Imobiliária', 'RUT', 'Mapa'];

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
        title: isEsCL ? 'Diagnóstico Migratorio Gratuito' : 'Diagnóstico Migratório Gratuito',
        subtitle: isEsCL
          ? 'Evaluación completa de visa SERMIG, viabilidad y hoja de ruta en 2 minutos'
          : 'Avaliação completa de visto SERMIG, viabilidade e plano de ação em 2 minutos',
        meta: isEsCL ? 'Evaluación oficial' : 'Avaliação oficial',
        path: '/diagnostico',
        keywords: 'diagnostico avaliacao triagem visto mercosul sermig gratuito formulario familia',
      },
      {
        id: 'page_ferramentas',
        group: 'pagina',
        title: isEsCL ? 'Hub de 9 Herramientas Gratuitas' : 'Central das 9 Ferramentas Gratuitas',
        subtitle: isEsCL
          ? 'Simuladores de visa, costo familiar, impuestos, mapa de ciudades y cambio en vivo'
          : 'Simuladores de visto, custo familiar, impostos, mapa de cidades e câmbio ao vivo',
        meta: isEsCL ? '9 simuladores' : '9 simuladores',
        path: '/ferramentas',
        keywords: 'ferramentas simuladores calculadoras gratis cambio clp brl',
      },
      {
        id: 'page_acompanhar',
        group: 'pagina',
        title: isEsCL ? 'Portal del Cliente' : 'Portal do Cliente',
        subtitle: isEsCL
          ? 'Documentos, guía de notaría, primeros 90 días y elegibilidad a Residencia Definitiva'
          : 'Documentos, guia de cartório, primeiros 90 dias e elegibilidade à Residência Definitiva',
        meta: isEsCL ? 'Área del cliente' : 'Área do cliente',
        path: '/acompanhar',
        keywords: 'portal cliente acompanhar processo codigo acesso documentos rut pdi definitiva',
      },
      {
        id: 'page_parceiros',
        group: 'pagina',
        title: isEsCL ? 'Red de Aliados en Chile y Brasil' : 'Diretório de Parceiros Brasil–Chile',
        subtitle: isEsCL
          ? 'Inmobiliarias, contabilidad fiscal, traductores juramentados y servicios verificados'
          : 'Imobiliárias, contabilidade fiscal, tradutores juramentados e serviços curados',
        meta: isEsCL ? 'Red curada' : 'Rede verificada',
        path: '/parceiros',
        keywords: 'parceiros imobiliaria contador tradutor juramentado mudanca cambio banco',
      },
      {
        id: 'page_videos',
        group: 'pagina',
        title: isEsCL ? 'Guías en Video' : 'Guias em Vídeo',
        subtitle: isEsCL
          ? 'Explicaciones prácticas sobre Mercosur, SERMIG, PDI, RUT y planificación'
          : 'Explicações práticas sobre Mercosul, SERMIG, PDI, RUT e mudança para o Chile',
        meta: isEsCL ? 'Contenido' : 'Conteúdo',
        path: '/videos',
        keywords: 'videos youtube aulas guias explicacao visto rut pdi',
      },
      {
        id: 'page_quem_somos',
        group: 'pagina',
        title: isEsCL ? 'Quiénes Somos y Metodología' : 'Quem Somos & Metodologia',
        subtitle: isEsCL
          ? 'Conoce nuestra asesoría jurídica transparente bajo la Ley 21.325'
          : 'Conheça nossa consultoria especializada em imigração sob a Ley 21.325',
        meta: isEsCL ? 'Institucional' : 'Institucional',
        path: '/quem-somos',
        keywords: 'quem somos empresa equipe metodologia ley 21325 historia contato',
      },
      {
        id: 'page_seja_parceiro',
        group: 'pagina',
        title: isEsCL ? 'Quiero ser Aliado B2B' : 'Seja um Parceiro B2B',
        subtitle: isEsCL
          ? 'Postula tu empresa para atender brasileños en traslado a Chile'
          : 'Cadastre sua empresa na rede de indicações da D&M Integra Chile',
        meta: 'B2B',
        path: '/seja-parceiro',
        keywords: 'seja parceiro b2b candidatura parceria comercial',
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
            title: isEsCL
              ? `Retomar mi diagnóstico (Paso ${activeDraft.step} de 6)`
              : `Retomar meu diagnóstico (Etapa ${activeDraft.step} de 6)`,
            subtitle: isEsCL
              ? `${activeDraft.completionPct}% completado · Continúa exactamente donde lo dejaste`
              : `${activeDraft.completionPct}% preenchido · Continue exatamente de onde parou`,
            meta: isEsCL ? 'Borrador guardado' : 'Rascunho salvo',
            path: '/diagnostico',
            keywords: 'retomar continuar rascunho diagnostico salvo andamento visto',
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
  }, [isEsCL, locale, activeDraft, partnersPublic, siteContent]);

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
      aria-label={isEsCL ? 'Búsqueda rápida de herramientas y páginas' : 'Busca rápida de ferramentas e páginas'}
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
            placeholder={
              isEsCL
                ? 'Buscar herramienta, visa, impuestos, costo familiar o página...'
                : 'Buscar ferramenta, visto, impostos, custo familiar, apostila ou página...'
            }
            className="flex-1 bg-transparent text-sm text-[#0B1F33] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label={isEsCL ? 'Cerrar búsqueda' : 'Fechar busca'}
            className="p-1.5 rounded-lg text-slate-400 hover:text-[#0B1F33] dark:hover:text-white hover:bg-[#F1F4F8] dark:hover:bg-[#162238] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Atalhos rápidos de filtro quando a busca está vazia */}
        {!query.trim() && (
          <div className="px-4 sm:px-5 py-2.5 bg-[#FAF9F6] dark:bg-[#0A101D] border-b border-[#ECE6DA] dark:border-[#1E2E47] flex items-center gap-1.5 overflow-x-auto">
            <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 whitespace-nowrap shrink-0 mr-1">
              {isEsCL ? 'Populares:' : 'Mais buscados:'}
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
                {isEsCL ? 'Sin resultados para esa búsqueda' : 'Nenhum resultado encontrado'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isEsCL
                  ? 'Prueba con "Mercosur", "impuestos", "costo", "mapa" o "diagnóstico".'
                  : 'Tente termos como "Mercosul", "impostos", "custo familiar", "apostila" ou "mapa".'}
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
                  ? `${isEsCL ? 'Aliado acreditado' : 'Parceiro credenciado'} · ${item.meta}`
                  : item.group === 'video'
                    ? `${isEsCL ? 'Guía en video' : 'Guia em vídeo'} · ${item.meta}`
                    : item.group === 'ferramenta'
                      ? `${isEsCL ? 'Herramienta' : 'Ferramenta'} ${item.meta}`
                      : `${isEsCL ? 'Página' : 'Página'} · ${item.meta}`;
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
            {filtered.length} {isEsCL ? 'accesos disponibles' : 'atalhos disponíveis'}
          </span>
          <span>
            ↑↓ {isEsCL ? 'navegar' : 'navegar'} · Enter {isEsCL ? 'abrir' : 'abrir'} · Esc {isEsCL ? 'cerrar' : 'fechar'}
          </span>
        </div>
      </div>
    </div>
  );
};
