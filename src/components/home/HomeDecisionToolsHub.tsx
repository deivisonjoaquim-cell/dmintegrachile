import React, { useState } from 'react';
import { Compass, Layers } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { ConsultancyDecisionComparator } from './ConsultancyDecisionComparator';
import { RouteComparatorCard } from './RouteComparatorCard';

interface HomeDecisionToolsHubProps {
  whatsapp: string;
  showRouteComparator?: boolean;
  onNavigateAction: (dest: string) => void;
}

type DecisionTabId = 'rota' | 'modalidade';

export const HomeDecisionToolsHub: React.FC<HomeDecisionToolsHubProps> = ({
  whatsapp,
  showRouteComparator = true,
  onNavigateAction,
}) => {
  const { isEsCL } = useLanguage();
  const [activeTab, setActiveTab] = useState<DecisionTabId>(showRouteComparator ? 'rota' : 'modalidade');

  if (!showRouteComparator) {
    return (
      <ConsultancyDecisionComparator
        whatsapp={whatsapp}
        onNavigateAction={onNavigateAction}
      />
    );
  }

  return (
    <div data-testid="home-decision-tools-hub" className="space-y-6">
      {/* Clean Header + 2-Tab Segmented Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[#E5E7EB] dark:border-[#1E293B]">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.06em] uppercase text-[#0F3D91] dark:text-[#C9A86A]">
            {isEsCL ? 'Simuladores Rápidos · Sin Registro' : 'Simuladores Rápidos · Sem Cadastro'}
          </p>
          <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1628] dark:text-white text-balance">
            {isEsCL
              ? 'Compara tu ruta de visa o define el formato ideal de asesoría'
              : 'Compare qual visto faz sentido ou qual formato de assessoria escolher'}
          </h3>
        </div>

        <div
          role="tablist"
          aria-label={isEsCL ? 'Simuladores de decisión migratoria' : 'Simuladores de decisão migratória'}
          className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] w-full sm:w-auto max-w-full self-start lg:self-end shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'rota'}
            data-testid="decision-tab-rota"
            onClick={() => setActiveTab('rota')}
            className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-lg text-[11.5px] sm:text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'rota'
                ? 'bg-[#0B1628] dark:bg-[#E5C77B] text-white dark:text-[#070E1C]'
                : 'text-[#4B5563] dark:text-slate-300 hover:text-[#0B1628] dark:hover:text-white'
            }`}
          >
            <Compass className="w-3.5 h-3.5 shrink-0 hidden sm:inline" aria-hidden="true" />
            {isEsCL ? '01. Ruta de Visa' : '01. Qual Visto'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'modalidade'}
            data-testid="decision-tab-modalidade"
            onClick={() => setActiveTab('modalidade')}
            className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-lg text-[11.5px] sm:text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'modalidade'
                ? 'bg-[#0B1628] dark:bg-[#E5C77B] text-white dark:text-[#070E1C]'
                : 'text-[#4B5563] dark:text-slate-300 hover:text-[#0B1628] dark:hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0 hidden sm:inline" aria-hidden="true" />
            {isEsCL ? '02. Orientativa vs. Completa' : '02. Orientativa vs. Completa'}
          </button>
        </div>
      </div>

      {/* Active Interactive Panel */}
      <div role="tabpanel">
        {activeTab === 'rota' ? (
          <RouteComparatorCard onNavigateAction={onNavigateAction} />
        ) : (
          <ConsultancyDecisionComparator
            whatsapp={whatsapp}
            onNavigateAction={onNavigateAction}
          />
        )}
      </div>
    </div>
  );
};
