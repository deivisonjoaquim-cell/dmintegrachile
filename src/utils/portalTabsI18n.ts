import { pickLocaleCopy, type SiteLocale } from './i18n';

export interface PortalTabsCopy {
  nps: {
    kicker: string;
    question: string;
    commentPlaceholder: string;
    submitBtn: string;
  };
  financeiro: {
    proposalsReceived: string;
    awaitingApproval: (count: number) => string;
    installmentsPaid: string;
    receiptsLinked: string;
    installmentsOpen: string;
    attachBelow: string;
    commercialProposals: string;
    budgetsHeading: string;
    budgetsEmpty: string;
    noLabel: string;
    validUntil: string;
    statusLabel: string;
    feesLabel: string;
    estTaxesLabel: string;
    discountLabel: string;
    paymentTerms: string;
    saving: string;
    approveBtn: string;
    declineBtn: string;
    paymentChannelsKicker: string;
    paymentOptionsHeading: string;
    pixKeyLabel: string;
    copied: string;
    copyPix: string;
    payByCard: string;
    statementKicker: string;
    installmentsHeading: string;
    installmentsEmpty: string;
    duePrefix: string;
    paidOn: (date: string) => string;
    paidLabel: string;
    overdueLabel: string;
    receiptPrefix: string;
    viewReceipt: string;
    updateReceipt: string;
    attachReceipt: string;
  };
  dados: {
    pushSectionAria: string;
    pushHeading: string;
    pushUnsupported: string;
    pushDenied: string;
    pushFcmActive: string;
    pushBrowserActive: string;
    pushDefaultHint: string;
    enablingBtn: string;
    enableBtn: string;
    disableBtn: string;
    hideCategories: string;
    chooseCategories: string;
    catStatusLabel: string;
    catStatusDesc: string;
    catDocsLabel: string;
    catDocsDesc: string;
    catMsgsLabel: string;
    catMsgsDesc: string;
    sendingTest: string;
    testBtn: string;
    dependentsSectionAria: string;
    lgpdHeading: string;
    lgpdConsentText: (version: string, acceptedAt?: string) => string;
    exportBtn: string;
    deleteBtn: string;
  };
  documentos: {
    tablistAria: string;
    subChecklist: string;
    subExtras: string;
    subOficiais: string;
    subIdentidade: string;
    oficiaisHeading: (total: number) => string;
    signaturesSummary: (signed: number, total: number, pct: number, pending: number) => string;
    signPendingBtn: (count: number) => string;
    refreshBtn: string;
    oficiaisEmpty: string;
    searchPlaceholder: string;
    filterAll: string;
    filterPending: (count: number) => string;
    filterSigned: (count: number) => string;
    filteredEmpty: string;
    statusCanceled: string;
    statusAvailable: string;
    codePrefix: string;
    signedAtPrefix: string;
    viewA4: string;
    assessmentTitle: (version: number | string, score: number) => string;
    downloadDossierBtn: string;
    identityTitle: string;
    identitySubtitle: string;
  };
  ajuda: {
    tablistAria: string;
    subSupport: string;
    subLibrary: string;
    subPartners: string;
    subSimulator: string;
    supportHeading: string;
    supportSubtitle: string;
    scheduleBtn: string;
    whatsappBtn: string;
    whatsappGreeting: (clientName: string) => string;
    understandLawBtn: string;
    meetingsHeading: string;
    meetingsEmpty: string;
    googleCalendar: string;
    downloadIcs: string;
    dueDatePrefix: string;
    activePartnersHeading: (count: number) => string;
  };
}

