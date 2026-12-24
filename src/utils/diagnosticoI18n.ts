import { pickLocaleCopy, type SiteLocale } from './i18n';

export interface DiagnosticWizardCopy {
  kicker: string;
  title: string;
  subtitle: string;
  shareTitle: (code: string) => string;
  shareBtn: (code: string) => string;
  shareCopied: string;
  legalBaseBtn: string;
  legalModalTitle: string;
  quickGuideBtn: string;
  stepOf: (step: number, total: number) => string;
  stepsAria: string;
  stepLabels: readonly [
    { readonly num: 1; readonly title: string },
    { readonly num: 2; readonly title: string },
    { readonly num: 3; readonly title: string },
    { readonly num: 4; readonly title: string },
  ];
  mobileRadarTitle: string;
  mobileRadarComputing: string;
  draftResumedTitle: (step: number, total: number, pct: number) => string;
  draftResumedDesc: (ts: string) => string;
  cachedResultTitle: (routeName: string, score: number) => string;
  cachedResultDesc: (ts: string) => string;
  openCachedResultBtn: string;
  discardDraftBtn: string;
  clearCacheBtn: string;
  resumeSavedLink: (days: number) => string;
  copyLinkBtn: string;
  legalTipTitle: string;
  viewRulesBtn: string;
  contradictionHeading: string;
  step1Heading: string;
  step1Subtitle: string;
  fullNameLabel: string;
  fullNamePlaceholder: string;
  fullNameError: string;
  whatsappLabel: string;
  whatsappPlaceholder: string;
  whatsappValid: string;
  whatsappInvalid: string;
  whatsappHint: string;
  emailLabel: string;
  emailPlaceholder: string;
  emailInvalid: string;
  cityLabel: string;
  cityPlaceholder: string;
  sourceLabel: string;
  sourceOptions: {
    Site: string;
    Instagram: string;
    'Indicação': string;
    Parceiro: string;
    Outro: string;
  };
  smartIntakeTitle: string;
  smartIntakeSubtitle: string;
  backBtn: string;
  saveDraftBtn: string;
  savingDraftBtn: string;
  continueToBtn: (stepTitle: string) => string;
  submitBtn: string;
  submittingBtn: string;
  lgpdKicker: (version: string) => string;
  lgpdHeading: string;
  closeBtn: string;
  radarTitle: string;
  radarSubtitle: string;
  radarTrendLabel: string;
  radarAdvanceHint: string;
  radarRaceHeader: (count: number) => string;
  radarCodePrefix: string;
  radarPillarsHeader: string;
  radarCalculating: string;
  radarOptimizerHeader: string;
  radarReviewStep: (stepNum: number) => string;
  radarSingleInconsistency: string;
  radarMultiInconsistency: (count: number) => string;
  radarNoContradictions: string;
  radarAppliedLawsHeader: string;
  radarAdminRequired: string;
  radarAdminItems: (n: number) => string;
  radarAdminValidity: string;
  radarAdminCertSingular: string;
  radarAdminCertPlural: string;
  radarStepGuidance: (stepNum: number) => string;
  radarPracticalAction: string;
  radarStep2Action: string;
  radarStep3Action: string;
  radarTimelineHeader: string;
  radarDocPrep: string;
  radarSermigWait: string;
  radarJurisdictionHeader: string;
  radarProgressHeader: (total: number) => string;
  radarCurrentTag: string;
  radarFooterIntro: (total: number) => string;
  radarFooterChart: string;
  radarFooterAnd: string;
  radarFooterSim: string;
  radarFooterPdf: string;
  radarFooterEnd: string;
  radarLgpdNote: string;
  radarProtocolTourist: string;
  radarProtocolResident: string;
  radarProtocolAbroad: string;
  gaugeHighFit: string;
  gaugeViablePlan: string;
  gaugeNeedsStrategy: string;
  gaugeConfidencePrefix: string;
  gaugeAriaLabel: (score: number) => string;
  chartAriaLabel: string;
  chartLegendCurrent: string;
  chartLegendSim: string;
  chartEmptyHint: string;
  defaultRouteName: string;
}

