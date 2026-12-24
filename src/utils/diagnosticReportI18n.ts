import { pickLocaleCopy, type SiteLocale } from './i18n';
import type { PublicSimLeverId } from '../components/diagnostic/PublicWhatIfSimulator';

export interface PublicWhatIfCopy {
  kicker: string;
  heading: string;
  resetBtn: string;
  intro: string;
  impactKicker: string;
  newLeaderLabel: string;
  keptLeaderPrefix: string;
  keptLeaderSuffix: string;
  simulatedConfidence: string;
  fallbackRoute: string;
  levers: Record<PublicSimLeverId, { label: string; description: string }>;
}

const WHAT_IF_PT: PublicWhatIfCopy = {
  kicker: 'Simulador Interativo “E se...”',
  heading: 'Teste hipóteses e veja o impacto em tempo real no gráfico radar',
  resetBtn: 'Restaurar perfil original',
  intro:
    'Ative uma ou mais variáveis abaixo para simular como decisões práticas alteram sua pontuação de viabilidade e a rota recomendada pelo SERMIG — sem alterar os dados enviados no seu diagnóstico.',
  impactKicker: 'Impacto calculado no cenário simulado',
  newLeaderLabel: 'Nova rota líder no cenário:',
  keptLeaderPrefix: 'Rota líder mantida:',
  keptLeaderSuffix: '· Polígono comparativo atualizado no gráfico radar acima.',
  simulatedConfidence: 'Confiança simulada',
  fallbackRoute: 'Análise complementar',
  levers: {
    protocolar_brasil: {
      label: 'Protocolar a partir do Brasil (Exterior)',
      description:
        'Simula envio digital pelo SERMIG fora do Chile, evitando restrições de Permanencia Transitoria.',
    },
    entrar_turista: {
      label: 'Testar entrada como turista no Chile',
      description:
        'Mostra o impacto da Ley Nº 21.325 ao tentar solicitar residência já dentro do Chile sem exceção legal.',
    },
    oferta_trabalho: {
      label: 'Possuir contrato ou oferta formal de emprego',
      description:
        'Adiciona proposta formal de empresa chilena notariada ao cenário de elegibilidade.',
    },
    passaporte_12m: {
      label: 'Passaporte renovado (24 meses de validade)',
      description:
        'Elimina penalizações de prontidão documental por passaporte próximo do vencimento.',
    },
    vinculo_familiar: {
      label: 'Vínculo familiar formalizado no Chile',
      description:
        'Simula casamento, Acuerdo de Unión Civil ou filho(a) chileno(a) registrado oficialmente.',
    },
    aplicacao_individual: {
      label: 'Aplicar primeiro como titular individual',
      description:
        'Compara a complexidade documental entre protocolo individual e processo familiar simultâneo.',
    },
  },
};

const WHAT_IF_EN: PublicWhatIfCopy = {
  kicker: 'Interactive “What If...” Simulator',
  heading: 'Test scenarios and see the live impact on the radar chart',
  resetBtn: 'Restore original profile',
  intro:
    'Toggle one or more variables below to simulate how practical decisions change your viability score and recommended SERMIG route — without altering your submitted diagnostic.',
  impactKicker: 'Calculated impact in simulated scenario',
  newLeaderLabel: 'New leading route in scenario:',
  keptLeaderPrefix: 'Leading route unchanged:',
  keptLeaderSuffix: '· Comparison polygon updated in the radar chart above.',
  simulatedConfidence: 'Simulated confidence',
  fallbackRoute: 'Additional review',
  levers: {
    protocolar_brasil: {
      label: 'File from Brazil (Abroad)',
      description:
        'Simulates digital SERMIG filing from outside Chile, avoiding tourist-stay restrictions.',
    },
    entrar_turista: {
      label: 'Test entering Chile as a tourist',
      description:
        'Shows the Law No. 21,325 impact of trying to apply from inside Chile without a legal exemption.',
    },
    oferta_trabalho: {
      label: 'Hold a formal job offer or contract',
      description:
        'Adds a notarized offer from a Chilean employer to your eligibility scenario.',
    },
    passaporte_12m: {
      label: 'Renewed passport (24 months validity)',
      description:
        'Removes document-readiness penalties from a soon-to-expire passport.',
    },
    vinculo_familiar: {
      label: 'Formalized family tie in Chile',
      description:
        'Simulates marriage, civil union (AUC), or an officially registered Chilean child.',
    },
    aplicacao_individual: {
      label: 'Apply first as a solo applicant',
      description:
        'Compares document complexity between a solo filing and a joint family application.',
    },
  },
};