const PT_BR: PortalTabsCopy = {
  nps: {
    kicker: 'Qualidade do Atendimento',
    question: 'Como está sendo sua experiência com a D&M Integra Chile?',
    commentPlaceholder: 'Deixe um comentário opcional...',
    submitBtn: 'Enviar avaliação',
  },
  financeiro: {
    proposalsReceived: 'Propostas Recebidas',
    awaitingApproval: (count) => `${count} aguardando sua aprovação`,
    installmentsPaid: 'Parcelas Quitadas',
    receiptsLinked: 'Comprovantes e recibos vinculados',
    installmentsOpen: 'Parcelas em Aberto',
    attachBelow: 'Anexe comprovantes diretamente abaixo',
    commercialProposals: 'Propostas Comerciais',
    budgetsHeading: 'Orçamentos Recebidos',
    budgetsEmpty: 'Nenhum orçamento enviado até o momento.',
    noLabel: 'Nº',
    validUntil: 'Validade',
    statusLabel: 'Status:',
    feesLabel: 'Honorários',
    estTaxesLabel: 'taxas est.',
    discountLabel: 'Desc.',
    paymentTerms: 'Condições de pagamento:',
    saving: 'Salvando...',
    approveBtn: 'Aprovar orçamento',
    declineBtn: 'Recusar',
    paymentChannelsKicker: 'Canais de Quitação',
    paymentOptionsHeading: 'Opções de Pagamento',
    pixKeyLabel: 'Chave Pix Oficial',
    copied: 'Copiado!',
    copyPix: 'Copiar Pix',
    payByCard: 'Pagar com Cartão',
    statementKicker: 'Extrato do Processo',
    installmentsHeading: 'Parcelas e Lançamentos',
    installmentsEmpty: 'Nenhuma parcela lançada.',
    duePrefix: 'Venc.',
    paidOn: (date) => `Pago em ${date}`,
    paidLabel: 'Pago',
    overdueLabel: 'Vencido',
    receiptPrefix: 'Recibo',
    viewReceipt: 'Ver comprovante',
    updateReceipt: 'Atualizar comprovante',
    attachReceipt: 'Anexar comprovante',
  },
  dados: {
    pushSectionAria: 'Preferências de notificações push do processo',
    pushHeading: 'Notificações do Processo',
    pushUnsupported: 'Alertas disponíveis somente dentro do portal neste dispositivo.',
    pushDenied: 'Notificações bloqueadas nas permissões do navegador.',
    pushFcmActive: 'Alertas instantâneos (Push) ativos neste dispositivo.',
    pushBrowserActive: 'Alertas do navegador ativos.',
    pushDefaultHint: 'Ative alertas para ser avisado assim que um documento for conferido.',
    enablingBtn: 'Ativando...',
    enableBtn: 'Ativar alertas',
    disableBtn: 'Desativar',
    hideCategories: 'Ocultar categorias',
    chooseCategories: 'Escolher categorias',
    catStatusLabel: 'Etapas e status SERMIG',
    catStatusDesc: 'Mudanças de fase, prazos e pareceres',
    catDocsLabel: 'Documentos e checklist',
    catDocsDesc: 'Aprovações, pendências e solicitações',
    catMsgsLabel: 'Mensagens da equipe',
    catMsgsDesc: 'Respostas do consultor no chat',
    sendingTest: 'Enviando...',
    testBtn: 'Testar alerta neste navegador',
    dependentsSectionAria: 'Dependentes familiares e regras documentais',
    lgpdHeading: 'Privacidade e Direitos LGPD (Lei nº 13.709/2018)',
    lgpdConsentText: (version, acceptedAt) =>
      `Consentimento registrado na versão ${version}${acceptedAt ? ` em ${acceptedAt}` : ''}.`,
    exportBtn: 'Solicitar exportação de dados',
    deleteBtn: 'Solicitar exclusão de dados',
  },
  documentos: {
    tablistAria: 'Categorias de documentos do portal',
    subChecklist: 'Checklist do Visto',
    subExtras: 'Diplomas & Outros Docs',
    subOficiais: 'Contratos & Pareceres',
    subIdentidade: 'Meus Docs ID (Câmera)',
    oficiaisHeading: (total) => `Contratos, Recibos & Pareceres (${total})`,
    signaturesSummary: (signed, total, pct, pending) =>
      `Assinaturas: ${signed}/${total} concluídas (${pct}%)${pending > 0 ? ` · ${pending} pendente(s)` : ' · Tudo assinado'}`,
    signPendingBtn: (count) => `Assinar pendentes (${count})`,
    refreshBtn: 'Atualizar',
    oficiaisEmpty:
      'Nenhum contrato ou parecer oficial liberado ainda. Assim que a equipe emitir, aparecerá aqui para leitura e assinatura eletrônica.',
    searchPlaceholder: 'Buscar por título, tipo (Recibo, Contrato, Procuração) ou código...',
    filterAll: 'Todos',
    filterPending: (count) => `Pendentes (${count})`,
    filterSigned: (count) => `Assinados (${count})`,
    filteredEmpty: 'Nenhum documento oficial encontrado para o filtro atual.',
    statusCanceled: 'Cancelado',
    statusAvailable: 'Disponível',
    codePrefix: 'Cód.',
    signedAtPrefix: 'Assinado em',
    viewA4: 'Visualizar A4',
    assessmentTitle: (version, score) => `Parecer Técnico de Viabilidade · v${version} (${score}/100)`,
    downloadDossierBtn: 'Baixar Dossiê (PDF)',
    identityTitle: 'Documentos Escaneados via Câmera & Identificação',
    identitySubtitle:
      'Passaporte, RG, CNH e outros documentos capturados pelo celular ou enviados para seu perfil.',
  },
  ajuda: {
    tablistAria: 'Seções de Ajuda, Guias e Parceiros',
    subSupport: 'Suporte & Agenda',
    subLibrary: 'Biblioteca Legal',
    subPartners: 'Parceiros Recomendados',
    subSimulator: 'Simulador SERMIG',
    supportHeading: 'Atendimento & Agenda',
    supportSubtitle:
      'Agende uma reunião, fale direto com seu consultor ou acompanhe seus próximos compromissos.',
    scheduleBtn: 'Agendar reunião',
    whatsappBtn: 'WhatsApp',
    whatsappGreeting: (name) => `Olá! Sou ${name} e gostaria de falar sobre meu processo.`,
    understandLawBtn: 'Entenda a Lei',
    meetingsHeading: 'Minhas Reuniões e Prazos',
    meetingsEmpty: 'Nenhuma reunião ou prazo cadastrado ainda.',
    googleCalendar: 'Google Agenda',
    downloadIcs: 'Baixar .ics',
    dueDatePrefix: 'Data limite:',
    activePartnersHeading: (count) => `Diretório Ativo de Parceiros Independentes (${count})`,
  },
};

