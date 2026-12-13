import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DELETE_FIELD_SENTINEL,
  LocalSqliteStore,
  SERVER_TIMESTAMP_SENTINEL,
} from './localSqliteDb.ts';
import {
  canQueryCollection,
  canReadDocument,
  canWriteDocument,
  filterReadableDocs,
  resolveDbActor,
} from './localDbAuthz.ts';

describe('LocalSqliteStore — embedded zero-quota database engine', () => {
  it('supports set, get, merge, nested dot-path update, deleteField, serverTimestamp, and delete', () => {
    const store = new LocalSqliteStore(':memory:');
    try {
      store.setDoc('clients/cli_1', {
        id: 'cli_1',
        nomeCompleto: 'Maria Silva',
        email: 'maria@example.com',
        valorContrato: 5000,
        meta: { etapa: 1, tag: 'inicial' },
        createdAt: SERVER_TIMESTAMP_SENTINEL,
      });

      const fetched = store.getDoc('clients/cli_1');
      assert.ok(fetched);
      assert.equal(fetched.data.nomeCompleto, 'Maria Silva');
      assert.equal(typeof fetched.data.createdAt, 'string');

      // Merge preserves untouched sibling keys and removes deleteField sentinel
      store.setDoc(
        'clients/cli_1',
        {
          valorContrato: DELETE_FIELD_SENTINEL,
          meta: { etapa: 2 },
        },
        { merge: true },
      );

      const merged = store.getDoc('clients/cli_1');
      assert.ok(merged);
      assert.equal('valorContrato' in merged.data, false);
      assert.deepEqual(merged.data.meta, { etapa: 2, tag: 'inicial' });

      // Dot-path update
      store.updateDoc('clients/cli_1', {
        'meta.etapa': 3,
        'meta.tag': { __dmSentinel: 'deleteField' },
      });
      const updated = store.getDoc('clients/cli_1');
      assert.deepEqual(updated?.data.meta, { etapa: 3 });

      assert.equal(store.deleteDoc('clients/cli_1'), true);
      assert.equal(store.getDoc('clients/cli_1'), null);
    } finally {
      store.close();
    }
  });

  it('evaluates where operators, orderBy, and limit accurately', () => {
    const store = new LocalSqliteStore(':memory:');
    try {
      store.setDoc('visaRequirements/r1', { peso: 3, tags: ['mercosul', 'brasil'], status: 'Vigente' });
      store.setDoc('visaRequirements/r2', { peso: 1, tags: ['trabalho'], status: 'Revogada' });
      store.setDoc('visaRequirements/r3', { peso: 5, tags: ['mercosul', 'familia'], status: 'Vigente' });

      const inQuery = store.listCollection('visaRequirements', {
        where: [
          { field: 'peso', op: '>=', value: 2 },
          { field: 'status', op: 'in', value: ['Vigente', 'Alterada'] },
        ],
        orderBy: [{ field: 'peso', direction: 'desc' }],
        limit: 1,
      });
      assert.equal(inQuery.length, 1);
      assert.equal(inQuery[0].id, 'r3');

      const arrQuery = store.listCollection('visaRequirements', {
        where: [{ field: 'tags', op: 'array-contains', value: 'mercosul' }],
        orderBy: [{ field: 'peso', direction: 'asc' }],
      });
      assert.deepEqual(arrQuery.map((d) => d.id), ['r1', 'r3']);
    } finally {
      store.close();
    }
  });

  it('commits atomic batches and rolls back completely if any op fails', () => {
    const store = new LocalSqliteStore(':memory:');
    try {
      store.runBatch([
        { type: 'set', path: 'cases/c1', data: { clientId: 'cli_1', etapa: 1 } },
        { type: 'set', path: 'cases/c2', data: { clientId: 'cli_1', etapa: 2 } },
      ]);
      assert.equal(store.listCollection('cases').length, 2);

      // Update non-existent doc inside a batch must roll back earlier op in same batch
      assert.throws(() => {
        store.runBatch([
          { type: 'set', path: 'cases/c3', data: { clientId: 'cli_1', etapa: 3 } },
          { type: 'update', path: 'cases/does_not_exist', data: { etapa: 9 } },
        ]);
      });
      assert.equal(store.getDoc('cases/c3'), null);
    } finally {
      store.close();
    }
  });

  it('round-trips full JSON export and import safely', () => {
    const src = new LocalSqliteStore(':memory:');
    const dst = new LocalSqliteStore(':memory:');
    try {
      src.setDoc('config/empresa', { nome_empresa: 'D&M Integra Chile' });
      src.setDoc('clients/cli_99', { nomeCompleto: 'Carlos Souza', email: 'carlos@example.com' });
      const exported = src.exportAllCollections();
      const res = dst.importCollections(exported);
      assert.equal(res.importedCollections, 2);
      assert.equal(res.importedDocuments, 2);
      assert.equal(dst.getDoc('clients/cli_99')?.data.nomeCompleto, 'Carlos Souza');
    } finally {
      src.close();
      dst.close();
    }
  });

  it('rejects path traversal and malformed document paths', () => {
    const store = new LocalSqliteStore(':memory:');
    try {
      assert.throws(() => store.getDoc('../etc/passwd'));
      assert.throws(() => store.getDoc('only_collection'));
      assert.throws(() => store.listCollection('clients/cli_1'));
    } finally {
      store.close();
    }
  });
});

