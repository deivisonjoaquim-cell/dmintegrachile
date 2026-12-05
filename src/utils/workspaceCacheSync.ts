/**
 * Pure, framework-agnostic incremental cache synchronization & write-size compaction
 * utilities for Firebase Spark Free-Tier quota preservation.
 *
 * Eliminates the #1 Firestore read amplifier (re-reading all 22 collections after every
 * single save/delete) by patching the cached workspace in-place or re-fetching only
 * the 1-2 mutated collections.
 */

export type WorkspaceCollectionKey =
  | 'leads'
  | 'clients'
  | 'dependents'
  | 'cases'
  | 'caseFinancials'
  | 'caseDocuments'
  | 'tasks'
  | 'deadlines'
  | 'appointments'
  | 'communicationLogs'
  | 'viabilityAssessments'
  | 'budgets'
  | 'financialRecords'
  | 'partners'
  | 'partnerProposals'
  | 'messageTemplates'
  | 'documentTemplates'
  | 'generatedDocuments'
  | 'auditLogs'
  | 'staffUsers';

export type WorkspaceDataShape = Record<WorkspaceCollectionKey, Array<Record<string, unknown>>>;

const COLLECTION_TO_WORKSPACE_KEY: Record<string, WorkspaceCollectionKey> = {
  leads: 'leads',
  clients: 'clients',
  dependents: 'dependents',
  cases: 'cases',
  caseFinancials: 'caseFinancials',
  caseDocuments: 'caseDocuments',
  tasks: 'tasks',
  deadlines: 'deadlines',
  appointments: 'appointments',
  communicationLogs: 'communicationLogs',
  viabilityAssessments: 'viabilityAssessments',
  budgets: 'budgets',
  financialRecords: 'financialRecords',
  partners: 'partners',
  partnerProposals: 'partnerProposals',
  messageTemplates: 'messageTemplates',
  documentTemplates: 'documentTemplates',
  generatedDocuments: 'generatedDocuments',
  auditLogs: 'auditLogs',
  users: 'staffUsers',
};

export function mapCollectionToWorkspaceKey(collectionName: string): WorkspaceCollectionKey | null {
  return COLLECTION_TO_WORKSPACE_KEY[collectionName] ?? null;
}

function getRecordIdentifier(item: Record<string, unknown>, key: WorkspaceCollectionKey): string {
  if (key === 'staffUsers') {
    return String(item.uid || item.id || '');
  }
  return String(item.id || '');
}

/**
 * Applies an optimistic in-memory upsert to a cached workspace snapshot so child
 * `onRefresh()` calls after `saveDocumentAudited` cost 0 Firestore reads.
 */
export function applyWorkspaceDocumentUpsert<T extends WorkspaceDataShape>(
  workspace: T,
  collectionName: string,
  docId: string,
  docData: Record<string, unknown>,
  options?: { merge?: boolean },
): T {
  const key = mapCollectionToWorkspaceKey(collectionName);
  if (!key) return workspace;

  const list = workspace[key];
  if (!Array.isArray(list)) return workspace;

  const normalizedRecord: Record<string, unknown> =
    key === 'staffUsers'
      ? { ...docData, uid: String(docData.uid || docId) }
      : { ...docData, id: docId };

  // Keep staffUsers filtered to active staff roles (mirrors fetchStaffWorkspaceData)
  if (key === 'staffUsers') {
    const role = normalizedRecord.role;
    const isActiveStaff =
      (role === 'admin' || role === 'consultor' || role === 'assistente') &&
      normalizedRecord.status !== 'inativo';
    if (!isActiveStaff) {
      return {
        ...workspace,
        [key]: list.filter((item) => getRecordIdentifier(item, key) !== docId),
      };
    }
  }

  // Keep partners filtered from soft-deleted records
  if (key === 'partners' && (normalizedRecord.deleted === true || normalizedRecord.deletedAt)) {
    return {
      ...workspace,
      [key]: list.filter((item) => getRecordIdentifier(item, key) !== docId),
    };
  }

  const idx = list.findIndex((item) => getRecordIdentifier(item, key) === docId);
  const nextList =
    idx >= 0
      ? list.map((item, i) =>
          i === idx
            ? options?.merge !== false
              ? { ...item, ...normalizedRecord }
              : normalizedRecord
            : item,
        )
      : [normalizedRecord, ...list];

  return {
    ...workspace,
    [key]: nextList,
  };
}

