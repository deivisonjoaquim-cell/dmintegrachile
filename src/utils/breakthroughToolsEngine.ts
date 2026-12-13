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
  | 'terceiro_pais_sem_antecedentes'
  | 'historico_juridico'
  | 'menor_sem_um_genitor'
  | 'contrato_sem_clausulas'
  | 'sem_plano_cedula_30d'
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
    id: 'terceiro_pais_sem_antecedentes',
    severity: 'alto',
    penaltyPoints: 20,
    estimatedDelayDays: 75,
    titlePt: 'Morou em 3º país (>1 ano nos últimos 5 anos) sem antecedentes de lá',
    titleEs: 'Residió en un tercer país (>1 año en últimos 5 años) sin antecedentes',
    questionPt: 'Morou fora do Brasil por mais de 1 ano nos últimos 5 anos sem providenciar antecedentes desse país?',
    questionEs: '¿Viviste fuera de Brasil más de 1 año en los últimos 5 años sin antecedentes de ese país?',
    legalBasis: 'D.S. Nº 177/2022 · Antecedentes penais dos países de residência recente',
    consequencePt:
      'O SERMIG exige certidão criminal de cada país onde o adulto residiu nos últimos 5 anos, apostilada na origem e traduzida ao espanhol.',
    fixActionPt:
      'Iniciar primeiro a emissão dos antecedentes do 3º país (FBI, Europa etc.), pois podem levar 30 a 90 dias antes de apostilar.',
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
    id: 'sem_plano_cedula_30d',
    severity: 'moderado',
    penaltyPoints: 10,
    estimatedDelayDays: 30,
    titlePt: 'Sem agendamento pós-chegada (PDI + Cédula/RUT em 30 dias)',
    titleEs: 'Sin agenda post-llegada (PDI + Cédula/RUT en 30 días)',
    questionPt: 'Pretende viajar com o Estampado sem planejar o registro PDI e a solicitação da Cédula nos primeiros 30 dias?',
    questionEs: '¿Viajarás con el Estampado sin planear el registro PDI y la Cédula en los primeros 30 días?',
    legalBasis: 'Art. 43, Ley Nº 21.325 (Prazo legal de 30 dias corridos)',
    consequencePt:
      'Perder o prazo de 30 dias após o ingresso para registrar na PDI e solicitar a Cédula (RUT) gera sanção administrativa e atrasa banco/aluguel.',
    fixActionPt:
      'Agendar o atendimento PDI e Registro Civil assim que emitir o Estampado Electrónico, antes mesmo do voo.',
  },
  {
    id: 'sem_revisao_tecnica',
    severity: 'moderado',
    penaltyPoints: 12,
    estimatedDelayDays: 35,
    titlePt: 'Protocolo solo sem monitoramento do prazo de 5 dias úteis',
    titleEs: 'Postulación por cuenta propia sin monitoreo del plazo de 5 días hábiles',
    questionPt: 'Pretende protocolar sozinho sem acompanhamento diário das notificações de subsanación (5 dias úteis)?',
    questionEs: '¿Piensas postular por tu cuenta sin monitoreo diario de subsanaciones (5 días hábiles)?',
    legalBasis: 'Art. 31, Ley Nº 19.880 (Prazo de 5 dias úteis para subsanación)',
    consequencePt:
      'Notificações perdidas no portal SERMIG encerram o processo por desistência tácita após 5 dias úteis sem reembolso.',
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
  /** Optional explicit adult count (1..2). Defaults from household when omitted. */
  adults?: number;
  /** Optional explicit dependent count (0..4). Defaults from household when omitted. */
  dependents?: number;
  lifestyleTier: 'economico' | 'equilibrado' | 'confortavel';
  /** Optional explicit health plan. Defaults to fonasa for economico, isapre otherwise. */
  healthPlan?: 'fonasa' | 'isapre' | 'seguro_viagem';
  /** Optional explicit education tier for dependents. Defaults to subvencionada when dependents > 0. */
  educationTier?: 'publica_gratuita' | 'subvencionada' | 'particular_pagada';
  reserveMonths: number; // 1..6
  airfarePerPersonBrl: number;
  currentSavingsBrl: number;
  monthlySavingsCapacityBrl: number;
  exchangeRateBrlClp?: number;
  ufRateClp?: number;
  usdToClpRate?: number;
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
  adults: number;
  dependents: number;
  peopleCount: number;
  healthPlan: 'fonasa' | 'isapre' | 'seguro_viagem';
  educationTier: 'publica_gratuita' | 'subvencionada' | 'particular_pagada';
  monthlyLivingBrl: number;
  monthlyLivingClp: number;
  monthlyRentBrl: number;
  monthlyRentClp: number;
  monthlyHealthBrl: number;
  monthlySchoolBrl: number;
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
  const usdToClp =
    typeof input.usdToClpRate === 'number' && Number.isFinite(input.usdToClpRate) && input.usdToClpRate > 400
      ? input.usdToClpRate
      : 1023;
  const city = getCityProfile(input.cityId);

  const adults =
    typeof input.adults === 'number'
      ? Math.max(1, Math.min(2, Math.round(input.adults)))
      : input.household === 'solo'
        ? 1
        : 2;
  const dependents =
    typeof input.dependents === 'number'
      ? Math.max(0, Math.min(4, Math.round(input.dependents)))
      : input.household === 'familia'
        ? 1
        : 0;
  const peopleCount = adults + dependents;
  const housingProfile =
    dependents > 0
      ? 'casa_familia'
      : adults >= 2
        ? 'depto_1_2q'
        : 'studio_compacto';

  const healthPlan = input.healthPlan ?? (input.lifestyleTier === 'economico' ? 'fonasa' : 'isapre');
  const educationTier = input.educationTier ?? (dependents > 0 ? 'subvencionada' : 'publica_gratuita');

  const cityEst = calculateCityCostEstimate(city.id, {
    housingProfile,
    lifestyleTier: input.lifestyleTier,
    healthPlan,
    mobilityMode: city.macroZone === 'grande_santiago' ? 'transporte_publico' : 'misto_apps',
    educationTier,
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
  const sermigUsdClp = adults * 90 * usdToClp;
  const rutClp = peopleCount * 4270;
  const apostilleDocsCount = adults + (adults === 2 ? 1 : 0) + dependents;
  const docsAndFeesBrl = Math.round(clpToBrl(sermigUsdClp + rutClp, rate) + apostilleDocsCount * 135);

  // 2. Flights + Travel Insurance (first 30 days)
  const airfareAndInsuranceBrl = Math.round(peopleCount * (airfareUnitBrl + 260));

  // 3. Initial 30-day Temporary Accommodation (Airbnb / Aparthotel while visiting leases & getting RUT)
  const monthlyRentClp = city.rentByHousingClp[housingProfile];
  const monthlyRentBrl = Math.round(clpToBrl(monthlyRentClp, rate));
  const tempHousingClp = Math.round(monthlyRentClp * 1.45);
  const tempHousingBrl = Math.round(clpToBrl(tempHousingClp, rate));

  // 4. Chilean Lease Entry (1st month rent + 1.5x guarantee deposit without local aval + 50% broker commission)
  const leaseEntryClp = Math.round(monthlyRentClp * 3.0);
  const leaseEntryBrl = Math.round(clpToBrl(leaseEntryClp, rate));

  // 5. Safety Living Cushion (N months of real unified monthly living cost)
  const cushionBrl = Math.round(cityEst.monthlyBrlTotal * reserveMonths);

  const healthItem = cityEst.breakdown.find((b) => b.key === 'saude');
  const schoolItem = cityEst.breakdown.find((b) => b.key === 'educacao');
  const monthlyHealthBrl = healthItem ? Math.round(healthItem.brl) : 0;
  const monthlySchoolBrl = schoolItem ? Math.round(schoolItem.brl) : 0;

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
      detail: `${reserveMonths}x custo mensal unificado (${formatBrl(cityEst.monthlyBrlTotal)}/mês)`,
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
      detail:
        dependents > 0
          ? `US$ 90/adulto (${dependents} menor(es) isento(s) Art. 40 Ley 21.325) + RUT + cartórios`
          : 'Referência de taxas governamentais (US$ 90/adulto + RUT) e cartórios',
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
    `• Destino: ${city.shortName} (${adults} adulto(s)${dependents > 0 ? ` + ${dependents} dependente(s)` : ''} · ${healthPlan.toUpperCase()} · colchão de ${reserveMonths} meses)`,
    `• Custo mensal unificado: ${formatBrl(cityEst.monthlyBrlTotal)}/mês`,
    `• Capital Total Estimado: ${formatBrl(totalCapitalBrl)} (≈ ${formatClp(totalCapitalClp)})`,
    `• Prontidão Financeira Atual: ${readinessPercent}% (${readyNow ? 'Pronto para iniciar agora!' : `Faltam ${formatBrl(gapBrl)}`})`,
    'Quero alinhar o melhor momento para protocolar meu visto.',
  ].join('\n');

  return {
    city,
    adults,
    dependents,
    peopleCount,
    healthPlan,
    educationTier,
    monthlyLivingBrl: cityEst.monthlyBrlTotal,
    monthlyLivingClp: cityEst.monthlyClpTotal,
    monthlyRentBrl,
    monthlyRentClp,
    monthlyHealthBrl,
    monthlySchoolBrl,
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
 * 3. MAPA INTERATIVO GEOGRÁFICO DO CHILE (27 CIDADES NAS 16 REGIÕES COM COORDENADAS SVG)
 * ========================================================================== */

export interface ChileMapCityNode {
  city: ChileCityProfile;
  /** X coordinate inside our 370x820 geographic silhouette SVG */
  svgX: number;
  /** Y coordinate inside our 370x820 geographic silhouette SVG (North -> South) */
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
  arica: { svgX: 188, svgY: 28, labelAlign: 'right', distanceNote: 'Voo 2h45 de Santiago · Extremo Norte (XV)' },
  iquique: { svgX: 182, svgY: 60, labelAlign: 'left', distanceNote: 'Voo 2h25 de Santiago · Tarapacá (I)' },
  calama_san_pedro: { svgX: 212, svgY: 90, labelAlign: 'right', distanceNote: 'Voo 2h05 de Santiago · Atacama / Cobre' },
  antofagasta: { svgX: 178, svgY: 116, labelAlign: 'left', distanceNote: 'Voo 2h00 de Santiago · Antofagasta (II)' },
  copiapo: { svgX: 188, svgY: 150, labelAlign: 'right', distanceNote: 'Voo 1h25 de Santiago · Atacama (III)' },
  la_serena: { svgX: 174, svgY: 186, labelAlign: 'left', distanceNote: 'Voo 1h00 ou 5h30 carro · Coquimbo (IV)' },
  vina_valparaiso: { svgX: 166, svgY: 222, labelAlign: 'left', distanceNote: '1h30 de Santiago · Litoral Central (V)' },
  valparaiso_cerros: { svgX: 162, svgY: 250, labelAlign: 'left', distanceNote: '1h35 de Santiago · Porto Histórico (V)' },
  santiago_providencia_las_condes: { svgX: 204, svgY: 234, labelAlign: 'right', distanceNote: 'Zona Leste · Polo Corporativo (RM)' },
  santiago_providencia: { svgX: 196, svgY: 260, labelAlign: 'right', distanceNote: 'Coração de Santiago · Metrô L1/L6 (RM)' },
  santiago_nunoa: { svgX: 198, svgY: 286, labelAlign: 'right', distanceNote: 'Residencial · Metrô L3/L6 (RM)' },
  santiago_centro: { svgX: 184, svgY: 282, labelAlign: 'left', distanceNote: 'Centro · Maior oferta de imóveis (RM)' },
  rancagua_machali: { svgX: 190, svgY: 316, labelAlign: 'right', distanceNote: '1h05 de Santiago · O’Higgins (VI)' },
  talca_curico: { svgX: 182, svgY: 348, labelAlign: 'left', distanceNote: '2h45 de Santiago · Vale do Maule (VII)' },
  chillan: { svgX: 184, svgY: 380, labelAlign: 'right', distanceNote: 'Trem 4h de Santiago · Ñuble (XVI)' },
  concepcion: { svgX: 162, svgY: 410, labelAlign: 'left', distanceNote: 'Voo 1h05 de Santiago · Biobío (VIII)' },
  los_angeles: { svgX: 186, svgY: 434, labelAlign: 'right', distanceNote: '1h30 de Concepción · Biobío (VIII)' },
  temuco_pucon: { svgX: 178, svgY: 468, labelAlign: 'left', distanceNote: 'Voo 1h20 · Capital da Araucanía (IX)' },
  pucon_villarrica: { svgX: 202, svgY: 494, labelAlign: 'right', distanceNote: '1h20 de Temuco · Lago & Vulcão (IX)' },
  valdivia: { svgX: 168, svgY: 526, labelAlign: 'left', distanceNote: 'Voo 1h30 · Rios & Universidades (XIV)' },
  osorno: { svgX: 180, svgY: 556, labelAlign: 'right', distanceNote: 'Voo 1h35 · Polo Agro & Lagos (X)' },
  puerto_montt: { svgX: 174, svgY: 586, labelAlign: 'left', distanceNote: 'Voo 1h45 · Capital de Los Lagos (X)' },
  puerto_varas: { svgX: 188, svgY: 588, labelAlign: 'right', distanceNote: 'Voo 1h45 · Lago Llanquihue (X)' },
  castro_chiloe: { svgX: 156, svgY: 626, labelAlign: 'left', distanceNote: 'Voo 1h55 ou balsa · Ilha de Chiloé (X)' },
  coyhaique: { svgX: 178, svgY: 678, labelAlign: 'right', distanceNote: 'Voo 2h25 (Balmaceda) · Aysén (XI)' },
  puerto_natales: { svgX: 168, svgY: 736, labelAlign: 'left', distanceNote: 'Voo 3h10 · Torres del Paine (XII)' },
  punta_arenas: { svgX: 186, svgY: 780, labelAlign: 'right', distanceNote: 'Voo 3h25 · Patagônia & Zona Franca (XII)' },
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