const PT_BR: DiagnosticWizardCopy = {
  kicker: 'Avaliação Gratuita · 4 Etapas · Sigilo LGPD',
  title: 'Diagnóstico Migratório para o Chile',
  subtitle:
    'Responda em cerca de 2 minutos para identificar seu enquadramento SERMIG, documentos necessários e Plano de Mudança em PDF.',
  shareTitle: (code) => `Código ${code} — copiar link para continuar ou compartilhar com a família`,
  shareBtn: (code) => `Compartilhar · ${code}`,
  shareCopied: 'Link copiado',
  legalBaseBtn: 'Base Legal',
  legalModalTitle: 'Base Legal Aplicada — Legislação Chilena, Brasileira e Mercosul',
  quickGuideBtn: 'Guia rápido',
  stepOf: (step, total) => `Etapa ${step} de ${total}`,
  stepsAria: 'Etapas do diagnóstico',
  stepLabels: [
    { num: 1, title: 'Contato' },
    { num: 2, title: 'Situação & Objetivo' },
    { num: 3, title: 'Família & Histórico' },
    { num: 4, title: 'Documentos & Plano' },
  ],
  mobileRadarTitle: 'Radar ao vivo · Tendência SERMIG',
  mobileRadarComputing: 'Calculando enquadramento...',
  draftResumedTitle: (step, total, pct) =>
    `Rascunho retomado automaticamente — Etapa ${step} de ${total} (${pct}% preenchido)`,
  draftResumedDesc: (ts) =>
    `Salvo localmente em ${ts}. Continue de onde parou sem preencher tudo novamente.`,
  cachedResultTitle: (routeName, score) =>
    `Último diagnóstico salvo em cache — ${routeName} (${score}/100)`,
  cachedResultDesc: (ts) =>
    `Concluído em ${ts}. Reabra o relatório completo em 1 clique ou inicie uma nova simulação abaixo.`,
  openCachedResultBtn: 'Abrir último resultado salvo',
  discardDraftBtn: 'Descartar rascunho',
  clearCacheBtn: 'Limpar cache',
  resumeSavedLink: (days) =>
    `Link salvo para continuar depois (validade de ${days} dias):`,
  copyLinkBtn: 'Copiar link',
  legalTipTitle: 'O que a lei diz nesta etapa',
  viewRulesBtn: 'Ver normas →',
  contradictionHeading: 'Inconsistência detectada — revise ou corrija em 1 clique',
  step1Heading: '1. Seus dados de contato',
  step1Subtitle:
    'Não pedimos CPF nem número de passaporte. Usamos seus dados apenas para salvar seu progresso e entregar seu plano em PDF (LGPD).',
  fullNameLabel: 'Nome completo *',
  fullNamePlaceholder: 'Seu nome completo',
  fullNameError: 'Digite seu nome completo.',
  whatsappLabel: 'WhatsApp *',
  whatsappPlaceholder: '+55 (11) 99999-0000 ou +56 9 8888 5566',
  whatsappValid: 'Número válido.',
  whatsappInvalid: 'Informe o DDD e o número completo. Para Chile/exterior, inicie com "+".',
  whatsappHint: 'Para Chile ou exterior, inicie com "+" (ex.: +56 9 8888 5566).',
  emailLabel: 'E-mail *',
  emailPlaceholder: 'nome@dominio.com',
  emailInvalid: 'Verifique o formato do e-mail (ex.: nome@dominio.com).',
  cityLabel: 'Cidade / UF atual',
  cityPlaceholder: 'Ex.: São Paulo - SP ou Santiago',
  sourceLabel: 'Como conheceu a D&M?',
  sourceOptions: {
    Site: 'Site',
    Instagram: 'Instagram',
    'Indicação': 'Indicação',
    Parceiro: 'Parceiro',
    Outro: 'Outro',
  },
  smartIntakeTitle: 'Quer acelerar o preenchimento? (opcional)',
  smartIntakeSubtitle:
    'Descreva seu caso em 1 frase ou escolha um cenário pronto para pré-preencher as próximas etapas',
  backBtn: 'Voltar',
  saveDraftBtn: 'Salvar rascunho',
  savingDraftBtn: 'Salvando...',
  continueToBtn: (stepTitle) => `Continuar para ${stepTitle}`,
  submitBtn: 'Gerar Meu Plano de Mudança & PDF',
  submittingBtn: 'Montando seu Plano de Mudança...',
  lgpdKicker: (version) => `Proteção de Dados Pessoais · Versão ${version}`,
  lgpdHeading: 'Termo LGPD (Legislação Brasileira — Lei nº 13.709/2018)',
  closeBtn: 'Fechar',
  radarTitle: 'Radar de Viabilidade ao vivo',
  radarSubtitle: 'Recalculado em tempo real pela base SERMIG',
  radarTrendLabel: 'Tendência atual SERMIG',
  radarAdvanceHint: 'Avance nas etapas para identificar sua rota principal.',
  radarRaceHeader: (count) => `Disputa ao vivo · Top ${count} rotas SERMIG`,
  radarCodePrefix: 'Cód.',
  radarPillarsHeader: '7 pilares do Radar em tempo real',
  radarCalculating: 'Em cálculo',
  radarOptimizerHeader: 'Maior alavanca do seu índice',
  radarReviewStep: (stepNum) => `Revisar na Etapa 0${stepNum}`,
  radarSingleInconsistency: '1 inconsistência detectada — use a correção em 1 clique no formulário.',
  radarMultiInconsistency: (count) =>
    `${count} inconsistências detectadas — revise os alertas no formulário.`,
  radarNoContradictions: 'Sem contradições normativas detectadas até o momento.',
  radarAppliedLawsHeader: 'Leis aplicadas ao seu perfil',
  radarAdminRequired: 'Obrigatórios',
  radarAdminItems: (n) => `${n} itens`,
  radarAdminValidity: 'Validade 60 dias',
  radarAdminCertSingular: 'certidão',
  radarAdminCertPlural: 'certidões',
  radarStepGuidance: (stepNum) => `Orientação da etapa 0${stepNum}`,
  radarPracticalAction: 'Ação prática:',
  radarStep2Action: 'Avance para a etapa 3 para informar acompanhantes, família no Chile e histórico.',
  radarStep3Action: 'Avance para a etapa 4 para marcar seus documentos e gerar seu Plano de Mudança.',
  radarTimelineHeader: 'Previsão de Cronograma SERMIG',
  radarDocPrep: 'Preparo documental',
  radarSermigWait: 'Análise SERMIG',
  radarJurisdictionHeader: 'Jurisdição SERMIG',
  radarProgressHeader: (total) => `Progresso das ${total} etapas`,
  radarCurrentTag: 'Atual',
  radarFooterIntro: (total) =>
    `Ao concluir a etapa ${total}, você libera imediatamente o `,
  radarFooterChart: 'Gráfico Radar',
  radarFooterAnd: ', o ',
  radarFooterSim: 'Simulador “E se...”',
  radarFooterPdf: 'Dossiê PDF de 2 páginas',
  radarFooterEnd: '.',
  radarLgpdNote: 'Proteção de dados conforme LGPD (Lei nº 13.709/2018).',
  radarProtocolTourist:
    'Pela Ley Nº 21.325, a troca de turista para residência dentro do Chile sofre restrição legal, salvo exceções como reunificação familiar formalizada.',
  radarProtocolResident:
    'Residentes vigentes podem protocolar prorrogação, mudança de subcategoria ou Residência Definitiva dentro do Chile (janela legal de 90 a 10 dias antes do vencimento).',
  radarProtocolAbroad:
    'Protocolo digital realizado pelo portal oficial SERMIG ainda fora do Chile, com aprovação prévia ao embarque.',
  gaugeHighFit: 'Alta aderência',
  gaugeViablePlan: 'Viável c/ plano',
  gaugeNeedsStrategy: 'Requer estratégia',
  gaugeConfidencePrefix: 'Confiança',
  gaugeAriaLabel: (score) => `Índice de viabilidade ao vivo: ${score} de 100`,
  chartAriaLabel: 'Gráfico radar dos pilares de viabilidade migratória',
  chartLegendCurrent: 'Perfil atual',
  chartLegendSim: 'Cenário simulado (“E se...”)',
  chartEmptyHint:
    'Passe o cursor ou toque em qualquer vértice do gráfico radar para inspecionar o detalhamento do pilar.',
  defaultRouteName: 'Análise Migratória',
};

