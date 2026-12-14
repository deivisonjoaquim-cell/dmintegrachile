import type {
  Appointment,
  Budget,
  Case,
  CaseDocument,
  CaseFinancialSummary,
  Client,
  CommunicationLog,
  Deadline,
  Dependent,
  FinancialRecord,
  GeneratedDocument,
  Lead,
  Task,
  UserProfile,
  ViabilityAssessment,
} from '../types/domain';
import type { WorkspaceDataShape } from './workspaceCacheSync';

export const PROTECTED_PRIMARY_ADMIN_EMAIL = 'deivisonjoaquim@gmail.com';

function normalizeEmail(value?: string | null): string {
  return String(value || '').trim().toLowerCase();
}

function extractErrorText(err: unknown): string {
  if (!err) return '';
  if (typeof err === 'string') return err.toLowerCase();
  if (err instanceof Error) return err.message.toLowerCase();
  if (typeof err === 'object') {
    const rec = err as Record<string, unknown>;
    return `${String(rec.code || '')} ${String(rec.message || '')} ${String(rec.error || '')}`.toLowerCase();
  }
  return String(err).toLowerCase();
}

/**
 * Determines whether a failed diagnostic lead UPDATE against a stale `existingLeadId`
 * (e.g., deleted lead, converted lead with statusFunil != 'Novo', or mismatched sessionToken/createdAt)
 * should automatically fall back to creating a fresh lead document (`makeId('lead')`).
 *
 * Returns `false` for client-side payload validation errors or network/quota outages where
 * retrying immediately as a new document would not succeed either.
 */
export function shouldRetryDiagnosticLeadAsFreshCreate(err: unknown): boolean {
  const text = extractErrorText(err);
  if (!text) return false;

  // Never mask offline/network/quota failures or explicit client validation errors
  if (
    text.includes('offline') ||
    text.includes('resource-exhausted') ||
    text.includes('resource_exhausted') ||
    text.includes('quota') ||
    text.includes('unavailable') ||
    text.includes('network-request-failed') ||
    text.includes('informe o nome') ||
    text.includes('informe um whatsapp') ||
    text.includes('informe um e-mail')
  ) {
    return false;
  }

  return (
    text.includes('permission-denied') ||
    text.includes('permission_denied') ||
    text.includes('missing or insufficient permissions') ||
    text.includes('not-found') ||
    text.includes('not_found') ||
    text.includes('no document to update') ||
    text.includes('failed-precondition')
  );
}

export interface ClientCascadeInput {
  client: Pick<Client, 'id' | 'email' | 'nomeCompleto' | 'userId'>;
  cases: Array<Pick<Case, 'id' | 'clientId'>>;
  dependents: Array<Pick<Dependent, 'id' | 'clientId'>>;
  caseFinancials: Array<Pick<CaseFinancialSummary, 'caseId' | 'clientId'> & { id?: string }>;
  caseDocuments: Array<Pick<CaseDocument, 'id' | 'clientId' | 'caseId' | 'arquivoUrl'>>;
  tasks: Array<Pick<Task, 'id' | 'clientId' | 'caseId'>>;
  deadlines: Array<Pick<Deadline, 'id' | 'clientId' | 'caseId'>>;
  appointments: Array<Pick<Appointment, 'id' | 'clientId' | 'caseId'>>;
  communicationLogs: Array<Pick<CommunicationLog, 'id' | 'clientId' | 'caseId'>>;
  viabilityAssessments: Array<Pick<ViabilityAssessment, 'id' | 'clientId' | 'caseId'>>;
  budgets: Array<Pick<Budget, 'id' | 'clientId' | 'caseId'>>;
  financialRecords: Array<Pick<FinancialRecord, 'id' | 'clientId' | 'caseId'>>;
  generatedDocuments: Array<Pick<GeneratedDocument, 'id' | 'clientId' | 'caseId'>>;
  clientNotifications?: Array<{ id: string; clientId?: string; caseId?: string }>;
  fcmTokens?: Array<{ id: string; clientId?: string; uid?: string }>;
}

export interface ClientCascadeDeletionPlan {
  clientId: string;
  caseIds: string[];
  dependentIds: string[];
  caseFinancialIds: string[];
  caseDocumentIds: string[];
  caseDocumentUploadUrls: string[];
  taskIds: string[];
  deadlineIds: string[];
  appointmentIds: string[];
  communicationLogIds: string[];
  viabilityAssessmentIds: string[];
  budgetIds: string[];
  financialRecordIds: string[];
  generatedDocumentIds: string[];
  clientNotificationIds: string[];
  fcmTokenIds: string[];
}

