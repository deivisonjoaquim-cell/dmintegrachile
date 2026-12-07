import React, { useState } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  Briefcase,
  Building2,
  FileCheck2,
  GraduationCap,
  Handshake,
  HeartPulse,
  Landmark,
  Languages,
  MapPin,
  MessageCircle,
  Scale,
  Star,
} from 'lucide-react';
import type { PartnerPublic } from '../../types/domain';
import { buildWhatsAppUrl } from '../../utils/formatters';
import {
  getPartnerMacroGroupLabel,
  matchesPartnerMacroGroup,
  PARTNER_MACRO_GROUPS,
  sanitizePartnerImageUrl,
  translatePartnerCategory,
  translatePartnerCountry,
  type PartnerMacroGroupId,
} from '../../utils/partnerHelpers';
import { prefetchRouteChunk } from '../../utils/routePrefetch';
import {
  buildPartnerValidationSeals,
  resolvePartnerDisplayPhoto,
} from '../../utils/trustedPartnersShowcase';
import { pickLocaleCopy, type SiteLocale } from '../../utils/i18n';
import { OptimizedImage } from '../OptimizedImage';
import { CuratedPartnerNetwork } from './CuratedPartnerNetwork';

interface TrustedPartnersShowcaseProps {
  variant: 'home' | 'directory';
  locale: SiteLocale;
  whatsapp: string;
  partnersPublic: PartnerPublic[];
  sectionPad?: string;
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  ctaLabel?: string;
  ctaDestination?: string;
  maxLiveItems?: number;
  onNavigate?: (path: string) => void;
  onSelectPartner?: (partner: PartnerPublic) => void;
  onOpenProposalTab?: () => void;
}

function getPartnerCategoryIcon(category: string) {
  switch (category) {
    case 'Recrutamento / RH':
      return Briefcase;
    case 'Escritório de Advocacia':
      return Scale;
    case 'Cartório / Apostilamento':
      return FileCheck2;
    case 'Tradutor Juramentado':
      return Languages;
    case 'Seguradora / Saúde':
      return HeartPulse;
    case 'Imobiliária':
      return Building2;
    case 'Escola / Universidade':
      return GraduationCap;
    case 'Contabilidade / Abertura Empresa':
      return Landmark;
    default:
      return Handshake;
  }
}

