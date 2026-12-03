import type { ChileCityId } from '../types/domain';
import {
  brlToClp,
  calculateCityCostEstimate,
  CHILE_CITY_PROFILES,
  type ChileCityProfile,
  clpToBrl,
  DEFAULT_BRL_TO_CLP_RATE,
  DEFAULT_UF_CLP_RATE,
  formatBrl,
  formatClp,
  getCityProfile,
  sanitizePositiveRate,
  sanitizeUfRate,
} from './chileCostOfLiving';
import type { SimpleHouseholdProfile } from './relocationToolsEngine';

export type ExtendedToolId =
  | 'quiz_visto'
  | 'radar_risco'
  | 'mapa_chile'
  | 'capital_total'
  | 'embarque'
  | 'cidades'
  | 'renda'
  | 'checklist'
  | 'residencia_fiscal';

/* ============================================================================
 * SHARED LEAD MAGNET DOSSIER PAYLOAD (USED BY PDF GENERATOR + CRM LEAD CAPTURE)
 * ========================================================================== */

export interface LeadMagnetKpi {
  label: string;
  value: string;
  sublabel?: string;
}

export interface LeadMagnetSection {
  title: string;
  bullets: string[];
}

export interface LeadMagnetDossierPayload {
  toolId: ExtendedToolId;
  toolTitle: string;
  headline: string;
  subtitle: string;
  recommendedRoute?: string;
  viabilityScore?: number;
  leadTemperature: 'Quente' | 'Morno' | 'Frio';
  riskFlags?: string[];
  kpis: LeadMagnetKpi[];
  sections: LeadMagnetSection[];
  consultantNotesSummary: string;
  whatsappSummary: string;
  exchangeRateBrlClp: number;
  ufRateClp: number;
}

/* ============================================================================
 * 1. RADAR ANTI-REJEIÇÃO SERMIG ("MEU VISTO PODE SER NEGADO?")
 * ========================================================================== */

export type SermigRiskFactorId =
  | 'turista_no_chile'
  | 'passaporte_curto'
  | 'antecedentes_vencendo'
  | 'sem_apostila_haia'
  | 'historico_juridico'
  | 'menor_sem_um_genitor'
  | 'contrato_sem_clausulas'
  | 'sem_revisao_tecnica';

export interface SermigRiskFactorDefinition {
  id: SermigRiskFactorId;
  severity: 'critico' | 'alto' | 'moderado';
  penaltyPoints: number;
  estimatedDelayDays: number;
  titlePt: string;
  titleEs: string;
  questionPt: string;
  questionEs: string;
  legalBasis: string;
  consequencePt: string;
  fixActionPt: string;
}