export function collectClientCascadeDeletionPlan(input: ClientCascadeInput): ClientCascadeDeletionPlan {
  const clientId = input.client.id;
  const userId = (input.client.userId || '').trim();
  const caseIdSet = new Set<string>();

  for (const c of input.cases) {
    if (c.clientId === clientId && c.id) {
      caseIdSet.add(c.id);
    }
  }

  const matchesClientOrCase = (item: { clientId?: string; caseId?: string }): boolean =>
    item.clientId === clientId ||
    Boolean(userId && item.clientId === userId) ||
    Boolean(item.caseId && caseIdSet.has(item.caseId));

  const uniqueIds = <T extends { id: string; clientId?: string; caseId?: string }>(list: T[]): string[] => {
    const out = new Set<string>();
    for (const item of list) {
      if (item.id && matchesClientOrCase(item)) {
        out.add(item.id);
      }
    }
    return Array.from(out);
  };

  const caseFinancialIdSet = new Set<string>();
  for (const cf of input.caseFinancials) {
    const docId = cf.id || cf.caseId;
    if (docId && (cf.clientId === clientId || (cf.caseId && caseIdSet.has(cf.caseId)))) {
      caseFinancialIdSet.add(docId);
    }
  }
  // Ensure every case's 1:1 financial summary doc (keyed by caseId) is included even if not in memory
  for (const cid of caseIdSet) {
    caseFinancialIdSet.add(cid);
  }

  const caseDocumentIds = new Set<string>();
  const uploadUrls = new Set<string>();
  for (const d of input.caseDocuments) {
    if (d.id && matchesClientOrCase(d)) {
      caseDocumentIds.add(d.id);
      if (d.arquivoUrl && d.arquivoUrl.trim()) {
        uploadUrls.add(d.arquivoUrl.trim());
      }
    }
  }

  const fcmTokenIds = new Set<string>();
  for (const tok of input.fcmTokens || []) {
    if (tok.id && (tok.clientId === clientId || (userId && tok.uid === userId))) {
      fcmTokenIds.add(tok.id);
    }
  }

  return {
    clientId,
    caseIds: Array.from(caseIdSet),
    dependentIds: Array.from(new Set(input.dependents.filter((d) => d.clientId === clientId && d.id).map((d) => d.id))),
    caseFinancialIds: Array.from(caseFinancialIdSet),
    caseDocumentIds: Array.from(caseDocumentIds),
    caseDocumentUploadUrls: Array.from(uploadUrls),
    taskIds: uniqueIds(input.tasks),
    deadlineIds: uniqueIds(input.deadlines),
    appointmentIds: uniqueIds(input.appointments),
    communicationLogIds: uniqueIds(input.communicationLogs),
    viabilityAssessmentIds: uniqueIds(input.viabilityAssessments),
    budgetIds: uniqueIds(input.budgets),
    financialRecordIds: uniqueIds(input.financialRecords),
    generatedDocumentIds: uniqueIds(input.generatedDocuments),
    clientNotificationIds: uniqueIds(input.clientNotifications || []),
    fcmTokenIds: Array.from(fcmTokenIds),
  };
}

export interface UnlinkedLeadUpdate {
  leadId: string;
  nextStatusFunil: Lead['statusFunil'];
  nextNotas: string;
  clearConvertedClientId: boolean;
  clearConvertedCaseId: boolean;
  updatedAt: string;
  patchedLead: Lead;
}

/**
 * Computes the safe unlinking patch for a Lead that pointed to a deleted Client or Case.
 * Prevents orphaned "Lead fechado sem ficha de cliente" integrity alerts across the CRM.
 */
export function buildUnlinkedLeadPatchAfterClientDelete(
  lead: Lead,
  deletedClient: Pick<Client, 'id' | 'email' | 'nomeCompleto'>,
  deletedCaseIds: Set<string>,
  nowIso: string,
): UnlinkedLeadUpdate | null {
  const linkedByClientId = Boolean(lead.convertedClientId && lead.convertedClientId === deletedClient.id);
  const linkedByCaseId = Boolean(lead.convertedCaseId && deletedCaseIds.has(lead.convertedCaseId));
  const normalizedClientEmail = normalizeEmail(deletedClient.email);
  const linkedByClosedEmail =
    lead.statusFunil === 'Fechado' &&
    Boolean(normalizedClientEmail) &&
    normalizeEmail(lead.email) === normalizedClientEmail;

  if (!linkedByClientId && !linkedByCaseId && !linkedByClosedEmail) {
    return null;
  }

  const nextStatusFunil: Lead['statusFunil'] = lead.statusFunil === 'Fechado' ? 'Perdido' : lead.statusFunil;
  const dateTag = nowIso.slice(0, 10);
  const auditNote = `[Sistema ${dateTag}] Ficha do cliente "${deletedClient.nomeCompleto}" excluída — vínculo removido automaticamente.`;
  const existingNotas = (lead.notas || '').trim();
  const nextNotas = (existingNotas ? `${existingNotas}\n${auditNote}` : auditNote).slice(0, 4000);

  const patchedLead: Lead = {
    ...lead,
    statusFunil: nextStatusFunil,
    notas: nextNotas,
    updatedAt: nowIso,
  };
  delete patchedLead.convertedClientId;
  delete patchedLead.convertedCaseId;

  return {
    leadId: lead.id,
    nextStatusFunil,
    nextNotas,
    clearConvertedClientId: Boolean(lead.convertedClientId),
    clearConvertedCaseId: Boolean(lead.convertedCaseId),
    updatedAt: nowIso,
    patchedLead,
  };
}

