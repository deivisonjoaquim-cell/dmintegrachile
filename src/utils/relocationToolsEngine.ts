import type { ChileCityId } from '../types/domain';
import {
  brlToClp,
  calculateCityCostEstimate,
  CHILE_CITY_PROFILES,
  type ChileCityProfile,
  clpToBrl,
  clpToUf,
  DEFAULT_BRL_TO_CLP_RATE,
  DEFAULT_UF_CLP_RATE,
  formatBrl,
  formatClp,
  getCityProfile,
  sanitizePositiveRate,
  sanitizeUfRate,
} from './chileCostOfLiving';
import {
  type DocumentLegalizationPlanSummary,
  evaluateDocumentLegalizationPlan,
} from './documentLegalizationCatalog';

export type AttractionToolId = 'embarque' | 'cidades' | 'renda' | 'checklist';

export type PlannerVisaRoute = 'mercosul' | 'trabalho' | 'familia' | 'renda' | 'estudante';
export type DocumentReadinessLevel = 'zero' | 'passaporte_ok' | 'certidoes_prontas';
export type SimpleHouseholdProfile = 'solo' | 'casal' | 'familia';

/* ============================================================================
 * 1. PLANEJADOR REVERSO DE EMBARQUE ("QUANDO PRECISO COMEÇAR?")
 * ========================================================================== */

export interface ReverseTimelineInput {
  targetYear: number;
  targetMonth: number; // 1..12
  route: PlannerVisaRoute;
  readiness: DocumentReadinessLevel;
  hasFamily: boolean;
  referenceDate?: Date;
}

export interface TimelineMilestone {
  phaseNumber: string;
  title: string;
  locationLabel: string;
  dateWindowLabel: string;
  durationWeeks: number;
  summary: string;
  deliverables: string[];
}

export interface ReverseTimelineResult {
  routeLabel: string;
  legalBasis: string;
  targetMonthLabel: string;
  recommendedStartLabel: string;
  monthsUntilTarget: number;
  totalEstimatedMonthsMin: number;
  totalEstimatedMonthsMax: number;
  urgencyStatus: 'ideal' | 'apertado' | 'urgente';
  urgencyHeadline: string;
  urgencyGuidance: string;
  pfAntecedentesWindowLabel: string;
  pdiDeadlineNote: string;
  milestones: TimelineMilestone[];
  whatsappSummary: string;
}

const PT_MONTHS_SHORT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

const PT_MONTHS_FULL = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

interface RouteTimelineMeta {
  label: string;
  legalBasis: string;
  sermigWeeksMin: number;
  sermigWeeksMax: number;
  docPrepBaseWeeks: number;
  specificDocNote: string;
}

export const PLANNER_ROUTE_META: Record<PlannerVisaRoute, RouteTimelineMeta> = {
  mercosul: {
    label: 'Residência Temporária Mercosul',
    legalBasis: 'Acordo Mercosul · Decreto Supremo Nº 177/2022',
    sermigWeeksMin: 12,
    sermigWeeksMax: 18,
    docPrepBaseWeeks: 4,
    specificDocNote: 'Antecedentes criminais PF (validade máxima 60 dias) + Passaporte válido.',
  },
  trabalho: {
    label: 'Atividades Lícitas Remuneradas (Trabalho)',
    legalBasis: 'Ley Nº 21.325 · Subcategoria Trabalho',
    sermigWeeksMin: 14,
    sermigWeeksMax: 22,
    docPrepBaseWeeks: 5,
    specificDocNote: 'Oferta formal ou contrato assinado em notaría chilena com cláusulas SERMIG.',
  },
  familia: {
    label: 'Reunificação / Vínculo Familiar',
    legalBasis: 'Ley Nº 21.325 · Vínculo com Chileno ou Residente',
    sermigWeeksMin: 10,
    sermigWeeksMax: 16,
    docPrepBaseWeeks: 5,
    specificDocNote: 'Certidão de casamento/nascimento atualizada e apostilada + documentos do titular.',
  },
  renda: {
    label: 'Aposentados e Rentistas (Meios Próprios)',
    legalBasis: 'Ley Nº 21.325 · Subcategoria Rentista / Jubilado',
    sermigWeeksMin: 14,
    sermigWeeksMax: 20,
    docPrepBaseWeeks: 6,
    specificDocNote: 'Comprovação contínua de renda passiva/aposentadoria apostilada e traduzida.',
  },
  estudante: {
    label: 'Residência para Estudantes',
    legalBasis: 'Ley Nº 21.325 · Subcategoria Estudante',
    sermigWeeksMin: 8,
    sermigWeeksMax: 14,
    docPrepBaseWeeks: 4,
    specificDocNote: 'Carta oficial de matrícula/aceite em instituição reconhecida pelo Estado chileno.',
  },
};

function addWeeks(date: Date, weeks: number): Date {
  const result = new Date(date.getTime());
  result.setDate(result.getDate() + Math.round(weeks * 7));
  return result;
}

function formatMonthYearShort(date: Date): string {
  return `${PT_MONTHS_SHORT[date.getMonth()]}/${date.getFullYear()}`;
}

function formatMonthYearFull(year: number, month1To12: number): string {
  const idx = Math.max(0, Math.min(11, month1To12 - 1));
  return `${PT_MONTHS_FULL[idx]} de ${year}`;
}

function formatDateRangeShort(start: Date, end: Date): string {
  const a = formatMonthYearShort(start);
  const b = formatMonthYearShort(end);
  return a === b ? a : `${a} – ${b}`;
}

