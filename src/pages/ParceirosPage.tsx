import React, { useEffect, useMemo, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { Building2, ShieldCheck } from 'lucide-react';
import { OptimizedImage } from '../components/OptimizedImage';
import { AccreditedPartnersTab } from '../components/partners/AccreditedPartnersTab';
import { PartnerApplicationTab } from '../components/partners/PartnerApplicationTab';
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
  const { partnersPublic } = useApp();
  const { locale } = useLanguage();
  const isEs = locale === 'es-CL';

  const [mainTab, setMainTab] = useState<PartnerMainTab>(defaultMainTab);
  const [subTab, setSubTab] = useState<ClientDirectorySubTab>('diretorio');
  const [initialMacroGroup, setInitialMacroGroup] = useState<PartnerMacroGroupId | null>(null);
  const [prefillArea, setPrefillArea] = useState<PartnerCategory | null>(null);

  useEffect(() => {
    const intent = resolvePartnerQueryIntent(window.location.search, window.location.hash, defaultMainTab);
    setMainTab(intent.mainTab);
    setSubTab(intent.subTab);
    if (intent.macroGroup) {
      setInitialMacroGroup(intent.macroGroup);
    }
    if (intent.targetArea) {
      setPrefillArea(intent.targetArea);
    }
    if (intent.scrollTargetId) {
      const targetId = intent.scrollTargetId;
      const timer = window.setTimeout(() => {
        const el = document.getElementById(targetId);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 180);
      return () => window.clearTimeout(timer);
    }
    return undefined;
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

  return (
    <MotionConfig reducedMotion="user">
      <div className="bg-[#F7F8FA] dark:bg-[#070B12] text-[#0B1628] dark:text-white">
        {/* UNIFIED HEADER HERO + CLEAR 2-TAB NAVIGATION */}
        <section className="bg-[#070E1C] text-white border-b border-white/10">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 pt-8 sm:pt-10 lg:pt-14 pb-0">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-center pb-7 sm:pb-10">
              <div className="lg:col-span-7 space-y-4 sm:space-y-5">
                <div className="flex items-center gap-3">
                  <span aria-hidden="true" className="h-px w-8 bg-[#E5C77B]" />
                  <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#E5C77B]">
                    {isAccreditedActive
                      ? isEs
                        ? 'Red de Aliados · Para Clientes'
                        : 'Rede Homologada · Para Clientes'
                      : isEs
                        ? 'Programa de Alianzas · Postulación Empresarial'
                        : 'Programa de Parcerias · Candidatura Empresarial'}
                  </p>
                </div>

                <h1 className="font-display text-[clamp(1.85rem,3.6vw,3.1rem)] font-bold tracking-tight leading-[1.08] text-white text-balance">
                  {isAccreditedActive
                    ? isEs
                      ? 'Aliados acreditados para cada etapa de tu traslado a Chile'
                      : 'Parceiros credenciados para cada etapa da sua mudança ao Chile'
                    : isEs
                      ? 'Postula tu empresa para integrar la red oficial de aliados'
                      : 'Candidate sua empresa para integrar nossa rede de parceiros'}
                </h1>

                <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                  {isAccreditedActive
                    ? isEs
                      ? 'D&M Integra Chile gestiona exclusivamente tu Visa SERMIG y RUT. Para vivienda, RR.HH., traducciones, contabilidad y soporte legal, conectamos directamente con especialistas independientes validados.'
                      : 'A D&M Integra Chile conduz exclusivamente o seu Visto SERMIG e RUT. Para moradia, recolocação profissional, traduções, contabilidade e apoio jurídico, conectamos você diretamente a especialistas verificados.'
                    : isEs
                      ? 'Sin competir con tu negocio ni cobrar mensualidades fijas, derivamos familias, ejecutivos e inversionistas con visa en curso directamente a empresas evaluadas por nuestra curaduría.'
                      : 'Sem concorrer com o seu negócio nem cobrar mensalidade fixa, indicamos famílias, executivos e investidores em mudança para o Chile diretamente a empresas homologadas pela nossa curadoria.'}
                </p>

                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-1 text-xs text-slate-300 tabular-nums">
                  {isAccreditedActive ? (
                    <>
                      <span>
                        <strong className="font-mono text-sm text-[#E5C77B]">
                          {metrics.totalPartners > 0 ? metrics.totalPartners : 8}
                        </strong>{' '}
                        {isEs ? 'aliados acreditados' : 'parceiros credenciados'}
                      </span>
                      <span>
                        <strong className="font-mono text-sm text-white">0%</strong>{' '}
                        {isEs ? 'recargo de D&M' : 'taxa extra da D&M'}
                      </span>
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
                        <strong className="font-mono text-sm text-[#E5C77B]">0%</strong>{' '}
                        {isEs ? 'mensualidad fija' : 'mensalidade fixa'}
                      </span>
                      <span>
                        <strong className="font-mono text-sm text-white">48h</strong>{' '}
                        {isEs ? 'curaduría B2B' : 'curadoria B2B'}
                      </span>
                      <span>
                        <strong className="font-mono text-sm text-white">{PARTNER_CATEGORIES.length - 1}</strong>{' '}
                        {isEs ? 'especialidades abiertas' : 'especialidades abertas'}
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="lg:col-span-5 relative rounded-2xl overflow-hidden border border-white/10 h-[180px] sm:h-[250px]">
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
                  sizes="(max-width: 1024px) 100vw, 42vw"
                  containerClassName="w-full h-full"
                  className="w-full h-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#070E1C]/80 via-[#070E1C]/15 to-transparent"
                />
              </div>
            </div>

            {/* CLEAR, OBJECTIVE 2-TAB BAR */}
            <div
              data-testid="parceiros-main-tabs"
              role="tablist"
              aria-label={isEs ? 'Secciones del ecosistema de aliados' : 'Seções da página de parceiros'}
              className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 pb-5 sm:pb-0 pt-1"
            >
              <button
                id="tab-parceiros-credenciados"
                type="button"
                role="tab"
                aria-selected={isAccreditedActive}
                aria-controls="panel-parceiros-credenciados"
                onClick={() => handleSelectMainTab('credenciados')}
                className={`group flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 sm:py-4 rounded-xl sm:rounded-t-xl sm:rounded-b-none border sm:border-b-0 text-left transition-colors min-h-[56px] ${
                  isAccreditedActive
                    ? 'bg-white dark:bg-[#0B1220] border-white/25 text-[#0B1628] dark:text-white shadow-[0_-4px_20px_rgba(0,0,0,0.2)]'
                    : 'bg-white/[0.06] border-white/12 text-slate-300 hover:bg-white/[0.11] hover:text-white'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <ShieldCheck
                    className={`w-5 h-5 shrink-0 ${
                      isAccreditedActive ? 'text-[#0F3D91] dark:text-[#E5C77B]' : 'text-[#E5C77B]'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <span className="block text-sm sm:text-base font-bold leading-snug">
                      {isEs ? 'Aliados Acreditados' : 'Parceiros Credenciados'}
                    </span>
                    <span
                      className={`block text-xs truncate ${
                        isAccreditedActive ? 'text-[#4B5563] dark:text-slate-400' : 'text-slate-400'
                      }`}
                    >
                      {isEs
                        ? 'Para clientes buscando especialistas verificados'
                        : 'Para clientes buscando especialistas verificados'}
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
                className={`group flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 sm:py-4 rounded-xl sm:rounded-t-xl sm:rounded-b-none border sm:border-b-0 text-left transition-colors min-h-[56px] ${
                  !isAccreditedActive
                    ? 'bg-[#F7F8FA] dark:bg-[#070B12] border-white/25 text-[#0B1628] dark:text-white shadow-[0_-4px_20px_rgba(0,0,0,0.2)]'
                    : 'bg-white/[0.06] border-white/12 text-slate-300 hover:bg-white/[0.11] hover:text-white'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Building2
                    className={`w-5 h-5 shrink-0 ${
                      !isAccreditedActive ? 'text-[#0F3D91] dark:text-[#E5C77B]' : 'text-[#E5C77B]'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <span className="block text-sm sm:text-base font-bold leading-snug">
                      {isEs ? 'Formulario de Postulación' : 'Formulário de Candidatura'}
                    </span>
                    <span
                      className={`block text-xs truncate ${
                        !isAccreditedActive ? 'text-[#4B5563] dark:text-slate-400' : 'text-slate-400'
                      }`}
                    >
                      {isEs
                        ? 'Para empresas que desean ser aliadas D&M'
                        : 'Para empresas que desejam se tornar parceiras'}
                    </span>
                  </div>
                </div>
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