/**
 * Computes the safe unlinking patch for a Lead that pointed to a single deleted Case
 * (the Client record itself still exists, so only `convertedCaseId` is cleared).
 */
export function buildUnlinkedLeadPatchAfterCaseDelete(
  lead: Lead,
  deletedCaseId: string,
  nowIso: string,
): { leadId: string; updatedAt: string; patchedLead: Lead } | null {
  if (!lead.convertedCaseId || lead.convertedCaseId !== deletedCaseId) {
    return null;
  }
  const patchedLead: Lead = {
    ...lead,
    updatedAt: nowIso,
  };
  delete patchedLead.convertedCaseId;
  return {
    leadId: lead.id,
    updatedAt: nowIso,
    patchedLead,
  };
}

export interface UserUnlinkDecision {
  uid: string;
  shouldUnlinkUserDoc: boolean;
  nextStatus?: 'pendente';
  shouldCleanupPresenceAndSubcollections: boolean;
}

/**
 * Determines whether a `users/{uid}` document is linked to a deleted client and should be
 * cleanly unlinked (`clientId: ''`, `status: 'pendente'` for client accounts) without ever
 * touching staff or primary admin accounts.
 */
export function evaluateUserCleanupAfterClientDelete(
  userDoc: Pick<UserProfile, 'uid' | 'email' | 'role' | 'status' | 'clientId'>,
  deletedClient: Pick<Client, 'id' | 'email' | 'userId'>,
): UserUnlinkDecision | null {
  if (!userDoc.uid) return null;

  const userEmail = normalizeEmail(userDoc.email);
  // Absolute safeguard: never touch the primary admin or active staff roles
  if (userEmail === normalizeEmail(PROTECTED_PRIMARY_ADMIN_EMAIL)) {
    return null;
  }
  if (userDoc.role === 'admin' || userDoc.role === 'consultor' || userDoc.role === 'assistente') {
    // Only clear a stray clientId on non-primary staff if it explicitly pointed to this deleted client
    if (userDoc.clientId && userDoc.clientId === deletedClient.id) {
      return {
        uid: userDoc.uid,
        shouldUnlinkUserDoc: true,
        shouldCleanupPresenceAndSubcollections: false,
      };
    }
    return null;
  }

  const clientEmail = normalizeEmail(deletedClient.email);
  const matchesByUid = Boolean(deletedClient.userId && userDoc.uid === deletedClient.userId);
  const matchesByClientId = Boolean(userDoc.clientId && userDoc.clientId === deletedClient.id);
  const matchesByEmail = Boolean(clientEmail && userEmail === clientEmail);

  if (!matchesByUid && !matchesByClientId && !matchesByEmail) {
    return null;
  }

  return {
    uid: userDoc.uid,
    shouldUnlinkUserDoc: true,
    nextStatus: 'pendente',
    shouldCleanupPresenceAndSubcollections: true,
  };
}

function filterOutClientRecordObjects(
  list: Array<Record<string, unknown>> | undefined,
  deletedClientId: string,
  deletedUserId: string,
  deletedCaseIds: Set<string>,
): Array<Record<string, unknown>> {
  if (!Array.isArray(list)) return [];
  return list.filter((item) => {
    const cId = typeof item.clientId === 'string' ? item.clientId : '';
    const caseId = typeof item.caseId === 'string' ? item.caseId : '';
    if (cId === deletedClientId) return false;
    if (deletedUserId && cId === deletedUserId) return false;
    if (caseId && deletedCaseIds.has(caseId)) return false;
    return true;
  });
}

/**
 * Pure immutable purge of a deleted Client and ALL of its linked records from a cached
 * StaffWorkspaceData snapshot (both in-memory and localStorage caches).
 */