export function calculateReverseRelocationPlan(input: ReverseTimelineInput): ReverseTimelineResult {
  const now = input.referenceDate ? new Date(input.referenceDate.getTime()) : new Date();
  const safeMonth = Math.max(1, Math.min(12, Math.round(input.targetMonth)));
  const targetLanding = new Date(input.targetYear, safeMonth - 1, 15);
  const meta = PLANNER_ROUTE_META[input.route];

  const docReductionWeeks =
    input.readiness === 'certidoes_prontas' ? 2 : input.readiness === 'passaporte_ok' ? 1 : 0;
  const familyBufferWeeks = input.hasFamily ? 2 : 0;
  const docWeeks = Math.max(2, meta.docPrepBaseWeeks - docReductionWeeks + familyBufferWeeks);
  const auditAndProtocolWeeks = 2;
  const sermigTypicalWeeks = Math.round((meta.sermigWeeksMin + meta.sermigWeeksMax) / 2);
  const preFlightWeeks = 2; // Estampado + passagens + seguro + moradia inicial
  const totalPreLandingWeeks = docWeeks + auditAndProtocolWeeks + sermigTypicalWeeks + preFlightWeeks;

  const totalEstimatedMonthsMin = Math.max(
    3,
    Math.round((docWeeks + auditAndProtocolWeeks + meta.sermigWeeksMin + preFlightWeeks) / 4.33),
  );
  const totalEstimatedMonthsMax = Math.max(
    totalEstimatedMonthsMin + 1,
    Math.round((docWeeks + auditAndProtocolWeeks + meta.sermigWeeksMax + preFlightWeeks) / 4.33),
  );

  const recommendedStart = addWeeks(targetLanding, -totalPreLandingWeeks);
  const msPerMonth = 1000 * 60 * 60 * 24 * 30.44;
  const monthsUntilTarget = Math.max(
    0,
    Number(((targetLanding.getTime() - now.getTime()) / msPerMonth).toFixed(1)),
  );
  const daysUntilStart = Math.round((recommendedStart.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

  let urgencyStatus: ReverseTimelineResult['urgencyStatus'];
  let urgencyHeadline: string;
  let urgencyGuidance: string;

  if (daysUntilStart >= 21) {
    urgencyStatus = 'ideal';
    urgencyHeadline = 'Janela confortável para planejar sem correria';
    urgencyGuidance =
      'Você tem tempo suficiente para emitir certidões sem taxas de urgência, protocolar no SERMIG ainda no Brasil e viajar com o Estampado Electrónico aprovado.';
  } else if (daysUntilStart >= -30) {
    urgencyStatus = 'apertado';
    urgencyHeadline = 'Momento exato de iniciar a preparação documental';
    urgencyGuidance =
      'O cronograma ideal começa agora. Evite deixar certidões e apostilamentos para depois, pois qualquer exigência do SERMIG pode deslocar a data do embarque.';
  } else {
    urgencyStatus = 'urgente';
    urgencyHeadline = 'Prazo apertado para a data escolhida — comece já ou ajuste o embarque';
    urgencyGuidance =
      'Como o pedido de Residência Temporária deve ser feito do exterior (Ley 21.325), iniciar o dossiê imediatamente ou flexibilizar o embarque em 1–2 meses garante segurança jurídica.';
  }

  const effectiveStart = recommendedStart.getTime() < now.getTime() ? now : recommendedStart;
  const phase1End = addWeeks(effectiveStart, docWeeks);
  const phase2End = addWeeks(phase1End, auditAndProtocolWeeks);
  const phase3End = addWeeks(phase2End, sermigTypicalWeeks);
  const phase4End = addWeeks(phase3End, preFlightWeeks);
  const phase5End = addWeeks(phase4End, 4);

  const milestones: TimelineMilestone[] = [
    {
      phaseNumber: '01',
      title: 'Dossiê Documental & Apostilamento no Brasil',
      locationLabel: 'No Brasil',
      dateWindowLabel: formatDateRangeShort(effectiveStart, phase1End),
      durationWeeks: docWeeks,
      summary: meta.specificDocNote,
      deliverables: [
        input.readiness === 'zero'
          ? 'Emissão/renovação de passaporte com validade mínima de 12 meses'
          : 'Conferência da validade do passaporte e dados cadastrais',
        'Certidão de Antecedentes Criminais da Polícia Federal (respeitando validade de 60 dias)',
        input.hasFamily
          ? 'Certidões de casamento e nascimento dos dependentes com Apostila de Haia'
          : 'Apostilamento de Haia em cartório das certidões exigidas',
      ],
    },
    {
      phaseNumber: '02',
      title: 'Auditoria Técnica & Protocolo no Portal SERMIG',
      locationLabel: 'Portal SERMIG (Online)',
      dateWindowLabel: formatDateRangeShort(phase1End, phase2End),
      durationWeeks: auditAndProtocolWeeks,
      summary: 'Revisão jurídica item a item para evitar rejeições ou pedidos de subsanación.',
      deliverables: [
        'Digitalização em padrão SERMIG e validação de datas/apostilas',
        'Preenchimento e submissão oficial do pedido de Residência Temporária',
        'Emissão do comprovante de envio com número de acompanhamento',
      ],
    },
    {
      phaseNumber: '03',
      title: 'Análise Migratória & Estampado Electrónico',
      locationLabel: 'SERMIG · Chile',
      dateWindowLabel: formatDateRangeShort(phase2End, phase3End),
      durationWeeks: sermigTypicalWeeks,
      summary: `Prazo médio de análise estimado em ${Math.round(meta.sermigWeeksMin / 4.33)} a ${Math.round(meta.sermigWeeksMax / 4.33)} meses com monitoramento ativo.`,
      deliverables: [
        'Monitoramento contínuo de notificações no portal SERMIG',
        'Pagamento da taxa governamental oficial após aprovação',
        'Download do Estampado Electrónico (autorização oficial para ingresso como residente)',
      ],
    },
    {
      phaseNumber: '04',
      title: 'Logística de Embarque & Chegada Segura',
      locationLabel: 'Brasil → Chile',
      dateWindowLabel: formatDateRangeShort(phase3End, phase4End),
      durationWeeks: preFlightWeeks,
      summary: 'Organização de moradia temporária, reserva cambial CLP e ingresso oficial.',
      deliverables: [
        'Definição da hospedagem inicial (30–45 dias) e visitação de bairros',
        'Conversão planejada da reserva de chegada com câmbio CLP/BRL',
        'Entrada no Chile apresentando o Estampado Electrónico na imigração (PDI)',
      ],
    },
    {
      phaseNumber: '05',
      title: 'Registro na PDI & Emissão da Cédula (RUT)',
      locationLabel: 'No Chile (primeiros 30 dias)',
      dateWindowLabel: formatDateRangeShort(phase4End, phase5End),
      durationWeeks: 4,
      summary: 'Prazo legal obrigatório de até 30 dias corridos após a entrada no país.',
      deliverables: [
        'Registro do Estampado na Policía de Investigaciones (PDI)',
        'Agendamento e comparecimento ao Registro Civil para biometria',
        'Retirada da Cédula de Identidade para Estrangeiros (RUT físico)',
      ],
    },
  ];

  const targetMonthLabel = formatMonthYearFull(input.targetYear, safeMonth);
  const recommendedStartLabel =
    recommendedStart.getTime() <= now.getTime()
      ? 'Imediatamente (este mês)'
      : formatMonthYearFull(recommendedStart.getFullYear(), recommendedStart.getMonth() + 1);

  const whatsappSummary = [
    'Olá, equipe D&M Integra Chile! Fiz o Planejador Reverso de Embarque no site:',
    `• Meta de chegada no Chile: ${targetMonthLabel}`,
    `• Rota simulada: ${meta.label}`,
    `• Perfil: ${input.hasFamily ? 'Com família / dependentes' : 'Individual'}`,
    `• Início recomendado: ${recommendedStartLabel}`,
    'Gostaria de validar esse cronograma para o meu caso.',
  ].join('\n');

  const pfSweetSpotStart = addWeeks(phase1End, -3);
  const pfAntecedentesWindowLabel = formatDateRangeShort(pfSweetSpotStart, phase1End);
  const pdiDeadlineNote =
    'Art. 43, Ley Nº 21.325: você tem até 30 dias corridos após a entrada no Chile para registrar o visto na PDI e solicitar sua Cédula (RUT) no Registro Civil.';

  return {
    routeLabel: meta.label,
    legalBasis: meta.legalBasis,
    targetMonthLabel,
    recommendedStartLabel,
    monthsUntilTarget,
    totalEstimatedMonthsMin,
    totalEstimatedMonthsMax,
    urgencyStatus,
    urgencyHeadline,
    urgencyGuidance,
    pfAntecedentesWindowLabel,
    pdiDeadlineNote,
    milestones,
    whatsappSummary,
  };
}

/* ============================================================================
 * 2. DESCOBRIDOR DE CIDADE IDEAL NO CHILE (16 CIDADES REAIS + CÂMBIO AO VIVO)
 * ========================================================================== */

export type CityLifestylePreference =
  | 'metropole'
  | 'litoral'
  | 'natureza_sul'
  | 'custo_beneficio';

export type CityPriorityPreference =
  | 'seguranca'
  | 'economia'
  | 'trabalho'
  | 'familia_escolas';

export interface CityMatcherInput {
  monthlyBudgetBrl: number;
  household: SimpleHouseholdProfile;
  lifestyle: CityLifestylePreference;
  priority: CityPriorityPreference;
  exchangeRateBrlClp?: number;
  ufRateClp?: number;
}

export interface CityMatchRecommendation {
  city: ChileCityProfile;
  monthlyBrl: number;
  monthlyClp: number;
  monthlyUf: number;
  arrivalReserveBrl: number;
  budgetDeltaBrl: number; // positive = savings under budget; negative = over budget
  budgetFit: 'confortavel' | 'na_faixa' | 'acima';
  matchLabel: string;
  reasons: string[];
  score: number;
}

interface CityTraits {
  walkabilitySafety: number; // 1..10
  jobMarket: number; // 1..10
  familySchools: number; // 1..10
  lifestyles: CityLifestylePreference[];
  climateSummary: string;
}

const CITY_TRAITS: Record<ChileCityId, CityTraits> = {
  santiago_centro: {
    walkabilitySafety: 6,
    jobMarket: 9,
    familySchools: 6,
    lifestyles: ['metropole', 'custo_beneficio'],
    climateSummary: 'Estações definidas, metrô em toda parte e fácil acesso ao centro financeiro.',
  },
  santiago_nunoa: {
    walkabilitySafety: 8,
    jobMarket: 9,
    familySchools: 8,
    lifestyles: ['metropole', 'custo_beneficio'],
    climateSummary: 'Bairro residencial arborizado, excelente malha de metrô e vida de praça.',
  },
  santiago_providencia: {
    walkabilitySafety: 9,
    jobMarket: 10,
    familySchools: 9,
    lifestyles: ['metropole'],
    climateSummary: 'Caminhabilidade exemplar, parques urbanos, cafés e polos empresariais.',
  },
  santiago_providencia_las_condes: {
    walkabilitySafety: 10,
    jobMarket: 10,
    familySchools: 10,
    lifestyles: ['metropole'],
    climateSummary: 'Alto padrão urbano, segurança elevada e principais colégios bilíngues.',
  },
  vina_valparaiso: {
    walkabilitySafety: 8,
    jobMarket: 7,
    familySchools: 8,
    lifestyles: ['litoral'],
    climateSummary: 'Brisa costeira amena o ano inteiro e a apenas 1h30 de Santiago.',
  },
  valparaiso_cerros: {
    walkabilitySafety: 6,
    jobMarket: 6,
    familySchools: 6,
    lifestyles: ['litoral', 'custo_beneficio'],
    climateSummary: 'Cidade portuária boêmia e universitária com aluguéis bem mais acessíveis.',
  },
  rancagua_machali: {
    walkabilitySafety: 7,
    jobMarket: 7,
    familySchools: 7,
    lifestyles: ['custo_beneficio'],
    climateSummary: 'A 1h de Santiago de trem/carro, casas amplas em Machalí e menor custo.',
  },
  talca_curico: {
    walkabilitySafety: 7,
    jobMarket: 6,
    familySchools: 7,
    lifestyles: ['custo_beneficio'],
    climateSummary: 'Vale central tranquilo, custo de moradia enxuto e ritmo de interior.',
  },
  la_serena: {
    walkabilitySafety: 8,
    jobMarket: 6,
    familySchools: 7,
    lifestyles: ['litoral', 'custo_beneficio'],
    climateSummary: 'Céu limpo, praias extensas, inverno suave e ótimo custo-benefício.',
  },
  antofagasta: {
    walkabilitySafety: 6,
    jobMarket: 9,
    familySchools: 7,
    lifestyles: ['litoral', 'metropole'],
    climateSummary: 'Clima seco sem chuvas e forte demanda em engenharia, mineração e energia.',
  },
  iquique: {
    walkabilitySafety: 7,
    jobMarket: 7,
    familySchools: 7,
    lifestyles: ['litoral', 'custo_beneficio'],
    climateSummary: 'Praia quente, Zona Franca (ZOFRI) e inverno praticamente inexistente.',
  },
  arica: {
    walkabilitySafety: 7,
    jobMarket: 6,
    familySchools: 7,
    lifestyles: ['litoral', 'custo_beneficio'],
    climateSummary: 'Eterna primavera no extremo norte, praias quentes e custo de vida enxuto.',
  },
  calama_san_pedro: {
    walkabilitySafety: 6,
    jobMarket: 9,
    familySchools: 6,
    lifestyles: ['metropole', 'natureza_sul'],
    climateSummary: 'Coração da grande mineração de cobre e porta do Deserto do Atacama.',
  },
  copiapo: {
    walkabilitySafety: 7,
    jobMarket: 8,
    familySchools: 7,
    lifestyles: ['custo_beneficio', 'litoral'],
    climateSummary: 'Clima seco de Atacama, energia solar/mineração e praias de Bahía Inglesa perto.',
  },
  chillan: {
    walkabilitySafety: 8,
    jobMarket: 6,
    familySchools: 8,
    lifestyles: ['custo_beneficio'],
    climateSummary: 'Capital de Ñuble com aluguéis acessíveis, trem rápido a Santiago e rotina tranquila.',
  },
  concepcion: {
    walkabilitySafety: 7,
    jobMarket: 8,
    familySchools: 8,
    lifestyles: ['metropole', 'custo_beneficio'],
    climateSummary: 'Segunda maior metrópole do país, forte polo universitário e serviços completos.',
  },
  los_angeles: {
    walkabilitySafety: 8,
    jobMarket: 7,
    familySchools: 8,
    lifestyles: ['custo_beneficio', 'natureza_sul'],
    climateSummary: 'Cidade familiar e agroindustrial do Biobío com casas amplas e custo enxuto.',
  },
  temuco_pucon: {
    walkabilitySafety: 8,
    jobMarket: 7,
    familySchools: 8,
    lifestyles: ['natureza_sul', 'custo_beneficio'],
    climateSummary: 'Capital universitária da Araucanía com serviços completos e bom custo-benefício.',
  },
  pucon_villarrica: {
    walkabilitySafety: 9,
    jobMarket: 5,
    familySchools: 8,
    lifestyles: ['natureza_sul'],
    climateSummary: 'Lago Villarrica, vulcão, esportes outdoor e forte comunidade de trabalho remoto.',
  },
  valdivia: {
    walkabilitySafety: 8,
    jobMarket: 6,
    familySchools: 8,
    lifestyles: ['natureza_sul', 'custo_beneficio'],
    climateSummary: 'Cidade universitária cercada por rios, verde intenso e forte cena cultural.',
  },
  osorno: {
    walkabilitySafety: 8,
    jobMarket: 7,
    familySchools: 8,
    lifestyles: ['natureza_sul', 'custo_beneficio'],
    climateSummary: 'Polo agroindustrial e familiar de Los Lagos com ótimo custo-benefício e aeroporto próprio.',
  },
  puerto_varas: {
    walkabilitySafety: 9,
    jobMarket: 6,
    familySchools: 9,
    lifestyles: ['natureza_sul'],
    climateSummary: 'Lago Llanquihue, arquitetura alemã, alta segurança e comunidade de remotos.',
  },
  puerto_montt: {
    walkabilitySafety: 7,
    jobMarket: 8,
    familySchools: 8,
    lifestyles: ['natureza_sul', 'custo_beneficio'],
    climateSummary: 'Capital e aeroporto de Los Lagos com mais empregos e aluguéis ~25% abaixo de Puerto Varas.',
  },
  castro_chiloe: {
    walkabilitySafety: 9,
    jobMarket: 5,
    familySchools: 7,
    lifestyles: ['natureza_sul', 'custo_beneficio'],
    climateSummary: 'Vida insular tranquila em Chiloé, cultura única e natureza exuberante para remotos.',
  },
  coyhaique: {
    walkabilitySafety: 9,
    jobMarket: 6,
    familySchools: 7,
    lifestyles: ['natureza_sul'],
    climateSummary: 'Coração da Carretera Austral em Aysén, segurança elevada e paisagens patagônicas.',
  },
  puerto_natales: {
    walkabilitySafety: 9,
    jobMarket: 6,
    familySchools: 7,
    lifestyles: ['natureza_sul'],
    climateSummary: 'Fiorde Última Esperanza, porta de Torres del Paine e gás natural subsidiado no inverno.',
  },
  punta_arenas: {
    walkabilitySafety: 8,
    jobMarket: 7,
    familySchools: 7,
    lifestyles: ['natureza_sul'],
    climateSummary: 'Patagônia chilena, gás subsidiado no inverno e benefícios de Zona Franca.',
  },
};

function householdToSimulatorParams(household: SimpleHouseholdProfile) {
  if (household === 'casal') {
    return {
      adults: 2,
      dependentsCount: 0,
      housingProfile: 'depto_1_2q' as const,
      educationTier: 'publica_gratuita' as const,
    };
  }
  if (household === 'familia') {
    return {
      adults: 2,
      dependentsCount: 1,
      housingProfile: 'casa_familia' as const,
      educationTier: 'subvencionada' as const,
    };
  }
  return {
    adults: 1,
    dependentsCount: 0,
    housingProfile: 'studio_compacto' as const,
    educationTier: 'publica_gratuita' as const,
  };
}

export function matchIdealChileCities(input: CityMatcherInput): CityMatchRecommendation[] {
  const rate = sanitizePositiveRate(input.exchangeRateBrlClp ?? DEFAULT_BRL_TO_CLP_RATE);
  const uf = sanitizeUfRate(input.ufRateClp ?? DEFAULT_UF_CLP_RATE);
  const budget = Math.max(2500, Math.round(input.monthlyBudgetBrl || 8500));
  const hh = householdToSimulatorParams(input.household);

  const ranked = CHILE_CITY_PROFILES.map((city): CityMatchRecommendation => {
    const estimate = calculateCityCostEstimate(city.id, {
      housingProfile: hh.housingProfile,
      lifestyleTier: 'equilibrado',
      healthPlan: 'isapre',
      mobilityMode: city.macroZone === 'grande_santiago' ? 'transporte_publico' : 'misto_apps',
      educationTier: hh.educationTier,
      seasonMode: 'media_anual',
      withoutLocalGuarantor: true,
      adults: hh.adults,
      dependentsCount: hh.dependentsCount,
      exchangeRateBrlClp: rate,
      ufRateClp: uf,
    });

    const traits = CITY_TRAITS[city.id];
    const monthlyBrl = estimate.monthlyBrlTotal;
    const budgetDeltaBrl = Math.round(budget - monthlyBrl);
    const ratio = monthlyBrl / budget;

    let budgetFit: CityMatchRecommendation['budgetFit'];
    let budgetScore = 0;
    if (ratio <= 0.94) {
      budgetFit = 'confortavel';
      budgetScore = 36;
    } else if (ratio <= 1.1) {
      budgetFit = 'na_faixa';
      budgetScore = 26;
    } else {
      budgetFit = 'acima';
      budgetScore = Math.max(0, 18 - Math.round((ratio - 1.1) * 45));
    }

    const lifestyleScore = traits.lifestyles.includes(input.lifestyle)
      ? 34
      : input.lifestyle === 'custo_beneficio' && monthlyBrl <= budget * 0.9
        ? 24
        : 10;

    let priorityScore = 0;
    if (input.priority === 'seguranca') {
      priorityScore = traits.walkabilitySafety * 3;
    } else if (input.priority === 'trabalho') {
      priorityScore = traits.jobMarket * 3;
    } else if (input.priority === 'familia_escolas') {
      priorityScore = traits.familySchools * 3;
    } else {
      // economia: reward lower monthly cost relative to Santiago Las Condes
      priorityScore = Math.max(8, Math.min(30, Math.round((1 - Math.min(1, monthlyBrl / 15000)) * 34)));
    }

    const score = budgetScore + lifestyleScore + priorityScore;

    const reasons: string[] = [traits.climateSummary];
    if (budgetFit === 'confortavel') {
      reasons.push(`Sobra estimada de ${formatBrl(budgetDeltaBrl)}/mês dentro do seu teto.`);
    } else if (budgetFit === 'na_faixa') {
      reasons.push('Custo mensal muito próximo do seu orçamento planejado.');
    } else {
      reasons.push(`Exige cerca de ${formatBrl(Math.abs(budgetDeltaBrl))}/mês acima do teto informado.`);
    }
    if (city.localInsights[0]) {
      reasons.push(city.localInsights[0]);
    }

    const matchLabel =
      budgetFit === 'confortavel'
        ? 'Encaixe ideal no orçamento'
        : budgetFit === 'na_faixa'
          ? 'Equilíbrio no seu orçamento'
          : 'Exige ajuste de faixa mensal';

    return {
      city,
      monthlyBrl,
      monthlyClp: estimate.monthlyClpTotal,
      monthlyUf: estimate.monthlyUfTotal,
      arrivalReserveBrl: estimate.arrivalReserveBrl,
      budgetDeltaBrl,
      budgetFit,
      matchLabel,
      reasons: reasons.slice(0, 3),
      score,
    };
  });

  return ranked.sort((a, b) => b.score - a.score || a.monthlyBrl - b.monthlyBrl);
}

/* ============================================================================
 * 3. CALCULADORA DE PODER DE COMPRA: BRASIL → CHILE (R$ ↔ CLP ↔ UF)
 * ========================================================================== */

export type IncomeCurrencyMode = 'brl' | 'usd' | 'clp';

export interface PurchasingPowerInput {
  mode: IncomeCurrencyMode;
  amount: number;
  cityId: ChileCityId;
  household: SimpleHouseholdProfile;
  exchangeRateBrlClp?: number;
  ufRateClp?: number;
  usdToBrlRate?: number;
}

export interface TierCoverageItem {
  tierId: 'economico' | 'equilibrado' | 'confortavel';
  label: string;
  monthlyBrl: number;
  monthlyClp: number;
  surplusBrl: number;
  surplusClp: number;
  covered: boolean;
  percentOfIncome: number;
}

export interface PurchasingPowerResult {
  city: ChileCityProfile;
  incomeBrl: number;
  incomeUsd: number;
  incomeClp: number;
  incomeUf: number;
  monthlyRentBrl: number;
  monthlyRentClp: number;
  required3xRentBrl: number;
  meets3xRentRule: boolean;
  tiers: TierCoverageItem[];
  recommendedTier: 'confortavel' | 'equilibrado' | 'economico' | 'insuficiente';
  verdictHeadline: string;
  verdictExplanation: string;
  arrivalReserveBrl: number;
  monthsToSaveArrivalReserve: number | null;
  suggestedVisaRoute: string;
  whatsappSummary: string;
}

export function calculatePurchasingPower(input: PurchasingPowerInput): PurchasingPowerResult {
  const rate = sanitizePositiveRate(input.exchangeRateBrlClp ?? DEFAULT_BRL_TO_CLP_RATE);
  const uf = sanitizeUfRate(input.ufRateClp ?? DEFAULT_UF_CLP_RATE);
  const usdBrl =
    typeof input.usdToBrlRate === 'number' && Number.isFinite(input.usdToBrlRate) && input.usdToBrlRate > 2
      ? input.usdToBrlRate
      : 5.76;
  const minFloor = input.mode === 'usd' ? 200 : 1000;
  const safeAmount = Math.max(minFloor, Number(input.amount) || minFloor);
  const city = getCityProfile(input.cityId);
  const hh = householdToSimulatorParams(input.household);

  const incomeBrl =
    input.mode === 'brl'
      ? Math.round(safeAmount)
      : input.mode === 'usd'
        ? Math.round(safeAmount * usdBrl)
        : Math.round(clpToBrl(safeAmount, rate));
  const incomeClp =
    input.mode === 'clp' ? Math.round(safeAmount) : Math.round(brlToClp(incomeBrl, rate));
  const incomeUsd = Math.round(incomeBrl / usdBrl);
  const incomeUf = Number(clpToUf(incomeClp, uf).toFixed(1));

  const monthlyRentClp = city.rentByHousingClp[hh.housingProfile];
  const monthlyRentBrl = Math.round(clpToBrl(monthlyRentClp, rate));
  const required3xRentBrl = Math.round(monthlyRentBrl * 3);
  const meets3xRentRule = incomeBrl >= required3xRentBrl;

  const tierConfigs: Array<{ id: 'economico' | 'equilibrado' | 'confortavel'; label: string }> = [
    { id: 'economico', label: 'Padrão Econômico' },
    { id: 'equilibrado', label: 'Padrão Equilibrado' },
    { id: 'confortavel', label: 'Padrão Conforto' },
  ];

  let arrivalReserveBrl = 0;

  const tiers: TierCoverageItem[] = tierConfigs.map((cfg) => {
    const est = calculateCityCostEstimate(city.id, {
      housingProfile: hh.housingProfile,
      lifestyleTier: cfg.id,
      healthPlan: cfg.id === 'economico' ? 'fonasa' : 'isapre',
      mobilityMode: city.macroZone === 'grande_santiago' ? 'transporte_publico' : 'misto_apps',
      educationTier: hh.educationTier,
      seasonMode: 'media_anual',
      withoutLocalGuarantor: true,
      adults: hh.adults,
      dependentsCount: hh.dependentsCount,
      exchangeRateBrlClp: rate,
      ufRateClp: uf,
    });

    if (cfg.id === 'equilibrado') {
      arrivalReserveBrl = est.arrivalReserveBrl;
    }

    const surplusBrl = Math.round(incomeBrl - est.monthlyBrlTotal);
    const surplusClp = Math.round(incomeClp - est.monthlyClpTotal);
    const percentOfIncome = Math.round((est.monthlyBrlTotal / Math.max(1, incomeBrl)) * 100);

    return {
      tierId: cfg.id,
      label: cfg.label,
      monthlyBrl: est.monthlyBrlTotal,
      monthlyClp: est.monthlyClpTotal,
      surplusBrl,
      surplusClp,
      covered: surplusBrl >= 0,
      percentOfIncome,
    };
  });

  const econ = tiers[0];
  const eq = tiers[1];
  const conf = tiers[2];

  let recommendedTier: PurchasingPowerResult['recommendedTier'];
  let verdictHeadline: string;
  let verdictExplanation: string;

  if (conf.covered) {
    recommendedTier = 'confortavel';
    verdictHeadline = `Sua renda cobre com folga o padrão Conforto em ${city.shortName}`;
    verdictExplanation = `Mesmo no padrão mais completo (moradia bem localizada + Isapre + lazer), ainda resta cerca de ${formatBrl(conf.surplusBrl)}/mês para poupança ou viagens.`;
  } else if (eq.covered) {
    recommendedTier = 'equilibrado';
    verdictHeadline = `Sua renda sustenta um padrão Equilibrado em ${city.shortName}`;
    verdictExplanation = `Você cobre moradia, saúde e rotina confortável com uma margem mensal estimada de ${formatBrl(eq.surplusBrl)} (${formatClp(eq.surplusClp)}).`;
  } else if (econ.covered) {
    recommendedTier = 'economico';
    verdictHeadline = `Viável em ${city.shortName} com planejamento no padrão Econômico`;
    verdictExplanation = `Sua renda cobre os custos essenciais com sobra de ${formatBrl(econ.surplusBrl)}/mês. Avaliar bairros vizinhos ou cidades de menor custo pode ampliar sua folga.`;
  } else {
    recommendedTier = 'insuficiente';
    verdictHeadline = `Abaixo do custo base atual em ${city.shortName} para este perfil`;
    verdictExplanation = `Faltam cerca de ${formatBrl(Math.abs(econ.surplusBrl))}/mês para cobrir o padrão econômico nesta localidade. Cidades como La Serena, Concepción ou Santiago Centro reduzem bastante essa barreira.`;
  }

  const positiveSurplus = eq.surplusBrl > 0 ? eq.surplusBrl : econ.surplusBrl > 0 ? econ.surplusBrl : 0;
  const monthsToSaveArrivalReserve =
    positiveSurplus > 0 ? Math.max(1, Math.ceil(arrivalReserveBrl / positiveSurplus)) : null;

  const suggestedVisaRoute =
    input.mode === 'clp'
      ? 'Residência Temporária Mercosul (para brasileiros) ou Subcategoria Trabalho com contrato chileno.'
      : input.mode === 'usd' || incomeBrl >= 10000
        ? 'Residência Temporária Mercosul (mais ágil para brasileiros com renda remota em R$/USD) ou Rentista se a renda for passiva comprovável.'
        : 'Residência Temporária Mercosul — permite morar e trabalhar legalmente no Chile (inclusive remoto ou local).';

  const whatsappSummary = [
    'Olá, equipe D&M Integra Chile! Usei a Calculadora de Poder de Compra no site:',
    `• Renda simulada: ${formatBrl(incomeBrl)}/mês (≈ US$ ${incomeUsd.toLocaleString('pt-BR')} · ${formatClp(incomeClp)} · ${incomeUf} UF)`,
    `• Cidade avaliada: ${city.shortName} (${input.household === 'solo' ? '1 pessoa' : input.household === 'casal' ? 'Casal' : 'Família'})`,
    `• Regra 3x aluguel chileno: ${meets3xRentRule ? 'Atendida' : `Abaixo (ref. ${formatBrl(required3xRentBrl)}/mês)`}`,
    `• Resultado: ${verdictHeadline}`,
    'Quero entender qual visto faz mais sentido para o meu perfil.',
  ].join('\n');

  return {
    city,
    incomeBrl,
    incomeUsd,
    incomeClp,
    incomeUf,
    monthlyRentBrl,
    monthlyRentClp,
    required3xRentBrl,
    meets3xRentRule,
    tiers,
    recommendedTier,
    verdictHeadline,
    verdictExplanation,
    arrivalReserveBrl,
    monthsToSaveArrivalReserve,
    suggestedVisaRoute,
    whatsappSummary,
  };
}

/* ============================================================================
 * 4. CHECKLIST PERSONALIZADO & ESTIMADOR DE TAXAS OFICIAIS (BRASIL + CHILE)
 * ========================================================================== */

export interface DocumentChecklistInput {
  route: PlannerVisaRoute;
  adults: number; // 1..2
  dependents: number; // 0..4
  maritalStatus: 'solteiro' | 'casado';
  hasValidPassport: boolean;
  checkedIds: string[];
  /** Optional extra document catalog IDs (diplomas, CNH, certificados, etc.) */
  extraDocumentIds?: string[];
  exchangeRateBrlClp?: number;
  usdToClpRate?: number;
}

export interface ChecklistDocItem {
  id: string;
  title: string;
  ownerLabel: string;
  requiresApostille: boolean;
  requiresTranslation?: boolean;
  validityNote: string;
  tip: string;
  checked: boolean;
  isExtra?: boolean;
}

export interface OfficialFeeLine {
  id: string;
  label: string;
  detail: string;
  amountBrl: number;
  amountClp: number;
  origin: 'chile_governo' | 'brasil_cartorio';
}

export interface DocumentChecklistResult {
  routeLabel: string;
  documents: ChecklistDocItem[];
  completedCount: number;
  totalCount: number;
  readinessPercent: number;
  feeLines: OfficialFeeLine[];
  totalBrl: number;
  totalClp: number;
  totalChileGovBrl: number;
  totalBrazilDocsBrl: number;
  extraDocsPlan: DocumentLegalizationPlanSummary;
  whatsappSummary: string;
}

const DEFAULT_USD_TO_CLP = 1023;
const SERMIG_VISA_FEE_USD_ADULT = 90; // Reciprocidade / arancel de referência brasileiros (menores de 18 isentos pela Ley 21.325)
const REGISTRO_CIVIL_RUT_CLP = 4270;
const BRAZIL_APOSTILLE_AVG_BRL = 135; // Média cartório Brasil (certidão atualizada + Apostila de Haia)
const OFFICIAL_TRANSLATION_AVG_BRL = 210; // Média tradução oficial / juramentada (por documento)
const BRAZIL_PASSPORT_PF_BRL = 257.25;

export function estimateDocumentChecklistAndFees(
  input: DocumentChecklistInput,
): DocumentChecklistResult {
  const rate = sanitizePositiveRate(input.exchangeRateBrlClp ?? DEFAULT_BRL_TO_CLP_RATE);
  const usdToClp = input.usdToClpRate && input.usdToClpRate > 400 ? input.usdToClpRate : DEFAULT_USD_TO_CLP;
  const adults = Math.max(1, Math.min(2, Math.round(input.adults || 1)));
  const dependents = Math.max(0, Math.min(4, Math.round(input.dependents || 0)));
  const totalPeople = adults + dependents;
  const checkedSet = new Set(input.checkedIds);
  const meta = PLANNER_ROUTE_META[input.route];

  const rawDocs: Omit<ChecklistDocItem, 'checked'>[] = [
    {
      id: 'passaporte',
      title: totalPeople > 1 ? `Passaportes válidos (${totalPeople} pessoas)` : 'Passaporte brasileiro válido',
      ownerLabel: 'Todos os viajantes',
      requiresApostille: false,
      validityNote: 'Validade mínima recomendada: 12+ meses',
      tip: 'A folha de identificação deve estar legível e sem rasuras para o upload no SERMIG.',
    },
    {
      id: 'foto_digital',
      title: 'Foto digital recente padrão documento',
      ownerLabel: 'Todos os viajantes',
      requiresApostille: false,
      validityNote: 'Fundo branco ou claro, sem óculos',
      tip: 'Mesma foto usada no protocolo eletrônico do Estampado.',
    },
    {
      id: 'antecedentes_pf',
      title:
        adults > 1
          ? `Antecedentes Criminais da Polícia Federal (${adults} adultos)`
          : 'Antecedentes Criminais da Polícia Federal',
      ownerLabel: adults > 1 ? 'Cada adulto (18+ anos)' : 'Titular (18+ anos)',
      requiresApostille: true,
      validityNote: 'Validade máxima no SERMIG: 60 dias corridos',
      tip: 'Emita somente quando estiver pronto para apostilar e protocolar, para não vencer.',
    },
  ];

  if (input.maritalStatus === 'casado' || input.route === 'familia') {
    rawDocs.push({
      id: 'certidao_casamento',
      title: 'Certidão de Casamento ou União Estável em inteiro teor',
      ownerLabel: 'Casal / Vínculo',
      requiresApostille: true,
      validityNote: 'Emissão recente (até 90 dias recomendado)',
      tip: 'Essencial para vincular cônjuge como dependente ou comprovar vínculo familiar.',
    });
  }

  if (dependents > 0) {
    rawDocs.push({
      id: 'certidao_filhos',
      title: `Certidão de Nascimento dos dependentes (${dependents})`,
      ownerLabel: 'Dependentes / Filhos',
      requiresApostille: true,
      validityNote: '2ª via atualizada + Apostila de Haia',
      tip: 'Menores de 18 anos são isentos da taxa de visto SERMIG, pagando apenas a Cédula no Registro Civil.',
    });
  }

  if (input.route === 'trabalho') {
    rawDocs.push({
      id: 'contrato_trabalho',
      title: 'Oferta formal ou Contrato de Trabalho chileno',
      ownerLabel: 'Empregador no Chile',
      requiresApostille: false,
      validityNote: 'Assinado em notaría no Chile com cláusula de vigência/viagem',
      tip: 'Precisa conter as cláusulas migratórias obrigatórias exigidas pelo SERMIG.',
    });
  } else if (input.route === 'renda') {
    rawDocs.push({
      id: 'comprovacao_renda',
      title: 'Comprovação oficial de aposentadoria ou renda recorrente',
      ownerLabel: 'Titular',
      requiresApostille: true,
      validityNote: 'Últimos 6–12 meses + declaração oficial',
      tip: 'Deve comprovar capacidade de subsistência estável para todo o núcleo familiar.',
    });
  } else if (input.route === 'estudante') {
    rawDocs.push({
      id: 'carta_instituicao',
      title: 'Certificado de matrícula ou carta de aceite oficial',
      ownerLabel: 'Instituição chilena',
      requiresApostille: false,
      validityNote: 'Instituição reconhecida pelo Ministério da Educação do Chile',
      tip: 'Acompanhe de comprovante de meios econômicos para o período de estudos.',
    });
  } else if (input.route === 'familia') {
    rawDocs.push({
      id: 'doc_titular_chile',
      title: 'Cédula chilena (RUT) ou certidão de nascimento do familiar no Chile',
      ownerLabel: 'Familiar no Chile',
      requiresApostille: false,
      validityNote: 'Documento vigente no Registro Civil do Chile',
      tip: 'Comprova a condição regular ou nacionalidade do familiar que dá base ao pedido.',
    });
  }

  const isMercosulRoute = input.route === 'mercosul';
  const extraDocsPlan = evaluateDocumentLegalizationPlan({
    selectedDocIds: input.extraDocumentIds ?? [],
    isMercosulRoute,
  });

  // Append selected extra documents (diplomas, certificados, CNH, etc.) cleanly to the checklist
  for (const extra of extraDocsPlan.itens) {
    rawDocs.push({
      id: `extra_${extra.id}`,
      title: extra.nome,
      ownerLabel: `${extra.categoriaLabel} · ${extra.finalidadeLabel}`,
      requiresApostille: extra.exigeApostila === 'obrigatoria',
      requiresTranslation: extra.exigeTraducao === 'obrigatoria_oficial',
      validityNote: `${extra.validadeResumo} · ${extra.traducaoLabel}`,
      tip: extra.observacaoPratica,
      isExtra: true,
    });
  }

  const documents: ChecklistDocItem[] = rawDocs.map((d) => ({
    ...d,
    checked: checkedSet.has(d.id),
  }));

  const completedCount = documents.filter((d) => d.checked).length;
  const totalCount = documents.length;
  const readinessPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  // Calculate official reference fees (Gov Chile + Brazil Notary/PF + Extra Legalizations)
  const sermigClp = Math.round(adults * SERMIG_VISA_FEE_USD_ADULT * usdToClp);
  const sermigBrl = Math.round(clpToBrl(sermigClp, rate));

  const rutClp = totalPeople * REGISTRO_CIVIL_RUT_CLP;
  const rutBrl = Math.round(clpToBrl(rutClp, rate));

  // Count how many physical apostilled documents are needed
  let apostilleUnits = adults; // 1 Antecedentes PF per adult
  if (input.maritalStatus === 'casado' || input.route === 'familia') apostilleUnits += 1;
  apostilleUnits += dependents; // birth certificates
  if (input.route === 'renda') apostilleUnits += 2; // pension/income proof docs
  const extraApostilleUnits = extraDocsPlan.totalApostilaObrigatoria;
  const totalApostilleUnits = apostilleUnits + extraApostilleUnits;

  const apostilleBrl = Math.round(totalApostilleUnits * BRAZIL_APOSTILLE_AVG_BRL);
  const apostilleClp = Math.round(brlToClp(apostilleBrl, rate));

  const feeLines: OfficialFeeLine[] = [
    {
      id: 'sermig_arancel',
      label: `Taxa oficial SERMIG (${adults} adulto${adults > 1 ? 's' : ''})`,
      detail:
        dependents > 0
          ? `Referência US$ ${SERMIG_VISA_FEE_USD_ADULT}/adulto · ${dependents} menor(es) isento(s) pela Ley 21.325`
          : `Referência de reciprocidade para brasileiros (≈ US$ ${SERMIG_VISA_FEE_USD_ADULT}/adulto, pago só após aprovação)`,
      amountBrl: sermigBrl,
      amountClp: sermigClp,
      origin: 'chile_governo',
    },
    {
      id: 'registro_civil_rut',
      label: `Emissão da Cédula / RUT (${totalPeople} pessoa${totalPeople > 1 ? 's' : ''})`,
      detail: 'Taxa oficial do Registro Civil no Chile (CLP 4.270 por cédula)',
      amountBrl: rutBrl,
      amountClp: rutClp,
      origin: 'chile_governo',
    },
    {
      id: 'apostilas_brasil',
      label: `Cartório & Apostilamento de Haia (${totalApostilleUnits} doc${totalApostilleUnits > 1 ? 's' : ''})`,
      detail:
        extraApostilleUnits > 0
          ? `Inclui ${apostilleUnits} certidão(ões) do visto + ${extraApostilleUnits} documento(s) extra(s) (~R$ ${BRAZIL_APOSTILLE_AVG_BRL}/doc)`
          : `Estimativa média Brasil (~R$ ${BRAZIL_APOSTILLE_AVG_BRL}/doc entre 2ª via e apostila; varia por estado)`,
      amountBrl: apostilleBrl,
      amountClp: apostilleClp,
      origin: 'brasil_cartorio',
    },
  ];

  // Official translations required for non-Mercosul SERMIG docs or extra docs (diplomas, conselhos, etc.)
  const baseTranslationUnits = isMercosulRoute ? 0 : input.route === 'renda' ? 2 : 0;
  const totalTranslationUnits = baseTranslationUnits + extraDocsPlan.totalTraducaoObrigatoria;
  if (totalTranslationUnits > 0) {
    const translationBrl = Math.round(totalTranslationUnits * OFFICIAL_TRANSLATION_AVG_BRL);
    feeLines.push({
      id: 'traducoes_oficiais',
      label: `Tradução Oficial / Juramentada (${totalTranslationUnits} doc${totalTranslationUnits > 1 ? 's' : ''})`,
      detail: `Estimativa média (~R$ ${OFFICIAL_TRANSLATION_AVG_BRL}/doc para diplomas/documentos com tradução obrigatória ao espanhol)`,
      amountBrl: translationBrl,
      amountClp: Math.round(brlToClp(translationBrl, rate)),
      origin: 'brasil_cartorio',
    });
  }

  if (!input.hasValidPassport) {
    const passportBrl = Math.round(totalPeople * BRAZIL_PASSPORT_PF_BRL);
    feeLines.push({
      id: 'passaporte_pf',
      label: `Taxa Passaporte Polícia Federal (${totalPeople} pessoa${totalPeople > 1 ? 's' : ''})`,
      detail: 'GRU oficial da Polícia Federal (R$ 257,25 por passaporte comum)',
      amountBrl: passportBrl,
      amountClp: Math.round(brlToClp(passportBrl, rate)),
      origin: 'brasil_cartorio',
    });
  }

  const totalBrl = feeLines.reduce((acc, item) => acc + item.amountBrl, 0);
  const totalClp = feeLines.reduce((acc, item) => acc + item.amountClp, 0);
  const totalChileGovBrl = feeLines
    .filter((l) => l.origin === 'chile_governo')
    .reduce((acc, item) => acc + item.amountBrl, 0);
  const totalBrazilDocsBrl = feeLines
    .filter((l) => l.origin === 'brasil_cartorio')
    .reduce((acc, item) => acc + item.amountBrl, 0);

  const whatsappSummary = [
    'Olá, equipe D&M Integra Chile! Simulei meu Checklist & Taxas Oficiais no site:',
    `• Subcategoria: ${meta.label}`,
    `• Grupo: ${adults} adulto(s)${dependents > 0 ? ` + ${dependents} dependente(s)` : ''}`,
    extraDocsPlan.totalDocumentos > 0
      ? `• Documentos extras incluídos: ${extraDocsPlan.totalDocumentos} (${extraDocsPlan.totalApostilaObrigatoria} apostila(s), ${extraDocsPlan.totalTraducaoObrigatoria} tradução(ões))`
      : null,
    `• Prontidão atual: ${completedCount}/${totalCount} documentos marcados (${readinessPercent}%)`,
    `• Estimativa de taxas oficiais/cartório: ${formatBrl(totalBrl)}`,
    'Gostaria de receber o orçamento da assessoria completa e validar meu dossiê.',
  ]
    .filter(Boolean)
    .join('\n');

  return {
    routeLabel: meta.label,
    documents,
    completedCount,
    totalCount,
    readinessPercent,
    feeLines,
    totalBrl,
    totalClp,
    totalChileGovBrl,
    totalBrazilDocsBrl,
    extraDocsPlan,
    whatsappSummary,
  };
}