const WHAT_IF_ES: PublicWhatIfCopy = {
  kicker: 'Simulador Interactivo “¿Y si...?”',
  heading: 'Prueba escenarios y mira el impacto en vivo en el gráfico radar',
  resetBtn: 'Restaurar perfil original',
  intro:
    'Activa una o más variables para simular cómo decisiones prácticas cambian tu puntaje de viabilidad y la ruta recomendada por SERMIG, sin modificar tu diagnóstico enviado.',
  impactKicker: 'Impacto calculado en el escenario simulado',
  newLeaderLabel: 'Nueva ruta líder en el escenario:',
  keptLeaderPrefix: 'Ruta líder mantenida:',
  keptLeaderSuffix: '· Polígono comparativo actualizado en el gráfico radar superior.',
  simulatedConfidence: 'Confianza simulada',
  fallbackRoute: 'Análisis complementario',
  levers: {
    protocolar_brasil: {
      label: 'Postular desde Brasil (Exterior)',
      description:
        'Simula envío digital en SERMIG fuera de Chile, evitando restricciones de Permanencia Transitoria.',
    },
    entrar_turista: {
      label: 'Probar ingreso como turista en Chile',
      description:
        'Muestra el impacto de la Ley Nº 21.325 al solicitar residencia dentro de Chile sin excepción legal.',
    },
    oferta_trabalho: {
      label: 'Contar con contrato u oferta formal de trabajo',
      description:
        'Agrega una propuesta formal notariada de empresa chilena al escenario de elegibilidad.',
    },
    passaporte_12m: {
      label: 'Pasaporte renovado (24 meses de vigencia)',
      description:
        'Elimina penalizaciones documentales por pasaporte próximo a vencer.',
    },
    vinculo_familiar: {
      label: 'Vínculo familiar formalizado en Chile',
      description:
        'Simula matrimonio, Acuerdo de Unión Civil o hijo(a) chileno(a) inscrito oficialmente.',
    },
    aplicacao_individual: {
      label: 'Postular primero como titular individual',
      description:
        'Compara la complejidad documental entre trámite individual y familiar simultáneo.',
    },
  },
};

export function getPublicWhatIfCopy(locale: SiteLocale): PublicWhatIfCopy {
  return pickLocaleCopy(locale, {
    'pt-BR': WHAT_IF_PT,
    'en-US': WHAT_IF_EN,
    'es-CL': WHAT_IF_ES,
  });
}

export interface DiagnosticPublicReportCopy {
  protocolPreliminary: string;
  dossierTitle: string;
  dossierSubtitle: string;
  protocolLabel: string;
  confidenceLabel: string;
  preparedFor: string;
  officialSermigName: string;
  viabilityIndex: string;
  fitHigh: string;
  fitModerate: string;
  fitLow: string;
  locationLabel: string;
  compositionLabel: string;
  horizonLabel: string;
  exportPdfBtn: string;
  generatingPdfBtn: string;
  previewPdfBtn: string;
  openingPdfBtn: string;
  copySummaryBtn: string;
  copiedSummaryBtn: string;
  closeBtn: string;
  pdfDownloaded: (filename: string) => string;
  pdfGenError: string;
  pdfPreviewTitle: string;
  pdfPreviewError: string;
  pdfFallbackModalTitle: string;
  paramLocationTitle: string;
  paramWorkTitle: string;
  paramWorkUnknown: string;
  paramWorkYes: string;
  paramWorkNo: string;
  paramPermanentTitle: string;
  paramPermanentUnknown: string;
  paramPermanentYes: string;
  paramPermanentNo: string;
  paramTimelineTitle: string;
  paramTimelineFallback: string;
  criticalAlertTitle: string;
  smartBriefKicker: string;
  strengthLabel: string;
  bottleneckLabel: string;
  balancedTitle: string;
  balancedDesc: string;
  nextMovesHeading: string;
  radarKicker: string;
  radarHeading: string;
  consolidatedTotal: string;
  pointsSuffix: string;
  strengthsTitle: string;
  strengthsFallback: string;
  attentionTitle: string;
  attentionFallback: string;
  roadmapKicker: string;
  roadmapHeading: string;
  phasePrefix: string;
  deadlinesHeading: string;
  deadlinesRef: string;
  deadlineItems: ReadonlyArray<{ badge: string; title: string; desc: string }>;
  legalMatrixKicker: string;
  legalMatrixHeading: (count: number) => string;
  legalMatrixSummary: (apostille: number, translation: number, waived: number) => string;
  apostilleLabel: string;
  translationLabel: string;
  validityLabel: string;
  legalBasisLabel: string;
  familyRulesHeading: string;
  familyRulesSub: string;
  orderKicker: string;
  orderHeading: string;
  orderNote: string;
  orderSteps: ReadonlyArray<{ tag: string; title: string; desc: string }>;
  plainLegalKicker: string;
  plainLegalHeading: string;
  openLegalBaseBtn: (count: number) => string;
  toneBenefit: string;
  toneAttention: string;
  toneInfo: string;
  inPracticeLabel: string;
  comparisonKicker: string;
  comparisonHeading: string;
  comparisonNote: string;
  colSubcategory: string;
  colInsideChile: string;
  colFit: string;
  mainRouteTag: string;
  deliverablesHeading: string;
  nextStepKicker: string;
  nextStepHeading: string;
  nextStepIntroLead: string;
  nextStepIntroMid: string;
  nextStepIntroEnd: string;
  guidedName: string;
  guidedBadge: string;
  guidedSub: string;
  guidedSermigLead: string;
  guidedSermigDesc: string;
  guidedCta: string;
  fullName: string;
  fullBadgeSuffix: string;
  fullSub: string;
  fullSermigLead: string;
  fullSermigDesc: string;
  fullCta: string;
  scheduleBtn: string;
  portalBtn: string;
  editAnswersBtn: string;
  restartBtn: string;
  waPlanText: (empresa: string, protocolo: string, route: string, score: number, plan: string) => string;
  copyLines: {
    header: string;
    protocol: string;
    issued: string;
    applicant: string;
    route: string;
    index: string;
    confidence: string;
    profile: string;
    attention: string;
  };
}

