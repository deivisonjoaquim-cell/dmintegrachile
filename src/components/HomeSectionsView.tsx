import React, { Suspense, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  MessageCircle,
  Search,
  X,
} from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useLanguage } from '../contexts/LanguageContext';
import type {
  EmpresaConfig,
  LegalSource,
  PartnerPublic,
  SiteContent,
  SiteSectionKey,
} from '../types/domain';
import { fetchPublicClientTestimonials } from '../services/firestoreService';
import { mergeVerifiedTestimonials } from '../utils/clientTestimonials';
import { lazyWithRetry } from '../utils/dynamicImportRecovery';
import { matchFaqToToolCta } from '../utils/faqToolLinks';
import { buildWhatsAppUrl, openExternalSafe, sanitizeHtml } from '../utils/formatters';
import { prefetchRouteChunk } from '../utils/routePrefetch';
import { OptimizedImage } from './OptimizedImage';
import { HeroShowcase } from './home/HeroShowcase';
import { SmartJourneyConcierge } from './home/SmartJourneyConcierge';

const HomeDecisionToolsHub = lazyWithRetry(() =>
  import('./home/HomeDecisionToolsHub').then((m) => ({ default: m.HomeDecisionToolsHub })),
);
const HomePlanningHub = lazyWithRetry(() =>
  import('./home/HomePlanningHub').then((m) => ({ default: m.HomePlanningHub })),
);
const HomeExperienceHub = lazyWithRetry(() =>
  import('./home/HomeExperienceHub').then((m) => ({ default: m.HomeExperienceHub })),
);
const HomeVideoGuidesShowcase = lazyWithRetry(() =>
  import('./home/HomeVideoGuidesShowcase').then((m) => ({ default: m.HomeVideoGuidesShowcase })),
);
const HomeLegalizationGuideSection = lazyWithRetry(() =>
  import('./home/HomeLegalizationGuideSection').then((m) => ({ default: m.HomeLegalizationGuideSection })),
);
const TrustedPartnersShowcase = lazyWithRetry(() =>
  import('./partners/TrustedPartnersShowcase').then((m) => ({ default: m.TrustedPartnersShowcase })),
);
const ClientResultsGallery = lazyWithRetry(() =>
  import('./about/ClientResultsGallery').then((m) => ({ default: m.ClientResultsGallery })),
);
const FaqLegalAiAssistant = lazyWithRetry(() =>
  import('./home/FaqLegalAiAssistant').then((m) => ({ default: m.FaqLegalAiAssistant })),
);

const HomeSectionFallback: React.FC<{ heightClass?: string }> = ({ heightClass = 'min-h-[260px]' }) => (
  <div className={`w-full ${heightClass} animate-pulse bg-slate-100/70 dark:bg-white/[0.02]`} aria-hidden="true" />
);

const ANDES_HORIZON_BANNER = '/src/assets/images/andes_horizon_banner_1795635435326.jpg';
const EASE_EXECUTIVE = [0.16, 1, 0.3, 1] as const;

export interface ServiceItemMeta {
  numero: string;
  titulo: string;
  descricao: string;
  paraQuem?: string;
  subcategoriaTipica?: string;
  faixaPrazo?: string;
}

interface HomeSectionsViewProps {
  empresa: EmpresaConfig;
  siteContent: SiteContent[];
  partnersPublic: PartnerPublic[];
  onNavigate: (path: string) => void;
  onOpenLawModal?: () => void;
  onOpenCalendly?: () => void;
  previewMode?: boolean;
}

