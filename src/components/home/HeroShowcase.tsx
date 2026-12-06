import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Handshake,
  MessageCircle,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useLiveExchangeRate } from '../../hooks/useLiveExchangeRate';
import { formatBrlToClpLabel, formatClp1000ToBrlLabel } from '../../services/exchangeRateService';
import { formatClp } from '../../utils/chileCostOfLiving';
import { sanitizeHtml } from '../../utils/formatters';
import { shouldRenderHeroSecondaryCopy } from '../../utils/homeHeroHelpers';
import { prefetchRouteChunk } from '../../utils/routePrefetch';
import { OptimizedImage } from '../OptimizedImage';

const EASE_EXECUTIVE = [0.16, 1, 0.3, 1] as const;

const DEFAULT_HERO_PHOTO = '/src/assets/images/hero_santiago_twilight_1795635432589.jpg';

interface HeroShowcaseProps {
  eyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroHtml?: string;
  ctaPrimario: string;
  ctaSecundario: string;
  ctaDestino: string;
  whatsappUrl: string;
  imagemUrl?: string;
  heroDestaques: string[];
  onNavigateAction: (dest: string) => void;
}

export const HeroShowcase: React.FC<HeroShowcaseProps> = ({
  eyebrow,
  heroTitle,
  heroSubtitle,
  heroHtml,
  ctaPrimario,
  ctaSecundario,
  ctaDestino,
  whatsappUrl,
  imagemUrl,
  heroDestaques,
  onNavigateAction,
}) => {
  const { locale } = useLanguage();
  const isEs = locale === 'es-CL';
  const resolvedHeroImg = imagemUrl?.trim() || DEFAULT_HERO_PHOTO;
  const { rate: liveRate } = useLiveExchangeRate({ autoRefreshMs: 5 * 60 * 1000 });
  const [activeMilestone, setActiveMilestone] = useState<number>(0);
  const [quickBrlAmount, setQuickBrlAmount] = useState<number>(10000);

  const quickPresets = [5000, 10000, 15000];
  const convertedClp = Math.round(quickBrlAmount * liveRate.brlToClp);
  const convertedUf = liveRate.ufClp > 0 ? convertedClp / liveRate.ufClp : 0;

  const credentials = isEs
    ? [
        { value: '16 Rotas', label: 'Subcategorías migratorias', note: 'Decreto Supremo Nº 177/2022' },
        { value: 'Visto → RUT', label: 'Alcance directo claro', note: 'SERMIG, Estampado y Cédula (RUT)' },
        { value: 'Red Aliada', label: 'Especialistas indicados', note: 'Vivienda, traducciones y SII' },
        { value: 'Ley 21.325', label: 'Base jurídica chilena', note: 'Protocolo oficial SERMIG' },
      ]
    : [
        { value: '16 Rotas', label: 'Subcategorias analisadas', note: 'Mercosul, Trabalho, Família e Renda' },
        { value: 'Visto → RUT', label: 'Escopo direto transparente', note: 'SERMIG, Estampado e Cédula (RUT)' },
        { value: 'Rede Indicada', label: 'Parceiros independentes', note: 'Imóveis, traduções, cartório e SpA' },
        { value: 'Ley 21.325', label: 'Segurança jurídica real', note: 'Conformidade total com o SERMIG' },
      ];

  const showSecondaryHtml = shouldRenderHeroSecondaryCopy(heroSubtitle, heroHtml);

  const scopeMilestones = isEs
    ? [
        {
          step: '01',
          stageTag: 'Desde Brasil',
          title: 'Diagnóstico & Estrategia Legal',
          desc: 'Definimos tu visa ideal, checklist apostillado y cronograma exacto antes de viajar.',
          actionLabel: 'Iniciar diagnóstico',
          actionPath: '/diagnostico',
        },
        {
          step: '02',
          stageTag: 'Portal SERMIG',
          title: 'Protocolo SERMIG & Estampado',
          desc: 'Revisión técnica rigurosa, seguimiento de plazos y acompañamiento hasta el Estampado Electrónico.',
          actionLabel: 'Ver checklist y tasas',
          actionPath: '/ferramentas?tool=checklist',
        },
        {
          step: '03',
          stageTag: 'En Chile',
          title: 'Emisión de Cédula (RUT)',
          desc: 'Orientación completa para PDI, agendamiento en Registro Civil y emisión de tu RUT chileno.',
          actionLabel: 'Explorar red aliada',
          actionPath: '/parceiros',
        },
      ]
    : [
        {
          step: '01',
          stageTag: 'No Brasil',
          title: 'Diagnóstico & Rota Legal',
          desc: 'Definimos o visto ideal, checklist apostilado e cronograma documental antes do embarque.',
          actionLabel: 'Iniciar diagnóstico',
          actionPath: '/diagnostico',
        },
        {
          step: '02',
          stageTag: 'Portal SERMIG',
          title: 'Protocolo SERMIG & Estampado',
          desc: 'Conferência técnica rigorosa e acompanhamento contínuo até o Estampado Electrónico.',
          actionLabel: 'Ver checklist e taxas',
          actionPath: '/ferramentas?tool=checklist',
        },
        {
          step: '03',
          stageTag: 'No Chile',
          title: 'Emissão da Cédula (RUT)',
          desc: 'Orientação completa para registro na PDI, agendamento no Registro Civil e emissão do seu RUT.',
          actionLabel: 'Explorar rede parceira',
          actionPath: '/parceiros',
        },
      ];

  return (
    <section className="relative bg-[#070E1C] text-white overflow-hidden">
      {/* Full-bleed architectural photography with calibrated atmospheric scrim */}
      <div className="absolute inset-0 pointer-events-none select-none">
        <OptimizedImage
          src={resolvedHeroImg}
          alt={heroTitle}
          priority
          placeholderTone="dark"
          sizes="100vw"
          containerClassName="w-full h-full"
          className="w-full h-full object-cover object-center scale-[1.015]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#050B16]/96 via-[#070E1C]/80 to-[#070E1C]/42"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#070E1C] via-[#070E1C]/20 to-[#050B16]/45"
        />
        <div
          aria-hidden="true"
          className="absolute -top-24 left-1/3 w-[520px] h-[360px] rounded-full opacity-20 blur-3xl"
          style={{
            background: 'radial-gradient(circle, rgba(201,168,106,0.42) 0%, rgba(7,14,28,0) 70%)',
          }}
        />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 pt-9 pb-10 lg:pt-11 lg:pb-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left 7 Columns — Editorial Headline & Primary Conversion Actions */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE_EXECUTIVE }}
            className="lg:col-span-7 space-y-4"
          >
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="h-px w-9 bg-[#C9A86A]" />
              <p className="text-xs sm:text-[13px] font-semibold tracking-[0.09em] uppercase text-[#E5C77B]">
                {eyebrow}
              </p>
            </div>

            <h1 className="font-display text-[clamp(2rem,3.65vw,3.15rem)] font-bold tracking-[-0.032em] text-white leading-[1.07] text-balance">
              {heroTitle}
            </h1>

            <p className="text-base sm:text-[16.5px] text-slate-200 leading-[1.6] max-w-2xl">
              {heroSubtitle}
            </p>

            {showSecondaryHtml && heroHtml && (
              <div
                className="text-sm text-slate-300 leading-relaxed max-w-xl"
                dangerouslySetInnerHTML={{ __html: sanitizeHtml(heroHtml) }}
              />
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1.5">
              <button
                type="button"
                onMouseEnter={() => prefetchRouteChunk(ctaDestino || '/diagnostico')}
                onTouchStart={() => prefetchRouteChunk(ctaDestino || '/diagnostico')}
                onClick={() => onNavigateAction(ctaDestino || '/diagnostico')}
                className="group inline-flex items-center gap-2.5 px-6 py-3.5 rounded-lg text-sm font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] transition-all whitespace-nowrap shrink-0 shadow-[0_12px_32px_rgba(201,168,106,0.28)] hover:shadow-[0_14px_36px_rgba(201,168,106,0.38)]"
              >
                {ctaPrimario}
                <ArrowRight
                  className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </button>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-lg text-sm font-medium text-white border border-white/25 bg-white/[0.05] hover:bg-white/12 dark:hover:bg-[#162238] backdrop-blur-sm transition-colors whitespace-nowrap shrink-0"
              >
                <MessageCircle className="w-4 h-4 text-[#E5C77B]" aria-hidden="true" />
                {ctaSecundario}
              </a>
            </div>

            {heroDestaques.length > 0 && (
              <div className="pt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-200/90">
                {heroDestaques.map((item, idx) => (
                  <span key={idx} className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#E5C77B] shrink-0" aria-hidden="true" />
                    <span>{item}</span>
                  </span>
                ))}
              </div>
            )}
          </motion.div>

          {/* Right 5 Columns — Interactive Architectural Scope Dossier + Live CLP/BRL Reference */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08, ease: EASE_EXECUTIVE }}
            className="lg:col-span-5"
          >
            <div className="rounded-2xl border border-white/15 border-t-[#C9A86A]/65 bg-[#091224]/90 backdrop-blur-md overflow-hidden shadow-[0_28px_72px_rgba(0,0,0,0.52)]">
              <div className="p-5 sm:p-6 space-y-4">
                <div className="flex items-start justify-between gap-3 pb-3.5 border-b border-white/10">
                  <div className="space-y-1">
                    <p className="text-[11px] font-mono font-semibold uppercase tracking-[0.08em] text-[#E5C77B]">
                      {isEs ? 'Alcance Exclusivo · Inmigración' : 'Atuação Exclusiva · Imigração'}
                    </p>
                    <h2 className="font-display text-lg font-bold text-white leading-snug">
                      {isEs
                        ? 'Ruta Brasil → Chile hasta Visa y RUT'
                        : 'Rota Brasil → Chile até Visto e RUT'}
                    </h2>
                  </div>
                  <div className="w-9 h-9 rounded-lg bg-[#C9A86A]/15 border border-[#C9A86A]/35 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4 text-[#E5C77B]" aria-hidden="true" />
                  </div>
                </div>

                <ol className="space-y-2">
                  {scopeMilestones.map((item, idx) => {
                    const active = activeMilestone === idx;
                    return (
                      <li key={item.step}>
                        <button
                          type="button"
                          onMouseEnter={() => {
                            setActiveMilestone(idx);
                            prefetchRouteChunk(item.actionPath.split('?')[0]);
                          }}
                          onFocus={() => setActiveMilestone(idx)}
                          onClick={() => {
                            if (active) {
                              onNavigateAction(item.actionPath);
                            } else {
                              setActiveMilestone(idx);
                            }
                          }}
                          className={`w-full text-left rounded-xl p-3 border transition-all flex items-start gap-3 ${
                            active
                              ? 'border-[#C9A86A]/45 bg-white/[0.06]'
                              : 'border-white/5 bg-white/[0.02] hover:bg-white/[0.04]'
                          }`}
                        >
                          <span
                            className={`font-mono text-xs font-bold tabular-nums pt-0.5 shrink-0 ${
                              active ? 'text-[#E5C77B]' : 'text-slate-400'
                            }`}
                          >
                            {item.step}.
                          </span>
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-sm font-semibold text-white leading-snug">
                                {item.title}
                              </p>
                              <span className="font-mono text-[10px] text-[#C9A86A] whitespace-nowrap shrink-0">
                                {item.stageTag}
                              </span>
                            </div>
                            <p className="text-xs text-slate-300 leading-relaxed">{item.desc}</p>
                            {active && (
                              <span className="inline-flex items-center gap-1 pt-1 text-[11px] font-semibold text-[#E5C77B]">
                                {item.actionLabel}
                                <ArrowRight className="w-3 h-3" aria-hidden="true" />
                              </span>
                            )}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ol>

                {/* Live Real-Time CLP/BRL Reference Strip */}
                <div className="pt-4 border-t border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-200">
                      <TrendingUp className="w-3.5 h-3.5 text-[#E5C77B]" aria-hidden="true" />
                      {isEs ? 'Cambio CLP/BRL en tiempo real' : 'Câmbio CLP/BRL em tempo real'}
                    </span>
                    <button
                      type="button"
                      onMouseEnter={() => prefetchRouteChunk('/ferramentas')}
                      onClick={() => onNavigateAction('/ferramentas?tool=cidades')}
                      className="text-[11px] font-semibold text-[#60A5FA] hover:text-white transition-colors whitespace-nowrap shrink-0"
                    >
                      {isEs ? 'Simular costos →' : 'Simular custos →'}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg bg-[#060C18]/80 border border-white/10 px-3.5 py-2.5 font-mono text-[11px] tabular-nums">
                    <span className="text-white font-semibold">
                      {formatBrlToClpLabel(liveRate.brlToClp)}
                    </span>
                    <span className="text-[#E5C77B]">
                      {formatClp1000ToBrlLabel(liveRate.clp1000ToBrl)}
                    </span>
                    <span className="text-slate-400">1 UF = {formatClp(liveRate.ufClp)}</span>
                  </div>

                  {/* Interactive instant BRL → CLP / UF conversion preview */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <div
                      role="group"
                      aria-label={isEs ? 'Simulación rápida en reales' : 'Conversão rápida em reais'}
                      className="inline-flex items-center gap-1"
                    >
                      {quickPresets.map((amount) => {
                        const active = quickBrlAmount === amount;
                        return (
                          <button
                            key={amount}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setQuickBrlAmount(amount)}
                            className={`px-2 py-1 rounded-md font-mono text-[10.5px] font-semibold tabular-nums transition-colors ${
                              active
                                ? 'bg-[#E5C77B] text-[#070E1C]'
                                : 'bg-white/[0.05] text-slate-300 hover:bg-white/[0.11] hover:text-white'
                            }`}
                          >
                            R$ {amount / 1000}k
                          </button>
                        );
                      })}
                    </div>
                    <p className="font-mono text-[11px] tabular-nums text-slate-200">
                      ≈ <strong className="text-white">{formatClp(convertedClp)}</strong>
                      <span className="text-slate-400"> · {convertedUf.toFixed(1)} UF</span>
                    </p>
                  </div>
                </div>
              </div>

              {/* Subtle Partner Transparency Footer Strip */}
              <div className="px-6 sm:px-7 py-3.5 bg-[#060C18]/85 border-t border-white/10 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-[11px] text-slate-300 min-w-0">
                  <Handshake className="w-3.5 h-3.5 text-[#60A5FA] shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {isEs
                      ? 'Red curada de aliados inmobiliarios y contables'
                      : 'Indicação curada de parceiros imobiliários e contábeis'}
                  </span>
                </div>
                <button
                  type="button"
                  onMouseEnter={() => prefetchRouteChunk('/parceiros')}
                  onClick={() => onNavigateAction('/parceiros')}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#E5C77B] hover:text-white transition-colors whitespace-nowrap shrink-0"
                >
                  {isEs ? 'Ver red' : 'Parceiros'}
                  <ArrowRight className="w-3 h-3" aria-hidden="true" />
                </button>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Minimalist 4-column corporate credentials bar with subtle vertical hairlines */}
        <div className="mt-8 lg:mt-10 pt-6 border-t border-white/15 grid grid-cols-2 lg:grid-cols-4 gap-5 lg:gap-0 lg:divide-x lg:divide-white/12">
          {credentials.map((item, idx) => (
            <div
              key={item.label}
              className={`space-y-1 ${idx > 0 ? 'lg:pl-8' : ''} ${idx < credentials.length - 1 ? 'lg:pr-6' : ''}`}
            >
              <p className="font-mono text-xl sm:text-2xl font-semibold text-white tabular-nums tracking-tight">
                {item.value}
              </p>
              <p className="text-xs sm:text-sm font-semibold text-[#E5C77B]">{item.label}</p>
              <p className="text-xs text-slate-400 leading-relaxed">{item.note}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
