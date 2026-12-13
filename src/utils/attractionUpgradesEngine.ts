import type { CurrencyCode, PartnerCategory, PartnerPublic } from '../types/domain';
import type { SiteLocale } from './i18n';

// =============================================================================
// 1. Simulador de Potencial de Parceria B2B (Receita, CAC Zero & Jornada)
// =============================================================================
export interface PartnerVerticalBenchmark {
  category: PartnerCategory;
  defaultTicketBrl: number;
  defaultMonthlyLeads: number;
  conversionRatePct: number;
  defaultCurrency: CurrencyCode;
  journeyStagePt: string;
  journeyStageEs: string;
  clientProfilePt: string;
  clientProfileEs: string;
  differentiatorPt: string;
  differentiatorEs: string;
}

export const PARTNER_VERTICAL_BENCHMARKS: PartnerVerticalBenchmark[] = [
  {
    category: 'Imobiliária',
    defaultTicketBrl: 3800,
    defaultMonthlyLeads: 6,
    conversionRatePct: 35,
    defaultCurrency: 'CLP',
    journeyStagePt: 'Pré-embarque e primeiros 30 dias em Santiago / V Região',
    journeyStageEs: 'Pre-embarque y primeros 30 días en Santiago / V Región',
    clientProfilePt: 'Famílias e executivos com visto aprovado buscando aluguel anual ou compra.',
    clientProfileEs: 'Familias y ejecutivos con visa aprobada buscando arriendo anual o compra.',
    differentiatorPt: 'Indicação quente com comprovante de renda e plano migratório organizado.',
    differentiatorEs: 'Derivación calificada con respaldo de ingresos y plan migratorio organizado.',
  },
  {
    category: 'Contabilidade / Abertura Empresa',
    defaultTicketBrl: 1900,
    defaultMonthlyLeads: 8,
    conversionRatePct: 42,
    defaultCurrency: 'CLP',
    journeyStagePt: 'Saída Definitiva no Brasil, abertura de SpA e rotina SII no Chile',
    journeyStageEs: 'Salida Definitiva en Brasil, apertura de SpA y cumplimiento SII en Chile',
    clientProfilePt: 'Profissionais remotos, sócios de SpA e famílias com renda binacional.',
    clientProfileEs: 'Profesionales remotos, socios SpA y familias con ingresos binacionales.',
    differentiatorPt: 'Receita recorrente mensal (honorários SII + declaração anual Operación Renta).',
    differentiatorEs: 'Ingresos recurrentes mensuales (honorarios SII + Operación Renta anual).',
  },
  {
    category: 'Tradutor Juramentado',
    defaultTicketBrl: 950,
    defaultMonthlyLeads: 12,
    conversionRatePct: 55,
    defaultCurrency: 'BRL',
    journeyStagePt: 'Etapa documental obrigatória antes do protocolo no SERMIG',
    journeyStageEs: 'Etapa documental obligatoria antes del protocolo ante SERMIG',
    clientProfilePt: 'Titulares e dependentes com certidões civis, diplomas e contratos.',
    clientProfileEs: 'Titulares y dependientes con actas civiles, títulos y contratos.',
    differentiatorPt: 'Alta taxa de fechamento por demanda imediata com prazo de validade definido.',
    differentiatorEs: 'Alta tasa de cierre por demanda inmediata con plazos de vigencia definidos.',
  },
  {
    category: 'Recrutamento / RH',
    defaultTicketBrl: 2400,
    defaultMonthlyLeads: 7,
    conversionRatePct: 38,
    defaultCurrency: 'CLP',
    journeyStagePt: 'Preparação pré-RUT e inserção no mercado chileno',
    journeyStageEs: 'Preparación pre-RUT e inserción laboral en el mercado chileno',
    clientProfilePt: 'Profissionais de TI, engenharia, finanças e gestão bilíngues.',
    clientProfileEs: 'Profesionales de TI, ingeniería, finanzas y gestión bilingües.',
    differentiatorPt: 'Candidatos já em regularização migratória pronta para contratação legal.',
    differentiatorEs: 'Candidatos en regularización migratoria listos para contratación formal.',
  },
  {
    category: 'Escritório de Advocacia',
    defaultTicketBrl: 3200,
    defaultMonthlyLeads: 5,
    conversionRatePct: 40,
    defaultCurrency: 'CLP',
    journeyStagePt: 'Estruturação societária, contratos comerciais e recursos complexos',
    journeyStageEs: 'Estructuración societaria, contratos comerciales y causas complejas',
    clientProfilePt: 'Investidores, empresários e casos de direito civil/trabalhista binacional.',
    clientProfileEs: 'Inversionistas, empresarios y casos civiles o laborales binacionales.',
    differentiatorPt: 'Casos com escopo técnico já triado pela consultoria migratória.',
    differentiatorEs: 'Casos con alcance técnico previamente filtrado por la consultoría migratoria.',
  },
  {
    category: 'Seguradora / Saúde',
    defaultTicketBrl: 1400,
    defaultMonthlyLeads: 9,
    conversionRatePct: 45,
    defaultCurrency: 'CLP',
    journeyStagePt: 'Embarque (seguro viagem) e adesão Isapre / seguro complementar de saúde',
    journeyStageEs: 'Embarque (seguro de viaje) y afiliación Isapre / seguro complementario',
    clientProfilePt: 'Famílias com filhos, aposentados e profissionais em relocation.',
    clientProfileEs: 'Familias con hijos, jubilados y profesionales en traslado.',
    differentiatorPt: 'Carteira com renovação anual e expansão natural para automóvel e residência.',
    differentiatorEs: 'Cartera con renovación anual y expansión natural hacia auto y hogar.',
  },
  {
    category: 'Cartório / Apostilamento',
    defaultTicketBrl: 1100,
    defaultMonthlyLeads: 11,
    conversionRatePct: 58,
    defaultCurrency: 'BRL',
    journeyStagePt: 'Emissão de 2ª via de certidões e Apostila de Haia antes do protocolo SERMIG',
    journeyStageEs: 'Emisión de actas actualizadas y Apostilla de La Haya antes del protocolo SERMIG',
    clientProfilePt: 'Titulares e famílias organizando dossiê documental completo no Brasil.',
    clientProfileEs: 'Titulares y familias organizando su expediente documental completo en Brasil.',
    differentiatorPt: 'Demanda recorrente com envio em lote para famílias inteiras.',
    differentiatorEs: 'Demanda recurrente con solicitudes por lote para familias completas.',
  },
  {
    category: 'Escola / Universidade',
    defaultTicketBrl: 1800,
    defaultMonthlyLeads: 8,
    conversionRatePct: 44,
    defaultCurrency: 'CLP',
    journeyStagePt: 'Preparação linguística no Brasil e matrícula escolar/acadêmica no Chile',
    journeyStageEs: 'Preparación idiomática en Brasil y matrícula escolar o académica en Chile',
    clientProfilePt: 'Estudantes internacionais e famílias com filhos em idade escolar.',
    clientProfileEs: 'Estudiantes internacionales y familias con hijos en edad escolar.',
    differentiatorPt: 'Matrículas anuais com forte indicação orgânica entre famílias brasileiras.',
    differentiatorEs: 'Matrículas anuales con recomendación orgánica entre familias brasileñas.',
  },
];

