import React, { useEffect, useMemo, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { Building2, Search } from 'lucide-react';
import { OptimizedImage } from '../components/OptimizedImage';
import { AccreditedPartnersTab } from '../components/partners/AccreditedPartnersTab';
import { PartnerApplicationTab } from '../components/partners/PartnerApplicationTab';
import { useSeoMetadata } from '../components/ui/DesignSystem';
import { useApp } from '../contexts/AppContext';
import { useLanguage } from '../contexts/LanguageContext';
import type { PartnerCategory } from '../types/domain';
import { pickLocaleCopy } from '../utils/i18n';
import { computePartnerNetworkMetrics, PARTNER_CATEGORIES, type PartnerMacroGroupId } from '../utils/partnerHelpers';
import {
  resolvePartnerQueryIntent,
  type ClientDirectorySubTab,
  type ClientDirectoryView,
  type PartnerMainTab,
} from '../utils/partnerProgramConfig';

const CLIENT_HERO_IMAGE = '/src/assets/images/relocation_lifestyle_chile_1795635433413.jpg';
const HERO_B2B_IMAGE = '/src/assets/images/partners_hero_santiago_b2b_1795948406339.jpg';

interface ParceirosPageProps {
  onNavigate?: (path: string) => void;
  defaultMainTab?: PartnerMainTab;
}

export const ParceirosPage: React.FC<ParceirosPageProps> = ({ defaultMainTab = 'credenciados' }) => {
  const { partnersPublic, empresa } = useApp();
  const { locale } = useLanguage();

  const [mainTab, setMainTab] = useState<PartnerMainTab>(defaultMainTab);
  const [subTab, setSubTab] = useState<ClientDirectorySubTab>('diretorio');
  const [initialDirectoryView, setInitialDirectoryView] = useState<ClientDirectoryView>('lista');
  const [initialMacroGroup, setInitialMacroGroup] = useState<PartnerMacroGroupId | null>(null);
  const [initialPartnerId, setInitialPartnerId] = useState<string | null>(null);
  const [prefillArea, setPrefillArea] = useState<PartnerCategory | null>(null);

  useEffect(() => {
    let timerId: number | undefined;
    const syncFromUrl = () => {
      const intent = resolvePartnerQueryIntent(window.location.search, window.location.hash, defaultMainTab);
      setMainTab(intent.mainTab);
      setSubTab(intent.subTab);
      setInitialDirectoryView(intent.directoryView);
      if (intent.macroGroup) {
        setInitialMacroGroup(intent.macroGroup);
      }
      if (intent.partnerId) {
        setInitialPartnerId(intent.partnerId);
      }
      if (intent.targetArea) {
        setPrefillArea(intent.targetArea);
      }
      if (intent.scrollTargetId) {
        const targetId = intent.scrollTargetId;
        if (timerId) window.clearTimeout(timerId);
        timerId = window.setTimeout(() => {
          const el = document.getElementById(targetId) || document.getElementById('parceiros-conteudo');
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 200);
      }
    };

    syncFromUrl();
    window.addEventListener('popstate', syncFromUrl);
    return () => {
      if (timerId) window.clearTimeout(timerId);
      window.removeEventListener('popstate', syncFromUrl);
    };
  }, [defaultMainTab]);

  const metrics = useMemo(() => computePartnerNetworkMetrics(partnersPublic), [partnersPublic]);

  const handleSelectMainTab = (
    nextTab: PartnerMainTab,
    options?: { area?: PartnerCategory; scrollToPanel?: boolean },
  ) => {
    setMainTab(nextTab);
    if (options?.area) {
      setPrefillArea(options.area);
    }
    if (options?.scrollToPanel) {
      window.setTimeout(() => {
        const targetId = nextTab === 'candidatura' ? 'seja-parceiro-form' : 'parceiros-conteudo';
        const container = document.getElementById(targetId);
        if (container) {
          container.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 60);
    }
  };

  const isAccreditedActive = mainTab === 'credenciados';

  const copy = pickLocaleCopy(locale, {
    'pt-BR': {
      seoTitleAccredited: `Parceiros Credenciados Brasil–Chile | ${empresa.nome_empresa}`,
      seoTitleB2b: `Seja Parceiro B2B | ${empresa.nome_empresa}`,
      seoDescAccredited:
        'Rede verificada de imobiliárias, RH, tradutores juramentados, contabilidade e especialistas para brasileiros no Chile.',
      seoDescB2b:
        'Cadastre sua empresa na rede oficial de parceiros B2B da D&M Integra Chile sem mensalidade fixa.',
      eyebrowAccredited: 'Rede de Parceiros · D&M Integra Chile',
      eyebrowB2b: 'Programa de Parcerias B2B · D&M Integra Chile',
      headlineAccredited: 'Especialistas verificados para sua mudança ao Chile',
      headlineB2b: 'Cadastre sua empresa na rede oficial de parceiros',
      subtitleAccredited:
        'Nós cuidamos do seu Visto SERMIG e RUT; aqui você fala direto, sem taxa extra, com parceiros independentes de moradia, RH, tradução, contabilidade e jurídico.',
      subtitleB2b:
        'Receba indicações qualificadas de famílias e profissionais em mudança para o Chile. Sem mensalidade fixa e com condições comerciais em sigilo.',
      metricPartners: 'parceiros ativos',
      metricZeroFee: 'taxa extra',
      metricRating: 'avaliação média',
      metricMonthly: 'mensalidade fixa',
      metricReply: 'retorno da curadoria',
      metricAreas: 'áreas abertas',
      heroAltAccredited: 'Vida e moradia em Santiago com suporte de parceiros credenciados',
      heroAltB2b: 'Distrito corporativo El Golf em Santiago para parcerias empresariais',
      tablistAria: 'Escolha como deseja usar esta página',
      roleClientKicker: 'Sou Cliente',
      roleClientTitle: 'Buscar Parceiros Credenciados',
      roleCompanyKicker: 'Sou Empresa',
      roleCompanyTitle: 'Quero ser Parceiro D&M',
      noMonthlyFee: 'Sem mensalidade',
    },
    'es-CL': {
      seoTitleAccredited: `Aliados Acreditados en Chile y Brasil | ${empresa.nome_empresa}`,
      seoTitleB2b: `Postula como Aliado B2B | ${empresa.nome_empresa}`,
      seoDescAccredited:
        'Directorio verificado de inmobiliarias, RR.HH., traductores jurados, contabilidad y abogados para brasileños en Chile.',
      seoDescB2b:
        'Integra tu empresa a la red oficial de aliados B2B de D&M Integra Chile sin mensualidad fija.',
      eyebrowAccredited: 'Red de Aliados · D&M Integra Chile',
      eyebrowB2b: 'Alianzas B2B · D&M Integra Chile',
      headlineAccredited: 'Especialistas verificados para tu vida en Chile',
      headlineB2b: 'Postula tu empresa como aliado oficial en Chile y Brasil',
      subtitleAccredited:
        'Cuidamos de tu Visa SERMIG y RUT; aquí conectas directo y sin recargos con aliados de vivienda, RR.HH., traducciones, contabilidad y soporte legal.',
      subtitleB2b:
        'Recibe derivaciones calificadas de familias y ejecutivos con visa en curso. Sin cuota mensual y con condiciones comerciales bajo reserva.',
      metricPartners: 'aliados acreditados',
      metricZeroFee: 'recargo de D&M',
      metricRating: 'calificación media',
      metricMonthly: 'mensualidad fija',
      metricReply: 'respuesta de curaduría',
      metricAreas: 'especialidades abiertas',
      heroAltAccredited: 'Familia brasileña en Santiago con soporte de aliados acreditados',
      heroAltB2b: 'Distrito corporativo El Golf en Santiago para alianzas empresariales',
      tablistAria: 'Elige cómo quieres usar esta página',
      roleClientKicker: 'Soy Cliente',
      roleClientTitle: 'Buscar Aliados Verificados',
      roleCompanyKicker: 'Soy Empresa',
      roleCompanyTitle: 'Quiero ser Aliado D&M',
      noMonthlyFee: 'Sin mensualidad',
    },
    'en-US': {
      seoTitleAccredited: `Verified Partners Brazil–Chile | ${empresa.nome_empresa}`,
      seoTitleB2b: `Become a B2B Partner | ${empresa.nome_empresa}`,
      seoDescAccredited:
        'Verified directory of real estate brokers, HR consultancies, certified translators, accounting firms, and legal specialists in Chile.',
      seoDescB2b:
        'Join the official D&M Integra Chile B2B partner network with zero fixed monthly fee.',
      eyebrowAccredited: 'Partner Network · D&M Integra Chile',
      eyebrowB2b: 'B2B Partner Program · D&M Integra Chile',
      headlineAccredited: 'Verified specialists for your relocation to Chile',
      headlineB2b: 'Apply to join our official Brazil–Chile partner network',
      subtitleAccredited:
        'We handle your SERMIG Visa and RUT; here you connect directly, with no extra fees, to independent housing, HR, translation, accounting, and legal specialists.',
      subtitleB2b:
        'Receive qualified referrals of relocating families and executives. Zero fixed monthly fees and confidential commercial terms.',
      metricPartners: 'verified partners',
      metricZeroFee: 'extra fee',
      metricRating: 'average rating',
      metricMonthly: 'fixed monthly fee',
      metricReply: 'curation response',
      metricAreas: 'open specialties',
      heroAltAccredited: 'Relocation lifestyle in Santiago supported by accredited partners',
      heroAltB2b: 'El Golf corporate district in Santiago for business partnerships',
      tablistAria: 'Choose how you want to use this page',
      roleClientKicker: 'I am a Client',
      roleClientTitle: 'Browse Verified Partners',
      roleCompanyKicker: 'I am a Company',
      roleCompanyTitle: 'Become a D&M Partner',
      noMonthlyFee: 'No monthly fee',
    },
    'fr-FR': {
      seoTitleAccredited: `Partenaires Vérifiés Brésil–Chili | ${empresa.nome_empresa}`,
      seoTitleB2b: `Devenir Partenaire B2B | ${empresa.nome_empresa}`,
      seoDescAccredited:
        'Réseau vérifié d’agences immobilières, cabinets RH, traducteurs assermentés, comptables et avocats au Chili.',
      seoDescB2b:
        'Rejoignez le réseau officiel de partenaires B2B D&M Integra Chile sans frais mensuels fixes.',
      eyebrowAccredited: 'Réseau de Partenaires · D&M Integra Chile',
      eyebrowB2b: 'Programme Partenaires B2B · D&M Integra Chile',
      headlineAccredited: 'Spécialistes vérifiés pour votre installation au Chili',
      headlineB2b: 'Inscrivez votre entreprise au réseau officiel de partenaires',
      subtitleAccredited:
        'Nous gérons votre Visa SERMIG et RUT ; ici vous contactez directement, sans surcoût, nos partenaires indépendants en logement, RH, traduction, comptabilité et juridique.',
      subtitleB2b:
        'Recevez des recommandations qualifiées de familles et cadres s’installant au Chili. Sans abonnement mensuel et en toute confidentialité.',
      metricPartners: 'partenaires vérifiés',
      metricZeroFee: 'frais supplémentaires',
      metricRating: 'note moyenne',
      metricMonthly: 'frais mensuels',
      metricReply: 'délai de réponse',
      metricAreas: 'domaines ouverts',
      heroAltAccredited: 'Installation à Santiago avec l’appui de partenaires accrédités',
      heroAltB2b: 'Quartier d’affaires El Golf à Santiago pour partenariats B2B',
      tablistAria: 'Choisissez comment utiliser cette page',
      roleClientKicker: 'Je suis Client',
      roleClientTitle: 'Explorer les Partenaires Vérifiés',
      roleCompanyKicker: 'Je suis une Entreprise',
      roleCompanyTitle: 'Devenir Partenaire D&M',
      noMonthlyFee: 'Sans abonnement',
    },
    'it-IT': {
      seoTitleAccredited: `Partner Verificati Brasile–Cile | ${empresa.nome_empresa}`,
      seoTitleB2b: `Diventa Partner B2B | ${empresa.nome_empresa}`,
      seoDescAccredited:
        'Rete verificata di agenzie immobiliari, consulenti HR, traduttori giurati, commercialisti e avvocati in Cile.',
      seoDescB2b:
        'Candida la tua azienda alla rete ufficiale di partner B2B D&M Integra Chile senza canone mensile fisso.',
      eyebrowAccredited: 'Rete di Partner · D&M Integra Chile',
      eyebrowB2b: 'Programma Partnership B2B · D&M Integra Chile',
      headlineAccredited: 'Specialisti verificati per il tuo trasferimento in Cile',
      headlineB2b: 'Candida la tua azienda nella rete ufficiale di partner',
      subtitleAccredited:
        'Gestiamo noi il tuo Visto SERMIG e il RUT; qui parli direttamente, senza costi extra, con partner indipendenti per casa, HR, traduzioni, contabilità e legale.',
      subtitleB2b:
        'Ricevi segnalazioni qualificate di famiglie e professionisti in trasferimento in Cile. Nessun canone fisso e condizioni commerciali riservate.',
      metricPartners: 'partner attivi',
      metricZeroFee: 'costi extra',
      metricRating: 'valutazione media',
      metricMonthly: 'canone mensile',
      metricReply: 'risposta selezione',
      metricAreas: 'aree aperte',
      heroAltAccredited: 'Vita a Santiago con il supporto di partner accreditati',
      heroAltB2b: 'Distretto finanziario El Golf a Santiago per partnership aziendali',
      tablistAria: 'Scegli come utilizzare questa pagina',
      roleClientKicker: 'Sono un Cliente',
      roleClientTitle: 'Cerca Partner Verificati',
      roleCompanyKicker: 'Sono un’Azienda',
      roleCompanyTitle: 'Diventa Partner D&M',
      noMonthlyFee: 'Senza canone',
    },
  });

  useSeoMetadata({
    title: isAccreditedActive ? copy.seoTitleAccredited : copy.seoTitleB2b,
    description: isAccreditedActive ? copy.seoDescAccredited : copy.seoDescB2b,
    orgName: empresa.nome_empresa,
    email: empresa.email,
    whatsapp: empresa.whatsapp,
  });

  return (
    <MotionConfig reducedMotion="user">
      <div className="bg-[#F7F8FA] dark:bg-[#070B12] text-[#0B1628] dark:text-white">
        {/* COMPACT HERO + UNMISTAKABLE 2-AUDIENCE SWITCHER */}
        <section className="bg-[#070E1C] text-white border-b border-white/10">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 pt-8 sm:pt-10 pb-0">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center pb-7 sm:pb-8">
              <div className="lg:col-span-8 space-y-3.5">
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#E5C77B]">
                  {isAccreditedActive ? copy.eyebrowAccredited : copy.eyebrowB2b}
                </p>

                <h1 className="font-display text-[clamp(1.75rem,3.2vw,2.75rem)] font-bold tracking-tight leading-[1.1] text-white text-balance">
                  {isAccreditedActive ? copy.headlineAccredited : copy.headlineB2b}
                </h1>

                <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                  {isAccreditedActive ? copy.subtitleAccredited : copy.subtitleB2b}
                </p>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-0.5 text-xs text-slate-300 tabular-nums">
                  {isAccreditedActive ? (
                    <>
                      <span>
                        <strong className="font-mono text-sm text-[#E5C77B]">
                          {metrics.totalPartners > 0 ? metrics.totalPartners : 8}
                        </strong>{' '}
                        {copy.metricPartners}
                      </span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span>
                        <strong className="font-mono text-sm text-white">0%</strong>{' '}
                        {copy.metricZeroFee}
                      </span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span>
                        <strong className="font-mono text-sm text-white">
                          {metrics.averageRating > 0 ? metrics.averageRating.toFixed(1) : '5.0'}
                        </strong>{' '}
                        {copy.metricRating}
                      </span>
                    </>
                  ) : (
                    <>
                      <span>
                        <strong className="font-mono text-sm text-[#E5C77B]">0</strong>{' '}
                        {copy.metricMonthly}
                      </span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span>
                        <strong className="font-mono text-sm text-white">48h</strong>{' '}
                        {copy.metricReply}
                      </span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span>
                        <strong className="font-mono text-sm text-white">{PARTNER_CATEGORIES.length - 1}</strong>{' '}
                        {copy.metricAreas}
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="hidden lg:block lg:col-span-4 relative rounded-2xl overflow-hidden border border-white/10 h-[196px]">
                <OptimizedImage
                  src={isAccreditedActive ? CLIENT_HERO_IMAGE : HERO_B2B_IMAGE}
                  alt={isAccreditedActive ? copy.heroAltAccredited : copy.heroAltB2b}
                  priority
                  placeholderTone="dark"
                  sizes="34vw"
                  containerClassName="w-full h-full"
                  className="w-full h-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#070E1C]/75 via-[#070E1C]/15 to-transparent"
                />
              </div>
            </div>

            {/* CLEAR 2-AUDIENCE ROLE SELECTOR */}
            <div
              data-testid="parceiros-main-tabs"
              role="tablist"
              aria-label={copy.tablistAria}
              className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 pb-5 sm:pb-0"
            >
              <button
                id="tab-parceiros-credenciados"
                type="button"
                role="tab"
                aria-selected={isAccreditedActive}
                aria-controls="panel-parceiros-credenciados"
                onClick={() => handleSelectMainTab('credenciados')}
                className={`group flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 rounded-xl sm:rounded-t-xl sm:rounded-b-none border sm:border-b-0 text-left transition-colors min-h-[60px] ${
                  isAccreditedActive
                    ? 'bg-white dark:bg-[#0B1220] border-white/25 text-[#0B1628] dark:text-white shadow-[0_-4px_20px_rgba(0,0,0,0.2)]'
                    : 'bg-white/[0.06] border-white/12 text-slate-300 hover:bg-white/[0.11] hover:text-white'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      isAccreditedActive
                        ? 'bg-[#0F3D91]/10 dark:bg-[#E5C77B]/15 text-[#0F3D91] dark:text-[#E5C77B]'
                        : 'bg-white/10 text-[#E5C77B]'
                    }`}
                  >
                    <Search className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <span
                      className={`block text-[11px] font-mono font-semibold uppercase tracking-[0.06em] ${
                        isAccreditedActive ? 'text-[#0F3D91] dark:text-[#E5C77B]' : 'text-[#E5C77B]'
                      }`}
                    >
                      {copy.roleClientKicker}
                    </span>
                    <span className="block text-sm sm:text-base font-bold leading-snug">
                      {copy.roleClientTitle}
                    </span>
                  </div>
                </div>
                {partnersPublic.length > 0 && (
                  <span
                    className={`font-mono text-xs font-semibold tabular-nums shrink-0 ${
                      isAccreditedActive ? 'text-[#0F3D91] dark:text-[#E5C77B]' : 'text-slate-300'
                    }`}
                  >
                    {partnersPublic.length}
                  </span>
                )}
              </button>

              <button
                id="tab-formulario-candidatura"
                type="button"
                role="tab"
                aria-selected={!isAccreditedActive}
                aria-controls="panel-formulario-candidatura"
                onClick={() => handleSelectMainTab('candidatura')}
                className={`group flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 rounded-xl sm:rounded-t-xl sm:rounded-b-none border sm:border-b-0 text-left transition-colors min-h-[60px] ${
                  !isAccreditedActive
                    ? 'bg-[#F7F8FA] dark:bg-[#070B12] border-white/25 text-[#0B1628] dark:text-white shadow-[0_-4px_20px_rgba(0,0,0,0.2)]'
                    : 'bg-white/[0.06] border-white/12 text-slate-300 hover:bg-white/[0.11] hover:text-white'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      !isAccreditedActive
                        ? 'bg-[#0F3D91]/10 dark:bg-[#E5C77B]/15 text-[#0F3D91] dark:text-[#E5C77B]'
                        : 'bg-white/10 text-[#E5C77B]'
                    }`}
                  >
                    <Building2 className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <span
                      className={`block text-[11px] font-mono font-semibold uppercase tracking-[0.06em] ${
                        !isAccreditedActive ? 'text-[#0F3D91] dark:text-[#E5C77B]' : 'text-[#E5C77B]'
                      }`}
                    >
                      {copy.roleCompanyKicker}
                    </span>
                    <span className="block text-sm sm:text-base font-bold leading-snug">
                      {copy.roleCompanyTitle}
                    </span>
                  </div>
                </div>
                <span
                  className={`hidden sm:inline font-mono text-[11px] shrink-0 ${
                    !isAccreditedActive ? 'text-[#4B5563] dark:text-slate-400' : 'text-slate-400'
                  }`}
                >
                  {copy.noMonthlyFee}
                </span>
              </button>
            </div>
          </div>
        </section>

        {/* TAB PANELS */}
        <div id="parceiros-conteudo" className="scroll-mt-16">
          {isAccreditedActive ? (
            <div
              id="panel-parceiros-credenciados"
              role="tabpanel"
              aria-labelledby="tab-parceiros-credenciados"
            >
              <AccreditedPartnersTab
                subTab={subTab}
                onSubTabChange={setSubTab}
                initialDirectoryView={initialDirectoryView}
                initialMacroGroup={initialMacroGroup}
                initialPartnerId={initialPartnerId}
                onConsumeInitialPartnerId={() => setInitialPartnerId(null)}
                onOpenApplicationTab={(area) =>
                  handleSelectMainTab('candidatura', { area, scrollToPanel: true })
                }
              />
            </div>
          ) : (
            <div
              id="panel-formulario-candidatura"
              role="tabpanel"
              aria-labelledby="tab-formulario-candidatura"
            >
              <PartnerApplicationTab
                initialArea={prefillArea}
                onSwitchToAccreditedTab={() =>
                  handleSelectMainTab('credenciados', { scrollToPanel: true })
                }
              />
            </div>
          )}
        </div>
      </div>
    </MotionConfig>
  );
};