export const SERMIG_RISK_FACTORS: SermigRiskFactorDefinition[] = [
  {
    id: 'turista_no_chile',
    severity: 'critico',
    penaltyPoints: 36,
    estimatedDelayDays: 120,
    titlePt: 'Protocolo como turista dentro do Chile',
    titleEs: 'Solicitud como turista dentro de Chile',
    questionPt: 'Pretende (ou já está) no Chile como turista para tentar pedir a residência lá dentro?',
    questionEs: '¿Planeas (o ya estás) en Chile como turista para intentar pedir la residencia allá?',
    legalBasis: 'Art. 69, Ley Nº 21.325 (Regra de Protocolo no Exterior)',
    consequencePt:
      'Regra geral: pedidos feitos dentro do Chile como turista (sem vínculo familiar direto ou exceção legal) sofrem inadmissibilidade automática.',
    fixActionPt:
      'Estruturar o protocolo online antes do embarque (ou enquadrar corretamente a exceção familiar/humanitária antes de ingressar).',
  },
  {
    id: 'passaporte_curto',
    severity: 'alto',
    penaltyPoints: 20,
    estimatedDelayDays: 45,
    titlePt: 'Passaporte com menos de 12 meses de validade',
    titleEs: 'Pasaporte con menos de 12 meses de vigencia',
    questionPt: 'Seu passaporte vence em menos de 12 meses ou possui páginas danificadas?',
    questionEs: '¿Tu pasaporte vence en menos de 12 meses o presenta daños?',
    legalBasis: 'Requisitos técnicos SERMIG · Estampado Electrónico',
    consequencePt:
      'Pode travar a emissão do Estampado Electrónico ou obrigar retrabalho de atualização documental durante a análise.',
    fixActionPt:
      'Renovar o passaporte na Polícia Federal antes do protocolo no SERMIG para garantir 10 anos de vigência limpa.',
  },
  {
    id: 'antecedentes_vencendo',
    severity: 'alto',
    penaltyPoints: 22,
    estimatedDelayDays: 60,
    titlePt: 'Antecedentes da Polícia Federal próximos de vencer',
    titleEs: 'Antecedentes penales próximos a vencer',
    questionPt: 'Você já emitiu (ou pretende emitir muito cedo) os Antecedentes Criminais da PF?',
    questionEs: '¿Ya emitiste (o planeas emitir muy temprano) los antecedentes penales?',
    legalBasis: 'Normativa SERMIG · Vigência máxima estrita de 60 dias corridos',
    consequencePt:
      'Se a certidão ultrapassar 60 dias na data de envio ao portal, o SERMIG emite pedido de subsanación ou indefere o pedido.',
    fixActionPt:
      'Sincronizar a emissão da certidão PF + Apostila de Haia para a semana exata do envio oficial no portal SERMIG.',
  },
  {
    id: 'sem_apostila_haia',
    severity: 'alto',
    penaltyPoints: 18,
    estimatedDelayDays: 60,
    titlePt: 'Certidões brasileiras sem Apostila de Haia',
    titleEs: 'Certificados brasileños sin Apostilla de La Haya',
    questionPt: 'Pretende subir certidões civis ou antecedentes brasileiros sem Apostila de Haia?',
    questionEs: '¿Planeas subir certificados brasileños sin Apostilla de La Haya?',
    legalBasis: 'Convenção da Haia · Validade Internacional de Documentos Públicos',
    consequencePt:
      'Causa nº 1 de exigência formal (subsanación): documentos públicos brasileiros sem apostila não têm validade jurídica no Chile.',
    fixActionPt:
      'Aplicar Apostila de Haia eletrônica ou física em cartório credenciado em todas as certidões exigidas pela subcategoria.',
  },
  {
    id: 'historico_juridico',
    severity: 'critico',
    penaltyPoints: 34,
    estimatedDelayDays: 90,
    titlePt: 'Irregularidade migratória anterior ou pendência judicial',
    titleEs: 'Irregularidad migratoria previa o pendiente judicial',
    questionPt: 'Já ultrapassou prazo de permanência no Chile, recebeu multa PDI ou possui pendência criminal?',
    questionEs: '¿Superaste plazo de turismo en Chile, tienes multa PDI o antecedentes judiciales?',
    legalBasis: 'Arts. 32 e 107, Ley Nº 21.325 (Impedimentos e Multas)',
    consequencePt:
      'Exige regularização prévia de multa/autodenúncia ou parecer jurídico específico para evitar proibição de ingresso.',
    fixActionPt:
      'Realizar auditoria jurídica individual com a equipe D&M antes de qualquer protocolo ou compra de passagem.',
  },
  {
    id: 'menor_sem_um_genitor',
    severity: 'alto',
    penaltyPoints: 18,
    estimatedDelayDays: 40,
    titlePt: 'Mudança com menor sem um dos genitores',
    titleEs: 'Mudanza con menor sin uno de los progenitores',
    questionPt: 'Viajará com filho(a) menor de 18 anos sem que ambos os pais se mudem juntos?',
    questionEs: '¿Viajarás con hijo(a) menor de 18 años sin que ambos padres se muden juntos?',
    legalBasis: 'Regulamento de Fronteira PDI + Código Civil Brasileiro',
    consequencePt:
      'Sem autorização de residência e viagem internacional apostilada, o menor pode ser barrado no embarque ou no pedido SERMIG.',
    fixActionPt:
      'Lavrar autorização específica de fixação de residência no exterior com firma reconhecida e Apostila de Haia.',
  },
  {
    id: 'contrato_sem_clausulas',
    severity: 'moderado',
    penaltyPoints: 14,
    estimatedDelayDays: 45,
    titlePt: 'Contrato de trabalho sem cláusulas migratórias SERMIG',
    titleEs: 'Contrato laboral sin cláusulas migratorias SERMIG',
    questionPt: 'Vai aplicar via Trabalho com oferta/contrato ainda sem revisão das cláusulas exigidas pelo Chile?',
    questionEs: '¿Postularás por Trabajo con un contrato aún sin revisión de cláusulas migratorias?',
    legalBasis: 'Decreto Supremo Nº 177/2022 · Subcategoria Atividades Lícitas',
    consequencePt:
      'Contratos sem cláusula de vigência condicionada ao visto e autenticação em notaría chilena são devolvidos pelo SERMIG.',
    fixActionPt:
      'Validar a minuta com o empregador chileno antes da assinatura em notaría (ou avaliar rota Mercosul, que dispensa contrato prévio).',
  },
  {
    id: 'sem_revisao_tecnica',
    severity: 'moderado',
    penaltyPoints: 12,
    estimatedDelayDays: 35,
    titlePt: 'Protocolo solo sem monitoramento de prazos SERMIG',
    titleEs: 'Postulación por cuenta propia sin monitoreo de plazos',
    questionPt: 'Pretende fazer todo o protocolo sozinho sem acompanhamento de prazos de resposta (5–10 dias úteis)?',
    questionEs: '¿Piensas hacer la solicitud por tu cuenta sin monitoreo de notificaciones SERMIG?',
    legalBasis: 'Prazos peremptórios de subsanación no Portal SERMIG',
    consequencePt:
      'Notificações perdidas no e-mail ou caixa do SERMIG encerram o processo por abandono sem reembolso.',
    fixActionPt:
      'Contar com conferência documental prévia e monitoramento ativo de prazos até o Estampado e a Cédula (RUT).',
  },
];