export interface PartnerRoiInput {
  category: PartnerCategory;
  averageTicketBrl: number;
  monthlyReferralsCapacity: number;
  brlToClp: number;
}

export interface PartnerRoiResult {
  benchmark: PartnerVerticalBenchmark;
  estimatedMonthlyClients: number;
  estimatedMonthlyRevenueBrl: number;
  estimatedAnnualRevenueBrl: number;
  estimatedMonthlyRevenueClp: number;
  estimatedAnnualRevenueClp: number;
  fixedMonthlyFeeBrl: number;
  estimatedSavedAdsBudgetAnnualBrl: number;
}

export function getPartnerBenchmark(category: PartnerCategory): PartnerVerticalBenchmark {
  return (
    PARTNER_VERTICAL_BENCHMARKS.find((b) => b.category === category) ||
    PARTNER_VERTICAL_BENCHMARKS[0]
  );
}

export function calculatePartnerPartnershipRoi(input: PartnerRoiInput): PartnerRoiResult {
  const benchmark = getPartnerBenchmark(input.category);
  const safeTicket = Math.max(200, Math.min(100_000, Number(input.averageTicketBrl) || benchmark.defaultTicketBrl));
  const safeCapacity = Math.max(1, Math.min(30, Math.round(Number(input.monthlyReferralsCapacity) || benchmark.defaultMonthlyLeads)));
  const safeRate = input.brlToClp > 50 ? input.brlToClp : 180.05;

  const estimatedMonthlyClients = Math.max(
    1,
    Math.round((safeCapacity * benchmark.conversionRatePct) / 100 * 10) / 10,
  );
  const estimatedMonthlyRevenueBrl = Math.round(estimatedMonthlyClients * safeTicket);
  const estimatedAnnualRevenueBrl = estimatedMonthlyRevenueBrl * 12;
  const estimatedMonthlyRevenueClp = Math.round(estimatedMonthlyRevenueBrl * safeRate);
  const estimatedAnnualRevenueClp = estimatedMonthlyRevenueClp * 12;
  // Economia média estimada em anúncios pagos (R$ 180 por lead qualificado no segmento internacional)
  const estimatedSavedAdsBudgetAnnualBrl = Math.round(safeCapacity * 180 * 12);

  return {
    benchmark,
    estimatedMonthlyClients,
    estimatedMonthlyRevenueBrl,
    estimatedAnnualRevenueBrl,
    estimatedMonthlyRevenueClp,
    estimatedAnnualRevenueClp,
    fixedMonthlyFeeBrl: 0,
    estimatedSavedAdsBudgetAnnualBrl,
  };
}

