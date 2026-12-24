import React, { Suspense, useMemo, useState } from 'react';
import { ArrowRight, ArrowUpRight, Calculator, MapPin, RefreshCw, TrendingUp } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useLiveExchangeRate } from '../../hooks/useLiveExchangeRate';
import { formatExchangeRateUpdatedLabel, formatPctSigned } from '../../services/exchangeRateService';
import type { ChileCityId } from '../../types/domain';
import {
  CHILE_CITY_PROFILES,
  CHILE_MACRO_ZONES,
  clpToBrl,
  compareChileCityCosts,
  formatBrl,
  formatClp,
  formatClpCompact,
  formatUf,
} from '../../utils/chileCostOfLiving';
import type { SimpleHouseholdProfile } from '../../utils/relocationToolsEngine';
import { prefetchRouteChunk } from '../../utils/routePrefetch';
import {
  normalizeToolsSharedProfile,
  readStoredToolsSharedProfile,
  saveStoredToolsSharedProfile,
} from '../../utils/toolsSharedProfile';
import { lazyWithRetry } from '../../utils/dynamicImportRecovery';

const BrlClpHistoryChart = lazyWithRetry(() =>
  import('../exchange/BrlClpHistoryChart').then((m) => ({ default: m.BrlClpHistoryChart })),
);

interface HomeLiveChileCostBandProps {
  onNavigateAction: (dest: string) => void;
}

type HomeRegionTabId = 'destaques' | 'sul_lagos' | 'norte' | 'patagonia';

interface FeaturedCitySpec {
  id: ChileCityId;
  tag: Record<'pt-BR' | 'es-CL' | 'en-US' | 'fr-FR' | 'it-IT', string>;
}