const REPORT_PT: DiagnosticPublicReportCopy = {
  protocolPreliminary: 'PRELIMINAR',
  dossierTitle: 'Dossiê de Elegibilidade Migratória',
  dossierSubtitle: 'Dossiê Preliminar de Elegibilidade Migratória',
  protocolLabel: 'Protocolo',
  confidenceLabel: 'Confiança',
  preparedFor: 'Preparado para',
  officialSermigName: 'Designação oficial SERMIG:',
  viabilityIndex: 'Índice de Viabilidade',
  fitHigh: 'Alta aderência',
  fitModerate: 'Viável c/ plano',
  fitLow: 'Requer estratégia',
  locationLabel: 'Localização:',
  compositionLabel: 'Composição:',
  horizonLabel: 'Horizonte:',
  exportPdfBtn: 'Exportar Diagnóstico PDF (2 Páginas)',
  generatingPdfBtn: 'Gerando PDF...',
  previewPdfBtn: 'Pré-visualizar PDF',
  openingPdfBtn: 'Abrindo...',
  copySummaryBtn: 'Copiar resumo',
  copiedSummaryBtn: 'Resumo copiado',
  closeBtn: 'Fechar',
  pdfDownloaded: (filename) => `Diagnóstico migratório completo em PDF (2 páginas) baixado (${filename}).`,
  pdfGenError: 'Não foi possível gerar o diagnóstico em PDF.',
  pdfPreviewTitle: 'Diagnóstico Migratório Completo D&M Integra (PDF 2 Páginas)',
  pdfPreviewError: 'Não foi possível abrir a pré-visualização em PDF.',
  pdfFallbackModalTitle: 'Dossiê de Elegibilidade Migratória',
  paramLocationTitle: 'Local de Protocolo',
  paramWorkTitle: 'Autorização de Trabalho',
  paramWorkUnknown: 'Conforme subcategoria',
  paramWorkYes: 'Sim · Atividade remunerada liberada',
  paramWorkNo: 'Não · Restrita a esta categoria',
  paramPermanentTitle: 'Residência Definitiva',
  paramPermanentUnknown: 'Sob validação técnica',
  paramPermanentYes: 'Elegível cumprindo prazo legal',
  paramPermanentNo: 'Exige mudança de subcategoria',
  paramTimelineTitle: 'Referência de Prazo SERMIG',
  paramTimelineFallback: 'Conforme fila oficial SERMIG',
  criticalAlertTitle: 'Ponto de Atenção Prioritário no Seu Perfil',
  smartBriefKicker: 'Síntese Estratégica Inteligente',
  strengthLabel: 'Principal ponto forte',
  bottleneckLabel: 'Alavanca de melhoria',
  balancedTitle: 'Perfil equilibrado nos 7 pilares',
  balancedDesc:
    'Nenhum gargalo crítico detectado no enquadramento preliminar — foco total na ordem correta de certidões e apostilamento.',
  nextMovesHeading: '3 movimentos práticos recomendados agora',
  radarKicker: 'Raio-X de Viabilidade',
  radarHeading: 'Gráfico Radar & Pilares Técnicos da Pontuação',
  consolidatedTotal: 'Total consolidado:',
  pointsSuffix: 'pontos',
  strengthsTitle: 'Por que esta rota se destaca no seu perfil',
  strengthsFallback: 'Enquadramento preliminar compatível com as normas vigentes do SERMIG.',
  attentionTitle: 'Pontos de verificação antes de emitir certidões',
  attentionFallback:
    'Não identificamos bloqueios críticos imediatos nas respostas informadas. A etapa decisiva agora é validar validade de antecedentes (60 dias), apostilamento e sequência correta de protocolo para evitar exigências do SERMIG.',
  roadmapKicker: 'Visão Estruturada da Jornada',
  roadmapHeading: 'Roteiro Macro do Processo em 4 Fases',
  phasePrefix: 'FASE 0',
  deadlinesHeading: 'Radar de Validades & Prazos Críticos — SERMIG / Ley Nº 21.325',
  deadlinesRef: 'Referência operacional Brasil – Chile',
  deadlineItems: [
    {
      badge: '60 dias',
      title: 'Antecedentes Polícia Federal',
      desc: 'Certidão vence rápido no SERMIG; deve ser emitida por último, imediatamente antes do protocolo.',
    },
    {
      badge: 'Haia CNJ',
      title: 'Apostilamento Obrigatório',
      desc: 'Certidões civis e antecedentes emitidos no Brasil exigem Apostila da Haia com QR Code legível.',
    },
    {
      badge: '90 dias',
      title: 'Ingresso pós-Estampado',
      desc: 'Após aprovação e download do Estampado Electrónico, respeite o prazo legal para entrada no Chile.',
    },
    {
      badge: '30 dias',
      title: 'Emissão da Cédula (RUT)',
      desc: 'Prazo legal após o ingresso no Chile para agendar e solicitar sua Cédula de Identidade / RUT.',
    },
  ],
  legalMatrixKicker: 'Legalização Documental Brasil – Chile · Haia CNJ & Decreto Nº 5.852/2006',
  legalMatrixHeading: (count) => `Matriz de Apostila de Haia, Tradução & Validade (${count} documento(s))`,
  legalMatrixSummary: (a, t, w) =>
    `${a} apostila(s) obrigatória(s) · ${t} tradução(ões) oficial(is)${w > 0 ? ` · ${w} disp. Mercosul` : ''}`,
  apostilleLabel: 'Apostila:',
  translationLabel: 'Tradução:',
  validityLabel: 'Validade:',
  legalBasisLabel: 'Base legal:',
  familyRulesHeading: 'Regras Familiares & Documentação por Idade (Ley Nº 21.325 Art. 74)',
  familyRulesSub: 'Enquadramento individual do titular e cada dependente informado',
  orderKicker: 'Sequência para Evitar Vencimento de Documentos',
  orderHeading: 'Ordem prática recomendada antes do protocolo no SERMIG',
  orderNote: 'Evita reemissão de taxas e cartório',
  orderSteps: [
    {
      tag: 'PASSO 01',
      title: 'Passaporte & Certidões Civis',
      desc: 'Verifique validade do passaporte (ideal ≥ 12 meses) e emita certidões de nascimento/casamento atualizadas.',
    },
    {
      tag: 'PASSO 02',
      title: 'Apostila da Haia (CNJ)',
      desc: 'Apostile em cartório brasileiro habilitado todas as certidões e vínculos com QR Code legível em PDF colorido.',
    },
    {
      tag: 'PASSO 03 · POR ÚLTIMO',
      title: 'Antecedentes PF (60 dias)',
      desc: 'Emita e apostile os antecedentes criminais somente quando todo o restante estiver pronto para protocolar.',
    },
  ],
  plainLegalKicker: 'Base Legal Aplicada ao Seu Perfil · Sem Juridiquês',
  plainLegalHeading: 'O que as leis do Chile, do Brasil e do Mercosul dizem no seu caso',
  openLegalBaseBtn: (count) => `Ver Base Legal Oficial (${count} fontes)`,
  toneBenefit: 'Direito / Facilidade',
  toneAttention: 'Regra crítica',
  toneInfo: 'Prazo / Procedimento',
  inPracticeLabel: 'Na prática:',
  comparisonKicker: 'Comparativo de Enquadramento SERMIG',
  comparisonHeading: 'Rota principal recomendada vs. rotas alternativas avaliadas',
  comparisonNote: 'Análise jurídica integral liberada na consultoria',
  colSubcategory: 'Subcategoria SERMIG',
  colInsideChile: 'Pedido dentro do Chile',
  colFit: 'Aderência ao Perfil',
  mainRouteTag: '· Rota Principal',
  deliverablesHeading: 'Entregáveis técnicos liberados ao contratar a consultoria',
  nextStepKicker: 'Próximo passo — Escolha como prefere conduzir seu processo',
  nextStepHeading: 'Transforme este diagnóstico em um processo seguro e bem protocolado',
  nextStepIntroLead: 'Opte pela',
  nextStepIntroMid: '(você protocola com nossa conferência técnica e checklist exato) ou pela',
  nextStepIntroEnd: '(nossa equipe executa e acompanha todas as etapas por você).',
  guidedName: 'Consultoria Orientativa',
  guidedBadge: 'Autonomia acompanhada',
  guidedSub: 'Ideal para quem prefere protocolar com nossa conferência técnica.',
  guidedSermigLead: 'Protocolo SERMIG:',
  guidedSermigDesc: 'realizado pelo próprio cliente com nosso guia técnico e auditoria prévia dos documentos.',
  guidedCta: 'Falar sobre Consultoria Orientativa',
  fullName: 'Consultoria Completa',
  fullBadgeSuffix: '· Execução integral',
  fullSub: 'Condução ponta a ponta pela equipe D&M até a emissão da Cédula / RUT.',
  fullSermigLead: 'Protocolo SERMIG:',
  fullSermigDesc: 'conduzido integralmente pela nossa equipe, do dossiê ao Estampado Eletrônico e Cédula.',
  fullCta: 'Falar sobre Consultoria Completa',
  scheduleBtn: 'Agendar conversa inicial',
  portalBtn: 'Já contratei — acessar Portal',
  editAnswersBtn: 'Editar respostas',
  restartBtn: 'Refazer do zero',
  waPlanText: (empresa, protocolo, route, score, plan) =>
    `Olá! Concluí o Diagnóstico Gratuito na ${empresa} (Protocolo #${protocolo} · ${route} · Viabilidade ${score}/100) e quero saber mais sobre a ${plan}.`,
  copyLines: {
    header: 'Dossiê Preliminar de Elegibilidade Migratória',
    protocol: 'Protocolo',
    issued: 'Emitido em',
    applicant: 'Interessado(a)',
    route: 'Rota principal sugerida',
    index: 'Índice de viabilidade preliminar',
    confidence: 'Confiança',
    profile: 'Perfil',
    attention: 'Ponto de atenção',
  },
};

