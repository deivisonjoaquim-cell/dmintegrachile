import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Case, CaseDocument, Client, CommunicationLog, Deadline } from '../types/domain';
import { buildStaffFastTrackQueue, getStageQuickAction } from './staffFastTrackQueue';

const clientAna: Client = {
  id: 'cli-1',
  nomeCompleto: 'Ana Beatriz Costa',
  cpf: '11122233344',
  email: 'ana@example.com',
  whatsapp: '+5511988887777',
  portalLiberado: true,
  statusAcessoPortal: 'Liberado',
  createdAt: '2026-10-01T10:00:00.000Z',
};

const clientBruno: Client = {
  id: 'cli-2',
  nomeCompleto: 'Bruno Henrique Lima',
  cpf: '55566677788',
  email: 'bruno@example.com',
  whatsapp: '+5521977776666',
  portalLiberado: true,
  statusAcessoPortal: 'Liberado',
  createdAt: '2026-10-02T10:00:00.000Z',
};

describe('staffFastTrackQueue — Cadenced trámite prioritization & RBAC quick actions', () => {
  it('orders critical overdue cases ahead of doc-review cases and excludes closed cases', () => {
    const overdueCase: Case = {
      id: 'case-crit',
      clientId: 'cli-1',
      titulo: 'Mercosul — Ana',
      tipoServico: 'Residência Temporal',
      etapaPipeline: 5,
      statusSermig: 'Não protocolado',
      portalLiberado: true,
      relatorioViabilidadeLiberado: true,
      prioridade: 'Alta',
      createdAt: '2026-10-03T10:00:00.000Z',
    };

    const reviewCase: Case = {
      id: 'case-rev',
      clientId: 'cli-2',
      titulo: 'Trabalho — Bruno',
      tipoServico: 'Residência Temporal',
      etapaPipeline: 4,
      statusSermig: 'Não protocolado',
      portalLiberado: true,
      relatorioViabilidadeLiberado: true,
      prioridade: 'Média',
      createdAt: '2026-10-04T10:00:00.000Z',
    };

    const closedCase: Case = {
      id: 'case-closed',
      clientId: 'cli-2',
      titulo: 'Arquivado — Bruno',
      tipoServico: 'Residência Temporal',
      etapaPipeline: 13,
      statusSermig: 'Aprovado',
      portalLiberado: true,
      relatorioViabilidadeLiberado: true,
      prioridade: 'Baixa',
      createdAt: '2025-10-01T10:00:00.000Z',
    };

    const overdueDeadline: Deadline = {
      id: 'dl-1',
      caseId: 'case-crit',
      clientId: 'cli-1',
      titulo: 'Subsanación 5 dias úteis',
      tipo: 'Resposta Requerimento/Recurso',
      dataLimite: '2025-01-10',
      concluido: false,
    };

    const reviewDoc: CaseDocument = {
      id: 'doc-1',
      caseId: 'case-rev',
      clientId: 'cli-2',
      nomeDocumento: 'Antecedentes PF',
      categoriaDoc: 'Antecedentes',
      pessoa: 'Titular',
      obrigatorio: true,
      peso: 3,
      ordemEmissao: 2,
      validadeDias: 60,
      exigeApostila: true,
      apostilado: true,
      exigeTraducao: false,
      traduzido: false,
      status: 'Enviado',
      etapaEsteira: '2 Recebido/Triagem',
      versao: 1,
    };

    const unreadMsg: CommunicationLog = {
      id: 'msg-1',
      caseId: 'case-rev',
      clientId: 'cli-2',
      canal: 'Chat Portal',
      assunto: 'Apostila',
      mensagem: 'Já enviei a certidão!',
      autorNome: 'Bruno Henrique Lima',
      origem: 'cliente',
      lidaPelaEquipe: false,
      createdAt: '2026-11-18T09:00:00.000Z',
    };

    const queue = buildStaffFastTrackQueue({
      cases: [reviewCase, overdueCase, closedCase],
      clients: [clientAna, clientBruno],
      docs: [reviewDoc],
      tasks: [],
      deadlines: [overdueDeadline],
      communicationLogs: [unreadMsg],
      role: 'admin',
      bloqueioProtocoloMinimo: 100,
    });

    assert.equal(queue.counts.total, 2);
    assert.equal(queue.items[0].caseId, 'case-crit');
    assert.equal(queue.items[0].category, 'critico');
    assert.equal(queue.items[1].caseId, 'case-rev');
    assert.equal(queue.items[1].category, 'conferencia');
    assert.equal(queue.items[1].pendingReviewDocs, 1);
    assert.equal(queue.items[1].unreadChatCount, 1);
    assert.equal(queue.counts.criticos, 1);
    assert.equal(queue.counts.conferencia, 1);
  });

  it('returns RBAC-aware quick actions for all 6 workflow stages', () => {
    assert.equal(getStageQuickAction('etapa_1_leads', 'assistente')?.actionKey, 'new_lead');
    assert.equal(getStageQuickAction('etapa_2_comercial', 'assistente'), null);
    assert.equal(getStageQuickAction('etapa_2_comercial', 'consultor')?.actionKey, 'open_contracts');
    assert.equal(getStageQuickAction('etapa_3_clientes', 'admin')?.actionKey, 'new_client');
    assert.equal(getStageQuickAction('etapa_4_documentos', 'assistente')?.actionKey, 'open_checklist');
    assert.equal(getStageQuickAction('etapa_5_processos', 'consultor')?.actionKey, 'new_case');
    assert.equal(getStageQuickAction('etapa_6_prazos', 'admin')?.actionKey, 'open_deadlines');
  });
});
