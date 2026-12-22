import type {
  Case,
  CaseDocument,
  Client,
  Lead,
  Partner,
  PartnerCategory,
  PartnerProposal,
} from '../types/domain';
import { pickLocaleCopy, type SiteLocale } from './i18n';
import { calcularTermometroDocumentos } from './caseMetrics';
import {
  isPartnerPublishedPublicly,
  matchesPartnerMacroGroup,
  type PartnerMacroGroupId,
} from './partnerHelpers';
import { normalizePartnerProposalStatus } from './partnerAdminMetrics';
import { computeLeadSlaAlerts } from './strategicUpgradesEngine';

/* ============================================================================
 * 1. SMART VISITOR CONCIERGE ("POR ONDE COMEÇAR?")
 * ========================================================================== */

export type VisitorPersonaId = 'mudar_chile' | 'ja_no_chile' | 'empresa_parceira' | 'ja_cliente';

export type VisitorFocusId =
  | 'escolher_visto'
  | 'calcular_custos'
  | 'planejar_datas'
  | 'buscar_parceiros'
  | 'regularizar_rut'
  | 'residencia_definitiva'
  | 'ser_parceiro'
  | 'simular_roi_b2b'
  | 'acompanhar_processo'
  | 'enviar_documentos';

export interface ConciergeRecommendation {
  title: string;
  summary: string;
  estimatedTime: string;
  primaryAction: { label: string; path: string };
  secondaryActions: Array<{ label: string; path: string }>;
  whatsappText: string;
}

export function getFocusOptionsForPersona(
  persona: VisitorPersonaId,
  locale: SiteLocale = 'pt-BR',
): Array<{ id: VisitorFocusId; label: string }> {
  const tx = (pt: string, es: string, en: string) =>
    pickLocaleCopy(locale, { 'pt-BR': pt, 'es-CL': es, 'en-US': en, 'fr-FR': en, 'it-IT': en });
  switch (persona) {
    case 'mudar_chile':
      return [
        {
          id: 'escolher_visto',
          label: tx(
            'Descobrir qual visto se encaixa no meu perfil',
            'Descubrir qué visa aplica a mi perfil',
            'Find which visa fits my profile',
          ),
        },
        {
          id: 'calcular_custos',
          label: tx(
            'Calcular quanto custa morar no Chile',
            'Calcular cuánto cuesta vivir en Chile',
            'Estimate cost of living in Chile',
          ),
        },
        {
          id: 'planejar_datas',
          label: tx(
            'Planejar datas e documentos da mudança',
            'Definir fechas y documentos de viaje',
            'Plan relocation dates & documents',
          ),
        },
        {
          id: 'buscar_parceiros',
          label: tx(
            'Encontrar moradia, RH ou tradutor',
            'Buscar vivienda, RR.HH. o traducción',
            'Find housing, HR, or translation partners',
          ),
        },
      ];
    case 'ja_no_chile':
      return [
        {
          id: 'regularizar_rut',
          label: tx(
            'Regularizar meu visto ou tirar o RUT',
            'Regularizar mi visa o sacar RUT',
            'Regularize my visa or get my RUT',
          ),
        },
        {
          id: 'residencia_definitiva',
          label: tx(
            'Ver quando posso pedir Residência Definitiva',
            'Ver cuándo puedo pedir Residencia Definitiva',
            'Check Permanent Residency eligibility window',
          ),
        },
        {
          id: 'buscar_parceiros',
          label: tx(
            'Falar com contadores, RH ou imobiliárias',
            'Conectar con contadores, RR.HH. o vivienda',
            'Connect with accountants, HR, or housing',
          ),
        },
      ];
    case 'empresa_parceira':
      return [
        {
          id: 'ser_parceiro',
          label: tx(
            'Cadastrar minha empresa na rede oficial',
            'Postular mi empresa a la red oficial',
            'Apply to join the partner network',
          ),
        },
        {
          id: 'simular_roi_b2b',
          label: tx(
            'Simular potencial de indicações e retorno',
            'Simular potencial de clientes derivados',
            'Estimate referral volume & ROI',
          ),
        },
      ];
    case 'ja_cliente':
      return [
        {
          id: 'acompanhar_processo',
          label: tx(
            'Acompanhar o andamento do meu processo',
            'Ver el estado actual de mi proceso',
            'Track my active application status',
          ),
        },
        {
          id: 'enviar_documentos',
          label: tx(
            'Enviar documentos ou assinar contrato',
            'Subir documentos o firmar contrato',
            'Upload documents or sign contract',
          ),
        },
        {
          id: 'buscar_parceiros',
          label: tx(
            'Ver parceiros verificados para minha chegada',
            'Ver aliados recomendados para mi llegada',
            'Browse vetted partners for my arrival',
          ),
        },
      ];
  }
}