export function purgeClientFromWorkspaceSnapshot<T extends WorkspaceDataShape>(
  workspace: T,
  deletedClient: Pick<Client, 'id' | 'userId'>,
  deletedCaseIds: Set<string>,
  unlinkedLeadMap: Map<string, Lead>,
): T {
  const clientId = deletedClient.id;
  const userId = (deletedClient.userId || '').trim();

  const rawCases = Array.isArray(workspace.cases) ? workspace.cases : [];
  const allRemovedCaseIds = new Set(deletedCaseIds);
  for (const c of rawCases) {
    if (c.clientId === clientId && typeof c.id === 'string' && c.id) {
      allRemovedCaseIds.add(c.id);
    }
  }
  const nextCases = rawCases.filter(
    (c) => c.clientId !== clientId && !(typeof c.id === 'string' && allRemovedCaseIds.has(c.id)),
  );

  const rawLeads = Array.isArray(workspace.leads) ? workspace.leads : [];
  const nextLeads = rawLeads.map((l) => {
    const id = typeof l.id === 'string' ? l.id : '';
    const replacement = id ? unlinkedLeadMap.get(id) : undefined;
    return replacement ? (replacement as unknown as Record<string, unknown>) : l;
  });

  return {
    ...workspace,
    leads: nextLeads,
    clients: (Array.isArray(workspace.clients) ? workspace.clients : []).filter((c) => c.id !== clientId),
    dependents: (Array.isArray(workspace.dependents) ? workspace.dependents : []).filter((d) => d.clientId !== clientId),
    cases: nextCases,
    caseFinancials: (Array.isArray(workspace.caseFinancials) ? workspace.caseFinancials : []).filter(
      (cf) => cf.clientId !== clientId && !(typeof cf.caseId === 'string' && allRemovedCaseIds.has(cf.caseId)),
    ),
    caseDocuments: filterOutClientRecordObjects(workspace.caseDocuments, clientId, userId, allRemovedCaseIds),
    tasks: filterOutClientRecordObjects(workspace.tasks, clientId, userId, allRemovedCaseIds),
    deadlines: filterOutClientRecordObjects(workspace.deadlines, clientId, userId, allRemovedCaseIds),
    appointments: filterOutClientRecordObjects(workspace.appointments, clientId, userId, allRemovedCaseIds),
    communicationLogs: filterOutClientRecordObjects(workspace.communicationLogs, clientId, userId, allRemovedCaseIds),
    viabilityAssessments: filterOutClientRecordObjects(workspace.viabilityAssessments, clientId, userId, allRemovedCaseIds),
    budgets: filterOutClientRecordObjects(workspace.budgets, clientId, userId, allRemovedCaseIds),
    financialRecords: filterOutClientRecordObjects(workspace.financialRecords, clientId, userId, allRemovedCaseIds),
    generatedDocuments: filterOutClientRecordObjects(workspace.generatedDocuments, clientId, userId, allRemovedCaseIds),
  };
}

/**
 * Pure immutable purge of a single deleted Case and ALL of its linked records from a cached
 * StaffWorkspaceData snapshot.
 */
export function purgeCaseFromWorkspaceSnapshot<T extends WorkspaceDataShape>(
  workspace: T,
  deletedCaseId: string,
  unlinkedLeadMap: Map<string, Lead>,
): T {
  const filterByCase = (list: Array<Record<string, unknown>> | undefined): Array<Record<string, unknown>> =>
    Array.isArray(list) ? list.filter((item) => item.caseId !== deletedCaseId) : [];

  const rawLeads = Array.isArray(workspace.leads) ? workspace.leads : [];
  const nextLeads = rawLeads.map((l) => {
    const id = typeof l.id === 'string' ? l.id : '';
    const replacement = id ? unlinkedLeadMap.get(id) : undefined;
    return replacement ? (replacement as unknown as Record<string, unknown>) : l;
  });

  return {
    ...workspace,
    leads: nextLeads,
    cases: (Array.isArray(workspace.cases) ? workspace.cases : []).filter((c) => c.id !== deletedCaseId),
    caseFinancials: (Array.isArray(workspace.caseFinancials) ? workspace.caseFinancials : []).filter(
      (cf) => cf.caseId !== deletedCaseId,
    ),
    caseDocuments: filterByCase(workspace.caseDocuments),
    tasks: filterByCase(workspace.tasks),
    deadlines: filterByCase(workspace.deadlines),
    appointments: filterByCase(workspace.appointments),
    communicationLogs: filterByCase(workspace.communicationLogs),
    viabilityAssessments: filterByCase(workspace.viabilityAssessments),
    budgets: filterByCase(workspace.budgets),
    financialRecords: filterByCase(workspace.financialRecords),
    generatedDocuments: filterByCase(workspace.generatedDocuments),
  };
}
