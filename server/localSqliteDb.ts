import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export const DELETE_FIELD_SENTINEL = '__DM_DELETE_FIELD__';
export const SERVER_TIMESTAMP_SENTINEL = '__DM_SERVER_TIMESTAMP__';

export type WhereOp =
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

export interface LocalWhereFilter {
  field: string;
  op: WhereOp;
  value: unknown;
}

export interface LocalOrderByClause {
  field: string;
  direction?: 'asc' | 'desc';
}

export interface LocalDocRecord {
  id: string;
  path: string;
  collectionPath: string;
  data: Record<string, unknown>;
  updatedAt: string;
}

export interface LocalBatchOp {
  type: 'set' | 'update' | 'delete';
  path: string;
  data?: Record<string, unknown>;
  merge?: boolean;
}

export interface DbChangeEvent {
  collectionPath: string;
  docPath: string;
  docId: string;
  op: 'set' | 'update' | 'delete';
  ts: number;
}

type ChangeListener = (event: DbChangeEvent) => void;

const PATH_SEGMENT_RE = /^[A-Za-z0-9_.-]{1,180}$/;

export function normalizeDocPath(rawPath: string): {
  collectionPath: string;
  docId: string;
  docPath: string;
} {
  const cleaned = String(rawPath || '')
    .trim()
    .replace(/^\/+|\/+$/g, '');
  const segments = cleaned.split('/').filter(Boolean);
  if (segments.length < 2 || segments.length % 2 !== 0) {
    throw new Error('Caminho de documento inválido.');
  }
  for (const seg of segments) {
    if (seg === '.' || seg === '..' || !PATH_SEGMENT_RE.test(seg)) {
      throw new Error('Segmento de caminho inválido.');
    }
  }
  const docId = segments[segments.length - 1];
  const collectionPath = segments.slice(0, -1).join('/');
  return { collectionPath, docId, docPath: `${collectionPath}/${docId}` };
}

export function normalizeCollectionPath(rawPath: string): string {
  const cleaned = String(rawPath || '')
    .trim()
    .replace(/^\/+|\/+$/g, '');
  const segments = cleaned.split('/').filter(Boolean);
  if (segments.length < 1 || segments.length % 2 !== 1) {
    throw new Error('Caminho de coleção inválido.');
  }
  for (const seg of segments) {
    if (seg === '.' || seg === '..' || !PATH_SEGMENT_RE.test(seg)) {
      throw new Error('Segmento de coleção inválido.');
    }
  }
  return segments.join('/');
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function resolveSentinels(value: unknown, nowIso: string): unknown {
  if (value === SERVER_TIMESTAMP_SENTINEL) return nowIso;
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== DELETE_FIELD_SENTINEL)
      .map((item) => resolveSentinels(item, nowIso));
  }
  if (isPlainObject(value)) {
    if (value.__dmSentinel === 'serverTimestamp') return nowIso;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      if (v === undefined || v === DELETE_FIELD_SENTINEL) continue;
      if (isPlainObject(v) && v.__dmSentinel === 'deleteField') continue;
      out[k] = resolveSentinels(v, nowIso);
    }
    return out;
  }
  return value;
}

function isDeleteSentinel(value: unknown): boolean {
  return (
    value === DELETE_FIELD_SENTINEL ||
    (isPlainObject(value) && value.__dmSentinel === 'deleteField')
  );
}

function setNestedField(target: Record<string, unknown>, dottedKey: string, value: unknown, nowIso: string): void {
  const parts = dottedKey.split('.').filter(Boolean);
  if (parts.length === 0) return;
  let curr: Record<string, unknown> = target;
  for (let i = 0; i < parts.length - 1; i++) {
    const part = parts[i];
    if (part === '__proto__' || part === 'constructor' || part === 'prototype') return;
    if (!isPlainObject(curr[part])) {
      curr[part] = {};
    }
    curr = curr[part] as Record<string, unknown>;
  }
  const leaf = parts[parts.length - 1];
  if (leaf === '__proto__' || leaf === 'constructor' || leaf === 'prototype') return;
  if (isDeleteSentinel(value)) {
    delete curr[leaf];
  } else if (value !== undefined) {
    curr[leaf] = resolveSentinels(value, nowIso);
  }
}