describe('localDbAuthz — server-side RBAC & row ownership enforcement', () => {
  it('enforces public, client, assistente, and bootstrapped primary admin boundaries', () => {
    const store = new LocalSqliteStore(':memory:');
    try {
      const adminEmails = new Set(['deivisonjoaquim@gmail.com']);

      store.setDoc('config/empresa', { nome_empresa: 'D&M Integra Chile' });
      store.setDoc('config/bancario', { chavePix: 'segredo' });
      store.setDoc('clients/cli_a', { id: 'cli_a', userId: 'uid_a', email: 'a@example.com' });
      store.setDoc('clients/cli_b', { id: 'cli_b', userId: 'uid_b', email: 'b@example.com' });
      store.setDoc('users/uid_assist', { uid: 'uid_assist', role: 'assistente', status: 'ativo' });
      store.setDoc('cases/case_a', { id: 'case_a', clientId: 'cli_a' });
      store.setDoc('cases/case_b', { id: 'case_b', clientId: 'cli_b' });

      // 1. Anonymous visitor
      const anon = resolveDbActor(store, null, adminEmails);
      assert.equal(canReadDocument(store, anon, 'config/empresa', store.getDoc('config/empresa')!.data).allowed, true);
      assert.equal(canReadDocument(store, anon, 'config/bancario', store.getDoc('config/bancario')!.data).allowed, false);
      assert.equal(canWriteDocument(store, anon, 'set', 'leads/lead_1', { nome: 'Visitante' }).allowed, true);
      assert.equal(canWriteDocument(store, anon, 'set', 'config/empresa', { nome_empresa: 'Hack' }).allowed, false);
      assert.equal(canQueryCollection(anon, 'clients').allowed, false);

      // 2. Client A isolation + anti-escalation
      const clientA = resolveDbActor(store, { uid: 'uid_a', email: 'a@example.com' }, adminEmails);
      const allCases = store.listCollection('cases');
      const visibleCases = filterReadableDocs(store, clientA, 'cases', allCases);
      assert.deepEqual(visibleCases.map((c) => c.id), ['case_a']);
      assert.equal(canWriteDocument(store, clientA, 'set', 'users/uid_a', { role: 'admin' }).allowed, false);
      assert.equal(canWriteDocument(store, clientA, 'set', 'users/uid_a', { role: 'cliente', nome: 'A' }).allowed, true);
      assert.equal(canReadDocument(store, clientA, 'users/uid_b/identityDocuments/doc1', {}).allowed, false);
      assert.equal(canReadDocument(store, clientA, 'users/uid_a/identityDocuments/doc1', {}).allowed, true);

      // 3. Assistente financial isolation
      const assist = resolveDbActor(store, { uid: 'uid_assist', email: 'assist@example.com' }, adminEmails);
      assert.equal(canReadDocument(store, assist, 'clients/cli_b', store.getDoc('clients/cli_b')!.data).allowed, true);
      assert.equal(canReadDocument(store, assist, 'config/bancario', store.getDoc('config/bancario')!.data).allowed, false);
      assert.equal(canQueryCollection(assist, 'caseFinancials').allowed, false);
      assert.equal(canWriteDocument(store, assist, 'set', 'budgets/b1', { total: 100 }).allowed, false);

      // 4. Bootstrapped primary admin (even before users doc exists!)
      const admin = resolveDbActor(store, { uid: 'uid_owner', email: 'deivisonjoaquim@gmail.com' }, adminEmails);
      assert.equal(admin.role, 'admin');
      assert.equal(admin.status, 'ativo');
      assert.equal(canReadDocument(store, admin, 'config/bancario', store.getDoc('config/bancario')!.data).allowed, true);
      assert.equal(canWriteDocument(store, admin, 'set', 'config/empresa', { nome_empresa: 'Atualizado' }).allowed, true);

      // 5. Unverified email cannot elevate to admin/staff, but unverified client can still edit own basic profile & userPresence
      const unverifiedOwner = resolveDbActor(
        store,
        { uid: 'uid_owner', email: 'deivisonjoaquim@gmail.com', emailVerified: false },
        adminEmails,
      );
      assert.equal(unverifiedOwner.role, 'cliente');
      assert.equal(canReadDocument(store, unverifiedOwner, 'config/bancario', store.getDoc('config/bancario')!.data).allowed, false);

      const unverifiedClient = resolveDbActor(
        store,
        { uid: 'uid_a', email: 'a@example.com', emailVerified: false },
        adminEmails,
      );
      assert.equal(
        canWriteDocument(store, unverifiedClient, 'update', 'users/uid_a', { nome: 'Maria Atualizada', cpf: '123.456.789-00' }).allowed,
        true,
      );
      assert.equal(
        canWriteDocument(store, unverifiedClient, 'set', 'userPresence/uid_a', { uid: 'uid_a', status: 'online' }).allowed,
        true,
      );
      assert.equal(
        canWriteDocument(store, unverifiedClient, 'set', 'userPresence/uid_b', { uid: 'uid_b', status: 'online' }).allowed,
        false,
      );
      assert.equal(
        canReadDocument(store, admin, 'userPresence/uid_a', { uid: 'uid_a' }).allowed,
        true,
      );

      // 6. Client self-update on clients/{id}, budgets, financialRecords, and cases NPS matches firestore.rules
      assert.equal(
        canWriteDocument(store, clientA, 'update', 'clients/cli_a', { nomeCompleto: 'Maria A.', cpf: '111.222.333-44' }).allowed,
        true,
      );
      assert.equal(
        canWriteDocument(store, clientA, 'update', 'clients/cli_a', { portalLiberado: true }).allowed,
        false,
      );
      store.setDoc('budgets/bud_a', { id: 'bud_a', clientId: 'cli_a', status: 'Enviado ao Cliente' });
      assert.equal(
        canWriteDocument(store, clientA, 'update', 'budgets/bud_a', { status: 'Aprovado', aprovadoEm: '2026-12-01T10:00:00Z' }).allowed,
        true,
      );
      assert.equal(
        canWriteDocument(store, clientA, 'update', 'budgets/bud_a', { totalGeral: 0 }).allowed,
        false,
      );
      store.setDoc('financialRecords/fin_a', { id: 'fin_a', clientId: 'cli_a', status: 'Pendente' });
      assert.equal(
        canWriteDocument(store, clientA, 'update', 'financialRecords/fin_a', { comprovanteUrl: '/uploads/comprovante.pdf' }).allowed,
        true,
      );
      assert.equal(
        canWriteDocument(store, clientA, 'update', 'financialRecords/fin_a', { status: 'Pago' }).allowed,
        false,
      );
      assert.equal(
        canWriteDocument(store, clientA, 'update', 'cases/case_a', { npsNota: 5, npsComentario: 'Excelente' }).allowed,
        true,
      );
      assert.equal(
        canWriteDocument(store, clientA, 'update', 'cases/case_a', { etapaPipeline: 8 }).allowed,
        false,
      );

      // 7. Denied-access audit log collection: immutable owner create (even unverified), admin/consultor read-only
      assert.equal(
        canWriteDocument(store, unverifiedClient, 'set', 'accessDeniedLogs/adl_1', {
          id: 'adl_1',
          actorUid: 'uid_a',
          actorEmail: 'a@example.com',
          conflictOrigin: 'regra_rls',
        }).allowed,
        true,
      );
      assert.equal(
        canWriteDocument(store, unverifiedClient, 'set', 'accessDeniedLogs/adl_spoof', {
          id: 'adl_spoof',
          actorUid: 'uid_b',
          actorEmail: 'b@example.com',
          conflictOrigin: 'regra_rls',
        }).allowed,
        false,
      );
      store.setDoc('accessDeniedLogs/adl_existing', {
        id: 'adl_existing',
        actorUid: 'uid_a',
        actorEmail: 'a@example.com',
      });
      assert.equal(
        canWriteDocument(store, admin, 'update', 'accessDeniedLogs/adl_existing', { conflictOrigin: 'escopo_papel' }).allowed,
        false,
      );
      assert.equal(
        canWriteDocument(store, admin, 'delete', 'accessDeniedLogs/adl_existing', undefined).allowed,
        false,
      );
      assert.equal(canQueryCollection(unverifiedClient, 'accessDeniedLogs').allowed, false);
      assert.equal(canQueryCollection(assist, 'accessDeniedLogs').allowed, false);
      assert.equal(canQueryCollection(admin, 'accessDeniedLogs').allowed, true);
      assert.equal(
        canReadDocument(store, admin, 'accessDeniedLogs/adl_existing', store.getDoc('accessDeniedLogs/adl_existing')!.data).allowed,
        true,
      );

      // 8. Parity hardening: diagnosticSessions, B2B admin-only, mediaAssets, partners/proposals, and field-level client write allowlists
      const validTokenId = 'sess_token_1234567890_abcdef';
      store.setDoc(`diagnosticSessions/${validTokenId}`, {
        id: validTokenId,
        expiraEmMs: Date.now() + 3600_000,
      });
      store.setDoc('diagnosticSessions/expired_token_1234567890_xyz', {
        id: 'expired_token_1234567890_xyz',
        expiraEmMs: Date.now() - 10_000,
      });
      assert.equal(canQueryCollection(anon, 'diagnosticSessions').allowed, false);
      assert.equal(canQueryCollection(clientA, 'diagnosticSessions').allowed, false);
      assert.equal(canQueryCollection(assist, 'diagnosticSessions').allowed, true);
      assert.equal(
        canReadDocument(store, anon, `diagnosticSessions/${validTokenId}`, store.getDoc(`diagnosticSessions/${validTokenId}`)!.data).allowed,
        true,
      );
      assert.equal(
        canReadDocument(store, anon, 'diagnosticSessions/short_id', { expiraEmMs: Date.now() + 60_000 }).allowed,
        false,
      );
      assert.equal(
        canReadDocument(
          store,
          anon,
          'diagnosticSessions/expired_token_1234567890_xyz',
          store.getDoc('diagnosticSessions/expired_token_1234567890_xyz')!.data,
        ).allowed,
        false,
      );

      // Admin-only B2B collections & subcollections
      store.setDoc('users/uid_consultor', { uid: 'uid_consultor', role: 'consultor', status: 'ativo' });
      const consultor = resolveDbActor(store, { uid: 'uid_consultor', email: 'consultor@example.com' }, adminEmails);
      assert.equal(canQueryCollection(consultor, 'b2bFollowUpCampaigns').allowed, false);
      assert.equal(canQueryCollection(consultor, 'b2bProspectionConfig').allowed, false);
      assert.equal(canReadDocument(store, consultor, 'b2bProspectionConfig/default/chunks/c1', {}).allowed, false);
      assert.equal(canWriteDocument(store, consultor, 'set', 'b2bProspectionConfig/default/chunks/c1', { x: 1 }).allowed, false);
      assert.equal(canReadDocument(store, admin, 'b2bProspectionConfig/default/chunks/c1', {}).allowed, true);

      // mediaAssets staff-only; partners & partnerProposals admin/consultor-only
      assert.equal(canQueryCollection(anon, 'mediaAssets').allowed, false);
      assert.equal(canQueryCollection(assist, 'mediaAssets').allowed, true);
      assert.equal(canQueryCollection(assist, 'partners').allowed, false);
      assert.equal(canQueryCollection(consultor, 'partners').allowed, true);
      assert.equal(canWriteDocument(store, assist, 'set', 'partners/p1', { nome: 'Test' }).allowed, false);
      assert.equal(canWriteDocument(store, consultor, 'set', 'partners/p1', { nome: 'Test' }).allowed, true);
      assert.equal(canWriteDocument(store, assist, 'update', 'partnerProposals/pp1', { status: 'Aprovado' }).allowed, false);
      assert.equal(canWriteDocument(store, consultor, 'update', 'partnerProposals/pp1', { status: 'Aprovado' }).allowed, true);

      // leads self-update cannot alter statusFunil or notas
      store.setDoc('leads/lead_self', {
        id: 'lead_self',
        email: 'a@example.com',
        statusFunil: 'Novo',
        sessionToken: 'lead_session_token_1234567890_abc',
      });
      assert.equal(
        canWriteDocument(store, anon, 'update', 'leads/lead_self', {
          sessionToken: 'lead_session_token_1234567890_abc',
          telefone: '+5511999999999',
        }).allowed,
        true,
      );
      assert.equal(
        canWriteDocument(store, anon, 'update', 'leads/lead_self', {
          sessionToken: 'lead_session_token_1234567890_abc',
          statusFunil: 'Fechado',
        }).allowed,
        false,
      );
      assert.equal(
        canWriteDocument(store, clientA, 'update', 'leads/lead_self', { notas: 'hack' }).allowed,
        false,
      );

      // caseDocuments client upload allowlist (cannot self-approve)
      store.setDoc('caseDocuments/doc_a', { id: 'doc_a', clientId: 'cli_a', status: 'Pendente' });
      assert.equal(
        canWriteDocument(store, clientA, 'update', 'caseDocuments/doc_a', {
          arquivoUrl: '/uploads/passaporte.pdf',
          status: 'Enviado',
        }).allowed,
        true,
      );
      assert.equal(
        canWriteDocument(store, clientA, 'update', 'caseDocuments/doc_a', { status: 'Aprovado' }).allowed,
        false,
      );

      // generatedDocuments client signature allowlist & cancelled block
      store.setDoc('generatedDocuments/gd_active', {
        id: 'gd_active',
        clientId: 'cli_a',
        liberadoAoCliente: true,
        status: 'Disponível',
      });
      store.setDoc('generatedDocuments/gd_cancelled', {
        id: 'gd_cancelled',
        clientId: 'cli_a',
        liberadoAoCliente: true,
        canceladoEm: '2026-12-01T00:00:00Z',
      });
      assert.equal(
        canWriteDocument(store, clientA, 'update', 'generatedDocuments/gd_active', {
          status: 'Assinado',
          assinadoEm: '2026-12-01T12:00:00Z',
        }).allowed,
        true,
      );
      assert.equal(
        canWriteDocument(store, clientA, 'update', 'generatedDocuments/gd_active', {
          conteudoHtml: '<p>tampered</p>',
        }).allowed,
        false,
      );
      assert.equal(
        canWriteDocument(store, clientA, 'update', 'generatedDocuments/gd_cancelled', {
          status: 'Assinado',
        }).allowed,
        false,
      );

      // communicationLogs & clientNotifications client update allowlists
      store.setDoc('communicationLogs/msg_a', { id: 'msg_a', clientId: 'cli_a', mensagem: 'Oi' });
      store.setDoc('clientNotifications/not_a', { id: 'not_a', clientId: 'cli_a', lida: false });
      assert.equal(
        canWriteDocument(store, clientA, 'update', 'communicationLogs/msg_a', { lidaPeloCliente: true }).allowed,
        true,
      );
      assert.equal(
        canWriteDocument(store, clientA, 'update', 'communicationLogs/msg_a', { mensagem: 'editada' }).allowed,
        false,
      );
      assert.equal(
        canWriteDocument(store, clientA, 'update', 'clientNotifications/not_a', { lida: true }).allowed,
        true,
      );
      assert.equal(
        canWriteDocument(store, clientA, 'update', 'clientNotifications/not_a', { titulo: 'tampered' }).allowed,
        false,
      );
    } finally {
      store.close();
    }
  });
});