export interface SermigRiskEvaluation {
  selectedIds: SermigRiskFactorId[];
  safetyScore: number; // 0..100 (higher = safer protocol)
  riskLevel: 'baixo' | 'moderado' | 'critico';
  headline: string;
  guidance: string;
  criticalCount: number;
  highCount: number;
  moderateCount: number;
  estimatedDaysDelayRisk: number;
  triggeredFactors: SermigRiskFactorDefinition[];
  leadTemperature: 'Quente' | 'Morno' | 'Frio';
  whatsappSummary: string;
}

export function evaluateSermigRejectionRisk(
  selectedIds: SermigRiskFactorId[],
): SermigRiskEvaluation {
  const uniqueSet = new Set(selectedIds);
  const triggeredFactors = SERMIG_RISK_FACTORS.filter((f) => uniqueSet.has(f.id));

  const totalPenalty = triggeredFactors.reduce((acc, f) => acc + f.penaltyPoints, 0);
  const safetyScore = Math.max(8, Math.min(98, 98 - totalPenalty));
  const criticalCount = triggeredFactors.filter((f) => f.severity === 'critico').length;
  const highCount = triggeredFactors.filter((f) => f.severity === 'alto').length;
  const moderateCount = triggeredFactors.filter((f) => f.severity === 'moderado').length;
  const estimatedDaysDelayRisk = triggeredFactors.reduce((acc, f) => acc + f.estimatedDelayDays, 0);

  let riskLevel: SermigRiskEvaluation['riskLevel'];
  let headline: string;
  let guidance: string;
  let leadTemperature: SermigRiskEvaluation['leadTemperature'];

  if (criticalCount > 0 || safetyScore < 55) {
    riskLevel = 'critico';
    headline = 'Alto risco de inadmissibilidade ou atraso severo no SERMIG';
    guidance =
      'Foram identificados pontos críticos pela Ley Nº 21.325. NÃO protocole nem compre passagens antes de corrigir estes itens com orientação técnica.';
    leadTemperature = 'Quente';
  } else if (triggeredFactors.length > 0 && safetyScore < 85) {
    riskLevel = 'moderado';
    headline = 'Risco moderado de exigência documental (subsanación)';
    guidance =
      'Seu perfil é viável, mas os ajustes marcados evitam de 45 a 90 dias de retrabalho no portal SERMIG.';
    leadTemperature = 'Quente';
  } else {
    riskLevel = 'baixo';
    headline = 'Cenário limpo e favorável para protocolo estruturado';
    guidance =
      'Nenhum bloqueio crítico foi marcado. Uma auditoria documental prévia garante que o envio no SERMIG ocorra sem exigências inesperadas.';
    leadTemperature = 'Morno';
  }

  const whatsappSummary = [
    'Olá, equipe D&M Integra Chile! Fiz o Radar Anti-Rejeição SERMIG no site:',
    `• Índice de Segurança do Protocolo: ${safetyScore}/100 (${riskLevel === 'critico' ? 'Risco Crítico' : riskLevel === 'moderado' ? 'Risco Moderado' : 'Baixo Risco'})`,
    `• Pontos de atenção detectados: ${triggeredFactors.length} (${criticalCount} crítico(s), ${highCount} alto(s))`,
    triggeredFactors.length > 0
      ? `• Principais riscos: ${triggeredFactors.slice(0, 3).map((f) => f.titlePt).join('; ')}`
      : '• Sem bloqueios críticos marcados — quero validar o dossiê antes de protocolar.',
    'Gostaria de receber o plano de correção seguro para o meu visto.',
  ].join('\n');

  return {
    selectedIds: Array.from(uniqueSet),
    safetyScore,
    riskLevel,
    headline,
    guidance,
    criticalCount,
    highCount,
    moderateCount,
    estimatedDaysDelayRisk,
    triggeredFactors,
    leadTemperature,
    whatsappSummary,
  };
}