export function applyMergePatch(
  existing: Record<string, unknown> | null,
  patch: Record<string, unknown>,
  mode: 'replace' | 'merge' | 'update',
  nowIso = new Date().toISOString(),
): Record<string, unknown> {
  if (mode === 'replace') {
    const clean = resolveSentinels(patch, nowIso);
    return isPlainObject(clean) ? clean : {};
  }

  const base: Record<string, unknown> = existing ? structuredClone(existing) : {};
  for (const [key, rawVal] of Object.entries(patch)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    if (rawVal === undefined) continue;
    if (key.includes('.')) {
      setNestedField(base, key, rawVal, nowIso);
      continue;
    }
    if (isDeleteSentinel(rawVal)) {
      delete base[key];
      continue;
    }
    if (mode === 'merge' && isPlainObject(rawVal) && isPlainObject(base[key])) {
      base[key] = applyMergePatch(
        base[key] as Record<string, unknown>,
        rawVal,
        'merge',
        nowIso,
      );
    } else {
      base[key] = resolveSentinels(rawVal, nowIso);
    }
  }
  return base;
}

export function getFieldByPath(docData: Record<string, unknown>, docId: string, field: string): unknown {
  if (field === '__name__' || field === 'id') {
    return docData[field] !== undefined ? docData[field] : docId;
  }
  if (!field.includes('.')) {
    return Object.prototype.hasOwnProperty.call(docData, field) ? docData[field] : undefined;
  }
  const parts = field.split('.');
  let curr: unknown = docData;
  for (const part of parts) {
    if (part === '__proto__' || part === 'constructor' || part === 'prototype') return undefined;
    if (!isPlainObject(curr) || !Object.prototype.hasOwnProperty.call(curr, part)) return undefined;
    curr = curr[part];
  }
  return curr;
}

function compareValues(a: unknown, b: unknown): number {
  if (a === b) return 0;
  if (a === undefined || a === null) return -1;
  if (b === undefined || b === null) return 1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  if (typeof a === 'boolean' && typeof b === 'boolean') return Number(a) - Number(b);
  return String(a).localeCompare(String(b));
}

export function matchesWhereFilter(
  docData: Record<string, unknown>,
  docId: string,
  filter: LocalWhereFilter,
): boolean {
  const actual = getFieldByPath(docData, docId, filter.field);
  const expected = filter.value;

  switch (filter.op) {
    case '==':
      return actual === expected;
    case '!=':
      return actual !== expected;
    case '<':
      return actual !== undefined && actual !== null && compareValues(actual, expected) < 0;
    case '<=':
      return actual !== undefined && actual !== null && compareValues(actual, expected) <= 0;
    case '>':
      return actual !== undefined && actual !== null && compareValues(actual, expected) > 0;
    case '>=':
      return actual !== undefined && actual !== null && compareValues(actual, expected) >= 0;
    case 'in':
      return Array.isArray(expected) && expected.some((item) => item === actual);
    case 'not-in':
      return Array.isArray(expected) && !expected.some((item) => item === actual);
    case 'array-contains':
      return Array.isArray(actual) && actual.some((item) => item === expected);
    case 'array-contains-any':
      return (
        Array.isArray(actual) &&
        Array.isArray(expected) &&
        expected.some((item) => actual.includes(item))
      );
    default:
      return false;
  }
}

export class LocalSqliteStore {
  private readonly db: DatabaseSync;
  private readonly dbFilePath: string;
  private readonly listeners = new Set<ChangeListener>();

  constructor(customPath?: string) {
    this.dbFilePath = customPath || LocalSqliteStore.resolveDefaultDbPath();
    if (this.dbFilePath !== ':memory:') {
      const dir = path.dirname(this.dbFilePath);
      fs.mkdirSync(dir, { recursive: true });
    }
    this.db = new DatabaseSync(this.dbFilePath);
    this.initSchema();
  }

  private static resolveDefaultDbPath(): string {
    const envPath = (process.env.LOCAL_DB_PATH || '').trim();
    if (envPath) return path.resolve(envPath);
    if (process.env.VERCEL) {
      return path.join(os.tmpdir(), 'dm-integra-data', 'dm-integra.sqlite');
    }
    return path.resolve(process.cwd(), 'data', 'dm-integra.sqlite');
  }

