import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyWorkspaceDocumentDelete,
  applyWorkspaceDocumentUpsert,
  compactAuditValue,
  createDirtyCollectionTracker,
  mapCollectionToWorkspaceKey,
  mergePartialWorkspaceCollections,
  type WorkspaceDataShape,
} from './workspaceCacheSync';

function makeEmptyWorkspace(): WorkspaceDataShape {
  return {
    leads: [],
    clients: [],
    dependents: [],
    cases: [],
    caseFinancials: [],
    caseDocuments: [],
    tasks: [],
    deadlines: [],
    appointments: [],
    communicationLogs: [],
    viabilityAssessments: [],
    budgets: [],
    financialRecords: [],
    partners: [],
    partnerProposals: [],
    messageTemplates: [],
    documentTemplates: [],
    generatedDocuments: [],
    auditLogs: [],
    staffUsers: [],
  };
}

test('workspaceCacheSync — optimistic upsert, merge, and delete patch workspace with 0 extra reads', () => {
  const ws0 = makeEmptyWorkspace();

  // Create new client
  const ws1 = applyWorkspaceDocumentUpsert(ws0, 'clients', 'cli_1', {
    nomeCompleto: 'Maria Silva',
    email: 'maria@example.com',
    portalLiberado: false,
  });
  assert.equal(ws1.clients.length, 1);
  assert.equal(ws1.clients[0].id, 'cli_1');
  assert.equal(ws1.clients[0].nomeCompleto, 'Maria Silva');

  // Merge update preserves untouched fields
  const ws2 = applyWorkspaceDocumentUpsert(ws1, 'clients', 'cli_1', {
    portalLiberado: true,
  });
  assert.equal(ws2.clients.length, 1);
  assert.equal(ws2.clients[0].nomeCompleto, 'Maria Silva');
  assert.equal(ws2.clients[0].portalLiberado, true);

  // Delete removes record cleanly
  const ws3 = applyWorkspaceDocumentDelete(ws2, 'clients', 'cli_1');
  assert.equal(ws3.clients.length, 0);
});

test('workspaceCacheSync — filters inactive staffUsers and soft-deleted partners automatically', () => {
  let ws = makeEmptyWorkspace();
  ws = applyWorkspaceDocumentUpsert(ws, 'users', 'u_1', {
    uid: 'u_1',
    nome: 'Consultor',
    role: 'consultor',
    status: 'ativo',
  });
  assert.equal(ws.staffUsers.length, 1);

  ws = applyWorkspaceDocumentUpsert(ws, 'users', 'u_1', {
    uid: 'u_1',
    role: 'consultor',
    status: 'inativo',
  });
  assert.equal(ws.staffUsers.length, 0);

  ws = applyWorkspaceDocumentUpsert(ws, 'partners', 'p_1', { nome: 'Parceiro A' });
  assert.equal(ws.partners.length, 1);

  ws = applyWorkspaceDocumentUpsert(ws, 'partners', 'p_1', { deleted: true });
  assert.equal(ws.partners.length, 0);
});

test('workspaceCacheSync — dirty tracker deduplicates and merges only mutated collections', () => {
  const tracker = createDirtyCollectionTracker();
  tracker.mark('clients');
  tracker.mark('cases');
  tracker.mark('clients');
  tracker.mark('unknownCollection');

  assert.deepEqual(tracker.peek().sort(), ['cases', 'clients']);
  const consumed = tracker.consume();
  assert.equal(consumed.length, 2);
  assert.equal(tracker.size(), 0);
  assert.equal(mapCollectionToWorkspaceKey('users'), 'staffUsers');

  const base = applyWorkspaceDocumentUpsert(makeEmptyWorkspace(), 'tasks', 't_1', { titulo: 'Tarefa 1' });
  const merged = mergePartialWorkspaceCollections(base, {
    clients: [{ id: 'cli_9', nomeCompleto: 'João' }],
  });
  assert.equal(merged.tasks.length, 1);
  assert.equal(merged.clients.length, 1);
});

test('compactAuditValue — strips base64 data URLs and keeps audit fields well under 1 KiB', () => {
  const hugePayload = {
    nome: 'Documento Grande',
    assinaturaDataUrl: `data:image/png;base64,${'A'.repeat(12_000)}`,
    descricao: 'X'.repeat(500),
    itens: Array.from({ length: 20 }, (_, i) => `item_${i}`),
  };

  const compacted = compactAuditValue(hugePayload);
  assert.ok(compacted.length <= 320, `Expected <= 320 chars, got ${compacted.length}`);
  assert.ok(!compacted.includes('AAAA'), 'Base64 content must be stripped');
  assert.equal(compactAuditValue(`data:application/pdf;base64,${'B'.repeat(5000)}`), '[data-url:5028B]');
});
