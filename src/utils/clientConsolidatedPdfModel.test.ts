import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildClientConsolidatedFilename,
  buildClientConsolidatedPdfModel,
  type ClientConsolidatedPdfInput,
  type LiveCostSimulationSnapshot,
} from './clientConsolidatedPdfModel';
import type {
  Budget,
  Case,
  CaseDocument,
  Client,
  ClientCostSimulation,
  Deadline,
  EmpresaConfig,
  FinancialRecord,
  UserProfile,
} from '../types/domain';
import type { CriticalDocumentAlertsSnapshot } from './criticalDocumentAlerts';
import type { ProcessEvolutionModel } from './processEvolutionModel';

const MOCK_EMPRESA: EmpresaConfig = {
  nome_empresa: 'DM Integra – Soluções Imigratórias',
  razao_social_cnpj_rut: '77.123.456-7',
  responsavel_tecnico: 'Dra. Daniela Mendes',
  endereco_cidade: 'Santiago · Chile',
  foro_comarca: 'Santiago',
  logoUrl: '',
  corPrimaria: '#070E1C',
  corDestaque: '#C9A86A',
  corFundo: '#F7F8FA',
  fontePrincipal: 'Inter',
  whatsapp: '+56 9 9999-0000',
  email: 'contato@dmintegra.com',
  siteInstagram: 'https://dmintegra.com',
  linkCalendly: 'https://calendly.com/dmintegra',
  emailGoogleAgenda: 'agenda@dmintegra.com',
  chavePix: 'contato@dmintegra.com',
  linkPagamentoCartao: 'https://pay.dmintegra.com',
  textoContratoPadrao: 'Contrato padrão',
  textoReciboPadrao: 'Recibo padrão',
  termoLgpd: 'Termo LGPD',
  termoLgpdVersao: '1.0',
  avisoLegal: 'Aviso legal',
  bloqueioProtocoloMinimo: 100,
  diasAlertaRevisaoLegal: 90,
};

const MOCK_USER: UserProfile = {
  uid: 'client-uid-1',
  nome: 'Mariana Souza',
  email: 'mariana.souza@example.com',
  role: 'cliente',
  status: 'ativo',
  createdAt: '2026-01-10T10:00:00Z',
};

const MOCK_CLIENT: Client = {
  id: 'cli-1',
  userId: 'client-uid-1',
  nomeCompleto: 'Mariana Souza Almeida',
  cpf: '123.456.789-00',
  email: 'mariana.souza@example.com',
  whatsapp: '+55 11 98888-7777',
  nacionalidade: 'Brasileira',
  objetivoChile: 'Residência Temporária — Trabalho',
  passaporte: { numero: 'FX123456', validade: '2027-08-15' },
  portalLiberado: true,
  statusAcessoPortal: 'Liberado',
  createdAt: '2026-01-10T10:00:00Z',
};

const MOCK_CASE: Case = {
  id: 'case-1',
  titulo: 'Residência Temporária — Vínculo Laboral',
  clientId: 'cli-1',
  tipoServico: 'Residência Temporal',
  subcategoriaIa: 'Residência Temporária — Vínculo Laboral',
  etapaPipeline: 6,
  statusSermig: 'Em trâmite',
  portalLiberado: true,
  modalidadeConsultoria: 'completa',
  relatorioViabilidadeLiberado: true,
  numeroPedidoSermig: 'SRM-2026-009841',
  dataProtocolo: '2026-02-20',
  prioridade: 'Alta',
  createdAt: '2026-01-12T10:00:00Z',
};

