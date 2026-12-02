import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, FileText, Play, Search, X } from 'lucide-react';
import { useSeoMetadata } from '../components/ui/DesignSystem';
import { ExplainerVideoStage } from '../components/videos/ExplainerVideoStage';
import { useApp } from '../contexts/AppContext';
import { useLanguage } from '../contexts/LanguageContext';
import {
  EXPLAINER_CATEGORY_META,
  filterExplainerVideos,
  findEpisodeBySlugOrDefault,
  formatDurationLabel,
  getLocalizedEpisodeCopy,
  hasPlayableVideo,
  resolveExplainerVideos,
  type ExplainerVideoCategory,
  type ExplainerVideoEpisode,
} from '../utils/explainerVideos';
import { buildWhatsAppUrl } from '../utils/formatters';

interface VideosPageProps {
  onNavigate: (path: string) => void;
}

const CATEGORY_ORDER: Array<ExplainerVideoCategory | 'todos'> = [
  'todos',
  'vistos',
  'documentacao',
  'sermig_rut',
  'vida_chile',
];

function readEpisodeSlugFromUrl(): string {
  if (typeof window === 'undefined') return '';
  try {
    const searchParams = new URLSearchParams(window.location.search);
    const direct = searchParams.get('ep');
    if (direct) return direct;
    const hashQuery = window.location.hash.split('?')[1];
    if (hashQuery) {
      return new URLSearchParams(hashQuery).get('ep') || '';
    }
  } catch {
    // ignore malformed query strings
  }
  return '';
}