export function resolveVisitorJourneyRecommendation(
  persona: VisitorPersonaId,
  focus: VisitorFocusId,
  locale: SiteLocale = 'pt-BR',
): ConciergeRecommendation {
  const tx = (pt: string, es: string, en: string) =>
    pickLocaleCopy(locale, { 'pt-BR': pt, 'es-CL': es, 'en-US': en, 'fr-FR': en, 'it-IT': en });

  if (persona === 'empresa_parceira') {
    if (focus === 'simular_roi_b2b') {
      return {
        title: tx(
          'Projete seu retorno como parceiro D&M sem mensalidade fixa',
          'Proyecta tus ingresos como aliado D&M sin cuota mensual',
          'Project your returns as a D&M partner with no monthly fee',
        ),
        summary: tx(
          'Use o simulador B2B para estimar indicações mensais em R$ e CLP e já pré-preencher sua candidatura sigilosa.',
          'Usa nuestro simulador B2B para estimar derivaciones mensuales en BRL y CLP y luego envía tu postulación confidencial.',
          'Use our B2B simulator to estimate monthly referrals in BRL and CLP and pre-fill your confidential application.',
        ),
        estimatedTime: '2 min',
        primaryAction: {
          label: tx(
            'Abrir Área de Parceiros B2B',
            'Ir al Programa de Aliados',
            'Open B2B Partner Program',
          ),
          path: '/seja-parceiro',
        },
        secondaryActions: [
          {
            label: tx(
              'Ver parceiros já credenciados',
              'Ver aliados actuales',
              'View vetted partners',
            ),
            path: '/parceiros',
          },
          {
            label: tx('Conhecer a D&M', 'Conocer D&M', 'About D&M'),
            path: '/quem-somos',
          },
        ],
        whatsappText: tx(
          'Olá! Represento uma empresa interessada em entender o volume de indicações e me candidatar à rede de parceiros da D&M Integra Chile.',
          '¡Hola! Represento una empresa interesada en estimar volumen de derivaciones y postular a la red B2B de D&M Integra Chile.',
          'Hello! I represent a company interested in estimating referral volume and applying to the D&M Integra Chile B2B partner network.',
        ),
      };
    }
    return {
      title: tx(
        'Cadastre sua empresa em 2 minutos com condições em sigilo',
        'Postula tu empresa en 2 minutos con condiciones en reserva',
        'Apply with your company in 2 minutes under confidential terms',
      ),
      summary: tx(
        'Não concorremos com o seu negócio: cuidamos apenas do Visto SERMIG e RUT e encaminhamos clientes prontos para contratar.',
        'No competimos con tu negocio: gestionamos solo Visa SERMIG y RUT y derivamos clientes listos para contratar tus servicios.',
        'We do not compete with your business: we handle only SERMIG Visa and RUT and refer clients ready to hire your services.',
      ),
      estimatedTime: '2 min',
      primaryAction: {
        label: tx('Quero ser Parceiro', 'Postular mi Empresa', 'Become a Partner'),
        path: '/seja-parceiro',
      },
      secondaryActions: [
        {
          label: tx(
            'Ver vitrine de parceiros',
            'Explorar la vitrina actual',
            'Browse partner directory',
          ),
          path: '/parceiros',
        },
      ],
      whatsappText: tx(
        'Olá! Quero cadastrar minha empresa para ser parceira oficial da D&M Integra Chile.',
        '¡Hola! Quiero postular mi empresa para ser aliado oficial de D&M Integra Chile.',
        'Hello! I would like to apply for my company to become an official D&M Integra Chile partner.',
      ),
    };
  }

  if (persona === 'ja_cliente') {
    if (focus === 'buscar_parceiros') {
      return {
        title: tx(
          'Monte sua rede de apoio com parceiros verificados',
          'Arma tu red de apoyo con aliados verificados',
          'Build your support network with vetted partners',
        ),
        summary: tx(
          'Salve seus parceiros favoritos em moradia, RH ou contabilidade e peça uma apresentação VIP em uma única mensagem.',
          'Guarda tus aliados favoritos en vivienda, RR.HH. o contabilidad y pide una presentación VIP en un solo mensaje.',
          'Save your preferred partners for housing, HR, or accounting and request a warm introduction in one message.',
        ),
        estimatedTime: '2 min',
        primaryAction: {
          label: tx(
            'Explorar Parceiros Credenciados',
            'Explorar Aliados Verificados',
            'Explore Vetted Partners',
          ),
          path: '/parceiros',
        },
        secondaryActions: [
          {
            label: tx(
              'Voltar ao Portal do Cliente',
              'Abrir mi Portal',
              'Open Client Portal',
            ),
            path: '/acompanhar',
          },
        ],
        whatsappText: tx(
          'Olá! Já sou cliente D&M e gostaria de uma indicação de parceiros credenciados para a minha etapa atual.',
          '¡Hola! Soy cliente D&M y me gustaría una recomendación de aliados acreditados para mi etapa actual.',
          'Hello! I am a D&M client and would like a referral to vetted partners for my current stage.',
        ),
      };
    }
    return {
      title: tx(
        'Acesse direto o seu Portal do Cliente',
        'Accede directamente a tu Portal del Cliente',
        'Go straight to your Client Portal',
      ),
      summary: tx(
        'Veja o avanço das etapas do visto, envie documentos pelo checklist, assine contratos e fale com seu consultor.',
        'Consulta tu avance en las 15 etapas, verifica documentos pendientes, firma contratos y chatea con tu consultor.',
        'Check your progress across all 15 milestones, upload pending documents, sign contracts, and message your advisor.',
      ),
      estimatedTime: tx('Acesso imediato', 'Acceso inmediato', 'Instant access'),
      primaryAction: {
        label: tx(
          'Entrar no Portal do Cliente',
          'Entrar al Portal del Cliente',
          'Open Client Portal',
        ),
        path: '/acompanhar',
      },
      secondaryActions: [
        {
          label: tx(
            'Abrir ferramentas gratuitas',
            'Ver herramientas de apoyo',
            'Open free tools',
          ),
          path: '/ferramentas',
        },
        {
          label: tx(
            'Ver parceiros verificados',
            'Buscar aliados',
            'Browse vetted partners',
          ),
          path: '/parceiros',
        },
      ],
      whatsappText: tx(
        'Olá! Já sou cliente da D&M Integra Chile e preciso de apoio rápido no meu Portal do Cliente.',
        '¡Hola! Ya soy cliente de D&M Integra Chile y necesito apoyo rápido en mi Portal del Cliente.',
        'Hello! I am already a D&M Integra Chile client and need quick help in my Client Portal.',
      ),
    };
  }

  if (focus === 'calcular_custos') {
    return {
      title: tx(
        'Simule seu custo de vida real no Chile em R$, CLP e UF',
        'Simula tu costo de vida real en Chile (BRL, CLP y UF)',
        'Simulate your real cost of living in Chile (BRL, CLP & UF)',
      ),
      summary: tx(
        'Compare 27 cidades chilenas nas 16 regiões, estime o orçamento familiar com moradia e saúde e veja seu poder de compra em tempo real.',
        'Compara 27 ciudades chilenas en las 16 regiones, estima presupuesto familiar con vivienda, Isapre/Fonasa y valida tu poder adquisitivo.',
        'Compare 27 Chilean cities across all 16 regions, estimate household housing and health budgets, and check live purchasing power.',
      ),
      estimatedTime: '3 min',
      primaryAction: {
        label: tx(
          'Abrir Calculadoras Gratuitas',
          'Abrir Calculadora de Costos',
          'Open Cost Calculators',
        ),
        path: '/ferramentas',
      },
      secondaryActions: [
        {
          label: tx(
            'Fazer Diagnóstico de Visto',
            'Hacer Diagnóstico de Visa',
            'Start Visa Diagnostic',
          ),
          path: '/diagnostico',
        },
        {
          label: tx(
            'Ver imobiliárias parceiras',
            'Ver aliados de vivienda',
            'View housing partners',
          ),
          path: '/parceiros',
        },
      ],
      whatsappText: tx(
        'Olá! Estou planejando meu orçamento para morar no Chile e quero uma orientação sobre visto e custos.',
        '¡Hola! Estuve revisando el costo de vida en Chile y quiero orientación para planear mi traslado.',
        'Hello! I have been reviewing the cost of living in Chile and would like guidance on planning my visa and budget.',
      ),
    };
  }

  if (focus === 'planejar_datas' || focus === 'residencia_definitiva') {
    return {
      title:
        focus === 'residencia_definitiva'
          ? tx(
              'Calcule sua janela exata para Residência Definitiva',
              'Calcula tu ventana legal para Residencia Definitiva',
              'Calculate your Permanent Residency filing window',
            )
          : tx(
              'Monte seu cronograma reverso e guia de cartório',
              'Arma tu cronograma inverso y checklist de cartório',
              'Build your reverse filing timeline & notary checklist',
            ),
      summary:
        focus === 'residencia_definitiva'
          ? tx(
              'Verifique os meses exigidos, limite de ausências do país e a janela legal de 90 a 10 dias no portal SERMIG.',
              'Verifica los días de residencia requeridos, el límite de ausencias y la ventana de 90 a 10 días ante SERMIG.',
              'Check required residency duration, absence limits, and the 90-to-10-day filing window on SERMIG.',
            )
          : tx(
              'Descubra exatamente quando emitir antecedentes (validade de 60 dias), apostilar e protocolar seu visto sem atrasos.',
              'Descubre exactamente cuándo pedir antecedentes (60 días de vigencia), apostillar y protocolar tu visa sin atrasos.',
              'See exactly when to issue background checks (60-day validity), apostille documents, and file without delays.',
            ),
      estimatedTime: '2 min',
      primaryAction: {
        label: tx(
          'Abrir Ferramentas de Prazos',
          'Abrir Herramientas de Plazos',
          'Open Timeline Tools',
        ),
        path: '/ferramentas',
      },
      secondaryActions: [
        {
          label: tx(
            'Fazer Diagnóstico Gratuito',
            'Hacer Diagnóstico completo',
            'Start Free Diagnostic',
          ),
          path: '/diagnostico',
        },
      ],
      whatsappText: tx(
        'Olá! Quero revisar datas e prazos legais para o meu visto ou residência no Chile.',
        '¡Hola! Necesito revisar fechas y plazos legales para mi visa o residencia en Chile.',
        'Hello! I need to review dates and legal deadlines for my visa or residency in Chile.',
      ),
    };
  }

  if (focus === 'buscar_parceiros') {
    return {
      title: tx(
        'Fale direto com especialistas verificados no Chile e no Brasil',
        'Conecta directo con especialistas verificados en Chile y Brasil',
        'Connect directly with vetted specialists in Chile & Brazil',
      ),
      summary: tx(
        'Filtre por área ou mapa interativo, compare opções lado a lado e peça apresentação VIP sem custo extra.',
        'Filtra por área o mapa interactivo, compara opciones lado a lado y solicita presentación directa sin costo extra.',
        'Filter by service area or interactive map, compare options side by side, and request a direct intro at no extra cost.',
      ),
      estimatedTime: '2 min',
      primaryAction: {
        label: tx(
          'Buscar Parceiros Credenciados',
          'Buscar Aliados Acreditados',
          'Find Vetted Partners',
        ),
        path: '/parceiros',
      },
      secondaryActions: [
        {
          label: tx(
            'Descobrir parceiro ideal (IA)',
            '¿Qué aliado necesito? (IA)',
            'Match my partner need (AI)',
          ),
          path: '/parceiros?secao=sinergia',
        },
        {
          label: tx(
            'Fazer Diagnóstico de Visto',
            'Hacer Diagnóstico de Visa',
            'Start Visa Diagnostic',
          ),
          path: '/diagnostico',
        },
      ],
      whatsappText: tx(
        'Olá! Busco indicação de parceiros verificados no Chile para moradia, RH, tradução ou contabilidade.',
        '¡Hola! Busco recomendación de aliados verificados en Chile para vivienda, RR.HH., traducción o contabilidad.',
        'Hello! I am looking for vetted partner referrals in Chile for housing, HR, translations, or accounting.',
      ),
    };
  }

  // Default: escolher_visto / regularizar_rut
  return {
    title:
      focus === 'regularizar_rut'
        ? tx(
            'Regularize seu visto e RUT começando pelo diagnóstico gratuito',
            'Regulariza tu situación y RUT con diagnóstico gratuito',
            'Regularize your visa and RUT starting with a free diagnostic',
          )
        : tx(
            'Descubra em 2 minutos o visto ideal para morar no Chile',
            'Descubre en 2 minutos la visa ideal para tu traslado a Chile',
            'Find your ideal visa to move to Chile in 2 minutes',
          ),
    summary: tx(
      'Responda poucas perguntas objetivas e receba a rota recomendada pela Lei 21.325, checklist documental e taxas estimadas.',
      'Responde 5 preguntas objetivas y recibe tu ruta recomendada según la Ley 21.325, checklist documental y tasas estimadas.',
      'Answer a few quick questions to get your recommended Law 21.325 pathway, document checklist, and estimated fees.',
    ),
    estimatedTime: '2 min',
    primaryAction: {
      label: tx(
        'Fazer Diagnóstico Gratuito',
        'Iniciar Diagnóstico Gratuito',
        'Start Free Diagnostic',
      ),
      path: '/diagnostico',
    },
    secondaryActions: [
      {
        label: tx(
          'Explorar 9 ferramentas gratuitas',
          'Ver 9 herramientas gratuitas',
          'Explore 9 free tools',
        ),
        path: '/ferramentas',
      },
      {
        label: tx(
          'Assistir vídeos explicativos',
          'Ver videos explicativos',
          'Watch video guides',
        ),
        path: '/videos',
      },
    ],
    whatsappText: tx(
      'Olá! Quero descobrir qual o melhor visto para morar ou regularizar minha situação no Chile.',
      '¡Hola! Quiero descubrir la mejor visa para vivir o regularizar mi situación en Chile.',
      'Hello! I would like to find the best visa to move to or regularize my status in Chile.',
    ),
  };
}