/* ============================================================================
 * 2. SIMULADOR DE CAPITAL TOTAL DE MUDANÇA ("DO ZERO AO 3º MÊS NO CHILE")
 * ========================================================================== */

export interface TotalMoveCapitalInput {
  cityId: ChileCityId;
  household: SimpleHouseholdProfile;
  lifestyleTier: 'economico' | 'equilibrado' | 'confortavel';
  reserveMonths: number; // 1..6
  airfarePerPersonBrl: number;
  currentSavingsBrl: number;
  monthlySavingsCapacityBrl: number;
  exchangeRateBrlClp?: number;
  ufRateClp?: number;
}

export interface CapitalLineItem {
  id: string;
  label: string;
  detail: string;
  amountBrl: number;
  amountClp: number;
  sharePercent: number;
  colorHex: string;
}

export interface TotalMoveCapitalResult {
  city: ChileCityProfile;
  peopleCount: number;
  monthlyLivingBrl: number;
  monthlyLivingClp: number;
  totalCapitalBrl: number;
  totalCapitalClp: number;
  currentSavingsBrl: number;
  gapBrl: number;
  readinessPercent: number;
  monthsToReachGoal: number;
  readyNow: boolean;
  lines: CapitalLineItem[];
  leadTemperature: 'Quente' | 'Morno' | 'Frio';
  whatsappSummary: string;
}