const EN_US: DiagnosticWizardCopy = {
  kicker: 'Free Assessment · 4 Steps · Data Privacy (LGPD)',
  title: 'Chile Immigration Diagnostic',
  subtitle:
    'Answer in about 2 minutes to identify your SERMIG visa pathway, required documents, and personalized PDF Relocation Plan.',
  shareTitle: (code) => `Code ${code} — copy link to resume later or share with your family`,
  shareBtn: (code) => `Share · ${code}`,
  shareCopied: 'Link copied',
  legalBaseBtn: 'Legal Basis',
  legalModalTitle: 'Applied Legal Basis — Chilean, Brazilian & Mercosur Law',
  quickGuideBtn: 'Quick guide',
  stepOf: (step, total) => `Step ${step} of ${total}`,
  stepsAria: 'Diagnostic steps',
  stepLabels: [
    { num: 1, title: 'Contact' },
    { num: 2, title: 'Status & Goal' },
    { num: 3, title: 'Family & History' },
    { num: 4, title: 'Documents & Plan' },
  ],
  mobileRadarTitle: 'Live Radar · SERMIG Trend',
  mobileRadarComputing: 'Evaluating visa route...',
  draftResumedTitle: (step, total, pct) =>
    `Draft automatically restored — Step ${step} of ${total} (${pct}% complete)`,
  draftResumedDesc: (ts) =>
    `Saved locally on ${ts}. Pick up right where you left off without starting over.`,
  cachedResultTitle: (routeName, score) =>
    `Latest cached diagnostic — ${routeName} (${score}/100)`,
  cachedResultDesc: (ts) =>
    `Completed on ${ts}. Reopen the full report in 1 click or start a new simulation below.`,
  openCachedResultBtn: 'Open saved result',
  discardDraftBtn: 'Discard draft',
  clearCacheBtn: 'Clear cache',
  resumeSavedLink: (days) =>
    `Saved link to continue later (valid for ${days} days):`,
  copyLinkBtn: 'Copy link',
  legalTipTitle: 'What the law says at this step',
  viewRulesBtn: 'View rules →',
  contradictionHeading: 'Inconsistency detected — review or fix in 1 click',
  step1Heading: '1. Your contact details',
  step1Subtitle:
    'We never ask for CPF or passport numbers here. We only use your contact info to save progress and deliver your PDF plan.',
  fullNameLabel: 'Full name *',
  fullNamePlaceholder: 'Your full name',
  fullNameError: 'Please enter your full name.',
  whatsappLabel: 'WhatsApp *',
  whatsappPlaceholder: '+55 (11) 99999-0000 or +56 9 8888 5566',
  whatsappValid: 'Valid phone number.',
  whatsappInvalid: 'Enter full area code and number. For Chile or abroad, start with "+".',
  whatsappHint: 'For Chile or international numbers, start with "+" (e.g. +56 9 8888 5566).',
  emailLabel: 'Email *',
  emailPlaceholder: 'name@domain.com',
  emailInvalid: 'Please check the email format (e.g. name@domain.com).',
  cityLabel: 'Current city / country',
  cityPlaceholder: 'E.g.: São Paulo, Brazil or Santiago',
  sourceLabel: 'How did you find D&M?',
  sourceOptions: {
    Site: 'Website',
    Instagram: 'Instagram',
    'Indicação': 'Referral',
    Parceiro: 'Partner',
    Outro: 'Other',
  },
  smartIntakeTitle: 'Want to speed this up? (optional)',
  smartIntakeSubtitle:
    'Describe your case in 1 sentence or pick a preset profile to pre-fill the upcoming steps',
  backBtn: 'Back',
  saveDraftBtn: 'Save draft',
  savingDraftBtn: 'Saving...',
  continueToBtn: (stepTitle) => `Continue to ${stepTitle}`,
  submitBtn: 'Generate My Relocation Plan & PDF',
  submittingBtn: 'Building your Relocation Plan...',
  lgpdKicker: (version) => `Personal Data Protection · Version ${version}`,
  lgpdHeading: 'Privacy Policy / LGPD Notice (Law No. 13,709/2018)',
  closeBtn: 'Close',
  radarTitle: 'Live Viability Radar',
  radarSubtitle: 'Recalculated in real time from SERMIG rules',
  radarTrendLabel: 'Current SERMIG trend',
  radarAdvanceHint: 'Continue through the steps to identify your primary route.',
  radarRaceHeader: (count) => `Live ranking · Top ${count} SERMIG routes`,
  radarCodePrefix: 'Code ',
  radarPillarsHeader: '7 live Radar pillars',
  radarCalculating: 'Calculating',
  radarOptimizerHeader: 'Biggest boost to your score',
  radarReviewStep: (stepNum) => `Review in Step 0${stepNum}`,
  radarSingleInconsistency: '1 inconsistency detected — use the 1-click fix in the form.',
  radarMultiInconsistency: (count) =>
    `${count} inconsistencies detected — review the form alerts.`,
  radarNoContradictions: 'No regulatory contradictions detected so far.',
  radarAppliedLawsHeader: 'Laws applied to your profile',
  radarAdminRequired: 'Required',
  radarAdminItems: (n) => `${n} items`,
  radarAdminValidity: '60-day validity',
  radarAdminCertSingular: 'certificate',
  radarAdminCertPlural: 'certificates',
  radarStepGuidance: (stepNum) => `Guidance for Step 0${stepNum}`,
  radarPracticalAction: 'Next action:',
  radarStep2Action: 'Advance to step 3 to add companions, family in Chile, and history.',
  radarStep3Action: 'Advance to step 4 to check your documents and generate your Relocation Plan.',
  radarTimelineHeader: 'Estimated SERMIG Timeline',
  radarDocPrep: 'Document prep',
  radarSermigWait: 'SERMIG review',
  radarJurisdictionHeader: 'SERMIG Jurisdiction',
  radarProgressHeader: (total) => `Progress (${total} steps)`,
  radarCurrentTag: 'Current',
  radarFooterIntro: (total) =>
    `When you complete step ${total}, you immediately unlock the `,
  radarFooterChart: 'Radar Chart',
  radarFooterAnd: ', the ',
  radarFooterSim: '“What-If” Simulator',
  radarFooterPdf: '2-page PDF Dossier',
  radarFooterEnd: '.',
  radarLgpdNote: 'Data protected under LGPD (Law No. 13,709/2018).',
  radarProtocolTourist:
    'Under Law No. 21.325, switching from tourist status to residency inside Chile is generally restricted, except for statutory cases such as formalized family reunification.',
  radarProtocolResident:
    'Current residents may file for extensions, subcategory changes, or Permanent Residency from inside Chile (legal window: 90 to 10 days before expiry).',
  radarProtocolAbroad:
    'Online filing submitted via the official SERMIG portal from outside Chile, with approval prior to travel.',
  gaugeHighFit: 'Strong fit',
  gaugeViablePlan: 'Viable w/ plan',
  gaugeNeedsStrategy: 'Needs strategy',
  gaugeConfidencePrefix: 'Confidence',
  gaugeAriaLabel: (score) => `Live viability score: ${score} out of 100`,
  chartAriaLabel: 'Radar chart of immigration viability pillars',
  chartLegendCurrent: 'Current profile',
  chartLegendSim: 'Simulated scenario (“What if...”)',
  chartEmptyHint:
    'Hover or tap any vertex on the radar chart to inspect that pillar in detail.',
  defaultRouteName: 'Immigration Assessment',
};

