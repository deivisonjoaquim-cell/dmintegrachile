import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, Compass, ShieldCheck } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { prefetchRouteChunk } from '../../utils/routePrefetch';

interface RouteComparatorCardProps {
  onNavigateAction: (dest: string) => void;
}

export const RouteComparatorCard: React.FC<RouteComparatorCardProps> = ({ onNavigateAction }) => {
  const { t } = useLanguage();
  const [compLocal, setCompLocal] = useState<'brasil' | 'turista_chile' | 'residente_chile'>('brasil');
  const [compObj, setCompObj] = useState<'morar_trabalhar' | 'trabalho_oferta' | 'estudar' | 'renda' | 'familia'>('morar_trabalhar');
  const [compVinculo, setCompVinculo] = useState<'nao' | 'sim'>('nao');

  const recommendation = useMemo(() => {
    const routes = t.comparator.routes;
    if (compLocal === 'residente_chile') {
      return routes.residente;
    }
    if (compVinculo === 'sim' || compObj === 'familia') {
      return {
        titulo: routes.familia.titulo,
        baseLegal: routes.familia.baseLegal,
        protocoloRegra:
          compLocal === 'turista_chile' ? routes.familia.protocoloTurista : routes.familia.protocoloExterior,
        trabalho: routes.familia.trabalho,
        prazoEstimado: routes.familia.prazoEstimado,
        resumo: routes.familia.resumo,
        alerta: compLocal === 'turista_chile' ? routes.familia.alertaTurista : undefined,
      };
    }
    if (compObj === 'trabalho_oferta') {
      return {
        ...routes.trabalho,
        alerta: compLocal === 'turista_chile' ? routes.trabalho.alertaTurista : undefined,
      };
    }
    if (compObj === 'estudar') {
      return {
        ...routes.estudar,
        alerta: compLocal === 'turista_chile' ? routes.estudar.alertaTurista : undefined,
      };
    }
    if (compObj === 'renda') {
      return {
        ...routes.renda,
        alerta: compLocal === 'turista_chile' ? routes.renda.alertaTurista : undefined,
      };
    }
    return {
      ...routes.mercosul,
      alerta: compLocal === 'turista_chile' ? routes.mercosul.alertaTurista : undefined,
    };
  }, [compLocal, compObj, compVinculo, t]);

  const locationOptions: Array<{ id: typeof compLocal; label: string }> = [
    { id: 'brasil', label: t.comparator.whereOptions.brasil },
    { id: 'turista_chile', label: t.comparator.whereOptions.turista_chile },
    { id: 'residente_chile', label: t.comparator.whereOptions.residente_chile },
  ];

  const goalOptions: Array<{ id: typeof compObj; label: string }> = [
    { id: 'morar_trabalhar', label: t.comparator.goalOptions.morar_trabalhar },
    { id: 'trabalho_oferta', label: t.comparator.goalOptions.trabalho_oferta },
    { id: 'estudar', label: t.comparator.goalOptions.estudar },
    { id: 'renda', label: t.comparator.goalOptions.renda },
    { id: 'familia', label: t.comparator.goalOptions.familia },
  ];

  const tieOptions: Array<{ id: typeof compVinculo; label: string }> = [
    { id: 'nao', label: t.comparator.tieOptions.nao },
    { id: 'sim', label: t.comparator.tieOptions.sim },
  ];

  return (
    <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-2xl overflow-hidden shadow-[0_20px_50px_-28px_rgba(7,14,28,0.18)]">
      <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Left 7 Columns — Interactive Tactile Route Selector */}
        <div className="lg:col-span-7 p-7 sm:p-10 space-y-6 flex flex-col justify-center">
          <div className="space-y-2">
            <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.08em] uppercase text-[#0F3D91] dark:text-[#60A5FA]">
              <Compass className="w-3.5 h-3.5" aria-hidden="true" />
              {t.comparator.kicker}
            </p>
            <h3 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-[#0B1628] dark:text-white leading-tight">
              {t.comparator.title}
            </h3>
            <p className="text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed max-w-xl">
              {t.comparator.subtitle}
            </p>
          </div>

          <div className="space-y-4 text-xs">
            {/* 1. Onde você está */}
            <div className="space-y-2">
              <p className="font-semibold text-[#0B1628] dark:text-slate-200">
                1. {t.comparator.labelWhere}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {locationOptions.map((opt) => {
                  const active = compLocal === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCompLocal(opt.id)}
                      className={`px-3 py-2.5 rounded-lg border text-left font-medium transition-all flex items-center justify-between gap-2 ${
                        active
                          ? 'border-[#0F3D91] bg-[#EFF6FF] dark:bg-[#13223D] dark:border-[#60A5FA] text-[#0B1628] dark:text-white font-semibold'
                          : 'border-[#E5E7EB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#0B1220] text-[#475569] dark:text-slate-300 hover:border-[#94A3B8]'
                      }`}
                    >
                      <span className="leading-snug">{opt.label}</span>
                      {active && (
                        <Check className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Objetivo principal */}
            <div className="space-y-2">
              <p className="font-semibold text-[#0B1628] dark:text-slate-200">
                2. {t.comparator.labelGoal}
              </p>
              <div className="flex flex-wrap gap-2">
                {goalOptions.map((opt) => {
                  const active = compObj === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCompObj(opt.id)}
                      className={`px-3.5 py-2 rounded-lg border font-medium transition-all ${
                        active
                          ? 'border-[#070E1C] dark:border-[#E5C77B] bg-[#070E1C] dark:bg-[#E5C77B] text-white dark:text-[#070E1C] font-semibold'
                          : 'border-[#E5E7EB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#0B1220] text-[#475569] dark:text-slate-300 hover:border-[#94A3B8]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Vínculo familiar */}
            <div className="space-y-2">
              <p className="font-semibold text-[#0B1628] dark:text-slate-200">
                3. {t.comparator.labelTie}
              </p>
              <div className="grid grid-cols-2 gap-2 max-w-md">
                {tieOptions.map((opt) => {
                  const active = compVinculo === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCompVinculo(opt.id)}
                      className={`px-3.5 py-2.5 rounded-lg border font-medium transition-all flex items-center justify-between gap-2 ${
                        active
                          ? 'border-[#0F3D91] bg-[#EFF6FF] dark:bg-[#13223D] dark:border-[#60A5FA] text-[#0B1628] dark:text-white font-semibold'
                          : 'border-[#E5E7EB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#0B1220] text-[#475569] dark:text-slate-300 hover:border-[#94A3B8]'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {active && (
                        <Check className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Right 5 Columns — High-Contrast Executive Navy Dossier Result Panel */}
        <div className="lg:col-span-5 p-7 sm:p-10 bg-[#070E1C] text-white border-t lg:border-t-0 lg:border-l border-white/10 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-[11px] font-mono font-semibold uppercase tracking-[0.08em] text-[#E5C77B]">
                  {t.comparator.resultKicker}
                </p>
                <p className="font-display text-xl font-bold tracking-tight text-white leading-snug">
                  {recommendation.titulo}
                </p>
                <p className="text-xs font-mono text-slate-400">
                  {recommendation.baseLegal}
                </p>
              </div>
              <ShieldCheck className="w-5 h-5 text-[#E5C77B] shrink-0 mt-0.5" aria-hidden="true" />
            </div>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {recommendation.resumo}
            </p>

            <dl className="space-y-2.5 pt-4 border-t border-white/12 text-xs">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-slate-400">{t.comparator.dtProtocol}</dt>
                <dd className="text-right font-semibold text-white">{recommendation.protocoloRegra}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-slate-400">{t.comparator.dtWork}</dt>
                <dd className="text-right font-semibold text-emerald-400">{recommendation.trabalho}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-slate-400">{t.comparator.dtReference}</dt>
                <dd className="text-right font-mono tabular-nums text-[#E5C77B] font-semibold">
                  {recommendation.prazoEstimado}
                </dd>
              </div>
            </dl>

            {recommendation.alerta && (
              <p className="text-xs font-medium text-amber-200 bg-amber-950/50 border border-amber-500/35 rounded-lg p-3.5 leading-relaxed">
                {recommendation.alerta}
              </p>
            )}
          </div>

          <button
            type="button"
            onMouseEnter={() => prefetchRouteChunk('/diagnostico')}
            onClick={() => onNavigateAction('/diagnostico')}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg text-xs sm:text-sm font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] transition-colors shadow-[0_8px_24px_rgba(201,168,106,0.2)]"
          >
            {t.comparator.ctaValidate}
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};