/* ============================================================================
 * 2. CLIENT PORTAL SMART FORECAST & STAGE-AWARE PARTNER RECOMMENDATION
 * ========================================================================== */

export interface ClientSmartForecast {
  estimatedDaysToProtocol: number;
  readinessLabel: string;
  stageAdvice: string;
  recommendedPartnerMacro: PartnerMacroGroupId;
  recommendedPartnerTitle: string;
  recommendedPartnerReason: string;
  shareableFamilySummary: string;
}

export function computeClientSmartForecast(params: {
  clientName: string;
  visaLabel: string;
  pipelineStage: number;
  pipelineTotal: number;
  statusSermig: string;
  approvedDocsCount: number;
  mandatoryDocsCount: number;
  reprovedDocsCount: number;
  unsignedDocsCount: number;
  nextMilestoneLabel: string;
}): ClientSmartForecast {
  const remainingDocs = Math.max(0, params.mandatoryDocsCount - params.approvedDocsCount);
  const estimatedDaysToProtocol =
    remainingDocs === 0 && params.reprovedDocsCount === 0 && params.unsignedDocsCount === 0
      ? 0
      : remainingDocs * 3 + params.reprovedDocsCount * 2 + params.unsignedDocsCount * 1;

  const isAlreadyFiled =
    params.pipelineStage >= 9 ||
    (params.statusSermig &&
      params.statusSermig !== 'Não protocolado' &&
      params.statusSermig !== 'Em preparação');

  const readinessLabel = isAlreadyFiled
    ? `Processo protocolado (${params.statusSermig})`
    : estimatedDaysToProtocol === 0
      ? 'Dossiê pronto para revisão final e protocolo SERMIG'
      : `Estimativa de ~${estimatedDaysToProtocol} dia(s) para concluir pendências`;

  const stageAdvice = isAlreadyFiled
    ? 'Acompanhe o portal regularmente para responder eventuais notificações SERMIG dentro do prazo legal.'
    : params.reprovedDocsCount > 0
      ? `Priorize reenviar ${params.reprovedDocsCount} documento(s) ajustado(s) para não travar o protocolo.`
      : remainingDocs > 0
        ? `Faltam ${remainingDocs} documento(s) obrigatório(s). Envie assim que estiverem emitidos para aproveitar a validade de 60 dias.`
        : 'Todos os documentos obrigatórios estão ok. Nossa equipe valida o dossiê antes do protocolo oficial.';

  let recommendedPartnerMacro: PartnerMacroGroupId = 'Documental';
  let recommendedPartnerTitle = 'Cartórios & Tradução Juramentada';
  let recommendedPartnerReason =
    'Na etapa atual, agilize certidões, apostilamento de Haia e traduções com parceiros verificados.';

  if (params.pipelineStage >= 11) {
    recommendedPartnerMacro = 'RH';
    recommendedPartnerTitle = 'Emprego, RH & Contabilidade no Chile';
    recommendedPartnerReason =
      'Com o processo avançado, já vale conectar com consultorias de RH, contadores SII e abertura de empresa.';
  } else if (params.pipelineStage >= 6) {
    recommendedPartnerMacro = 'Imobiliario';
    recommendedPartnerTitle = 'Imobiliárias, Escolas & Seguros no Chile';
    recommendedPartnerReason =
      'Momento ideal para pesquisar bairros, locação sem fiador chileno e plano de saúde/Isapre.';
  }

  const pct = Math.round((params.pipelineStage / Math.max(1, params.pipelineTotal)) * 100);
  const shareableFamilySummary = [
    `Resumo do Processo Migratório — ${params.clientName || 'Cliente D&M'}`,
    `• Visto: ${params.visaLabel || 'Residência no Chile'}`,
    `• Avanço atual: Etapa ${params.pipelineStage}/${params.pipelineTotal} (${pct}%) — ${params.statusSermig}`,
    `• Documentos aprovados: ${params.approvedDocsCount}/${params.mandatoryDocsCount || params.approvedDocsCount}`,
    `• Próximo marco: ${params.nextMilestoneLabel}`,
    `• Previsão: ${readinessLabel}`,
    `Acompanhamento oficial via D&M Integra Chile.`,
  ].join('\n');

  return {
    estimatedDaysToProtocol,
    readinessLabel,
    stageAdvice,
    recommendedPartnerMacro,
    recommendedPartnerTitle,
    recommendedPartnerReason,
    shareableFamilySummary,
  };
}