const ES_CL: DiagnosticWizardCopy = {
  kicker: 'Evaluación Gratuita · 4 Etapas · Privacidad LGPD',
  title: 'Diagnóstico Migratorio para Chile',
  subtitle:
    'Responde en unos 2 minutos para identificar tu subcategoría SERMIG, documentos requeridos y Plan de Mudanza en PDF.',
  shareTitle: (code) => `Código ${code} — copiar enlace para continuar o compartir con tu familia`,
  shareBtn: (code) => `Compartir · ${code}`,
  shareCopied: 'Enlace copiado',
  legalBaseBtn: 'Base Legal',
  legalModalTitle: 'Base Legal Aplicada — Legislación Chilena, Brasileña y Mercosur',
  quickGuideBtn: 'Guía rápida',
  stepOf: (step, total) => `Etapa ${step} de ${total}`,
  stepsAria: 'Etapas del diagnóstico',
  stepLabels: [
    { num: 1, title: 'Contacto' },
    { num: 2, title: 'Situación y Objetivo' },
    { num: 3, title: 'Familia e Historial' },
    { num: 4, title: 'Documentos y Plan' },
  ],
  mobileRadarTitle: 'Radar en vivo · Tendencia SERMIG',
  mobileRadarComputing: 'Calculando ruta migratoria...',
  draftResumedTitle: (step, total, pct) =>
    `Borrador restaurado automáticamente — Etapa ${step} de ${total} (${pct}% completado)`,
  draftResumedDesc: (ts) =>
    `Guardado localmente el ${ts}. Continúa donde lo dejaste sin volver a llenar todo.`,
  cachedResultTitle: (routeName, score) =>
    `Último diagnóstico guardado — ${routeName} (${score}/100)`,
  cachedResultDesc: (ts) =>
    `Completado el ${ts}. Reabre el informe completo en 1 clic o inicia una nueva simulación.`,
  openCachedResultBtn: 'Abrir último resultado',
  discardDraftBtn: 'Descartar borrador',
  clearCacheBtn: 'Limpiar caché',
  resumeSavedLink: (days) =>
    `Enlace guardado para continuar después (vigencia de ${days} días):`,
  copyLinkBtn: 'Copiar enlace',
  legalTipTitle: 'Lo que dice la ley en esta etapa',
  viewRulesBtn: 'Ver normas →',
  contradictionHeading: 'Inconsistencia detectada — revisa o corrige en 1 clic',
  step1Heading: '1. Tus datos de contacto',
  step1Subtitle:
    'No pedimos RUT/CPF ni número de pasaporte. Usamos tus datos solo para guardar tu progreso y entregar tu plan en PDF.',
  fullNameLabel: 'Nombre completo *',
  fullNamePlaceholder: 'Tu nombre completo',
  fullNameError: 'Ingresa tu nombre completo.',
  whatsappLabel: 'WhatsApp *',
  whatsappPlaceholder: '+55 (11) 99999-0000 o +56 9 8888 5566',
  whatsappValid: 'Número válido.',
  whatsappInvalid: 'Ingresa código de área y número completo. Para Chile o exterior, inicia con "+".',
  whatsappHint: 'Para Chile o exterior, inicia con "+" (ej.: +56 9 8888 5566).',
  emailLabel: 'Correo electrónico *',
  emailPlaceholder: 'nombre@dominio.com',
  emailInvalid: 'Verifica el formato del correo (ej.: nombre@dominio.com).',
  cityLabel: 'Ciudad / país actual',
  cityPlaceholder: 'Ej.: São Paulo o Santiago',
  sourceLabel: '¿Cómo conociste a D&M?',
  sourceOptions: {
    Site: 'Sitio web',
    Instagram: 'Instagram',
    'Indicação': 'Recomendación',
    Parceiro: 'Socio',
    Outro: 'Otro',
  },
  smartIntakeTitle: '¿Quieres acelerar el llenado? (opcional)',
  smartIntakeSubtitle:
    'Describe tu caso en 1 frase o elige un perfil listo para prellenar las siguientes etapas',
  backBtn: 'Volver',
  saveDraftBtn: 'Guardar borrador',
  savingDraftBtn: 'Guardando...',
  continueToBtn: (stepTitle) => `Continuar a ${stepTitle}`,
  submitBtn: 'Generar Mi Plan de Mudanza y PDF',
  submittingBtn: 'Preparando tu Plan de Mudanza...',
  lgpdKicker: (version) => `Protección de Datos Personales · Versión ${version}`,
  lgpdHeading: 'Aviso de Privacidad / LGPD (Ley Nº 13.709/2018)',
  closeBtn: 'Cerrar',
  radarTitle: 'Radar de Viabilidad en vivo',
  radarSubtitle: 'Recalculado en tiempo real según reglas SERMIG',
  radarTrendLabel: 'Tendencia actual SERMIG',
  radarAdvanceHint: 'Avanza por las etapas para identificar tu ruta principal.',
  radarRaceHeader: (count) => `Comparativa en vivo · Top ${count} rutas SERMIG`,
  radarCodePrefix: 'Cód.',
  radarPillarsHeader: '7 pilares del Radar en tiempo real',
  radarCalculating: 'Calculando',
  radarOptimizerHeader: 'Mayor palanca de tu índice',
  radarReviewStep: (stepNum) => `Revisar en Etapa 0${stepNum}`,
  radarSingleInconsistency: '1 inconsistencia detectada — usa la corrección en 1 clic del formulario.',
  radarMultiInconsistency: (count) =>
    `${count} inconsistencias detectadas — revisa las alertas del formulario.`,
  radarNoContradictions: 'Sin contradicciones normativas detectadas por el momento.',
  radarAppliedLawsHeader: 'Leyes aplicadas a tu perfil',
  radarAdminRequired: 'Obligatorios',
  radarAdminItems: (n) => `${n} ítems`,
  radarAdminValidity: 'Vigencia 60 días',
  radarAdminCertSingular: 'certificado',
  radarAdminCertPlural: 'certificados',
  radarStepGuidance: (stepNum) => `Orientación de la etapa 0${stepNum}`,
  radarPracticalAction: 'Acción práctica:',
  radarStep2Action: 'Avanza a la etapa 3 para indicar acompañantes, familia en Chile e historial.',
  radarStep3Action: 'Avanza a la etapa 4 para marcar tus documentos y generar tu Plan de Mudanza.',
  radarTimelineHeader: 'Estimación de Cronograma SERMIG',
  radarDocPrep: 'Preparación documental',
  radarSermigWait: 'Análisis SERMIG',
  radarJurisdictionHeader: 'Jurisdicción SERMIG',
  radarProgressHeader: (total) => `Progreso de las ${total} etapas`,
  radarCurrentTag: 'Actual',
  radarFooterIntro: (total) =>
    `Al completar la etapa ${total}, desbloqueas de inmediato el `,
  radarFooterChart: 'Gráfico Radar',
  radarFooterAnd: ', el ',
  radarFooterSim: 'Simulador “¿Y si...?”',
  radarFooterPdf: 'Dossier PDF de 2 páginas',
  radarFooterEnd: '.',
  radarLgpdNote: 'Protección de datos conforme a LGPD (Ley Nº 13.709/2018).',
  radarProtocolTourist:
    'Según la Ley Nº 21.325, el cambio de turista a residencia dentro de Chile tiene restricción legal, salvo excepciones como reunificación familiar formalizada.',
  radarProtocolResident:
    'Residentes vigentes pueden solicitar prórroga, cambio de subcategoría o Residencia Definitiva dentro de Chile (ventana legal de 90 a 10 días antes del vencimiento).',
  radarProtocolAbroad:
    'Postulación digital realizada en el portal oficial SERMIG desde fuera de Chile, con aprobación previa al viaje.',
  gaugeHighFit: 'Alta afinidad',
  gaugeViablePlan: 'Viable c/ plan',
  gaugeNeedsStrategy: 'Requiere estrategia',
  gaugeConfidencePrefix: 'Confianza',
  gaugeAriaLabel: (score) => `Índice de viabilidad en vivo: ${score} de 100`,
  chartAriaLabel: 'Gráfico radar de los pilares de viabilidad migratoria',
  chartLegendCurrent: 'Perfil actual',
  chartLegendSim: 'Escenario simulado (“¿Y si...?”)',
  chartEmptyHint:
    'Pasa el cursor o toca cualquier vértice del gráfico radar para inspeccionar el detalle del pilar.',
  defaultRouteName: 'Evaluación Migratoria',
};

