import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type {
  Appointment,
  Budget,
  Case,
  CaseDocument,
  Client,
  Deadline,
  FinancialRecord,
  GeneratedDocument,
  Lead,
  Task,
} from '../types/domain';
import {
  buildClientProcessMarcha,
  buildStageBreadcrumb,
  computeStageCadenceSnapshot,
  getAdjacentWorkflowStages,
} from './panelWorkflowCadence';

const sampleLeads: Lead[] = [
  {
    id: 'l1',
    nome: 'Marcos Oliveira',
    whatsapp: '+5511999991111',
    email: 'marcos@example.com',
    cidadeUf: 'São Paulo/SP',
    origem: 'Site',
    interesse: 'morar_brasil_chile',
    statusFunil: 'Novo',
    prioridade: 'Alta',
    lgpdAceito: true,
    lgpdVersao: '1.0',
    lgpdData: '2026-11-28T10:00:00Z',
    createdAt: '2026-11-28T10:00:00Z',
  },
  {
    id: 'l2',
    nome: 'Beatriz Lima',
    whatsapp: '+5521988882222',
    email: 'bia@example.com',
    cidadeUf: 'Rio de Janeiro/RJ',
    origem: 'Instagram',
    interesse: 'morar_brasil_chile',
    statusFunil: 'Orçamento Enviado',
    prioridade: 'Média',
    lgpdAceito: true,
    lgpdVersao: '1.0',
    lgpdData: '2026-11-26T10:00:00Z',
    createdAt: '2026-11-26T10:00:00Z',
  },
];

const sampleClients: Client[] = [
  {
    id: 'c1',
    nomeCompleto: 'Ana Paula Silva',
    cpf: '12345678900',
    email: 'ana@example.com',
    whatsapp: '+5511999990000',
    portalLiberado: true,
    statusAcessoPortal: 'Liberado',
    createdAt: '2026-10-01T10:00:00Z',
  },
  {
    id: 'c2',
    nomeCompleto: 'Rafael Mendes',
    cpf: '98765432100',
    email: 'rafael@example.com',
    whatsapp: '+5541999993333',
    portalLiberado: false,
    statusAcessoPortal: 'Pendente liberação',
    createdAt: '2026-11-20T10:00:00Z',
  },
];

const sampleCases: Case[] = [
  {
    id: 'case1',
    clientId: 'c1',
    titulo: 'Mercosul — Ana Paula',
    tipoServico: 'Residência Temporal',
    etapaPipeline: 5,
    statusSermig: 'Em trâmite',
    portalLiberado: true,
    relatorioViabilidadeLiberado: true,
    prioridade: 'Alta',
    createdAt: '2026-10-02T10:00:00Z',
  },
  {
    id: 'case2',
    clientId: 'c2',
    titulo: 'Vínculo Familiar — Rafael',
    tipoServico: 'Residência Temporal',
    etapaPipeline: 8,
    statusSermig: 'Requerimento de documentos',
    portalLiberado: false,
    relatorioViabilidadeLiberado: true,
    prioridade: 'Urgente',
    createdAt: '2026-11-21T10:00:00Z',
  },
];

const sampleDocs: CaseDocument[] = [
  {
    id: 'doc1',
    caseId: 'case1',
    clientId: 'c1',
    nomeDocumento: 'Antecedentes PF',
    categoriaDoc: 'Antecedentes',
    pessoa: 'Titular',
    obrigatorio: true,
    peso: 5,
    ordemEmissao: 4,
    validadeDias: 60,
    exigeApostila: true,
    apostilado: true,
    exigeTraducao: false,
    traduzido: false,
    status: 'Enviado',
    etapaEsteira: '2 Recebido/Triagem',
    versao: 1,
  },
];

const sampleBudgets: Budget[] = [
  {
    id: 'b1',
    numeroOrcamento: 'ORC-2026-001',
    clientId: 'c2',
    titulo: 'Assessoria Residência Temporal',
    tipoCobranca: 'Pacote Completo',
    moedaPrincipal: 'BRL',
    itens: [],
    desconto: 0,
    totalHonorarios: 3600,
    totalTaxas: 800,
    totalGeral: 4400,
    condicoesPagamento: '2x sem juros',
    status: 'Enviado ao Cliente',
    validade: '2026-12-15',
    createdAt: '2026-11-25T10:00:00Z',
  },
];