const MOCK_DOCS: CaseDocument[] = [
  {
    id: 'doc-1',
    caseId: 'case-1',
    clientId: 'cli-1',
    pessoa: 'Titular',
    nomeDocumento: 'Passaporte Válido',
    categoriaDoc: 'Identidade',
    etapaEsteira: '6 Aprovado para Protocolo',
    ordemEmissao: 1,
    validadeDias: 365,
    dataValidadeCalculada: '2027-08-15',
    apostilado: false,
    traduzido: false,
    exigeApostila: false,
    exigeTraducao: false,
    obrigatorio: true,
    peso: 5,
    versao: 1,
    status: 'Aprovado',
  },
  {
    id: 'doc-2',
    caseId: 'case-1',
    clientId: 'cli-1',
    pessoa: 'Titular',
    nomeDocumento: 'Antecedentes Criminais Apostilados',
    categoriaDoc: 'Antecedentes',
    etapaEsteira: '6 Aprovado para Protocolo',
    ordemEmissao: 2,
    validadeDias: 60,
    dataValidadeCalculada: '2026-04-05',
    apostilado: true,
    traduzido: false,
    exigeApostila: true,
    exigeTraducao: false,
    obrigatorio: true,
    peso: 5,
    versao: 1,
    status: 'Aprovado',
  },
  {
    id: 'doc-3',
    caseId: 'case-1',
    clientId: 'cli-1',
    pessoa: 'Titular',
    nomeDocumento: 'Contrato de Trabalho Autenticado',
    categoriaDoc: 'Identidade',
    etapaEsteira: '1 Aguardando Envio',
    ordemEmissao: 3,
    validadeDias: 90,
    apostilado: false,
    traduzido: false,
    exigeApostila: false,
    exigeTraducao: false,
    obrigatorio: true,
    peso: 4,
    versao: 1,
    status: 'Pendente',
  },
];

const MOCK_DEADLINES: Deadline[] = [
  {
    id: 'dl-1',
    caseId: 'case-1',
    clientId: 'cli-1',
    titulo: 'Renovar Certidão de Antecedentes',
    tipo: 'Validade Documento',
    dataLimite: '2026-04-05',
    concluido: false,
  },
  {
    id: 'dl-2',
    caseId: 'case-1',
    clientId: 'cli-1',
    titulo: 'Coleta de Biometria PDI',
    tipo: 'Entrada no Chile 90d',
    dataLimite: '2026-05-12',
    concluido: false,
  },
  {
    id: 'dl-3',
    caseId: 'case-1',
    clientId: 'cli-1',
    titulo: 'Triagem Inicial Concluída',
    tipo: 'Parcela/Reunião',
    dataLimite: '2026-01-15',
    concluido: true,
  },
];

const MOCK_BUDGETS: Budget[] = [
  {
    id: 'bud-1',
    clientId: 'cli-1',
    caseId: 'case-1',
    numeroOrcamento: 'ORC-2026-014',
    titulo: 'Assessoria Completa — Residência Temporária + RUT',
    tipoCobranca: 'Pacote Completo',
    moedaPrincipal: 'BRL',
    itens: [],
    desconto: 0,
    totalHonorarios: 4800,
    totalTaxas: 650,
    totalGeral: 5450,
    condicoesPagamento: 'Entrada 50% + 2x sem juros',
    validade: '2026-02-01',
    status: 'Aprovado',
    createdAt: '2026-01-12T10:00:00Z',
  },
  {
    id: 'bud-2',
    clientId: 'cli-1',
    caseId: 'case-1',
    numeroOrcamento: 'ORC-2026-019',
    titulo: 'Taxas Governamentais SERMIG / PDI',
    tipoCobranca: 'Por Serviço Escolhido',
    moedaPrincipal: 'CLP',
    itens: [],
    desconto: 0,
    totalHonorarios: 0,
    totalTaxas: 145000,
    totalGeral: 145000,
    condicoesPagamento: 'À vista via transferência',
    validade: '2026-03-01',
    status: 'Enviado ao Cliente',
    createdAt: '2026-02-10T10:00:00Z',
  },
  {
    id: 'bud-3',
    clientId: 'cli-1',
    caseId: 'case-1',
    numeroOrcamento: 'ORC-2026-009',
    titulo: 'Proposta Recusada Anterior',
    tipoCobranca: 'Por Etapa Realizada',
    moedaPrincipal: 'BRL',
    itens: [],
    desconto: 0,
    totalHonorarios: 9000,
    totalTaxas: 0,
    totalGeral: 9000,
    condicoesPagamento: 'À vista',
    validade: '2026-01-20',
    status: 'Recusado',
    createdAt: '2026-01-05T10:00:00Z',
  },
];

