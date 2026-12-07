/**
 * Drop-in local SQLite database client backed by the Express `/api/db/*` + SSE `/api/db/events` engine.
 * Eliminates Firestore read/write quota limits completely while keeping Firebase Auth (Google Sign-In)
 * and server-side RBAC enforcement intact.
 */

export type WhereFilterOp =
  | '=='
  | '!='
  | '<'
  | '<='
  | '>'
  | '>='
  | 'in'
  | 'not-in'
  | 'array-contains'
  | 'array-contains-any';

export type OrderByDirection = 'asc' | 'desc';

export type Unsubscribe = () => void;

export interface LocalDbInstance {
  readonly kind: 'local-sqlite-db';
}

export const localDb: LocalDbInstance = { kind: 'local-sqlite-db' };

export interface DocumentReference {
  readonly type: 'document';
  readonly db: LocalDbInstance;
  readonly path: string;
  readonly id: string;
  readonly collectionPath: string;
}

export interface CollectionReference {
  readonly type: 'collection';
  readonly db: LocalDbInstance;
  readonly path: string;
  readonly id: string;
}

export type QueryConstraint =
  | { type: 'where'; field: string; op: WhereFilterOp; value: unknown }
  | { type: 'orderBy'; field: string; direction: OrderByDirection }
  | { type: 'limit'; value: number };