const REGION_TABS: Array<{
  id: HomeRegionTabId;
  label: Record<'pt-BR' | 'es-CL' | 'en-US' | 'fr-FR' | 'it-IT', string>;
  cities: FeaturedCitySpec[];
}> = [
  {
    id: 'destaques',
    label: {
      'pt-BR': 'Destaques',
      'es-CL': 'Destacadas',
      'en-US': 'Featured',
      'fr-FR': 'À la une',
      'it-IT': 'In evidenza',
    },
    cities: [
      {
        id: 'santiago_providencia',
        tag: {
          'pt-BR': 'Favorita de brasileiros',
          'es-CL': 'Favorita de brasileños',
          'en-US': 'Top choice for expats',
          'fr-FR': 'Prisée des expatriés',
          'it-IT': 'Scelta preferita',
        },
      },
      {
        id: 'santiago_providencia_las_condes',
        tag: {
          'pt-BR': 'Polo corporativo',
          'es-CL': 'Polo corporativo',
          'en-US': 'Corporate hub',
          'fr-FR': 'Pôle corporatif',
          'it-IT': 'Polo aziendale',
        },
      },
      {
        id: 'vina_valparaiso',
        tag: {
          'pt-BR': 'Litoral com qualidade',
          'es-CL': 'Costa y calidad de vida',
          'en-US': 'Coastal lifestyle',
          'fr-FR': 'Côte et qualité de vie',
          'it-IT': 'Costa e qualità di vita',
        },
      },
      {
        id: 'puerto_varas',
        tag: {
          'pt-BR': 'Sul · Lagos e natureza',
          'es-CL': 'Sur · Lagos y naturaleza',
          'en-US': 'South · Lakes & nature',
          'fr-FR': 'Sud · Lacs et nature',
          'it-IT': 'Sud · Laghi e natura',
        },
      },
    ],
  },
  {
    id: 'sul_lagos',
    label: {
      'pt-BR': 'Sul & Lagos',
      'es-CL': 'Sur y Lagos',
      'en-US': 'South & Lakes',
      'fr-FR': 'Sud & Lacs',
      'it-IT': 'Sud & Laghi',
    },
    cities: [
      {
        id: 'osorno',
        tag: {
          'pt-BR': 'Los Lagos · Agro e custo equilibrado',
          'es-CL': 'Los Lagos · Agro y costo equilibrado',
          'en-US': 'Los Lagos · Balanced family city',
          'fr-FR': 'Los Lagos · Coût équilibré',
          'it-IT': 'Los Lagos · Costo equilibrato',
        },
      },
      {
        id: 'valdivia',
        tag: {
          'pt-BR': 'Los Ríos · Universitária e rios',
          'es-CL': 'Los Ríos · Universitaria y ríos',
          'en-US': 'Los Ríos · River & university city',
          'fr-FR': 'Los Ríos · Rivières & université',
          'it-IT': 'Los Ríos · Fiumi e università',
        },
      },
      {
        id: 'puerto_varas',
        tag: {
          'pt-BR': 'Lago Llanquihue · Vulcão Osorno',
          'es-CL': 'Lago Llanquihue · Volcán Osorno',
          'en-US': 'Llanquihue Lake · Volcano views',
          'fr-FR': 'Lac Llanquihue · Volcan Osorno',
          'it-IT': 'Lago Llanquihue · Vulcano Osorno',
        },
      },
      {
        id: 'pucon_villarrica',
        tag: {
          'pt-BR': 'Araucanía · Lagos e turismo',
          'es-CL': 'Araucanía · Lagos y turismo',
          'en-US': 'Araucanía · Lakes & outdoors',
          'fr-FR': 'Araucanía · Lacs et plein air',
          'it-IT': 'Araucanía · Laghi e natura',
        },
      },
    ],
  },
  {
    id: 'norte',
    label: {
      'pt-BR': 'Norte',
      'es-CL': 'Norte',
      'en-US': 'North',
      'fr-FR': 'Nord',
      'it-IT': 'Nord',
    },
    cities: [
      {
        id: 'arica',
        tag: {
          'pt-BR': 'Eterna primavera · Custo acessível',
          'es-CL': 'Eterna primavera · Costo accesible',
          'en-US': 'Eternal spring · Affordable coast',
          'fr-FR': 'Printemps éternel · Abordable',
          'it-IT': 'Eterna primavera · Accessibile',
        },
      },
      {
        id: 'iquique',
        tag: {
          'pt-BR': 'Tarapacá · Praias e ZOFRI',
          'es-CL': 'Tarapacá · Playas y ZOFRI',
          'en-US': 'Tarapacá · Beaches & free zone',
          'fr-FR': 'Tarapacá · Plages & zone franche',
          'it-IT': 'Tarapacá · Spiagge e zona franca',
        },
      },
      {
        id: 'antofagasta',
        tag: {
          'pt-BR': 'Capital da mineração e energia',
          'es-CL': 'Capital minera y energética',
          'en-US': 'Mining & energy capital',
          'fr-FR': 'Capitale minière et énergétique',
          'it-IT': 'Capitale mineraria ed energetica',
        },
      },
      {
        id: 'la_serena',
        tag: {
          'pt-BR': 'Coquimbo · Sol e famílias',
          'es-CL': 'Coquimbo · Sol y familias',
          'en-US': 'Coquimbo · Sunny family coast',
          'fr-FR': 'Coquimbo · Soleil et familles',
          'it-IT': 'Coquimbo · Sole e famiglie',
        },
      },
    ],
  },
  {
    id: 'patagonia',
    label: {
      'pt-BR': 'Patagônia',
      'es-CL': 'Patagonia',
      'en-US': 'Patagonia',
      'fr-FR': 'Patagonie',
      'it-IT': 'Patagonia',
    },
    cities: [
      {
        id: 'castro_chiloe',
        tag: {
          'pt-BR': 'Ilha de Chiloé · Vida tranquila',
          'es-CL': 'Isla de Chiloé · Vida tranquila',
          'en-US': 'Chiloé Island · Calm coastal life',
          'fr-FR': 'Île de Chiloé · Vie paisible',
          'it-IT': 'Isola di Chiloé · Vita tranquilla',
        },
      },
      {
        id: 'coyhaique',
        tag: {
          'pt-BR': 'Aysén · Carretera Austral',
          'es-CL': 'Aysén · Carretera Austral',
          'en-US': 'Aysén · Carretera Austral hub',
          'fr-FR': 'Aysén · Carretera Austral',
          'it-IT': 'Aysén · Carretera Austral',
        },
      },
      {
        id: 'puerto_natales',
        tag: {
          'pt-BR': 'Portal de Torres del Paine',
          'es-CL': 'Puerta a Torres del Paine',
          'en-US': 'Gateway to Torres del Paine',
          'fr-FR': 'Porte de Torres del Paine',
          'it-IT': 'Porta di Torres del Paine',
        },
      },
      {
        id: 'punta_arenas',
        tag: {
          'pt-BR': 'Magallanes · Zona Franca austral',
          'es-CL': 'Magallanes · Zona Franca austral',
          'en-US': 'Magallanes · Southern free zone',
          'fr-FR': 'Magallanes · Zone franche australe',
          'it-IT': 'Magallanes · Zona franca australe',
        },
      },
    ],
  },
];