export const HomeSectionsView: React.FC<HomeSectionsViewProps> = ({
  empresa,
  siteContent,
  partnersPublic,
  onNavigate,
  onOpenLawModal,
  onOpenCalendly,
  previewMode = false,
}) => {
  const { locale, t, translateText, pickLocale } = useLanguage();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [expandAllFaq, setExpandAllFaq] = useState(false);
  const [faqQuery, setFaqQuery] = useState('');
  const [serviceDrawer, setServiceDrawer] = useState<ServiceItemMeta | null>(null);

  useEffect(() => {
    if (!serviceDrawer) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setServiceDrawer(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [serviceDrawer]);

  // Inject Schema.org FAQPage JSON-LD for rich search snippets on Home
  useEffect(() => {
    if (previewMode || typeof document === 'undefined') return;
    const faqSection = siteContent.find((s) => s.secao === 'faq' && s.ativo);
    const rawQuestions =
      ((faqSection?.metadados as Record<string, unknown> | undefined)?.perguntas as
        | Array<{ pergunta: string; resposta: string }>
        | undefined) || [];
    if (rawQuestions.length === 0) return;

    const scriptId = 'dm-integra-faq-jsonld';
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: rawQuestions.slice(0, 12).map((item) => ({
        '@type': 'Question',
        name: translateText(item.pergunta),
        acceptedAnswer: {
          '@type': 'Answer',
          text: translateText(item.resposta),
        },
      })),
    });

    return () => {
      const existing = document.getElementById(scriptId);
      if (existing) existing.remove();
    };
  }, [siteContent, previewMode, translateText]);

  const density = empresa.layoutConfig?.densidadeSecoes || 'equilibrada';
  const sectionPad =
    density === 'compacta' ? 'py-16 lg:py-20' : density === 'ampla' ? 'py-24 lg:py-32' : 'py-20 lg:py-28';

  const hasExplicitPartnersSection = useMemo(
    () => siteContent.some((s) => s.secao === 'parceiros'),
    [siteContent],
  );

  const hasExplicitVideosSection = useMemo(
    () => siteContent.some((s) => s.secao === 'videos' && s.ativo),
    [siteContent],
  );

  const orderedSections = useMemo(
    () => [...siteContent].filter((s) => s.ativo && s.secao !== 'rodape').sort((a, b) => a.ordem - b.ordem),
    [siteContent],
  );

  const [cloudTestimonials, setCloudTestimonials] = useState<
    Awaited<ReturnType<typeof fetchPublicClientTestimonials>>
  >([]);

  useEffect(() => {
    if (previewMode) return;
    let active = true;
    void fetchPublicClientTestimonials()
      .then((rows) => {
        if (active) setCloudTestimonials(rows);
      })
      .catch(() => {
        // Silent fallback: legacy or empty list hides section cleanly
      });
    return () => {
      active = false;
    };
  }, [previewMode]);

  const authorizedTestimonials = useMemo(
    () => mergeVerifiedTestimonials(cloudTestimonials, empresa.depoimentosAutorizados, 12),
    [cloudTestimonials, empresa.depoimentosAutorizados],
  );

  const whatsappHeroUrl = buildWhatsAppUrl(empresa.whatsapp, t.hero.waGreeting);

  const navigateAction = (dest: string) => {
    if (previewMode) return;
    if (dest.startsWith('http')) {
      openExternalSafe(dest);
    } else {
      onNavigate(dest);
    }
  };

  const renderPartnersGrid = (
    sec: { titulo: string; subtitulo: string; conteudoHtml?: string; ctaTexto?: string; ctaDestino?: string; metadados?: Record<string, unknown> },
    keyId: string,
  ) => {
    const meta = (sec.metadados || {}) as Record<string, unknown>;
    const maxItens = Math.max(6, Number(meta.maxItens || 6));
    return (
      <Suspense key={keyId} fallback={<HomeSectionFallback heightClass="min-h-[320px]" />}>
        <TrustedPartnersShowcase
          variant="home"
        locale={locale}
        whatsapp={empresa.whatsapp}
        partnersPublic={partnersPublic}
        sectionPad={sectionPad}
        eyebrow={
          translateText(String(meta.eyebrow || '')) ||
          pickLocale({
            'pt-BR': 'Parceiros de Confiança · Ponte de Indicação Curada',
            'es-CL': 'Aliados de Confianza · Puente de Derivación',
            'en-US': 'Trusted Partners · Curated Referral Bridge',
            'fr-FR': 'Partenaires de Confiance · Réseau Sélectionné',
            'it-IT': 'Partner di Fiducia · Rete Selezionata',
          })
        }
        title={translateText(sec.titulo)}
        subtitle={translateText(sec.subtitulo)}
        ctaLabel={translateText(sec.ctaTexto) || t.sections.partnersDefaultCta}
        ctaDestination={sec.ctaDestino || '/parceiros'}
        maxLiveItems={maxItens}
        onNavigate={navigateAction}
      />
      </Suspense>
    );
  };

  const renderSection = (sec: SiteContent) => {
    const key: SiteSectionKey = sec.secao;
    const meta = (sec.metadados || {}) as Record<string, unknown>;
    const imgFitClass = meta.imagemObjectFit === 'contain' ? 'object-contain bg-slate-50 dark:bg-[#111C30] p-3' : 'object-cover';

    if (key === 'hero') {
      const rawDestaques = (meta.destaques as string[] | undefined) || [
        'Atendimento humano e direto em português',
        'Rigor técnico no SERMIG e Cédula (RUT)',
        'Rede de parceiros indicados para demandas complementares',
      ];
      const heroDestaques = rawDestaques.map((d) => translateText(d));
      const eyebrow = translateText(meta.eyebrow as string | undefined) || t.hero.defaultEyebrow;
      const ctaPrimario =
        translateText(sec.ctaTexto || (meta.ctaPrimario as string | undefined)) || t.hero.defaultPrimaryCta;
      const ctaSecundario =
        translateText(meta.ctaSecundario as string | undefined) || t.hero.defaultSecondaryCta;

      const DEFAULT_HERO_TITLE =
        'Assessoria de imigração para o Chile: do protocolo no SERMIG à emissão do RUT.';
      const rawHeroTitle = !sec.titulo ? DEFAULT_HERO_TITLE : sec.titulo;

      return (
        <React.Fragment key={sec.id}>
          <HeroShowcase
            eyebrow={eyebrow}
            heroTitle={translateText(rawHeroTitle)}
            heroSubtitle={translateText(sec.subtitulo)}
            heroHtml={translateText(sec.conteudoHtml)}
            ctaPrimario={ctaPrimario}
            ctaSecundario={ctaSecundario}
            ctaDestino={sec.ctaDestino || '/diagnostico'}
            whatsappUrl={whatsappHeroUrl}
            imagemUrl={sec.imagemUrl}
            heroDestaques={heroDestaques}
            onNavigateAction={navigateAction}
          />
          <SmartJourneyConcierge
            whatsapp={empresa.whatsapp}
            onNavigate={navigateAction}
          />
        </React.Fragment>
      );
    }

    if (key === 'servicos') {
      const servicosItens = (meta.itens as ServiceItemMeta[] | undefined) || [];
      const showComparator = meta.mostrarComparador !== false;
      const plans = t.services.plans;

      return (
        <React.Fragment key={sec.id}>
          <section
            id="sec-servicos"
            className={`${sectionPad} bg-[#F7F8FA] dark:bg-[#070B12] text-[#0B1628] dark:text-white scroll-mt-20`}
          >
            <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-16 lg:space-y-20">
            {/* 1. Áreas de Prática — Editorial header with CMS photo + Hairline-separated grid */}
            <div className="space-y-12">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
                <div className={`${sec.imagemUrl && meta.varianteLayout !== 'sem-imagem' ? 'lg:col-span-7' : 'lg:col-span-8'} space-y-3`}>
                  <p className="text-xs font-semibold tracking-[0.06em] text-[#0F3D91] dark:text-[#60A5FA]">
                    {translateText(meta.eyebrow as string | undefined) || t.services.defaultEyebrow}
                  </p>
                  <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight leading-[1.12] text-[#0B1628] dark:text-white text-balance">
                    {translateText(sec.titulo)}
                  </h2>
                  <p className="text-sm sm:text-base text-[#4B5563] dark:text-slate-300 leading-relaxed max-w-2xl pt-1">
                    {translateText(sec.subtitulo)}
                  </p>
                </div>

                {sec.imagemUrl && meta.varianteLayout !== 'sem-imagem' && (
                  <div className="lg:col-span-5">
                    <div className="aspect-[16/10] rounded-2xl overflow-hidden border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0D1422] shadow-[0_20px_48px_-24px_rgba(7,14,28,0.22)]">
                      <OptimizedImage
                        src={sec.imagemUrl}
                        alt={translateText(sec.titulo)}
                        sizes="(max-width: 1024px) 100vw, 40vw"
                        className={`w-full h-full ${imgFitClass}`}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 border-t border-[#E5E7EB] dark:border-[#1E293B]">
                {servicosItens.map((item, idx) => {
                  const localizedItem: ServiceItemMeta = {
                    ...item,
                    titulo: translateText(item.titulo),
                    descricao: translateText(item.descricao),
                  };
                  return (
                    <div
                      key={item.numero}
                      className={`group py-8 sm:py-10 px-4 sm:px-6 -mx-4 sm:mx-0 border-b border-[#E5E7EB] dark:border-[#1E293B] hover:bg-white dark:hover:bg-[#0D1422] transition-colors flex flex-col justify-between gap-6 ${
                        idx % 2 === 0 ? 'md:pr-10 md:border-r' : 'md:pl-10'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-xs font-bold text-[#8C6D14] dark:text-[#C9A86A] tabular-nums">
                            {localizedItem.numero}.
                          </span>
                          <span
                            aria-hidden="true"
                            className="h-px w-6 bg-[#C9A86A]/45 group-hover:w-12 group-hover:bg-[#C9A86A] transition-all duration-300"
                          />
                        </div>
                        <h3 className="font-display text-xl font-bold tracking-tight text-[#0B1628] dark:text-white group-hover:text-[#0F3D91] dark:group-hover:text-[#E5C77B] transition-colors">
                          {localizedItem.titulo}
                        </h3>
                        <p className="text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed max-w-lg">
                          {localizedItem.descricao}
                        </p>
                      </div>
                      <div>
                        <button
                          type="button"
                          onClick={() => !previewMode && setServiceDrawer(localizedItem)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline underline-offset-4"
                        >
                          {t.services.learnMore}
                          <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 2. Modalidades de Assessoria — Clean 3-column Corporate Tier Comparison */}
            <div className="space-y-10">
              <div className="max-w-3xl space-y-3">
                <p className="text-xs font-semibold tracking-[0.08em] uppercase text-[#0F3D91] dark:text-[#C9A86A]">
                  {t.services.plansKicker}
                </p>
                <h3 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#0B1628] dark:text-white text-balance">
                  {t.services.plansTitle}
                </h3>
                <p className="text-sm sm:text-base text-[#4B5563] dark:text-slate-300 leading-relaxed">
                  {t.services.plansSubtitlePrefix}
                  <strong className="text-[#0B1628] dark:text-white">{t.services.plansOrientativaBold}</strong>
                  {t.services.plansOrientativaDesc}
                  <strong className="text-[#0B1628] dark:text-white">{t.services.plansCompletaBold}</strong>
                  {t.services.plansCompletaDesc}
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
                {/* Tier 1: Diagnóstico Gratuito */}
                <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] hover:border-[#CBD5E1] dark:hover:border-[#334155] rounded-2xl p-8 flex flex-col justify-between gap-8 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-24px_rgba(7,14,28,0.18)]">
                  <div className="space-y-5">
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold tracking-[0.04em] text-[#6B7280] dark:text-slate-400">
                        {plans.diagnostico_gratuito.kicker}
                      </p>
                      <h4 className="font-display text-xl font-bold text-[#0B1628] dark:text-white">
                        {plans.diagnostico_gratuito.nome}
                      </h4>
                      <p className="text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">
                        {plans.diagnostico_gratuito.subtitulo}
                      </p>
                    </div>
                    <p className="text-xs font-medium text-[#0B1628] dark:text-slate-200 pt-4 border-t border-[#E5E7EB] dark:border-[#1E293B]">
                      {plans.diagnostico_gratuito.escopoPrefix} {plans.diagnostico_gratuito.responsavelProtocolo}
                    </p>
                    <ul className="space-y-3 text-xs sm:text-[13px] text-[#4B5563] dark:text-slate-300">
                      {plans.diagnostico_gratuito.inclui.map((item) => (
                        <li key={item} className="flex items-start gap-2.5">
                          <Check className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA] shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateAction('/diagnostico')}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg border border-[#D1D5DB] dark:border-[#334155] text-xs font-semibold text-[#0B1628] dark:text-white hover:bg-[#F7F8FA] dark:hover:bg-[#151F32] transition-colors"
                  >
                    {plans.diagnostico_gratuito.cta}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Tier 2: Consultoria Orientativa */}
                <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] border-t-2 border-t-[#0F3D91] dark:border-t-[#60A5FA] rounded-2xl p-8 flex flex-col justify-between gap-8 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-24px_rgba(15,61,145,0.22)]">
                  <div className="space-y-5">
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold tracking-[0.04em] text-[#0F3D91] dark:text-[#60A5FA]">
                        {plans.orientativa.kicker}
                      </p>
                      <h4 className="font-display text-xl font-bold text-[#0B1628] dark:text-white">
                        {plans.orientativa.nome}
                      </h4>
                      <p className="text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">
                        {plans.orientativa.subtitulo}
                      </p>
                    </div>
                    <p className="text-xs font-medium text-[#0B1628] dark:text-slate-200 pt-4 border-t border-[#E5E7EB] dark:border-[#1E293B]">
                      {plans.orientativa.escopoPrefix} {plans.orientativa.responsavelProtocolo}
                    </p>
                    <ul className="space-y-3 text-xs sm:text-[13px] text-[#4B5563] dark:text-slate-300">
                      {plans.orientativa.inclui.map((item) => (
                        <li key={item} className="flex items-start gap-2.5">
                          <Check className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA] shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <a
                    href={buildWhatsAppUrl(empresa.whatsapp, plans.orientativa.waMessage || '')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg text-xs font-semibold text-white dark:text-[#0B1628] bg-[#0B1628] dark:bg-white hover:bg-[#16233B] dark:hover:bg-slate-200 transition-colors"
                  >
                    {plans.orientativa.cta}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </div>

                {/* Tier 3: Consultoria Completa (Destaque Executivo) */}
                <div className="relative overflow-hidden bg-[#070E1C] dark:bg-[#111E33] border border-[#C9A86A]/55 border-t-2 border-t-[#E5C77B] text-white rounded-2xl p-8 flex flex-col justify-between gap-8 shadow-[0_24px_56px_-18px_rgba(7,14,28,0.42)] transition-all duration-300 hover:-translate-y-0.5">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-20 -right-16 w-56 h-56 rounded-full opacity-25 blur-3xl"
                    style={{
                      background: 'radial-gradient(circle, rgba(229,199,123,0.45) 0%, rgba(7,14,28,0) 70%)',
                    }}
                  />
                  <div className="relative space-y-5">
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold tracking-[0.06em] uppercase text-[#E5C77B]">
                        {plans.completa.kicker}
                      </p>
                      <h4 className="font-display text-xl font-bold text-white">
                        {plans.completa.nome}
                      </h4>
                      <p className="text-sm text-slate-300 leading-relaxed">
                        {plans.completa.subtitulo}
                      </p>
                    </div>
                    <p className="text-xs font-medium text-slate-200 pt-4 border-t border-white/15">
                      {plans.completa.escopoPrefix} {plans.completa.responsavelProtocolo}
                    </p>
                    <ul className="space-y-3 text-xs sm:text-[13px] text-slate-200">
                      {plans.completa.inclui.map((item) => (
                        <li key={item} className="flex items-start gap-2.5">
                          <Check className="w-4 h-4 text-[#E5C77B] shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <a
                    href={buildWhatsAppUrl(empresa.whatsapp, plans.completa.waMessage || '')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="relative w-full inline-flex items-center justify-center gap-2 px-4 py-3.5 rounded-lg text-xs font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] transition-colors shadow-[0_8px_24px_rgba(201,168,106,0.22)]"
                  >
                    {plans.completa.cta}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>

              <Suspense fallback={<HomeSectionFallback heightClass="min-h-[300px]" />}>
                <HomeDecisionToolsHub
                  whatsapp={empresa.whatsapp}
                  showRouteComparator={showComparator}
                  onNavigateAction={navigateAction}
                />
              </Suspense>
            </div>
          </div>
          </section>

          {/* Dedicated Alternating Section: Live CLP/BRL Exchange Rate & 9 Free Interactive Tools Hub */}
          <Suspense fallback={<HomeSectionFallback heightClass="min-h-[420px]" />}>
            <HomePlanningHub
              sectionPad={sectionPad}
              onNavigateAction={navigateAction}
            />
          </Suspense>
        </React.Fragment>
      );
    }

    if (key === 'como_funciona') {
      return (
        <Suspense key={sec.id} fallback={<HomeSectionFallback heightClass="min-h-[360px]" />}>
          <HomeExperienceHub
            sectionPad={sectionPad}
            eyebrow={meta.eyebrow ? translateText(String(meta.eyebrow)) : undefined}
            title={translateText(sec.titulo)}
            subtitle={translateText(sec.subtitulo)}
            imagemUrl={sec.imagemUrl}
            whatsapp={empresa.whatsapp}
            onNavigateAction={navigateAction}
          />
        </Suspense>
      );
    }

    if (key === 'diferenciais') {
      const difItens = (meta.itens as { titulo: string; descricao: string }[] | undefined) || [];
      const noImage = meta.varianteLayout === 'sem-imagem' || !sec.imagemUrl;
      const imageRight = meta.varianteLayout === 'imagem-direita';

      return (
        <section
          id="sec-diferenciais"
          key={sec.id}
          className={`${sectionPad} bg-[#F7F8FA] dark:bg-[#070B12] text-[#0B1628] dark:text-white cv-auto scroll-mt-20`}
        >
          <div className="max-w-7xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-stretch">
            {!noImage && (
              <div className={`lg:col-span-5 ${imageRight ? 'lg:order-2' : 'lg:order-1'}`}>
                <div className="h-80 lg:h-full min-h-[360px] rounded-xl overflow-hidden border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0D1422]">
                  <OptimizedImage
                    src={sec.imagemUrl}
                    alt={translateText(sec.titulo)}
                    sizes="(max-width: 1024px) 100vw, 40vw"
                    className={`w-full h-full ${imgFitClass}`}
                  />
                </div>
              </div>
            )}

            <div
              className={`${noImage ? 'lg:col-span-12 max-w-4xl mx-auto' : 'lg:col-span-7'} flex flex-col justify-center ${
                imageRight ? 'lg:order-1' : 'lg:order-2'
              }`}
            >
              <p className="text-xs font-semibold tracking-[0.06em] text-[#0F3D91] dark:text-[#60A5FA] mb-3">
                {translateText(meta.eyebrow as string | undefined) || t.sections.diferenciaisEyebrow}
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0B1628] dark:text-white text-balance mb-3">
                {translateText(sec.titulo)}
              </h2>
              <p className="text-base text-[#4B5563] dark:text-slate-300 leading-relaxed mb-10">
                {translateText(sec.subtitulo)}
              </p>

              <div className="divide-y divide-[#E5E7EB] dark:divide-[#1E293B] border-y border-[#E5E7EB] dark:border-[#1E293B]">
                {difItens.map((d, idx) => (
                  <div
                    key={idx}
                    className="py-5 px-2 -mx-2 rounded-lg hover:bg-white dark:hover:bg-[#0D1422] transition-colors grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-6 items-baseline"
                  >
                    <h3 className="sm:col-span-5 text-sm font-bold text-[#0B1628] dark:text-white flex items-baseline gap-2.5">
                      <span className="font-mono text-[11px] font-semibold text-[#8C6D14] dark:text-[#C9A86A] tabular-nums shrink-0">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      <span>{translateText(d.titulo)}</span>
                    </h3>
                    <p className="sm:col-span-7 text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">
                      {translateText(d.descricao)}
                    </p>
                  </div>
                ))}
              </div>

              {onOpenLawModal && (
                <div className="mt-8">
                  <button
                    type="button"
                    onClick={onOpenLawModal}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline underline-offset-4"
                  >
                    <BookOpen className="w-4 h-4" />
                    {t.sections.understandLawCta}
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>
      );
    }

    if (key === 'quem_somos') {
      const portraitSrc =
        sec.imagemUrl?.trim() || '/src/assets/images/founder_executive_portrait_1795718964136.jpg';
      const responsavelLabel =
        (typeof meta.responsavel === 'string' && meta.responsavel.trim()) ||
        empresa.responsavel_tecnico ||
        'Diretoria Técnica D&M Integra Chile';

      return (
        <React.Fragment key={sec.id}>
          <section
            id="sec-quem-somos"
            className={`${sectionPad} bg-[#F7F8FA] dark:bg-[#070B12] border-t border-[#E5E7EB] dark:border-[#1E293B] text-[#0B1628] dark:text-white cv-auto scroll-mt-20`}
          >
            <div className="max-w-7xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
              <div className="lg:col-span-7 space-y-6">
                <p className="text-xs font-semibold tracking-[0.08em] uppercase text-[#0F3D91] dark:text-[#C9A86A]">
                  {translateText(meta.eyebrow as string | undefined) || t.sections.quemSomosEyebrow}
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0B1628] dark:text-white text-balance leading-[1.12]">
                  {translateText(sec.titulo)}
                </h2>
                <p className="text-base sm:text-lg text-[#374151] dark:text-slate-200 leading-relaxed font-medium">
                  {translateText(sec.subtitulo)}
                </p>
                {sec.conteudoHtml && (
                  <div
                    className="text-sm sm:text-base text-[#4B5563] dark:text-slate-300 leading-relaxed max-w-2xl"
                    dangerouslySetInnerHTML={{ __html: sanitizeHtml(translateText(sec.conteudoHtml)) }}
                  />
                )}

                <div className="pt-4 border-t border-[#E5E7EB] dark:border-[#1E293B] grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-2xl">
                  <div>
                    <p className="font-display text-sm font-bold text-[#0B1628] dark:text-white">
                      {pickLocale({
                        'pt-BR': 'Formação Jurídica',
                        'es-CL': 'Formación Jurídica',
                        'en-US': 'Legal Background',
                        'fr-FR': 'Formation Juridique',
                        'it-IT': 'Formazione Giuridica',
                      })}
                    </p>
                    <p className="text-xs text-[#6B7280] dark:text-slate-400 mt-0.5">
                      {pickLocale({
                        'pt-BR': 'Bacharel e Especialista em Direito',
                        'es-CL': 'Derecho y conformidad normativa',
                        'en-US': 'Law degree & regulatory compliance',
                        'fr-FR': 'Droit & conformité réglementaire',
                        'it-IT': 'Laurea in Giurisprudenza & compliance',
                      })}
                    </p>
                  </div>
                  <div>
                    <p className="font-display text-sm font-bold text-[#0B1628] dark:text-white">
                      {pickLocale({
                        'pt-BR': 'Ley Nº 21.325',
                        'es-CL': 'Ley Nº 21.325',
                        'en-US': 'Law 21.325',
                        'fr-FR': 'Loi Nº 21.325',
                        'it-IT': 'Legge Nº 21.325',
                      })}
                    </p>
                    <p className="text-xs text-[#6B7280] dark:text-slate-400 mt-0.5">
                      {pickLocale({
                        'pt-BR': 'SERMIG, Mercosul e RUT',
                        'es-CL': 'SERMIG, Mercosur y RUT',
                        'en-US': 'SERMIG, Mercosur & RUT',
                        'fr-FR': 'SERMIG, Mercosur & RUT',
                        'it-IT': 'SERMIG, Mercosur & RUT',
                      })}
                    </p>
                  </div>
                  <div>
                    <p className="font-display text-sm font-bold text-[#0B1628] dark:text-white">
                      {pickLocale({
                        'pt-BR': 'Atendimento Direto',
                        'es-CL': 'Trato Directo',
                        'en-US': 'Direct Advisory',
                        'fr-FR': 'Suivi Direct',
                        'it-IT': 'Assistenza Diretta',
                      })}
                    </p>
                    <p className="text-xs text-[#6B7280] dark:text-slate-400 mt-0.5">
                      {pickLocale({
                        'pt-BR': '100% em português e sigilo LGPD',
                        'es-CL': '100% en portugués y sigilo LGPD',
                        'en-US': 'Personal support & LGPD privacy',
                        'fr-FR': 'Accompagnement dédié & confidentialité',
                        'it-IT': 'Supporto dedicato e privacy LGPD',
                      })}
                    </p>
                  </div>
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onMouseEnter={() => prefetchRouteChunk(sec.ctaDestino || '/quem-somos')}
                    onClick={() => navigateAction(sec.ctaDestino || '/quem-somos')}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#0B1628] dark:bg-[#C9A86A] text-white dark:text-[#070E1C] text-sm font-semibold hover:bg-[#132542] dark:hover:bg-[#D8BA80] transition-colors"
                  >
                    {translateText(sec.ctaTexto) || t.sections.quemSomosCta}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="relative max-w-[390px] mx-auto">
                  <div
                    aria-hidden="true"
                    className="hidden sm:block absolute -inset-y-3 -right-3 left-6 rounded-2xl border border-[#B08D57]/35 dark:border-[#C9A86A]/30 pointer-events-none"
                  />
                  <figure className="relative rounded-2xl overflow-hidden border border-[#E2E8F0] dark:border-white/10 bg-[#0B1628] shadow-[0_22px_44px_-22px_rgba(11,22,40,0.3)] dark:shadow-[0_24px_52px_-20px_rgba(0,0,0,0.7)]">
                    <div className="aspect-[3/4] w-full overflow-hidden">
                      <OptimizedImage
                        src={portraitSrc}
                        alt={`${responsavelLabel} — ${translateText(sec.titulo)}`}
                        sizes="(max-width: 1024px) 92vw, 390px"
                        className={`w-full h-full ${imgFitClass} object-top`}
                      />
                    </div>
                    <figcaption className="bg-[#070E1C] text-white px-5 py-4 border-t border-[#C9A86A]/35 space-y-1">
                      <p className="font-display text-sm font-bold text-white leading-snug">
                        {responsavelLabel}
                      </p>
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-slate-300">
                          {pickLocale({
                            'pt-BR': 'Direção Técnica & Consultoria Migratória',
                            'es-CL': 'Dirección Técnica y Consultoría Migratoria',
                            'en-US': 'Technical Direction & Immigration Advisory',
                            'fr-FR': 'Direction Technique & Conseil Migratoire',
                            'it-IT': 'Direzione Tecnica & Consulenza Migratoria',
                          })}
                        </span>
                        <span className="font-mono text-[#C9A86A] whitespace-nowrap shrink-0">
                          Brasil · Chile
                        </span>
                      </div>
                    </figcaption>
                  </figure>
                </div>
              </div>
            </div>

            {/* Galeria de Clientes Atendidos no Escritório (Entregas de Visto e RUT) */}
            <div className="max-w-7xl mx-auto px-5 sm:px-8 mt-14 pt-12 border-t border-[#E5E7EB] dark:border-[#1E293B]">
              <Suspense fallback={<HomeSectionFallback heightClass="min-h-[220px]" />}>
                <ClientResultsGallery
                  variant="compact"
                  onViewMore={() => {
                    prefetchRouteChunk('/quem-somos');
                    navigateAction('/quem-somos');
                  }}
                />
              </Suspense>
            </div>
          </section>

          {!hasExplicitPartnersSection &&
            renderPartnersGrid(
              {
                titulo: t.sections.partnersFallbackTitle,
                subtitulo: t.sections.partnersFallbackSubtitle,
              },
              `${sec.id}_fallback_partners`,
            )}
        </React.Fragment>
      );
    }

    if (key === 'parceiros') {
      return renderPartnersGrid(sec, sec.id);
    }

    if (key === 'videos') {
      return (
        <Suspense key={sec.id} fallback={<HomeSectionFallback heightClass="min-h-[360px]" />}>
          <HomeVideoGuidesShowcase
            siteContent={siteContent}
            whatsapp={empresa.whatsapp}
            sectionPad={sectionPad}
            onNavigate={navigateAction}
          />
        </Suspense>
      );
    }

    if (key === 'depoimentos') {
      if (authorizedTestimonials.length === 0) return null;
      return (
        <section
          key={sec.id}
          className={`${sectionPad} bg-white dark:bg-[#0D1422] border-t border-[#E5E7EB] dark:border-[#1E293B]`}
        >
          <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-12">
            <div className="max-w-2xl space-y-2.5">
              {Boolean(meta.eyebrow) && (
                <p className="text-xs font-semibold tracking-[0.06em] text-[#0F3D91] dark:text-[#60A5FA]">
                  {translateText(String(meta.eyebrow))}
                </p>
              )}
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0B1628] dark:text-white">
                {translateText(sec.titulo)}
              </h2>
              <p className="text-base text-[#4B5563] dark:text-slate-300">
                {translateText(sec.subtitulo)}
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {authorizedTestimonials.map((dep) => (
                <article
                  key={dep.id}
                  className="pt-6 border-t border-[#E5E7EB] dark:border-[#1E293B] flex flex-col justify-between gap-6"
                >
                  <p className="text-sm sm:text-[15px] text-[#0B1628] dark:text-slate-200 leading-relaxed">
                    &ldquo;{dep.depoimento}&rdquo;
                  </p>
                  <div className="text-xs space-y-0.5">
                    <p className="font-semibold text-[#0B1628] dark:text-white">{dep.nome}</p>
                    <p className="text-[#6B7280] dark:text-slate-400">
                      {[dep.cidadeOrigem, dep.subcategoria].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      );
    }

    if (key === 'faq') {
      const storedPerguntas = (meta.perguntas as { pergunta: string; resposta: string }[] | undefined) || [];
      const fallbackLegalFaqs: { pergunta: string; resposta: string; checkKeyword: string }[] = [
        {
          checkKeyword: '5.852',
          pergunta: 'Quais documentos precisam de Apostila de Haia e quais exigem Tradução Oficial no Chile?',
          resposta:
            'Todos os documentos públicos brasileiros usados no Chile exigem Apostila de Haia em cartório credenciado pelo CNJ (Resolução CNJ Nº 228/2016 e CPC Chile Arts. 345 e 345 bis). No protocolo migratório do Visto Mercosul no SERMIG, o Decreto Nº 5.852/2006 dispensa tradução para documentos em português — porém diplomas e históricos universitários (revalidação na Universidad de Chile / MINEDUC), registros em conselhos de classe, certidões de terceiros países e rotas fora do Mercosul exigem tradução oficial ao espanhol. Já a troca da CNH (Canje) segue o Acordo Brasil–Chile (Decreto Nº 9.313/2018) com prontuário do DETRAN apostilado.',
        },
        {
          checkKeyword: 'art. 74',
          pergunta: 'Como funcionam as regras e documentos para dependentes (cônjuge e filhos de diferentes idades)?',
          resposta:
            'Pela Ley Nº 21.325 (Art. 74) e Decreto Nº 177/2022, os documentos mudam conforme o vínculo e a idade: menores de 18 anos são isentos da Certidão de Antecedentes Criminais da PF, mas precisam de certidão de nascimento apostilada (e autorização apostilada ou sentença de guarda unilateral caso viajem com apenas um genitor). Filhos de 18 a 24 anos podem ser dependentes comprovando matrícula de estudante + antecedentes PF. A partir de 25 anos, filhos brasileiros não entram como dependentes — devem protocolar o próprio Visto Mercosul (Subcategoria 15) como titulares independentes.',
        },
      ];
      const existingJoined = storedPerguntas
        .map((p) => `${p.pergunta} ${p.resposta}`.toLowerCase())
        .join(' ');
      const perguntas = [
        ...storedPerguntas,
        ...fallbackLegalFaqs
          .filter((f) => !existingJoined.includes(f.checkKeyword))
          .map(({ pergunta, resposta }) => ({ pergunta, resposta })),
      ];
      if (perguntas.length === 0) return null;
      const legalFallbackFaqs: { pergunta: string; resposta: string }[] = [
        {
          pergunta: 'Preciso apostilar e traduzir diplomas, certificados, CNH e outros documentos brasileiros?',
          resposta:
            'Todos os documentos públicos brasileiros usados no Chile exigem Apostila de Haia em cartório credenciado pelo CNJ (Resolução CNJ Nº 228/2016 e CPC Chile Arts. 345 e 345 bis). No protocolo migratório do Visto Mercosul no SERMIG, o Decreto Nº 5.852/2006 dispensa tradução para documentos em português — porém diplomas e históricos universitários (revalidação na Universidad de Chile / MINEDUC), registros em conselhos de classe, certidões de terceiros países e rotas fora do Mercosul exigem tradução oficial ao espanhol. Já a troca da CNH (Canje) segue o Acordo Brasil–Chile (Decreto Nº 9.313/2018) com prontuário do DETRAN apostilado.',
        },
        {
          pergunta: 'Como funciona a documentação de filhos, cônjuges e dependentes conforme a idade?',
          resposta:
            'Pela Ley Nº 21.325 (Art. 74) e Decreto Supremo Nº 177/2022, menores de 18 anos são isentos de Antecedentes Criminais da PF, mas precisam de Certidão de Nascimento atualizada e apostilada (60 dias) e, se viajarem com apenas um dos pais, de Autorização de Viagem e Residência apostilada ou sentença de guarda unilateral. Filhos entre 18 e 24 anos podem entrar como dependentes se comprovarem matrícula escolar/universitária (com Antecedentes da PF apostilados). A partir de 25 anos, brasileiros costumam protocolar visto próprio na Subcategoria 15 (Mercosul).',
        },
      ];
      const mergedPerguntas = [...perguntas];
      for (const lFaq of legalFallbackFaqs) {
        const keyTerm = lFaq.pergunta.includes('diplomas') ? 'apostila' : 'dependentes';
        const alreadyPresent = mergedPerguntas.some((p) =>
          `${p.pergunta} ${p.resposta}`.toLowerCase().includes(keyTerm),
        );
        if (!alreadyPresent) mergedPerguntas.push(lFaq);
      }

      const normalizedFaqQuery = faqQuery
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      const visiblePerguntas = mergedPerguntas
        .map((item, originalIdx) => ({
          originalIdx,
          pergunta: translateText(item.pergunta),
          resposta: translateText(item.resposta),
        }))
        .filter((item) => {
          if (!normalizedFaqQuery) return true;
          const hay = `${item.pergunta} ${item.resposta}`
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '');
          return hay.includes(normalizedFaqQuery);
        });

      return (
        <React.Fragment key={sec.id}>
          {!hasExplicitVideosSection && (
            <Suspense fallback={<HomeSectionFallback heightClass="min-h-[360px]" />}>
              <HomeVideoGuidesShowcase
                siteContent={siteContent}
                whatsapp={empresa.whatsapp}
                sectionPad={sectionPad}
                onNavigate={navigateAction}
              />
            </Suspense>
          )}
          <Suspense fallback={<HomeSectionFallback heightClass="min-h-[340px]" />}>
            <HomeLegalizationGuideSection
              sectionPad={sectionPad}
              onNavigateAction={navigateAction}
              onOpenLawModal={onOpenLawModal}
            />
          </Suspense>
          <section
            id="sec-faq"
            className={`${sectionPad} bg-white dark:bg-[#0D1422] border-t border-[#E5E7EB] dark:border-[#1E293B] scroll-mt-20`}
          >
          <div className="max-w-7xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
              {Boolean(meta.eyebrow) && (
                <p className="text-xs font-semibold tracking-[0.06em] text-[#0F3D91] dark:text-[#60A5FA]">
                  {translateText(String(meta.eyebrow))}
                </p>
              )}
              <h2 className="font-display text-3xl font-bold tracking-tight text-[#0B1628] dark:text-white text-balance">
                {translateText(sec.titulo)}
              </h2>
              <p className="text-sm sm:text-base text-[#4B5563] dark:text-slate-300 leading-relaxed">
                {translateText(sec.subtitulo)}
              </p>

              {perguntas.length >= 4 && (
                <div className="pt-2 space-y-2.5">
                  <div className="relative">
                    <Search
                      className="w-4 h-4 text-[#6B7280] dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={faqQuery}
                      onChange={(e) => setFaqQuery(e.target.value)}
                      aria-label={pickLocale({
                        'pt-BR': 'Filtrar perguntas frequentes',
                        'es-CL': 'Filtrar preguntas frecuentes',
                        'en-US': 'Filter frequently asked questions',
                        'fr-FR': 'Filtrer les questions fréquentes',
                        'it-IT': 'Filtra le domande frequenti',
                      })}
                      placeholder={pickLocale({
                        'pt-BR': 'Filtrar dúvidas (ex.: RUT, prazo, visto)...',
                        'es-CL': 'Filtrar dudas (ej.: RUT, plazo, visa)...',
                        'en-US': 'Filter questions (e.g. RUT, visa, deadline)...',
                        'fr-FR': 'Filtrer les questions (ex. : RUT, visa, délai)...',
                        'it-IT': 'Filtra domande (es.: RUT, visto, scadenza)...',
                      })}
                      className="w-full pl-9 pr-8 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#263652] bg-[#F7F8FA] dark:bg-[#111C30] text-xs text-[#0B1628] dark:text-white placeholder:text-[#6B7280] dark:placeholder:text-slate-400 focus:outline-none focus:border-[#0F3D91] dark:focus:border-[#60A5FA]"
                    />
                    {faqQuery && (
                      <button
                        type="button"
                        onClick={() => setFaqQuery('')}
                        aria-label={pickLocale({
                          'pt-BR': 'Limpar filtro',
                          'es-CL': 'Limpiar filtro',
                          'en-US': 'Clear filter',
                          'fr-FR': 'Effacer le filtre',
                          'it-IT': 'Cancella filtro',
                        })}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B7280] hover:text-[#0B1628] dark:hover:text-white"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[#6B7280] dark:text-slate-400">
                    <span className="font-mono tabular-nums">
                      {visiblePerguntas.length}/{mergedPerguntas.length}{' '}
                      {pickLocale({
                        'pt-BR': 'perguntas',
                        'es-CL': 'preguntas',
                        'en-US': 'questions',
                        'fr-FR': 'questions',
                        'it-IT': 'domande',
                      })}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setExpandAllFaq((prev) => {
                          const next = !prev;
                          if (!next) setOpenFaq(0);
                          return next;
                        });
                      }}
                      className="font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline underline-offset-4"
                    >
                      {expandAllFaq
                        ? pickLocale({
                            'pt-BR': 'Recolher todas',
                            'es-CL': 'Contraer todas',
                            'en-US': 'Collapse all',
                            'fr-FR': 'Tout réduire',
                            'it-IT': 'Comprimi tutte',
                          })
                        : pickLocale({
                            'pt-BR': 'Expandir todas',
                            'es-CL': 'Expandir todas',
                            'en-US': 'Expand all',
                            'fr-FR': 'Tout développer',
                            'it-IT': 'Espandi tutte',
                          })}
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-8 divide-y divide-[#E5E7EB] dark:divide-[#1E293B] border-y border-[#E5E7EB] dark:border-[#1E293B]">
              {visiblePerguntas.length === 0 ? (
                <div className="py-8 space-y-3 text-sm text-[#4B5563] dark:text-slate-300">
                  <p>
                    {pickLocale({
                      'pt-BR': `Nenhuma pergunta exata encontrada para "${faqQuery}". Pergunte ao assistente legal abaixo ou fale direto no WhatsApp.`,
                      'es-CL': `No encontramos una pregunta exacta para "${faqQuery}". Pregunta abajo al asistente legal o escríbenos por WhatsApp.`,
                      'en-US': `No exact match found for "${faqQuery}". Ask the legal assistant below or message us on WhatsApp.`,
                      'fr-FR': `Aucune question exacte trouvée pour « ${faqQuery} ». Posez votre question ci-dessous ou contactez-nous sur WhatsApp.`,
                      'it-IT': `Nessuna corrispondenza trovata per "${faqQuery}". Chiedi all’assistente qui sotto o scrivici su WhatsApp.`,
                    })}
                  </p>
                  <button
                    type="button"
                    onClick={() => setFaqQuery('')}
                    className="text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline"
                  >
                    {pickLocale({
                      'pt-BR': 'Mostrar todas as perguntas',
                      'es-CL': 'Mostrar todas las preguntas',
                      'en-US': 'Show all questions',
                      'fr-FR': 'Afficher toutes les questions',
                      'it-IT': 'Mostra tutte le domande',
                    })}
                  </button>
                </div>
              ) : (
                visiblePerguntas.map((item) => {
                  const isOpen = expandAllFaq || openFaq === item.originalIdx;
                  return (
                    <div key={item.originalIdx}>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => {
                          if (expandAllFaq) {
                            setExpandAllFaq(false);
                            setOpenFaq(item.originalIdx);
                          } else {
                            setOpenFaq(isOpen ? null : item.originalIdx);
                          }
                        }}
                        className="w-full flex items-center justify-between gap-6 py-5 text-left group"
                      >
                        <span className="text-sm sm:text-base font-semibold text-[#0B1628] dark:text-white group-hover:text-[#0F3D91] dark:group-hover:text-[#60A5FA] transition-colors">
                          {item.pergunta}
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                            isOpen
                              ? 'rotate-180 text-[#0F3D91] dark:text-[#60A5FA]'
                              : 'text-[#6B7280] dark:text-slate-400'
                          }`}
                        />
                      </button>
                      <AnimatePresence initial={false}>
                        {isOpen && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.2, ease: EASE_EXECUTIVE }}
                            className="overflow-hidden"
                          >
                            <div className="pb-6 space-y-3 text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed max-w-2xl">
                              <p>{item.resposta}</p>
                              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-0.5">
                                {(() => {
                                  const toolCta = matchFaqToToolCta(item.pergunta, item.resposta, locale);
                                  return (
                                    <button
                                      type="button"
                                      onClick={() => navigateAction(toolCta.path)}
                                      onMouseEnter={() => prefetchRouteChunk(toolCta.path.split('?')[0])}
                                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline underline-offset-4"
                                    >
                                      <span>{toolCta.label}</span>
                                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                                    </button>
                                  );
                                })()}
                                <a
                                  href={buildWhatsAppUrl(
                                    empresa.whatsapp,
                                    pickLocale({
                                      'pt-BR': `Olá! Li esta dúvida no site ("${item.pergunta}") e gostaria de confirmar como ela se aplica ao meu caso.`,
                                      'es-CL': `Hola, vi esta pregunta frecuente en el sitio ("${item.pergunta}") y me gustaría confirmar cómo aplica a mi caso.`,
                                      'en-US': `Hello! I read this FAQ on your website ("${item.pergunta}") and would like to confirm how it applies to my case.`,
                                      'fr-FR': `Bonjour ! J’ai lu cette question sur votre site (« ${item.pergunta} ») et j’aimerais vérifier comment elle s’applique à mon dossier.`,
                                      'it-IT': `Ciao! Ho letto questa domanda sul sito ("${item.pergunta}") e vorrei confermare come si applica al mio caso.`,
                                    }),
                                  )}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#047857] dark:text-emerald-400 hover:underline underline-offset-4"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                  {pickLocale({
                                    'pt-BR': 'Confirmar essa dúvida no WhatsApp',
                                    'es-CL': 'Consultar esta duda por WhatsApp',
                                    'en-US': 'Confirm this question on WhatsApp',
                                    'fr-FR': 'Vérifier cette question sur WhatsApp',
                                    'it-IT': 'Conferma questo dubbio su WhatsApp',
                                  })}
                                </a>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })
              )}
              <div className="pt-2">
                <Suspense fallback={<HomeSectionFallback heightClass="min-h-[120px]" />}>
                  <FaqLegalAiAssistant onNavigateAction={navigateAction} />
                </Suspense>
              </div>
            </div>
          </div>
        </section>
        </React.Fragment>
      );
    }

    if (key === 'contato') {
      return (
        <section
          key={sec.id}
          className="relative overflow-hidden bg-[#070E1C] text-white py-20 lg:py-28 cv-auto"
        >
          <div className="absolute inset-0 pointer-events-none select-none">
            <OptimizedImage
              src={sec.imagemUrl?.trim() || ANDES_HORIZON_BANNER}
              alt={translateText(sec.titulo)}
              sizes="100vw"
              placeholderTone="dark"
              containerClassName="w-full h-full"
              className="w-full h-full object-cover object-center opacity-25"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-[#060C18]/95 via-[#060C18]/85 to-[#060C18]/75"
            />
          </div>

          <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 flex flex-col lg:flex-row lg:items-center justify-between gap-10">
            <div className="max-w-2xl space-y-4">
              <p className="text-xs font-semibold tracking-[0.06em] text-[#C9A86A]">
                {t.sections.contatoKicker}
              </p>
              <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white text-balance leading-[1.08]">
                {translateText(sec.titulo)}
              </h2>
              <p className="text-base text-slate-300 leading-relaxed">
                {translateText(sec.subtitulo)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3.5 shrink-0">
              <button
                type="button"
                onClick={() => navigateAction(sec.ctaDestino || '/diagnostico')}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg text-sm font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] transition-colors whitespace-nowrap shadow-[0_8px_24px_rgba(201,168,106,0.2)]"
              >
                {translateText(sec.ctaTexto) || t.sections.contatoDefaultCta}
                <ArrowRight className="w-4 h-4" />
              </button>
              {onOpenCalendly ? (
                <button
                  type="button"
                  onClick={onOpenCalendly}
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-lg text-sm font-medium border border-white/25 bg-white/[0.04] text-white hover:bg-white/10 dark:hover:bg-[#162238] transition-colors whitespace-nowrap"
                >
                  <Calendar className="w-4 h-4 text-[#E5C77B]" />
                  {t.sections.contatoScheduleCta}
                </button>
              ) : (
                <a
                  href={whatsappHeroUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-lg text-sm font-medium border border-white/25 bg-white/[0.04] text-white hover:bg-white/10 dark:hover:bg-[#162238] transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4 text-[#E5C77B]" />
                  {t.sections.contatoWhatsappCta}
                </a>
              )}
            </div>
          </div>
        </section>
      );
    }

    if (key === 'bloco_livre') {
      const variante = (meta.varianteLayout as string) || (sec.imagemUrl ? 'texto-imagem-direita' : 'centralizado');
      const imgLeft = variante === 'texto-imagem-esquerda';
      const hasImage = Boolean(sec.imagemUrl) && variante !== 'centralizado' && variante !== 'cta-destaque';

      return (
        <section
          key={sec.id}
          className={`${sectionPad} bg-white dark:bg-[#0D1422] border-t border-[#E5E7EB] dark:border-[#1E293B]`}
        >
          <div className="max-w-7xl mx-auto px-5 sm:px-8">
            {hasImage ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
                <div className={`lg:col-span-7 space-y-4 ${imgLeft ? 'lg:order-2' : 'lg:order-1'}`}>
                  {Boolean(meta.eyebrow) && (
                    <p className="text-xs font-semibold tracking-[0.06em] text-[#0F3D91] dark:text-[#60A5FA]">
                      {translateText(String(meta.eyebrow))}
                    </p>
                  )}
                  <h2 className="font-display text-3xl font-bold text-[#0B1628] dark:text-white text-balance">
                    {translateText(sec.titulo)}
                  </h2>
                  {sec.subtitulo && (
                    <p className="text-base text-[#4B5563] dark:text-slate-300">{translateText(sec.subtitulo)}</p>
                  )}
                  {sec.conteudoHtml && (
                    <div
                      className="text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed"
                      dangerouslySetInnerHTML={{ __html: sanitizeHtml(translateText(sec.conteudoHtml)) }}
                    />
                  )}
                  {sec.ctaTexto && (
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => navigateAction(sec.ctaDestino || '/diagnostico')}
                        className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-white dark:text-[#0B1628] bg-[#0B1628] dark:bg-white hover:opacity-90 transition-opacity"
                      >
                        {translateText(sec.ctaTexto)}
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
                <div className={`lg:col-span-5 ${imgLeft ? 'lg:order-1' : 'lg:order-2'}`}>
                  <div className="h-72 sm:h-80 rounded-xl overflow-hidden border border-[#E5E7EB] dark:border-[#1E293B]">
                    <OptimizedImage
                      src={sec.imagemUrl}
                      alt={translateText(sec.titulo)}
                      sizes="(max-width: 1024px) 100vw, 40vw"
                      className={`w-full h-full ${imgFitClass}`}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="max-w-3xl mx-auto text-center space-y-4">
                {Boolean(meta.eyebrow) && (
                  <p className="text-xs font-semibold tracking-[0.06em] text-[#0F3D91] dark:text-[#60A5FA]">
                    {translateText(String(meta.eyebrow))}
                  </p>
                )}
                <h2 className="font-display text-3xl font-bold text-[#0B1628] dark:text-white text-balance">
                  {translateText(sec.titulo)}
                </h2>
                {sec.subtitulo && (
                  <p className="text-base text-[#4B5563] dark:text-slate-300">{translateText(sec.subtitulo)}</p>
                )}
                {sec.conteudoHtml && (
                  <div
                    className="text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed"
                    dangerouslySetInnerHTML={{ __html: sanitizeHtml(translateText(sec.conteudoHtml)) }}
                  />
                )}
                {sec.ctaTexto && (
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => navigateAction(sec.ctaDestino || '/diagnostico')}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold text-white dark:text-[#0B1628] bg-[#0B1628] dark:bg-white"
                    >
                      {translateText(sec.ctaTexto)}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      );
    }

    return null;
  };

  const drawerFallback = serviceDrawer ? t.services.fallbackDetails[serviceDrawer.numero] : undefined;

  return (
    <MotionConfig reducedMotion="user">
      <div>
        {orderedSections.map((sec) => renderSection(sec))}

        {serviceDrawer && !previewMode && (
          <div
            className="fixed inset-0 z-50 bg-[#070B12]/70 backdrop-blur-[2px] flex justify-end"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget) setServiceDrawer(null);
            }}
          >
            <div className="bg-white dark:bg-[#0D1422] w-full max-w-md h-full flex flex-col justify-between overflow-hidden shadow-2xl border-l border-[#E5E7EB] dark:border-[#1E293B]">
              <div className="bg-[#0B1628] text-white px-6 py-6 flex items-start justify-between gap-3 shrink-0">
                <div>
                  <p className="text-xs font-mono text-[#C9A86A] tabular-nums">
                    {serviceDrawer.numero} · {t.services.drawer.headerPrefix}
                  </p>
                  <h3 className="font-display text-lg font-bold text-white mt-1 leading-snug">
                    {serviceDrawer.titulo}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setServiceDrawer(null)}
                  aria-label={t.services.drawer.closeLabel}
                  className="p-2 rounded-lg text-slate-300 hover:bg-white/10 dark:hover:bg-[#162238] hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 flex-1 overflow-y-auto space-y-5">
                <p className="text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">
                  {serviceDrawer.descricao}
                </p>
                <dl className="divide-y divide-[#E5E7EB] dark:divide-[#1E293B] border-y border-[#E5E7EB] dark:border-[#1E293B] text-xs">
                  <div className="py-4 space-y-1">
                    <dt className="font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
                      {t.services.drawer.whoFor}
                    </dt>
                    <dd className="text-[#0B1628] dark:text-slate-200 leading-relaxed">
                      {serviceDrawer.paraQuem || drawerFallback?.paraQuem || t.services.drawer.defaultWhoFor}
                    </dd>
                  </div>
                  <div className="py-4 space-y-1">
                    <dt className="font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
                      {t.services.drawer.framework}
                    </dt>
                    <dd className="text-[#0B1628] dark:text-slate-200 leading-relaxed">
                      {serviceDrawer.subcategoriaTipica ||
                        drawerFallback?.subcategoriaTipica ||
                        t.services.drawer.defaultFramework}
                    </dd>
                  </div>
                  <div className="py-4 space-y-1">
                    <dt className="font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
                      {t.services.drawer.timeline}
                    </dt>
                    <dd className="text-[#0B1628] dark:text-slate-200 font-mono tabular-nums leading-relaxed">
                      {serviceDrawer.faixaPrazo ||
                        drawerFallback?.faixaPrazo ||
                        t.services.drawer.defaultTimeline}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="px-6 py-5 bg-[#F7F8FA] dark:bg-[#070B12] border-t border-[#E5E7EB] dark:border-[#1E293B] space-y-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setServiceDrawer(null);
                    onNavigate('/diagnostico');
                  }}
                  className="w-full py-3 px-4 rounded-lg text-xs font-semibold text-white dark:text-[#0B1628] bg-[#0B1628] dark:bg-white hover:opacity-90 inline-flex items-center justify-center gap-2 transition-opacity"
                >
                  {t.services.drawer.ctaDiagnostic}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <a
                  href={buildWhatsAppUrl(
                    empresa.whatsapp,
                    t.services.drawer.waGreeting(serviceDrawer.titulo),
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-white dark:bg-[#151F32] text-xs font-semibold text-[#0B1628] dark:text-slate-100 hover:bg-[#F7F8FA] dark:hover:bg-[#1E293B]"
                >
                  <MessageCircle className="w-4 h-4" />
                  {t.services.drawer.ctaWhatsapp}
                </a>
              </div>
            </div>
          </div>
        )}
      </div>
    </MotionConfig>
  );
};

// Re-export type for convenience in PainelAdminConfig
export type { LegalSource };