export interface LocalQuery {
  readonly type: 'query';
  readonly collectionPath: string;
  readonly where: Array<{ field: string; op: WhereFilterOp; value: unknown }>;
  readonly orderBy: Array<{ field: string; direction: OrderByDirection }>;
  readonly limit?: number;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type DocumentData = Record<string, any>;

export interface DocumentSnapshot {
  readonly id: string;
  readonly ref: DocumentReference;
  exists(): boolean;
  data(): DocumentData | undefined;
}

export interface QueryDocumentSnapshot {
  readonly id: string;
  readonly ref: DocumentReference;
  exists(): true;
  data(): DocumentData;
}

export interface QuerySnapshot {
  readonly docs: QueryDocumentSnapshot[];
  readonly empty: boolean;
  readonly size: number;
  forEach(callback: (doc: QueryDocumentSnapshot) => void): void;
}

export interface WriteBatch {
  set(ref: DocumentReference, data: object, options?: { merge?: boolean }): WriteBatch;
  update(ref: DocumentReference, data: object): WriteBatch;
  delete(ref: DocumentReference): WriteBatch;
  commit(): Promise<void>;
}

export class LocalDbError extends Error {
  readonly code: string;
  constructor(message: string, code = 'unknown') {
    super(message);
    this.name = 'LocalDbError';
    this.code = code;
  }
}

type TokenProvider = () => Promise<string | null>;

let authTokenProvider: TokenProvider | null = null;

export function setLocalDbAuthTokenProvider(provider: TokenProvider): void {
  authTokenProvider = provider;
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (authTokenProvider) {
    try {
      const token = await authTokenProvider();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      // Proceed without token (public endpoints remain accessible)
    }
  }
  return headers;
}

async function apiPostJson<T>(url: string, body: unknown): Promise<T> {
  const headers = await getAuthHeaders();
  const resp = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  const json = (await resp.json().catch(() => ({}))) as {
    error?: string;
    code?: string;
  } & T;
  if (!resp.ok) {
    const code =
      json.code ||
      (resp.status === 403
        ? 'permission-denied'
        : resp.status === 404
          ? 'not-found'
          : resp.status === 401
            ? 'unauthenticated'
            : 'internal');
    throw new LocalDbError(json.error || `Erro HTTP ${resp.status} no banco de dados local.`, code);
  }
  return json;
}

function makeRandomId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '').slice(0, 20);
  }
  return `doc_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function joinPathSegments(base: string | null, segments: string[]): string[] {
  const out: string[] = [];
  if (base) {
    for (const part of base.split('/').filter(Boolean)) out.push(part);
  }
  for (const seg of segments) {
    for (const part of String(seg || '').split('/').filter(Boolean)) out.push(part);
  }
  return out;
}

export function collection(
  parent: LocalDbInstance | CollectionReference | DocumentReference,
  ...pathSegments: string[]
): CollectionReference {
  const base = 'path' in parent ? parent.path : null;
  const parts = joinPathSegments(base, pathSegments);
  if (parts.length < 1 || parts.length % 2 !== 1) {
    throw new LocalDbError(`Caminho de coleção inválido: ${parts.join('/')}`, 'invalid-argument');
  }
  return {
    type: 'collection',
    db: localDb,
    path: parts.join('/'),
    id: parts[parts.length - 1],
  };
}

export function doc(
  parent: LocalDbInstance | CollectionReference | DocumentReference,
  ...pathSegments: string[]
): DocumentReference {
  if ('type' in parent && parent.type === 'collection' && pathSegments.length === 0) {
    const autoId = makeRandomId();
    return {
      type: 'document',
      db: localDb,
      path: `${parent.path}/${autoId}`,
      id: autoId,
      collectionPath: parent.path,
    };
  }
  const base = 'path' in parent ? parent.path : null;
  const parts = joinPathSegments(base, pathSegments);
  if (parts.length < 2 || parts.length % 2 !== 0) {
    throw new LocalDbError(`Caminho de documento inválido: ${parts.join('/')}`, 'invalid-argument');
  }
  const id = parts[parts.length - 1];
  const collectionPath = parts.slice(0, -1).join('/');
  return {
    type: 'document',
    db: localDb,
    path: parts.join('/'),
    id,
    collectionPath,
  };
}

export function where(field: string, op: WhereFilterOp, value: unknown): QueryConstraint {
  return { type: 'where', field, op, value };
}

export function orderBy(field: string, direction: OrderByDirection = 'asc'): QueryConstraint {
  return { type: 'orderBy', field, direction };
}

export function limit(value: number): QueryConstraint {
  return { type: 'limit', value };
}

export function query(
  target: CollectionReference | LocalQuery,
  ...constraints: QueryConstraint[]
): LocalQuery {
  const baseWhere = target.type === 'query' ? [...target.where] : [];
  const baseOrder = target.type === 'query' ? [...target.orderBy] : [];
  let maxLimit = target.type === 'query' ? target.limit : undefined;

  for (const c of constraints) {
    if (!c) continue;
    if (c.type === 'where') {
      baseWhere.push({ field: c.field, op: c.op, value: c.value });
    } else if (c.type === 'orderBy') {
      baseOrder.push({ field: c.field, direction: c.direction });
    } else if (c.type === 'limit') {
      maxLimit = c.value;
    }
  }

  return {
    type: 'query',
    collectionPath: target.type === 'query' ? target.collectionPath : target.path,
    where: baseWhere,
    orderBy: baseOrder,
    limit: maxLimit,
  };
}

export function deleteField(): { __dmSentinel: 'deleteField' } {
  return { __dmSentinel: 'deleteField' };
}

export function serverTimestamp(): { __dmSentinel: 'serverTimestamp' } {
  return { __dmSentinel: 'serverTimestamp' };
}

// =============================================================================
// Event Bus + Singleton SSE Client for real-time `onSnapshot` subscriptions
// =============================================================================
interface ChangeHint {
  collectionPath: string;
  docPath: string;
  docId: string;
  op: 'set' | 'update' | 'delete';
}

type HintSubscriber = (hint: ChangeHint) => void;

const hintSubscribers = new Set<HintSubscriber>();
let sseSource: EventSource | null = null;
let sseConnecting = false;
let sseReconnectTimer: ReturnType<typeof setTimeout> | null = null;
let sseReconnectDelayMs = 3000;

function dispatchHint(hint: ChangeHint): void {
  for (const sub of hintSubscribers) {
    try {
      sub(hint);
    } catch {
      // ignore subscriber failure
    }
  }
}

async function fetchOneTimeSseTicket(): Promise<string | null> {
  if (!authTokenProvider) return null;
  try {
    const token = await authTokenProvider();
    if (!token) return null;
    const resp = await fetch('/api/db/events-ticket', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });
    if (!resp.ok) return null;
    const json = (await resp.json().catch(() => ({}))) as { ticket?: string };
    return typeof json.ticket === 'string' && json.ticket.trim() ? json.ticket.trim() : null;
  } catch {
    return null;
  }
}

function ensureSseConnected(): void {
  if (typeof window === 'undefined' || typeof EventSource === 'undefined') return;
  if (sseSource || sseConnecting || hintSubscribers.size === 0) return;

  sseConnecting = true;
  void (async () => {
    try {
      const ticket = await fetchOneTimeSseTicket();
      if (hintSubscribers.size === 0 || sseSource) return;

      const sseUrl = ticket
        ? `/api/db/events?ticket=${encodeURIComponent(ticket)}`
        : '/api/db/events';
      const es = new EventSource(sseUrl);
      sseSource = es;

      es.addEventListener('connected', () => {
        sseReconnectDelayMs = 3000;
      });

      es.addEventListener('change', (ev: MessageEvent) => {
        try {
          const parsed = JSON.parse(String(ev.data || '{}')) as ChangeHint;
          if (parsed.collectionPath) {
            dispatchHint(parsed);
          }
        } catch {
          // ignore malformed event
        }
      });

      es.onerror = () => {
        if (sseSource === es) {
          es.close();
          sseSource = null;
        }
        if (hintSubscribers.size > 0 && !sseReconnectTimer) {
          const waitMs = sseReconnectDelayMs;
          sseReconnectDelayMs = Math.min(30_000, Math.round(sseReconnectDelayMs * 2));
          sseReconnectTimer = setTimeout(() => {
            sseReconnectTimer = null;
            ensureSseConnected();
          }, waitMs);
        }
      };
    } catch {
      // Ignore SSE unavailability in non-browser tests
    } finally {
      sseConnecting = false;
    }
  })();
}

export function refreshLocalDbRealtimeAuth(): void {
  if (sseReconnectTimer) {
    clearTimeout(sseReconnectTimer);
    sseReconnectTimer = null;
  }
  if (sseSource) {
    sseSource.close();
    sseSource = null;
  }
  sseReconnectDelayMs = 3000;
  if (hintSubscribers.size > 0) {
    ensureSseConnected();
  }
}

function maybeCloseSse(): void {
  if (hintSubscribers.size > 0) return;
  if (sseReconnectTimer) {
    clearTimeout(sseReconnectTimer);
    sseReconnectTimer = null;
  }
  if (sseSource) {
    sseSource.close();
    sseSource = null;
  }
  sseReconnectDelayMs = 3000;
}

function makeDocSnapshot(ref: DocumentReference, existsFlag: boolean, rawData: Record<string, unknown> | null): DocumentSnapshot {
  return {
    id: ref.id,
    ref,
    exists: () => existsFlag,
    data: () => (existsFlag && rawData ? { ...rawData } : undefined),
  };
}

function makeQuerySnapshot(
  collectionPath: string,
  items: Array<{ id: string; path: string; data: Record<string, unknown> }>,
): QuerySnapshot {
  const docs: QueryDocumentSnapshot[] = items.map((item) => {
    const ref: DocumentReference = {
      type: 'document',
      db: localDb,
      path: item.path || `${collectionPath}/${item.id}`,
      id: item.id,
      collectionPath,
    };
    return {
      id: item.id,
      ref,
      exists: () => true as const,
      data: () => ({ ...item.data }),
    };
  });

  return {
    docs,
    empty: docs.length === 0,
    size: docs.length,
    forEach(cb) {
      docs.forEach(cb);
    },
  };
}

export async function getDoc(ref: DocumentReference): Promise<DocumentSnapshot> {
  const res = await apiPostJson<{
    exists: boolean;
    id: string;
    data: Record<string, unknown> | null;
  }>('/api/db/get', { path: ref.path });
  return makeDocSnapshot(ref, Boolean(res.exists), res.data || null);
}

export async function getDocFromServer(ref: DocumentReference): Promise<DocumentSnapshot> {
  return getDoc(ref);
}

export async function getDocs(target: CollectionReference | LocalQuery): Promise<QuerySnapshot> {
  const q = target.type === 'query' ? target : query(target);
  const res = await apiPostJson<{
    docs: Array<{ id: string; path: string; data: Record<string, unknown> }>;
  }>('/api/db/query', {
    collectionPath: q.collectionPath,
    where: q.where,
    orderBy: q.orderBy,
    limit: q.limit,
  });
  return makeQuerySnapshot(q.collectionPath, Array.isArray(res.docs) ? res.docs : []);
}

export async function setDoc(
  ref: DocumentReference,
  data: object,
  options?: { merge?: boolean },
): Promise<void> {
  await apiPostJson('/api/db/write', {
    op: 'set',
    path: ref.path,
    data,
    merge: Boolean(options?.merge),
  });
  dispatchHint({
    collectionPath: ref.collectionPath,
    docPath: ref.path,
    docId: ref.id,
    op: 'set',
  });
}

export async function updateDoc(
  ref: DocumentReference,
  data: object,
): Promise<void> {
  await apiPostJson('/api/db/write', {
    op: 'update',
    path: ref.path,
    data,
  });
  dispatchHint({
    collectionPath: ref.collectionPath,
    docPath: ref.path,
    docId: ref.id,
    op: 'update',
  });
}

export async function deleteDoc(ref: DocumentReference): Promise<void> {
  await apiPostJson('/api/db/write', {
    op: 'delete',
    path: ref.path,
  });
  dispatchHint({
    collectionPath: ref.collectionPath,
    docPath: ref.path,
    docId: ref.id,
    op: 'delete',
  });
}

export function writeBatch(_db: LocalDbInstance = localDb): WriteBatch {
  const ops: Array<{
    type: 'set' | 'update' | 'delete';
    path: string;
    collectionPath: string;
    docId: string;
    data?: object;
    merge?: boolean;
  }> = [];

  const batch: WriteBatch = {
    set(ref, data, options) {
      ops.push({
        type: 'set',
        path: ref.path,
        collectionPath: ref.collectionPath,
        docId: ref.id,
        data,
        merge: Boolean(options?.merge),
      });
      return batch;
    },
    update(ref, data) {
      ops.push({
        type: 'update',
        path: ref.path,
        collectionPath: ref.collectionPath,
        docId: ref.id,
        data,
      });
      return batch;
    },
    delete(ref) {
      ops.push({
        type: 'delete',
        path: ref.path,
        collectionPath: ref.collectionPath,
        docId: ref.id,
      });
      return batch;
    },
    async commit() {
      if (ops.length === 0) return;
      await apiPostJson('/api/db/batch', {
        ops: ops.map(({ type, path, data, merge }) => ({ type, path, data, merge })),
      });
      const seenCollections = new Set<string>();
      for (const op of ops) {
        if (!seenCollections.has(op.collectionPath)) {
          seenCollections.add(op.collectionPath);
          dispatchHint({
            collectionPath: op.collectionPath,
            docPath: op.path,
            docId: op.docId,
            op: op.type,
          });
        }
      }
    },
  };

  return batch;
}

export function onSnapshot(
  ref: DocumentReference,
  onNext: (snap: DocumentSnapshot) => void,
  onError?: (err: Error) => void,
): Unsubscribe;
export function onSnapshot(
  target: CollectionReference | LocalQuery,
  onNext: (snap: QuerySnapshot) => void,
  onError?: (err: Error) => void,
): Unsubscribe;
export function onSnapshot(
  target: DocumentReference | CollectionReference | LocalQuery,
  onNext: ((snap: DocumentSnapshot) => void) | ((snap: QuerySnapshot) => void),
  onError?: (err: Error) => void,
): Unsubscribe {
  let active = true;
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let inFlight = false;
  let pendingRefetch = false;

  const fetchAndEmit = async () => {
    if (!active) return;
    if (inFlight) {
      pendingRefetch = true;
      return;
    }
    inFlight = true;
    try {
      if (target.type === 'document') {
        const snap = await getDoc(target);
        if (active) (onNext as (s: DocumentSnapshot) => void)(snap);
      } else {
        const snap = await getDocs(target);
        if (active) (onNext as (s: QuerySnapshot) => void)(snap);
      }
    } catch (err) {
      if (active && onError) {
        onError(err instanceof Error ? err : new Error(String(err)));
      }
    } finally {
      inFlight = false;
      if (active && pendingRefetch) {
        pendingRefetch = false;
        void fetchAndEmit();
      }
    }
  };

  const watchedCollection =
    target.type === 'document'
      ? target.collectionPath
      : target.type === 'query'
        ? target.collectionPath
        : target.path;

  const watchedDocPath = target.type === 'document' ? target.path : null;

  const listener: HintSubscriber = (hint) => {
    if (!active) return;
    const matches = watchedDocPath
      ? hint.docPath === watchedDocPath || hint.docId === '_import'
      : hint.collectionPath === watchedCollection;
    if (!matches) return;

    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      void fetchAndEmit();
    }, 60);
  };

  hintSubscribers.add(listener);
  ensureSseConnected();
  void fetchAndEmit();

  return () => {
    active = false;
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    hintSubscribers.delete(listener);
    maybeCloseSse();
  };
}

// =============================================================================
// Admin Database Health / Stats / JSON Backup Utilities
// =============================================================================
export interface LocalDbStatsResponse {
  ok: boolean;
  engine: string;
  quotaLimited: boolean;
  totalDocuments: number;
  collections: Record<string, number>;
  dbSizeBytes: number;
}

export async function checkLocalDbHealth(): Promise<boolean> {
  try {
    const resp = await fetch('/api/db/health');
    if (!resp.ok) return false;
    const data = (await resp.json()) as { ok?: boolean };
    return Boolean(data.ok);
  } catch {
    return false;
  }
}

export async function fetchLocalDbStats(): Promise<LocalDbStatsResponse> {
  const headers = await getAuthHeaders();
  const resp = await fetch('/api/db/stats', { headers });
  const json = (await resp.json().catch(() => ({}))) as LocalDbStatsResponse & { error?: string };
  if (!resp.ok) {
    throw new LocalDbError(json.error || 'Falha ao consultar estatísticas do banco local.', 'internal');
  }
  return json;
}

export async function exportLocalDbJson(): Promise<{
  exportedAt: string;
  engine: string;
  collections: Record<string, Record<string, Record<string, unknown>>>;
}> {
  const headers = await getAuthHeaders();
  const resp = await fetch('/api/db/export', { headers });
  const json = (await resp.json().catch(() => ({}))) as {
    exportedAt: string;
    engine: string;
    collections: Record<string, Record<string, Record<string, unknown>>>;
    error?: string;
  };
  if (!resp.ok) {
    throw new LocalDbError(json.error || 'Falha ao exportar backup JSON do banco.', 'internal');
  }
  return json;
}

export async function importLocalDbJson(
  payload: Record<string, unknown>,
  merge = true,
): Promise<{ ok: boolean; importedCollections: number; importedDocuments: number }> {
  return apiPostJson('/api/db/import', {
    collections: 'collections' in payload ? payload.collections : payload,
    merge,
  });
}
