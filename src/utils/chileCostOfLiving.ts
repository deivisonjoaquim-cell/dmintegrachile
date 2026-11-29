import type {
  ChileCityId,
  Client,
  ClientCostSimulation,
  CostCategoryKey,
  Dependent,
  DiagnosticAnswers,
  EmpresaConfig,
  HousingProfileId,
  Lead,
  LifestyleTierId,
} from '../types/domain';

export interface ChileCityProfile {
  id: ChileCityId;
  name: string;
  region: string;
  shortTag: string;
  summary: string;
  /** Base monthly rent (CLP) for 1-2 bedroom apartment (depto_1_2q) in equilibrado tier */
  baseRent1_2qClp: number;
  /** Typical monthly gastos comunes + utilities base (CLP) */
  baseUtilitiesClp: number;
  /** Regional cost index for food, transit, health, leisure (1.0 = Santiago Centro baseline) */
  livingIndex: number;
  /** Suggested monthly transport per adult (CLP) */
  baseTransitPerAdultClp: number;
}

export const CHILE_CITY_PROFILES: ChileCityProfile[] = [
  {
    id: 'santiago_centro',
    name: 'Santiago (Centro / Ñuñoa / San Miguel)',
    region: 'Región Metropolitana',
    shortTag: 'Metrô & Serviços',
    summary: 'Alta oferta de transporte por metrô, universidades e aluguéis mais competitivos que o eixo leste.',
    baseRent1_2qClp: 560000,
    baseUtilitiesClp: 155000,
    livingIndex: 1.0,
    baseTransitPerAdultClp: 54000,
  },
  {
    id: 'santiago_providencia_las_condes',
    name: 'Santiago (Providencia / Las Condes / Vitacura)',
    region: 'Región Metropolitana (Sector Oriente)',
    shortTag: 'Corporativo & Familiar',
    summary: 'Bairros arborizados, polos corporativos e escolas internacionais com aluguéis e gastos comunes mais altos.',
    baseRent1_2qClp: 860000,
    baseUtilitiesClp: 225000,
    livingIndex: 1.18,
    baseTransitPerAdultClp: 60000,
  },
  {
    id: 'vina_valparaiso',
    name: 'Viña del Mar / Valparaíso / Concón',
    region: 'Región de Valparaíso',
    shortTag: 'Litoral & Remoto',
    summary: 'Qualidade de vida litorânea a ~1h40 de Santiago, bastante escolhida por nômades digitais e famílias.',
    baseRent1_2qClp: 530000,
    baseUtilitiesClp: 145000,
    livingIndex: 0.94,
    baseTransitPerAdultClp: 45000,
  },
  {
    id: 'concepcion',
    name: 'Concepción / San Pedro de la Paz',
    region: 'Región del Biobío',
    shortTag: 'Universitária & Polo Sul',
    summary: 'Segundo maior centro urbano-universitário do país, com moradia e alimentação mais acessíveis.',
    baseRent1_2qClp: 470000,
    baseUtilitiesClp: 140000,
    livingIndex: 0.9,
    baseTransitPerAdultClp: 42000,
  },
  {
    id: 'puerto_varas',
    name: 'Puerto Varas / Puerto Montt',
    region: 'Región de Los Lagos',
    shortTag: 'Sul & Natureza',
    summary: 'Cidade-jardim da Patagônia Norte; exige atenção extra a aquecimento doméstico no inverno.',
    baseRent1_2qClp: 610000,
    baseUtilitiesClp: 185000,
    livingIndex: 0.98,
    baseTransitPerAdultClp: 46000,
  },
  {
    id: 'la_serena',
    name: 'La Serena / Coquimbo',
    region: 'Región de Coquimbo',
    shortTag: 'Clima Ameno',
    summary: 'Clima seco e ameno no litoral norte, boa opção para trabalho remoto e aposentados com renda estável.',
    baseRent1_2qClp: 480000,
    baseUtilitiesClp: 135000,
    livingIndex: 0.91,
    baseTransitPerAdultClp: 42000,
  },
];