// =============================================================================
// 2. Recomendador Interativo de Modalidade de Assessoria (Home B2C)
// =============================================================================
export interface ConsultancyDecisionInput {
  hasFamilyOrDependents: boolean;
  tightDeadlineUnder90Days: boolean;
  prefersDelegationOverDiy: boolean;
  hasComplexIncomeOrPriorRefusal: boolean;
}

export type RecommendedConsultancyTier = 'diagnostico_gratuito' | 'orientativa' | 'completa';

export interface ConsultancyDecisionResult {
  recommendedTier: RecommendedConsultancyTier;
  confidenceLabelPt: string;
  confidenceLabelEs: string;
  headlinePt: string;
  headlineEs: string;
  rationalePt: string;
  rationaleEs: string;
  estimatedHoursSaved: number;
  diySubsanacionRiskPt: string;
  diySubsanacionRiskEs: string;
}

export function recommendConsultancyModality(
  input: ConsultancyDecisionInput,
): ConsultancyDecisionResult {
  let score = 0;
  if (input.hasFamilyOrDependents) score += 2;
  if (input.tightDeadlineUnder90Days) score += 2;
  if (input.prefersDelegationOverDiy) score += 3;
  if (input.hasComplexIncomeOrPriorRefusal) score += 3;

  if (score >= 4) {
    return {
      recommendedTier: 'completa',
      confidenceLabelPt: 'Alta aderência · Consultoria Completa',
      confidenceLabelEs: 'Alta afinidad · Consultoría Completa',
      headlinePt: 'Consultoria Completa (Gestão integral do visto até o RUT)',
      headlineEs: 'Consultoría Completa (Gestión integral desde la visa hasta el RUT)',
      rationalePt:
        'Para o seu cenário, delegar a conferência documental, o protocolo no SERMIG e o acompanhamento de cada despacho reduz drasticamente o risco de atrasos e exigências de subsanación.',
      rationaleEs:
        'Para tu escenario, delegar la revisión documental, el protocolo en SERMIG y el seguimiento de cada etapa reduce drásticamente el riesgo de retrasos y subsanaciones.',
      estimatedHoursSaved: input.hasFamilyOrDependents ? 48 : 34,
      diySubsanacionRiskPt: 'Alto se feito sem conferência técnica',
      diySubsanacionRiskEs: 'Alto si se tramita sin revisión técnica',
    };
  }

  if (score >= 2) {
    return {
      recommendedTier: 'orientativa',
      confidenceLabelPt: 'Equilíbrio ideal · Consultoria Orientativa',
      confidenceLabelEs: 'Equilibrio ideal · Consultoría Orientativa',
      headlinePt: 'Consultoria Orientativa (Você protocola com revisão e roteiro técnico)',
      headlineEs: 'Consultoría Orientativa (Tú protocolas con revisión y hoja de ruta técnica)',
      rationalePt:
        'Você ganha checklist personalizado, auditoria dos documentos antes do envio e orientação passo a passo para protocolar com segurança mantendo investimento mais enxuto.',
      rationaleEs:
        'Obtienes checklist personalizado, auditoría previa de documentos y guía paso a paso para protocolar con seguridad optimizando tu inversión.',
      estimatedHoursSaved: 22,
      diySubsanacionRiskPt: 'Moderado se feito sem auditoria prévia',
      diySubsanacionRiskEs: 'Moderado si se tramita sin auditoría previa',
    };
  }

  return {
    recommendedTier: 'diagnostico_gratuito',
    confidenceLabelPt: 'Primeiro passo ideal · Diagnóstico Gratuito',
    confidenceLabelEs: 'Primer paso ideal · Diagnóstico Gratuito',
    headlinePt: 'Comece pelo Diagnóstico Migratório Gratuito (2 minutos)',
    headlineEs: 'Comienza con el Diagnóstico Migratorio Gratuito (2 minutos)',
    rationalePt:
      'Como seu perfil é direto e você tem folga de prazo, o diagnóstico gratuito já identifica sua subcategoria ideal na Ley 21.325 e mostra se vale contratar revisão pontual depois.',
    rationaleEs:
      'Como tu perfil es directo y tienes margen de tiempo, el diagnóstico gratuito identifica tu subcategoría ideal bajo la Ley 21.325 antes de decidir el siguiente paso.',
    estimatedHoursSaved: 10,
    diySubsanacionRiskPt: 'Baixo a moderado com planejamento antecipado',
    diySubsanacionRiskEs: 'Bajo a moderado con planificación anticipada',
  };
}