const EN_US: PortalTabsCopy = {
  nps: {
    kicker: 'Service Quality',
    question: 'How has your experience been with D&M Integra Chile?',
    commentPlaceholder: 'Leave an optional comment...',
    submitBtn: 'Submit feedback',
  },
  financeiro: {
    proposalsReceived: 'Proposals Received',
    awaitingApproval: (count) => `${count} awaiting your approval`,
    installmentsPaid: 'Paid Installments',
    receiptsLinked: 'Receipts and vouchers linked',
    installmentsOpen: 'Open Installments',
    attachBelow: 'Attach payment receipts below',
    commercialProposals: 'Commercial Proposals',
    budgetsHeading: 'Received Quotes',
    budgetsEmpty: 'No quotes have been sent yet.',
    noLabel: 'No.',
    validUntil: 'Valid until',
    statusLabel: 'Status:',
    feesLabel: 'Professional fees',
    estTaxesLabel: 'est. gov. fees',
    discountLabel: 'Disc.',
    paymentTerms: 'Payment terms:',
    saving: 'Saving...',
    approveBtn: 'Approve quote',
    declineBtn: 'Decline',
    paymentChannelsKicker: 'Payment Channels',
    paymentOptionsHeading: 'Payment Options',
    pixKeyLabel: 'Official Pix Key',
    copied: 'Copied!',
    copyPix: 'Copy Pix',
    payByCard: 'Pay by Card',
    statementKicker: 'Case Statement',
    installmentsHeading: 'Installments & Charges',
    installmentsEmpty: 'No installments posted yet.',
    duePrefix: 'Due',
    paidOn: (date) => `Paid on ${date}`,
    paidLabel: 'Paid',
    overdueLabel: 'Overdue',
    receiptPrefix: 'Receipt',
    viewReceipt: 'View receipt',
    updateReceipt: 'Update receipt',
    attachReceipt: 'Attach receipt',
  },
  dados: {
    pushSectionAria: 'Case push notification preferences',
    pushHeading: 'Case Notifications',
    pushUnsupported: 'Alerts are only available inside the portal on this device.',
    pushDenied: 'Notifications are blocked in your browser settings.',
    pushFcmActive: 'Instant push alerts are active on this device.',
    pushBrowserActive: 'Browser alerts are active.',
    pushDefaultHint: 'Turn on alerts to be notified as soon as a document is reviewed.',
    enablingBtn: 'Enabling...',
    enableBtn: 'Enable alerts',
    disableBtn: 'Disable',
    hideCategories: 'Hide categories',
    chooseCategories: 'Choose categories',
    catStatusLabel: 'SERMIG steps & status',
    catStatusDesc: 'Stage updates, deadlines, and reviews',
    catDocsLabel: 'Documents & checklist',
    catDocsDesc: 'Approvals, pending items, and requests',
    catMsgsLabel: 'Team messages',
    catMsgsDesc: 'Consultant replies in chat',
    sendingTest: 'Sending...',
    testBtn: 'Send test alert in this browser',
    dependentsSectionAria: 'Family dependents and document rules',
    lgpdHeading: 'Privacy & LGPD Rights (Law No. 13,709/2018)',
    lgpdConsentText: (version, acceptedAt) =>
      `Consent recorded on version ${version}${acceptedAt ? ` on ${acceptedAt}` : ''}.`,
    exportBtn: 'Request data export',
    deleteBtn: 'Request data deletion',
  },
  documentos: {
    tablistAria: 'Portal document categories',
    subChecklist: 'Visa Checklist',
    subExtras: 'Diplomas & Other Docs',
    subOficiais: 'Contracts & Opinions',
    subIdentidade: 'My ID Docs (Camera)',
    oficiaisHeading: (total) => `Contracts, Receipts & Opinions (${total})`,
    signaturesSummary: (signed, total, pct, pending) =>
      `Signatures: ${signed}/${total} completed (${pct}%)${pending > 0 ? ` · ${pending} pending` : ' · All signed'}`,
    signPendingBtn: (count) => `Sign pending (${count})`,
    refreshBtn: 'Refresh',
    oficiaisEmpty:
      'No official contracts or legal opinions have been released yet. Once issued by our team, they will appear here for reading and electronic signature.',
    searchPlaceholder: 'Search by title, type (Receipt, Contract, Power of Attorney), or code...',
    filterAll: 'All',
    filterPending: (count) => `Pending (${count})`,
    filterSigned: (count) => `Signed (${count})`,
    filteredEmpty: 'No official documents match the current filter.',
    statusCanceled: 'Canceled',
    statusAvailable: 'Available',
    codePrefix: 'Code',
    signedAtPrefix: 'Signed on',
    viewA4: 'View A4',
    assessmentTitle: (version, score) => `Technical Viability Opinion · v${version} (${score}/100)`,
    downloadDossierBtn: 'Download Dossier (PDF)',
    identityTitle: 'Camera-Scanned & ID Documents',
    identitySubtitle:
      'Passport, ID card, driver license, and other documents captured on mobile or uploaded to your profile.',
  },
  ajuda: {
    tablistAria: 'Help, Guides, and Partners sections',
    subSupport: 'Support & Schedule',
    subLibrary: 'Legal Library',
    subPartners: 'Recommended Partners',
    subSimulator: 'SERMIG Simulator',
    supportHeading: 'Support & Schedule',
    supportSubtitle:
      'Book a meeting, chat directly with your consultant, or track your upcoming deadlines.',
    scheduleBtn: 'Book meeting',
    whatsappBtn: 'WhatsApp',
    whatsappGreeting: (name) => `Hello! I'm ${name} and I'd like to talk about my immigration case.`,
    understandLawBtn: 'Understand the Law',
    meetingsHeading: 'My Meetings & Deadlines',
    meetingsEmpty: 'No meetings or deadlines scheduled yet.',
    googleCalendar: 'Google Calendar',
    downloadIcs: 'Download .ics',
    dueDatePrefix: 'Due date:',
    activePartnersHeading: (count) => `Active Independent Partner Directory (${count})`,
  },
};