export const HOUSING_PROFILE_OPTIONS: {
  id: HousingProfileId;
  label: string;
  description: string;
  rentMultiplier: number;
  utilitiesMultiplier: number;
}[] = [
  {
    id: 'coliving_quarto',
    label: 'Quarto / Coliving',
    description: 'Quarto individual compartilhando áreas comuns (ideal para chegada inicial).',
    rentMultiplier: 0.56,
    utilitiesMultiplier: 0.52,
  },
  {
    id: 'studio_compacto',
    label: 'Studio / 1 Dormitório',
    description: 'Apartamento compacto para 1 pessoa ou casal sem filhos.',
    rentMultiplier: 0.82,
    utilitiesMultiplier: 0.82,
  },
  {
    id: 'depto_1_2q',
    label: 'Apartamento 2 Dormitórios',
    description: 'Padrão equilibrado para casal, home office ou família pequena.',
    rentMultiplier: 1.0,
    utilitiesMultiplier: 1.0,
  },
  {
    id: 'casa_familia',
    label: 'Apartamento 3Q / Casa Familiar',
    description: 'Espaço amplo para famílias com filhos e dependentes.',
    rentMultiplier: 1.38,
    utilitiesMultiplier: 1.32,
  },
];

export const LIFESTYLE_TIER_OPTIONS: {
  id: LifestyleTierId;
  label: string;
  description: string;
  multiplier: number;
  healthPerPersonClp: number;
  leisureBaseClp: number;
}[] = [
  {
    id: 'economico',
    label: 'Essencial / Econômico',
    description: 'Foco em contenção de custos, feira livre, transporte público e plano Fonasa/básico.',
    multiplier: 0.86,
    healthPerPersonClp: 52000,
    leisureBaseClp: 65000,
  },
  {
    id: 'equilibrado',
    label: 'Equilibrado',
    description: 'Rotina confortável, supermercado misto, Isapre/Fonasa intermediário e lazer moderado.',
    multiplier: 1.0,
    healthPerPersonClp: 85000,
    leisureBaseClp: 120000,
  },
  {
    id: 'confortavel',
    label: 'Confortável / Executivo',
    description: 'Padrão executivo com Isapre robusta, academia, restaurantes e flexibilidade extra.',
    multiplier: 1.24,
    healthPerPersonClp: 135000,
    leisureBaseClp: 220000,
  },
];

export const COST_CATEGORY_LABELS: Record<CostCategoryKey, string> = {
  moradia: 'Aluguel (Arriendo)',
  gastosComunesServicos: 'Gastos Comunes, Luz, Água, Gás & Internet',
  alimentacao: 'Supermercado & Alimentação',
  transporte: 'Transporte / Mobilidade (Red / BIP!)',
  saude: 'Saúde (Fonasa / Isapre / Seguro)',
  educacao: 'Educação & Creche/Escola',
  lazerReserva: 'Lazer, Farmácia & Imprevistos',
};

export interface CostSimulatorInput {
  cityId: ChileCityId;
  compareCityId?: ChileCityId;
  housingProfile: HousingProfileId;
  lifestyleTier: LifestyleTierId;
  adults: number;
  dependentsCount: number;
  exchangeRateBrlClp: number;
  monthlyIncomeBrl?: number;
  categoryOverridesClp?: Partial<Record<CostCategoryKey, number>>;
}

export interface CostBreakdownItem {
  key: CostCategoryKey;
  label: string;
  clp: number;
  brl: number;
  sharePercent: number;
  overridden: boolean;
}

export interface CityCostEstimate {
  city: ChileCityProfile;
  breakdown: CostBreakdownItem[];
  monthlyClpTotal: number;
  monthlyBrlTotal: number;
  /** First-month deposit + commission + initial setup (1.5x rent) + 3 months living cushion */
  arrivalReserveClp: number;
  arrivalReserveBrl: number;
  depositAndSetupClp: number;
  threeMonthsCushionClp: number;
  incomeCoveragePercent: number | null;
  monthlyBalanceBrl: number | null;
}

export interface ComparisonCategoryRow {
  key: CostCategoryKey;
  label: string;
  primaryClp: number;
  compareClp: number;
  diffClp: number;
}

export interface CostComparisonEstimate {
  primary: CityCostEstimate;
  compare: CityCostEstimate | null;
  monthlyDiffClp: number;
  monthlyDiffBrl: number;
  monthlyDiffPercent: number;
  rows: ComparisonCategoryRow[];
}

export const DEFAULT_BRL_TO_CLP_RATE = 172;

export function getCityProfile(cityId: ChileCityId): ChileCityProfile {
  return CHILE_CITY_PROFILES.find((c) => c.id === cityId) || CHILE_CITY_PROFILES[0];
}

export function sanitizePositiveRate(rate: number | undefined): number {
  if (typeof rate === 'number' && Number.isFinite(rate) && rate >= 20 && rate <= 1000) {
    return Number(rate.toFixed(2));
  }
  return DEFAULT_BRL_TO_CLP_RATE;
}

