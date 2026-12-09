import test from 'node:test';
import assert from 'node:assert/strict';
import type { Case, CaseDocument, Client } from '../types/domain';
import {
  buildDocumentReviewQueue,
  countActiveCaseListFilters,
  countActiveKanbanAdvancedFilters,
  getDocsReadinessColorClass,
  partitionCaseDetailTabs,
  summarizeQuickDrawerSecondaryState,
  type CaseDetailTabItem,
} from './staffProcessFlow';

test('partitionCaseDetailTabs separates 4 daily tabs from secondary tabs and respects RBAC hidden', () => {
  const allTabs: CaseDetailTabItem[] = [
    { id: 'resumo', label: 'Resumo' },
    { id: 'dependentes', label: 'Dependentes (1)' },
    { id: 'documentos', label: 'Documentos (5)' },
    { id: 'financeiro', label: 'Financeiro', hidden: true },
    { id: 'agenda', label: 'Prazos & Agenda' },
    { id: 'comunicacao', label: 'Comunicação' },
    { id: 'relocation', label: 'Pós-Chegada' },
    { id: 'historico', label: 'Histórico' },
  ];

  const primaryRes = partitionCaseDetailTabs(allTabs, 'documentos');
  assert.deepEqual(
    primaryRes.primaryTabs.map((t) => t.id),
    ['resumo', 'documentos', 'agenda', 'comunicacao'],
  );
  assert.deepEqual(
    primaryRes.secondaryTabs.map((t) => t.id),
    ['dependentes', 'relocation', 'historico'],
  );
  assert.equal(primaryRes.activeIsSecondary, false);
  assert.equal(primaryRes.activeSecondaryTab, null);

  const secondaryRes = partitionCaseDetailTabs(allTabs, 'historico');
  assert.equal(secondaryRes.activeIsSecondary, true);
  assert.equal(secondaryRes.activeSecondaryTab?.id, 'historico');
});

test('countActiveCaseListFilters ignores macro stage pills by default and counts hidden filters', () => {
  assert.equal(
    countActiveCaseListFilters({
      stageFilter: 'macro:documentacao',
      sermigFilter: 'all',
      priorityFilter: 'all',
      visaFilter: 'all',
    }),
    0,
  );

  assert.equal(
    countActiveCaseListFilters({
      stageFilter: '7',
      sermigFilter: 'Em trâmite',
      priorityFilter: 'Urgente',
      visaFilter: 'visa_15_mercosul',
    }),
    4,
  );
});

test('countActiveKanbanAdvancedFilters excludes quick toggles (all, attention, own user)', () => {
  assert.equal(
    countActiveKanbanAdvancedFilters({
      kindFilter: 'attention',
      priorityFilter: 'all',
      assigneeFilter: 'staff_1',
      currentUserId: 'staff_1',
      datePreset: 'all',
      sortBy: 'urgency_date',
    }),
    0,
  );

  assert.equal(
    countActiveKanbanAdvancedFilters({
      kindFilter: 'leads',
      priorityFilter: 'Alta',
      assigneeFilter: 'staff_2',
      currentUserId: 'staff_1',
      datePreset: '30d',
      sortBy: 'created_desc',
    }),
    5,
  );
});

