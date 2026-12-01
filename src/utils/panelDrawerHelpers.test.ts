import test from 'node:test';
import assert from 'node:assert/strict';
import type { Case, CaseDocument, Client } from '../types/domain';
import {
  buildUpdatedCaseFromDrawer,
  buildUpdatedClientFromDrawer,
  summarizeCaseDocuments,
} from './panelDrawerHelpers';

const baseCase: Case = {
  id: 'case_1',
  titulo: 'Mariana Silva — Mercosul',
  clientId: 'cli_1',
  tipoServico: 'Residência Temporal',
  etapaPipeline: 1,
  statusSermig: 'Não protocolado',
  portalLiberado: true,
  relatorioViabilidadeLiberado: false,
  prioridade: 'Média',
  historicoStatusSermig: [
    { status: 'Não protocolado', data: '2026-01-10T10:00:00.000Z', nota: 'Caso aberto', autor: 'Deivison' },
  ],
  createdAt: '2026-01-10T10:00:00.000Z',
};

const baseClient: Client = {
  id: 'cli_1',
  nomeCompleto: 'Mariana Silva',
  cpf: '',
  email: 'mariana@exemplo.com',
  whatsapp: '+55 11 99999-0000',
  nacionalidade: 'Brasileira',
  statusAcessoPortal: 'Liberado',
  portalLiberado: true,
  lgpdAceito: false,
  createdAt: '2026-01-10T10:00:00.000Z',
};

test('summarizeCaseDocuments counts approved, rejected, pending and percentage accurately', () => {
  assert.deepEqual(summarizeCaseDocuments([]), {
    total: 0,
    approved: 0,
    pending: 0,
    rejected: 0,
    completionPct: 0,
  });

  const docs = [
    { id: 'd1', status: 'Aprovado' },
    { id: 'd2', status: 'Aprovado' },
    { id: 'd3', status: 'Reprovado' },
    { id: 'd4', status: 'Pendente' },
  ] as CaseDocument[];

  assert.deepEqual(summarizeCaseDocuments(docs), {
    total: 4,
    approved: 2,
    pending: 1,
    rejected: 1,
    completionPct: 50,
  });
});

test('buildUpdatedCaseFromDrawer updates fields, clamps pipeline stage, and prepends SERMIG history on status change or note', () => {
  const updated = buildUpdatedCaseFromDrawer(
    baseCase,
    {
      titulo: '  Mariana Silva — Mercosul Atualizado  ',
      statusSermig: 'Em trâmite',
      etapaPipeline: 22,
      prioridade: 'Alta',
      tipoServico: 'Residência Temporal',
      visaCategoryId: 'visa_mercosul',
      consultorId: 'uid_admin',
      numeroPedidoSermig: ' SOL-2026-123 ',
      dataProtocolo: '2026-02-01',
      prazoRequerimento: '',
      dataLimiteEntrada: '2026-06-01',
      dataVencimentoResidencia: '',
      observacoesInternas: 'Aguardando resposta SERMIG',
      notaDespacho: 'Protocolo enviado com sucesso',
    },
    'Deivison Joaquim',
    '2026-02-01T15:00:00.000Z',
  );

  assert.equal(updated.titulo, 'Mariana Silva — Mercosul Atualizado');
  assert.equal(updated.etapaPipeline, 15);
  assert.equal(updated.numeroPedidoSermig, 'SOL-2026-123');
  assert.equal(updated.dataProtocolo, '2026-02-01');
  assert.equal(updated.prazoRequerimento, undefined);
  assert.equal(updated.observacoesInternas, 'Aguardando resposta SERMIG');
  assert.equal(updated.historicoStatusSermig?.length, 2);
  assert.equal(updated.historicoStatusSermig?.[0].status, 'Em trâmite');
  assert.equal(updated.historicoStatusSermig?.[0].nota, 'Protocolo enviado com sucesso');
  assert.equal(updated.historicoStatusSermig?.[0].autor, 'Deivison Joaquim');
});

test('buildUpdatedCaseFromDrawer does not append history entry when status is unchanged and dispatch note is empty', () => {
  const updated = buildUpdatedCaseFromDrawer(
    baseCase,
    {
      titulo: baseCase.titulo,
      statusSermig: 'Não protocolado',
      etapaPipeline: 3,
      prioridade: 'Média',
      tipoServico: 'Residência Temporal',
      visaCategoryId: '',
      consultorId: '',
      numeroPedidoSermig: '',
      dataProtocolo: '',
      prazoRequerimento: '',
      dataLimiteEntrada: '',
      dataVencimentoResidencia: '',
      observacoesInternas: '',
      notaDespacho: '   ',
    },
    'Deivison',
  );

  assert.equal(updated.etapaPipeline, 3);
  assert.equal(updated.historicoStatusSermig?.length, 1);
});

test('buildUpdatedClientFromDrawer trims fields, lowercases email, and keeps fallback name when empty', () => {
  const updated = buildUpdatedClientFromDrawer(baseClient, {
    nomeCompleto: '   ',
    email: '  MARIANA.NEW@EXEMPLO.COM ',
    cpf: ' 123.456.789-00 ',
    passaporte: { numero: '  BR987654  ' },
    dataNascimento: '1992-05-14',
    observacoes: ' Prefere atendimento à tarde ',
  });

  assert.equal(updated.nomeCompleto, 'Mariana Silva');
  assert.equal(updated.email, 'mariana.new@exemplo.com');
  assert.equal(updated.cpf, '123.456.789-00');
  assert.equal(updated.passaporte?.numero, 'BR987654');
  assert.equal(updated.dataNascimento, '1992-05-14');
  assert.equal(updated.observacoes, 'Prefere atendimento à tarde');
});