const REPORT_EN: DiagnosticPublicReportCopy = {
  protocolPreliminary: 'PRELIMINARY',
  dossierTitle: 'Immigration Eligibility Dossier',
  dossierSubtitle: 'Preliminary Immigration Eligibility Dossier',
  protocolLabel: 'Protocol',
  confidenceLabel: 'Confidence',
  preparedFor: 'Prepared for',
  officialSermigName: 'Official SERMIG designation:',
  viabilityIndex: 'Viability Index',
  fitHigh: 'Strong fit',
  fitModerate: 'Viable w/ plan',
  fitLow: 'Needs strategy',
  locationLabel: 'Location:',
  compositionLabel: 'Household:',
  horizonLabel: 'Timeline:',
  exportPdfBtn: 'Export Diagnostic PDF (2 Pages)',
  generatingPdfBtn: 'Generating PDF...',
  previewPdfBtn: 'Preview PDF',
  openingPdfBtn: 'Opening...',
  copySummaryBtn: 'Copy summary',
  copiedSummaryBtn: 'Summary copied',
  closeBtn: 'Close',
  pdfDownloaded: (filename) => `Full immigration diagnostic PDF (2 pages) downloaded (${filename}).`,
  pdfGenError: 'Could not generate the diagnostic PDF.',
  pdfPreviewTitle: 'Full D&M Integra Immigration Diagnostic (2-Page PDF)',
  pdfPreviewError: 'Could not open the PDF preview.',
  pdfFallbackModalTitle: 'Immigration Eligibility Dossier',
  paramLocationTitle: 'Filing Location',
  paramWorkTitle: 'Work Authorization',
  paramWorkUnknown: 'Per subcategory',
  paramWorkYes: 'Yes · Paid work allowed',
  paramWorkNo: 'No · Restricted for this category',
  paramPermanentTitle: 'Permanent Residency',
  paramPermanentUnknown: 'Under technical review',
  paramPermanentYes: 'Eligible upon meeting legal term',
  paramPermanentNo: 'Requires subcategory change',
  paramTimelineTitle: 'SERMIG Reference Timeline',
  paramTimelineFallback: 'Per official SERMIG queue',
  criticalAlertTitle: 'Priority Attention Point in Your Profile',
  smartBriefKicker: 'Smart Strategic Brief',
  strengthLabel: 'Top strength',
  bottleneckLabel: 'Improvement lever',
  balancedTitle: 'Balanced profile across all 7 pillars',
  balancedDesc:
    'No critical bottleneck detected in preliminary screening — focus on the right certificate issuance and apostille order.',
  nextMovesHeading: '3 recommended practical moves right now',
  radarKicker: 'Viability Breakdown',
  radarHeading: 'Radar Chart & Technical Scoring Pillars',
  consolidatedTotal: 'Consolidated total:',
  pointsSuffix: 'points',
  strengthsTitle: 'Why this route stands out for your profile',
  strengthsFallback: 'Preliminary fit aligns with current SERMIG regulations.',
  attentionTitle: 'Checks to complete before issuing certificates',
  attentionFallback:
    'No immediate critical blockers were identified from your answers. The decisive step now is verifying criminal clearance validity (60 days), apostilles, and filing order to prevent SERMIG observations.',
  roadmapKicker: 'Structured Journey Overview',
  roadmapHeading: '4-Phase Process Roadmap',
  phasePrefix: 'PHASE 0',
  deadlinesHeading: 'Critical Validity & Deadline Radar — SERMIG / Law No. 21,325',
  deadlinesRef: 'Brazil – Chile operational reference',
  deadlineItems: [
    {
      badge: '60 days',
      title: 'Federal Police Clearance',
      desc: 'Expires quickly at SERMIG; issue it last, right before submitting your filing.',
    },
    {
      badge: 'Hague CNJ',
      title: 'Mandatory Apostille',
      desc: 'Brazilian civil and criminal certificates require a Hague Apostille with a readable QR code.',
    },
    {
      badge: '90 days',
      title: 'Entry after Estampado',
      desc: 'After approval and downloading the Estampado Electrónico, enter Chile within the legal window.',
    },
    {
      badge: '30 days',
      title: 'National ID (RUT) Issuance',
      desc: 'Legal deadline after arriving in Chile to schedule and request your Chilean ID / RUT.',
    },
  ],
  legalMatrixKicker: 'Brazil – Chile Legalization · Hague CNJ & Decree No. 5,852/2006',
  legalMatrixHeading: (count) => `Hague Apostille, Translation & Validity Matrix (${count} document(s))`,
  legalMatrixSummary: (a, t, w) =>
    `${a} required apostille(s) · ${t} official translation(s)${w > 0 ? ` · ${w} Mercosur waived` : ''}`,
  apostilleLabel: 'Apostille:',
  translationLabel: 'Translation:',
  validityLabel: 'Validity:',
  legalBasisLabel: 'Legal basis:',
  familyRulesHeading: 'Family Rules & Age-Based Documents (Law No. 21,325 Art. 74)',
  familyRulesSub: 'Individual classification for the primary applicant and each dependent',
  orderKicker: 'Sequence to Prevent Expired Documents',
  orderHeading: 'Recommended issuance order before filing with SERMIG',
  orderNote: 'Avoids reissuing certificates and duplicate notary fees',
  orderSteps: [
    {
      tag: 'STEP 01',
      title: 'Passport & Civil Certificates',
      desc: 'Check passport validity (ideally ≥ 12 months) and request updated birth/marriage certificates.',
    },
    {
      tag: 'STEP 02',
      title: 'Hague Apostille (CNJ)',
      desc: 'Apostille all civil certificates and ties at an authorized notary with readable QR codes in color PDF.',
    },
    {
      tag: 'STEP 03 · LAST',
      title: 'Criminal Clearance (60 days)',
      desc: 'Issue and apostille criminal background checks only once everything else is ready to submit.',
    },
  ],
  plainLegalKicker: 'Legal Basis for Your Profile · Plain Language',
  plainLegalHeading: 'What Chilean, Brazilian, and Mercosur laws say about your case',
  openLegalBaseBtn: (count) => `View Official Legal Base (${count} sources)`,
  toneBenefit: 'Right / Advantage',
  toneAttention: 'Critical rule',
  toneInfo: 'Deadline / Procedure',
  inPracticeLabel: 'In practice:',
  comparisonKicker: 'SERMIG Eligibility Comparison',
  comparisonHeading: 'Recommended primary route vs. evaluated alternatives',
  comparisonNote: 'Full legal review included with advisory',
  colSubcategory: 'SERMIG Subcategory',
  colInsideChile: 'Filing Inside Chile',
  colFit: 'Profile Fit',
  mainRouteTag: '· Primary Route',
  deliverablesHeading: 'Technical deliverables unlocked with advisory',
  nextStepKicker: 'Next step — Choose how to run your process',
  nextStepHeading: 'Turn this diagnostic into a safe, properly filed application',
  nextStepIntroLead: 'Choose',
  nextStepIntroMid: '(you file with our technical review and exact checklist) or',
  nextStepIntroEnd: '(our team executes and tracks every stage for you).',
  guidedName: 'Guided Advisory',
  guidedBadge: 'Guided autonomy',
  guidedSub: 'Best if you prefer filing yourself with our technical review.',
  guidedSermigLead: 'SERMIG filing:',
  guidedSermigDesc: 'submitted by you with our technical guide and pre-filing document audit.',
  guidedCta: 'Ask about Guided Advisory',
  fullName: 'Full-Service Advisory',
  fullBadgeSuffix: '· End-to-end execution',
  fullSub: 'End-to-end management by the D&M team through your Chilean ID / RUT.',
  fullSermigLead: 'SERMIG filing:',
  fullSermigDesc: 'handled end to end by our team, from dossier assembly to Estampado and RUT.',
  fullCta: 'Ask about Full-Service Advisory',
  scheduleBtn: 'Schedule initial call',
  portalBtn: 'Already a client — open Portal',
  editAnswersBtn: 'Edit answers',
  restartBtn: 'Start over',
  waPlanText: (empresa, protocolo, route, score, plan) =>
    `Hello! I completed the Free Diagnostic at ${empresa} (Protocol #${protocolo} · ${route} · Viability ${score}/100) and would like to learn more about ${plan}.`,
  copyLines: {
    header: 'Preliminary Immigration Eligibility Dossier',
    protocol: 'Protocol',
    issued: 'Issued on',
    applicant: 'Applicant',
    route: 'Primary suggested route',
    index: 'Preliminary viability index',
    confidence: 'Confidence',
    profile: 'Profile',
    attention: 'Attention point',
  },
};