/* ============================================================================
 * 3. PARTNER INSTANT PRE-QUALIFICATION CHECKLIST (30s B2B READINESS)
 * ========================================================================== */

export interface PartnerQualificationInput {
  atendePortugues: boolean;
  possuiRegistroAtivo: boolean;
  retornoAte24h: boolean;
  atendimentoChileOuRemoto: boolean;
}

export interface PartnerQualificationResult {
  score: number;
  total: number;
  tier: 'prioritario' | 'aderente' | 'em_estruturacao';
  label: string;
  detail: string;
  summaryTag: string;
}

export function evaluatePartnerQualification(
  input: PartnerQualificationInput,
  locale: SiteLocale = 'pt-BR',
): PartnerQualificationResult {
  const isEs = locale === 'es-CL';
  const flags = [
    input.atendePortugues,
    input.possuiRegistroAtivo,
    input.retornoAte24h,
    input.atendimentoChileOuRemoto,
  ];
  const score = flags.filter(Boolean).length;
  const total = flags.length;

  const summaryItems: string[] = [];
  if (input.atendePortugues) summaryItems.push('Atendimento em PT-BR');
  if (input.possuiRegistroAtivo) summaryItems.push('CNPJ/RUT ativo');
  if (input.retornoAte24h) summaryItems.push('SLA até 24h úteis');
  if (input.atendimentoChileOuRemoto) summaryItems.push('Atuação Chile/Remoto');

  const summaryTag =
    summaryItems.length > 0
      ? `[Pré-qualificação ${score}/${total}: ${summaryItems.join(' · ')}]`
      : '';

  if (score === 4) {
    return {
      score,
      total,
      tier: 'prioritario',
      label: isEs ? 'Perfil prioritario para curaduría (4/4)' : 'Perfil prioritário para curadoria (4/4)',
      detail: isEs
        ? 'Cumples todos los criterios de nuestra red oficial. Tu postulación entra con revisión acelerada.'
        : 'Sua empresa atende todos os critérios da rede oficial. Sua candidatura entra com análise acelerada.',
      summaryTag,
    };
  }
  if (score >= 2) {
    return {
      score,
      total,
      tier: 'aderente',
      label: isEs ? `Buena adherencia (${score}/4)` : `Boa aderência (${score}/4)`,
      detail: isEs
        ? 'Puedes enviar tu postulación normalmente; alinearemos los detalles de SLA en la entrevista.'
        : 'Pode enviar sua candidatura normalmente; alinhamos os detalhes de atendimento na conversa com a diretoria.',
      summaryTag,
    };
  }
  return {
    score,
    total,
    tier: 'em_estruturacao',
    label: isEs ? `Evaluación consultiva (${score}/4)` : `Avaliação consultiva (${score}/4)`,
    detail: isEs
      ? 'Cuéntanos cómo operas en el campo de presentación para evaluar el mejor formato de alianza.'
      : 'Conte no resumo como sua empresa atua hoje para avaliarmos o melhor formato de parceria.',
    summaryTag,
  };
}