test('buildDocumentReviewQueue returns Enviado before Em análise and excludes archived cases', () => {
  const clients: Client[] = [
    {
      id: 'cli_1',
      nomeCompleto: 'Ana Souza',
      email: 'ana@example.com',
      whatsapp: '+5511999990001',
      statusAcessoPortal: 'Liberado',
      portalLiberado: true,
      lgpdAceito: true,
      createdAt: '2026-01-01T10:00:00.000Z',
    } as unknown as Client,
  ];
  const cases: Case[] = [
    {
      id: 'case_active',
      clientId: 'cli_1',
      titulo: 'Mercosul Ana',
      tipoServico: 'Residência Temporal',
      etapaPipeline: 4,
      statusSermig: 'Não protocolado',
      prioridade: 'Alta',
      portalLiberado: true,
      relatorioViabilidadeLiberado: false,
      createdAt: '2026-01-02T10:00:00.000Z',
    } as unknown as Case,
    {
      id: 'case_archived',
      clientId: 'cli_1',
      titulo: 'Caso Arquivado',
      tipoServico: 'Residência Temporal',
      etapaPipeline: 4,
      statusSermig: 'Não protocolado',
      prioridade: 'Baixa',
      portalLiberado: false,
      relatorioViabilidadeLiberado: false,
      arquivado: true,
      createdAt: '2026-01-01T10:00:00.000Z',
    } as unknown as Case,
  ];
  const docs: CaseDocument[] = [
    {
      id: 'doc_1',
      caseId: 'case_active',
      clientId: 'cli_1',
      nomeDocumento: 'Passaporte',
      pessoa: 'Titular',
      obrigatorio: true,
      exigeApostila: false,
      apostilado: false,
      exigeTraducao: false,
      traduzido: false,
      status: 'Em análise',
      ordemEmissao: 1,
      updatedAt: '2026-02-02T12:00:00.000Z',
    } as unknown as CaseDocument,
    {
      id: 'doc_2',
      caseId: 'case_active',
      clientId: 'cli_1',
      nomeDocumento: 'Antecedentes PF',
      pessoa: 'Titular',
      obrigatorio: true,
      exigeApostila: true,
      apostilado: true,
      exigeTraducao: false,
      traduzido: false,
      status: 'Enviado',
      ordemEmissao: 2,
      updatedAt: '2026-02-01T12:00:00.000Z',
    } as unknown as CaseDocument,
    {
      id: 'doc_3',
      caseId: 'case_active',
      clientId: 'cli_1',
      nomeDocumento: 'Foto 3x4',
      pessoa: 'Titular',
      obrigatorio: true,
      exigeApostila: false,
      apostilado: false,
      exigeTraducao: false,
      traduzido: false,
      status: 'Aprovado',
      ordemEmissao: 3,
    } as unknown as CaseDocument,
    {
      id: 'doc_4',
      caseId: 'case_archived',
      clientId: 'cli_1',
      nomeDocumento: 'Certidão',
      pessoa: 'Titular',
      obrigatorio: true,
      exigeApostila: true,
      apostilado: false,
      exigeTraducao: false,
      traduzido: false,
      status: 'Enviado',
      ordemEmissao: 1,
    } as unknown as CaseDocument,
  ];

  const queue = buildDocumentReviewQueue(cases, clients, docs);
  assert.equal(queue.length, 2);
  assert.equal(queue[0].doc.id, 'doc_2');
  assert.equal(queue[0].isUrgentStatus, true);
  assert.equal(queue[0].clientName, 'Ana Souza');
  assert.equal(queue[0].macroStageName, 'Documentação');
  assert.equal(queue[1].doc.id, 'doc_1');
  assert.equal(queue[1].isUrgentStatus, false);
});

test('summarizeQuickDrawerSecondaryState produces concise 1-line summary', () => {
  assert.equal(
    summarizeQuickDrawerSecondaryState({
      prioridade: 'Urgente',
      consultorNome: 'Carla Lima',
      dates: ['2026-05-01', '', undefined, '2026-09-01'],
    }),
    'Prioridade Urgente · Carla Lima · 2 data(s)',
  );

  assert.equal(
    summarizeQuickDrawerSecondaryState({
      prioridade: '',
      dates: [],
    }),
    'Título, tipo, datas e observações',
  );
});

test('getDocsReadinessColorClass returns dark-mode accessible colors across thresholds', () => {
  assert.match(getDocsReadinessColorClass(100), /dark:text-emerald-400/);
  assert.match(getDocsReadinessColorClass(70), /dark:text-sky-400/);
  assert.match(getDocsReadinessColorClass(45), /dark:text-amber-400/);
  assert.match(getDocsReadinessColorClass(10), /dark:text-red-400/);
});