export function calculateTotalMoveCapital(input: TotalMoveCapitalInput): TotalMoveCapitalResult {
  const rate = sanitizePositiveRate(input.exchangeRateBrlClp ?? DEFAULT_BRL_TO_CLP_RATE);
  const uf = sanitizeUfRate(input.ufRateClp ?? DEFAULT_UF_CLP_RATE);
  const city = getCityProfile(input.cityId);

  const adults = input.household === 'solo' ? 1 : 2;
  const dependents = input.household === 'familia' ? 1 : 0;
  const peopleCount = adults + dependents;
  const housingProfile =
    input.household === 'solo'
      ? 'studio_compacto'
      : input.household === 'casal'
        ? 'depto_1_2q'
        : 'casa_familia';

  const cityEst = calculateCityCostEstimate(city.id, {
    housingProfile,
    lifestyleTier: input.lifestyleTier,
    healthPlan: input.lifestyleTier === 'economico' ? 'fonasa' : 'isapre',
    mobilityMode: city.macroZone === 'grande_santiago' ? 'transporte_publico' : 'misto_apps',
    educationTier: dependents > 0 ? 'subvencionada' : 'publica_gratuita',
    seasonMode: 'media_anual',
    withoutLocalGuarantor: true,
    adults,
    dependentsCount: dependents,
    exchangeRateBrlClp: rate,
    ufRateClp: uf,
  });

  const reserveMonths = Math.max(1, Math.min(6, Math.round(input.reserveMonths || 3)));
  const airfareUnitBrl = Math.max(800, Math.min(8000, Math.round(input.airfarePerPersonBrl || 1850)));

  // 1. Documentation + Official SERMIG & RUT Fees (Brazil + Chile government reference)
  const sermigUsdClp = adults * 90 * 945;
  const rutClp = peopleCount * 4270;
  const apostilleDocsCount = adults + (adults === 2 ? 1 : 0) + dependents;
  const docsAndFeesBrl = Math.round(clpToBrl(sermigUsdClp + rutClp, rate) + apostilleDocsCount * 135);

  // 2. Flights + Travel Insurance (first 30 days)
  const airfareAndInsuranceBrl = Math.round(peopleCount * (airfareUnitBrl + 260));

  // 3. Initial 30-day Temporary Accommodation (Airbnb / Aparthotel while visiting leases & getting RUT)
  const tempHousingClp = Math.round(city.rentByHousingClp[housingProfile] * 1.45);
  const tempHousingBrl = Math.round(clpToBrl(tempHousingClp, rate));

  // 4. Chilean Lease Entry (1st month rent + 1.5x guarantee deposit without local aval + 50% broker commission)
  const monthlyRentClp = city.rentByHousingClp[housingProfile];
  const leaseEntryClp = Math.round(monthlyRentClp * 3.0);
  const leaseEntryBrl = Math.round(clpToBrl(leaseEntryClp, rate));

  // 5. Safety Living Cushion (N months of real monthly living cost)
  const cushionBrl = Math.round(cityEst.monthlyBrlTotal * reserveMonths);

  const rawLines = [
    {
      id: 'lease_entry',
      label: 'Entrada de Aluguel no Chile',
      detail: '1º mês + garantia (caução) + comissão imobiliária típica (50%)',
      amountBrl: leaseEntryBrl,
      colorHex: '#0F3D91',
    },
    {
      id: 'safety_cushion',
      label: `Colchão de Vida (${reserveMonths} ${reserveMonths === 1 ? 'mês' : 'meses'})`,
      detail: `${reserveMonths}x custo mensal estimado (${formatBrl(cityEst.monthlyBrlTotal)}/mês)`,
      amountBrl: cushionBrl,
      colorHex: '#C9A86A',
    },
    {
      id: 'temp_housing',
      label: 'Hospedagem Inicial (30 dias)',
      detail: 'Airbnb/temporada enquanto visita imóveis, registra PDI e emite RUT',
      amountBrl: tempHousingBrl,
      colorHex: '#2563EB',
    },
    {
      id: 'flights',
      label: `Passagens + Seguro Viagem (${peopleCount}x)`,
      detail: `${peopleCount} passagem(ns) Brasil–Chile + seguro obrigatório de entrada`,
      amountBrl: airfareAndInsuranceBrl,
      colorHex: '#0EA5E9',
    },
    {
      id: 'docs_fees',
      label: 'Taxas Oficiais SERMIG, RUT & Apostilas',
      detail: 'Referência de taxas governamentais e cartórios (exclui honorários)',
      amountBrl: docsAndFeesBrl,
      colorHex: '#10B981',
    },
  ];

  const totalCapitalBrl = rawLines.reduce((acc, item) => acc + item.amountBrl, 0);
  const totalCapitalClp = Math.round(brlToClp(totalCapitalBrl, rate));

  const lines: CapitalLineItem[] = rawLines.map((item) => ({
    ...item,
    amountClp: Math.round(brlToClp(item.amountBrl, rate)),
    sharePercent: Math.round((item.amountBrl / Math.max(1, totalCapitalBrl)) * 100),
  }));

  const currentSavingsBrl = Math.max(0, Math.round(input.currentSavingsBrl || 0));
  const monthlySavingsCapacityBrl = Math.max(0, Math.round(input.monthlySavingsCapacityBrl || 0));
  const gapBrl = Math.max(0, totalCapitalBrl - currentSavingsBrl);
  const readinessPercent = Math.min(100, Math.round((currentSavingsBrl / Math.max(1, totalCapitalBrl)) * 100));
  const readyNow = gapBrl === 0;
  const monthsToReachGoal = readyNow
    ? 0
    : monthlySavingsCapacityBrl > 0
      ? Math.ceil(gapBrl / monthlySavingsCapacityBrl)
      : 99;

  const leadTemperature: TotalMoveCapitalResult['leadTemperature'] =
    readinessPercent >= 65 || monthsToReachGoal <= 6 ? 'Quente' : readinessPercent >= 35 ? 'Morno' : 'Frio';

  const whatsappSummary = [
    'Olá, equipe D&M Integra Chile! Fiz o Simulador de Capital Total de Mudança no site:',
    `• Destino: ${city.shortName} (${peopleCount} pessoa(s) · colchão de ${reserveMonths} meses)`,
    `• Capital Total Estimado: ${formatBrl(totalCapitalBrl)} (≈ ${formatClp(totalCapitalClp)})`,
    `• Prontidão Financeira Atual: ${readinessPercent}% (${readyNow ? 'Pronto para iniciar agora!' : `Faltam ${formatBrl(gapBrl)}`})`,
    'Quero alinhar o melhor momento para protocolar meu visto.',
  ].join('\n');

  return {
    city,
    peopleCount,
    monthlyLivingBrl: cityEst.monthlyBrlTotal,
    monthlyLivingClp: cityEst.monthlyClpTotal,
    totalCapitalBrl,
    totalCapitalClp,
    currentSavingsBrl,
    gapBrl,
    readinessPercent,
    monthsToReachGoal,
    readyNow,
    lines,
    leadTemperature,
    whatsappSummary,
  };
}