export const TrustedPartnersShowcase: React.FC<TrustedPartnersShowcaseProps> = ({
  variant,
  locale,
  whatsapp,
  partnersPublic,
  sectionPad = 'py-20 lg:py-28',
  eyebrow,
  title,
  subtitle,
  ctaLabel,
  ctaDestination = '/parceiros',
  maxLiveItems = 6,
  onNavigate,
  onSelectPartner,
  onOpenProposalTab,
}) => {
  const [macroGroup, setMacroGroup] = useState<PartnerMacroGroupId>('Todos');

  const copy = pickLocaleCopy(locale, {
    'pt-BR': {
      defaultEyebrow: 'Parceiros de Confiança · Ponte de Indicação Curada',
      defaultTitle:
        'Parceiros de Confiança: atuamos exclusivamente em imigração e conectamos você a especialistas validados',
      defaultSubtitle:
        'A D&M Integra Chile atua exclusivamente na assessoria de imigração (Visto SERMIG e RUT) e atua como ponte de indicação curada para parceiros imobiliários e especialistas de confiança.',
      mapBtn: 'Mapa no Chile',
      exploreCta: 'Explorar Parceiros de Confiança',
      filterAria: 'Filtrar parceiros cadastrados por área',
      showingOf: (v: number, t: number) => `Exibindo ${v} de ${t} parceiros homologados`,
      waGreeting: (name: string) =>
        `Olá! Recebi a indicação curada da D&M Integra Chile para falar com ${name}. Gostaria de solicitar informações diretamente sobre atendimento.`,
      waCta: 'Falar via indicação',
      validatedLabel: 'Parceiro validado',
      viewDetails: 'Ver detalhes →',
      b2bTitle:
        'É empresa de RH, corretor imobiliário, tradutor, contador ou advogado no Brasil ou no Chile?',
      b2bSubtitle:
        'Candidate-se ao Selo de Curadoria D&M sem mensalidade fixa para receber indicações qualificadas com contratação direta.',
      b2bCta: 'Quero ser Parceiro de Confiança',
    },
    'es-CL': {
      defaultEyebrow: 'Aliados de Confianza · Puente de Derivación',
      defaultTitle:
        'Aliados de Confianza: actuación exclusiva en inmigración e indicación curada',
      defaultSubtitle:
        'D&M Integra Chile se dedica exclusivamente a la asesoría de inmigración (Visa SERMIG y RUT) y actúa como puente transparente hacia aliados inmobiliarios y especialistas de confianza.',
      mapBtn: 'Ver mapa en Chile',
      exploreCta: 'Explorar Red de Confianza',
      filterAria: 'Filtrar aliados registrados por especialidad',
      showingOf: (v: number, t: number) => `Mostrando ${v} de ${t} aliados homologados`,
      waGreeting: (name: string) =>
        `¡Hola! Recibí la derivación curada de D&M Integra Chile para contactar a ${name}. Me gustaría consultar directamente por sus servicios.`,
      waCta: 'Indicación WhatsApp',
      validatedLabel: 'Aliado validado',
      viewDetails: 'Ver perfil →',
      b2bTitle:
        '¿Eres empresa de RR.HH., corredor inmobiliario, traductor, contador o abogado en Brasil o Chile?',
      b2bSubtitle:
        'Postula al Sello de Curaduría D&M sin cuota mensual fija y recibe derivaciones cualificadas con contratación directa.',
      b2bCta: 'Postular como Aliado de Confianza',
    },
    'en-US': {
      defaultEyebrow: 'Trusted Partners · Curated Referral Bridge',
      defaultTitle:
        'Trusted Partners: dedicated immigration advisory connected to vetted specialists',
      defaultSubtitle:
        'D&M Integra Chile focuses exclusively on immigration advisory (SERMIG Visa & RUT) and connects you directly to vetted real estate, HR, legal, and accounting partners.',
      mapBtn: 'Map in Chile',
      exploreCta: 'Explore Trusted Partners',
      filterAria: 'Filter accredited partners by area',
      showingOf: (v: number, t: number) => `Showing ${v} of ${t} accredited partners`,
      waGreeting: (name: string) =>
        `Hello! I received the curated referral from D&M Integra Chile to contact ${name}. I would like to inquire directly about your services.`,
      waCta: 'WhatsApp Referral',
      validatedLabel: 'Verified partner',
      viewDetails: 'View profile →',
      b2bTitle:
        'Are you an HR firm, real estate broker, certified translator, accountant, or lawyer in Brazil or Chile?',
      b2bSubtitle:
        'Apply for the D&M Curation Seal with zero fixed monthly fees and receive qualified referrals with direct hiring.',
      b2bCta: 'Become a Trusted Partner',
    },
    'fr-FR': {
      defaultEyebrow: 'Partenaires de Confiance · Pont de Recommandation',
      defaultTitle:
        'Partenaires de Confiance : conseil exclusif en immigration et spécialistes vérifiés',
      defaultSubtitle:
        'D&M Integra Chile se consacre exclusivement à l’immigration (Visa SERMIG et RUT) et vous met directement en relation avec des partenaires immobiliers, RH, juridiques et comptables vérifiés.',
      mapBtn: 'Carte au Chili',
      exploreCta: 'Explorer les Partenaires',
      filterAria: 'Filtrer les partenaires par domaine',
      showingOf: (v: number, t: number) => `Affichage de ${v} sur ${t} partenaires agréés`,
      waGreeting: (name: string) =>
        `Bonjour ! J'ai reçu la recommandation de D&M Integra Chile pour contacter ${name}. Je souhaite obtenir des informations sur vos services.`,
      waCta: 'Contacter sur WhatsApp',
      validatedLabel: 'Partenaire vérifié',
      viewDetails: 'Voir le profil →',
      b2bTitle:
        'Vous êtes cabinet RH, agence immobilière, traducteur, comptable ou avocat au Brésil ou au Chili ?',
      b2bSubtitle:
        'Postulez au Label de Curation D&M sans abonnement mensuel pour recevoir des mises en relation qualifiées.',
      b2bCta: 'Devenir Partenaire de Confiance',
    },
    'it-IT': {
      defaultEyebrow: 'Partner di Fiducia · Ponte di Segnalazione',
      defaultTitle:
        'Partner di Fiducia: consulenza esclusiva in immigrazione e specialisti verificati',
      defaultSubtitle:
        'D&M Integra Chile si dedica esclusivamente alla consulenza migratoria (Visto SERMIG e RUT) e ti mette in contatto diretto con partner immobiliari, HR, legali e contabili verificati.',
      mapBtn: 'Mappa in Cile',
      exploreCta: 'Esplora i Partner',
      filterAria: 'Filtra i partner accreditati per area',
      showingOf: (v: number, t: number) => `Visualizzati ${v} di ${t} partner accreditati`,
      waGreeting: (name: string) =>
        `Buongiorno! Ho ricevuto la segnalazione di D&M Integra Chile per contattare ${name}. Vorrei informazioni dirette sui vostri servizi.`,
      waCta: 'Scrivi su WhatsApp',
      validatedLabel: 'Partner verificato',
      viewDetails: 'Vedi profilo →',
      b2bTitle:
        'Sei una società HR, agenzia immobiliare, traduttore, commercialista o avvocato in Brasile o in Cile?',
      b2bSubtitle:
        'Candidati al Sigillo di Selezione D&M senza canone mensile fisso e ricevi segnalazioni qualificate.',
      b2bCta: 'Diventa Partner di Fiducia',
    },
  });

  const filteredLivePartners =
    macroGroup === 'Todos'
      ? partnersPublic
      : partnersPublic.filter((p) => matchesPartnerMacroGroup(p.categoria, macroGroup));

  const effectiveLimit = variant === 'home' ? Math.min(3, maxLiveItems) : maxLiveItems;
  const visibleLivePartners = filteredLivePartners.slice(0, effectiveLimit);

  const resolvedEyebrow = eyebrow || copy.defaultEyebrow;
  const resolvedTitle = title || copy.defaultTitle;
  const resolvedSubtitle = subtitle || copy.defaultSubtitle;

  const innerContent = (
    <div data-testid="trusted-partners-showcase" className="space-y-12">
      {/* 1. Editorial Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="max-w-3xl space-y-3">
          <div className="flex items-center gap-2.5">
            <span aria-hidden="true" className="h-px w-7 bg-[#B08D57]" />
            <p className="text-xs font-semibold tracking-[0.08em] uppercase text-[#0F3D91] dark:text-[#C9A86A]">
              {resolvedEyebrow}
            </p>
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0B1628] dark:text-white text-balance leading-[1.1]">
            {resolvedTitle}
          </h2>
          <p className="text-base text-[#4B5563] dark:text-slate-300 leading-relaxed max-w-2xl">
            {resolvedSubtitle}
          </p>
        </div>

        {variant === 'home' && onNavigate && (
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onMouseEnter={() => prefetchRouteChunk('/parceiros')}
              onClick={() => onNavigate('/parceiros?secao=mapa')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#334155] bg-white dark:bg-[#0D1422] text-xs font-semibold text-[#0B1628] dark:text-slate-100 hover:border-[#0B1628] dark:hover:border-white transition-colors whitespace-nowrap"
            >
              <MapPin className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
              {copy.mapBtn}
            </button>
            <button
              type="button"
              onMouseEnter={() => prefetchRouteChunk('/parceiros')}
              onClick={() => onNavigate(ctaDestination)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B1628] dark:bg-[#E5C77B] text-white dark:text-[#070E1C] text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              {ctaLabel || copy.exploreCta}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* 2. Curated Partner Network: Clear Separation Between Direct Immigration Consultancy & Outsourced Services (Imobiliário, Jurídico, Câmbio) */}
      <CuratedPartnerNetwork
        locale={locale}
        whatsapp={whatsapp}
        compact={variant === 'home'}
        onNavigate={onNavigate}
        onExploreVertical={
          variant === 'home' && partnersPublic.length > 0
            ? (macro) => {
                if (PARTNER_MACRO_GROUPS.some((g) => g.id === macro)) {
                  setMacroGroup(macro as PartnerMacroGroupId);
                }
              }
            : undefined
        }
      />

      {/* 4. Live Firestore Partners Grid (rendered automatically on Home whenever active partners exist) */}
      {variant === 'home' && partnersPublic.length > 0 && (
        <div className="space-y-6 pt-4 border-t border-[#E5E7EB] dark:border-[#1E293B]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div
              role="group"
              aria-label={copy.filterAria}
              className="flex flex-wrap items-center gap-2"
            >
              {PARTNER_MACRO_GROUPS.map((group) => {
                const count =
                  group.id === 'Todos'
                    ? partnersPublic.length
                    : partnersPublic.filter((p) => matchesPartnerMacroGroup(p.categoria, group.id)).length;
                if (group.id !== 'Todos' && count === 0) return null;
                const active = macroGroup === group.id;
                return (
                  <button
                    key={group.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setMacroGroup(group.id)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap tabular-nums border ${
                      active
                        ? 'bg-[#0B1628] dark:bg-white text-white dark:text-[#0B1628] border-[#0B1628] dark:border-white'
                        : 'bg-white dark:bg-[#0D1422] text-[#4B5563] dark:text-slate-300 border-[#E5E7EB] dark:border-[#1E293B] hover:border-[#0B1628]/40 dark:hover:border-slate-500 hover:text-[#0B1628] dark:hover:text-white'
                    }`}
                  >
                    {getPartnerMacroGroupLabel(group.id, locale)} ({count})
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-[#6B7280] dark:text-slate-400 font-mono tabular-nums">
              {copy.showingOf(visibleLivePartners.length, filteredLivePartners.length)}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleLivePartners.map((p) => {
              const displayPhoto = resolvePartnerDisplayPhoto(p);
              const safeLogo = sanitizePartnerImageUrl(p.logoUrl);
              const CatIcon = getPartnerCategoryIcon(p.categoria);
              const seals = buildPartnerValidationSeals(p, locale);
              return (
                <article
                  key={p.id}
                  className="group bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] hover:border-[#0F3D91]/50 dark:hover:border-[#60A5FA]/50 rounded-xl overflow-hidden flex flex-col justify-between transition-all hover:shadow-[0_12px_32px_rgba(11,22,40,0.06)] dark:hover:shadow-[0_12px_32px_rgba(0,0,0,0.35)]"
                >
                  <div>
                    <div className="relative aspect-[16/9] w-full bg-[#070E1C] overflow-hidden">
                      <OptimizedImage
                        src={displayPhoto.url}
                        alt={p.nome}
                        sizes="(max-width: 768px) 100vw, 33vw"
                        className={
                          displayPhoto.source === 'logo'
                            ? 'w-full h-full object-contain bg-white p-6'
                            : 'w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]'
                        }
                      />
                      {displayPhoto.source !== 'logo' && (
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 bg-gradient-to-t from-[#070E1C]/90 via-[#070E1C]/20 to-transparent"
                        />
                      )}
                      {displayPhoto.source !== 'logo' && (
                        <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-center justify-between gap-2 text-[11px] font-medium text-white">
                          <span className="inline-flex items-center gap-1 text-[#E5C77B] truncate">
                            <BadgeCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">{seals[0]}</span>
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono font-semibold tabular-nums shrink-0">
                            <Star className="w-3 h-3 fill-[#E5C77B] text-[#E5C77B]" />
                            {Number(p.avaliacao || 5).toFixed(1)}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="p-5 space-y-3.5">
                      <div className="flex items-center gap-3">
                        {safeLogo && displayPhoto.source !== 'logo' && (
                          <div className="h-10 w-10 rounded-lg bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#24324A] flex items-center justify-center overflow-hidden shrink-0">
                            <OptimizedImage
                              src={safeLogo}
                              alt={p.nome}
                              sizes="40px"
                              containerClassName="relative w-full h-full flex items-center justify-center bg-white"
                              className="max-w-full max-h-full object-contain p-1"
                            />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold text-[#0F3D91] dark:text-[#60A5FA] truncate">
                            {translatePartnerCategory(p.categoria, locale)} · {translatePartnerCountry(p.pais, locale)}
                          </p>
                          <h4 className="font-display text-base font-bold text-[#0B1628] dark:text-white leading-snug line-clamp-2">
                            {p.nome}
                          </h4>
                          <p className="text-xs text-[#6B7280] dark:text-slate-400 truncate mt-0.5 inline-flex items-center gap-1">
                            <CatIcon className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span className="truncate">{p.cidadeRegiao}</span>
                          </p>
                        </div>
                      </div>

                      <p className="text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed line-clamp-3">
                        {p.descricaoPublica}
                      </p>

                      {seals.length > 1 && (
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-medium text-[#6B7280] dark:text-slate-400">
                          {seals.slice(1, 3).map((seal) => (
                            <span key={seal} className="inline-flex items-center gap-1">
                              <BadgeCheck className="w-3 h-3 text-[#8C6D14] dark:text-[#E5C77B] shrink-0" aria-hidden="true" />
                              <span>{seal}</span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="px-5 py-4 border-t border-[#E5E7EB] dark:border-[#1E293B] flex items-center justify-between gap-3 text-xs">
                    {p.whatsapp ? (
                      <a
                        href={buildWhatsAppUrl(p.whatsapp, copy.waGreeting(p.nome))}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-semibold text-[#047857] dark:text-emerald-400 hover:underline whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        {copy.waCta}
                      </a>
                    ) : (
                      <span className="text-[#6B7280] dark:text-slate-400 truncate">
                        {copy.validatedLabel}
                      </span>
                    )}
                    {onSelectPartner ? (
                      <button
                        type="button"
                        onClick={() => onSelectPartner(p)}
                        className="font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline whitespace-nowrap shrink-0"
                      >
                        {copy.viewDetails}
                      </button>
                    ) : onNavigate ? (
                      <button
                        type="button"
                        onMouseEnter={() => prefetchRouteChunk('/parceiros')}
                        onClick={() => onNavigate(`/parceiros?parceiro=${encodeURIComponent(p.id)}`)}
                        className="font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline whitespace-nowrap shrink-0"
                      >
                        {copy.viewDetails}
                      </button>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* 5. Executive Partner B2B Callout Bar */}
      <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0D1422] p-6 sm:px-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="space-y-1 max-w-2xl">
          <p className="text-sm font-bold text-[#0B1628] dark:text-white">
            {copy.b2bTitle}
          </p>
          <p className="text-xs sm:text-sm text-[#4B5563] dark:text-slate-300">
            {copy.b2bSubtitle}
          </p>
        </div>
        <button
          type="button"
          onMouseEnter={() => prefetchRouteChunk('/seja-parceiro')}
          onClick={() => {
            if (onOpenProposalTab) {
              onOpenProposalTab();
            } else if (onNavigate) {
              onNavigate('/seja-parceiro');
            }
          }}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-[#0B1628] dark:border-white text-xs font-semibold text-[#0B1628] dark:text-white hover:bg-[#0B1628] hover:text-white dark:hover:bg-white dark:hover:text-[#0B1628] transition-colors whitespace-nowrap shrink-0"
        >
          {copy.b2bCta}
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );

  if (variant === 'directory') {
    return (
      <section data-testid="trusted-partners-section" className="space-y-10">
        {innerContent}
      </section>
    );
  }

  return (
    <section
      id="sec-parceiros"
      data-testid="home-partners-section"
      className={`cv-auto ${sectionPad} bg-white dark:bg-[#0D1422] border-t border-[#E5E7EB] dark:border-[#1E293B] scroll-mt-20`}
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8">{innerContent}</div>
    </section>
  );
};
