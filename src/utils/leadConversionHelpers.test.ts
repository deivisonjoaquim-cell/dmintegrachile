import test from 'node:test';
import assert from 'node:assert/strict';
import type { Client, Lead } from '../types/domain';
import {
  buildClientPayloadFromLead,
  findMatchingClientForLead,
  findOrphanedConvertedLeads,
  hasActiveLinkedClient,
  shouldAutoConvertOnStageChange,
} from './leadConversionHelpers';

function makeLead(overrides: Partial<Lead> = {}): Lead {
  return {
    id: 'lead_1',
    nome: 'Maria Silva',
    whatsapp: '(11) 98888-7777',
    email: 'maria@example.com',
    cidadeUf: 'São Paulo/SP',
    origem: 'Site',
    interesse: 'Residência Temporal Mercosul',
    statusFunil: 'Orçamento Enviado',
    prioridade: 'Alta',
    lgpdAceito: true,
    lgpdVersao: '1.0',
    lgpdData: '2026-10-01T10:00:00.000Z',
    createdAt: '2026-10-01T10:00:00.000Z',
    ...overrides,
  };
}

function makeClient(overrides: Partial<Client> = {}): Client {
  return {
    id: 'cli_1',
    nomeCompleto: 'Maria Silva',
    cpf: '',
    email: 'maria@example.com',
    whatsapp: '11988887777',
    portalLiberado: false,
    statusAcessoPortal: 'Pendente liberação',
    createdAt: '2026-10-02T10:00:00.000Z',
    ...overrides,
  };
}

test('detecta leads marcados como Fechado sem cliente ativo correspondente', () => {
  const leadOk = makeLead({ id: 'lead_ok', statusFunil: 'Fechado', convertedClientId: 'cli_1' });
  const leadOrfao = makeLead({
    id: 'lead_orfao',
    nome: 'Carlos Pereira',
    email: 'carlos@example.com',
    whatsapp: '(21) 97777-1111',
    statusFunil: 'Fechado',
  });
  const leadClienteArquivado = makeLead({
    id: 'lead_arq',
    nome: 'Ana Souza',
    email: 'ana@example.com',
    whatsapp: '(31) 96666-2222',
    statusFunil: 'Fechado',
    convertedClientId: 'cli_arq',
  });

  const clients: Client[] = [
    makeClient({ id: 'cli_1', email: 'maria@example.com' }),
    makeClient({ id: 'cli_arq', nomeCompleto: 'Ana Souza', email: 'ana@example.com', arquivado: true }),
  ];

  const orphans = findOrphanedConvertedLeads([leadOk, leadOrfao, leadClienteArquivado], clients);
  assert.deepEqual(
    orphans.map((l) => l.id),
    ['lead_orfao', 'lead_arq'],
  );
  assert.equal(hasActiveLinkedClient(leadOk, clients), true);
  assert.equal(hasActiveLinkedClient(leadOrfao, clients), false);
});

test('aciona conversão automática ao mover lead para Fechado apenas para admin/consultor sem cliente ativo', () => {
  const lead = makeLead({ id: 'lead_novo', statusFunil: 'Orçamento Enviado' });
  assert.equal(shouldAutoConvertOnStageChange(lead, 'Fechado', [], 'admin'), true);
  assert.equal(shouldAutoConvertOnStageChange(lead, 'Fechado', [], 'consultor'), true);
  assert.equal(shouldAutoConvertOnStageChange(lead, 'Fechado', [], 'assistente'), false);
  assert.equal(shouldAutoConvertOnStageChange(lead, 'Contatado', [], 'admin'), false);

  const existingClient = makeClient({ id: 'cli_1', email: 'maria@example.com' });
  assert.equal(shouldAutoConvertOnStageChange(lead, 'Fechado', [existingClient], 'admin'), false);
});

test('prioriza cliente ativo sobre arquivado e encontra match por telefone normalizado', () => {
  const lead = makeLead({ email: 'outro@example.com', whatsapp: '+55 (11) 98888-7777' });
  const archived = makeClient({ id: 'cli_old', whatsapp: '5511988887777', arquivado: true });
  const active = makeClient({ id: 'cli_active', whatsapp: '5511988887777', arquivado: false });
  assert.equal(findMatchingClientForLead(lead, [archived, active])?.id, 'cli_active');
});

test('buildClientPayloadFromLead garante limites estritos do firestore.rules', () => {
  const longText = 'X'.repeat(500);
  const lead = makeLead({
    nome: 'A',
    email: '  MARIA@EXAMPLE.COM ',
    interesse: longText,
    cidadeUf: longText,
    lgpdVersao: 'v'.repeat(80),
  });
  const payload = buildClientPayloadFromLead({
    clientId: 'cli_test',
    lead,
    modality: 'completa',
  });
  assert.ok(payload.nomeCompleto.length >= 2 && payload.nomeCompleto.length <= 200);
  assert.equal(payload.email, 'maria@example.com');
  assert.ok((payload.objetivoChile || '').length <= 200);
  assert.ok((payload.enderecoCompleto || '').length <= 300);
  assert.ok((payload.lgpdVersao || '').length <= 30);
  assert.equal(payload.arquivado, false);
});
