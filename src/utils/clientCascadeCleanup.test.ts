import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildUnlinkedLeadPatchAfterCaseDelete,
  buildUnlinkedLeadPatchAfterClientDelete,
  collectClientCascadeDeletionPlan,
  evaluateUserCleanupAfterClientDelete,
  PROTECTED_PRIMARY_ADMIN_EMAIL,
  purgeCaseFromWorkspaceSnapshot,
  purgeClientFromWorkspaceSnapshot,
  shouldRetryDiagnosticLeadAsFreshCreate,
} from './clientCascadeCleanup';
import { findOrphanedConvertedLeads } from './leadConversionHelpers';
import type { Client, Lead } from '../types/domain';
import type { WorkspaceDataShape } from './workspaceCacheSync';

const makeClient = (overrides: Partial<Client> = {}): Client => ({
  id: 'cli_target',
  nomeCompleto: 'Maria Silva',
  cpf: '123.456.789-00',
  email: 'maria@exemplo.com',
  whatsapp: '+55 11 99999-0001',
  portalLiberado: true,
  statusAcessoPortal: 'Liberado',
  userId: 'uid_maria',
  createdAt: '2026-01-10T10:00:00.000Z',
  updatedAt: '2026-01-10T10:00:00.000Z',
  ...overrides,
});

const makeLead = (overrides: Partial<Lead> = {}): Lead => ({
  id: 'lead_1',
  nome: 'Maria Silva',
  whatsapp: '+55 11 99999-0001',
  email: 'maria@exemplo.com',
  cidadeUf: 'São Paulo/SP',
  origem: 'Site',
  interesse: 'Mercosul',
  statusFunil: 'Fechado',
  prioridade: 'Alta',
  lgpdAceito: true,
  lgpdVersao: '1.0',
  lgpdData: '2026-01-05T10:00:00.000Z',
  convertedClientId: 'cli_target',
  convertedCaseId: 'case_1',
  createdAt: '2026-01-05T10:00:00.000Z',
  updatedAt: '2026-01-10T10:00:00.000Z',
  ...overrides,
});

const makeWorkspace = (overrides: Partial<WorkspaceDataShape> = {}): WorkspaceDataShape => ({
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
  ...overrides,
});

describe('shouldRetryDiagnosticLeadAsFreshCreate', () => {
  it('returns true for permission-denied, not-found, and precondition failures on stale lead updates', () => {
    assert.equal(shouldRetryDiagnosticLeadAsFreshCreate({ code: 'permission-denied', message: 'Missing or insufficient permissions' }), true);
    assert.equal(shouldRetryDiagnosticLeadAsFreshCreate(new Error('NOT_FOUND: no document to update')), true);
    assert.equal(shouldRetryDiagnosticLeadAsFreshCreate(new Error('failed-precondition')), true);
  });

  it('returns false for offline, quota exhaustion, or client-side validation errors', () => {
    assert.equal(shouldRetryDiagnosticLeadAsFreshCreate(new Error('offline')), false);
    assert.equal(shouldRetryDiagnosticLeadAsFreshCreate({ code: 'resource-exhausted', message: 'Quota exceeded' }), false);
    assert.equal(shouldRetryDiagnosticLeadAsFreshCreate(new Error('network-request-failed')), false);
    assert.equal(shouldRetryDiagnosticLeadAsFreshCreate(new Error('Informe um WhatsApp válido (mínimo 6 dígitos).')), false);
    assert.equal(shouldRetryDiagnosticLeadAsFreshCreate(new Error('Informe um e-mail válido.')), false);
    assert.equal(shouldRetryDiagnosticLeadAsFreshCreate(new Error('Informe o nome completo (mínimo 2 caracteres).')), false);
  });
});

