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
import { computePartnerNetworkMetrics, PARTNER_CATEGORIES, type PartnerMacroGroupId } from '../utils/partnerHelpers';
import {
  resolvePartnerQueryIntent,
  type ClientDirectorySubTab,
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
  const isEs = locale === 'es-CL';

  const [mainTab, setMainTab] = useState<PartnerMainTab>(defaultMainTab);
  const [subTab, setSubTab] = useState<ClientDirectorySubTab>('diretorio');
  const [initialMacroGroup, setInitialMacroGroup] = useState<PartnerMacroGroupId | null>(null);
  const [initialPartnerId, setInitialPartnerId] = useState<string | null>(null);
  const [prefillArea, setPrefillArea] = useState<PartnerCategory | null>(null);

  useEffect(() => {
    let timerId: number | undefined;
    const syncFromUrl = () => {
      const intent = resolvePartnerQueryIntent(window.location.search, window.location.hash, defaultMainTab);
      setMainTab(intent.mainTab);
      setSubTab(intent.subTab);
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
          const el = document.getElementById(targetId);
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 180);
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

  useSeoMetadata({
    title: isAccreditedActive
      ? isEs
        ? `Aliados Acreditados en Chile y Brasil | ${empresa.nome_empresa}`
        : `Parceiros Credenciados Brasil–Chile | ${empresa.nome_empresa}`
      : isEs
        ? `Postula como Aliado B2B | ${empresa.nome_empresa}`
        : `Seja Parceiro B2B | ${empresa.nome_empresa}`,
    description: isAccreditedActive
      ? isEs
        ? 'Directorio verificado de inmobiliarias, RR.HH., traductores jurados, contabilidad y abogados para brasileños en Chile.'
        : 'Rede verificada de imobiliárias, RH, tradutores juramentados, contabilidade e especialistas para brasileiros no Chile.'
      : isEs
        ? 'Integra tu empresa a la red oficial de aliados B2B de D&M Integra Chile sin mensualidad fija.'
        : 'Cadastre sua empresa na rede oficial de parceiros B2B da D&M Integra Chile sem mensalidade fixa.',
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
                  {isAccreditedActive
                    ? isEs
                      ? 'Red de Aliados · D&M Integra Chile'
                      : 'Rede de Parceiros · D&M Integra Chile'
                    : isEs
                      ? 'Alianzas B2B · D&M Integra Chile'
                      : 'Programa de Parcerias B2B · D&M Integra Chile'}
                </p>

                <h1 className="font-display text-[clamp(1.75rem,3.2vw,2.75rem)] font-bold tracking-tight leading-[1.1] text-white text-balance">
                  {isAccreditedActive
                    ? isEs
                      ? 'Especialistas verificados para tu vida en Chile'
                      : 'Especialistas verificados para sua mudança ao Chile'
                    : isEs
                      ? 'Postula tu empresa como aliado oficial en Chile y Brasil'
                      : 'Cadastre sua empresa na rede oficial de parceiros'}
                </h1>

                <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                  {isAccreditedActive
                    ? isEs
                      ? 'Cuidamos de tu Visa SERMIG y RUT; aquí conectas directo y sin recargos con aliados de vivienda, RR.HH., traducciones, contabilidad y soporte legal.'
                      : 'Nós cuidamos do seu Visto SERMIG e RUT; aqui você fala direto, sem taxa extra, com parceiros independentes de moradia, RH, tradução, contabilidade e jurídico.'
                    : isEs
                      ? 'Recibe derivaciones calificadas de familias y ejecutivos con visa en curso. Sin cuota mensual y con condiciones comerciales bajo reserva.'
                      : 'Receba indicações qualificadas de famílias e profissionais em mudança para o Chile. Sem mensalidade fixa e com condições comerciais em sigilo.'}
                </p>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-0.5 text-xs text-slate-300 tabular-nums">
                  {isAccreditedActive ? (
                    <>
                      <span>
                        <strong className="font-mono text-sm text-[#E5C77B]">
                          {metrics.totalPartners > 0 ? metrics.totalPartners : 8}
                        </strong>{' '}
                        {isEs ? 'aliados acreditados' : 'parceiros ativos'}
                      </span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span>
                        <strong className="font-mono text-sm text-white">0%</strong>{' '}
                        {isEs ? 'recargo de D&M' : 'taxa extra'}
                      </span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span>
                        <strong className="font-mono text-sm text-white">
                          {metrics.averageRating > 0 ? metrics.averageRating.toFixed(1) : '5.0'}
                        </strong>{' '}
                        {isEs ? 'calificación media' : 'avaliação média'}
                      </span>
                    </>
                  ) : (
                    <>
                      <span>
                        <strong className="font-mono text-sm text-[#E5C77B]">R$ 0</strong>{' '}
                        {isEs ? 'mensualidad fija' : 'mensalidade fixa'}
                      </span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span>
                        <strong className="font-mono text-sm text-white">48h</strong>{' '}
                        {isEs ? 'respuesta de curaduría' : 'retorno da curadoria'}
                      </span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span>
                        <strong className="font-mono text-sm text-white">{PARTNER_CATEGORIES.length - 1}</strong>{' '}
                        {isEs ? 'especialidades abiertas' : 'áreas abertas'}
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="hidden lg:block lg:col-span-4 relative rounded-2xl overflow-hidden border border-white/10 h-[196px]">
                <OptimizedImage
                  src={isAccreditedActive ? CLIENT_HERO_IMAGE : HERO_B2B_IMAGE}
                  alt={
                    isAccreditedActive
                      ? isEs
                        ? 'Familia brasileña en Santiago con soporte de aliados acreditados'
                        : 'Vida e moradia em Santiago com suporte de parceiros credenciados'
                      : isEs
                        ? 'Distrito corporativo El Golf en Santiago para alianzas empresariales'
                        : 'Distrito corporativo El Golf em Santiago para parcerias empresariais'
                  }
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
              aria-label={isEs ? 'Elige cómo quieres usar esta página' : 'Escolha como deseja usar esta página'}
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
                      {isEs ? 'Soy Cliente' : 'Sou Cliente'}
                    </span>
                    <span className="block text-sm sm:text-base font-bold leading-snug">
                      {isEs ? 'Buscar Aliados Verificados' : 'Buscar Parceiros Credenciados'}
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
                      {isEs ? 'Soy Empresa' : 'Sou Empresa'}
                    </span>
                    <span className="block text-sm sm:text-base font-bold leading-snug">
                      {isEs ? 'Quiero ser Aliado D&M' : 'Quero ser Parceiro D&M'}
                    </span>
                  </div>
                </div>
                <span
                  className={`hidden sm:inline font-mono text-[11px] shrink-0 ${
                    !isAccreditedActive ? 'text-[#4B5563] dark:text-slate-400' : 'text-slate-400'
                  }`}
                >
                  {isEs ? 'Sin mensualidad' : 'Sem mensalidade'}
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
