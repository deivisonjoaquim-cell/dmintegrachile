import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Clock,
  Scale,
  X,
} from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import {
  getLocalizedExplainerCategoryLabel,
  hasPlayableVideo,
  type ExplainerVideoEpisode,
} from '../../utils/explainerVideos';
import {
  buildEpisodeScriptChapters,
  estimateScriptReadingMinutes,
  getLocalizedScriptPreviewData,
} from '../../utils/episodeScriptPreview';

interface EpisodeScriptPreviewModalProps {
  episode: ExplainerVideoEpisode | null;
  episodes: ExplainerVideoEpisode[];
  onClose: () => void;
  onSelectEpisode: (episodeId: string) => void;
  onNavigate: (path: string) => void;
}

export const EpisodeScriptPreviewModal: React.FC<EpisodeScriptPreviewModalProps> = ({
  episode,
  episodes,
  onClose,
  onSelectEpisode,
  onNavigate,
}) => {
  const { locale, pickLocale } = useLanguage();
  const tx = (pt: string, es: string, en: string) =>
    pickLocale({ 'pt-BR': pt, 'es-CL': es, 'en-US': en, 'fr-FR': en, 'it-IT': en });

  const [activeChapterId, setActiveChapterId] = useState<string>('overview');
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  const previewEpisodes = useMemo(
    () => (episodes.length > 0 ? episodes : episode ? [episode] : []),
    [episodes, episode],
  );

  const currentIdx = useMemo(
    () => (episode ? previewEpisodes.findIndex((item) => item.id === episode.id) : -1),
    [previewEpisodes, episode],
  );

  const prevEpisode = currentIdx > 0 ? previewEpisodes[currentIdx - 1] : null;
  const nextEpisode =
    currentIdx >= 0 && currentIdx < previewEpisodes.length - 1
      ? previewEpisodes[currentIdx + 1]
      : null;

  const data = useMemo(
    () => (episode ? getLocalizedScriptPreviewData(episode, locale) : null),
    [episode, locale],
  );

  const chapters = useMemo(
    () => (data ? buildEpisodeScriptChapters(data, locale) : []),
    [data, locale],
  );

  const readingMinutes = useMemo(() => {
    if (!data) return 1;
    const combined = [data.resumo, data.transcricao, ...data.pontosChave].join(' ');
    return estimateScriptReadingMinutes(combined);
  }, [data]);

  const activeChapter = useMemo(
    () => chapters.find((ch) => ch.id === activeChapterId) || chapters[0] || null,
    [chapters, activeChapterId],
  );

  const activeChapterIndex = activeChapter
    ? chapters.findIndex((ch) => ch.id === activeChapter.id)
    : -1;

  useEffect(() => {
    if (!episode) return;
    setActiveChapterId('overview');
  }, [episode?.id]);

  useEffect(() => {
    if (!episode) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeBtnRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [episode, onClose]);

  if (!episode || !data || !activeChapter) return null;

  const epNumber = String(episode.ordem).padStart(2, '0');
  const categoryLabel = getLocalizedExplainerCategoryLabel(episode.categoria, locale);
  const playable = hasPlayableVideo(episode);

  const handleGoToDestination = () => {
    const target = episode.ctaDestino || '/diagnostico';
    onClose();
    onNavigate(target);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="script-preview-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
    >
      {/* Backdrop */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 bg-[#050B16]/75 backdrop-blur-xs"
      />

      {/* Modal Panel */}
      <div className="relative z-10 w-full max-w-3xl max-h-[90vh] flex flex-col bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl shadow-[0_24px_64px_rgba(0,0,0,0.4)] overflow-hidden text-[#0B1628] dark:text-white">
        {/* Header */}
        <header className="px-5 sm:px-7 py-4 sm:py-5 border-b border-[#E5E7EB] dark:border-[#1E293B] flex items-start justify-between gap-4 shrink-0">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] sm:text-xs text-[#6B7280] dark:text-slate-400">
              <span className="font-mono font-semibold text-[#0F3D91] dark:text-[#60A5FA] tabular-nums">
                EP. {epNumber}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[#0B1628] dark:text-slate-200">
                {categoryLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#C9A86A]" />
                {tx(
                  `${readingMinutes} min de leitura`,
                  `${readingMinutes} min de lectura`,
                  `${readingMinutes} min read`,
                )}
              </span>
            </div>

            <h3
              id="script-preview-title"
              className="font-display text-lg sm:text-xl font-bold leading-snug tracking-tight text-[#0B1628] dark:text-white text-balance"
            >
              {data.titulo}
            </h3>

            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4B5563] dark:text-slate-300">
              <BookOpen className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#E5C77B] shrink-0" />
              {playable
                ? tx(
                    'Roteiro completo disponível · Vídeo publicado',
                    'Guión completo disponible · Video publicado',
                    'Full script available · Video published',
                  )
                : tx(
                    'Roteiro pronto · Vídeo em produção',
                    'Guión listo · Video en producción',
                    'Script ready · Video in production',
                  )}
            </p>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label={tx('Fechar prévia do roteiro', 'Cerrar vista previa del guión', 'Close script preview')}
            className="p-2 rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] text-[#4B5563] dark:text-slate-300 hover:bg-[#F7F8FA] dark:hover:bg-[#151F32] transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Chapter Tab Strip */}
        <nav
          aria-label={tx('Capítulos do roteiro', 'Capítulos del guión', 'Script chapters')}
          className="px-5 sm:px-7 py-2.5 border-b border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0A111E] overflow-x-auto shrink-0"
        >
          <div role="tablist" className="flex items-center gap-2 min-w-max">
            {chapters.map((chapter) => {
              const selected = chapter.id === activeChapter.id;
              return (
                <button
                  key={chapter.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveChapterId(chapter.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    selected
                      ? 'bg-[#0B1628] dark:bg-[#E5C77B] text-white dark:text-[#070E1C]'
                      : 'text-[#4B5563] dark:text-slate-300 hover:bg-white dark:hover:bg-[#151F32] border border-transparent hover:border-[#E5E7EB] dark:hover:border-[#1E293B]'
                  }`}
                >
                  {chapter.label}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Scrollable Body */}
        <div
          role="tabpanel"
          className="px-5 sm:px-7 py-6 overflow-y-auto flex-1 space-y-5"
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#0F3D91] dark:text-[#C9A86A]">
                {activeChapter.heading}
              </p>
              <span className="text-[11px] font-mono text-[#6B7280] dark:text-slate-400 tabular-nums shrink-0">
                {activeChapter.index}/{chapters.length}
              </span>
            </div>

            {activeChapter.id === 'script' ? (
              <blockquote className="p-4 sm:p-5 rounded-lg bg-[#F7F8FA] dark:bg-[#0A111E] border border-[#E5E7EB] dark:border-[#1E293B] text-sm sm:text-[15px] text-[#1F2937] dark:text-slate-200 leading-relaxed italic">
                &ldquo;{activeChapter.body}&rdquo;
              </blockquote>
            ) : (
              <p className="text-sm sm:text-[15px] text-[#1F2937] dark:text-slate-200 leading-relaxed">
                {activeChapter.body}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E5E7EB] dark:border-[#1E293B]">
            <p className="text-xs text-[#6B7280] dark:text-slate-400">
              <span className="font-semibold text-[#0B1628] dark:text-slate-200">
                {episode.speakerName}
              </span>{' '}
              · {data.speakerRole}
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={activeChapterIndex <= 0}
                onClick={() => {
                  if (activeChapterIndex > 0) {
                    setActiveChapterId(chapters[activeChapterIndex - 1].id);
                  }
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#E5E7EB] dark:border-[#1E293B] text-xs font-medium text-[#0B1628] dark:text-slate-200 hover:bg-[#F7F8FA] dark:hover:bg-[#151F32] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                {tx('Anterior', 'Anterior', 'Prev')}
              </button>
              <button
                type="button"
                disabled={activeChapterIndex < 0 || activeChapterIndex >= chapters.length - 1}
                onClick={() => {
                  if (activeChapterIndex >= 0 && activeChapterIndex < chapters.length - 1) {
                    setActiveChapterId(chapters[activeChapterIndex + 1].id);
                  }
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#E5E7EB] dark:border-[#1E293B] text-xs font-medium text-[#0B1628] dark:text-slate-200 hover:bg-[#F7F8FA] dark:hover:bg-[#151F32] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                {tx('Próximo', 'Siguiente', 'Next')}
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <p className="inline-flex items-center gap-2 text-xs text-[#6B7280] dark:text-slate-400">
            <Scale className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#C9A86A] shrink-0" />
            <span>{data.referenciaLegal}</span>
          </p>
        </div>

        {/* Footer: Prev/Next Episode + Single Primary CTA */}
        <footer className="px-5 sm:px-7 py-4 border-t border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0A111E] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!prevEpisode}
              onClick={() => prevEpisode && onSelectEpisode(prevEpisode.id)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-white dark:bg-[#0D1422] text-xs font-semibold text-[#0B1628] dark:text-slate-200 hover:border-[#0F3D91] dark:hover:border-[#C9A86A] disabled:opacity-40 disabled:cursor-not-allowed transition-colors tabular-nums"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {prevEpisode
                ? `EP. ${String(prevEpisode.ordem).padStart(2, '0')}`
                : tx('EP. anterior', 'EP. anterior', 'Prev EP.')}
            </button>
            <button
              type="button"
              disabled={!nextEpisode}
              onClick={() => nextEpisode && onSelectEpisode(nextEpisode.id)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-white dark:bg-[#0D1422] text-xs font-semibold text-[#0B1628] dark:text-slate-200 hover:border-[#0F3D91] dark:hover:border-[#C9A86A] disabled:opacity-40 disabled:cursor-not-allowed transition-colors tabular-nums"
            >
              {nextEpisode
                ? `EP. ${String(nextEpisode.ordem).padStart(2, '0')}`
                : tx('Próximo EP.', 'Siguiente EP.', 'Next EP.')}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleGoToDestination}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold text-white dark:text-[#070E1C] bg-[#0B1628] dark:bg-[#E5C77B] hover:bg-[#16233B] dark:hover:bg-[#F0D692] transition-colors"
          >
            {data.ctaTexto}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </footer>
      </div>
    </div>
  );
};