const REPORT_ES: DiagnosticPublicReportCopy = {
  protocolPreliminary: 'PRELIMINAR',
  dossierTitle: 'Dossier de Elegibilidad Migratoria',
  dossierSubtitle: 'Dossier Preliminar de Elegibilidad Migratoria',
  protocolLabel: 'Protocolo',
  confidenceLabel: 'Confianza',
  preparedFor: 'Preparado para',
  officialSermigName: 'Denominación oficial SERMIG:',
  viabilityIndex: 'Índice de Viabilidad',
  fitHigh: 'Alta afinidad',
  fitModerate: 'Viable c/ plan',
  fitLow: 'Requiere estrategia',
  locationLabel: 'Ubicación:',
  compositionLabel: 'Composición:',
  horizonLabel: 'Horizonte:',
  exportPdfBtn: 'Exportar Diagnóstico PDF (2 Páginas)',
  generatingPdfBtn: 'Generando PDF...',
  previewPdfBtn: 'Vista previa PDF',
  openingPdfBtn: 'Abriendo...',
  copySummaryBtn: 'Copiar resumen',
  copiedSummaryBtn: 'Resumen copiado',
  closeBtn: 'Cerrar',
  pdfDownloaded: (filename) => `Diagnóstico migratorio completo (2 páginas PDF) descargado (${filename}).`,
  pdfGenError: 'No fue posible generar el diagnóstico en PDF.',
  pdfPreviewTitle: 'Diagnóstico Migratorio Completo D&M Integra (PDF 2 Páginas)',
  pdfPreviewError: 'No fue posible abrir la vista previa en PDF.',
  pdfFallbackModalTitle: 'Dossier de Elegibilidad Migratoria',
  paramLocationTitle: 'Lugar de Postulación',
  paramWorkTitle: 'Autorización Laboral',
  paramWorkUnknown: 'Según subcategoría',
  paramWorkYes: 'Sí · Actividad remunerada habilitada',
  paramWorkNo: 'No · Restringida a esta categoría',
  paramPermanentTitle: 'Residencia Definitiva',
  paramPermanentUnknown: 'Bajo validación técnica',
  paramPermanentYes: 'Elegible cumpliendo plazo legal',
  paramPermanentNo: 'Exige cambio de subcategoría',
  paramTimelineTitle: 'Referencia de Plazo SERMIG',
  paramTimelineFallback: 'Según cola oficial SERMIG',
  criticalAlertTitle: 'Punto de Atención Prioritario en Tu Perfil',
  smartBriefKicker: 'Síntesis Estratégica Inteligente',
  strengthLabel: 'Principal fortaleza',
  bottleneckLabel: 'Palanca de mejora',
  balancedTitle: 'Perfil equilibrado en los 7 pilares',
  balancedDesc:
    'No se detectaron cuellos de botella críticos en la evaluación preliminar — foco en el orden correcto de certificados y apostillas.',
  nextMovesHeading: '3 pasos prácticos recomendados ahora',
  radarKicker: 'Radiografía de Viabilidad',
  radarHeading: 'Gráfico Radar y Pilares Técnicos del Puntaje',
  consolidatedTotal: 'Total consolidado:',
  pointsSuffix: 'puntos',
  strengthsTitle: 'Por qué esta ruta destaca en tu perfil',
  strengthsFallback: 'Enmarque preliminar compatible con las normas vigentes de SERMIG.',
  attentionTitle: 'Puntos a verificar antes de emitir certificados',
  attentionFallback:
    'No identificamos bloqueos críticos inmediatos según tus respuestas. El paso decisivo ahora es validar la vigencia de antecedentes (60 días), apostillas y secuencia de postulación.',
  roadmapKicker: 'Visión Estructurada del Proceso',
  roadmapHeading: 'Hoja de Ruta Macro en 4 Fases',
  phasePrefix: 'FASE 0',
  deadlinesHeading: 'Radar de Vigencias y Plazos Críticos — SERMIG / Ley Nº 21.325',
  deadlinesRef: 'Referencia operativa Brasil – Chile',
  deadlineItems: [
    {
      badge: '60 días',
      title: 'Antecedentes Policía Federal',
      desc: 'Vence rápido en SERMIG; debe emitirse al final, justo antes de postular.',
    },
    {
      badge: 'Haya CNJ',
      title: 'Apostilla Obligatoria',
      desc: 'Certificados civiles y antecedentes emitidos en Brasil exigen Apostilla de La Haya con QR legible.',
    },
    {
      badge: '90 días',
      title: 'Ingreso post-Estampado',
      desc: 'Tras la aprobación y descarga del Estampado Electrónico, respeta el plazo legal para entrar a Chile.',
    },
    {
      badge: '30 días',
      title: 'Emisión de Cédula (RUT)',
      desc: 'Plazo legal tras ingresar a Chile para agendar y solicitar tu Cédula de Identidad / RUT.',
    },
  ],
  legalMatrixKicker: 'Legalización Documental Brasil – Chile · Haya CNJ y Decreto Nº 5.852/2006',
  legalMatrixHeading: (count) => `Matriz de Apostilla de La Haya, Traducción y Vigencia (${count} documento(s))`,
  legalMatrixSummary: (a, t, w) =>
    `${a} apostilla(s) obligatoria(s) · ${t} traducción(es) oficial(es)${w > 0 ? ` · ${w} exento Mercosur` : ''}`,
  apostilleLabel: 'Apostilla:',
  translationLabel: 'Traducción:',
  validityLabel: 'Vigencia:',
  legalBasisLabel: 'Base legal:',
  familyRulesHeading: 'Reglas Familiares y Documentación por Edad (Ley Nº 21.325 Art. 74)',
  familyRulesSub: 'Evaluación individual del titular y cada dependiente informado',
  orderKicker: 'Secuencia para Evitar Vencimiento de Documentos',
  orderHeading: 'Orden práctico recomendado antes de postular en SERMIG',
  orderNote: 'Evita reemisión de certificados y tasas notariales',
  orderSteps: [
    {
      tag: 'PASO 01',
      title: 'Pasaporte y Certificados Civiles',
      desc: 'Verifica vigencia del pasaporte (ideal ≥ 12 meses) y emite certificados de nacimiento/matrimonio actualizados.',
    },
    {
      tag: 'PASO 02',
      title: 'Apostilla de La Haya (CNJ)',
      desc: 'Apostilla en notaría habilitada todos los certificados y vínculos con QR legible en PDF a color.',
    },
    {
      tag: 'PASO 03 · AL FINAL',
      title: 'Antecedentes PF (60 días)',
      desc: 'Emite y apostilla los antecedentes penales solo cuando todo lo demás esté listo para postular.',
    },
  ],
  plainLegalKicker: 'Base Legal Aplicada a Tu Perfil · Sin Tecnicismos',
  plainLegalHeading: 'Qué dicen las leyes de Chile, Brasil y Mercosur en tu caso',
  openLegalBaseBtn: (count) => `Ver Base Legal Oficial (${count} fuentes)`,
  toneBenefit: 'Derecho / Facilidad',
  toneAttention: 'Regla crítica',
  toneInfo: 'Plazo / Procedimiento',
  inPracticeLabel: 'En la práctica:',
  comparisonKicker: 'Comparativo de Subcategorías SERMIG',
  comparisonHeading: 'Ruta principal recomendada vs. alternativas evaluadas',
  comparisonNote: 'Análisis jurídico completo incluido en la asesoría',
  colSubcategory: 'Subcategoría SERMIG',
  colInsideChile: 'Postulación en Chile',
  colFit: 'Afinidad al Perfil',
  mainRouteTag: '· Ruta Principal',
  deliverablesHeading: 'Entregables técnicos incluidos al contratar la asesoría',
  nextStepKicker: 'Próximo paso — Elige cómo conducir tu trámite',
  nextStepHeading: 'Convierte este diagnóstico en un proceso seguro y bien presentado',
  nextStepIntroLead: 'Elige la',
  nextStepIntroMid: '(postulas con nuestra revisión técnica y checklist exacto) o la',
  nextStepIntroEnd: '(nuestro equipo ejecuta y acompaña cada etapa por ti).',
  guidedName: 'Asesoría Orientativa',
  guidedBadge: 'Autonomía acompañada',
  guidedSub: 'Ideal para quienes prefieren postular con nuestra revisión técnica.',
  guidedSermigLead: 'Postulación SERMIG:',
  guidedSermigDesc: 'realizada por el propio cliente con nuestra guía técnica y auditoría previa.',
  guidedCta: 'Consultar Asesoría Orientativa',
  fullName: 'Asesoría Completa',
  fullBadgeSuffix: '· Ejecución integral',
  fullSub: 'Gestión de principio a fin por el equipo D&M hasta obtener la Cédula / RUT.',
  fullSermigLead: 'Postulación SERMIG:',
  fullSermigDesc: 'gestionada íntegramente por nuestro equipo, del dossier al Estampado y Cédula.',
  fullCta: 'Consultar Asesoría Completa',
  scheduleBtn: 'Agendar conversación inicial',
  portalBtn: 'Ya contraté — ir al Portal',
  editAnswersBtn: 'Editar respuestas',
  restartBtn: 'Reiniciar desde cero',
  waPlanText: (empresa, protocolo, route, score, plan) =>
    `¡Hola! Completé el Diagnóstico Gratuito en ${empresa} (Protocolo #${protocolo} · ${route} · Viabilidad ${score}/100) y quiero saber más sobre la ${plan}.`,
  copyLines: {
    header: 'Dossier Preliminar de Elegibilidad Migratoria',
    protocol: 'Protocolo',
    issued: 'Emitido el',
    applicant: 'Interesado(a)',
    route: 'Ruta principal sugerida',
    index: 'Índice de viabilidad preliminar',
    confidence: 'Confianza',
    profile: 'Perfil',
    attention: 'Punto de atención',
  },
};

