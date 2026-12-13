import React, { useMemo, useState } from 'react';
import { ArrowRight, Calculator, RefreshCw, TrendingUp } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useLiveExchangeRate } from '../../hooks/useLiveExchangeRate';
import { formatExchangeRateUpdatedLabel, formatPctSigned } from '../../services/exchangeRateService';
import type { ChileCityId } from '../../types/domain';
import {
  clpToBrl,
  compareChileCityCosts,
  formatBrl,
  formatClp,
  formatClpCompact,
  formatUf,
} from '../../utils/chileCostOfLiving';
import { prefetchRouteChunk } from '../../utils/routePrefetch';

interface HomeLiveChileCostBandProps {
  onNavigateAction: (dest: string) => void;
}

type QuickHouseholdProfile = 'solo' | 'couple';

const FEATURED_CITIES: Array<{
  id: ChileCityId;
  tagPt: string;
  tagEs: string;
}> = [
  { id: 'santiago_providencia', tagPt: 'Favorita de brasileiros', tagEs: 'Favorita de brasileños' },
  { id: 'santiago_providencia_las_condes', tagPt: 'Polo corporativo', tagEs: 'Polo corporativo' },
  { id: 'vina_valparaiso', tagPt: 'Litoral com qualidade', tagEs: 'Costa y calidad de vida' },
  { id: 'puerto_varas', tagPt: 'Sul · Lagos e natureza', tagEs: 'Sur · Lagos y naturaleza' },
];