export function getDiagnosticWizardCopy(locale: SiteLocale): DiagnosticWizardCopy {
  return pickLocaleCopy(locale, {
    'pt-BR': PT_BR,
    'es-CL': ES_CL,
    'en-US': EN_US,
  });
}

export function translateAxisLabel(name: string, locale: SiteLocale): string {
  const trimmed = name.trim();
  const maps: Record<'pt-BR' | 'en-US' | 'es-CL', Record<string, string>> = {
    'pt-BR': {
      'Compatibilidade de Perfil': 'Perfil & Objetivo',
      'Conformidade de Localização': 'Jurisdição',
      'Prontidão Documental': 'Documentação',
      'Elegibilidade Normativa': 'Elegibilidade',
      'Elegibilidade Legal': 'Elegibilidade Legal',
      'Regularidade Migratória': 'Histórico Legal',
      'Vínculo / Comprovação': 'Vínculo / Renda',
      'Consistência das Respostas': 'Consistência',
      'Capacidade Financeira': 'Capacidade Financeira',
      'Histórico / Riscos': 'Histórico / Riscos',
      Prazo: 'Prazo',
      'Estabilidade / Definitiva': 'Estabilidade / Definitiva',
      'Viabilidade Familiar': 'Viabilidade Familiar',
    },
    'en-US': {
      'Compatibilidade de Perfil': 'Profile & Goal',
      'Conformidade de Localização': 'Jurisdiction',
      'Prontidão Documental': 'Documents',
      'Elegibilidade Normativa': 'Eligibility',
      'Elegibilidade Legal': 'Legal Eligibility',
      'Regularidade Migratória': 'Legal History',
      'Vínculo / Comprovação': 'Ties / Income',
      'Consistência das Respostas': 'Consistency',
      'Capacidade Financeira': 'Financial Capacity',
      'Histórico / Riscos': 'History / Risks',
      Prazo: 'Timeline',
      'Estabilidade / Definitiva': 'Stability / PR',
      'Viabilidade Familiar': 'Family Viability',
    },
    'es-CL': {
      'Compatibilidade de Perfil': 'Perfil y Objetivo',
      'Conformidade de Localização': 'Jurisdicción',
      'Prontidão Documental': 'Documentación',
      'Elegibilidade Normativa': 'Elegibilidad',
      'Elegibilidade Legal': 'Elegibilidad Legal',
      'Regularidade Migratória': 'Historial Legal',
      'Vínculo / Comprovação': 'Vínculo / Renta',
      'Consistência das Respostas': 'Consistencia',
      'Capacidade Financeira': 'Capacidad Financiera',
      'Histórico / Riscos': 'Historial / Riesgos',
      Prazo: 'Plazo',
      'Estabilidade / Definitiva': 'Estabilidad / Definitiva',
      'Viabilidade Familiar': 'Viabilidad Familiar',
    },
  };
  const key = locale === 'en-US' ? 'en-US' : locale === 'es-CL' ? 'es-CL' : 'pt-BR';
  const mapped = maps[key][trimmed];
  if (mapped) return mapped;
  if (trimmed.length <= 18) return trimmed;
  return `${trimmed.slice(0, 16).trim()}…`;
}