export function clampAdults(adults: number): number {
  if (!Number.isFinite(adults)) return 1;
  return Math.max(1, Math.min(6, Math.round(adults)));
}

export function clampDependents(count: number): number {
  if (!Number.isFinite(count)) return 0;
  return Math.max(0, Math.min(8, Math.round(count)));
}

export function clpToBrl(clp: number, rateBrlClp: number): number {
  const safeRate = sanitizePositiveRate(rateBrlClp);
  return Math.round((clp / safeRate) * 100) / 100;
}

export function brlToClp(brl: number, rateBrlClp: number): number {
  const safeRate = sanitizePositiveRate(rateBrlClp);
  if (!Number.isFinite(brl) || brl <= 0) return 0;
  return Math.round(brl * safeRate);
}

function roundToThousandClp(val: number): number {
  return Math.max(0, Math.round(val / 1000) * 1000);
}

export function calculateCityCostEstimate(
  cityId: ChileCityId,
  input: Omit<CostSimulatorInput, 'cityId' | 'compareCityId'>,
  applyOverrides = true,
): CityCostEstimate {
  const city = getCityProfile(cityId);
  const housing =
    HOUSING_PROFILE_OPTIONS.find((h) => h.id === input.housingProfile) || HOUSING_PROFILE_OPTIONS[2];
  const tier =
    LIFESTYLE_TIER_OPTIONS.find((t) => t.id === input.lifestyleTier) || LIFESTYLE_TIER_OPTIONS[1];

  const adults = clampAdults(input.adults);
  const dependents = clampDependents(input.dependentsCount);
  const rate = sanitizePositiveRate(input.exchangeRateBrlClp);

  const tierRentFactor = tier.id === 'economico' ? 0.92 : tier.id === 'confortavel' ? 1.15 : 1.0;

  const computedMap: Record<CostCategoryKey, number> = {
    moradia: roundToThousandClp(city.baseRent1_2qClp * housing.rentMultiplier * tierRentFactor),
    gastosComunesServicos: roundToThousandClp(
      city.baseUtilitiesClp * housing.utilitiesMultiplier * (1 + Math.max(0, adults + dependents - 2) * 0.08),
    ),
    alimentacao: roundToThousandClp((215000 * adults + 135000 * dependents) * city.livingIndex * tier.multiplier),
    transporte: roundToThousandClp(
      (city.baseTransitPerAdultClp * adults + 18000 * dependents) * (tier.id === 'confortavel' ? 1.45 : tier.multiplier),
    ),
    saude: roundToThousandClp(
      (tier.healthPerPersonClp * adults + tier.healthPerPersonClp * 0.72 * dependents) *
        (city.livingIndex >= 1.1 ? 1.06 : 1.0),
    ),
    educacao: roundToThousandClp(
      dependents > 0 ? dependents * (tier.id === 'confortavel' ? 280000 : tier.id === 'equilibrado' ? 150000 : 45000) : 0,
    ),
    lazerReserva: roundToThousandClp(
      (tier.leisureBaseClp + (adults - 1) * 45000 + dependents * 30000) * city.livingIndex,
    ),
  };

  const keys: CostCategoryKey[] = [
    'moradia',
    'gastosComunesServicos',
    'alimentacao',
    'transporte',
    'saude',
    'educacao',
    'lazerReserva',
  ];

  const resolvedMap: Record<CostCategoryKey, { clp: number; overridden: boolean }> = {
    moradia: { clp: computedMap.moradia, overridden: false },
    gastosComunesServicos: { clp: computedMap.gastosComunesServicos, overridden: false },
    alimentacao: { clp: computedMap.alimentacao, overridden: false },
    transporte: { clp: computedMap.transporte, overridden: false },
    saude: { clp: computedMap.saude, overridden: false },
    educacao: { clp: computedMap.educacao, overridden: false },
    lazerReserva: { clp: computedMap.lazerReserva, overridden: false },
  };

  if (applyOverrides && input.categoryOverridesClp) {
    for (const k of keys) {
      const ov = input.categoryOverridesClp[k];
      if (typeof ov === 'number' && Number.isFinite(ov) && ov >= 0 && ov <= 20000000) {
        resolvedMap[k] = { clp: Math.round(ov), overridden: true };
      }
    }
  }

  const monthlyClpTotal = keys.reduce((acc, k) => acc + resolvedMap[k].clp, 0);
  const monthlyBrlTotal = clpToBrl(monthlyClpTotal, rate);

  const breakdown: CostBreakdownItem[] = keys.map((k) => {
    const clp = resolvedMap[k].clp;
    return {
      key: k,
      label: COST_CATEGORY_LABELS[k],
      clp,
      brl: clpToBrl(clp, rate),
      sharePercent: monthlyClpTotal > 0 ? Math.round((clp / monthlyClpTotal) * 1000) / 10 : 0,
      overridden: resolvedMap[k].overridden,
    };
  });

  // Garantia (mes de garantía) + comissão imobiliária típica (0.5 mês) + setup inicial (0.2 mês)
  const depositAndSetupClp = Math.round(resolvedMap.moradia.clp * 1.7);
  const threeMonthsCushionClp = monthlyClpTotal * 3;
  const arrivalReserveClp = depositAndSetupClp + threeMonthsCushionClp;
  const arrivalReserveBrl = clpToBrl(arrivalReserveClp, rate);

  const validIncomeBrl =
    typeof input.monthlyIncomeBrl === 'number' && Number.isFinite(input.monthlyIncomeBrl) && input.monthlyIncomeBrl > 0
      ? input.monthlyIncomeBrl
      : null;

  const incomeCoveragePercent =
    validIncomeBrl && monthlyBrlTotal > 0 ? Math.round((validIncomeBrl / monthlyBrlTotal) * 100) : null;
  const monthlyBalanceBrl =
    validIncomeBrl !== null ? Math.round((validIncomeBrl - monthlyBrlTotal) * 100) / 100 : null;

  return {
    city,
    breakdown,
    monthlyClpTotal,
    monthlyBrlTotal,
    arrivalReserveClp,
    arrivalReserveBrl,
    depositAndSetupClp,
    threeMonthsCushionClp,
    incomeCoveragePercent,
    monthlyBalanceBrl,
  };
}