/* ============================================================================
 * 3. MAPA INTERATIVO GEOGRÁFICO DO CHILE (16 CIDADES REAIS COM COORDENADAS SVG)
 * ========================================================================== */

export interface ChileMapCityNode {
  city: ChileCityProfile;
  /** X coordinate inside our 340x680 geographic silhouette SVG */
  svgX: number;
  /** Y coordinate inside our 340x680 geographic silhouette SVG (North -> South) */
  svgY: number;
  /** Label placement side so pins never collide */
  labelAlign: 'left' | 'right';
  /** Distance or flight time from Santiago */
  distanceNote: string;
  monthlyBrl: number;
  monthlyClp: number;
  monthlyUf: number;
  arrivalReserveBrl: number;
  rentBrl: number;
}

const CITY_MAP_COORDS: Record<
  ChileCityId,
  { svgX: number; svgY: number; labelAlign: 'left' | 'right'; distanceNote: string }
> = {
  iquique: { svgX: 168, svgY: 64, labelAlign: 'right', distanceNote: 'Voo 2h25 de Santiago · Norte' },
  antofagasta: { svgX: 162, svgY: 122, labelAlign: 'left', distanceNote: 'Voo 2h00 de Santiago · Norte' },
  la_serena: { svgX: 152, svgY: 196, labelAlign: 'right', distanceNote: 'Voo 1h00 ou 5h30 carro · Coquimbo' },
  vina_valparaiso: { svgX: 140, svgY: 256, labelAlign: 'left', distanceNote: '1h30 de Santiago · Litoral Central' },
  valparaiso_cerros: { svgX: 136, svgY: 274, labelAlign: 'left', distanceNote: '1h35 de Santiago · Porto Histórico' },
  santiago_providencia_las_condes: { svgX: 170, svgY: 264, labelAlign: 'right', distanceNote: 'Zona Leste · Polo Corporativo' },
  santiago_providencia: { svgX: 164, svgY: 282, labelAlign: 'right', distanceNote: 'Coração de Santiago · Metrô L1/L6' },
  santiago_nunoa: { svgX: 168, svgY: 300, labelAlign: 'right', distanceNote: 'Residencial · Metrô L3/L6' },
  santiago_centro: { svgX: 158, svgY: 318, labelAlign: 'left', distanceNote: 'Centro · Maior oferta de imóveis' },
  rancagua_machali: { svgX: 162, svgY: 344, labelAlign: 'right', distanceNote: '1h05 de Santiago · O’Higgins' },
  talca_curico: { svgX: 154, svgY: 378, labelAlign: 'left', distanceNote: '2h45 de Santiago · Vale do Maule' },
  concepcion: { svgX: 136, svgY: 420, labelAlign: 'left', distanceNote: 'Voo 1h05 de Santiago · Biobío' },
  temuco_pucon: { svgX: 146, svgY: 468, labelAlign: 'right', distanceNote: 'Voo 1h20 · Lagos & Vulcões' },
  valdivia: { svgX: 134, svgY: 510, labelAlign: 'left', distanceNote: 'Voo 1h30 · Rios & Universidades' },
  puerto_varas: { svgX: 142, svgY: 552, labelAlign: 'right', distanceNote: 'Voo 1h45 · Lago Llanquihue' },
  punta_arenas: { svgX: 158, svgY: 634, labelAlign: 'right', distanceNote: 'Voo 3h25 · Patagônia & Zona Franca' },
};