const sampleFinancials: FinancialRecord[] = [
  {
    id: 'f1',
    clientId: 'c2',
    caseId: 'case2',
    descricao: 'Parcela 1 Honorários',
    tipo: 'Honorários',
    valor: 1800,
    moeda: 'BRL',
    vencimento: '2026-11-20',
    status: 'Atrasado',
    createdAt: '2026-11-01T10:00:00Z',
  },
];

const sampleGeneratedDocs: GeneratedDocument[] = [
  {
    id: 'gd1',
    clientId: 'c2',
    caseId: 'case2',
    tipo: 'Contrato',
    titulo: 'Contrato de Prestação de Serviços — Rafael',
    conteudoHtml: '<p>Contrato</p>',
    versao: 1,
    status: 'Enviado',
    liberadoAoCliente: true,
    financeiro: true,
    autorNome: 'Admin Teste',
    createdAt: '2026-11-22T10:00:00Z',
  },
];

const sampleDeadlines: Deadline[] = [
  {
    id: 'dl1',
    titulo: 'Responder Requerimento SERMIG',
    tipo: 'Resposta Requerimento/Recurso',
    dataLimite: '2026-12-03',
    caseId: 'case2',
    clientId: 'c2',
    concluido: false,
  },
];

const sampleTasks: Task[] = [
  {
    id: 't1',
    titulo: 'Conferir Antecedentes PF da Ana',
    caseId: 'case1',
    clientId: 'c1',
    prioridade: 'Alta',
    status: 'Pendente',
    createdAt: '2026-11-28T09:00:00Z',
  },
];

const sampleAppointments: Appointment[] = [
  {
    id: 'a1',
    clientId: 'c1',
    caseId: 'case1',
    titulo: 'Revisão final pré-protocolo',
    tipo: 'Conferência Documental',
    dataHoraInicio: '2026-11-30T15:00:00',
    status: 'Confirmado',
    createdAt: '2026-11-28T10:00:00Z',
  },
];