export function getDiagnosticPublicReportCopy(locale: SiteLocale): DiagnosticPublicReportCopy {
  return pickLocaleCopy(locale, {
    'pt-BR': REPORT_PT,
    'en-US': REPORT_EN,
    'es-CL': REPORT_ES,
  });
}

export function localizeProtocoloDentroLabel(raw: string | undefined, locale: SiteLocale): string {
  const val = (raw || '').trim();
  if (val === 'Sim') {
    return locale === 'en-US'
      ? 'Allowed inside Chile'
      : locale === 'es-CL'
        ? 'Permitido dentro de Chile'
        : 'Permitido dentro do Chile';
  }
  if (val === 'Não') {
    return locale === 'en-US'
      ? 'Apply from abroad (outside Chile)'
      : locale === 'es-CL'
        ? 'Postulación desde el exterior (fuera de Chile)'
        : 'Protocolo do exterior (fora do Chile)';
  }
  if (val === 'Condicional') {
    return locale === 'en-US'
      ? 'Conditional — depends on immigration status'
      : locale === 'es-CL'
        ? 'Condicional — depende de la situación migratoria'
        : 'Condicional — depende da situação migratória';
  }
  return locale === 'en-US'
    ? 'Under technical validation'
    : locale === 'es-CL'
      ? 'Bajo validación técnica'
      : 'Sob validação técnica';
}

export function localizePermiteDentroShort(raw: string | undefined, locale: SiteLocale): string {
  const val = (raw || '').trim();
  if (locale === 'pt-BR') return val || 'Condicional';
  if (val === 'Sim') return locale === 'en-US' ? 'Yes' : 'Sí';
  if (val === 'Não') return locale === 'en-US' ? 'No' : 'No';
  return 'Condicional' === val || !val
    ? locale === 'en-US'
      ? 'Conditional'
      : 'Condicional'
    : val;
}
