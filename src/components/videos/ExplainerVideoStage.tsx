import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Clock,
  FileText,
  MessageCircle,
  Play,
  Scale,
  Share2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { SiteLocale } from '../../utils/i18n';
import {
  EXPLAINER_CATEGORY_META,
  formatDurationLabel,
  getLocalizedEpisodeCopy,
  hasPlayableVideo,
  type ExplainerVideoEpisode,
} from '../../utils/explainerVideos';
import { buildWhatsAppUrl } from '../../utils/formatters';

interface ExplainerVideoStageProps {
  episode: ExplainerVideoEpisode;
  locale: SiteLocale;
  whatsapp: string;
  onNavigate: (path: string) => void;
  compact?: boolean;
  onCopyShareLink?: (episode: ExplainerVideoEpisode) => void;
  copiedShareId?: string | null;
}

const PLAYBACK_RATES = [1, 1.25, 1.5] as const;

export const ExplainerVideoStage: React.FC<ExplainerVideoStageProps> = ({
  episode,
  locale,
  whatsapp,
  onNavigate,
  compact = false,
  onCopyShareLink,
  copiedShareId,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [hasStarted, setHasStarted] = useState(false);
  const [muted, setMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<(typeof PLAYBACK_RATES)[number]>(1);
  const [transcriptOpen, setTranscriptOpen] = useState(!compact);
  const [videoError, setVideoError] = useState(false);

  const isEs = locale === 'es-CL';
  const copy = getLocalizedEpisodeCopy(episode, locale);
  const categoryMeta = EXPLAINER_CATEGORY_META[episode.categoria];
  const playable = hasPlayableVideo(episode) && !videoError;
  const epNumber = String(episode.ordem).padStart(2, '0');

  useEffect(() => {
    setHasStarted(false);
    setVideoError(false);
    setPlaybackRate(1);
    setTranscriptOpen(!compact);
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
      videoRef.current.playbackRate = 1;
    }
  }, [episode.id, compact]);

  const handleStartPlayback = () => {
    setHasStarted(true);
    const el = videoRef.current;
    if (!el) return;
    el.playbackRate = playbackRate;
    void el.play().catch(() => {
      // Keep native controls visible if browser autoplay policy blocks programmatic start
    });
  };

  const handleCycleRate = () => {
    const idx = PLAYBACK_RATES.indexOf(playbackRate);
    const nextRate = PLAYBACK_RATES[(idx + 1) % PLAYBACK_RATES.length];
    setPlaybackRate(nextRate);
    if (videoRef.current) {
      videoRef.current.playbackRate = nextRate;
    }
  };

  const handleToggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      if (videoRef.current) {
        videoRef.current.muted = next;
      }
      return next;
    });
  };

  const waUrl = buildWhatsAppUrl(
    whatsapp,
    isEs
      ? `¡Hola! Vi el guía "${copy.titulo}" en el sitio de D&M Integra Chile y quiero aclarar mi caso.`
      : `Olá! Assisti ao guia "${copy.titulo}" no site da D&M Integra Chile e gostaria de tirar uma dúvida sobre o meu caso.`,
  );

  return (
    <article className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl overflow-hidden">
      {/* 16:9 Cinema Stage */}
      <div className="relative aspect-video w-full bg-[#070E1C] overflow-hidden">
        {playable ? (
          <>
            <video
              ref={videoRef}
              key={episode.videoUrl}
              src={episode.videoUrl}
              poster={episode.posterUrl}
              controls={hasStarted}
              playsInline
              muted={muted}
              preload="metadata"
              aria-label={copy.titulo}
              onPlay={() => setHasStarted(true)}
              onError={() => setVideoError(true)}
              className="w-full h-full object-cover bg-[#070E1C]"
            />

            {!hasStarted && (
              <div className="absolute inset-0 flex flex-col justify-between p-4 sm:p-6 bg-gradient-to-t from-[#050B16]/90 via-[#050B16]/10 to-[#050B16]/35">
                <div className="flex items-center justify-between gap-3 text-[11px] sm:text-xs text-slate-100">
                  <span className="font-mono font-semibold tracking-wider text-[#E5C77B] tabular-nums drop-shadow-sm">
                    EP. {epNumber} · {isEs ? categoryMeta.es : categoryMeta.pt}
                  </span>
                  <span className="font-mono text-slate-100 tabular-nums drop-shadow-sm">
                    {formatDurationLabel(episode.duracaoSegundos)}
                  </span>
                </div>

                <div className="flex flex-wrap items-end justify-between gap-3 pt-10">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={handleStartPlayback}
                      aria-label={isEs ? `Reproducir video: ${copy.titulo}` : `Reproduzir vídeo: ${copy.titulo}`}
                      className="group inline-flex items-center gap-2.5 px-4 sm:px-5 py-2.5 sm:py-3 rounded-lg bg-[#E5C77B] hover:bg-[#F0D692] text-[#070E1C] font-semibold text-xs sm:text-sm shadow-[0_10px_28px_rgba(0,0,0,0.45)] transition-transform duration-200 hover:scale-[1.02] focus-visible:outline-2 focus-visible:outline-white shrink-0"
                    >
                      <Play className="w-4 h-4 fill-current shrink-0" />
                      <span>{isEs ? 'Ver explicación' : 'Assistir explicação'}</span>
                    </button>

                    <div className="hidden sm:block space-y-0.5 min-w-0">
                      <p className="text-xs font-semibold text-white truncate">{episode.speakerName}</p>
                      <p className="text-[11px] text-slate-300 truncate">
                        {isEs ? episode.speakerRoleEs : episode.speakerRolePt}
                      </p>
                    </div>
                  </div>

                  <span className="text-[11px] font-medium text-[#E5C77B] whitespace-nowrap drop-shadow-sm">
                    {isEs ? 'Audio original' : 'Áudio original'}
                  </span>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="relative w-full h-full flex flex-col justify-between p-5 sm:p-8 text-white">
            <img
              src={episode.posterUrl}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover opacity-22"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-br from-[#070E1C]/95 via-[#0B1628]/88 to-[#070E1C]/95"
            />

            <div className="relative z-10 flex items-center justify-between gap-3 text-xs text-slate-300">
              <span className="font-mono font-semibold text-[#E5C77B] tabular-nums">
                EP. {epNumber} · {isEs ? categoryMeta.es : categoryMeta.pt}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
                <Clock className="w-3.5 h-3.5 text-[#E5C77B]" />
                {isEs ? 'Video en producción' : 'Vídeo em produção'}
              </span>
            </div>

            <div className="relative z-10 my-auto max-w-xl space-y-3 py-4">
              <p className="text-xs font-semibold tracking-[0.06em] uppercase text-[#E5C77B]">
                {isEs
                  ? 'Resumen normativo disponible · Video en producción'
                  : 'Resumo normativo disponível · Vídeo em produção'}
              </p>
              <h3 className="font-display text-xl sm:text-2xl font-bold leading-snug text-white text-balance">
                {copy.titulo}
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed line-clamp-3">
                &ldquo;{copy.transcricao}&rdquo;
              </p>
            </div>

            <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10 text-[11px] text-slate-300">
              <span>
                {episode.speakerName} · {isEs ? episode.speakerRoleEs : episode.speakerRolePt}
              </span>
              <span className="text-[#E5C77B] font-medium">
                {isEs ? 'Checklist técnico liberado' : 'Checklist técnico liberado'}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Metadata & Utility Strip */}
      <div className="px-5 sm:px-7 py-5 sm:py-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E5E7EB] dark:border-[#1E293B]">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#6B7280] dark:text-slate-400">
            <span className="font-mono font-semibold text-[#0F3D91] dark:text-[#60A5FA] tabular-nums">
              EP. {epNumber}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-[#0B1628] dark:text-slate-200">
              {isEs ? categoryMeta.es : categoryMeta.pt}
            </span>
            {playable && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{formatDurationLabel(episode.duracaoSegundos)}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className={playable ? 'text-emerald-700 dark:text-emerald-400 font-medium' : 'text-[#6B7280] dark:text-slate-400'}>
              {playable
                ? isEs
                  ? 'Video disponible'
                  : 'Vídeo disponível'
                : isEs
                  ? 'Resumen normativo disponible · Video en producción'
                  : 'Resumo normativo disponível · Vídeo em produção'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {playable && (
              <>
                <button
                  type="button"
                  onClick={handleCycleRate}
                  aria-label={isEs ? `Velocidad de reproducción ${playbackRate}x` : `Velocidade de reprodução ${playbackRate}x`}
                  className="px-2.5 py-1.5 rounded-md border border-[#E5E7EB] dark:border-[#1E293B] text-xs font-mono font-semibold text-[#0B1628] dark:text-slate-200 hover:bg-[#F7F8FA] dark:hover:bg-[#151F32] transition-colors tabular-nums"
                >
                  {playbackRate}x
                </button>
                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={muted ? (isEs ? 'Activar sonido' : 'Ativar som') : isEs ? 'Silenciar video' : 'Silenciar vídeo'}
                  className="p-1.5 rounded-md border border-[#E5E7EB] dark:border-[#1E293B] text-[#0B1628] dark:text-slate-200 hover:bg-[#F7F8FA] dark:hover:bg-[#151F32] transition-colors"
                >
                  {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                </button>
              </>
            )}

            {onCopyShareLink && (
              <button
                type="button"
                onClick={() => onCopyShareLink(episode)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#E5E7EB] dark:border-[#1E293B] text-xs font-medium text-[#0B1628] dark:text-slate-200 hover:bg-[#F7F8FA] dark:hover:bg-[#151F32] transition-colors"
              >
                {copiedShareId === episode.id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>{isEs ? 'Enlace copiado' : 'Link copiado'}</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-3.5 h-3.5" />
                    <span>{isEs ? 'Compartir' : 'Compartilhar'}</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Title & Executive Summary */}
        <div className="space-y-2">
          <h3 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#0B1628] dark:text-white leading-snug text-balance">
            {copy.titulo}
          </h3>
          <p className="text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">
            {copy.resumo}
          </p>
        </div>

        {/* Key Practical Checkpoints */}
        <div className="space-y-2.5 pt-1">
          <p className="text-xs font-semibold tracking-[0.04em] uppercase text-[#0F3D91] dark:text-[#60A5FA]">
            {isEs ? 'Puntos clave del especialista' : 'Pontos-chave do especialista'}
          </p>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 text-xs sm:text-[13px] text-[#374151] dark:text-slate-300">
            {copy.pontosChave.map((point) => (
              <li key={point} className="flex items-start gap-2">
                <Check className="w-4 h-4 text-[#0F3D91] dark:text-[#E5C77B] shrink-0 mt-0.5" />
                <span className="leading-relaxed">{point}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Collapsible Transcript / Spoken Script */}
        <div className="border-t border-[#E5E7EB] dark:border-[#1E293B] pt-4">
          <button
            type="button"
            aria-expanded={transcriptOpen}
            onClick={() => setTranscriptOpen((prev) => !prev)}
            className="w-full flex items-center justify-between gap-3 text-left text-xs font-semibold text-[#0B1628] dark:text-slate-200 hover:text-[#0F3D91] dark:hover:text-[#60A5FA] transition-colors"
          >
            <span className="inline-flex items-center gap-2">
              <FileText className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
              {playable
                ? isEs
                  ? 'Transcripción completa del video'
                  : 'Transcrição completa da fala'
                : isEs
                  ? 'Guión oficial del especialista'
                  : 'Explicação na íntegra (roteiro oficial)'}
            </span>
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-200 ${transcriptOpen ? 'rotate-180' : ''}`}
            />
          </button>

          {transcriptOpen && (
            <blockquote className="mt-3 p-4 rounded-lg bg-[#F7F8FA] dark:bg-[#0A111E] border border-[#E5E7EB] dark:border-[#1E293B] text-xs sm:text-sm text-[#374151] dark:text-slate-300 leading-relaxed italic">
              &ldquo;{copy.transcricao}&rdquo;
            </blockquote>
          )}
        </div>

        {/* Legal Reference + Direct Conversion CTAs */}
        <div className="pt-4 border-t border-[#E5E7EB] dark:border-[#1E293B] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="inline-flex items-center gap-2 text-xs text-[#6B7280] dark:text-slate-400">
            <Scale className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#C9A86A] shrink-0" />
            <span>{copy.referenciaLegal}</span>
          </p>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate(episode.ctaDestino || '/diagnostico')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold text-white dark:text-[#070E1C] bg-[#0B1628] dark:bg-[#E5C77B] hover:bg-[#16233B] dark:hover:bg-[#F0D692] transition-colors"
            >
              {copy.ctaTexto}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] text-xs font-semibold text-[#0B1628] dark:text-slate-200 hover:bg-[#F7F8FA] dark:hover:bg-[#151F32] transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              {isEs ? 'Consultar por WhatsApp' : 'Tirar dúvida no WhatsApp'}
            </a>
          </div>
        </div>
      </div>
    </article>
  );
};