/* ============================================================================
 * 4. STAFF SMART DAILY ACTIONS + CLIENT <-> PARTNER MATCHER
 * ========================================================================== */

export interface StaffSmartAction {
  id: string;
  priority: 'alta' | 'media';
  category: 'lead' | 'protocolo' | 'parado' | 'parceiro' | 'assinatura';
  title: string;
  detail: string;
  ctaLabel: string;
  whatsappPhone?: string;
  whatsappText?: string;
  caseId?: string;
  targetSection?: 'leads' | 'casos' | 'parceiros' | 'assinaturas';
}

export function buildStaffSmartActions(params: {
  leads: Lead[];
  clients: Client[];
  cases: Case[];
  docs: CaseDocument[];
  pendingProposalsCount: number;
  pendingSignaturesCount: number;
  now?: Date;
}): StaffSmartAction[] {
  const now = params.now || new Date();
  const nowMs = now.getTime();
  const actions: StaffSmartAction[] = [];

  // 1. Hot leads waiting > 2h without response
  const slaAlerts = computeLeadSlaAlerts(params.leads, { nowMs });
  const topHotLead = slaAlerts[0];
  if (topHotLead) {
    const matchedLead = params.leads.find((l) => l.id === topHotLead.leadId);
    actions.push({
      id: `lead-sla-${topHotLead.leadId}`,
      priority: 'alta',
      category: 'lead',
      title: `Responder lead quente: ${topHotLead.nome}`,
      detail: `${topHotLead.hoursWaiting}h aguardando retorno · ${slaAlerts.length} lead(s) em atenção de SLA.`,
      ctaLabel: 'Abrir Leads',
      whatsappPhone: matchedLead?.whatsapp,
      whatsappText: `Olá, ${topHotLead.nome}! Aqui é a equipe da D&M Integra Chile. Recebemos seu diagnóstico/contato e já analisamos seu perfil para o Chile. Podemos conversar agora?`,
      targetSection: 'leads',
    });
  }

  // 2. Cases ready to file (>=90% docs & not filed yet)
  const activeCases = params.cases.filter((c) => !c.arquivado);
  const readyCase = activeCases.find((c) => {
    if (c.statusSermig && c.statusSermig !== 'Não protocolado') return false;
    const cDocs = params.docs.filter((d) => d.caseId === c.id);
    if (cDocs.length === 0) return false;
    return calcularTermometroDocumentos(cDocs).notaGeral >= 90;
  });
  if (readyCase) {
    const client = params.clients.find((cl) => cl.id === readyCase.clientId);
    const caseRef = readyCase.numeroPedidoSermig || readyCase.titulo;
    actions.push({
      id: `ready-file-${readyCase.id}`,
      priority: 'alta',
      category: 'protocolo',
      title: `Dossiê pronto para protocolo: ${client?.nomeCompleto || caseRef}`,
      detail: `Documentação ≥90% concluída (${caseRef}). Revisar e avançar para protocolo SERMIG.`,
      ctaLabel: 'Abrir Caso',
      caseId: readyCase.id,
      whatsappPhone: client?.whatsapp,
      whatsappText: `Olá, ${client?.nomeCompleto || ''}! Ótima notícia: seu dossiê (${caseRef}) atingiu a prontidão documental para a revisão final antes do protocolo no SERMIG!`,
      targetSection: 'casos',
    });
  }

  // 3. Stalled cases (>14 days without movement)
  const stalledCase = activeCases
    .filter((c) => {
      if (c.etapaPipeline >= 15 || c.statusSermig === 'Aprovado') return false;
      const refIso = c.updatedAt || c.createdAt;
      if (!refIso) return false;
      return (nowMs - new Date(refIso).getTime()) / 86400000 >= 14;
    })
    .sort((a, b) => (a.updatedAt || a.createdAt || '').localeCompare(b.updatedAt || b.createdAt || ''))[0];

  if (stalledCase) {
    const client = params.clients.find((cl) => cl.id === stalledCase.clientId);
    const caseRef = stalledCase.numeroPedidoSermig || stalledCase.titulo;
    const daysStalled = Math.floor(
      (nowMs - new Date(stalledCase.updatedAt || stalledCase.createdAt).getTime()) / 86400000,
    );
    actions.push({
      id: `stalled-${stalledCase.id}`,
      priority: 'media',
      category: 'parado',
      title: `Reativar caso sem atualização há ${daysStalled}d: ${client?.nomeCompleto || caseRef}`,
      detail: `Etapa ${stalledCase.etapaPipeline}/15 (${stalledCase.statusSermig}). Enviar check-in proativo ao cliente.`,
      ctaLabel: 'Inspecionar',
      caseId: stalledCase.id,
      whatsappPhone: client?.whatsapp,
      whatsappText: `Olá, ${client?.nomeCompleto || ''}! Passando para dar um oi da D&M Integra Chile e ver se precisa de alguma ajuda para avançarmos com a etapa atual do seu processo (${caseRef}).`,
      targetSection: 'casos',
    });
  }

  // 4. Pending B2B partner proposals
  if (params.pendingProposalsCount > 0) {
    actions.push({
      id: 'partner-proposals-pending',
      priority: 'media',
      category: 'parceiro',
      title: `${params.pendingProposalsCount} candidatura(s) de parceiro aguardando triagem`,
      detail: 'Responda dentro da promessa de 48h úteis para converter bons parceiros para a vitrine.',
      ctaLabel: 'Analisar Propostas',
      targetSection: 'parceiros',
    });
  }

  // 5. Pending contract signatures
  if (params.pendingSignaturesCount > 0) {
    actions.push({
      id: 'signatures-pending',
      priority: 'media',
      category: 'assinatura',
      title: `${params.pendingSignaturesCount} contrato(s) aguardando assinatura do cliente`,
      detail: 'Acompanhe os links enviados e faça follow-up para liberar o início do onboarding.',
      ctaLabel: 'Ver Assinaturas',
      targetSection: 'assinaturas',
    });
  }

  return actions.slice(0, 5);
}