const MOCK_FINANCIALS: FinancialRecord[] = [
  {
    id: 'fin-1',
    clientId: 'cli-1',
    caseId: 'case-1',
    budgetId: 'bud-1',
    tipo: 'Honorários',
    descricao: 'Parcela 1/3 — Entrada Assessoria',
    valor: 2725,
    moeda: 'BRL',
    vencimento: '2026-01-15',
    dataPagamento: '2026-01-14',
    status: 'Pago',
    formaPagamento: 'Pix',
    createdAt: '2026-01-12T10:00:00Z',
  },
  {
    id: 'fin-2',
    clientId: 'cli-1',
    caseId: 'case-1',
    budgetId: 'bud-1',
    tipo: 'Honorários',
    descricao: 'Parcela 2/3 — Etapa Protocolo',
    valor: 1362.5,
    moeda: 'BRL',
    vencimento: '2026-02-15',
    status: 'Atrasado',
    formaPagamento: 'Pix',
    createdAt: '2026-01-12T10:00:00Z',
  },
  {
    id: 'fin-3',
    clientId: 'cli-1',
    caseId: 'case-1',
    budgetId: 'bud-1',
    tipo: 'Honorários',
    descricao: 'Parcela 3/3 — Conclusão RUT',
    valor: 1362.5,
    moeda: 'BRL',
    vencimento: '2026-04-15',
    status: 'Pendente',
    formaPagamento: 'Transferência',
    createdAt: '2026-01-12T10:00:00Z',
  },
  {
    id: 'fin-4',
    clientId: 'cli-1',
    caseId: 'case-1',
    budgetId: 'bud-2',
    tipo: 'Taxa SERMIG',
    descricao: 'Taxa SERMIG Residência',
    valor: 145000,
    moeda: 'CLP',
    vencimento: '2026-02-20',
    dataPagamento: '2026-02-19',
    status: 'Pago',
    formaPagamento: 'Transferência',
    createdAt: '2026-02-10T10:00:00Z',
  },
];

const MOCK_SIMULATIONS: ClientCostSimulation[] = [
  {
    id: 'sim-old',
    ownerUid: 'client-uid-1',
    title: 'Cenário Econômico — Viña del Mar',
    cityId: 'vina_valparaiso',
    housingProfile: 'studio_compacto',
    lifestyleTier: 'economico',
    healthPlan: 'fonasa',
    mobilityMode: 'transporte_publico',
    educationTier: 'publica_gratuita',
    seasonMode: 'media_anual',
    adults: 1,
    dependentsCount: 0,
    exchangeRateBrlClp: 175,
    monthlyClpTotal: 980000,
    monthlyBrlTotal: 5600,
    arrivalReserveClp: 2940000,
    arrivalReserveBrl: 16800,
    diagnosticBased: true,
    createdAt: '2026-01-20T12:00:00Z',
    updatedAt: '2026-01-20T12:00:00Z',
  },
  {
    id: 'sim-new',
    ownerUid: 'client-uid-1',
    title: 'Plano Providencia (Casal)',
    cityId: 'santiago_providencia',
    compareCityId: 'vina_valparaiso',
    housingProfile: 'depto_1_2q',
    lifestyleTier: 'equilibrado',
    healthPlan: 'isapre',
    mobilityMode: 'misto_apps',
    educationTier: 'publica_gratuita',
    seasonMode: 'inverno',
    adults: 2,
    dependentsCount: 0,
    exchangeRateBrlClp: 175,
    monthlyClpTotal: 1920000,
    monthlyBrlTotal: 10971,
    compareMonthlyClpTotal: 1510000,
    arrivalReserveClp: 5800000,
    arrivalReserveBrl: 33143,
    diagnosticBased: true,
    notes: 'Incluir calefação elétrica no inverno.',
    createdAt: '2026-03-01T14:00:00Z',
    updatedAt: '2026-03-02T14:00:00Z',
  },
];

const MOCK_LIVE_SIMULATION: LiveCostSimulationSnapshot = {
  title: 'Cenário Atual — Las Condes',
  cityId: 'santiago_providencia_las_condes',
  compareCityId: 'santiago_nunoa',
  housingProfile: 'casa_familia',
  lifestyleTier: 'confortavel',
  healthPlan: 'isapre',
  mobilityMode: 'carro_proprio',
  educationTier: 'particular_pagada',
  seasonMode: 'media_anual',
  adults: 2,
  dependentsCount: 1,
  exchangeRateBrlClp: 175,
  monthlyClpTotal: 3450000,
  monthlyBrlTotal: 19714,
  compareMonthlyClpTotal: 2780000,
  arrivalReserveClp: 9800000,
  arrivalReserveBrl: 56000,
};

