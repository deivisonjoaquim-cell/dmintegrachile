import React, { useMemo, useState } from 'react';
import { ArrowRight, FileText, Play } from 'lucide-react';
import type { SiteContent } from '../../types/domain';
import { useLanguage } from '../../contexts/LanguageContext';
import {
  EXPLAINER_CATEGORY_META,
  findEpisodeBySlugOrDefault,
  formatDurationLabel,
  getLocalizedEpisodeCopy,
  hasPlayableVideo,
  resolveExplainerVideos,
} from '../../utils/explainerVideos';
import { prefetchRouteChunk } from '../../utils/routePrefetch';
import { ExplainerVideoStage } from '../videos/ExplainerVideoStage';

interface HomeVideoGuidesShowcaseProps {
  siteContent: SiteContent[];
  whatsapp: string;
  sectionPad: string;
  onNavigate: (path: string) => void;
}

export const HomeVideoGuidesShowcase: React.FC<HomeVideoGuidesShowcaseProps> = ({
  siteContent,
  whatsapp,
  sectionPad,
  onNavigate,
}) => {
  const { locale } = useLanguage();
  const isEs = locale === 'es-CL';

  const episodes = useMemo(
    () => resolveExplainerVideos(siteContent, { includeDrafts: false }),
    [siteContent],
  );

  const defaultEpisode = useMemo(() => findEpisodeBySlugOrDefault(episodes), [episodes]);
  const [selectedId, setSelectedId] = useState<string>(defaultEpisode?.id || '');

  const activeEpisode = useMemo(
    () => episodes.find((ep) => ep.id === selectedId) || defaultEpisode,
    [episodes, selectedId, defaultEpisode],
  );

  const playableCount = useMemo(
    () => episodes.filter(hasPlayableVideo).length,
    [episodes],
  );

  if (!activeEpisode) return null;

  return (
    <section
      id="guias-em-video"
      className={`${sectionPad} bg-[#F7F8FA] dark:bg-[#070B12] border-t border-[#E5E7EB] dark:border-[#1E293B] text-[#0B1628] dark:text-white cv-auto`}
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-10">
        {/* Editorial Section Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-semibold tracking-[0.08em] uppercase text-[#0F3D91] dark:text-[#C9A86A]">
              {isEs
                ? 'Guías en Video · Directo con el Especialista'
                : 'Guias em Vídeo · Direto com o Especialista'}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight leading-[1.12] text-[#0B1628] dark:text-white text-balance">
              {isEs
                ? 'Entiende visas, plazos y RUT en explicaciones breves y directas'
                : 'Entenda vistos, prazos e RUT em explicações rápidas e sem juridiquês'}
            </h2>
            <p className="text-sm sm:text-base text-[#4B5563] dark:text-slate-300 leading-relaxed">
              {isEs
                ? 'Serie oficial de D&M Integra Chile para que sepas exactamente cómo prepararte antes de postular al SERMIG.'
                : 'Série oficial da D&M Integra Chile para você entender o caminho legal com clareza antes mesmo de iniciar seu protocolo no SERMIG.'}
            </p>
          </div>

          <button
            type="button"
            onMouseEnter={() => prefetchRouteChunk('/videos')}
            onClick={() => onNavigate('/videos')}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-white dark:bg-[#0D1422] text-xs sm:text-sm font-semibold text-[#0B1628] dark:text-white hover:border-[#0F3D91] dark:hover:border-[#C9A86A] transition-colors self-start lg:self-auto whitespace-nowrap shrink-0"
          >
            {isEs ? 'Abrir videoteca completa' : 'Abrir videoteca completa'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Asymmetric 12-Column Cinema Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          <div className="lg:col-span-8">
            <ExplainerVideoStage
              episode={activeEpisode}
              locale={locale}
              whatsapp={whatsapp}
              onNavigate={onNavigate}
              compact
            />
          </div>

          {/* Interactive Episode Playlist Rail */}
          <aside
            aria-label={isEs ? 'Lista de episodios explicativos' : 'Lista de episódios explicativos'}
            className="lg:col-span-4 bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#E5E7EB] dark:border-[#1E293B] flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-[#0B1628] dark:text-white">
                  {isEs ? 'Serie Oficial D&M' : 'Série Oficial D&M'}
                </p>
                <p className="text-[11px] text-[#6B7280] dark:text-slate-400 tabular-nums">
                  {isEs
                    ? `${episodes.length} temas · ${playableCount} en video`
                    : `${episodes.length} episódios · ${playableCount} em vídeo`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate(`/videos?ep=${encodeURIComponent(activeEpisode.slug)}`)}
                className="text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline underline-offset-4 whitespace-nowrap"
              >
                {isEs ? 'Ver todos' : 'Ver todos'}
              </button>
            </div>

            <div className="divide-y divide-[#E5E7EB] dark:divide-[#1E293B]">
              {episodes.map((ep) => {
                const epCopy = getLocalizedEpisodeCopy(ep, locale);
                const cat = EXPLAINER_CATEGORY_META[ep.categoria];
                const isSelected = ep.id === activeEpisode.id;
                const playable = hasPlayableVideo(ep);
                const epNum = String(ep.ordem).padStart(2, '0');

                return (
                  <button
                    key={ep.id}
                    type="button"
                    aria-current={isSelected ? 'true' : undefined}
                    onClick={() => setSelectedId(ep.id)}
                    className={`w-full text-left px-5 py-4 transition-colors flex items-start gap-3.5 ${
                      isSelected
                        ? 'bg-[#0B1628]/[0.04] dark:bg-white/[0.06]'
                        : 'hover:bg-[#F7F8FA] dark:hover:bg-[#111B2E]'
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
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
                        EP. {epNum} · {isEs ? cat.es : cat.pt}
                        {playable ? ` · ${formatDurationLabel(ep.duracaoSegundos)}` : ''}
                      </p>
                      <p
                        className={`text-xs sm:text-[13px] font-semibold leading-snug line-clamp-2 ${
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
                            ? 'Resumen normativo disponible · Video en producción'
                            : 'Resumo normativo disponível · Vídeo em produção'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
};
