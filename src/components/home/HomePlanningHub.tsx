import React, { useState } from 'react';
import { ArrowRight, Calculator, Sparkles } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { prefetchRouteChunk } from '../../utils/routePrefetch';
import { HomeClientToolsShowcase } from './HomeClientToolsShowcase';
import { HomeLiveChileCostBand } from './HomeLiveChileCostBand';

interface HomePlanningHubProps {
  sectionPad: string;
  onNavigateAction: (dest: string) => void;
}

type PlanningTabId = 'custos' | 'ferramentas';

export const HomePlanningHub: React.FC<HomePlanningHubProps> = ({
  sectionPad,
  onNavigateAction,
}) => {
  const { isEsCL } = useLanguage();
  const [activeTab, setActiveTab] = useState<PlanningTabId>('custos');

  return (
    <section
      id="sec-ferramentas"
      data-testid="home-planning-hub"
      aria-label={
        isEsCL
          ? 'Planificación financiera y herramientas gratuitas'
          : 'Planejamento financeiro e ferramentas gratuitas'
      }
      className={`${sectionPad} bg-white dark:bg-[#0D1422] border-t border-[#E5E7EB] dark:border-[#1E2E47] text-[#0B1628] dark:text-white scroll-mt-20`}
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-8">
        {/* Unified Executive Header + 2-Tab Segmented Control */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-5 border-b border-[#E5E7EB] dark:border-[#1E293B]">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.06em] uppercase text-[#0F3D91] dark:text-[#C9A86A]">
              {isEsCL
                ? 'Central de Planificación Gratuita · Datos en Vivo'
                : 'Central de Planejamento Gratuito · Dados ao Vivo'}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0B1628] dark:text-white leading-[1.12] text-balance">
              {isEsCL
                ? 'Simula tu presupuesto en Chile y accede a 9 calculadoras gratuitas'
                : 'Simule seu custo no Chile e acesse 9 calculadoras gratuitas'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto self-start lg:self-end shrink-0">
            <div
              role="tablist"
              aria-label={isEsCL ? 'Herramientas de planificación' : 'Ferramentas de planejamento'}
              className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 rounded-xl bg-[#F7F8FA] dark:bg-[#0A111E] border border-[#E5E7EB] dark:border-[#1E293B] w-full sm:w-auto max-w-full"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'custos'}
                data-testid="planning-tab-custos"
                onClick={() => setActiveTab('custos')}
                className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-lg text-[11.5px] sm:text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeTab === 'custos'
                    ? 'bg-[#0B1628] dark:bg-[#E5C77B] text-white dark:text-[#070E1C]'
                    : 'text-[#4B5563] dark:text-slate-300 hover:text-[#0B1628] dark:hover:text-white'
                }`}
              >
                <Calculator className="w-3.5 h-3.5 shrink-0 hidden sm:inline" aria-hidden="true" />
                {isEsCL ? 'Cambio y Costo' : 'Câmbio & Custos'}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'ferramentas'}
                data-testid="planning-tab-ferramentas"
                onClick={() => setActiveTab('ferramentas')}
                className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-lg text-[11.5px] sm:text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeTab === 'ferramentas'
                    ? 'bg-[#0B1628] dark:bg-[#E5C77B] text-white dark:text-[#070E1C]'
                    : 'text-[#4B5563] dark:text-slate-300 hover:text-[#0B1628] dark:hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0 hidden sm:inline" aria-hidden="true" />
                {isEsCL ? '9 Herramientas' : '9 Ferramentas'}
              </button>
            </div>

            <button
              type="button"
              onMouseEnter={() => prefetchRouteChunk('/ferramentas')}
              onClick={() => onNavigateAction('/ferramentas')}
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F3D91] dark:text-[#E5C77B] hover:underline underline-offset-4 whitespace-nowrap"
            >
              {isEsCL ? 'Abrir todas' : 'Abrir todas'}
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Active Planning View */}
        <div role="tabpanel">
          {activeTab === 'custos' ? (
            <HomeLiveChileCostBand onNavigateAction={onNavigateAction} />
          ) : (
            <HomeClientToolsShowcase onNavigateAction={onNavigateAction} />
          )}
        </div>
      </div>
    </section>
  );
};