const MOCK_ALERTS: CriticalDocumentAlertsSnapshot = {
  hasAlerts: true,
  highestSeverity: 'critical',
  criticalThresholdDays: 15,
  warningThresholdDays: 30,
  notificationFingerprint: 'critical:alert-1',
  counts: {
    total: 1,
    expired: 0,
    critical: 1,
    warning: 0,
  },
  items: [
    {
      id: 'alert-1',
      docId: 'doc-2',
      source: 'case_document',
      sourceLabel: 'Dossiê do Processo',
      titulo: 'Antecedentes Criminais Apostilados',
      titular: 'Mariana Souza Almeida',
      categoria: 'Antecedentes',
      obrigatorio: true,
      validadeDias: 60,
      dataValidadeIso: '2026-04-05',
      dataValidadeBR: '05/04/2026',
      daysRemaining: 12,
      severity: 'critical',
      severityLabel: 'Crítico',
      countdownLabel: 'Vence em 12 dias',
      guidance: 'Solicitar nova certidão apostilada antes da exigência do SERMIG.',
      recommendedAction: 'upload_case_doc',
    },
  ],
};

const MOCK_EVOLUTION: ProcessEvolutionModel = {
  modality: 'completa',
  points: [],
  recentMilestones: [
    {
      id: 'ms-1',
      dateIso: '2026-02-20',
      label: '20/02',
      fullDateLabel: '20/02/2026',
      progressoProcessoPct: 60,
      prontidaoDocumentalPct: 67,
      etapaNumero: 6,
      documentosAprovados: 2,
      documentosEnviados: 2,
      evento: 'Protocolo SERMIG Enviado',
      detalhe: 'Protocolo SRM-2026-009841 registrado no portal oficial.',
      marcoTipo: 'protocolo',
    },
  ],
  summary: {
    currentProcessPct: 60,
    currentReadinessPct: 67,
    currentStageNumber: 6,
    totalStages: 15,
    currentStageName: 'Protocolo SERMIG Enviado',
    deltaProcess30d: 25,
    deltaReadiness30d: 17,
    approvedDocsCount: 2,
    totalMandatoryDocsCount: 3,
    nextMilestoneLabel: 'Renovar Certidão de Antecedentes',
    nextMilestoneDateBR: '05/04/2026',
  },
};