export function localizeConfidenceLabel(raw: string, locale: SiteLocale): string {
  const key = raw.trim().toLowerCase();
  if (locale === 'pt-BR') return raw;
  const map: Record<string, { en: string; es: string }> = {
    alta: { en: 'High', es: 'Alta' },
    'média': { en: 'Medium', es: 'Media' },
    media: { en: 'Medium', es: 'Media' },
    baixa: { en: 'Low', es: 'Baja' },
    inicial: { en: 'Initial', es: 'Inicial' },
    preliminar: { en: 'Preliminary', es: 'Preliminar' },
  };
  const hit = map[key];
  if (!hit) return raw;
  return locale === 'en-US' ? hit.en : hit.es;
}

export function localizeVerdictLabel(raw: string, locale: SiteLocale): string {
  const key = raw.trim().toLowerCase();
  if (locale === 'pt-BR') return raw;
  const map: Record<string, { en: string; es: string }> = {
    'viável': { en: 'Viable', es: 'Viable' },
    viavel: { en: 'Viable', es: 'Viable' },
    'alta viabilidade': { en: 'High viability', es: 'Alta viabilidad' },
    'viável com planejamento': { en: 'Viable with plan', es: 'Viable con plan' },
    'viável com ajustes': { en: 'Viable with adjustments', es: 'Viable con ajustes' },
    'ajustável': { en: 'Adjustable', es: 'Ajustable' },
    'atenção': { en: 'Attention', es: 'Atención' },
    'exige estratégia': { en: 'Needs strategy', es: 'Requiere estrategia' },
    restrito: { en: 'Restricted', es: 'Restringido' },
  };
  const hit = map[key];
  if (!hit) return raw;
  return locale === 'en-US' ? hit.en : hit.es;
}

export function translateStep1Tip(locale: SiteLocale): {
  title: string;
  summary: string;
  lawTag: string;
} {
  return pickLocaleCopy(locale, {
    'pt-BR': {
      title: 'Por que pedimos seus dados básicos?',
      summary:
        'Seu nome e contato servem apenas para personalizar o dossiê em PDF e permitir salvar ou retomar seu diagnóstico com sigilo total.',
      lawTag: 'LGPD · Lei nº 13.709/2018',
    },
    'en-US': {
      title: 'Why do we ask for basic contact details?',
      summary:
        'Your name and contact details are only used to personalize your PDF dossier and let you save or resume your diagnostic privately.',
      lawTag: 'LGPD · Law No. 13,709/2018',
    },
    'es-CL': {
      title: '¿Por qué pedimos tus datos básicos?',
      summary:
        'Tu nombre y contacto solo sirven para personalizar tu dossier en PDF y permitir guardar o retomar tu diagnóstico con total reserva.',
      lawTag: 'LGPD · Ley Nº 13.709/2018',
    },
  });
}

const SERMIG_ROUTE_NAMES: Record<string, { pt: string; en: string; es: string }> = {
  '01': {
    pt: 'Reunificação Familiar',
    en: 'Family Reunification',
    es: 'Residencia Temporal por Reunificación Familiar',
  },
  '02': {
    pt: 'Atividades Lícitas Remuneradas (Trabalho / Serviços)',
    en: 'Remunerated Lawful Activities (Work / Services)',
    es: 'Residencia Temporal para Actividades Lícitas Remuneradas',
  },
  '03': {
    pt: 'Estudantes',
    en: 'Students',
    es: 'Residencia Temporal para Extranjeros que Vienen a Estudiar',
  },
  '04': {
    pt: 'Trabalhadores de Temporada',
    en: 'Seasonal Workers',
    es: 'Residencia Temporal para Trabajadores de Temporada',
  },
  '05': {
    pt: 'Custódia Gendarmería',
    en: 'Gendarmería Custody',
    es: 'Residencia Temporal bajo Custodia de Gendarmería',
  },
  '06': {
    pt: 'Ordem Judicial',
    en: 'Court Order',
    es: 'Residencia Temporal por Orden de Tribunales de Justicia',
  },
  '07': {
    pt: 'Razões Humanitárias',
    en: 'Humanitarian Grounds',
    es: 'Residencia Temporal por Razones Humanitarias',
  },
  '08': {
    pt: 'Acordos Internacionais',
    en: 'International Agreements',
    es: 'Residencia Temporal por Acuerdos Internacionales',
  },
  '09': {
    pt: 'Religiosos',
    en: 'Religious Ministers',
    es: 'Residencia Temporal para Religiosos de Cultos Reconocidos',
  },
  '10': {
    pt: 'Tratamento Médico',
    en: 'Medical Treatment',
    es: 'Residencia Temporal para Tratamiento Médico',
  },
  '11': {
    pt: 'Aposentados e Rentistas',
    en: 'Retirees & Passive Income Holders',
    es: 'Residencia Temporal para Jubilados y Rentistas',
  },
  '12': {
    pt: 'Ex-titulares de Residência Definitiva',
    en: 'Former Permanent Residents',
    es: 'Residencia Temporal para Ex Titulares de Residencia Definitiva',
  },
  '13': {
    pt: 'Investidores',
    en: 'Investors & Key Personnel',
    es: 'Residencia Temporal para Inversionistas y Personal Relacionado',
  },
  '14': {
    pt: 'Negócios de Múltipla Entrada',
    en: 'Multiple-Entry Business',
    es: 'Residencia Temporal de Negocios de Múltiple Entrada',
  },
  '15': {
    pt: 'Reciprocidade Internacional / Mercosul',
    en: 'International Reciprocity / Mercosur',
    es: 'Residencia Temporal por Reciprocidad Internacional (Mercosur)',
  },
  DEP: {
    pt: 'Dependente de Titular',
    en: 'Dependent of Principal Holder',
    es: 'Residencia Temporal en Calidad de Dependiente',
  },
  PRORR: {
    pt: 'Prorrogação de Residência Temporal',
    en: 'Temporary Residence Extension',
    es: 'Prórroga de Residencia Temporal',
  },
  MUD: {
    pt: 'Mudança de Subcategoria',
    en: 'Subcategory Change',
    es: 'Cambio de Subcategoría Migratoria',
  },
  RAT: {
    pt: 'Ratificação de Residência',
    en: 'Residence Ratification',
    es: 'Ratificación de Residencia',
  },
  DEF: {
    pt: 'Residência Definitiva',
    en: 'Permanent Residence',
    es: 'Residencia Definitiva',
  },
};