export function buildChileMapCityNodes(params: {
  household: SimpleHouseholdProfile;
  exchangeRateBrlClp?: number;
  ufRateClp?: number;
}): ChileMapCityNode[] {
  const rate = sanitizePositiveRate(params.exchangeRateBrlClp ?? DEFAULT_BRL_TO_CLP_RATE);
  const uf = sanitizeUfRate(params.ufRateClp ?? DEFAULT_UF_CLP_RATE);
  const adults = params.household === 'solo' ? 1 : 2;
  const dependents = params.household === 'familia' ? 1 : 0;
  const housingProfile =
    params.household === 'solo'
      ? 'studio_compacto'
      : params.household === 'casal'
        ? 'depto_1_2q'
        : 'casa_familia';

  return CHILE_CITY_PROFILES.map((city) => {
    const est = calculateCityCostEstimate(city.id, {
      housingProfile,
      lifestyleTier: 'equilibrado',
      healthPlan: 'isapre',
      mobilityMode: city.macroZone === 'grande_santiago' ? 'transporte_publico' : 'misto_apps',
      educationTier: dependents > 0 ? 'subvencionada' : 'publica_gratuita',
      seasonMode: 'media_anual',
      withoutLocalGuarantor: true,
      adults,
      dependentsCount: dependents,
      exchangeRateBrlClp: rate,
      ufRateClp: uf,
    });

    const coord = CITY_MAP_COORDS[city.id];
    const rentClp = city.rentByHousingClp[housingProfile];

    return {
      city,
      ...coord,
      monthlyBrl: est.monthlyBrlTotal,
      monthlyClp: est.monthlyClpTotal,
      monthlyUf: est.monthlyUfTotal,
      arrivalReserveBrl: est.arrivalReserveBrl,
      rentBrl: Math.round(clpToBrl(rentClp, rate)),
    };
  });
}
