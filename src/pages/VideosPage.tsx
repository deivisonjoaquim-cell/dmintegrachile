import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, FileText, Play, Search, X } from 'lucide-react';
import { useSeoMetadata } from '../components/ui/DesignSystem';
import { ExplainerVideoStage } from '../components/videos/ExplainerVideoStage';
import { useApp } from '../contexts/AppContext';
import { useLanguage } from '../contexts/LanguageContext';
import {
  filterExplainerVideos,
  findEpisodeBySlugOrDefault,
  formatDurationLabel,
  getLocalizedEpisodeCopy,
  getLocalizedExplainerCategoryLabel,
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
  const { locale, pickLocale } = useLanguage();

  const allEpisodes = useMemo(
    () => resolveExplainerVideos(siteContent, { includeDrafts: false }),
    [siteContent],
  );

  const [activeCategory, setActiveCategory] = useState<ExplainerVideoCategory | 'todos'>('todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSlug, setSelectedSlug] = useState<string>(() => readEpisodeSlugFromUrl());
  const [copiedShareId, setCopiedShareId] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, []);

  useSeoMetadata({
    title: pickLocale({
      'pt-BR': `Guias em Vídeo | ${empresa.nome_empresa}`,
      'es-CL': `Guías en Video | ${empresa.nome_empresa}`,
      'en-US': `Video Guides | ${empresa.nome_empresa}`,
      'fr-FR': `Guides Vidéo | ${empresa.nome_empresa}`,
      'it-IT': `Guide Video | ${empresa.nome_empresa}`,
    }),
    description: pickLocale({
      'pt-BR':
        'Série oficial de vídeos explicativos sobre vistos para o Chile, Acordo Mercosul, prazo de 60 dias, SERMIG e emissão da Cédula (RUT).',
      'es-CL':
        'Serie oficial de explicaciones breves sobre visas para Chile, Acuerdo Mercosur, plazos documentales, SERMIG y emisión del RUT.',
      'en-US':
        'Official video guide series on Chilean visas, the Mercosur Agreement, the 60-day document rule, SERMIG filing, and RUT issuance.',
      'fr-FR':
        'Série officielle de guides vidéo sur les visas chiliens, l’accord Mercosur, le délai de 60 jours, SERMIG et l’émission du RUT.',
      'it-IT':
        'Serie ufficiale di guide video sui visti per il Cile, l’Accordo Mercosur, la regola dei 60 giorni, SERMIG e il rilascio del RUT.',
    }),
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
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedShareId((prev) => (prev === episode.id ? null : prev));
        copyTimerRef.current = null;
      }, 2400);
    } catch {
      // ignore clipboard restriction
    }
  };

  const whatsappConsultUrl = buildWhatsAppUrl(
    empresa.whatsapp,
    pickLocale({
      'pt-BR': 'Olá! Estava assistindo aos Guias em Vídeo da D&M Integra Chile e quero orientação para o meu processo.',
      'es-CL': '¡Hola! Estaba viendo los Guías en Video de D&M Integra Chile y quiero orientación para mi caso.',
      'en-US': 'Hello! I was watching the D&M Integra Chile Video Guides and would like guidance for my residency process.',
      'fr-FR': 'Bonjour ! Je regardais les Guides Vidéo de D&M Integra Chile et je souhaite être accompagné pour mon dossier.',
      'it-IT': 'Ciao! Stavo guardando le Guide Video di D&M Integra Chile e vorrei una consulenza per il mio percorso.',
    }),
  );

  return (
    <div className="bg-[#F7F8FA] dark:bg-[#070B12] text-[#0B1628] dark:text-white">
      {/* Executive Page Header */}
      <section className="bg-[#070E1C] text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-8 sm:py-11 lg:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-end">
            <div className="lg:col-span-8 space-y-2.5 sm:space-y-3">
              <p className="text-xs font-semibold tracking-[0.08em] uppercase text-[#E5C77B]">
                {pickLocale({
                  'pt-BR': 'Videoteca Oficial · D&M Integra Chile',
                  'es-CL': 'Videoteca Oficial · D&M Integra Chile',
                  'en-US': 'Official Video Library · D&M Integra Chile',
                  'fr-FR': 'Vidéothèque Officielle · D&M Integra Chile',
                  'it-IT': 'Videoteca Ufficiale · D&M Integra Chile',
                })}
              </p>
              <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight leading-[1.1] text-white text-balance">
                {pickLocale({
                  'pt-BR': 'Guias em vídeo sobre vistos, SERMIG e RUT no Chile',
                  'es-CL': 'Guías en video sobre visas, SERMIG y RUT en Chile',
                  'en-US': 'Video guides on visas, SERMIG, and RUT in Chile',
                  'fr-FR': 'Guides vidéo sur les visas, SERMIG et RUT au Chili',
                  'it-IT': 'Guide video su visti, SERMIG e RUT in Cile',
                })}
              </h1>
              <p className="text-xs sm:text-sm lg:text-base text-slate-300 leading-relaxed max-w-2xl">
                {pickLocale({
                  'pt-BR':
                    'Explicações diretas e sem juridiquês sobre vistos, prazos, protocolo no SERMIG e emissão do RUT — para quem está no Brasil ou no Chile.',
                  'es-CL':
                    'Explicaciones claras y directas sobre visas, plazos, postulación en el SERMIG y emisión del RUT — para quienes están en Brasil o en Chile.',
                  'en-US':
                    'Clear, direct explanations on visas, deadlines, SERMIG filing, and RUT issuance — whether you are planning from Brazil or already in Chile.',
                  'fr-FR':
                    'Explications simples et directes sur les visas, délais, dépôt SERMIG et obtention du RUT — depuis le Brésil ou déjà au Chili.',
                  'it-IT':
                    'Spiegazioni chiare e dirette su visti, scadenze, protocollo SERMIG e rilascio del RUT — dal Brasile o già in Cile.',
                })}
              </p>
            </div>

            <div className="lg:col-span-4 flex flex-wrap lg:justify-end gap-5 text-xs text-slate-300 pt-2 lg:pt-0">
              <div className="flex items-baseline gap-2 lg:block">
                <p className="font-mono text-xl lg:text-2xl font-bold text-white tabular-nums">{allEpisodes.length}</p>
                <p className="text-slate-400">
                  {pickLocale({
                    'pt-BR': 'Temas essenciais',
                    'es-CL': 'Temas esenciales',
                    'en-US': 'Essential topics',
                    'fr-FR': 'Thèmes essentiels',
                    'it-IT': 'Temi essenziali',
                  })}
                </p>
              </div>
              <div className="pl-5 border-l border-white/15 flex items-baseline gap-2 lg:block">
                <p className="font-mono text-xl lg:text-2xl font-bold text-[#E5C77B] tabular-nums">{playableTotal}</p>
                <p className="text-slate-400">
                  {pickLocale({
                    'pt-BR': 'Vídeos publicados',
                    'es-CL': 'Videos publicados',
                    'en-US': 'Published videos',
                    'fr-FR': 'Vidéos publiées',
                    'it-IT': 'Video pubblicati',
                  })}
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
            aria-label={pickLocale({
              'pt-BR': 'Categorias de guias em vídeo',
              'es-CL': 'Categorías de guías en video',
              'en-US': 'Video guide categories',
              'fr-FR': 'Catégories des guides vidéo',
              'it-IT': 'Categorie delle guide video',
            })}
            className="flex items-center gap-1 overflow-x-auto pb-1 md:pb-0"
          >
            {CATEGORY_ORDER.map((catId) => {
              const isSelected = activeCategory === catId;
              const label =
                catId === 'todos'
                  ? pickLocale({
                      'pt-BR': 'Todos',
                      'es-CL': 'Todos',
                      'en-US': 'All',
                      'fr-FR': 'Tous',
                      'it-IT': 'Tutti',
                    })
                  : getLocalizedExplainerCategoryLabel(catId, locale);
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
              {pickLocale({
                'pt-BR': 'Buscar guias por tema ou palavra-chave',
                'es-CL': 'Buscar guías por tema o palabra clave',
                'en-US': 'Search guides by topic or keyword',
                'fr-FR': 'Rechercher des guides par thème ou mot-clé',
                'it-IT': 'Cerca guide per tema o parola chiave',
              })}
            </label>
            <Search className="w-4 h-4 text-[#6B7280] dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="videos-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={pickLocale({
                'pt-BR': 'Buscar visto, 60 dias, RUT...',
                'es-CL': 'Buscar visto, 60 días, RUT...',
                'en-US': 'Search visa, 60 days, RUT...',
                'fr-FR': 'Rechercher visa, 60 jours, RUT...',
                'it-IT': 'Cerca visto, 60 giorni, RUT...',
              })}
              className="w-full pl-9 pr-8 py-2 text-xs rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-[#F7F8FA] dark:bg-[#070B12] text-[#0B1628] dark:text-white placeholder:text-[#6B7280] dark:placeholder:text-slate-400 focus:outline-none focus:border-[#0F3D91] dark:focus:border-[#60A5FA]"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label={pickLocale({
                  'pt-BR': 'Limpar busca',
                  'es-CL': 'Limpiar búsqueda',
                  'en-US': 'Clear search',
                  'fr-FR': 'Effacer la recherche',
                  'it-IT': 'Cancella ricerca',
                })}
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
              {pickLocale({
                'pt-BR': 'Nenhum guia encontrado para esse filtro.',
                'es-CL': 'No encontramos guías para este filtro.',
                'en-US': 'No guides found for this filter.',
                'fr-FR': 'Aucun guide trouvé pour ce filtre.',
                'it-IT': 'Nessuna guida trovata per questo filtro.',
              })}
            </p>
            <p className="text-xs sm:text-sm text-[#4B5563] dark:text-slate-300">
              {pickLocale({
                'pt-BR': 'Limpe a busca ou troque a categoria para visualizar todos os episódios disponíveis.',
                'es-CL': 'Limpia la búsqueda o selecciona otra categoría para ver todos los episodios.',
                'en-US': 'Clear the search or switch categories to view all available episodes.',
                'fr-FR': 'Effacez la recherche ou changez de catégorie pour voir tous les épisodes disponibles.',
                'it-IT': 'Cancella la ricerca o cambia categoria per visualizzare tutti gli episodi disponibili.',
              })}
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveCategory('todos');
                setSearchQuery('');
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white dark:text-[#070E1C] bg-[#0B1628] dark:bg-white"
            >
              {pickLocale({
                'pt-BR': 'Mostrar todos os guias',
                'es-CL': 'Mostrar todos los guías',
                'en-US': 'Show all guides',
                'fr-FR': 'Afficher tous les guides',
                'it-IT': 'Mostra tutte le guide',
              })}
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
              aria-label={pickLocale({
                'pt-BR': 'Episódios da videoteca',
                'es-CL': 'Episodios de la videoteca',
                'en-US': 'Video library episodes',
                'fr-FR': 'Épisodes de la vidéothèque',
                'it-IT': 'Episodi della videoteca',
              })}
              className="lg:col-span-4 space-y-5"
            >
              <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E5E7EB] dark:border-[#1E293B] flex items-center justify-between gap-2">
                  <h2 className="text-xs font-bold uppercase tracking-[0.05em] text-[#0B1628] dark:text-white">
                    {pickLocale({
                      'pt-BR': 'Episódios',
                      'es-CL': 'Episodios',
                      'en-US': 'Episodes',
                      'fr-FR': 'Épisodes',
                      'it-IT': 'Episodi',
                    })}
                  </h2>
                  <span className="font-mono text-xs text-[#6B7280] dark:text-slate-400 tabular-nums">
                    {filteredEpisodes.length}{' '}
                    {pickLocale({
                      'pt-BR': filteredEpisodes.length === 1 ? 'episódio' : 'episódios',
                      'es-CL': filteredEpisodes.length === 1 ? 'episodio' : 'episodios',
                      'en-US': filteredEpisodes.length === 1 ? 'episode' : 'episodes',
                      'fr-FR': filteredEpisodes.length === 1 ? 'épisode' : 'épisodes',
                      'it-IT': filteredEpisodes.length === 1 ? 'episodio' : 'episodi',
                    })}
                  </span>
                </div>

                <div className="divide-y divide-[#E5E7EB] dark:divide-[#1E293B]">
                  {filteredEpisodes.map((ep) => {
                    const epCopy = getLocalizedEpisodeCopy(ep, locale);
                    const categoryLabel = getLocalizedExplainerCategoryLabel(ep.categoria, locale);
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
                            EP. {epNum} · {categoryLabel}
                            {playable ? ` · ${formatDurationLabel(ep.duracaoSegundos)}` : ''}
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
                              ? pickLocale({
                                  'pt-BR': 'Vídeo disponível',
                                  'es-CL': 'Video disponible',
                                  'en-US': 'Video available',
                                  'fr-FR': 'Vidéo disponible',
                                  'it-IT': 'Video disponibile',
                                })
                              : pickLocale({
                                  'pt-BR': 'Resumo normativo disponível · Vídeo em produção',
                                  'es-CL': 'Resumen normativo disponible · Video en producción',
                                  'en-US': 'Regulatory summary available · Video in production',
                                  'fr-FR': 'Résumé réglementaire disponible · Vidéo en production',
                                  'it-IT': 'Sintesi normativa disponibile · Video in produzione',
                                })}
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
                  {pickLocale({
                    'pt-BR': 'Próximo passo seguro',
                    'es-CL': 'Próximo paso seguro',
                    'en-US': 'Safe next step',
                    'fr-FR': 'Prochaine étape sûre',
                    'it-IT': 'Prossimo passo sicuro',
                  })}
                </p>
                <h3 className="font-display text-lg font-bold leading-snug text-white">
                  {pickLocale({
                    'pt-BR': 'Quer confirmar qual visto e checklist se aplicam ao seu perfil?',
                    'es-CL': '¿Quieres validar qué visa y checklist aplican a tu perfil?',
                    'en-US': 'Want to confirm which visa and checklist fit your profile?',
                    'fr-FR': 'Vous souhaitez confirmer le visa et la checklist adaptés à votre profil ?',
                    'it-IT': 'Vuoi confermare quale visto e checklist si applicano al tuo profilo?',
                  })}
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {pickLocale({
                    'pt-BR': 'Faça o diagnóstico gratuito em 2 minutos ou fale diretamente com nossa equipe pelo WhatsApp.',
                    'es-CL': 'Completa el diagnóstico gratuito en 2 minutos o habla directamente con nuestro equipo por WhatsApp.',
                    'en-US': 'Complete the free diagnostic in 2 minutes or speak directly with our team on WhatsApp.',
                    'fr-FR': 'Complétez le diagnostic gratuit en 2 minutes ou parlez directement à notre équipe sur WhatsApp.',
                    'it-IT': 'Completa la diagnosi gratuita in 2 minuti o parla direttamente con il nostro team su WhatsApp.',
                  })}
                </p>
                <div className="flex flex-col gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => onNavigate('/diagnostico')}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] transition-colors"
                  >
                    {pickLocale({
                      'pt-BR': 'Iniciar Diagnóstico Gratuito',
                      'es-CL': 'Iniciar Diagnóstico Gratuito',
                      'en-US': 'Start Free Diagnostic',
                      'fr-FR': 'Lancer le Diagnostic Gratuit',
                      'it-IT': 'Avvia Diagnosi Gratuita',
                    })}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <a
                    href={whatsappConsultUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-white/20 text-xs font-semibold text-white hover:bg-white/10 dark:hover:bg-[#162238] transition-colors"
                  >
                    {pickLocale({
                      'pt-BR': 'Falar no WhatsApp',
                      'es-CL': 'Hablar por WhatsApp',
                      'en-US': 'Chat on WhatsApp',
                      'fr-FR': 'Discuter sur WhatsApp',
                      'it-IT': 'Parla su WhatsApp',
                    })}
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