export function compareChileCityCosts(input: CostSimulatorInput): CostComparisonEstimate {
  const baseParams = {
    housingProfile: input.housingProfile,
    lifestyleTier: input.lifestyleTier,
    adults: input.adults,
    dependentsCount: input.dependentsCount,
    exchangeRateBrlClp: input.exchangeRateBrlClp,
    monthlyIncomeBrl: input.monthlyIncomeBrl,
    categoryOverridesClp: input.categoryOverridesClp,
  };

  const primary = calculateCityCostEstimate(input.cityId, baseParams, true);
  const compare =
    input.compareCityId && input.compareCityId !== input.cityId
      ? calculateCityCostEstimate(input.compareCityId, baseParams, false)
      : null;

  const monthlyDiffClp = compare ? compare.monthlyClpTotal - primary.monthlyClpTotal : 0;
  const monthlyDiffBrl = compare ? Math.round((compare.monthlyBrlTotal - primary.monthlyBrlTotal) * 100) / 100 : 0;
  const monthlyDiffPercent =
    compare && primary.monthlyClpTotal > 0
      ? Math.round((monthlyDiffClp / primary.monthlyClpTotal) * 1000) / 10
      : 0;

  const rows: ComparisonCategoryRow[] = primary.breakdown.map((item) => {
    const compareItem = compare?.breakdown.find((c) => c.key === item.key);
    const compareClp = compareItem ? compareItem.clp : 0;
    return {
      key: item.key,
      label: item.label,
      primaryClp: item.clp,
      compareClp,
      diffClp: compare ? compareClp - item.clp : 0,
    };
  });

  return {
    primary,
    compare,
    monthlyDiffClp,
    monthlyDiffBrl,
    monthlyDiffPercent,
    rows,
  };
}

export interface DerivedSimulatorDefaults {
  cityId: ChileCityId;
  compareCityId: ChileCityId;
  housingProfile: HousingProfileId;
  lifestyleTier: LifestyleTierId;
  adults: number;
  dependentsCount: number;
  exchangeRateBrlClp: number;
  monthlyIncomeBrl?: number;
  diagnosticBased: boolean;
  diagnosticGoal?: string;
  summaryBannerText: string;
}

const OBJECTIVE_LABELS: Record<string, string> = {
  trabalho_formal: 'Trabalho formal / Contrato local',
  servicos_90d: 'Prestação de serviços (até 90 dias)',
  nomade_digital: 'Trabalho remoto / Nômade digital',
  empreender_investir: 'Empreender / Investidor',
  estudar: 'Estudos acadêmicos',
  aposentado_renda: 'Aposentado / Renda passiva',
  tratamento_medico: 'Tratamento médico',
  religioso: 'Atividades religiosas',
  humanitario: 'Motivos humanitários',
  temporada: 'Trabalho sazonal',
  dependente_titular: 'Reagrupamento / Dependente',
  explorar: 'Mudança planejada (Mercosul / Geral)',
};