describe('panelWorkflowCadence — Live 6-Stage Cadence, Handoffs & Breadcrumbs', () => {
  it('computes accurate live metrics and priority stage across all 6 stages for admin', () => {
    const snap = computeStageCadenceSnapshot({
      role: 'admin',
      leads: sampleLeads,
      budgets: sampleBudgets,
      financialRecords: sampleFinancials,
      generatedDocuments: sampleGeneratedDocs,
      clients: sampleClients,
      cases: sampleCases,
      docs: sampleDocs,
      deadlines: sampleDeadlines,
      tasks: sampleTasks,
      appointments: sampleAppointments,
      todayIso: '2026-11-30',
    });

    assert.equal(snap.stages.length, 6);
    assert.deepEqual(
      snap.stages.map((s) => s.displayStep),
      [1, 2, 3, 4, 5, 6],
    );

    assert.equal(snap.byStageId.etapa_1_leads?.volumeCount, 2);
    assert.equal(snap.byStageId.etapa_1_leads?.attentionCount, 1);

    assert.equal(snap.byStageId.etapa_2_comercial?.tone, 'critical');
    assert.equal(snap.byStageId.etapa_2_comercial?.attentionCount, 2); // 1 overdue + 1 pending signature

    assert.equal(snap.byStageId.etapa_3_clientes?.volumeCount, 2);
    assert.equal(snap.byStageId.etapa_3_clientes?.attentionCount, 1); // Rafael portal locked

    assert.equal(snap.byStageId.etapa_4_documentos?.attentionCount, 1); // 1 doc Enviado
    assert.equal(snap.byStageId.etapa_5_processos?.tone, 'critical'); // Requerimento/Pendência
    assert.equal(snap.byStageId.etapa_6_prazos?.tone, 'critical'); // Deadline in 3 days

    assert.ok(snap.priorityStage);
    assert.equal(snap.priorityStage.stage.id, 'etapa_2_comercial');
  });

  it('renumbers stages continuously 1..5 for assistente without exposing Comercial stage', () => {
    const snap = computeStageCadenceSnapshot({
      role: 'assistente',
      leads: sampleLeads,
      budgets: sampleBudgets,
      financialRecords: sampleFinancials,
      generatedDocuments: sampleGeneratedDocs,
      clients: sampleClients,
      cases: sampleCases,
      docs: sampleDocs,
      deadlines: sampleDeadlines,
      tasks: sampleTasks,
      appointments: sampleAppointments,
      todayIso: '2026-11-30',
    });

    assert.equal(snap.stages.length, 5);
    assert.deepEqual(
      snap.stages.map((s) => s.displayStep),
      [1, 2, 3, 4, 5],
    );
    assert.equal(snap.byStageId.etapa_2_comercial, undefined);

    const adj = getAdjacentWorkflowStages(snap.stages, 'etapa_1_leads');
    assert.equal(adj.prevStage, null);
    assert.equal(adj.nextStage?.stage.id, 'etapa_3_clientes');
    assert.equal(adj.nextStage?.displayStep, 2);
  });

  it('resolves adjacent prev/next handoff stages and synchronized breadcrumbs cleanly', () => {
    const snap = computeStageCadenceSnapshot({
      role: 'consultor',
      leads: [],
      financialRecords: [],
      clients: [],
      cases: [],
      docs: [],
      deadlines: [],
      tasks: [],
      appointments: [],
      todayIso: '2026-11-30',
    });

    const adjDoc = getAdjacentWorkflowStages(snap.stages, 'etapa_4_documentos');
    assert.equal(adjDoc.prevStage?.stage.id, 'etapa_3_clientes');
    assert.equal(adjDoc.nextStage?.stage.id, 'etapa_5_processos');
    assert.equal(adjDoc.currentIndex, 3);
    assert.equal(adjDoc.totalStages, 6);

    const bcClients = buildStageBreadcrumb({
      activeHub: 'processos',
      activeHubLabel: 'Operação & Processos',
      activeStageItem: snap.byStageId.etapa_3_clientes || null,
      activeSubTabLabel: 'Clientes & Portal',
      activeCaseTitle: null,
    });
    assert.equal(bcClients.sectionLabel, 'Etapa 3 · Clientes & Portal');
    assert.equal(bcClients.subLabel, null);

    const bcDocs = buildStageBreadcrumb({
      activeHub: 'processos',
      activeHubLabel: 'Operação & Processos',
      activeStageItem: snap.byStageId.etapa_4_documentos || null,
      activeSubTabLabel: 'Checklist por Visto',
      activeCaseTitle: null,
    });
    assert.equal(bcDocs.sectionLabel, 'Etapa 4 · Documentação & Dossiê');
    assert.equal(bcDocs.subLabel, 'Checklist por Visto');
  });

  it('computes 7-step client operational marcha sequentially from onboarding to completion', () => {
    const lockedMarcha = buildClientProcessMarcha({
      client: sampleClients[1], // Rafael: basic data complete, portal NOT liberado
      cases: [{ ...sampleCases[1], etapaPipeline: 2, statusSermig: 'Não protocolado' }],
      docs: [],
      generatedDocuments: [sampleGeneratedDocs[0]], // Contrato Enviado (not signed)
      financialRecords: [sampleFinancials[0]], // Atrasado
    });
    assert.equal(lockedMarcha.totalSteps, 7);
    assert.equal(lockedMarcha.steps[0].status, 'done'); // Cadastro & Passaporte
    assert.equal(lockedMarcha.currentStep.id, 'acesso_portal');
    assert.equal(lockedMarcha.completedCount, 1);

    const completeMarcha = buildClientProcessMarcha({
      client: sampleClients[0], // Ana: portalLiberado true
      cases: [{ ...sampleCases[0], etapaPipeline: 7, statusSermig: 'Aprovado' }],
      docs: [{ ...sampleDocs[0], status: 'Aprovado' }],
      generatedDocuments: [
        {
          ...sampleGeneratedDocs[0],
          clientId: 'c1',
          caseId: 'case1',
          status: 'Assinado',
          requerAssinaturaDiretor: true,
          diretorAssinadoEm: '2026-11-29T10:00:00Z',
        },
      ],
      financialRecords: [{ ...sampleFinancials[0], clientId: 'c1', caseId: 'case1', status: 'Pago' }],
    });
    assert.equal(completeMarcha.completedCount, 7);
    assert.equal(completeMarcha.progressPct, 100);
  });
});

