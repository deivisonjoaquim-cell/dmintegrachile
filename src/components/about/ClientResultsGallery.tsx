import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import {
  formatSlideCounter,
  getLocalizedClientResults,
  getNextSlideIndex,
  getPrevSlideIndex,
} from '../../utils/aboutShowcase';
import { OptimizedImage } from '../OptimizedImage';

interface ClientResultsGalleryProps {
  /** 'full' for the dedicated Quem Somos page; 'compact' for embedded proof inside Home #sec-quem-somos */
  variant?: 'full' | 'compact';
  onViewMore?: () => void;
}

export const ClientResultsGallery: React.FC<ClientResultsGalleryProps> = ({
  variant = 'full',
  onViewMore,
}) => {
  const { locale, pickLocale } = useLanguage();
  const photos = useMemo(() => getLocalizedClientResults(locale), [locale]);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const closeLightbox = useCallback(() => setLightboxIndex(null), []);
  const handleNext = useCallback(() => {
    setLightboxIndex((prev) => (prev === null ? null : getNextSlideIndex(prev, photos.length)));
  }, [photos.length]);
  const handlePrev = useCallback(() => {
    setLightboxIndex((prev) => (prev === null ? null : getPrevSlideIndex(prev, photos.length)));
  }, [photos.length]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeLightbox();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        handleNext();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        handlePrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIndex, closeLightbox, handleNext, handlePrev]);

  const activePhoto = lightboxIndex !== null ? photos[lightboxIndex] || null : null;

  const eyebrow = pickLocale({
    'pt-BR': 'Clientes Atendidos · Conclusão de Processos Migratórios',
    'es-CL': 'Clientes Atendidos · Cierre de Procesos Migratorios',
    'en-US': 'Clients Served · Completed Immigration Journeys',
    'fr-FR': 'Clients Accompagnés · Clôture des Dossiers Migratoires',
    'it-IT': 'Clienti Seguiti · Conclusione delle Pratiche Migratorie',
  });

  const heading =
    variant === 'compact'
      ? pickLocale({
          'pt-BR': 'Clientes finalizando seus processos com a nossa consultoria',
          'es-CL': 'Clientes finalizando sus procesos con nuestra consultoría',
          'en-US': 'Clients concluding their immigration processes with our consultancy',
          'fr-FR': 'Nos clients finalisant leur démarche avec notre cabinet',
          'it-IT': 'Clienti che concludono la loro pratica con la nostra consulenza',
        })
      : pickLocale({
          'pt-BR': 'Resultados reais: clientes concluindo sua jornada migratória conosco',
          'es-CL': 'Resultados reales: clientes concluyendo su proceso migratorio con nosotros',
          'en-US': 'Real outcomes: clients concluding their immigration journey with us',
          'fr-FR': 'Résultats concrets : nos clients achevant leur parcours migratoire avec nous',
          'it-IT': 'Risultati reali: clienti che concludono il percorso migratorio con noi',
        });

  const subtitle = pickLocale({
    'pt-BR':
      'Cada registro marca o encerramento de um atendimento conduzido com transparência — da organização documental no Brasil à conclusão do processo junto à nossa consultoria no Chile.',
    'es-CL':
      'Cada imagen refleja el cierre de un acompañamiento transparente — desde la preparación documental inicial hasta la conclusión del proceso junto a nuestra consultoría en Chile.',
    'en-US':
      'Every photograph marks the close of a transparent, guided process — from initial document preparation to wrapping up the immigration case with our consultancy in Chile.',
    'fr-FR':
      'Chaque photo immortalise l’aboutissement d’un accompagnement transparent — de la préparation documentaire jusqu’à la clôture du dossier avec notre cabinet au Chili.',
    'it-IT':
      'Ogni foto testimonia la conclusione di un percorso trasparente — dalla preparazione documentale fino alla chiusura della pratica insieme alla nostra consulenza in Cile.',
  });

  const openPhotoLabel = pickLocale({
    'pt-BR': 'Ampliar foto',
    'es-CL': 'Ampliar foto',
    'en-US': 'Expand photo',
    'fr-FR': 'Agrandir la photo',
    'it-IT': 'Ingrandisci foto',
  });

  return (
    <div data-testid="client-results-gallery" className="space-y-8 sm:space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
        <div className="max-w-2xl space-y-2.5">
          <p className="text-xs font-semibold tracking-[0.08em] uppercase text-[#0F3D91] dark:text-[#C9A86A]">
            {eyebrow}
          </p>
          <h2
            className={
              variant === 'compact'
                ? 'font-display text-xl sm:text-2xl font-bold tracking-tight text-[#0B1628] dark:text-white leading-[1.15] text-balance'
                : 'font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#0B1628] dark:text-white leading-[1.12] text-balance'
            }
          >
            {heading}
          </h2>
          {variant === 'full' && (
            <p className="text-sm sm:text-base text-[#4B5563] dark:text-slate-300 leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>

        {variant === 'compact' && onViewMore ? (
          <button
            type="button"
            onClick={onViewMore}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F3D91] dark:text-[#C9A86A] hover:underline underline-offset-4 whitespace-nowrap shrink-0 self-start md:self-end"
          >
            {pickLocale({
              'pt-BR': 'Conhecer mais em Quem Somos',
              'es-CL': 'Conocer más en Quiénes Somos',
              'en-US': 'See more in About Us',
              'fr-FR': 'En savoir plus dans À Propos',
              'it-IT': 'Scopri di più in Chi Siamo',
            })}
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        ) : (
          <p className="text-xs sm:text-sm text-[#6B7280] dark:text-slate-400 max-w-xs md:text-right">
            {pickLocale({
              'pt-BR': 'Clique em qualquer registro para ampliar a foto em alta resolução.',
              'es-CL': 'Haz clic en cualquier imagen para verla en alta resolución.',
              'en-US': 'Select any photo to inspect it in full resolution.',
              'fr-FR': 'Cliquez sur une photo pour l’afficher en haute résolution.',
              'it-IT': 'Clicca su una foto per visualizzarla in alta risoluzione.',
            })}
          </p>
        )}
      </div>

      {/* Grade Fotográfica Editorial 4:3 — 100% limpa (sem textos/badges sobre os rostos ou RUT) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
        {photos.map((photo, index) => (
          <figure
            key={photo.id}
            data-testid={`client-result-card-${index}`}
            className="group rounded-2xl overflow-hidden border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0D1422] hover:border-[#B08D57]/70 dark:hover:border-[#C9A86A]/60 transition-colors flex flex-col"
          >
            <button
              type="button"
              onClick={() => setLightboxIndex(index)}
              aria-label={`${openPhotoLabel}: ${photo.title}`}
              className="relative block w-full aspect-[4/3] overflow-hidden bg-[#070E1C] text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0F3D91] dark:focus-visible:outline-[#E5C77B]"
            >
              <OptimizedImage
                src={photo.imageUrl}
                alt={photo.alt}
                placeholderTone="dark"
                sizes="(max-width: 768px) 100vw, 33vw"
                className={`w-full h-full object-cover ${photo.objectPosition} transition-transform duration-500 ease-out group-hover:scale-[1.03]`}
              />
              <span
                aria-hidden="true"
                className="absolute bottom-3 right-3 inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#070E1C]/75 text-white opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity"
              >
                <Maximize2 className="w-4 h-4" />
              </span>
            </button>

            <figcaption className="p-5 sm:p-6 space-y-2.5 flex-1 flex flex-col justify-between border-t border-[#E5E7EB] dark:border-[#1E293B]">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-[11px] font-medium text-[#0F3D91] dark:text-[#C9A86A]">
                  <span className="font-mono font-semibold tabular-nums">{photo.indexLabel}</span>
                  <span>{photo.milestoneLabel}</span>
                </div>
                <h3 className="font-display text-base sm:text-lg font-bold text-[#0B1628] dark:text-white leading-snug tracking-tight">
                  {photo.title}
                </h3>
                <p className="text-xs sm:text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">
                  {photo.caption}
                </p>
              </div>

              <div className="pt-3 mt-1 border-t border-[#F1F5F9] dark:border-[#1E293B] flex items-center justify-between gap-2 text-[11px] text-[#6B7280] dark:text-slate-400">
                <span>{photo.locationLabel}</span>
                <button
                  type="button"
                  onClick={() => setLightboxIndex(index)}
                  className="font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline underline-offset-2 whitespace-nowrap"
                >
                  {openPhotoLabel}
                </button>
              </div>
            </figcaption>
          </figure>
        ))}
      </div>

      {/* Lightbox Acessível em Alta Resolução */}
      {activePhoto && lightboxIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activePhoto.title}
          data-testid="client-results-lightbox"
          className="fixed inset-0 z-[90] bg-[#05080E]/90 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6"
          onClick={closeLightbox}
        >
          <div
            className="w-full max-w-3xl rounded-2xl overflow-hidden bg-[#0D1422] border border-white/15 text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-white/10">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  data-testid="client-lightbox-counter"
                  className="font-mono text-xs tabular-nums text-[#E5C77B] shrink-0"
                >
                  {formatSlideCounter(lightboxIndex, photos.length)}
                </span>
                <span aria-hidden="true" className="text-white/30">
                  ·
                </span>
                <p className="text-xs sm:text-sm font-medium text-slate-200 truncate">
                  {activePhoto.milestoneLabel}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  data-testid="client-lightbox-prev"
                  onClick={handlePrev}
                  aria-label={pickLocale({
                    'pt-BR': 'Foto anterior do cliente',
                    'es-CL': 'Foto anterior del cliente',
                    'en-US': 'Previous client photo',
                    'fr-FR': 'Photo précédente du client',
                    'it-IT': 'Foto precedente del cliente',
                  })}
                  className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 text-white transition-colors"
                >
                  <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  data-testid="client-lightbox-next"
                  onClick={handleNext}
                  aria-label={pickLocale({
                    'pt-BR': 'Próxima foto do cliente',
                    'es-CL': 'Siguiente foto del cliente',
                    'en-US': 'Next client photo',
                    'fr-FR': 'Photo suivante du client',
                    'it-IT': 'Prossima foto del cliente',
                  })}
                  className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 text-white transition-colors"
                >
                  <ChevronRight className="w-5 h-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  data-testid="client-lightbox-close"
                  onClick={closeLightbox}
                  aria-label={pickLocale({
                    'pt-BR': 'Fechar ampliação',
                    'es-CL': 'Cerrar vista ampliada',
                    'en-US': 'Close expanded view',
                    'fr-FR': 'Fermer l’aperçu',
                    'it-IT': 'Chiudi anteprima',
                  })}
                  className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-white/15 bg-white/10 hover:bg-white/20 text-white transition-colors"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="relative bg-[#05080E] aspect-[4/3] max-h-[70vh] w-full flex items-center justify-center overflow-hidden">
              <img
                src={activePhoto.imageUrl}
                alt={activePhoto.alt}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center"
              />
            </div>

            <div className="px-5 sm:px-6 py-4 border-t border-white/10 space-y-1">
              <p className="font-display text-base sm:text-lg font-bold text-white">
                {activePhoto.title}
              </p>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {activePhoto.caption}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