describe('collectClientCascadeDeletionPlan', () => {
  it('collects all client-, userId-, and case-linked records across all collections while sparing other clients', () => {
    const target = makeClient();
    const plan = collectClientCascadeDeletionPlan({
      client: target,
      cases: [
        { id: 'case_1', clientId: 'cli_target' },
        { id: 'case_2', clientId: 'cli_target' },
        { id: 'case_other', clientId: 'cli_other' },
      ],
      dependents: [
        { id: 'dep_1', clientId: 'cli_target' },
        { id: 'dep_other', clientId: 'cli_other' },
      ],
      caseFinancials: [
        { id: 'case_1', caseId: 'case_1', clientId: 'cli_target' },
        { id: 'case_other', caseId: 'case_other', clientId: 'cli_other' },
      ],
      caseDocuments: [
        { id: 'doc_1', clientId: 'cli_target', caseId: 'case_1', arquivoUrl: '/api/uploads/passaporte.pdf' },
        { id: 'doc_legacy', clientId: '', caseId: 'case_2', arquivoUrl: '/api/uploads/certidao.pdf' },
        { id: 'doc_other', clientId: 'cli_other', caseId: 'case_other', arquivoUrl: '/api/uploads/other.pdf' },
      ],
      tasks: [
        { id: 'task_1', clientId: 'cli_target', caseId: 'case_1' },
        { id: 'task_other', clientId: 'cli_other', caseId: 'case_other' },
      ],
      deadlines: [{ id: 'dl_1', clientId: 'cli_target', caseId: 'case_1' }],
      appointments: [{ id: 'appt_1', clientId: 'cli_target', caseId: 'case_1' }],
      communicationLogs: [
        { id: 'log_by_client', clientId: 'cli_target', caseId: 'case_1' },
        { id: 'log_by_uid', clientId: 'uid_maria' },
        { id: 'log_other', clientId: 'cli_other' },
      ],
      viabilityAssessments: [{ id: 'va_1', clientId: 'cli_target', caseId: 'case_1' }],
      budgets: [{ id: 'bud_1', clientId: 'cli_target', caseId: 'case_1' }],
      financialRecords: [{ id: 'fin_1', clientId: 'cli_target', caseId: 'case_1' }],
      generatedDocuments: [{ id: 'gen_1', clientId: 'cli_target', caseId: 'case_1' }],
      clientNotifications: [
        { id: 'notif_1', clientId: 'cli_target' },
        { id: 'notif_by_case', caseId: 'case_2' },
        { id: 'notif_other', clientId: 'cli_other' },
      ],
      fcmTokens: [
        { id: 'tok_1', clientId: 'cli_target', uid: 'uid_maria' },
        { id: 'tok_2', uid: 'uid_maria' },
        { id: 'tok_other', clientId: 'cli_other', uid: 'uid_other' },
      ],
    });

    assert.deepEqual(plan.caseIds, ['case_1', 'case_2']);
    assert.deepEqual(plan.dependentIds, ['dep_1']);
    // Includes both case_1 and case_2 1:1 financial summary IDs
    assert.deepEqual(plan.caseFinancialIds.sort(), ['case_1', 'case_2']);
    assert.deepEqual(plan.caseDocumentIds.sort(), ['doc_1', 'doc_legacy']);
    assert.deepEqual(plan.caseDocumentUploadUrls.sort(), ['/api/uploads/certidao.pdf', '/api/uploads/passaporte.pdf']);
    assert.deepEqual(plan.taskIds, ['task_1']);
    assert.deepEqual(plan.deadlineIds, ['dl_1']);
    assert.deepEqual(plan.appointmentIds, ['appt_1']);
    assert.deepEqual(plan.communicationLogIds.sort(), ['log_by_client', 'log_by_uid']);
    assert.deepEqual(plan.viabilityAssessmentIds, ['va_1']);
    assert.deepEqual(plan.budgetIds, ['bud_1']);
    assert.deepEqual(plan.financialRecordIds, ['fin_1']);
    assert.deepEqual(plan.generatedDocumentIds, ['gen_1']);
    assert.deepEqual(plan.clientNotificationIds.sort(), ['notif_1', 'notif_by_case']);
    assert.deepEqual(plan.fcmTokenIds.sort(), ['tok_1', 'tok_2']);
  });
});