const ES_CL: PortalTabsCopy = {
  nps: {
    kicker: 'Calidad de Atención',
    question: '¿Cómo ha sido tu experiencia con D&M Integra Chile?',
    commentPlaceholder: 'Deja un comentario opcional...',
    submitBtn: 'Enviar evaluación',
  },
  financeiro: {
    proposalsReceived: 'Propuestas Recibidas',
    awaitingApproval: (count) => `${count} esperando tu aprobación`,
    installmentsPaid: 'Cuotas Pagadas',
    receiptsLinked: 'Comprobantes y recibos vinculados',
    installmentsOpen: 'Cuotas Pendientes',
    attachBelow: 'Adjunta comprobantes directamente abajo',
    commercialProposals: 'Propuestas Comerciales',
    budgetsHeading: 'Presupuestos Recibidos',
    budgetsEmpty: 'Aún no se ha enviado ningún presupuesto.',
    noLabel: 'Nº',
    validUntil: 'Vigencia',
    statusLabel: 'Estado:',
    feesLabel: 'Honorarios',
    estTaxesLabel: 'tasas est.',
    discountLabel: 'Desc.',
    paymentTerms: 'Condiciones de pago:',
    saving: 'Guardando...',
    approveBtn: 'Aprobar presupuesto',
    declineBtn: 'Rechazar',
    paymentChannelsKicker: 'Canales de Pago',
    paymentOptionsHeading: 'Opciones de Pago',
    pixKeyLabel: 'Clave Pix Oficial',
    copied: '¡Copiado!',
    copyPix: 'Copiar Pix',
    payByCard: 'Pagar con Tarjeta',
    statementKicker: 'Estado de Cuenta',
    installmentsHeading: 'Cuotas y Movimientos',
    installmentsEmpty: 'No hay cuotas registradas.',
    duePrefix: 'Venc.',
    paidOn: (date) => `Pagado el ${date}`,
    paidLabel: 'Pagado',
    overdueLabel: 'Vencido',
    receiptPrefix: 'Recibo',
    viewReceipt: 'Ver comprobante',
    updateReceipt: 'Actualizar comprobante',
    attachReceipt: 'Adjuntar comprobante',
  },
  dados: {
    pushSectionAria: 'Preferencias de notificaciones push del proceso',
    pushHeading: 'Notificaciones del Proceso',
    pushUnsupported: 'Las alertas solo están disponibles dentro del portal en este dispositivo.',
    pushDenied: 'Notificaciones bloqueadas en los permisos del navegador.',
    pushFcmActive: 'Alertas instantáneas (Push) activas en este dispositivo.',
    pushBrowserActive: 'Alertas del navegador activas.',
    pushDefaultHint: 'Activa las alertas para recibir aviso apenas se revise un documento.',
    enablingBtn: 'Activando...',
    enableBtn: 'Activar alertas',
    disableBtn: 'Desactivar',
    hideCategories: 'Ocultar categorías',
    chooseCategories: 'Elegir categorías',
    catStatusLabel: 'Etapas y estado SERMIG',
    catStatusDesc: 'Cambios de fase, plazos y dictámenes',
    catDocsLabel: 'Documentos y checklist',
    catDocsDesc: 'Aprobaciones, pendientes y solicitudes',
    catMsgsLabel: 'Mensajes del equipo',
    catMsgsDesc: 'Respuestas del consultor en el chat',
    sendingTest: 'Enviando...',
    testBtn: 'Probar alerta en este navegador',
    dependentsSectionAria: 'Dependientes familiares y reglas documentales',
    lgpdHeading: 'Privacidad y Derechos LGPD (Ley Nº 13.709/2018)',
    lgpdConsentText: (version, acceptedAt) =>
      `Consentimiento registrado en la versión ${version}${acceptedAt ? ` el ${acceptedAt}` : ''}.`,
    exportBtn: 'Solicitar exportación de datos',
    deleteBtn: 'Solicitar eliminación de datos',
  },
  documentos: {
    tablistAria: 'Categorías de documentos del portal',
    subChecklist: 'Checklist de Visa',
    subExtras: 'Diplomas y Otros Docs',
    subOficiais: 'Contratos y Dictámenes',
    subIdentidade: 'Mis Docs ID (Cámara)',
    oficiaisHeading: (total) => `Contratos, Recibos y Dictámenes (${total})`,
    signaturesSummary: (signed, total, pct, pending) =>
      `Firmas: ${signed}/${total} completadas (${pct}%)${pending > 0 ? ` · ${pending} pendiente(s)` : ' · Todo firmado'}`,
    signPendingBtn: (count) => `Firmar pendientes (${count})`,
    refreshBtn: 'Actualizar',
    oficiaisEmpty:
      'Aún no hay contratos ni dictámenes oficiales liberados. Apenas el equipo los emita, aparecerán aquí para lectura y firma electrónica.',
    searchPlaceholder: 'Buscar por título, tipo (Recibo, Contrato, Poder) o código...',
    filterAll: 'Todos',
    filterPending: (count) => `Pendientes (${count})`,
    filterSigned: (count) => `Firmados (${count})`,
    filteredEmpty: 'No se encontraron documentos oficiales para el filtro actual.',
    statusCanceled: 'Cancelado',
    statusAvailable: 'Disponible',
    codePrefix: 'Cód.',
    signedAtPrefix: 'Firmado el',
    viewA4: 'Ver A4',
    assessmentTitle: (version, score) => `Dictamen Técnico de Viabilidad · v${version} (${score}/100)`,
    downloadDossierBtn: 'Descargar Dossier (PDF)',
    identityTitle: 'Documentos Escaneados por Cámara e Identificación',
    identitySubtitle:
      'Pasaporte, cédula, licencia y otros documentos capturados desde el celular o subidos a tu perfil.',
  },
  ajuda: {
    tablistAria: 'Secciones de Ayuda, Guías y Socios',
    subSupport: 'Soporte y Agenda',
    subLibrary: 'Biblioteca Legal',
    subPartners: 'Socios Recomendados',
    subSimulator: 'Simulador SERMIG',
    supportHeading: 'Atención y Agenda',
    supportSubtitle:
      'Agenda una reunión, habla directo con tu consultor o revisa tus próximos compromisos.',
    scheduleBtn: 'Agendar reunión',
    whatsappBtn: 'WhatsApp',
    whatsappGreeting: (name) => `¡Hola! Soy ${name} y me gustaría hablar sobre mi proceso.`,
    understandLawBtn: 'Entiende la Ley',
    meetingsHeading: 'Mis Reuniones y Plazos',
    meetingsEmpty: 'Aún no hay reuniones ni plazos registrados.',
    googleCalendar: 'Google Calendar',
    downloadIcs: 'Descargar .ics',
    dueDatePrefix: 'Fecha límite:',
    activePartnersHeading: (count) => `Directorio Activo de Socios Independientes (${count})`,
  },
};