/**
 * Applies an optimistic in-memory delete to a cached workspace snapshot so
 * `deleteDocumentAudited` updates the UI with 0 extra Firestore reads.
 */
export function applyWorkspaceDocumentDelete<T extends WorkspaceDataShape>(
  workspace: T,
  collectionName: string,
  docId: string,
): T {
  const key = mapCollectionToWorkspaceKey(collectionName);
  if (!key) return workspace;

  const list = workspace[key];
  if (!Array.isArray(list)) return workspace;

  const nextList = list.filter((item) => getRecordIdentifier(item, key) !== docId);
  if (nextList.length === list.length) return workspace;

  return {
    ...workspace,
    [key]: nextList,
  };
}

/**
 * Merges a targeted subset of re-fetched collections into an existing workspace
 * snapshot without touching the remaining 18-20 untouched collections.
 */
export function mergePartialWorkspaceCollections<T extends WorkspaceDataShape>(
  workspace: T,
  partial: Partial<T>,
): T {
  return {
    ...workspace,
    ...partial,
  };
}

/**
 * Dirty-collection registry for composite writes (e.g., cascade deletes, client merges,
 * partner sync) so incremental refresh only re-reads the specific mutated collections.
 */
export interface DirtyCollectionTracker {
  mark: (collectionName: string) => void;
  markMany: (collectionNames: string[]) => void;
  peek: () => WorkspaceCollectionKey[];
  consume: () => WorkspaceCollectionKey[];
  clear: () => void;
  size: () => number;
}

export function createDirtyCollectionTracker(): DirtyCollectionTracker {
  const dirty = new Set<WorkspaceCollectionKey>();
  return {
    mark(collectionName: string) {
      const key = mapCollectionToWorkspaceKey(collectionName);
      if (key) dirty.add(key);
    },
    markMany(collectionNames: string[]) {
      for (const col of collectionNames) {
        const key = mapCollectionToWorkspaceKey(col);
        if (key) dirty.add(key);
      }
    },
    peek() {
      return Array.from(dirty);
    },
    consume() {
      const items = Array.from(dirty);
      dirty.clear();
      return items;
    },
    clear() {
      dirty.clear();
    },
    size() {
      return dirty.size;
    },
  };
}

/**
 * Compacts audit `antes` / `depois` values so each Firestore audit document stays
 * well under 1 KiB (1 Firestore Enterprise write unit instead of 4-10 write units!).
 */
export function compactAuditValue(value: unknown, maxChars = 320): string {
  if (value === undefined || value === null) return '';

  const sanitize = (node: unknown, depth = 0): unknown => {
    if (node === null || node === undefined) return node;
    if (typeof node === 'string') {
      if (node.startsWith('data:')) {
        return `[data-url:${node.length}B]`;
      }
      if (node.length > 140) {
        return `${node.slice(0, 137)}...`;
      }
      return node;
    }
    if (typeof node !== 'object') return node;
    if (depth >= 2) {
      return Array.isArray(node) ? `[${node.length} itens]` : '[objeto]';
    }
    if (Array.isArray(node)) {
      if (node.length > 6) {
        return [...node.slice(0, 5).map((v) => sanitize(v, depth + 1)), `+${node.length - 5}`];
      }
      return node.map((v) => sanitize(v, depth + 1));
    }
    const out: Record<string, unknown> = {};
    const entries = Object.entries(node as Record<string, unknown>);
    let kept = 0;
    for (const [k, v] of entries) {
      if (v === undefined || v === null || v === '') continue;
      if (kept >= 12) {
        out._more = `+${entries.length - kept}`;
        break;
      }
      out[k] = sanitize(v, depth + 1);
      kept += 1;
    }
    return out;
  };

  if (typeof value === 'string') {
    const cleaned = value.startsWith('data:') ? `[data-url:${value.length}B]` : value;
    return cleaned.length > maxChars ? `${cleaned.slice(0, maxChars - 3)}...` : cleaned;
  }

  try {
    const json = JSON.stringify(sanitize(value, 0));
    if (!json) return '';
    return json.length > maxChars ? `${json.slice(0, maxChars - 3)}...` : json;
  } catch {
    const str = String(value);
    return str.length > maxChars ? `${str.slice(0, maxChars - 3)}...` : str;
  }
}
