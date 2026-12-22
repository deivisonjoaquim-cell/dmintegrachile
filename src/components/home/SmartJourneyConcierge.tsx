import React, { useMemo, useState } from 'react';
import { ArrowRight, Compass, MessageCircle } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { buildWhatsAppUrl } from '../../utils/formatters';
import {
  getFocusOptionsForPersona,
  resolveVisitorJourneyRecommendation,
  type VisitorFocusId,
  type VisitorPersonaId,
} from '../../utils/platformIntelligenceEngine';

interface SmartJourneyConciergeProps {
  whatsapp: string;
  onNavigate: (path: string) => void;
}

export const SmartJourneyConcierge: React.FC<SmartJourneyConciergeProps> = ({
  whatsapp,
  onNavigate,
}) => {
  const { locale, pickLocale } = useLanguage();
  const isEs = locale === 'es-CL';
  const isEn = locale === 'en-US';
  const tx = (pt: string, es: string, en: string) =>
    pickLocale({ 'pt-BR': pt, 'es-CL': es, 'en-US': en, 'fr-FR': en, 'it-IT': en });

  const [persona, setPersona] = useState<VisitorPersonaId>('mudar_chile');
  const [focus, setFocus] = useState<VisitorFocusId>('escolher_visto');

  const personas: Array<{ id: VisitorPersonaId; label: string }> = isEs
    ? [
        { id: 'mudar_chile', label: 'Quiero mudarme a Chile' },
        { id: 'ja_no_chile', label: 'Ya estoy en Chile' },
        { id: 'empresa_parceira', label: 'Soy empresa (Aliado)' },
        { id: 'ja_cliente', label: 'Ya soy cliente D&M' },
      ]
    : isEn
      ? [
          { id: 'mudar_chile', label: 'I want to move to Chile' },
          { id: 'ja_no_chile', label: 'I am already in Chile' },
          { id: 'empresa_parceira', label: 'I am a company (Partner)' },
          { id: 'ja_cliente', label: 'I am a D&M client' },
        ]
      : [
          { id: 'mudar_chile', label: 'Quero me mudar para o Chile' },
          { id: 'ja_no_chile', label: 'Já estou no Chile' },
          { id: 'empresa_parceira', label: 'Sou empresa (Parceiro)' },
          { id: 'ja_cliente', label: 'Já sou cliente D&M' },
        ];

  const focusOptions = useMemo(() => getFocusOptionsForPersona(persona, locale), [persona, locale]);

  const activeFocus = useMemo(() => {
    const valid = focusOptions.some((o) => o.id === focus);
    return valid ? focus : focusOptions[0]?.id || 'escolher_visto';
  }, [focusOptions, focus]);

  const recommendation = useMemo(
    () => resolveVisitorJourneyRecommendation(persona, activeFocus, locale),
    [persona, activeFocus, locale],
  );

  const handleSelectPersona = (next: VisitorPersonaId) => {
    setPersona(next);
    const nextOptions = getFocusOptionsForPersona(next, locale);
    if (nextOptions[0]) setFocus(nextOptions[0].id);
  };

  return (
    <section
      aria-labelledby="smart-concierge-heading"
      className="bg-white dark:bg-[#0B1220] border-b border-[#E5E7EB] dark:border-[#1E293B]"
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-10 lg:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* LEFT: 2-TAP GUIDED SELECTOR */}
          <div className="lg:col-span-7 space-y-5">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F3D91] dark:text-[#E5C77B]">
                <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {tx(
                    'Guia inteligente · Por onde começar?',
                    'Asistente de inicio rápido',
                    'Quick-start guide · Where to begin?',
                  )}
                </span>
              </div>
              <h2
                id="smart-concierge-heading"
                className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#0B1628] dark:text-white text-balance"
              >
                {tx(
                  'Escolha seu momento e vá direto para o melhor próximo passo',
                  'Cuéntanos tu momento y te llevamos directo al paso correcto',
                  'Pick your current stage and go straight to the right next step',
                )}
              </h2>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#4B5563] dark:text-slate-400">
                {tx(
                  '1. Qual é o seu perfil hoje?',
                  '1. ¿Cuál es tu perfil hoy?',
                  '1. What describes your situation today?',
                )}
              </p>
              <div
                className="flex flex-wrap gap-2"
                role="group"
                aria-label={tx('Perfil do visitante', 'Perfil del visitante', 'Visitor profile')}
              >
                {personas.map((item) => {
                  const active = persona === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleSelectPersona(item.id)}
                      className={`px-3.5 py-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#0B1628] dark:bg-[#E5C77B] text-white dark:text-[#0B1628] border-[#0B1628] dark:border-[#E5C77B]'
                          : 'bg-[#F7F8FA] dark:bg-[#111C30] text-[#374151] dark:text-slate-200 border-[#E5E7EB] dark:border-[#1E2E47] hover:border-[#0F3D91]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#4B5563] dark:text-slate-400">
                {tx(
                  '2. O que você precisa resolver agora?',
                  '2. ¿Qué necesitas resolver primero?',
                  '2. What do you need to solve first?',
                )}
              </p>
              <div
                className="flex flex-wrap gap-2"
                role="group"
                aria-label={tx('Objetivo principal', 'Objetivo principal', 'Primary goal')}
              >
                {focusOptions.map((item) => {
                  const active = activeFocus === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setFocus(item.id)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors text-left ${
                        active
                          ? 'bg-[#0F3D91]/10 dark:bg-[#1E3A5F] text-[#0F3D91] dark:text-[#93C5FD] border-[#0F3D91]/50 dark:border-[#60A5FA]'
                          : 'bg-white dark:bg-[#0D1422] text-[#4B5563] dark:text-slate-300 border-[#E5E7EB] dark:border-[#1E293B] hover:border-[#0F3D91]/50'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* RIGHT: TAILORED INSTANT RECOMMENDATION */}
          <div className="lg:col-span-5 rounded-xl bg-[#070E1C] text-white p-6 border border-white/10 flex flex-col justify-between gap-5">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                <span className="font-mono font-semibold text-[#E5C77B]">
                  {tx('Caminho recomendado', 'Recomendación inmediata', 'Recommended path')}
                </span>
                <span className="font-mono tabular-nums">{recommendation.estimatedTime}</span>
              </div>
              <h3 className="font-display text-lg font-bold text-white leading-snug">
                {recommendation.title}
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {recommendation.summary}
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => onNavigate(recommendation.primaryAction.path)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#E5C77B] hover:bg-[#F0D692] text-[#070E1C] text-xs font-bold transition-colors whitespace-nowrap"
                >
                  {recommendation.primaryAction.label}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <a
                  href={buildWhatsAppUrl(whatsapp, recommendation.whatsappText)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200 hover:text-[#E5C77B] transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-[#E5C77B]" />
                  {tx('Falar no WhatsApp', 'Hablar por WhatsApp', 'Chat on WhatsApp')}
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Índice Rápido da Página Inicial (não-sticky, 1 clique até cada seção) */}
        <nav
          aria-label={tx('Navegação rápida da página', 'Navegación rápida de la página', 'Quick page navigation')}
          className="mt-8 pt-5 border-t border-[#E5E7EB] dark:border-[#1E293B] flex flex-wrap items-center gap-x-5 gap-y-2 text-xs"
        >
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-slate-400 shrink-0">
            {tx('Ir direto para:', 'Ir directo a:', 'Jump to:')}
          </span>
          {[
            { id: 'sec-servicos', pt: 'Serviços & Planos', es: 'Servicios y Planes', en: 'Services & Plans' },
            { id: 'sec-ferramentas', pt: 'Câmbio & Ferramentas', es: 'Cambio y Herramientas', en: 'FX & Tools' },
            { id: 'sec-como-funciona', pt: 'Como Funciona', es: 'Cómo Funciona', en: 'How It Works' },
            { id: 'sec-quem-somos', pt: 'Quem Somos', es: 'Quiénes Somos', en: 'About Us' },
            { id: 'sec-parceiros', pt: 'Parceiros', es: 'Aliados', en: 'Partners' },
            { id: 'guias-em-video', pt: 'Vídeos', es: 'Videos', en: 'Videos' },
            { id: 'sec-faq', pt: 'Dúvidas & IA', es: 'Dudas e IA', en: 'FAQ & Legal Guide' },
          ].map((anchor) => (
            <button
              key={anchor.id}
              type="button"
              onClick={() => {
                const target = document.getElementById(anchor.id);
                if (target) {
                  target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
              }}
              className="font-medium text-[#475569] dark:text-slate-300 hover:text-[#0F3D91] dark:hover:text-[#E5C77B] transition-colors whitespace-nowrap"
            >
              {tx(anchor.pt, anchor.es, anchor.en)}
            </button>
          ))}
        </nav>
      </div>
    </section>
  );
};