export interface StaffPartnerMatchResult {
  partner: Partner;
  score: number;
  reasons: string[];
  referralMessage: string;
}

export function matchPartnersForClientNeed(params: {
  partners: Partner[];
  clientName: string;
  needMacroOrCategory: PartnerMacroGroupId | PartnerCategory;
  targetCity?: string;
  preferredCountry?: 'Brasil' | 'Chile' | 'Ambos';
}): StaffPartnerMatchResult[] {
  const activePartners = params.partners.filter(
    (p) => !p.deleted && (isPartnerPublishedPublicly(p) || p.statusHomologacao === 'Ativo/Indicado'),
  );
  const cityNeedle = (params.targetCity || '').trim().toLowerCase();

  const macroIds: PartnerMacroGroupId[] = [
    'Todos',
    'RH',
    'Juridico',
    'Imobiliario',
    'Financeiro',
    'Documental',
    'SaudeEducacao',
    'Operacional',
  ];
  const isMacro = macroIds.includes(params.needMacroOrCategory as PartnerMacroGroupId);

  const scored: StaffPartnerMatchResult[] = activePartners
    .map((partner) => {
      let score = 0;
      const reasons: string[] = [];

      const categoryMatch = isMacro
        ? params.needMacroOrCategory === 'Todos' ||
          matchesPartnerMacroGroup(partner.categoria, params.needMacroOrCategory as PartnerMacroGroupId)
        : partner.categoria === params.needMacroOrCategory;

      if (!categoryMatch) return null;
      score += 50;
      reasons.push(partner.categoria);

      if (params.preferredCountry && (partner.pais === params.preferredCountry || partner.pais === 'Ambos')) {
        score += 18;
        reasons.push(partner.pais === 'Ambos' ? 'Atuação Brasil & Chile' : `Atuação em ${partner.pais}`);
      }

      if (cityNeedle && (partner.cidadeRegiao || '').toLowerCase().includes(cityNeedle)) {
        score += 20;
        reasons.push(`Presença em ${partner.cidadeRegiao}`);
      }

      const rating = Number(partner.avaliacao || 5);
      score += Math.round(rating * 2.4);
      if (rating >= 4.8) reasons.push(`Nota ${rating.toFixed(1)}/5`);

      if (isPartnerPublishedPublicly(partner)) {
        score += 4;
      }

      const firstName = (params.clientName || 'cliente').trim().split(' ')[0];
      const referralMessage = [
        `Olá, ${firstName}! Como complemento ao seu processo na D&M Integra Chile, recomendo o nosso parceiro verificado:`,
        `• Empresa: ${partner.nome} (${partner.categoria})`,
        partner.cidadeRegiao ? `• Localização: ${partner.cidadeRegiao}` : '',
        partner.whatsapp ? `• WhatsApp direto: ${partner.whatsapp}` : '',
        partner.siteInstagram ? `• Site/Instagram: ${partner.siteInstagram}` : '',
        `Ao falar com eles, mencione que é cliente indicado pela D&M Integra Chile para receber atendimento prioritário.`,
      ]
        .filter(Boolean)
        .join('\n');

      return { partner, score, reasons, referralMessage };
    })
    .filter((item): item is StaffPartnerMatchResult => item !== null)
    .sort((a, b) => b.score - a.score || (b.partner.avaliacao || 0) - (a.partner.avaliacao || 0));

  return scored.slice(0, 4);
}

export function countPendingPartnerProposals(proposals: PartnerProposal[]): number {
  return proposals.filter((p) => {
    const norm = normalizePartnerProposalStatus(p.status);
    return norm === 'Pendente' || norm === 'Em Análise';
  }).length;
}