export const HomeLiveChileCostBand: React.FC<HomeLiveChileCostBandProps> = ({
  onNavigateAction,
}) => {
  const { isEsCL } = useLanguage();
  const { rate, loading, refresh } = useLiveExchangeRate({ autoRefreshMs: 5 * 60 * 1000 });
  const [household, setHousehold] = useState<QuickHouseholdProfile>('solo');

  const cityPreviews = useMemo(() => {
    const isCouple = household === 'couple';
    return FEATURED_CITIES.map((entry) => {
      const result = compareChileCityCosts({
        cityId: entry.id,
        housingProfile: isCouple ? 'depto_1_2q' : 'studio_compacto',
        lifestyleTier: 'equilibrado',
        healthPlan: 'isapre',
        mobilityMode: 'misto_apps',
        educationTier: 'publica_gratuita',
        seasonMode: 'media_anual',
        withoutLocalGuarantor: true,
        adults: isCouple ? 2 : 1,
        dependentsCount: 0,
        exchangeRateBrlClp: rate.brlToClp,
        ufRateClp: rate.ufClp,
      }).primary;

      return {
        ...entry,
        name: result.city.shortName,
        region: result.city.region,
        monthlyClp: result.monthlyClpTotal,
        monthlyBrl: result.monthlyBrlTotal,
        monthlyUf: result.monthlyUfTotal,
        arrivalBrl: result.arrivalReserveBrl,
      };
    });
  }, [household, rate.brlToClp, rate.ufClp]);

  return (
    <div
      data-testid="home-live-chile-cost-band"
      className="rounded-2xl overflow-hidden border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0D1422] shadow-[0_20px_50px_-28px_rgba(7,14,28,0.22)]"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Left Column — Deep Executive Navy Panel with Real-Time CLP/BRL Feed */}
        <div className="lg:col-span-5 relative overflow-hidden bg-[#070E1C] text-white p-7 sm:p-9 flex flex-col justify-between gap-7">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-28 -right-24 w-72 h-72 rounded-full opacity-25 blur-3xl"
            style={{
              background: 'radial-gradient(circle, rgba(201,168,106,0.45) 0%, rgba(7,14,28,0) 70%)',
            }}
          />

          <div className="relative space-y-4">
            <div className="flex items-center gap-2.5">
              <span aria-hidden="true" className="h-px w-6 bg-[#C9A86A]" />
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#C9A86A]">
                {isEsCL
                  ? 'Tipo de Cambio Real · Planificación Financiera'
                  : 'Câmbio em Tempo Real · Planejamento Financeiro'}
              </p>
            </div>

            <h3 className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-white leading-[1.15] text-balance">
              {isEsCL
                ? 'Cuánto cuesta vivir en Chile al tipo de cambio CLP/BRL de hoy'
                : 'Quanto custa viver no Chile no câmbio CLP/BRL de hoje'}
            </h3>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {isEsCL
                ? 'Actualizamos automáticamente el cambio CLP/BRL y el valor de la UF para que proyectes tu llegada con cifras reales.'
                : 'Buscamos automaticamente a cotação CLP/BRL e a UF oficial para que você planeje sua mudança e reserva de chegada com valores reais.'}
            </p>
          </div>

          {/* Crisp Tabular Live Rates Matrix */}
          <div className="relative space-y-3 pt-4 border-t border-white/12">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-200">
                <TrendingUp className="w-3.5 h-3.5 text-[#E5C77B]" aria-hidden="true" />
                {rate.isLive
                  ? isEsCL
                    ? 'Cotización en vivo'
                    : 'Cotação ao vivo'
                  : isEsCL
                    ? 'Referencia base'
                    : 'Referência base'}
              </span>
              <button
                type="button"
                disabled={loading}
                onClick={() => void refresh()}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#E5C77B] hover:text-white transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
                {loading
                  ? isEsCL
                    ? 'Actualizando...'
                    : 'Atualizando...'
                  : isEsCL
                    ? 'Actualizar'
                    : 'Atualizar'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-white/12 bg-white/[0.04] p-3.5">
                <div className="flex items-center justify-between gap-1">
                  <p className="text-[10px] uppercase tracking-[0.06em] text-slate-400 whitespace-nowrap">
                    R$ 1,00 em CLP
                  </p>
                  {rate.changePct !== null && (
                    <span
                      className={`font-mono text-[10px] font-semibold tabular-nums whitespace-nowrap ${
                        rate.changePct >= 0 ? 'text-emerald-400' : 'text-amber-300'
                      }`}
                    >
                      {formatPctSigned(rate.changePct)}
                    </span>
                  )}
                </div>
                <p
                  className="font-mono text-lg sm:text-xl font-bold text-white tabular-nums whitespace-nowrap mt-1"
                  data-testid="home-live-brl-clp"
                >
                  CLP {rate.brlToClp.toFixed(2).replace('.', ',')}
                </p>
              </div>
              <div className="rounded-xl border border-white/12 bg-white/[0.04] p-3.5">
                <p className="text-[10px] uppercase tracking-[0.06em] text-slate-400 whitespace-nowrap">
                  CLP 1.000 em BRL
                </p>
                <p className="font-mono text-lg sm:text-xl font-bold text-[#E5C77B] tabular-nums whitespace-nowrap mt-1">
                  R$ {rate.clp1000ToBrl.toFixed(2).replace('.', ',')}
                </p>
              </div>
            </div>

            {/* Indicadores Oficiais Chile-Brasil com Contexto Prático */}
            <div className="grid grid-cols-2 gap-2.5 pt-1 text-[11px]">
              <div className="rounded-lg border border-white/10 bg-white/[0.025] px-3 py-2 min-w-0">
                <p className="text-[10px] text-slate-400 truncate">
                  {isEsCL ? 'UF Oficial · Arriendos' : 'UF Oficial · Aluguéis'}
                </p>
                <p
                  className="font-mono font-semibold text-white tabular-nums mt-0.5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5"
                  data-testid="home-live-uf"
                >
                  <span className="whitespace-nowrap">{formatClp(rate.ufClp)}</span>
                  <span className="text-[10px] text-slate-400 font-normal whitespace-nowrap">
                    {formatBrl(clpToBrl(rate.ufClp, rate.brlToClp))}
                  </span>
                </p>
              </div>
              <div className="rounded-lg border border-white/10 bg-white/[0.025] px-3 py-2 min-w-0">
                <p className="text-[10px] text-slate-400 truncate">
                  {isEsCL ? 'UTM · Multas SERMIG/SII' : 'UTM · Multas SERMIG/SII'}
                </p>
                <p
                  className="font-mono font-semibold text-white tabular-nums mt-0.5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5"
                  data-testid="home-live-utm"
                >
                  <span className="whitespace-nowrap">{formatClp(rate.utmClp)}</span>
                  <span className="text-[10px] text-slate-400 font-normal whitespace-nowrap">
                    {formatBrl(clpToBrl(rate.utmClp, rate.brlToClp))}
                  </span>
                </p>
              </div>
              <div className="rounded-lg border border-white/10 bg-white/[0.025] px-3 py-2 min-w-0">
                <p className="text-[10px] text-slate-400 truncate">
                  {isEsCL ? 'Dólar y Euro en Chile' : 'Dólar e Euro no Chile'}
                </p>
                <p className="font-mono font-semibold text-slate-200 tabular-nums mt-0.5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                  <span className="whitespace-nowrap">US$ {rate.usdClp.toLocaleString('pt-BR')}</span>
                  <span className="text-[10px] text-slate-400 font-normal whitespace-nowrap">
                    € {rate.eurClp.toLocaleString('pt-BR')}
                  </span>
                </p>
              </div>
              <div className="rounded-lg border border-white/10 bg-white/[0.025] px-3 py-2 min-w-0">
                <p className="text-[10px] text-slate-400 truncate">
                  {isEsCL ? 'Sueldo Mínimo (IMM)' : 'Salário Mín. Chile (IMM)'}
                </p>
                <p className="font-mono font-semibold text-slate-200 tabular-nums mt-0.5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                  <span className="whitespace-nowrap">{formatClp(rate.immClp)}</span>
                  <span className="text-[10px] text-slate-400 font-normal whitespace-nowrap">
                    {formatBrl(clpToBrl(rate.immClp, rate.brlToClp))}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[10px] font-mono tabular-nums text-slate-400">
              <span>
                {rate.tpmPct !== null ? `TPM ${rate.tpmPct.toFixed(2).replace('.', ',')}%` : 'Banco Central'}
                {rate.ipcPct !== null ? ` · IPC ${formatPctSigned(rate.ipcPct)}` : ''}
                {` · US$ 1 = R$ ${rate.usdBrl.toFixed(2).replace('.', ',')}`}
              </span>
              <span>
                {rate.provider} · {formatExchangeRateUpdatedLabel(rate.updatedAt)}
              </span>
            </div>
          </div>

          <div className="relative pt-1">
            <button
              type="button"
              onMouseEnter={() => prefetchRouteChunk('/ferramentas')}
              onClick={() => onNavigateAction('/ferramentas?tool=cidades')}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg text-xs sm:text-sm font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] transition-colors whitespace-nowrap"
            >
              <Calculator className="w-4 h-4 shrink-0" aria-hidden="true" />
              {isEsCL
                ? 'Explorar 16 Ciudades y Poder Adquisitivo'
                : 'Explorar 16 Cidades e Poder de Compra'}
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Right Column — Interactive 4-City Cost Snapshot Converted Live */}
        <div className="lg:col-span-7 p-7 sm:p-9 flex flex-col justify-between gap-6 bg-white dark:bg-[#0D1422]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
                {isEsCL
                  ? 'Referencia mensual estimada · Alquiler + vida diaria'
                  : 'Estimativa mensal em tempo real · Moradia + rotina'}
              </p>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                {household === 'solo'
                  ? isEsCL
                    ? 'Perfil 1 adulto · Studio / 1D · Plan equilibrado'
                    : 'Perfil 1 adulto · Studio / 1 quarto · Padrão equilibrado'
                  : isEsCL
                    ? 'Perfil pareja (2 adultos) · Depto 2D · Plan equilibrado'
                    : 'Perfil casal (2 adultos) · Apto 2 quartos · Padrão equilibrado'}
              </p>
            </div>

            <div
              role="group"
              aria-label={isEsCL ? 'Perfil de simulación rápida' : 'Perfil de simulação rápida'}
              className="inline-flex rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F7F8FA] dark:bg-[#0B1220] p-0.5 text-xs self-start sm:self-auto shrink-0"
            >
              <button
                type="button"
                onClick={() => setHousehold('solo')}
                className={`px-3 py-1.5 rounded-md font-semibold transition-colors whitespace-nowrap ${
                  household === 'solo'
                    ? 'bg-[#070E1C] dark:bg-[#0F3D91] text-white'
                    : 'text-[#475569] dark:text-slate-300 hover:text-[#0B1628] dark:hover:text-white'
                }`}
              >
                {isEsCL ? '1 persona' : '1 pessoa'}
              </button>
              <button
                type="button"
                onClick={() => setHousehold('couple')}
                className={`px-3 py-1.5 rounded-md font-semibold transition-colors whitespace-nowrap ${
                  household === 'couple'
                    ? 'bg-[#070E1C] dark:bg-[#0F3D91] text-white'
                    : 'text-[#475569] dark:text-slate-300 hover:text-[#0B1628] dark:hover:text-white'
                }`}
              >
                {isEsCL ? 'Pareja (2D)' : 'Casal (2D)'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {cityPreviews.map((city) => (
              <div
                key={city.id}
                className="group rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0A111E] hover:border-[#C9A86A]/70 dark:hover:border-[#C9A86A]/55 p-4 sm:p-5 flex flex-col justify-between gap-3 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="font-display text-base font-bold text-[#0B1628] dark:text-white leading-snug">
                      {city.name}
                    </h4>
                    <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                      {isEsCL ? city.tagEs : city.tagPt}
                    </p>
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-[#8C6D14] dark:text-[#C9A86A] tabular-nums whitespace-nowrap shrink-0">
                    {formatUf(city.monthlyUf)}
                  </span>
                </div>

                <div className="pt-2 border-t border-[#E5E7EB] dark:border-[#1E293B]">
                  <p className="font-mono text-xl font-bold text-[#070E1C] dark:text-white tabular-nums leading-tight">
                    {formatBrl(city.monthlyBrl)}
                    <span className="text-[11px] font-sans font-normal text-[#64748B] dark:text-slate-400">
                      /mês
                    </span>
                  </p>
                  <div className="flex items-center justify-between gap-2 mt-1 text-[11px] font-mono tabular-nums text-[#475569] dark:text-slate-400">
                    <span>≈ {formatClpCompact(city.monthlyClp)}/mês</span>
                    <span>
                      {isEsCL ? 'Llegada:' : 'Chegada:'} {formatBrl(city.arrivalBrl)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E5E7EB] dark:border-[#1E293B] text-xs">
            <p className="text-[#64748B] dark:text-slate-400">
              {isEsCL
                ? 'En el Portal del Cliente personalizas 16 ciudades, hijos, Isapre/Fonasa y exportas todo en PDF.'
                : 'No Portal do Cliente você personaliza 16 cidades, filhos, plano de saúde e exporta seu resumo em PDF.'}
            </p>
            <button
              type="button"
              onMouseEnter={() => prefetchRouteChunk('/diagnostico')}
              onClick={() => onNavigateAction('/diagnostico')}
              className="inline-flex items-center gap-1.5 font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              {isEsCL ? 'Hacer diagnóstico gratuito' : 'Fazer diagnóstico gratuito'}
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