export function localizeSermigRouteName(
  codigo: string,
  fallbackPt: string,
  locale: SiteLocale,
): string {
  const entry = SERMIG_ROUTE_NAMES[codigo.trim().toUpperCase()];
  if (!entry) return fallbackPt;
  if (locale === 'en-US') return entry.en;
  if (locale === 'es-CL') return entry.es;
  return entry.pt;
}

const ROUTE_ADVANTAGE_TAGS: Record<string, { en: string; es: string }> = {
  'Dispensa oferta · Trabalho livre': {
    en: 'No job offer needed · Open work rights',
    es: 'Sin oferta laboral · Trabajo libre',
  },
  'Exceção dentro do Chile': {
    en: 'In-country filing exception',
    es: 'Excepción dentro de Chile',
  },
  'Via contrato formal no Chile': {
    en: 'Requires formal contract in Chile',
    es: 'Requiere contrato formal en Chile',
  },
  'Renda passiva / Aposentadoria': {
    en: 'Passive income / Retirement',
    es: 'Renta pasiva / Jubilación',
  },
  'Matrícula reconhecida': {
    en: 'Accredited school enrollment',
    es: 'Matrícula reconocida',
  },
  'Investimento / Negócio': {
    en: 'Investment / Business',
    es: 'Inversión / Negocio',
  },
  'Admite protocolo no Chile': {
    en: 'Allows filing from inside Chile',
    es: 'Permite solicitud dentro de Chile',
  },
  'Permite atividade laboral': {
    en: 'Work activity permitted',
    es: 'Permite actividad laboral',
  },
  'Requer comprovação específica': {
    en: 'Requires specific documentation',
    es: 'Requiere acreditación específica',
  },
};

export function localizeRouteAdvantageTag(rawTag: string, locale: SiteLocale): string {
  if (locale === 'pt-BR') return rawTag;
  const hit = ROUTE_ADVANTAGE_TAGS[rawTag.trim()];
  if (!hit) return rawTag;
  return locale === 'en-US' ? hit.en : hit.es;
}

export function localizeSituacaoResidencia(raw: string, locale: SiteLocale): string {
  if (locale === 'pt-BR') return raw;
  const trimmed = raw.trim();
  if (trimmed === 'Elegível a análise de Residência Definitiva (Art. 79 Ley 21.325)') {
    return locale === 'en-US'
      ? 'Eligible for Permanent Residence review (Art. 79 Law 21,325)'
      : 'Elegible para Residencia Definitiva (Art. 79 Ley 21.325)';
  }
  if (trimmed === 'Fluxo de Prorrogação / Mudança de Subcategoria') {
    return locale === 'en-US'
      ? 'Extension / Subcategory Change workflow'
      : 'Flujo de Prórroga / Cambio de Subcategoría';
  }
  return raw;
}

export function localizeLocationLabel(raw: string, locale: SiteLocale): string {
  if (locale === 'pt-BR') return raw;
  const map: Record<string, { en: string; es: string }> = {
    'No Brasil': { en: 'In Brazil', es: 'En Brasil' },
    'Em outro país': { en: 'In another country', es: 'En otro país' },
    'Fora do Chile': { en: 'Outside Chile', es: 'Fuera de Chile' },
    'No Chile como turista': { en: 'In Chile as a tourist', es: 'En Chile como turista' },
    'No Chile com residência': { en: 'In Chile with residence', es: 'En Chile con residencia' },
    'No Chile com residência temporária': {
      en: 'In Chile (temporary residence)',
      es: 'En Chile (residencia temporal)',
    },
    'No Chile com residência definitiva': {
      en: 'In Chile (permanent residence)',
      es: 'En Chile (residencia definitiva)',
    },
    'No Chile sem situação definida': {
      en: 'In Chile without defined status',
      es: 'En Chile sin situación definida',
    },
  };
  const hit = map[raw.trim()];
  if (!hit) return raw;
  return locale === 'en-US' ? hit.en : hit.es;
}