export function getPortalTabsCopy(locale: SiteLocale): PortalTabsCopy {
  return pickLocaleCopy(locale, {
    'pt-BR': PT_BR,
    'en-US': EN_US,
    'es-CL': ES_CL,
  });
}

export function localizePortalRecordStatus(raw: string, locale: SiteLocale): string {
  if (locale === 'pt-BR') return raw;
  const map: Record<string, { en: string; es: string }> = {
    'Enviado ao Cliente': { en: 'Sent to client', es: 'Enviado al cliente' },
    Aprovado: { en: 'Approved', es: 'Aprobado' },
    Recusado: { en: 'Declined', es: 'Rechazado' },
    Rascunho: { en: 'Draft', es: 'Borrador' },
    Pendente: { en: 'Pending', es: 'Pendiente' },
    Atrasado: { en: 'Overdue', es: 'Atrasado' },
    Pago: { en: 'Paid', es: 'Pagado' },
    Cancelado: { en: 'Canceled', es: 'Cancelado' },
    Assinado: { en: 'Signed', es: 'Firmado' },
    'Aguardando Assinatura': { en: 'Awaiting signature', es: 'Esperando firma' },
    Disponível: { en: 'Available', es: 'Disponible' },
  };
  const hit = map[raw.trim()];
  if (!hit) return raw;
  return locale === 'en-US' ? hit.en : hit.es;
}