// =============================================================================
// 3. Mensagem VIP de Apresentação Multi-Parceiro (Diretório de Parceiros)
// =============================================================================
export function buildVipMultiPartnerIntroMessage(
  partners: Pick<PartnerPublic, 'nome' | 'categoria' | 'cidadeRegiao' | 'pais'>[],
  locale: SiteLocale = 'pt-BR',
): string {
  const safeList = partners.slice(0, 8);
  if (safeList.length === 0) {
    return locale === 'es-CL'
      ? '¡Hola! Estoy planificando mi mudanza a Chile y me gustaría recibir recomendaciones de aliados acreditados de D&M Integra Chile.'
      : 'Olá! Estou planejando minha mudança para o Chile e gostaria de receber recomendações de parceiros credenciados da D&M Integra Chile.';
  }

  const lines = safeList.map(
    (p, idx) =>
      `${idx + 1}. ${p.nome} (${p.categoria}${p.cidadeRegiao ? ` · ${p.cidadeRegiao}` : ''})`,
  );

  if (locale === 'es-CL') {
    return [
      '¡Hola equipo de D&M Integra Chile! Seleccioné estos aliados acreditados en su directorio y me gustaría recibir una presentación directa (VIP):',
      '',
      ...lines,
      '',
      '¿Podrían ayudarme a conectar con ellos dentro del cronograma de mi mudanza?',
    ].join('\n');
  }

  return [
    'Olá equipe D&M Integra Chile! Montei minha lista de parceiros credenciados no site e gostaria de uma apresentação direta (VIP):',
    '',
    ...lines,
    '',
    'Podem me ajudar a conectar com eles dentro do cronograma da minha mudança para o Chile?',
  ].join('\n');
}