  private initSchema(): void {
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = NORMAL;
      PRAGMA busy_timeout = 5000;

      CREATE TABLE IF NOT EXISTS documents (
        collection_path TEXT NOT NULL,
        doc_id TEXT NOT NULL,
        doc_path TEXT NOT NULL UNIQUE,
        data_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (collection_path, doc_id)
      );

      CREATE INDEX IF NOT EXISTS idx_documents_collection
        ON documents (collection_path, updated_at DESC);
    `);
  }

  getDbFilePath(): string {
    return this.dbFilePath;
  }

  subscribeChanges(listener: ChangeListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emitChange(event: DbChangeEvent): void {
    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch {
        // Ignore broken listener
      }
    }
  }

  getDoc(rawPath: string): LocalDocRecord | null {
    const { collectionPath, docId, docPath } = normalizeDocPath(rawPath);
    const stmt = this.db.prepare(
      `SELECT doc_id, doc_path, collection_path, data_json, updated_at
       FROM documents
       WHERE collection_path = ? AND doc_id = ?`,
    );
    const row = stmt.get(collectionPath, docId) as
      | {
          doc_id: string;
          doc_path: string;
          collection_path: string;
          data_json: string;
          updated_at: string;
        }
      | undefined;

    if (!row) return null;
    try {
      const data = JSON.parse(row.data_json) as Record<string, unknown>;
      return {
        id: row.doc_id,
        path: docPath,
        collectionPath: row.collection_path,
        data,
        updatedAt: row.updated_at,
      };
    } catch {
      return null;
    }
  }

  listCollection(
    rawCollectionPath: string,
    options?: {
      where?: LocalWhereFilter[];
      orderBy?: LocalOrderByClause[];
      limit?: number;
    },
  ): LocalDocRecord[] {
    const collectionPath = normalizeCollectionPath(rawCollectionPath);
    const stmt = this.db.prepare(
      `SELECT doc_id, doc_path, collection_path, data_json, updated_at
       FROM documents
       WHERE collection_path = ?`,
    );
    const rows = stmt.all(collectionPath) as Array<{
      doc_id: string;
      doc_path: string;
      collection_path: string;
      data_json: string;
      updated_at: string;
    }>;

    const filters = options?.where || [];
    let docs: LocalDocRecord[] = [];
    for (const row of rows) {
      let data: Record<string, unknown>;
      try {
        data = JSON.parse(row.data_json) as Record<string, unknown>;
      } catch {
        continue;
      }
      if (filters.length > 0 && !filters.every((f) => matchesWhereFilter(data, row.doc_id, f))) {
        continue;
      }
      docs.push({
        id: row.doc_id,
        path: row.doc_path,
        collectionPath: row.collection_path,
        data,
        updatedAt: row.updated_at,
      });
    }

    const orderClauses = options?.orderBy || [];
    if (orderClauses.length > 0) {
      docs.sort((a, b) => {
        for (const clause of orderClauses) {
          const av = getFieldByPath(a.data, a.id, clause.field);
          const bv = getFieldByPath(b.data, b.id, clause.field);
          const cmp = compareValues(av, bv);
          if (cmp !== 0) {
            return clause.direction === 'desc' ? -cmp : cmp;
          }
        }
        return a.id.localeCompare(b.id);
      });
    }

    if (options?.limit && options.limit > 0 && docs.length > options.limit) {
      docs = docs.slice(0, options.limit);
    }

    return docs;
  }

  setDoc(
    rawPath: string,
    data: Record<string, unknown>,
    options?: { merge?: boolean; silent?: boolean },
  ): LocalDocRecord {
    const { collectionPath, docId, docPath } = normalizeDocPath(rawPath);
    const nowIso = new Date().toISOString();
    const existing = options?.merge ? this.getDoc(docPath) : null;
    const nextData = applyMergePatch(
      existing?.data || null,
      data,
      options?.merge ? 'merge' : 'replace',
      nowIso,
    );
    const serialized = JSON.stringify(nextData);
    if (Buffer.byteLength(serialized, 'utf8') > 1_800_000) {
      throw new Error('Documento excede o tamanho máximo permitido (1,8 MB).');
    }

    const stmt = this.db.prepare(
      `INSERT INTO documents (collection_path, doc_id, doc_path, data_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(collection_path, doc_id)
       DO UPDATE SET data_json = excluded.data_json, updated_at = excluded.updated_at`,
    );
    stmt.run(collectionPath, docId, docPath, serialized, nowIso, nowIso);

    if (!options?.silent) {
      this.emitChange({
        collectionPath,
        docPath,
        docId,
        op: 'set',
        ts: Date.now(),
      });
    }

    return {
      id: docId,
      path: docPath,
      collectionPath,
      data: nextData,
      updatedAt: nowIso,
    };
  }

  updateDoc(
    rawPath: string,
    patch: Record<string, unknown>,
    options?: { silent?: boolean },
  ): LocalDocRecord {
    const { collectionPath, docId, docPath } = normalizeDocPath(rawPath);
    const existing = this.getDoc(docPath);
    if (!existing) {
      throw new Error(`not-found: Documento não encontrado (${docPath}).`);
    }
    const nowIso = new Date().toISOString();
    const nextData = applyMergePatch(existing.data, patch, 'update', nowIso);
    const serialized = JSON.stringify(nextData);
    if (Buffer.byteLength(serialized, 'utf8') > 1_800_000) {
      throw new Error('Documento excede o tamanho máximo permitido (1,8 MB).');
    }

    const stmt = this.db.prepare(
      `UPDATE documents
       SET data_json = ?, updated_at = ?
       WHERE collection_path = ? AND doc_id = ?`,
    );
    stmt.run(serialized, nowIso, collectionPath, docId);

    if (!options?.silent) {
      this.emitChange({
        collectionPath,
        docPath,
        docId,
        op: 'update',
        ts: Date.now(),
      });
    }

    return {
      id: docId,
      path: docPath,
      collectionPath,
      data: nextData,
      updatedAt: nowIso,
    };
  }

  deleteDoc(rawPath: string, options?: { silent?: boolean }): boolean {
    const { collectionPath, docId, docPath } = normalizeDocPath(rawPath);
    const stmt = this.db.prepare(
      `DELETE FROM documents WHERE collection_path = ? AND doc_id = ?`,
    );
    const res = stmt.run(collectionPath, docId);
    const deleted = Number(res.changes || 0) > 0;

    if (!options?.silent) {
      this.emitChange({
        collectionPath,
        docPath,
        docId,
        op: 'delete',
        ts: Date.now(),
      });
    }
    return deleted;
  }

  runBatch(ops: LocalBatchOp[]): number {
    if (ops.length === 0) return 0;
    if (ops.length > 500) {
      throw new Error('Lote excede o limite de 500 operações por transação.');
    }
    const events: DbChangeEvent[] = [];
    this.db.exec('BEGIN IMMEDIATE');
    try {
      for (const op of ops) {
        const { collectionPath, docId, docPath } = normalizeDocPath(op.path);
        if (op.type === 'set') {
          this.setDoc(docPath, op.data || {}, { merge: Boolean(op.merge), silent: true });
          events.push({ collectionPath, docPath, docId, op: 'set', ts: Date.now() });
        } else if (op.type === 'update') {
          this.updateDoc(docPath, op.data || {}, { silent: true });
          events.push({ collectionPath, docPath, docId, op: 'update', ts: Date.now() });
        } else if (op.type === 'delete') {
          this.deleteDoc(docPath, { silent: true });
          events.push({ collectionPath, docPath, docId, op: 'delete', ts: Date.now() });
        }
      }
      this.db.exec('COMMIT');
    } catch (err) {
      try {
        this.db.exec('ROLLBACK');
      } catch {
        // ignore rollback error
      }
      throw err;
    }

    for (const ev of events) {
      this.emitChange(ev);
    }
    return ops.length;
  }

  getStats(): {
    totalDocuments: number;
    collections: Record<string, number>;
    dbSizeBytes: number;
  } {
    const stmt = this.db.prepare(
      `SELECT collection_path, COUNT(*) AS cnt
       FROM documents
       GROUP BY collection_path
       ORDER BY collection_path ASC`,
    );
    const rows = stmt.all() as Array<{ collection_path: string; cnt: number }>;
    const collections: Record<string, number> = {};
    let totalDocuments = 0;
    for (const row of rows) {
      const c = Number(row.cnt || 0);
      collections[row.collection_path] = c;
      totalDocuments += c;
    }
    let dbSizeBytes = 0;
    if (this.dbFilePath !== ':memory:') {
      try {
        dbSizeBytes = fs.statSync(this.dbFilePath).size;
      } catch {
        dbSizeBytes = 0;
      }
    }
    return { totalDocuments, collections, dbSizeBytes };
  }

  exportAllCollections(): Record<string, Record<string, Record<string, unknown>>> {
    const stmt = this.db.prepare(
      `SELECT collection_path, doc_id, data_json FROM documents ORDER BY collection_path, doc_id`,
    );
    const rows = stmt.all() as Array<{
      collection_path: string;
      doc_id: string;
      data_json: string;
    }>;
    const out: Record<string, Record<string, Record<string, unknown>>> = {};
    for (const row of rows) {
      if (!out[row.collection_path]) out[row.collection_path] = {};
      try {
        out[row.collection_path][row.doc_id] = JSON.parse(row.data_json) as Record<string, unknown>;
      } catch {
        // skip corrupted row
      }
    }
    return out;
  }

  importCollections(
    payload: Record<string, Record<string, Record<string, unknown>> | Array<Record<string, unknown>>>,
    options?: { merge?: boolean },
  ): { importedCollections: number; importedDocuments: number } {
    const merge = options?.merge ?? true;
    let importedCollections = 0;
    let importedDocuments = 0;
    const touchedCollections = new Set<string>();

    this.db.exec('BEGIN IMMEDIATE');
    try {
      for (const [rawCol, rawItems] of Object.entries(payload)) {
        const colPath = normalizeCollectionPath(rawCol);
        let colCount = 0;

        const MAX_IMPORT_DOCS = 20_000;
        if (Array.isArray(rawItems)) {
          for (let i = 0; i < rawItems.length; i++) {
            if (importedDocuments >= MAX_IMPORT_DOCS) {
              throw new Error(`Limite máximo de ${MAX_IMPORT_DOCS} documentos por importação excedido.`);
            }
            const item = rawItems[i];
            if (!isPlainObject(item)) continue;
            const docId =
              typeof item.id === 'string' && item.id.trim()
                ? item.id.trim()
                : typeof item.uid === 'string' && item.uid.trim()
                  ? item.uid.trim()
                  : `imp_${i + 1}`;
            this.setDoc(`${colPath}/${docId}`, item, { merge, silent: true });
            colCount++;
            importedDocuments++;
          }
        } else if (isPlainObject(rawItems)) {
          for (const [docId, item] of Object.entries(rawItems)) {
            if (importedDocuments >= MAX_IMPORT_DOCS) {
              throw new Error(`Limite máximo de ${MAX_IMPORT_DOCS} documentos por importação excedido.`);
            }
            if (!isPlainObject(item)) continue;
            this.setDoc(`${colPath}/${docId}`, item, { merge, silent: true });
            colCount++;
            importedDocuments++;
          }
        }

        if (colCount > 0) {
          importedCollections++;
          touchedCollections.add(colPath);
        }
      }
      this.db.exec('COMMIT');
    } catch (err) {
      try {
        this.db.exec('ROLLBACK');
      } catch {
        // ignore
      }
      throw err;
    }

    for (const colPath of touchedCollections) {
      this.emitChange({
        collectionPath: colPath,
        docPath: `${colPath}/_import`,
        docId: '_import',
        op: 'set',
        ts: Date.now(),
      });
    }

    return { importedCollections, importedDocuments };
  }

  close(): void {
    this.db.close();
  }
}

let singletonStore: LocalSqliteStore | null = null;

export function getLocalSqliteStore(): LocalSqliteStore {
  if (!singletonStore) {
    singletonStore = new LocalSqliteStore();
  }
  return singletonStore;
}