test('buildClientConsolidatedPdfModel aggregates active case, alerts, multi-currency finance, and Chile cost simulations', () => {
  const input: ClientConsolidatedPdfInput = {
    empresa: MOCK_EMPRESA,
    userProfile: MOCK_USER,
    client: MOCK_CLIENT,
    activeCase: MOCK_CASE,
    docs: MOCK_DOCS,
    deadlines: MOCK_DEADLINES,
    budgets: MOCK_BUDGETS,
    financials: MOCK_FINANCIALS,
    costSimulations: MOCK_SIMULATIONS,
    liveCostSimulation: MOCK_LIVE_SIMULATION,
    criticalAlertsSnapshot: MOCK_ALERTS,
    processEvolution: MOCK_EVOLUTION,
    thermo: {
      notaGeral: 67,
      corHex: '#D97706',
      faixa: 'Em construção',
      porPessoa: [
        {
          pessoa: 'Titular',
          nota: 67,
          aprovados: 2,
          emAnalise: 0,
          pendentes: 1,
          totalObrigatorios: 3,
        },
      ],
      faltantesObrigatorios: 1,
      bloqueadoProtocolo: true,
    },
    portalStageLabel: 'Assessoria Completa',
    referenceDate: new Date('2026-03-24T12:00:00Z'),
  };

  const model = buildClientConsolidatedPdfModel(input);

  // Header & KPIs
  assert.equal(model.header.clientName, 'Mariana Souza Almeida');
  assert.equal(model.header.portalStageLabel, 'Assessoria Completa');
  assert.equal(model.header.sermigProtocol, 'SRM-2026-009841');
  assert.equal(model.kpis.processProgressPct, 60);
  assert.equal(model.kpis.docsReadinessPct, 67);
  assert.equal(model.kpis.criticalAlertsCount, 1);

  // Process section
  assert.equal(model.processStatus.hasActiveCase, true);
  assert.equal(model.processStatus.stages.length, 15);
  assert.equal(model.processStatus.stages[5].status, 'current');
  assert.equal(model.processStatus.stages[0].status, 'done');
  assert.equal(model.processStatus.stages[14].status, 'upcoming');
  assert.equal(model.processStatus.upcomingDeadlines.length, 2); // Excludes concluido: true
  assert.equal(model.processStatus.recentMilestones.length, 1);

  // Alerts section
  assert.equal(model.criticalAlerts.hasAlerts, true);
  assert.equal(model.criticalAlerts.counts.critical, 1);
  assert.equal(model.criticalAlerts.items.length, 1);

  // Finance section (multi-currency BRL + CLP, ignoring Recusado budget)
  assert.equal(model.advisoryFinance.hasData, true);
  assert.equal(model.advisoryFinance.totalsByCurrency.length, 2);
  const brlTotals = model.advisoryFinance.totalsByCurrency.find((t) => t.moeda === 'BRL');
  const clpTotals = model.advisoryFinance.totalsByCurrency.find((t) => t.moeda === 'CLP');
  assert.ok(brlTotals);
  assert.ok(clpTotals);
  assert.equal(brlTotals.totalOrcado, 5450); // Excludes bud-3 (Recusado: 9000)
  assert.equal(brlTotals.totalPago, 2725);
  assert.equal(brlTotals.totalAtrasado, 1362.5);
  assert.equal(brlTotals.totalPendente, 1362.5);
  assert.equal(brlTotals.totalAberto, 2725);
  assert.equal(clpTotals.totalOrcado, 145000);
  assert.equal(clpTotals.totalPago, 145000);
  assert.equal(clpTotals.totalAberto, 0);
  assert.equal(model.advisoryFinance.budgets.length, 3);
  assert.equal(model.advisoryFinance.payments.length, 4);

  // Cost of living section (live snapshot + sorted saved simulations)
  assert.equal(model.chileCostHistory.hasAny, true);
  assert.ok(model.chileCostHistory.liveScenario);
  assert.equal(model.chileCostHistory.liveScenario.isLive, true);
  assert.match(model.chileCostHistory.liveScenario.primaryCityName, /Las Condes/i);
  assert.ok(model.chileCostHistory.liveScenario.monthlyDiffLabel);
  assert.equal(model.chileCostHistory.savedSimulations.length, 2);
  // Newest first
  assert.equal(model.chileCostHistory.savedSimulations[0].id, 'sim-new');
  assert.equal(model.chileCostHistory.savedSimulations[1].id, 'sim-old');
  assert.match(model.chileCostHistory.savedSimulations[0].monthlyUfFmt, /UF/);
  assert.match(model.chileCostHistory.savedSimulations[0].driversSummary, /ISAPRE/i);

  // Filename
  const filename = buildClientConsolidatedFilename(
    MOCK_CLIENT.nomeCompleto,
    new Date('2026-03-24T12:00:00Z'),
  );
  assert.equal(filename, 'RESUMO_CONSOLIDADO_PROCESSO_CUSTOS_MARIANA_SOUZA_ALMEIDA_2026-03-24.pdf');
});

test('buildClientConsolidatedPdfModel handles pre-contract empty state cleanly without NaN or undefined', () => {
  const model = buildClientConsolidatedPdfModel({
    empresa: MOCK_EMPRESA,
    userProfile: MOCK_USER,
    client: null,
    activeCase: null,
    portalStageLabel: 'Diagnóstico Gratuito',
    referenceDate: new Date('2026-03-24T12:00:00Z'),
  });

  assert.equal(model.header.clientName, 'Mariana Souza');
  assert.equal(model.processStatus.hasActiveCase, false);
  assert.ok(model.processStatus.preContractNote && model.processStatus.preContractNote.length > 10);
  assert.equal(model.kpis.processProgressPct, 0);
  assert.equal(model.kpis.docsReadinessPct, 0);
  assert.equal(model.criticalAlerts.hasAlerts, false);
  assert.equal(model.kpis.alertsSummaryLabel, 'Nenhum vencimento crítico');
  assert.equal(model.advisoryFinance.hasData, false);
  assert.equal(model.advisoryFinance.totalsByCurrency.length, 0);
  assert.equal(model.chileCostHistory.hasAny, false);
  assert.equal(model.chileCostHistory.liveScenario, null);
  assert.equal(model.chileCostHistory.savedSimulations.length, 0);

  // Ensure serialized JSON never contains NaN or "undefined"
  const serialized = JSON.stringify(model);
  assert.equal(serialized.includes('NaN'), false);
  assert.equal(serialized.includes('undefined'), false);
});