export const VideosPage: React.FC<VideosPageProps> = ({ onNavigate }) => {
  const { empresa, siteContent } = useApp();
  const { locale } = useLanguage();
  const isEs = locale === 'es-CL';

  const allEpisodes = useMemo(
    () => resolveExplainerVideos(siteContent, { includeDrafts: false }),
    [siteContent],
  );

  const [activeCategory, setActiveCategory] = useState<ExplainerVideoCategory | 'todos'>('todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSlug, setSelectedSlug] = useState<string>(() => readEpisodeSlugFromUrl());
  const [copiedShareId, setCopiedShareId] = useState<string | null>(null);

  useSeoMetadata({
    title: isEs
      ? `Guías en Video | ${empresa.nome_empresa}`
      : `Guias em Vídeo | ${empresa.nome_empresa}`,
    description: isEs
      ? 'Serie oficial de explicaciones breves sobre visas para Chile, Acuerdo Mercosur, plazos documentales, SERMIG y emisión del RUT.'
      : 'Série oficial de vídeos explicativos sobre vistos para o Chile, Acordo Mercosul, prazo de 60 dias, SERMIG e emissão da Cédula (RUT).',
    orgName: empresa.nome_empresa,
    email: empresa.email,
    whatsapp: empresa.whatsapp,
  });

  const filteredEpisodes = useMemo(
    () =>
      filterExplainerVideos(allEpisodes, {
        category: activeCategory,
        query: searchQuery,
        locale,
      }),
    [allEpisodes, activeCategory, searchQuery, locale],
  );

  const activeEpisode = useMemo(
    () => findEpisodeBySlugOrDefault(filteredEpisodes.length > 0 ? filteredEpisodes : allEpisodes, selectedSlug),
    [filteredEpisodes, allEpisodes, selectedSlug],
  );

  useEffect(() => {
    if (!activeEpisode) return;
    if (!selectedSlug) {
      setSelectedSlug(activeEpisode.slug);
    }
  }, [activeEpisode, selectedSlug]);

  const playableTotal = useMemo(
    () => allEpisodes.filter(hasPlayableVideo).length,
    [allEpisodes],
  );

  const handleSelectEpisode = (episode: ExplainerVideoEpisode) => {
    setSelectedSlug(episode.slug);
    try {
      const nextUrl = `/videos?ep=${encodeURIComponent(episode.slug)}`;
      window.history.replaceState({}, '', nextUrl);
    } catch {
      // ignore restricted history environments
    }
  };

  const handleCopyShareLink = (episode: ExplainerVideoEpisode) => {
    try {
      const url = `${window.location.origin}/videos?ep=${encodeURIComponent(episode.slug)}`;
      void navigator.clipboard?.writeText(url);
      setCopiedShareId(episode.id);
      window.setTimeout(() => {
        setCopiedShareId((prev) => (prev === episode.id ? null : prev));
      }, 2400);
    } catch {
      // ignore clipboard restriction
    }
  };

  const whatsappConsultUrl = buildWhatsAppUrl(
    empresa.whatsapp,
    isEs
      ? '¡Hola! Estaba viendo los Guías en Video de D&M Integra Chile y quiero orientación para mi caso.'
      : 'Olá! Estava assistindo aos Guias em Vídeo da D&M Integra Chile e quero orientação para o meu processo.',
  );

  return (
    <div className="bg-[#F7F8FA] dark:bg-[#070B12] text-[#0B1628] dark:text-white">
      {/* Executive Page Header */}
      <section className="bg-[#070E1C] text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-8 sm:py-11 lg:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-end">
            <div className="lg:col-span-8 space-y-2.5 sm:space-y-3">
              <p className="text-xs font-semibold tracking-[0.08em] uppercase text-[#E5C77B]">
                {isEs
                  ? 'Videoteca Oficial · D&M Integra Chile'
                  : 'Videoteca Oficial · D&M Integra Chile'}
              </p>
              <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight leading-[1.1] text-white text-balance">
                {isEs
                  ? 'Guías en video sobre visas, SERMIG y RUT en Chile'
                  : 'Guias em vídeo sobre vistos, SERMIG e RUT no Chile'}
              </h1>
              <p className="text-xs sm:text-sm lg:text-base text-slate-300 leading-relaxed max-w-2xl">
                {isEs
                  ? 'Explicaciones claras directamente con el especialista para orientar cada etapa de tu residencia antes y después de viajar a Chile.'
                  : 'Explicações diretas com o especialista para orientar cada etapa da sua residência — da escolha do visto à emissão da Cédula (RUT) no Chile.'}
              </p>
            </div>

            <div className="lg:col-span-4 flex flex-wrap lg:justify-end gap-5 text-xs text-slate-300 pt-2 lg:pt-0">
              <div className="flex items-baseline gap-2 lg:block">
                <p className="font-mono text-xl lg:text-2xl font-bold text-white tabular-nums">{allEpisodes.length}</p>
                <p className="text-slate-400">
                  {isEs ? 'Temas esenciales' : 'Temas essenciais'}
                </p>
              </div>
              <div className="pl-5 border-l border-white/15 flex items-baseline gap-2 lg:block">
                <p className="font-mono text-xl lg:text-2xl font-bold text-[#E5C77B] tabular-nums">{playableTotal}</p>
                <p className="text-slate-400">
                  {isEs ? 'Videos publicados' : 'Vídeos publicados'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Filter Bar + Search */}
      <section className="bg-white dark:bg-[#0D1422] border-b border-[#E5E7EB] dark:border-[#1E293B]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 flex flex-col md:flex-row md:items-center justify-between gap-4 py-3.5">
          <div
            role="tablist"
            aria-label={isEs ? 'Categorías de guías en video' : 'Categorias de guias em vídeo'}
            className="flex items-center gap-1 overflow-x-auto pb-1 md:pb-0"
          >
            {CATEGORY_ORDER.map((catId) => {
              const isSelected = activeCategory === catId;
              const label =
                catId === 'todos'
                  ? isEs
                    ? 'Todos'
                    : 'Todos'
                  : isEs
                    ? EXPLAINER_CATEGORY_META[catId].es
                    : EXPLAINER_CATEGORY_META[catId].pt;
              const count =
                catId === 'todos'
                  ? allEpisodes.length
                  : allEpisodes.filter((ep) => ep.categoria === catId).length;

              return (
                <button
                  key={catId}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveCategory(catId)}
                  className={`px-3.5 py-2 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors ${
                    isSelected
                      ? 'border-[#0F3D91] dark:border-[#E5C77B] text-[#0B1628] dark:text-white'
                      : 'border-transparent text-[#6B7280] dark:text-slate-400 hover:text-[#0B1628] dark:hover:text-white'
                  }`}
                >
                  {label}{' '}
                  <span className="font-mono text-[11px] opacity-70 tabular-nums">({count})</span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-72 shrink-0">
            <label htmlFor="videos-search-input" className="sr-only">
              {isEs ? 'Buscar guías por tema o palabra clave' : 'Buscar guias por tema ou palavra-chave'}
            </label>
            <Search className="w-4 h-4 text-[#6B7280] dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="videos-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isEs ? 'Buscar visto, 60 días, RUT...' : 'Buscar visto, 60 dias, RUT...'}
              className="w-full pl-9 pr-8 py-2 text-xs rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-[#F7F8FA] dark:bg-[#070B12] text-[#0B1628] dark:text-white placeholder:text-[#6B7280] dark:placeholder:text-slate-400 focus:outline-none focus:border-[#0F3D91] dark:focus:border-[#60A5FA]"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label={isEs ? 'Limpiar búsqueda' : 'Limpar busca'}
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B7280] hover:text-[#0B1628] dark:hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Main Theater + Playlist Workspace */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-10 lg:py-14 space-y-12">
        {filteredEpisodes.length === 0 ? (
          <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-10 text-center space-y-3">
            <p className="font-display text-lg font-bold text-[#0B1628] dark:text-white">
              {isEs
                ? 'No encontramos guías para este filtro.'
                : 'Nenhum guia encontrado para esse filtro.'}
            </p>
            <p className="text-xs sm:text-sm text-[#4B5563] dark:text-slate-300">
              {isEs
                ? 'Limpia la búsqueda o selecciona otra categoría para ver todos los episodios.'
                : 'Limpe a busca ou troque a categoria para visualizar todos os episódios disponíveis.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveCategory('todos');
                setSearchQuery('');
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white dark:text-[#070E1C] bg-[#0B1628] dark:bg-white"
            >
              {isEs ? 'Mostrar todos los guías' : 'Mostrar todos os guias'}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            <div className="lg:col-span-8">
              {activeEpisode && (
                <ExplainerVideoStage
                  episode={activeEpisode}
                  locale={locale}
                  whatsapp={empresa.whatsapp}
                  onNavigate={onNavigate}
                  onCopyShareLink={handleCopyShareLink}
                  copiedShareId={copiedShareId}
                />
              )}
            </div>

            <aside
              aria-label={isEs ? 'Episodios de la videoteca' : 'Episódios da videoteca'}
              className="lg:col-span-4 space-y-5"
            >
              <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E5E7EB] dark:border-[#1E293B] flex items-center justify-between gap-2">
                  <h2 className="text-xs font-bold uppercase tracking-[0.05em] text-[#0B1628] dark:text-white">
                    {isEs ? 'Episodios' : 'Episódios'}
                  </h2>
                  <span className="font-mono text-xs text-[#6B7280] dark:text-slate-400 tabular-nums">
                    {filteredEpisodes.length} {isEs ? 'resultado(s)' : 'item(ns)'}
                  </span>
                </div>

                <div className="divide-y divide-[#E5E7EB] dark:divide-[#1E293B]">
                  {filteredEpisodes.map((ep) => {
                    const epCopy = getLocalizedEpisodeCopy(ep, locale);
                    const cat = EXPLAINER_CATEGORY_META[ep.categoria];
                    const isSelected = activeEpisode?.id === ep.id;
                    const playable = hasPlayableVideo(ep);
                    const epNum = String(ep.ordem).padStart(2, '0');

                    return (
                      <button
                        key={ep.id}
                        type="button"
                        aria-current={isSelected ? 'true' : undefined}
                        onClick={() => handleSelectEpisode(ep)}
                        className={`w-full text-left px-5 py-4 transition-colors flex items-start gap-3.5 ${
                          isSelected
                            ? 'bg-[#0B1628]/[0.045] dark:bg-white/[0.06]'
                            : 'hover:bg-[#F7F8FA] dark:hover:bg-[#111B2E]'
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                            isSelected
                              ? 'bg-[#0B1628] dark:bg-[#E5C77B] text-white dark:text-[#070E1C]'
                              : playable
                                ? 'bg-[#0F3D91]/10 dark:bg-[#60A5FA]/15 text-[#0F3D91] dark:text-[#60A5FA]'
                                : 'bg-[#F3F4F6] dark:bg-[#151F32] text-[#6B7280] dark:text-slate-400'
                          }`}
                        >
                          {playable ? (
                            <Play className="w-3.5 h-3.5 fill-current" />
                          ) : (
                            <FileText className="w-3.5 h-3.5" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="text-[11px] font-mono text-[#6B7280] dark:text-slate-400 tabular-nums">
                            EP. {epNum} · {isEs ? cat.es : cat.pt} · {formatDurationLabel(ep.duracaoSegundos)}
                          </p>
                          <p
                            className={`text-xs sm:text-[13px] font-semibold leading-snug ${
                              isSelected
                                ? 'text-[#0F3D91] dark:text-[#E5C77B]'
                                : 'text-[#0B1628] dark:text-white'
                            }`}
                          >
                            {epCopy.titulo}
                          </p>
                          <p className="text-[11px] text-[#6B7280] dark:text-slate-400">
                            {playable
                              ? isEs
                                ? 'Video disponible'
                                : 'Vídeo disponível'
                              : isEs
                                ? 'Guía escrita oficial · Video en producción'
                                : 'Guia escrito oficial · Vídeo em produção'}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Next-Step Advisory Conversion Box */}
              <div className="bg-[#070E1C] text-white border border-[#C9A86A]/35 rounded-xl p-6 space-y-4">
                <p className="text-xs font-semibold tracking-[0.06em] uppercase text-[#E5C77B]">
                  {isEs ? 'Próximo paso seguro' : 'Próximo passo seguro'}
                </p>
                <h3 className="font-display text-lg font-bold leading-snug text-white">
                  {isEs
                    ? '¿Quieres validar qué visa y checklist aplican a tu perfil?'
                    : 'Quer confirmar qual visto e checklist se aplicam ao seu perfil?'}
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {isEs
                    ? 'Responde el diagnóstico gratuito en menos de 3 minutos o conversa directamente con nuestro equipo.'
                    : 'Faça o diagnóstico gratuito em menos de 3 minutos ou fale direto com nossa equipe em português.'}
                </p>
                <div className="flex flex-col gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => onNavigate('/diagnostico')}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] transition-colors"
                  >
                    {isEs ? 'Iniciar Diagnóstico Gratuito' : 'Iniciar Diagnóstico Gratuito'}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <a
                    href={whatsappConsultUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-white/20 text-xs font-semibold text-white hover:bg-white/10 dark:hover:bg-[#162238] transition-colors"
                  >
                    {isEs ? 'Hablar por WhatsApp' : 'Falar no WhatsApp'}
                  </a>
                </div>
              </div>
            </aside>
          </div>
        )}
      </section>
    </div>
  );
};