export const HomeLiveChileCostBand: React.FC<HomeLiveChileCostBandProps> = ({
  onNavigateAction,
}) => {
  const { pickLocale } = useLanguage();
  const { rate, loading, refresh } = useLiveExchangeRate({ autoRefreshMs: 5 * 60 * 1000 });
  const [household, setHousehold] = useState<SimpleHouseholdProfile>('solo');
  const [activeRegionTab, setActiveRegionTab] = useState<HomeRegionTabId>('destaques');

  const perMonthSuffix = pickLocale({
    'pt-BR': '/mês',
    'es-CL': '/mes',
    'en-US': '/mo',
    'fr-FR': '/mois',
    'it-IT': '/mese',
  });

  const activeRegionSpec = useMemo(
    () => REGION_TABS.find((t) => t.id === activeRegionTab) || REGION_TABS[0],
    [activeRegionTab],
  );

  const openCityInTools = (cityId: ChileCityId) => {
    const nextProfile = normalizeToolsSharedProfile(
      { cityId, household },
      readStoredToolsSharedProfile(),
    );
    saveStoredToolsSharedProfile(nextProfile);
    onNavigateAction(`/ferramentas?tool=mapa_chile&city=${cityId}&household=${household}`);
  };

  const cityPreviews = useMemo(() => {
    const isCouple = household === 'casal';
    const isFamily = household === 'familia';
    return activeRegionSpec.cities.map((entry) => {
      const result = compareChileCityCosts({
        cityId: entry.id,
        housingProfile: isFamily ? 'casa_familia' : isCouple ? 'depto_1_2q' : 'studio_compacto',
        lifestyleTier: 'equilibrado',
        healthPlan: 'isapre',
        mobilityMode: 'misto_apps',
        educationTier: isFamily ? 'subvencionada' : 'publica_gratuita',
        seasonMode: 'media_anual',
        withoutLocalGuarantor: true,
        adults: isCouple || isFamily ? 2 : 1,
        dependentsCount: isFamily ? 1 : 0,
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
  }, [activeRegionSpec, household, rate.brlToClp, rate.ufClp]);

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
                {pickLocale({
                  'pt-BR': 'Câmbio em Tempo Real · Planejamento Financeiro',
                  'es-CL': 'Tipo de Cambio Real · Planificación Financiera',
                  'en-US': 'Live Exchange Rate · Financial Planning',
                  'fr-FR': 'Taux de Change en Direct · Planification Financière',
                  'it-IT': 'Cambio in Tempo Reale · Pianificazione Finanziaria',
                })}
              </p>
            </div>

            <h3 className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-white leading-[1.15] text-balance">
              {pickLocale({
                'pt-BR': 'Quanto custa viver no Chile no câmbio CLP/BRL de hoje',
                'es-CL': 'Cuánto cuesta vivir en Chile al tipo de cambio CLP/BRL de hoy',
                'en-US': 'How much it costs to live in Chile at today’s CLP/BRL rate',
                'fr-FR': 'Combien coûte la vie au Chili au taux CLP/BRL du jour',
                'it-IT': 'Quanto costa vivere in Cile al cambio CLP/BRL di oggi',
              })}
            </h3>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {pickLocale({
                'pt-BR': 'Buscamos automaticamente a cotação CLP/BRL e a UF oficial para que você planeje sua mudança e reserva de chegada com valores reais.',
                'es-CL': 'Actualizamos automáticamente el cambio CLP/BRL y el valor de la UF para que proyectes tu llegada con cifras reales.',
                'en-US': 'We automatically sync live CLP/BRL exchange rates and official Chilean UF so you plan your move and arrival reserve with real figures.',
                'fr-FR': 'Nous actualisons automatiquement le change CLP/BRL et l’UF officielle pour budgéter votre installation avec des chiffres réels.',
                'it-IT': 'Aggiorniamo automaticamente il cambio CLP/BRL e l’UF ufficiale per pianificare il trasferimento con valori reali.',
              })}
            </p>
          </div>

          {/* Crisp Tabular Live Rates Matrix */}
          <div className="relative space-y-3 pt-4 border-t border-white/12">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-200">
                <TrendingUp className="w-3.5 h-3.5 text-[#E5C77B]" aria-hidden="true" />
                {rate.isLive
                  ? pickLocale({
                      'pt-BR': 'Cotação ao vivo',
                      'es-CL': 'Cotización en vivo',
                      'en-US': 'Live market rate',
                      'fr-FR': 'Cours en direct',
                      'it-IT': 'Cambio in diretta',
                    })
                  : pickLocale({
                      'pt-BR': 'Referência base',
                      'es-CL': 'Referencia base',
                      'en-US': 'Baseline reference',
                      'fr-FR': 'Référence de base',
                      'it-IT': 'Riferimento base',
                    })}
              </span>
              <button
                type="button"
                disabled={loading}
                onClick={() => void refresh()}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#E5C77B] hover:text-white transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
                {loading
                  ? pickLocale({
                      'pt-BR': 'Atualizando...',
                      'es-CL': 'Actualizando...',
                      'en-US': 'Refreshing...',
                      'fr-FR': 'Mise à jour...',
                      'it-IT': 'Aggiornamento...',
                    })
                  : pickLocale({
                      'pt-BR': 'Atualizar',
                      'es-CL': 'Actualizar',
                      'en-US': 'Refresh',
                      'fr-FR': 'Actualiser',
                      'it-IT': 'Aggiorna',
                    })}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-white/12 bg-white/[0.04] p-3.5">
                <div className="flex items-center justify-between gap-1">
                  <p className="text-[10px] uppercase tracking-[0.06em] text-slate-400 whitespace-nowrap">
                    R$ 1,00 → CLP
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
                  CLP 1.000 → BRL
                </p>
                <p className="font-mono text-lg sm:text-xl font-bold text-[#E5C77B] tabular-nums whitespace-nowrap mt-1">
                  R$ {rate.clp1000ToBrl.toFixed(2).replace('.', ',')}
                </p>
              </div>
            </div>

            {/* Indicadores Oficiais Chile-Brasil com Contexto Prático */}
            <div className="grid grid-cols-2 gap-2.5 pt-1 text-[11px]">
              <div className="rounded-lg border border-white/10 bg-white/[0.025] px-3 py-2 min-w-0">
                <p className="text-[10px] text-slate-400 leading-snug">
                  {pickLocale({
                    'pt-BR': 'UF (Unidade de Fomento) · Base oficial de aluguéis e imóveis',
                    'es-CL': 'UF (Unidad de Fomento) · Base oficial de arriendos e inmuebles',
                    'en-US': 'UF (Unidad de Fomento) · Official rent & real-estate index',
                    'fr-FR': 'UF (Unité de Fomento) · Indice officiel des loyers et biens',
                    'it-IT': 'UF (Unidad de Fomento) · Indice ufficiale affitti e immobili',
                  })}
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
                <p className="text-[10px] text-slate-400 leading-snug">
                  {pickLocale({
                    'pt-BR': 'UTM (Unidade Tributária Mensal) · Base para multas e taxas SERMIG/SII',
                    'es-CL': 'UTM (Unidad Tributaria Mensual) · Base para multas y tasas SERMIG/SII',
                    'en-US': 'UTM (Monthly Tax Unit) · Basis for SERMIG/SII fines & fees',
                    'fr-FR': 'UTM (Unité Fiscale Mensuelle) · Base des amendes SERMIG/SII',
                    'it-IT': 'UTM (Unità Tributaria Mensile) · Base per sanzioni SERMIG/SII',
                  })}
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
                  {pickLocale({
                    'pt-BR': 'Dólar e Euro no Chile',
                    'es-CL': 'Dólar y Euro en Chile',
                    'en-US': 'USD & EUR in Chile',
                    'fr-FR': 'Dollar et Euro au Chili',
                    'it-IT': 'Dollaro ed Euro in Cile',
                  })}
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
                  {pickLocale({
                    'pt-BR': 'Salário Mín. Chile (IMM)',
                    'es-CL': 'Sueldo Mínimo (IMM)',
                    'en-US': 'Chile Min. Wage (IMM)',
                    'fr-FR': 'Salaire Min. Chili (IMM)',
                    'it-IT': 'Salario Min. Cile (IMM)',
                  })}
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
              onClick={() => onNavigateAction('/ferramentas?tool=mapa_chile')}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg text-xs sm:text-sm font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Calculator className="w-4 h-4 shrink-0" aria-hidden="true" />
              {pickLocale({
                'pt-BR': 'Explorar 27 Cidades e Poder de Compra',
                'es-CL': 'Explorar 27 Ciudades y Poder Adquisitivo',
                'en-US': 'Explore 27 Cities & Purchasing Power',
                'fr-FR': 'Explorer 27 Villes & Pouvoir d’Achat',
                'it-IT': 'Esplora 27 Città e Potere d’Acquisto',
              })}
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Right Column — Interactive Regional Explorer & 4-City Live Cards */}
        <div className="lg:col-span-7 p-7 sm:p-9 flex flex-col justify-between gap-5 bg-white dark:bg-[#0D1422]">
          <div className="space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
                  {pickLocale({
                    'pt-BR': 'Estimativa mensal em tempo real · Clique na cidade para explorar',
                    'es-CL': 'Referencia mensual en vivo · Haz clic en una ciudad para explorar',
                    'en-US': 'Live monthly estimate · Click any city to explore',
                    'fr-FR': 'Estimation mensuelle en direct · Cliquez sur une ville',
                    'it-IT': 'Stima mensile in tempo reale · Clicca su una città',
                  })}
                </p>
                <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                  {household === 'solo'
                    ? pickLocale({
                        'pt-BR': '1 adulto · Studio / 1 quarto · Padrão equilibrado',
                        'es-CL': '1 adulto · Studio / 1D · Plan equilibrado',
                        'en-US': '1 adult · Studio / 1BR · Balanced standard',
                        'fr-FR': '1 adulte · Studio / T2 · Standard équilibré',
                        'it-IT': '1 adulto · Monolocale / 1 camera · Standard equilibrato',
                      })
                    : household === 'casal'
                      ? pickLocale({
                          'pt-BR': 'Casal (2 adultos) · Apto 2 quartos · Padrão equilibrado',
                          'es-CL': 'Pareja (2 adultos) · Depto 2D · Plan equilibrado',
                          'en-US': 'Couple (2 adults) · 2BR apt · Balanced standard',
                          'fr-FR': 'Couple (2 adultes) · Appt 2 ch. · Standard équilibré',
                          'it-IT': 'Coppia (2 adulti) · Appartamento 2 cam. · Standard equilibrato',
                        })
                      : pickLocale({
                          'pt-BR': 'Família (2 adultos + 1 filho) · 3 quartos + escola · Equilibrado',
                          'es-CL': 'Familia (2 adultos + 1 hijo) · 3D + colegio · Equilibrado',
                          'en-US': 'Family (2 adults + 1 child) · 3BR + school · Balanced',
                          'fr-FR': 'Famille (2 adultes + 1 enfant) · T4 + école · Équilibré',
                          'it-IT': 'Famiglia (2 adulti + 1 figlio) · 3 cam. + scuola · Equilibrato',
                        })}
                </p>
              </div>

              <div
                role="group"
                aria-label={pickLocale({
                  'pt-BR': 'Perfil de simulação rápida',
                  'es-CL': 'Perfil de simulación rápida',
                  'en-US': 'Quick simulation profile',
                  'fr-FR': 'Profil de simulation rapide',
                  'it-IT': 'Profilo di simulazione rapida',
                })}
                className="inline-flex rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F7F8FA] dark:bg-[#0B1220] p-0.5 text-xs self-start sm:self-auto shrink-0"
              >
                <button
                  type="button"
                  onClick={() => setHousehold('solo')}
                  className={`px-2.5 py-1.5 rounded-md font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    household === 'solo'
                      ? 'bg-[#070E1C] dark:bg-[#0F3D91] text-white'
                      : 'text-[#475569] dark:text-slate-300 hover:text-[#0B1628] dark:hover:text-white'
                  }`}
                >
                  {pickLocale({
                    'pt-BR': '1 pessoa',
                    'es-CL': '1 persona',
                    'en-US': '1 adult',
                    'fr-FR': '1 pers.',
                    'it-IT': '1 pers.',
                  })}
                </button>
                <button
                  type="button"
                  onClick={() => setHousehold('casal')}
                  className={`px-2.5 py-1.5 rounded-md font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    household === 'casal'
                      ? 'bg-[#070E1C] dark:bg-[#0F3D91] text-white'
                      : 'text-[#475569] dark:text-slate-300 hover:text-[#0B1628] dark:hover:text-white'
                  }`}
                >
                  {pickLocale({
                    'pt-BR': 'Casal',
                    'es-CL': 'Pareja',
                    'en-US': 'Couple',
                    'fr-FR': 'Couple',
                    'it-IT': 'Coppia',
                  })}
                </button>
                <button
                  type="button"
                  onClick={() => setHousehold('familia')}
                  className={`px-2.5 py-1.5 rounded-md font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    household === 'familia'
                      ? 'bg-[#070E1C] dark:bg-[#0F3D91] text-white'
                      : 'text-[#475569] dark:text-slate-300 hover:text-[#0B1628] dark:hover:text-white'
                  }`}
                >
                  {pickLocale({
                    'pt-BR': 'Família',
                    'es-CL': 'Familia',
                    'en-US': 'Family',
                    'fr-FR': 'Famille',
                    'it-IT': 'Famiglia',
                  })}
                </button>
              </div>
            </div>

            {/* Abas regionais interativas + seletor direto das 27 cidades */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div
                role="tablist"
                aria-label={pickLocale({
                  'pt-BR': 'Regiões do Chile',
                  'es-CL': 'Regiones de Chile',
                  'en-US': 'Regions of Chile',
                  'fr-FR': 'Régions du Chili',
                  'it-IT': 'Regioni del Cile',
                })}
                className="flex flex-wrap items-center gap-1.5"
              >
                {REGION_TABS.map((tab) => {
                  const isActive = tab.id === activeRegionTab;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveRegionTab(tab.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-[#0B1628] dark:bg-[#E5C77B] text-white dark:text-[#070E1C] border-[#0B1628] dark:border-[#E5C77B]'
                          : 'bg-[#F8FAFC] dark:bg-[#0A111E] text-[#475569] dark:text-slate-300 border-[#E5E7EB] dark:border-[#1E293B] hover:border-[#0F3D91]/40 dark:hover:border-[#E5C77B]/45'
                      }`}
                    >
                      {pickLocale(tab.label)}
                    </button>
                  );
                })}
              </div>

              <div className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#E5C77B] shrink-0" aria-hidden="true" />
                <label htmlFor="home-quick-city-jump" className="sr-only">
                  {pickLocale({
                    'pt-BR': 'Abrir qualquer uma das 27 cidades do Chile',
                    'es-CL': 'Abrir cualquiera de las 27 ciudades de Chile',
                    'en-US': 'Jump to any of the 27 Chilean cities',
                    'fr-FR': 'Accéder à l’une des 27 villes du Chili',
                    'it-IT': 'Vai a una delle 27 città del Cile',
                  })}
                </label>
                <select
                  id="home-quick-city-jump"
                  defaultValue=""
                  onChange={(e) => {
                    const chosen = e.target.value as ChileCityId;
                    if (chosen) openCityInTools(chosen);
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#0A111E] text-xs font-medium text-[#0B1628] dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0F3D91]/30 cursor-pointer"
                >
                  <option value="" disabled>
                    {pickLocale({
                      'pt-BR': 'Ir para cidade (27)...',
                      'es-CL': 'Ir a ciudad (27)...',
                      'en-US': 'Jump to city (27)...',
                      'fr-FR': 'Aller à la ville (27)...',
                      'it-IT': 'Vai alla città (27)...',
                    })}
                  </option>
                  {CHILE_MACRO_ZONES.map((zone) => {
                    const zoneCities = CHILE_CITY_PROFILES.filter((c) => c.macroZone === zone.id);
                    if (zoneCities.length === 0) return null;
                    return (
                      <optgroup key={zone.id} label={zone.label}>
                        {zoneCities.map((city) => (
                          <option key={city.id} value={city.id}>
                            {city.shortName}
                          </option>
                        ))}
                      </optgroup>
                    );
                  })}
                </select>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {cityPreviews.map((city) => (
              <button
                key={`${activeRegionTab}_${city.id}`}
                type="button"
                onMouseEnter={() => prefetchRouteChunk('/ferramentas')}
                onClick={() => openCityInTools(city.id)}
                className="group text-left rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0A111E] hover:border-[#0F3D91]/55 dark:hover:border-[#E5C77B]/60 hover:bg-white dark:hover:bg-[#0F192D] p-4 sm:p-5 flex flex-col justify-between gap-3 transition-all cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2 w-full">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h4 className="font-display text-base font-bold text-[#0B1628] dark:text-white leading-snug truncate">
                        {city.name}
                      </h4>
                      <ArrowUpRight
                        className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#0F3D91] dark:group-hover:text-[#E5C77B] transition-colors shrink-0"
                        aria-hidden="true"
                      />
                    </div>
                    <p className="text-[11px] text-[#64748B] dark:text-slate-400 truncate">
                      {pickLocale(city.tag)}
                    </p>
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-[#8C6D14] dark:text-[#C9A86A] tabular-nums whitespace-nowrap shrink-0">
                    {formatUf(city.monthlyUf)}
                  </span>
                </div>

                <div className="pt-2 border-t border-[#E5E7EB] dark:border-[#1E293B] w-full">
                  <p className="font-mono text-xl font-bold text-[#070E1C] dark:text-white tabular-nums leading-tight">
                    {formatBrl(city.monthlyBrl)}
                    <span className="text-[11px] font-sans font-normal text-[#64748B] dark:text-slate-400">
                      {perMonthSuffix}
                    </span>
                  </p>
                  <div className="flex items-center justify-between gap-2 mt-1 text-[11px] font-mono tabular-nums text-[#475569] dark:text-slate-400">
                    <span>≈ {formatClpCompact(city.monthlyClp)}{perMonthSuffix}</span>
                    <span>
                      {pickLocale({
                        'pt-BR': 'Chegada:',
                        'es-CL': 'Llegada:',
                        'en-US': 'Arrival:',
                        'fr-FR': 'Arrivée :',
                        'it-IT': 'Arrivo:',
                      })}{' '}
                      {formatBrl(city.arrivalBrl)}
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E5E7EB] dark:border-[#1E293B] text-xs">
            <p className="text-[#64748B] dark:text-slate-400">
              {pickLocale({
                'pt-BR': 'Clique em qualquer cidade para abrir no Mapa de 27 Localidades com seu perfil sincronizado.',
                'es-CL': 'Haz clic en cualquier ciudad para abrirla en el Mapa de 27 Localidades con tu perfil sincronizado.',
                'en-US': 'Click any city to open the 27-Locality Chile Map with your profile pre-synced.',
                'fr-FR': 'Cliquez sur une ville pour ouvrir la Carte des 27 Localités avec votre profil synchronisé.',
                'it-IT': 'Clicca su una città per aprire la Mappa delle 27 Località con il tuo profilo sincronizzato.',
              })}
            </p>
            <button
              type="button"
              onMouseEnter={() => prefetchRouteChunk('/diagnostico')}
              onClick={() => onNavigateAction('/diagnostico')}
              className="inline-flex items-center gap-1.5 font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {pickLocale({
                'pt-BR': 'Fazer diagnóstico gratuito',
                'es-CL': 'Hacer diagnóstico gratuito',
                'en-US': 'Take free diagnostic',
                'fr-FR': 'Faire le diagnostic gratuit',
                'it-IT': 'Fai la diagnosi gratuita',
              })}
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Recharts Historical BRL × CLP Chart (lazy-loaded) */}
      <div className="border-t border-[#E5E7EB] dark:border-[#1E293B]">
        <Suspense
          fallback={
            <div className="h-[260px] w-full animate-pulse bg-[#F8FAFC] dark:bg-[#0B1220]" aria-hidden="true" />
          }
        >
          <BrlClpHistoryChart currentBrlToClp={rate.brlToClp} />
        </Suspense>
      </div>
    </div>
  );
};

