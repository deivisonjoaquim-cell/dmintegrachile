import type {
  Case,
  CaseDocument,
  Client,
  Lead,
  Partner,
  PartnerCategory,
  PartnerProposal,
} from '../types/domain';
import type { SiteLocale } from './i18n';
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
  const isEs = locale === 'es-CL';
  switch (persona) {
    case 'mudar_chile':
      return isEs
        ? [
            { id: 'escolher_visto', label: 'Descubrir qué visa aplica a mi perfil' },
            { id: 'calcular_custos', label: 'Calcular cuánto cuesta vivir en Chile' },
            { id: 'planejar_datas', label: 'Definir fechas y documentos de viaje' },
            { id: 'buscar_parceiros', label: 'Buscar vivienda, RR.HH. o traducción' },
          ]
        : [
            { id: 'escolher_visto', label: 'Descobrir qual visto se encaixa no meu perfil' },
            { id: 'calcular_custos', label: 'Calcular quanto custa morar no Chile' },
            { id: 'planejar_datas', label: 'Planejar datas e documentos da mudança' },
            { id: 'buscar_parceiros', label: 'Encontrar moradia, RH ou tradutor' },
          ];
    case 'ja_no_chile':
      return isEs
        ? [
            { id: 'regularizar_rut', label: 'Regularizar mi visa o sacar RUT' },
            { id: 'residencia_definitiva', label: 'Ver cuándo puedo pedir Residencia Definitiva' },
            { id: 'buscar_parceiros', label: 'Conectar con contadores, RR.HH. o vivienda' },
          ]
        : [
            { id: 'regularizar_rut', label: 'Regularizar meu visto ou tirar o RUT' },
            { id: 'residencia_definitiva', label: 'Ver quando posso pedir Residência Definitiva' },
            { id: 'buscar_parceiros', label: 'Falar com contadores, RH ou imobiliárias' },
          ];
    case 'empresa_parceira':
      return isEs
        ? [
            { id: 'ser_parceiro', label: 'Postular mi empresa a la red oficial' },
            { id: 'simular_roi_b2b', label: 'Simular potencial de clientes derivados' },
          ]
        : [
            { id: 'ser_parceiro', label: 'Cadastrar minha empresa na rede oficial' },
            { id: 'simular_roi_b2b', label: 'Simular potencial de indicações e retorno' },
          ];
    case 'ja_cliente':
      return isEs
        ? [
            { id: 'acompanhar_processo', label: 'Ver el estado actual de mi proceso' },
            { id: 'enviar_documentos', label: 'Subir documentos o firmar contrato' },
            { id: 'buscar_parceiros', label: 'Ver aliados recomendados para mi llegada' },
          ]
        : [
            { id: 'acompanhar_processo', label: 'Acompanhar o andamento do meu processo' },
            { id: 'enviar_documentos', label: 'Enviar documentos ou assinar contrato' },
            { id: 'buscar_parceiros', label: 'Ver parceiros verificados para minha chegada' },
          ];
  }
}