describe('buildUnlinkedLeadPatchAfterClientDelete & orphan prevention', () => {
  it('unlinks converted lead, transitions Fechado -> Perdido, and leaves zero orphaned converted leads', () => {
    const deletedClient = makeClient();
    const otherClient = makeClient({ id: 'cli_other', nomeCompleto: 'João Lima', email: 'joao@exemplo.com' });
    const convertedLead = makeLead({ notas: 'Atendido no WhatsApp' });
    const closedByEmailOnly = makeLead({
      id: 'lead_2',
      convertedClientId: undefined,
      convertedCaseId: undefined,
      email: 'MARIA@EXEMPLO.COM',
      statusFunil: 'Fechado',
    });
    const unrelatedLead = makeLead({
      id: 'lead_other',
      nome: 'João Lima',
      email: 'joao@exemplo.com',
      convertedClientId: 'cli_other',
      convertedCaseId: 'case_other',
      statusFunil: 'Fechado',
    });

    const deletedCaseIds = new Set(['case_1']);
    const nowIso = '2026-12-14T12:00:00.000Z';

    const patch1 = buildUnlinkedLeadPatchAfterClientDelete(convertedLead, deletedClient, deletedCaseIds, nowIso);
    const patch2 = buildUnlinkedLeadPatchAfterClientDelete(closedByEmailOnly, deletedClient, deletedCaseIds, nowIso);
    const patchOther = buildUnlinkedLeadPatchAfterClientDelete(unrelatedLead, deletedClient, deletedCaseIds, nowIso);

    assert.ok(patch1);
    assert.equal(patch1.nextStatusFunil, 'Perdido');
    assert.equal(patch1.patchedLead.convertedClientId, undefined);
    assert.equal(patch1.patchedLead.convertedCaseId, undefined);
    assert.ok(patch1.nextNotas.includes('Atendido no WhatsApp'));
    assert.ok(patch1.nextNotas.includes('excluída'));

    assert.ok(patch2);
    assert.equal(patch2.nextStatusFunil, 'Perdido');
    assert.equal(patchOther, null);

    // Crucial integrity invariant: ZERO "lead fechado sem ficha" orphans remain!
    const remainingLeads = [patch1.patchedLead, patch2.patchedLead, unrelatedLead];
    const remainingClients = [otherClient];
    assert.deepEqual(findOrphanedConvertedLeads(remainingLeads, remainingClients), []);
  });

  it('clears only convertedCaseId when deleting a single case without deleting the client', () => {
    const lead = makeLead();
    const patch = buildUnlinkedLeadPatchAfterCaseDelete(lead, 'case_1', '2026-12-14T12:00:00.000Z');
    assert.ok(patch);
    assert.equal(patch.patchedLead.convertedCaseId, undefined);
    assert.equal(patch.patchedLead.convertedClientId, 'cli_target');
    assert.equal(patch.patchedLead.statusFunil, 'Fechado');
  });
});

describe('evaluateUserCleanupAfterClientDelete', () => {
  it('unlinks linked client portal account and marks presence/subcollections for cleanup', () => {
    const deletedClient = makeClient();
    const decision = evaluateUserCleanupAfterClientDelete(
      { uid: 'uid_maria', email: 'maria@exemplo.com', role: 'cliente', status: 'ativo', clientId: 'cli_target' },
      deletedClient,
    );
    assert.deepEqual(decision, {
      uid: 'uid_maria',
      shouldUnlinkUserDoc: true,
      nextStatus: 'pendente',
      shouldCleanupPresenceAndSubcollections: true,
    });
  });

  it('never touches primary admin or staff roles', () => {
    const deletedClient = makeClient({ email: PROTECTED_PRIMARY_ADMIN_EMAIL });
    assert.equal(
      evaluateUserCleanupAfterClientDelete(
        { uid: 'uid_admin', email: PROTECTED_PRIMARY_ADMIN_EMAIL, role: 'admin', status: 'ativo', clientId: 'cli_target' },
        deletedClient,
      ),
      null,
    );
    assert.equal(
      evaluateUserCleanupAfterClientDelete(
        { uid: 'uid_consultor', email: 'consultor@empresa.com', role: 'consultor', status: 'ativo' },
        makeClient({ email: 'consultor@empresa.com' }),
      ),
      null,
    );
  });
});