test('buildClientConsolidatedPdfModel maps orientativa modality to 6 stages', () => {
  const orientativaCase: Case = {
    ...MOCK_CASE,
    modalidadeConsultoria: 'orientativa',
    etapaPipeline: 3,
  };

  const model = buildClientConsolidatedPdfModel({
    empresa: MOCK_EMPRESA,
    userProfile: MOCK_USER,
    client: MOCK_CLIENT,
    activeCase: orientativaCase,
  });

  assert.equal(model.processStatus.totalStages, 6);
  assert.equal(model.processStatus.stages.length, 6);
  assert.equal(model.processStatus.stages[0].status, 'done');
  assert.equal(model.processStatus.stages[1].status, 'done');
  assert.equal(model.processStatus.stages[2].status, 'current');
  assert.equal(model.processStatus.stages[3].status, 'upcoming');
});

test('buildClientConsolidatedPdfModel automatically applies live CLP/BRL rate to saved cost simulations', () => {
  const savedOldSim: ClientCostSimulation = {
    id: 'sim-live-reval',
    ownerUid: MOCK_USER.uid,
    clientId: MOCK_CLIENT.id,
    title: 'Providencia Histórico',
    cityId: 'santiago_providencia',
    housingProfile: 'studio_compacto',
    lifestyleTier: 'equilibrado',
    adults: 1,
    dependentsCount: 0,
    exchangeRateBrlClp: 200, // old historical rate
    monthlyClpTotal: 1_800_000,
    monthlyBrlTotal: 9000,
    arrivalReserveClp: 5_400_000,
    arrivalReserveBrl: 27000,
    diagnosticBased: true,
    createdAt: '2026-01-10T10:00:00Z',
    updatedAt: '2026-01-10T10:00:00Z',
  };

  const model = buildClientConsolidatedPdfModel({
    empresa: MOCK_EMPRESA,
    userProfile: MOCK_USER,
    client: MOCK_CLIENT,
    activeCase: MOCK_CASE,
    costSimulations: [savedOldSim],
    liveExchangeRate: {
      pair: 'CLP/BRL',
      brlToClp: 180,
      clpToBrl: Number((1 / 180).toFixed(6)),
      clp1000ToBrl: 5.56,
      ufClp: 41534,
      utmClp: 72802,
      usdClp: 1023,
      usdBrl: 5.76,
      eurClp: 1111,
      eurBrl: 6.2,
      ipcPct: -0.2,
      tpmPct: 4.5,
      immClp: 539000,
      salarioMinimoBrl: 1621,
      changePct: 0.12,
      provider: 'AwesomeAPI (Mercado Comercial)',
      sources: ['AwesomeAPI (BRL/CLP)'],
      isLive: true,
      updatedAt: '2026-12-13T12:00:00Z',
      marketDate: '2026-12-13 12:00:00',
      ufDate: '2026-12-13T03:00:00Z',
      utmDate: '2026-12-01T03:00:00Z',
    },
  });

  assert.equal(model.chileCostHistory.savedSimulations.length, 1);
  const row = model.chileCostHistory.savedSimulations[0];
  // 1,800,000 / 180 = R$ 10.000,00 (revalued from old R$ 9.000,00)
  assert.match(row.monthlyBrlFmt, /10\.000/);
  // 5,400,000 / 180 = R$ 30.000,00
  assert.match(row.arrivalReserveBrlFmt, /30\.000/);
  assert.match(row.exchangeRateLabel, /180 CLP \(ao vivo\)/);
});