export function translateStepLegalTip(
  step: 1 | 2 | 3 | 4,
  localizacao: string,
  locale: SiteLocale,
): { title: string; summary: string; lawTag: string } {
  if (step === 1) {
    return translateStep1Tip(locale);
  }
  if (step === 2) {
    const isTourist = localizacao === 'No Chile como turista';
    const isResident = localizacao === 'No Chile com residência';
    return pickLocaleCopy(locale, {
      'pt-BR': {
        title: 'Onde você está hoje muda qual visto a lei permite pedir',
        summary: isTourist
          ? 'Quem está no Chile como turista em regra precisa pedir a 1ª residência fora do país (Art. 69), salvo exceções como vínculo familiar formalizado.'
          : isResident
            ? 'Quem já tem residência no Chile pode solicitar prorrogação ou Residência Definitiva dentro do país, respeitando a janela de 90 a 10 dias antes do vencimento (D.S. 296/2022).'
            : 'Para brasileiros fora do Chile, a Ley Nº 21.325 e o Acordo Mercosul permitem pedir a residência 100% online antes mesmo de embarcar.',
        lawTag: 'Ley Nº 21.325 (Arts. 69–70) · D.S. 177/2022',
      },
      'en-US': {
        title: 'Where you are today changes which visa the law allows',
        summary: isTourist
          ? 'Visitors in Chile as tourists generally must apply for their first residency from outside the country (Art. 69), except for specific exemptions such as a registered family tie.'
          : isResident
            ? 'Current residents in Chile can request an extension or Permanent Residency from inside the country within the 90-to-10-day window before expiration (D.S. 296/2022).'
            : 'For Brazilians outside Chile, Law No. 21,325 and the Mercosur Agreement allow applying for residency 100% online before traveling.',
        lawTag: 'Law No. 21,325 (Arts. 69–70) · D.S. 177/2022',
      },
      'es-CL': {
        title: 'Dónde estás hoy define qué visa permite solicitar la ley',
        summary: isTourist
          ? 'Quienes están en Chile como turistas por regla general deben pedir su primera residencia fuera del país (Art. 69), salvo excepciones como vínculo familiar formalizado.'
          : isResident
            ? 'Quienes ya tienen residencia en Chile pueden pedir prórroga o Residencia Definitiva dentro del país, respetando la ventana de 90 a 10 días antes del vencimiento (D.S. 296/2022).'
            : 'Para brasileños fuera de Chile, la Ley Nº 21.325 y el Acuerdo Mercosur permiten pedir la residencia 100% en línea antes de viajar.',
        lawTag: 'Ley Nº 21.325 (Arts. 69–70) · D.S. 177/2022',
      },
    });
  }
  if (step === 3) {
    return pickLocaleCopy(locale, {
      'pt-BR': {
        title: 'Família, menores e histórico mudam taxas, documentos e riscos',
        summary:
          'Menores de 18 anos são isentos da taxa SERMIG (Art. 40), cônjuges podem trabalhar (Art. 74), e histórico migratório define se há risco de exigência prévia.',
        lawTag: 'Ley Nº 21.325 (Arts. 32, 40, 74) · Ley Nº 21.655/2024',
      },
      'en-US': {
        title: 'Family, minors, and history change fees, documents, and risks',
        summary:
          'Minors under 18 are exempt from SERMIG fees (Art. 40), spouses are allowed to work (Art. 74), and migration history determines whether prior review risks apply.',
        lawTag: 'Law No. 21,325 (Arts. 32, 40, 74) · Law No. 21,655/2024',
      },
      'es-CL': {
        title: 'Familia, menores e historial cambian tasas, documentos y riesgos',
        summary:
          'Menores de 18 años están exentos de la tasa SERMIG (Art. 40), cónyuges pueden trabajar (Art. 74) y el historial migratorio define posibles exigencias previas.',
        lawTag: 'Ley Nº 21.325 (Arts. 32, 40, 74) · Ley Nº 21.655/2024',
      },
    });
  }
  return pickLocaleCopy(locale, {
    'pt-BR': {
      title: 'Ordem certa de certidões evita perder dinheiro com validade vencida',
      summary:
        'Antecedentes da PF valem só 60 dias no SERMIG (D.S. 177/2022), certidões brasileiras pedem Apostila de Haia, e no Mercosul há dispensa de tradução juramentada (Dec. 5.852/2006).',
      lawTag: 'D.S. 177/2022 · Dec. 5.852/2006 · Haia CNJ 228/2016',
    },
    'en-US': {
      title: 'The right certificate order prevents losing money on expired validity',
      summary:
        'Federal Police background checks remain valid for only 60 days at SERMIG (D.S. 177/2022), Brazilian certificates require Hague Apostilles, and Mercosur waives sworn translation (Dec. 5,852/2006).',
      lawTag: 'D.S. 177/2022 · Dec. 5,852/2006 · Hague CNJ 228/2016',
    },
    'es-CL': {
      title: 'El orden correcto evita perder dinero por certificados vencidos',
      summary:
        'Antecedentes policiales valen solo 60 días en SERMIG (D.S. 177/2022), certificados brasileños requieren Apostilla de La Haya y Mercosur exime traducción jurada (Dec. 5.852/2006).',
      lawTag: 'D.S. 177/2022 · Dec. 5.852/2006 · Haya CNJ 228/2016',
    },
  });
}

export function formatLocalizedCacheTimestamp(
  iso: string | null | undefined,
  locale: SiteLocale,
): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const hh = String(dt.getHours()).padStart(2, '0');
  const min = String(dt.getMinutes()).padStart(2, '0');
  const sep = locale === 'en-US' ? 'at' : locale === 'es-CL' ? 'a las' : 'às';
  return `${dd}/${mm} ${sep} ${hh}:${min}`;
}

export function localizeDocSubcategoryLabel(raw: string, locale: SiteLocale): string {
  if (locale === 'pt-BR') return raw;
  const trimmed = raw.trim();
  if (trimmed === 'seu perfil migratório') {
    return locale === 'en-US' ? 'your immigration profile' : 'tu perfil migratorio';
  }
  const match = /^([A-Z0-9]+)\s+[—-]\s+(.+)$/.exec(trimmed);
  if (match) {
    return `${match[1]} — ${localizeSermigRouteName(match[1], match[2], locale)}`;
  }
  return raw;
}

export function localizeDocMetaLabel(meta: string, locale: SiteLocale): string {
  if (locale === 'pt-BR') return meta;
  const isEn = locale === 'en-US';
  return meta
    .split(' · ')
    .map((part) => {
      const p = part.trim();
      if (p === 'Obrigatório') return isEn ? 'Required' : 'Obligatorio';
      if (p === 'Complementar') return isEn ? 'Optional' : 'Complementario';
      if (p === 'Apostila de Haia') return isEn ? 'Hague Apostille' : 'Apostilla de La Haya';
      if (p === 'Tradução juramentada') return isEn ? 'Sworn translation' : 'Traducción jurada';
      if (p === 'Documento base SERMIG') return isEn ? 'Core SERMIG document' : 'Documento base SERMIG';
      const valMatch = /^Validade (\d+) dias$/.exec(p);
      if (valMatch) {
        return isEn ? `Valid ${valMatch[1]} days` : `Vigencia ${valMatch[1]} días`;
      }
      return part;
    })
    .join(' · ');
}