describe('purgeClientFromWorkspaceSnapshot & purgeCaseFromWorkspaceSnapshot', () => {
  it('removes every trace of a deleted client across all workspace arrays while preserving other clients', () => {
    const target = makeClient();
    const other = makeClient({ id: 'cli_other', nomeCompleto: 'João Lima', email: 'joao@exemplo.com', userId: 'uid_joao' });
    const leadTarget = makeLead();
    const leadOther = makeLead({
      id: 'lead_other',
      email: 'joao@exemplo.com',
      convertedClientId: 'cli_other',
      convertedCaseId: 'case_other',
    });

    const snapshot = makeWorkspace({
      leads: [leadTarget, leadOther] as unknown as Array<Record<string, unknown>>,
      clients: [target, other] as unknown as Array<Record<string, unknown>>,
      dependents: [
        { id: 'dep_1', clientId: 'cli_target' },
        { id: 'dep_other', clientId: 'cli_other' },
      ],
      cases: [
        { id: 'case_1', clientId: 'cli_target' },
        { id: 'case_other', clientId: 'cli_other' },
      ],
      caseFinancials: [
        { caseId: 'case_1', clientId: 'cli_target' },
        { caseId: 'case_other', clientId: 'cli_other' },
      ],
      caseDocuments: [
        { id: 'doc_1', clientId: 'cli_target', caseId: 'case_1' },
        { id: 'doc_other', clientId: 'cli_other', caseId: 'case_other' },
      ],
      tasks: [{ id: 'task_1', clientId: 'cli_target', caseId: 'case_1' }],
      deadlines: [{ id: 'dl_1', clientId: 'cli_target', caseId: 'case_1' }],
      appointments: [{ id: 'ap_1', clientId: 'cli_target', caseId: 'case_1' }],
      communicationLogs: [
        { id: 'log_1', clientId: 'cli_target' },
        { id: 'log_uid', clientId: 'uid_maria' },
        { id: 'log_other', clientId: 'cli_other' },
      ],
      viabilityAssessments: [{ id: 'va_1', clientId: 'cli_target' }],
      budgets: [{ id: 'b_1', clientId: 'cli_target' }],
      financialRecords: [{ id: 'f_1', clientId: 'cli_target' }],
      generatedDocuments: [{ id: 'g_1', clientId: 'cli_target' }],
    });

    const leadPatch = buildUnlinkedLeadPatchAfterClientDelete(
      leadTarget,
      target,
      new Set(['case_1']),
      '2026-12-14T12:00:00.000Z',
    )!;
    const unlinkedMap = new Map<string, Lead>([[leadPatch.leadId, leadPatch.patchedLead]]);

    const purged = purgeClientFromWorkspaceSnapshot(snapshot, target, new Set(['case_1']), unlinkedMap);

    assert.deepEqual(((purged.clients || []) as unknown as Client[]).map((c) => c.id), ['cli_other']);
    assert.deepEqual(((purged.cases || []) as Array<{ id: string }>).map((c) => c.id), ['case_other']);
    assert.deepEqual(((purged.dependents || []) as Array<{ id: string }>).map((d) => d.id), ['dep_other']);
    assert.deepEqual(((purged.caseFinancials || []) as Array<{ caseId: string }>).map((cf) => cf.caseId), ['case_other']);
    assert.deepEqual(((purged.caseDocuments || []) as Array<{ id: string }>).map((d) => d.id), ['doc_other']);
    assert.equal((purged.tasks || []).length, 0);
    assert.equal((purged.deadlines || []).length, 0);
    assert.equal((purged.appointments || []).length, 0);
    assert.deepEqual(((purged.communicationLogs || []) as Array<{ id: string }>).map((l) => l.id), ['log_other']);
    assert.equal((purged.viabilityAssessments || []).length, 0);
    assert.equal((purged.budgets || []).length, 0);
    assert.equal((purged.financialRecords || []).length, 0);
    assert.equal((purged.generatedDocuments || []).length, 0);

    // Zero orphaned converted leads after purge
    assert.deepEqual(
      findOrphanedConvertedLeads(
        (purged.leads || []) as unknown as Lead[],
        (purged.clients || []) as unknown as Client[],
      ),
      [],
    );
  });

  it('purges a single case without touching sibling client records', () => {
    const snapshot = makeWorkspace({
      leads: [makeLead()] as unknown as Array<Record<string, unknown>>,
      clients: [makeClient()] as unknown as Array<Record<string, unknown>>,
      cases: [
        { id: 'case_1', clientId: 'cli_target' },
        { id: 'case_2', clientId: 'cli_target' },
      ],
      caseFinancials: [
        { caseId: 'case_1', clientId: 'cli_target' },
        { caseId: 'case_2', clientId: 'cli_target' },
      ],
      caseDocuments: [
        { id: 'doc_1', clientId: 'cli_target', caseId: 'case_1' },
        { id: 'doc_2', clientId: 'cli_target', caseId: 'case_2' },
      ],
      tasks: [{ id: 'task_1', clientId: 'cli_target', caseId: 'case_1' }],
    });

    const patch = buildUnlinkedLeadPatchAfterCaseDelete(makeLead(), 'case_1', '2026-12-14T12:00:00.000Z')!;
    const purged = purgeCaseFromWorkspaceSnapshot(
      snapshot,
      'case_1',
      new Map([[patch.leadId, patch.patchedLead]]),
    );

    assert.deepEqual(((purged.cases || []) as Array<{ id: string }>).map((c) => c.id), ['case_2']);
    assert.deepEqual(((purged.caseDocuments || []) as Array<{ id: string }>).map((d) => d.id), ['doc_2']);
    assert.equal((purged.tasks || []).length, 0);
    assert.equal(((purged.leads || []) as unknown as Lead[])[0].convertedCaseId, undefined);
    assert.equal(((purged.leads || []) as unknown as Lead[])[0].convertedClientId, 'cli_target');
  });

  it('prunes deleted cases from sidebar recent-cases storage list', async () => {
    const { pruneDeletedRecentCases } = await import('./panelWorkspaceState');
    const recents = [
      { id: 'r1', caseId: 'case_deleted', label: 'Residencia Mercosul - Carlos' },
      { id: 'r2', caseId: 'case_active', label: 'Visto Trabalho - Ana' },
    ];
    const pruned = pruneDeletedRecentCases(recents, new Set(['case_active']));
    assert.deepEqual(pruned, [{ id: 'r2', caseId: 'case_active', label: 'Visto Trabalho - Ana' }]);
  });
});