export function deriveSimulatorDefaultsFromDiagnostic(params: {
  lead?: Lead | null;
  client?: Client | null;
  dependents?: Dependent[];
  empresa?: Partial<EmpresaConfig> | null;
}): DerivedSimulatorDefaults {
  const answers: Partial<DiagnosticAnswers> | undefined = params.lead?.respostasTriagem;
  const dependentsCountFromPortal = params.dependents?.length || 0;
  const dependentsFromLead = typeof answers?.quantidadeDependentes === 'number' ? answers.quantidadeDependentes : 0;
  const hasPartnerInComp =
    answers?.composicaoFamiliar === 'casal' ||
    answers?.composicaoFamiliar === 'familia_com_filhos' ||
    Boolean(params.dependents?.some((d) => d.parentesco === 'Cônjuge' || d.parentesco === 'Companheiro(a)'));

  const adults = hasPartnerInComp ? 2 : 1;
  const totalDepsFromAnswers = answers?.familiaAcompanhante ? Math.max(dependentsFromLead, hasPartnerInComp ? 1 : 0) : 0;
  const childDependents =
    dependentsCountFromPortal > 0
      ? Math.max(0, dependentsCountFromPortal - (hasPartnerInComp ? 1 : 0))
      : Math.max(0, totalDepsFromAnswers - (hasPartnerInComp ? 1 : 0));

  const objective = answers?.objetivo || '';
  const passiveIncomeTier = answers?.faixaRendaMensalUsd;

  let cityId: ChileCityId = 'santiago_centro';
  let compareCityId: ChileCityId = 'vina_valparaiso';

  if (objective === 'nomade_digital' || objective === 'aposentado_renda') {
    cityId = 'vina_valparaiso';
    compareCityId = 'santiago_centro';
  } else if (objective === 'trabalho_formal' || objective === 'empreender_investir') {
    cityId = 'santiago_providencia_las_condes';
    compareCityId = 'santiago_centro';
  } else if (objective === 'estudar') {
    cityId = 'santiago_centro';
    compareCityId = 'concepcion';
  }

  let housingProfile: HousingProfileId = 'depto_1_2q';
  if (childDependents >= 1) {
    housingProfile = 'casa_familia';
  } else if (adults === 1 && (objective === 'estudar' || objective === 'temporada')) {
    housingProfile = 'studio_compacto';
  }

  let lifestyleTier: LifestyleTierId = 'equilibrado';
  if (objective === 'empreender_investir' || passiveIncomeTier === 'acima_2500') {
    lifestyleTier = 'confortavel';
  } else if (objective === 'estudar' || passiveIncomeTier === 'abaixo_1000') {
    lifestyleTier = 'economico';
  }

  const exchangeRateBrlClp = sanitizePositiveRate(params.empresa?.taxaCambioBrlClp);
  const monthlyIncomeBrl =
    typeof params.client?.rendaMensal === 'number' && params.client.rendaMensal > 0
      ? params.client.rendaMensal
      : undefined;

  const diagnosticBased = Boolean(answers || params.lead?.subcategoriaSugerida || dependentsCountFromPortal > 0);
  const goalLabel = OBJECTIVE_LABELS[objective] || params.client?.objetivoChile || params.lead?.subcategoriaSugerida;

  const summaryBannerText = diagnosticBased
    ? `Pré-preenchido com seu histórico (${goalLabel || 'Diagnóstico salvo'} · ${adults} adulto(s) e ${childDependents} dependente(s)).`
    : 'Usando perfil padrão de referência; ajuste cidade, moradia e família conforme seus planos.';

  return {
    cityId,
    compareCityId,
    housingProfile,
    lifestyleTier,
    adults,
    dependentsCount: childDependents,
    exchangeRateBrlClp,
    monthlyIncomeBrl,
    diagnosticBased,
    diagnosticGoal: goalLabel || undefined,
    summaryBannerText,
  };
}

export function sortCostSimulationsNewestFirst(items: ClientCostSimulation[]): ClientCostSimulation[] {
  return [...items].sort((a, b) => (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt));
}

export function formatClp(value: number): string {
  return `CLP ${Math.round(value).toLocaleString('pt-BR')}`;
}

export function formatBrl(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}