export function resolveVisitorJourneyRecommendation(
  persona: VisitorPersonaId,
  focus: VisitorFocusId,
  locale: SiteLocale = 'pt-BR',
): ConciergeRecommendation {
  const isEs = locale === 'es-CL';

  if (persona === 'empresa_parceira') {
    if (focus === 'simular_roi_b2b') {
      return {
        title: isEs
          ? 'Proyecta tus ingresos como aliado D&M sin cuota mensual'
          : 'Projete seu retorno como parceiro D&M sem mensalidade fixa',
        summary: isEs
          ? 'Usa nuestro simulador B2B para estimar derivaciones mensuales en BRL y CLP y luego envía tu postulación confidencial.'
          : 'Use o simulador B2B para estimar indicações mensais em R$ e CLP e já pré-preencher sua candidatura sigilosa.',
        estimatedTime: isEs ? '2 min' : '2 min',
        primaryAction: {
          label: isEs ? 'Ir al Programa de Aliados' : 'Abrir Área de Parceiros B2B',
          path: '/seja-parceiro',
        },
        secondaryActions: [
          { label: isEs ? 'Ver aliados actuales' : 'Ver parceiros já credenciados', path: '/parceiros' },
          { label: isEs ? 'Conocer D&M' : 'Conhecer a D&M', path: '/quem-somos' },
        ],
        whatsappText: isEs
          ? '¡Hola! Represento una empresa interesada en estimar volumen de derivaciones y postular a la red B2B de D&M Integra Chile.'
          : 'Olá! Represento uma empresa interessada em entender o volume de indicações e me candidatar à rede de parceiros da D&M Integra Chile.',
      };
    }
    return {
      title: isEs
        ? 'Postula tu empresa en 2 minutos con condiciones en reserva'
        : 'Cadastre sua empresa em 2 minutos com condições em sigilo',
      summary: isEs
        ? 'No competimos con tu negocio: gestionamos solo Visa SERMIG y RUT y derivamos clientes listos para contratar tus servicios.'
        : 'Não concorremos com o seu negócio: cuidamos apenas do Visto SERMIG e RUT e encaminhamos clientes prontos para contratar.',
      estimatedTime: isEs ? '2 min' : '2 min',
      primaryAction: {
        label: isEs ? 'Postular mi Empresa' : 'Quero ser Parceiro',
        path: '/seja-parceiro',
      },
      secondaryActions: [
        { label: isEs ? 'Explorar la vitrina actual' : 'Ver vitrine de parceiros', path: '/parceiros' },
      ],
      whatsappText: isEs
        ? '¡Hola! Quiero postular mi empresa para ser aliado oficial de D&M Integra Chile.'
        : 'Olá! Quero cadastrar minha empresa para ser parceira oficial da D&M Integra Chile.',
    };
  }

  if (persona === 'ja_cliente') {
    if (focus === 'buscar_parceiros') {
      return {
        title: isEs
          ? 'Arma tu red de apoyo con aliados verificados'
          : 'Monte sua rede de apoio com parceiros verificados',
        summary: isEs
          ? 'Guarda tus aliados favoritos en vivienda, RR.HH. o contabilidad y pide una presentación VIP en un solo mensaje.'
          : 'Salve seus parceiros favoritos em moradia, RH ou contabilidade e peça uma apresentação VIP em uma única mensagem.',
        estimatedTime: isEs ? '2 min' : '2 min',
        primaryAction: {
          label: isEs ? 'Explorar Aliados Verificados' : 'Explorar Parceiros Credenciados',
          path: '/parceiros',
        },
        secondaryActions: [
          { label: isEs ? 'Abrir mi Portal' : 'Voltar ao Portal do Cliente', path: '/acompanhar' },
        ],
        whatsappText: isEs
          ? '¡Hola! Soy cliente D&M y me gustaría una recomendación de aliados acreditados para mi etapa actual.'
          : 'Olá! Já sou cliente D&M e gostaria de uma indicação de parceiros credenciados para a minha etapa atual.',
      };
    }
    return {
      title: isEs
        ? 'Accede directamente a tu Portal del Cliente'
        : 'Acesse direto o seu Portal do Cliente',
      summary: isEs
        ? 'Consulta tu avance en las 15 etapas, verifica documentos pendientes, firma contratos y chatea con tu consultor.'
        : 'Veja o avanço das etapas do visto, envie documentos pelo checklist, assine contratos e fale com seu consultor.',
      estimatedTime: isEs ? 'Acceso inmediato' : 'Acesso imediato',
      primaryAction: {
        label: isEs ? 'Entrar al Portal del Cliente' : 'Entrar no Portal do Cliente',
        path: '/acompanhar',
      },
      secondaryActions: [
        { label: isEs ? 'Ver herramientas de apoyo' : 'Abrir ferramentas gratuitas', path: '/ferramentas' },
        { label: isEs ? 'Buscar aliados' : 'Ver parceiros verificados', path: '/parceiros' },
      ],
      whatsappText: isEs
        ? '¡Hola! Ya soy cliente de D&M Integra Chile y necesito apoyo rápido en mi Portal del Cliente.'
        : 'Olá! Já sou cliente da D&M Integra Chile e preciso de apoio rápido no meu Portal do Cliente.',
    };
  }

  if (focus === 'calcular_custos') {
    return {
      title: isEs
        ? 'Simula tu costo de vida real en Chile (BRL, CLP y UF)'
        : 'Simule seu custo de vida real no Chile em R$, CLP e UF',
      summary: isEs
        ? 'Compara 27 ciudades chilenas en las 16 regiones, estima presupuesto familiar con vivienda, Isapre/Fonasa y valida tu poder adquisitivo.'
        : 'Compare 27 cidades chilenas nas 16 regiões, estime o orçamento familiar com moradia e saúde e veja seu poder de compra em tempo real.',
      estimatedTime: isEs ? '3 min' : '3 min',
      primaryAction: {
        label: isEs ? 'Abrir Calculadora de Costos' : 'Abrir Calculadoras Gratuitas',
        path: '/ferramentas',
      },
      secondaryActions: [
        { label: isEs ? 'Hacer Diagnóstico de Visa' : 'Fazer Diagnóstico de Visto', path: '/diagnostico' },
        { label: isEs ? 'Ver aliados de vivienda' : 'Ver imobiliárias parceiras', path: '/parceiros' },
      ],
      whatsappText: isEs
        ? '¡Hola! Estuve revisando el costo de vida en Chile y quiero orientación para planear mi traslado.'
        : 'Olá! Estou planejando meu orçamento para morar no Chile e quero uma orientação sobre visto e custos.',
    };
  }

  if (focus === 'planejar_datas' || focus === 'residencia_definitiva') {
    return {
      title:
        focus === 'residencia_definitiva'
          ? isEs
            ? 'Calcula tu ventana legal para Residencia Definitiva'
            : 'Calcule sua janela exata para Residência Definitiva'
          : isEs
            ? 'Arma tu cronograma inverso y checklist de cartório'
            : 'Monte seu cronograma reverso e guia de cartório',
      summary:
        focus === 'residencia_definitiva'
          ? isEs
            ? 'Verifica los días de residencia requeridos, el límite de ausencias y la ventana de 90 a 10 días ante SERMIG.'
            : 'Verifique os meses exigidos, limite de ausências do país e a janela legal de 90 a 10 dias no portal SERMIG.'
          : isEs
            ? 'Descubre exactamente cuándo pedir antecedentes (60 días de vigencia), apostillar y protocolar tu visa sin atrasos.'
            : 'Descubra exatamente quando emitir antecedentes (validade de 60 dias), apostilar e protocolar seu visto sem atrasos.',
      estimatedTime: isEs ? '2 min' : '2 min',
      primaryAction: {
        label: isEs ? 'Abrir Herramientas de Plazos' : 'Abrir Ferramentas de Prazos',
        path: '/ferramentas',
      },
      secondaryActions: [
        { label: isEs ? 'Hacer Diagnóstico completo' : 'Fazer Diagnóstico Gratuito', path: '/diagnostico' },
      ],
      whatsappText: isEs
        ? '¡Hola! Necesito revisar fechas y plazos legales para mi visa o residencia en Chile.'
        : 'Olá! Quero revisar datas e prazos legais para o meu visto ou residência no Chile.',
    };
  }

  if (focus === 'buscar_parceiros') {
    return {
      title: isEs
        ? 'Conecta directo con especialistas verificados en Chile y Brasil'
        : 'Fale direto com especialistas verificados no Chile e no Brasil',
      summary: isEs
        ? 'Filtra por área o mapa interactivo, compara opciones lado a lado y solicita presentación directa sin costo extra.'
        : 'Filtre por área ou mapa interativo, compare opções lado a lado e peça apresentação VIP sem custo extra.',
      estimatedTime: isEs ? '2 min' : '2 min',
      primaryAction: {
        label: isEs ? 'Buscar Aliados Acreditados' : 'Buscar Parceiros Credenciados',
        path: '/parceiros',
      },
      secondaryActions: [
        { label: isEs ? '¿Qué aliado necesito? (IA)' : 'Descobrir parceiro ideal (IA)', path: '/parceiros?secao=sinergia' },
        { label: isEs ? 'Hacer Diagnóstico de Visa' : 'Fazer Diagnóstico de Visto', path: '/diagnostico' },
      ],
      whatsappText: isEs
        ? '¡Hola! Busco recomendación de aliados verificados en Chile para vivienda, RR.HH., traducción o contabilidad.'
        : 'Olá! Busco indicação de parceiros verificados no Chile para moradia, RH, tradução ou contabilidade.',
    };
  }

  // Default: escolher_visto / regularizar_rut
  return {
    title:
      focus === 'regularizar_rut'
        ? isEs
          ? 'Regulariza tu situación y RUT con diagnóstico gratuito'
          : 'Regularize seu visto e RUT começando pelo diagnóstico gratuito'
        : isEs
          ? 'Descubre en 2 minutos la visa ideal para tu traslado a Chile'
          : 'Descubra em 2 minutos o visto ideal para morar no Chile',
    summary: isEs
      ? 'Responde 5 preguntas objetivas y recibe tu ruta recomendada según la Ley 21.325, checklist documental y tasas estimadas.'
      : 'Responda poucas perguntas objetivas e receba a rota recomendada pela Lei 21.325, checklist documental e taxas estimadas.',
    estimatedTime: isEs ? '2 min' : '2 min',
    primaryAction: {
      label: isEs ? 'Iniciar Diagnóstico Gratuito' : 'Fazer Diagnóstico Gratuito',
      path: '/diagnostico',
    },
    secondaryActions: [
      { label: isEs ? 'Ver 9 herramientas gratuitas' : 'Explorar 9 ferramentas gratuitas', path: '/ferramentas' },
      { label: isEs ? 'Ver videos explicativos' : 'Assistir vídeos explicativos', path: '/videos' },
    ],
    whatsappText: isEs
      ? '¡Hola! Quiero descubrir la mejor visa para vivir o regularizar mi situación en Chile.'
      : 'Olá! Quero descobrir qual o melhor visto para morar ou regularizar minha situação no Chile.',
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
