// server.ts
import "dotenv/config";
import express from "express";
import crypto6 from "node:crypto";
import fs10 from "node:fs";
import http from "node:http";
import os2 from "node:os";
import path10 from "node:path";
import zlib from "node:zlib";
import multer2 from "multer";

// server/geminiRoutes.ts
import fs2 from "node:fs";
import path2 from "node:path";

// server/localSqliteDb.ts
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
var DELETE_FIELD_SENTINEL = "__DM_DELETE_FIELD__";
var SERVER_TIMESTAMP_SENTINEL = "__DM_SERVER_TIMESTAMP__";
var PATH_SEGMENT_RE = /^[A-Za-z0-9_.-]{1,180}$/;
function normalizeDocPath(rawPath) {
  const cleaned = String(rawPath || "").trim().replace(/^\/+|\/+$/g, "");
  const segments = cleaned.split("/").filter(Boolean);
  if (segments.length < 2 || segments.length % 2 !== 0) {
    throw new Error("Caminho de documento inv\xE1lido.");
  }
  for (const seg of segments) {
    if (seg === "." || seg === ".." || !PATH_SEGMENT_RE.test(seg)) {
      throw new Error("Segmento de caminho inv\xE1lido.");
    }
  }
  const docId = segments[segments.length - 1];
  const collectionPath = segments.slice(0, -1).join("/");
  return { collectionPath, docId, docPath: `${collectionPath}/${docId}` };
}
function normalizeCollectionPath(rawPath) {
  const cleaned = String(rawPath || "").trim().replace(/^\/+|\/+$/g, "");
  const segments = cleaned.split("/").filter(Boolean);
  if (segments.length < 1 || segments.length % 2 !== 1) {
    throw new Error("Caminho de cole\xE7\xE3o inv\xE1lido.");
  }
  for (const seg of segments) {
    if (seg === "." || seg === ".." || !PATH_SEGMENT_RE.test(seg)) {
      throw new Error("Segmento de cole\xE7\xE3o inv\xE1lido.");
    }
  }
  return segments.join("/");
}
function isPlainObject(v) {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
function resolveSentinels(value, nowIso) {
  if (value === SERVER_TIMESTAMP_SENTINEL) return nowIso;
  if (Array.isArray(value)) {
    return value.filter((item) => item !== DELETE_FIELD_SENTINEL).map((item) => resolveSentinels(item, nowIso));
  }
  if (isPlainObject(value)) {
    if (value.__dmSentinel === "serverTimestamp") return nowIso;
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
      if (v === void 0 || v === DELETE_FIELD_SENTINEL) continue;
      if (isPlainObject(v) && v.__dmSentinel === "deleteField") continue;
      out[k] = resolveSentinels(v, nowIso);
    }
    return out;
  }
  return value;
}
function isDeleteSentinel(value) {
  return value === DELETE_FIELD_SENTINEL || isPlainObject(value) && value.__dmSentinel === "deleteField";
}
function setNestedField(target, dottedKey, value, nowIso) {
  const parts = dottedKey.split(".").filter(Boolean);
  if (parts.length === 0) return;
  let curr = target;
  for (let i = 0; i < parts.length - 1; i++) {
    const part = parts[i];
    if (part === "__proto__" || part === "constructor" || part === "prototype") return;
    if (!isPlainObject(curr[part])) {
      curr[part] = {};
    }
    curr = curr[part];
  }
  const leaf = parts[parts.length - 1];
  if (leaf === "__proto__" || leaf === "constructor" || leaf === "prototype") return;
  if (isDeleteSentinel(value)) {
    delete curr[leaf];
  } else if (value !== void 0) {
    curr[leaf] = resolveSentinels(value, nowIso);
  }
}
function applyMergePatch(existing, patch, mode, nowIso = (/* @__PURE__ */ new Date()).toISOString()) {
  if (mode === "replace") {
    const clean = resolveSentinels(patch, nowIso);
    return isPlainObject(clean) ? clean : {};
  }
  const base = existing ? structuredClone(existing) : {};
  for (const [key, rawVal] of Object.entries(patch)) {
    if (key === "__proto__" || key === "constructor" || key === "prototype") continue;
    if (rawVal === void 0) continue;
    if (key.includes(".")) {
      setNestedField(base, key, rawVal, nowIso);
      continue;
    }
    if (isDeleteSentinel(rawVal)) {
      delete base[key];
      continue;
    }
    if (mode === "merge" && isPlainObject(rawVal) && isPlainObject(base[key])) {
      base[key] = applyMergePatch(
        base[key],
        rawVal,
        "merge",
        nowIso
      );
    } else {
      base[key] = resolveSentinels(rawVal, nowIso);
    }
  }
  return base;
}
function getFieldByPath(docData, docId, field) {
  if (field === "__name__" || field === "id") {
    return docData[field] !== void 0 ? docData[field] : docId;
  }
  if (!field.includes(".")) {
    return Object.prototype.hasOwnProperty.call(docData, field) ? docData[field] : void 0;
  }
  const parts = field.split(".");
  let curr = docData;
  for (const part of parts) {
    if (part === "__proto__" || part === "constructor" || part === "prototype") return void 0;
    if (!isPlainObject(curr) || !Object.prototype.hasOwnProperty.call(curr, part)) return void 0;
    curr = curr[part];
  }
  return curr;
}
function compareValues(a, b) {
  if (a === b) return 0;
  if (a === void 0 || a === null) return -1;
  if (b === void 0 || b === null) return 1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "boolean" && typeof b === "boolean") return Number(a) - Number(b);
  return String(a).localeCompare(String(b));
}
function matchesWhereFilter(docData, docId, filter) {
  const actual = getFieldByPath(docData, docId, filter.field);
  const expected = filter.value;
  switch (filter.op) {
    case "==":
      return actual === expected;
    case "!=":
      return actual !== expected;
    case "<":
      return actual !== void 0 && actual !== null && compareValues(actual, expected) < 0;
    case "<=":
      return actual !== void 0 && actual !== null && compareValues(actual, expected) <= 0;
    case ">":
      return actual !== void 0 && actual !== null && compareValues(actual, expected) > 0;
    case ">=":
      return actual !== void 0 && actual !== null && compareValues(actual, expected) >= 0;
    case "in":
      return Array.isArray(expected) && expected.some((item) => item === actual);
    case "not-in":
      return Array.isArray(expected) && !expected.some((item) => item === actual);
    case "array-contains":
      return Array.isArray(actual) && actual.some((item) => item === expected);
    case "array-contains-any":
      return Array.isArray(actual) && Array.isArray(expected) && expected.some((item) => actual.includes(item));
    default:
      return false;
  }
}
var LocalSqliteStore = class _LocalSqliteStore {
  constructor(customPath) {
    this.listeners = /* @__PURE__ */ new Set();
    this.dbFilePath = customPath || _LocalSqliteStore.resolveDefaultDbPath();
    if (this.dbFilePath !== ":memory:") {
      const dir = path.dirname(this.dbFilePath);
      fs.mkdirSync(dir, { recursive: true });
    }
    this.db = new DatabaseSync(this.dbFilePath);
    this.initSchema();
  }
  static resolveDefaultDbPath() {
    const envPath = (process.env.LOCAL_DB_PATH || "").trim();
    if (envPath) return path.resolve(envPath);
    if (process.env.VERCEL) {
      return path.join(os.tmpdir(), "dm-integra-data", "dm-integra.sqlite");
    }
    return path.resolve(process.cwd(), "data", "dm-integra.sqlite");
  }
  initSchema() {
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
  getDbFilePath() {
    return this.dbFilePath;
  }
  subscribeChanges(listener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
  emitChange(event) {
    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch {
      }
    }
  }
  getDoc(rawPath) {
    const { collectionPath, docId, docPath } = normalizeDocPath(rawPath);
    const stmt = this.db.prepare(
      `SELECT doc_id, doc_path, collection_path, data_json, updated_at
       FROM documents
       WHERE collection_path = ? AND doc_id = ?`
    );
    const row = stmt.get(collectionPath, docId);
    if (!row) return null;
    try {
      const data = JSON.parse(row.data_json);
      return {
        id: row.doc_id,
        path: docPath,
        collectionPath: row.collection_path,
        data,
        updatedAt: row.updated_at
      };
    } catch {
      return null;
    }
  }
  listCollection(rawCollectionPath, options) {
    const collectionPath = normalizeCollectionPath(rawCollectionPath);
    const stmt = this.db.prepare(
      `SELECT doc_id, doc_path, collection_path, data_json, updated_at
       FROM documents
       WHERE collection_path = ?`
    );
    const rows = stmt.all(collectionPath);
    const filters = options?.where || [];
    let docs = [];
    for (const row of rows) {
      let data;
      try {
        data = JSON.parse(row.data_json);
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
        updatedAt: row.updated_at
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
            return clause.direction === "desc" ? -cmp : cmp;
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
  setDoc(rawPath, data, options) {
    const { collectionPath, docId, docPath } = normalizeDocPath(rawPath);
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const existing = options?.merge ? this.getDoc(docPath) : null;
    const nextData = applyMergePatch(
      existing?.data || null,
      data,
      options?.merge ? "merge" : "replace",
      nowIso
    );
    const serialized = JSON.stringify(nextData);
    if (Buffer.byteLength(serialized, "utf8") > 18e5) {
      throw new Error("Documento excede o tamanho m\xE1ximo permitido (1,8 MB).");
    }
    const stmt = this.db.prepare(
      `INSERT INTO documents (collection_path, doc_id, doc_path, data_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(collection_path, doc_id)
       DO UPDATE SET data_json = excluded.data_json, updated_at = excluded.updated_at`
    );
    stmt.run(collectionPath, docId, docPath, serialized, nowIso, nowIso);
    if (!options?.silent) {
      this.emitChange({
        collectionPath,
        docPath,
        docId,
        op: "set",
        ts: Date.now()
      });
    }
    return {
      id: docId,
      path: docPath,
      collectionPath,
      data: nextData,
      updatedAt: nowIso
    };
  }
  updateDoc(rawPath, patch, options) {
    const { collectionPath, docId, docPath } = normalizeDocPath(rawPath);
    const existing = this.getDoc(docPath);
    if (!existing) {
      throw new Error(`not-found: Documento n\xE3o encontrado (${docPath}).`);
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const nextData = applyMergePatch(existing.data, patch, "update", nowIso);
    const serialized = JSON.stringify(nextData);
    if (Buffer.byteLength(serialized, "utf8") > 18e5) {
      throw new Error("Documento excede o tamanho m\xE1ximo permitido (1,8 MB).");
    }
    const stmt = this.db.prepare(
      `UPDATE documents
       SET data_json = ?, updated_at = ?
       WHERE collection_path = ? AND doc_id = ?`
    );
    stmt.run(serialized, nowIso, collectionPath, docId);
    if (!options?.silent) {
      this.emitChange({
        collectionPath,
        docPath,
        docId,
        op: "update",
        ts: Date.now()
      });
    }
    return {
      id: docId,
      path: docPath,
      collectionPath,
      data: nextData,
      updatedAt: nowIso
    };
  }
  deleteDoc(rawPath, options) {
    const { collectionPath, docId, docPath } = normalizeDocPath(rawPath);
    const stmt = this.db.prepare(
      `DELETE FROM documents WHERE collection_path = ? AND doc_id = ?`
    );
    const res = stmt.run(collectionPath, docId);
    const deleted = Number(res.changes || 0) > 0;
    if (!options?.silent) {
      this.emitChange({
        collectionPath,
        docPath,
        docId,
        op: "delete",
        ts: Date.now()
      });
    }
    return deleted;
  }
  runBatch(ops) {
    if (ops.length === 0) return 0;
    if (ops.length > 500) {
      throw new Error("Lote excede o limite de 500 opera\xE7\xF5es por transa\xE7\xE3o.");
    }
    const events = [];
    this.db.exec("BEGIN IMMEDIATE");
    try {
      for (const op of ops) {
        const { collectionPath, docId, docPath } = normalizeDocPath(op.path);
        if (op.type === "set") {
          this.setDoc(docPath, op.data || {}, { merge: Boolean(op.merge), silent: true });
          events.push({ collectionPath, docPath, docId, op: "set", ts: Date.now() });
        } else if (op.type === "update") {
          this.updateDoc(docPath, op.data || {}, { silent: true });
          events.push({ collectionPath, docPath, docId, op: "update", ts: Date.now() });
        } else if (op.type === "delete") {
          this.deleteDoc(docPath, { silent: true });
          events.push({ collectionPath, docPath, docId, op: "delete", ts: Date.now() });
        }
      }
      this.db.exec("COMMIT");
    } catch (err) {
      try {
        this.db.exec("ROLLBACK");
      } catch {
      }
      throw err;
    }
    for (const ev of events) {
      this.emitChange(ev);
    }
    return ops.length;
  }
  getStats() {
    const stmt = this.db.prepare(
      `SELECT collection_path, COUNT(*) AS cnt
       FROM documents
       GROUP BY collection_path
       ORDER BY collection_path ASC`
    );
    const rows = stmt.all();
    const collections = {};
    let totalDocuments = 0;
    for (const row of rows) {
      const c = Number(row.cnt || 0);
      collections[row.collection_path] = c;
      totalDocuments += c;
    }
    let dbSizeBytes = 0;
    if (this.dbFilePath !== ":memory:") {
      try {
        dbSizeBytes = fs.statSync(this.dbFilePath).size;
      } catch {
        dbSizeBytes = 0;
      }
    }
    return { totalDocuments, collections, dbSizeBytes };
  }
  exportAllCollections() {
    const stmt = this.db.prepare(
      `SELECT collection_path, doc_id, data_json FROM documents ORDER BY collection_path, doc_id`
    );
    const rows = stmt.all();
    const out = {};
    for (const row of rows) {
      if (!out[row.collection_path]) out[row.collection_path] = {};
      try {
        out[row.collection_path][row.doc_id] = JSON.parse(row.data_json);
      } catch {
      }
    }
    return out;
  }
  importCollections(payload, options) {
    const merge = options?.merge ?? true;
    let importedCollections = 0;
    let importedDocuments = 0;
    const touchedCollections = /* @__PURE__ */ new Set();
    this.db.exec("BEGIN IMMEDIATE");
    try {
      for (const [rawCol, rawItems] of Object.entries(payload)) {
        const colPath = normalizeCollectionPath(rawCol);
        let colCount = 0;
        const MAX_IMPORT_DOCS = 2e4;
        if (Array.isArray(rawItems)) {
          for (let i = 0; i < rawItems.length; i++) {
            if (importedDocuments >= MAX_IMPORT_DOCS) {
              throw new Error(`Limite m\xE1ximo de ${MAX_IMPORT_DOCS} documentos por importa\xE7\xE3o excedido.`);
            }
            const item = rawItems[i];
            if (!isPlainObject(item)) continue;
            const docId = typeof item.id === "string" && item.id.trim() ? item.id.trim() : typeof item.uid === "string" && item.uid.trim() ? item.uid.trim() : `imp_${i + 1}`;
            this.setDoc(`${colPath}/${docId}`, item, { merge, silent: true });
            colCount++;
            importedDocuments++;
          }
        } else if (isPlainObject(rawItems)) {
          for (const [docId, item] of Object.entries(rawItems)) {
            if (importedDocuments >= MAX_IMPORT_DOCS) {
              throw new Error(`Limite m\xE1ximo de ${MAX_IMPORT_DOCS} documentos por importa\xE7\xE3o excedido.`);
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
      this.db.exec("COMMIT");
    } catch (err) {
      try {
        this.db.exec("ROLLBACK");
      } catch {
      }
      throw err;
    }
    for (const colPath of touchedCollections) {
      this.emitChange({
        collectionPath: colPath,
        docPath: `${colPath}/_import`,
        docId: "_import",
        op: "set",
        ts: Date.now()
      });
    }
    return { importedCollections, importedDocuments };
  }
  close() {
    this.db.close();
  }
};
var singletonStore = null;
function getLocalSqliteStore() {
  if (!singletonStore) {
    singletonStore = new LocalSqliteStore();
  }
  return singletonStore;
}

// server/geminiRoutes.ts
import { Type } from "@google/genai";

// server/sermigLegalService.ts
var MAX_SERMIG_BATCH_SOURCES = 40;
var MAX_REDIRECT_HOPS = 3;
function isPrivateOrDisallowedHost(hostname) {
  const host = hostname.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (!host) return true;
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".lan") || host === "metadata.google.internal" || host === "metadata") {
    return true;
  }
  if (host.includes(":")) {
    return true;
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || /^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) {
    return true;
  }
  if (!host.includes(".")) {
    return true;
  }
  return false;
}
function validateOfficialLegalUrl(rawUrl) {
  const clean = (rawUrl || "").trim();
  if (!clean) {
    return { ok: false, reason: "URL oficial ausente." };
  }
  let parsed;
  try {
    parsed = new URL(clean);
  } catch {
    return { ok: false, reason: "URL oficial malformada." };
  }
  if (parsed.protocol !== "https:") {
    return { ok: false, reason: "Somente URLs oficiais com protocolo https:// s\xE3o permitidas." };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, reason: "Credenciais incorporadas na URL n\xE3o s\xE3o permitidas." };
  }
  if (parsed.port && parsed.port !== "443") {
    return { ok: false, reason: "Somente a porta HTTPS padr\xE3o (443) \xE9 permitida." };
  }
  if (isPrivateOrDisallowedHost(parsed.hostname)) {
    return { ok: false, reason: "Destino bloqueado: apenas dom\xEDnios p\xFAblicos externos s\xE3o permitidos." };
  }
  return { ok: true, url: parsed };
}
function extractHtmlTitle(html) {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!match?.[1]) return void 0;
  return match[1].replace(/\s+/g, " ").trim().slice(0, 140) || void 0;
}
async function checkOfficialLegalSourceUrl(source, options) {
  const started = Date.now();
  const checkedAt = (/* @__PURE__ */ new Date()).toISOString();
  const cleanUrl = (source.url || "").trim();
  const initialValidation = validateOfficialLegalUrl(cleanUrl);
  if (!initialValidation.ok) {
    return {
      id: source.id,
      titulo: source.titulo,
      url: cleanUrl,
      status: "invalid_url",
      latencyMs: Date.now() - started,
      detail: initialValidation.reason,
      checkedAt
    };
  }
  const fetchImpl = options?.fetchFn || globalThis.fetch;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options?.timeoutMs ?? 6e3);
  try {
    let currentUrl = initialValidation.url.toString();
    let redirected = false;
    let resp = null;
    for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop++) {
      resp = await fetchImpl(currentUrl, {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent": "DM-Integra-Chile-LegalMonitor/1.0 (+https://serviciomigraciones.cl)",
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
        }
      });
      const isRedirectStatus = resp.status === 301 || resp.status === 302 || resp.status === 303 || resp.status === 307 || resp.status === 308;
      if (!isRedirectStatus) {
        break;
      }
      const locationHeader = resp.headers.get("location");
      if (!locationHeader || hop === MAX_REDIRECT_HOPS) {
        break;
      }
      let nextUrlStr;
      try {
        nextUrlStr = new URL(locationHeader, currentUrl).toString();
      } catch {
        return {
          id: source.id,
          titulo: source.titulo,
          url: cleanUrl,
          status: "invalid_url",
          latencyMs: Date.now() - started,
          detail: "Redirecionamento com endere\xE7o inv\xE1lido bloqueado.",
          checkedAt
        };
      }
      const hopValidation = validateOfficialLegalUrl(nextUrlStr);
      if (!hopValidation.ok) {
        return {
          id: source.id,
          titulo: source.titulo,
          url: cleanUrl,
          status: "invalid_url",
          latencyMs: Date.now() - started,
          detail: `Redirecionamento bloqueado por seguran\xE7a: ${hopValidation.reason}`,
          checkedAt
        };
      }
      currentUrl = hopValidation.url.toString();
      redirected = true;
    }
    if (!resp) {
      throw new Error("Sem resposta HTTP do portal oficial.");
    }
    const latencyMs = Date.now() - started;
    const resolvedUrl = resp.url || currentUrl;
    const lastModified = resp.headers.get("last-modified") || void 0;
    const contentType = resp.headers.get("content-type") || "";
    let pageTitle;
    if (resp.ok && contentType.includes("text/html")) {
      try {
        const text = (await resp.text()).slice(0, 16e3);
        pageTitle = extractHtmlTitle(text);
      } catch {
      }
    }
    if (resp.status >= 200 && resp.status < 300) {
      const hasRedirected = redirected || resolvedUrl !== cleanUrl && resp.redirected;
      return {
        id: source.id,
        titulo: source.titulo,
        url: cleanUrl,
        status: hasRedirected ? "redirect" : "online",
        httpStatus: resp.status,
        resolvedUrl,
        pageTitle,
        lastModified,
        latencyMs,
        detail: hasRedirected ? `Respondendo com redirecionamento para ${resolvedUrl}.` : `Portal oficial acess\xEDvel (HTTP ${resp.status}).`,
        checkedAt
      };
    }
    if (resp.status === 403 || resp.status === 429 || resp.status === 503) {
      return {
        id: source.id,
        titulo: source.titulo,
        url: cleanUrl,
        status: "degraded",
        httpStatus: resp.status,
        resolvedUrl,
        lastModified,
        latencyMs,
        detail: `HTTP ${resp.status} (firewall/WAF governamental \u2014 abra o link manualmente no navegador).`,
        checkedAt
      };
    }
    return {
      id: source.id,
      titulo: source.titulo,
      url: cleanUrl,
      status: "unreachable",
      httpStatus: resp.status,
      resolvedUrl,
      latencyMs,
      detail: `Portal respondeu com HTTP ${resp.status}.`,
      checkedAt
    };
  } catch (err) {
    const latencyMs = Date.now() - started;
    const isAbort = err instanceof Error && err.name === "AbortError";
    return {
      id: source.id,
      titulo: source.titulo,
      url: cleanUrl,
      status: isAbort ? "degraded" : "unreachable",
      latencyMs,
      detail: isAbort ? "Tempo limite excedido ao consultar o portal oficial (poss\xEDvel firewall/lat\xEAncia)." : err instanceof Error ? `Falha de conex\xE3o com o portal oficial (${err.message.slice(0, 120)}).` : "Falha de conex\xE3o com o portal oficial.",
      checkedAt
    };
  } finally {
    clearTimeout(timeout);
  }
}
async function runBatchOfficialLegalCheck(sources, options) {
  const checkedAt = (/* @__PURE__ */ new Date()).toISOString();
  const boundedSources = sources.slice(0, MAX_SERMIG_BATCH_SOURCES);
  const results = await Promise.all(
    boundedSources.map((src) => checkOfficialLegalSourceUrl(src, options))
  );
  const summary = {
    total: results.length,
    online: results.filter((r) => r.status === "online").length,
    redirect: results.filter((r) => r.status === "redirect").length,
    degraded: results.filter((r) => r.status === "degraded").length,
    unreachable: results.filter((r) => r.status === "unreachable").length,
    invalidUrl: results.filter((r) => r.status === "invalid_url").length
  };
  return {
    checkedAt,
    verificationMode: "server_http",
    summary,
    results
  };
}

// server/geminiFallbacks.ts
var AI_FALLBACK_LABEL = "Assistente de Regras SERMIG/BCN";
function normalizeLegalSources(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item) => Boolean(item && typeof item === "object")).slice(0, 20).map((s) => ({
    id: typeof s.id === "string" ? s.id : void 0,
    titulo: typeof s.titulo === "string" ? s.titulo : void 0,
    numeroAno: typeof s.numeroAno === "string" ? s.numeroAno : void 0,
    artigos: typeof s.artigos === "string" ? s.artigos : void 0,
    resumoPortugues: typeof s.resumoPortugues === "string" ? s.resumoPortugues : void 0,
    explicacaoCliente: typeof s.explicacaoCliente === "string" ? s.explicacaoCliente : void 0,
    statusVigencia: typeof s.statusVigencia === "string" ? s.statusVigencia : void 0
  })).filter((s) => Boolean(s.titulo));
}
function formatLegalCitations(sources) {
  if (sources.length === 0) return ["fonte a cadastrar"];
  return sources.map((s) => {
    const num = s.numeroAno ? ` (${s.numeroAno})` : "";
    const art = s.artigos ? ` \u2014 ${s.artigos}` : "";
    return `${s.titulo}${num}${art}`;
  });
}
function formatDatePtBr(date = /* @__PURE__ */ new Date()) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  }).format(date);
}
function inspectUploadedDocumentBinary(fileBase64, mimeType) {
  if (typeof fileBase64 !== "string" || !fileBase64.trim()) return null;
  const cleanB64 = fileBase64.replace(/^data:[^;]+;base64,/, "").replace(/\s+/g, "");
  if (!cleanB64) return null;
  const buf = Buffer.from(cleanB64, "base64");
  if (buf.length === 0) return null;
  const sizeKb = Math.max(1, Math.round(buf.length / 1024));
  const declaredMime = typeof mimeType === "string" ? mimeType.toLowerCase() : "";
  if (buf.subarray(0, 5).toString("ascii") === "%PDF-" || declaredMime === "application/pdf") {
    const header = buf.subarray(0, 16).toString("ascii");
    const verMatch = /%PDF-(\d\.\d)/.exec(header);
    const textSlice = buf.subarray(0, Math.min(buf.length, 512 * 1024)).toString("latin1");
    const pageMatches = textSlice.match(/\/Type\s*\/Page\b/g);
    const encrypted = /\/Encrypt\b/.test(textSlice);
    const lowerText = textSlice.toLowerCase();
    const keywords = [];
    if (lowerText.includes("apostil") || lowerText.includes("haia") || lowerText.includes("haya")) {
      keywords.push("Apostila/Haia");
    }
    if (lowerText.includes("policia federal") || lowerText.includes("pol\xEDcia federal") || lowerText.includes("sinic")) {
      keywords.push("Pol\xEDcia Federal");
    }
    if (lowerText.includes("antecedentes")) keywords.push("Antecedentes");
    if (lowerText.includes("registro civil") || lowerText.includes("cartorio") || lowerText.includes("cart\xF3rio")) {
      keywords.push("Registro Civil");
    }
    if (lowerText.includes("sermig") || lowerText.includes("migraciones")) keywords.push("SERMIG");
    if (lowerText.includes("passaporte") || lowerText.includes("pasaporte")) keywords.push("Passaporte");
    const dateMatch = textSlice.match(/\b(\d{2}\/\d{2}\/\d{4}|\d{4}-\d{2}-\d{2})\b/);
    return {
      validHeader: buf.subarray(0, 5).toString("ascii") === "%PDF-",
      kind: "pdf",
      sizeKb,
      pdfVersion: verMatch?.[1],
      estimatedPages: pageMatches ? Math.max(1, pageMatches.length) : void 0,
      encrypted,
      detectedKeywords: keywords,
      detectedDate: dateMatch?.[1]
    };
  }
  if (buf.length >= 24 && buf[0] === 137 && buf[1] === 80 && buf[2] === 78 && buf[3] === 71) {
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    return {
      validHeader: true,
      kind: "png",
      sizeKb,
      width,
      height,
      detectedKeywords: []
    };
  }
  if (buf.length >= 4 && buf[0] === 255 && buf[1] === 216) {
    let offset = 2;
    let width;
    let height;
    while (offset + 9 < buf.length) {
      if (buf[offset] !== 255) break;
      const marker = buf[offset + 1];
      if (marker === 217 || marker === 218) break;
      const segLen = buf.readUInt16BE(offset + 2);
      if (marker >= 192 && marker <= 195 || marker >= 197 && marker <= 199 || marker >= 201 && marker <= 203 || marker >= 205 && marker <= 207) {
        height = buf.readUInt16BE(offset + 5);
        width = buf.readUInt16BE(offset + 7);
        break;
      }
      if (segLen < 2) break;
      offset += 2 + segLen;
    }
    return {
      validHeader: true,
      kind: "jpeg",
      sizeKb,
      width,
      height,
      detectedKeywords: []
    };
  }
  if (buf.length >= 16 && buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") {
    return {
      validHeader: true,
      kind: "webp",
      sizeKb,
      detectedKeywords: []
    };
  }
  return {
    validHeader: false,
    kind: "unknown",
    sizeKb,
    detectedKeywords: []
  };
}
function buildDiagnosticoFallback(body) {
  const answers = body.answers && typeof body.answers === "object" ? body.answers : {};
  const regrasAcionadas = Array.isArray(body.regrasAcionadas) ? body.regrasAcionadas.filter((r) => typeof r === "string") : [];
  const subcategoria = typeof body.subcategoriaRecomendada === "string" && body.subcategoriaRecomendada.trim() ? body.subcategoriaRecomendada.trim() : "An\xE1lise complementar necess\xE1ria";
  const sources = normalizeLegalSources(body.legalSources);
  const fontesCitadas = formatLegalCitations(sources);
  const radar = body.radarViabilidade && typeof body.radarViabilidade === "object" ? body.radarViabilidade : null;
  const contradicoes = Array.isArray(body.contradicoes) ? body.contradicoes.filter((c) => typeof c === "string" && c.trim().length > 0) : [];
  const localizacao = typeof answers.localizacao === "string" ? answers.localizacao : "n\xE3o informada";
  const passaporteMeses = typeof answers.passaporteValidadeMeses === "number" ? answers.passaporteValidadeMeses : 24;
  const passaporteStatus = typeof answers.passaporteStatus === "string" ? answers.passaporteStatus : "valido";
  const riscos = [];
  if (answers.overstay === true) riscos.push("Perman\xEAncia irregular pr\xE9via (Overstay) informada \u2014 revisar c\xE1lculo de multa antes de protocolar.");
  if (answers.ordenAbandono === true) riscos.push("Registro de Orden de Abandono/expuls\xE3o \u2014 exige an\xE1lise jur\xEDdica individual antes de novo pedido.");
  if (answers.rejeicaoAnterior === true) riscos.push("Hist\xF3rico de rejei\xE7\xE3o anterior pelo SERMIG \u2014 verificar motivos da resolu\xE7\xE3o pr\xE9via.");
  if (answers.antecedentesCriminais === true) riscos.push("Ocorr\xEAncia em antecedentes criminais \u2014 revisar documenta\xE7\xE3o de esclarecimento.");
  if (passaporteStatus === "vencido" || passaporteStatus === "nao_possui" || passaporteMeses < 12) {
    riscos.push("Passaporte vencido, ausente ou com validade inferior a 12 meses \u2014 providenciar emiss\xE3o/renova\xE7\xE3o pr\xE9via.");
  }
  if (localizacao === "No Chile como turista" && !answers.vinculoFormalizado) {
    riscos.push("Solicitante no Chile como turista sem v\xEDnculo familiar formalizado \u2014 protocolo comum deve ocorrer do exterior.");
  }
  for (const cont of contradicoes.slice(0, 2)) {
    riscos.push(`Contradi\xE7\xE3o nas respostas: ${cont}`);
  }
  if (riscos.length === 0) {
    riscos.push("Nenhum impeditivo cr\xEDtico marcado na triagem; confirmar ader\xEAncia documental na reuni\xE3o t\xE9cnica.");
  }
  const perguntasConsultor = [];
  const reserved = Array.isArray(answers.riscoConsultaConsultor) ? answers.riscoConsultaConsultor : [];
  if (reserved.length > 0) {
    perguntasConsultor.push(`Tratar em atendimento sigiloso os t\xF3picos reservados pelo cliente (${reserved.join(", ")}).`);
  }
  perguntasConsultor.push("Confirmar origem, validade e apostilamento das certid\xF5es civis e de antecedentes criminais.");
  perguntasConsultor.push("Validar cronograma de ingresso e v\xEDnculo/documenta\xE7\xE3o espec\xEDfica da subcategoria indicada.");
  const weakPillars = (radar?.dimensoes || []).filter((d) => typeof d.percentual === "number" && d.percentual < 75 && typeof d.nome === "string").sort((a, b) => (a.percentual ?? 100) - (b.percentual ?? 100)).slice(0, 3).map((d) => `${d.nome} (${d.pontos ?? 0}/${d.maximo ?? 0}): ${d.observacao || "requer aten\xE7\xE3o t\xE9cnica"}`);
  const pontosAtencao = weakPillars.length > 0 ? [...weakPillars, ...regrasAcionadas.slice(0, 3)] : regrasAcionadas.length > 0 ? regrasAcionadas.slice(0, 6) : ["Pr\xE9-enquadramento apurado pelas regras determin\xEDsticas da consultoria."];
  const radarResumo = radar && typeof radar.total === "number" ? ` \xCDndice do Radar de Viabilidade: ${Math.round(radar.total)}/100 (${radar.veredito || "Em an\xE1lise"}, confian\xE7a ${radar.confianca || "M\xE9dia"}).` : "";
  return {
    rascunho: true,
    resumoExecutivo: `[${AI_FALLBACK_LABEL}] Pr\xE9-an\xE1lise baseada estritamente nas regras cadastradas para a indica\xE7\xE3o "${subcategoria}" (localiza\xE7\xE3o atual: ${localizacao}).${radarResumo} Revise os pontos de aten\xE7\xE3o e confirme a base documental antes de orientar o cliente.`,
    riscos,
    perguntasConsultor,
    pontosAtencao,
    fontesCitadas,
    proximosPassos: [
      "Validar passaporte e certid\xF5es civis sem validade curta como primeira prioridade.",
      "Conferir exig\xEAncia de Apostila da Haia (CNJ) e tradu\xE7\xE3o juramentada para cada item do checklist.",
      "Emitir Antecedentes da Pol\xEDcia Federal (validade de 60 dias) estritamente por \xFAltimo, antes do protocolo SERMIG.",
      "Realizar revis\xE3o humana final pelo consultor respons\xE1vel."
    ]
  };
}
function buildParecerFallback(body) {
  const caseData = body.caseData && typeof body.caseData === "object" ? body.caseData : {};
  const clientData = body.clientData && typeof body.clientData === "object" ? body.clientData : {};
  const checklist = body.checklistResumo && typeof body.checklistResumo === "object" ? body.checklistResumo : null;
  const focoConsultor = typeof body.focoConsultor === "string" ? body.focoConsultor.trim() : "";
  const dependents = Array.isArray(body.dependents) ? body.dependents : [];
  const sources = normalizeLegalSources(body.legalSources);
  const citations = formatLegalCitations(sources);
  const titulo = typeof caseData.titulo === "string" && caseData.titulo.trim() ? caseData.titulo.trim() : "Processo Migrat\xF3rio";
  const tipoServico = typeof caseData.tipoServico === "string" && caseData.tipoServico.trim() ? caseData.tipoServico.trim() : "Resid\xEAncia Temporal";
  const subcategoria = typeof caseData.subcategoria === "string" && caseData.subcategoria.trim() ? caseData.subcategoria.trim() : typeof caseData.subcategoriaIa === "string" && caseData.subcategoriaIa.trim() ? caseData.subcategoriaIa.trim() : "";
  const etapaNum = typeof caseData.etapaPipeline === "number" ? caseData.etapaPipeline : null;
  const statusSermig = typeof caseData.statusSermig === "string" && caseData.statusSermig.trim() ? caseData.statusSermig.trim() : "Em prepara\xE7\xE3o";
  const notaViabilidade = typeof caseData.notaViabilidadeGeral === "number" ? `${caseData.notaViabilidadeGeral}/100` : "a apurar";
  const nomeCliente = typeof clientData.nomeCompleto === "string" && clientData.nomeCompleto.trim() ? clientData.nomeCompleto.trim() : "Titular";
  const localizacao = typeof clientData.localizacaoAtual === "string" && clientData.localizacaoAtual.trim() ? clientData.localizacaoAtual.trim() : "Brasil/Exterior";
  const localSolicitacao = typeof caseData.localSolicitacao === "string" && caseData.localSolicitacao.trim() ? caseData.localSolicitacao.trim() : "";
  const riskAlerts = [];
  if (clientData.antecedentesCriminais === true) {
    riskAlerts.push("Sinaliza\xE7\xE3o de antecedentes criminais exige confer\xEAncia jur\xEDdica detalhada antes do protocolo.");
  }
  if (clientData.restricaoEntrada === true) {
    riskAlerts.push("Hist\xF3rico de restri\xE7\xE3o de entrada informado \u2014 validar situa\xE7\xE3o migrat\xF3ria pr\xE9via na PDI/SERMIG.");
  }
  const passVal = typeof clientData.validadePassaporte === "string" ? clientData.validadePassaporte : "";
  if (passVal) {
    riskAlerts.push(`Passaporte com validade declarada at\xE9 ${passVal} (confirmar m\xEDnimo de 12 meses).`);
  }
  const readinessLine = checklist ? `Prontid\xE3o documental do checklist: ${Number(checklist.percentualProntidao || 0)}% (${Number(checklist.aprovados || 0)} aprovado(s) e ${Number(checklist.pendentes || 0)} pendente(s) de ${Number(checklist.total || 0)} item(ns)).` : "";
  const pendingDocs = checklist && Array.isArray(checklist.pendenciasPrincipais) ? checklist.pendenciasPrincipais.filter((d) => typeof d === "string" && d.trim().length > 0).slice(0, 5) : [];
  const recomendacoesList = [
    pendingDocs.length > 0 ? `1) Priorizar a regulariza\xE7\xE3o das pend\xEAncias abertas no checklist: ${pendingDocs.join(", ")}.` : "1) Conferir todos os documentos obrigat\xF3rios do titular e dependentes no checklist do caso.",
    "2) Emitir certid\xF5es civis e apostilamentos de Haia primeiro, deixando a Certid\xE3o de Antecedentes da Pol\xEDcia Federal (validade de 60 dias) estritamente por \xFAltimo antes do protocolo SERMIG.",
    "3) Validar taxas oficiais do SERMIG, cronograma de ingresso/registro na PDI e emitir revis\xE3o humana final antes de liberar este parecer ao cliente."
  ];
  if (focoConsultor) {
    recomendacoesList.push(`4) Ponto espec\xEDfico solicitado na an\xE1lise: ${focoConsultor}.`);
  }
  return {
    rascunho: true,
    enquadramentoLegal: [
      `Caso: ${titulo} (${tipoServico}${subcategoria ? ` \xB7 ${subcategoria}` : ""}) \u2014 Titular: ${nomeCliente}.`,
      `Localiza\xE7\xE3o atual: ${localizacao}${localSolicitacao ? ` \xB7 Via de protocolo: ${localSolicitacao}` : ""}. ${etapaNum ? `Etapa atual no pipeline: ${etapaNum}/15 \xB7 ` : ""}Status no SERMIG: ${statusSermig}.`,
      `Enquadramento t\xE9cnico estruturado conforme os requisitos vigentes da subcategoria cadastrada e a Base Legal da consultoria.${focoConsultor ? ` Diretriz priorit\xE1ria do consultor: ${focoConsultor}.` : ""}`
    ].join("\n"),
    elegibilidadeRiscos: [
      `Viabilidade geral registrada: ${notaViabilidade}. Grupo familiar com ${dependents.length} dependente(s) vinculado(s).`,
      readinessLine,
      "Pontos cr\xEDticos de verifica\xE7\xE3o obrigat\xF3ria: passaporte com validade m\xEDnima recomendada (>= 12 meses), regularidade de entradas/sa\xEDdas na PDI, Apostila da Haia (CNJ) em todas as certid\xF5es brasileiras e respeito \xE0 janela de validade de 60 dias dos Antecedentes Federais.",
      riskAlerts.length > 0 ? `Alertas cadastrados no perfil: ${riskAlerts.join(" ")}` : ""
    ].filter(Boolean).join("\n"),
    fundamentacaoNormativa: sources.length > 0 ? `Fontes vigentes da Biblioteca Legal aplic\xE1veis ao caso:
- ${citations.join("\n- ")}` : "fonte a cadastrar",
    recomendacoes: recomendacoesList.join("\n")
  };
}
function buildPropostaFallback(body) {
  const proposal = body.proposal && typeof body.proposal === "object" ? body.proposal : {};
  const sources = normalizeLegalSources(body.legalSources);
  const citations = formatLegalCitations(sources);
  const empresa = typeof proposal.nome_empresa === "string" ? proposal.nome_empresa : "Proponente";
  const categoria = typeof proposal.categoria === "string" ? proposal.categoria : "Servi\xE7os";
  const pais = typeof proposal.pais === "string" ? proposal.pais : "Brasil/Chile";
  const cidade = typeof proposal.cidade === "string" ? proposal.cidade : "";
  const textoProp = typeof proposal.proposta === "string" ? proposal.proposta.trim() : "";
  const mensagem = typeof proposal.mensagem === "string" ? proposal.mensagem.trim() : "";
  let nota = 50;
  const riscos = [];
  if (textoProp.length >= 25) nota += 20;
  else riscos.push("Detalhamento comercial da proposta curto \u2014 solicitar tabela formal de honor\xE1rios e prazos.");
  if (mensagem.length >= 15) nota += 10;
  if (typeof proposal.whatsapp === "string" && proposal.whatsapp.trim().length >= 8) nota += 10;
  else riscos.push("Confirmar canal oficial de contato do respons\xE1vel.");
  if (typeof proposal.email === "string" && proposal.email.includes("@")) nota += 10;
  riscos.push("Exigir cl\xE1usula LGPD/sigilo antes de compartilhar dados de clientes com o parceiro.");
  riscos.push("Validar regularidade fiscal (CNPJ/RUT) e aus\xEAncia de conflito com normas migrat\xF3rias.");
  return {
    rascunho: true,
    nota: Math.min(100, nota),
    riscos,
    baseAplicada: `[${AI_FALLBACK_LABEL}] Refer\xEAncias cadastradas: ${citations.join(" \xB7 ")}`,
    sugestaoDecisao: "indicar com ressalvas",
    textoIndicacao: `${empresa} \u2014 atua\xE7\xE3o em ${categoria} (${pais}${cidade ? ` \xB7 ${cidade}` : ""}). Pr\xE9-avalia\xE7\xE3o autom\xE1tica pelas regras internas; confirmar condi\xE7\xF5es comerciais e compliance antes da homologa\xE7\xE3o p\xFAblica.`
  };
}
function buildNormaFallback(body) {
  const currentSource = body.currentSource && typeof body.currentSource === "object" ? body.currentSource : {};
  const newText = typeof body.newText === "string" ? body.newText.trim() : "";
  const hasAttachment = typeof body.fileBase64 === "string" && body.fileBase64.length > 0;
  const mimeType = typeof body.mimeType === "string" ? body.mimeType : "";
  const inspected = inspectUploadedDocumentBinary(body.fileBase64, mimeType);
  const articleMatches = newText ? Array.from(new Set(newText.match(/(?:Art\.?|Artículo)\s*\d+[°ºo]?(?:\s*[-,–]\s*[A-Za-z0-9]+)?/gi) || [])).slice(0, 12) : [];
  const currentTitle = typeof currentSource.titulo === "string" ? currentSource.titulo : "Norma cadastrada";
  const currentArtigos = typeof currentSource.artigos === "string" ? currentSource.artigos : "";
  const currentResumo = typeof currentSource.resumoPortugues === "string" ? currentSource.resumoPortugues : "";
  const currentCliente = typeof currentSource.explicacaoCliente === "string" ? currentSource.explicacaoCliente : "";
  const lower = newText.toLowerCase();
  const impactosVistos = [];
  if (lower.includes("mercosul") || lower.includes("mercosur") || lower.includes("reciproc")) {
    impactosVistos.push("Poss\xEDvel men\xE7\xE3o a Acordo Mercosul / Subcategoria 15 (conferir regra de perman\xEAncia e trabalho).");
  }
  if (lower.includes("turis") || lower.includes("transitoria") || lower.includes("prorroga")) {
    impactosVistos.push("Impacto potencial em Permanencia Transitoria / mudan\xE7a de categoria dentro do Chile.");
  }
  if (lower.includes("apostil") || lower.includes("antecedent") || lower.includes("certid")) {
    impactosVistos.push("Poss\xEDvel altera\xE7\xE3o de exig\xEAncia documental, apostilamento ou validade de certid\xF5es.");
  }
  if (lower.includes("definitiv") || lower.includes("24 mes") || lower.includes("180 d")) {
    impactosVistos.push("Verificar impacto em prazos de an\xE1lise ou elegibilidade para Resid\xEAncia Definitiva.");
  }
  if (impactosVistos.length === 0) {
    impactosVistos.push("Revisar manualmente quais subcategorias de visto foram afetadas pelo novo texto/anexo.");
  }
  const divergencias = [];
  if (newText && currentResumo && newText.slice(0, 120) !== currentResumo.slice(0, 120)) {
    divergencias.push("Texto enviado difere do resumo vigente cadastrado \u2014 comparar dispositivos antes de publicar nova vers\xE3o.");
  }
  if (hasAttachment) {
    const fileInfo = inspected ? `${inspected.kind.toUpperCase()} (${inspected.sizeKb} KB${inspected.estimatedPages ? `, ~${inspected.estimatedPages} p\xE1g.` : ""})` : mimeType || "arquivo";
    divergencias.push(`Anexo ${fileInfo} inspecionado pelo servidor; leitura sem\xE2ntica completa por IA indispon\xEDvel no momento \u2014 validar conte\xFAdo visualmente.`);
  }
  if (divergencias.length === 0) {
    divergencias.push("Sem diverg\xEAncias textuais autom\xE1ticas detectadas; confirmar manualmente com a fonte oficial.");
  }
  return {
    rascunho: true,
    artigosExtraidos: articleMatches.length > 0 ? articleMatches.join(", ") : currentArtigos || (hasAttachment ? "Anexo recebido \u2014 extrair artigos manualmente" : "fonte a cadastrar"),
    resumoExecutivo: `[${AI_FALLBACK_LABEL}] Compara\xE7\xE3o preliminar de "${currentTitle}". ${newText ? `Trecho recebido (${newText.length} caracteres): ${newText.slice(0, 260)}${newText.length > 260 ? "\u2026" : ""}` : hasAttachment ? `Anexo ${inspected?.kind.toUpperCase() || mimeType || "bin\xE1rio"} recebido para confer\xEAncia manual.` : currentResumo || "fonte a cadastrar"}`,
    explicacaoCliente: currentCliente || "Rascunho gerado pelas regras cadastradas. O consultor deve validar a reda\xE7\xE3o simples antes de publicar aos clientes.",
    impactosVistos,
    divergencias
  };
}
async function buildNormaVerificarFallback(body, options) {
  const currentSource = body.currentSource && typeof body.currentSource === "object" ? body.currentSource : {};
  const titulo = typeof currentSource.titulo === "string" && currentSource.titulo.trim() ? currentSource.titulo.trim() : "Norma SERMIG/BCN";
  const numeroAno = typeof currentSource.numeroAno === "string" ? currentSource.numeroAno.trim() : "";
  const linkOficial = typeof currentSource.linkOficial === "string" && currentSource.linkOficial.trim() ? currentSource.linkOficial.trim() : "https://serviciomigraciones.cl";
  const clienteAtual = typeof currentSource.explicacaoCliente === "string" && currentSource.explicacaoCliente.trim() ? currentSource.explicacaoCliente.trim() : "Consulte o portal oficial do SERMIG ou a BCN LeyChile para confirmar a reda\xE7\xE3o vigente.";
  const artigosAtual = typeof currentSource.artigos === "string" && currentSource.artigos.trim() ? currentSource.artigos.trim() : "fonte a cadastrar";
  const isTestEnv = process.env.NODE_ENV === "test" || Boolean(process.env.NODE_TEST_CONTEXT) || process.argv.includes("--test") || process.execArgv.includes("--test");
  const shouldRunLiveHttp = !options?.skipLiveCheck && (Boolean(options?.fetchFn) || !isTestEnv);
  let liveDetail = "";
  let situacaoAtual = "Confirmar na fonte oficial";
  let divergencias = [
    "Pesquisa sem\xE2ntica em nuvem indispon\xEDvel no momento; nenhuma altera\xE7\xE3o normativa foi aplicada automaticamente."
  ];
  if (shouldRunLiveHttp) {
    try {
      const check = await checkOfficialLegalSourceUrl(
        { id: String(currentSource.id || "norma"), titulo, url: linkOficial },
        { timeoutMs: options?.timeoutMs ?? 3500, fetchFn: options?.fetchFn }
      );
      if (check.status === "online" || check.status === "redirect") {
        situacaoAtual = `Portal acess\xEDvel ao vivo (HTTP ${check.httpStatus ?? 200})`;
        liveDetail = ` Verifica\xE7\xE3o HTTP ao vivo confirmou resposta do portal${check.pageTitle ? ` ("${check.pageTitle}")` : ""}${check.lastModified ? ` \xB7 Last-Modified: ${check.lastModified}` : ""} em ${check.latencyMs} ms.`;
        divergencias = [
          `Link oficial respondeu com HTTP ${check.httpStatus ?? 200}; pesquisa sem\xE2ntica por IA indispon\xEDvel no momento \u2014 revise o conte\xFAdo na p\xE1gina oficial antes de alterar.`
        ];
      } else if (check.status === "degraded") {
        situacaoAtual = "Portal com firewall governamental \u2014 abrir link oficial";
        liveDetail = ` O portal oficial retornou prote\xE7\xE3o anti-bot/timeout (${check.detail}).`;
        divergencias = [check.detail];
      } else {
        situacaoAtual = "Portal indispon\xEDvel ou URL divergente";
        liveDetail = ` A checagem HTTP ao vivo registrou: ${check.detail}`;
        divergencias = [check.detail];
      }
    } catch {
    }
  }
  return {
    rascunho: true,
    possuiAtualizacao: false,
    situacaoAtual,
    artigosExtraidos: artigosAtual,
    resumoExecutivo: `[${AI_FALLBACK_LABEL}] Verifica\xE7\xE3o de "${titulo}"${numeroAno ? ` (${numeroAno})` : ""}.${liveDetail || " Mantenha o texto vigente e confira diretamente o link oficial antes de publicar altera\xE7\xF5es."} Link oficial: ${linkOficial}.`,
    explicacaoCliente: clienteAtual,
    impactosVistos: ["Confer\xEAncia humana recomendada no portal oficial antes de alterar checklists de visto."],
    divergencias,
    fontesCitadas: [linkOficial, "https://serviciomigraciones.cl", "https://www.bcn.cl/leychile"]
  };
}
function buildCustosFallback(body) {
  const cur = body.currentCustos && typeof body.currentCustos === "object" ? body.currentCustos : {};
  const num = (key, def) => typeof cur[key] === "number" && Number.isFinite(cur[key]) ? cur[key] : def;
  return {
    estimativa: true,
    taxaSermigMercosulUsd: num("taxaSermigMercosulUsd", 90),
    taxaSermigTemporalUsd: num("taxaSermigTemporalUsd", 90),
    taxaSermigDefinitivaUsd: num("taxaSermigDefinitivaUsd", 120),
    apostilaCnjBrl: num("apostilaCnjBrl", 185),
    traducaoJuramentadaBrl: num("traducaoJuramentadaBrl", 210),
    cedulaIdentidadeClp: num("cedulaIdentidadeClp", 4270),
    observacao: `${AI_FALLBACK_LABEL} Valores mantidos da tabela referencial atual \u2014 estimativa: confirmar na fonte oficial (SERMIG, CNJ e Registro Civil).`,
    atualizadoEm: formatDatePtBr()
  };
}
function buildAnalisarDocumentoFallback(body) {
  const nomeEsperado = typeof body.nomeEsperado === "string" && body.nomeEsperado.trim() ? body.nomeEsperado.trim() : "Documento do checklist";
  const obs = typeof body.textoObservacao === "string" ? body.textoObservacao : "";
  const hasFile = typeof body.fileBase64 === "string" && body.fileBase64.length > 0 || typeof body.arquivoUrl === "string" && body.arquivoUrl.trim().length > 0;
  const mimeType = typeof body.mimeType === "string" ? body.mimeType : "";
  const inspected = inspectUploadedDocumentBinary(body.fileBase64, mimeType);
  const dateMatch = obs.match(/\b(\d{2}\/\d{2}\/\d{4}|\d{4}-\d{2}-\d{2})\b/);
  const dataEmissao = dateMatch ? dateMatch[1] : inspected?.detectedDate || "N\xE3o informada";
  const possuiApostila = /apostilad[oa]\s*(marcado)?:\s*true/i.test(obs) || /apostila/i.test(nomeEsperado) || Boolean(inspected?.detectedKeywords.includes("Apostila/Haia"));
  let orgaoEmissor = "fonte a cadastrar";
  const lowerNome = nomeEsperado.toLowerCase();
  if (lowerNome.includes("antecedent") || lowerNome.includes("passaporte") || inspected?.detectedKeywords.includes("Pol\xEDcia Federal")) {
    orgaoEmissor = "Pol\xEDcia Federal (Brasil) / \xF3rg\xE3o emissor oficial";
  } else if (lowerNome.includes("certid") || lowerNome.includes("nascimento") || lowerNome.includes("casamento") || inspected?.detectedKeywords.includes("Registro Civil")) {
    orgaoEmissor = "Cart\xF3rio de Registro Civil / Registro Civil do Chile";
  } else if (lowerNome.includes("matr\xEDc") || lowerNome.includes("univers") || lowerNome.includes("estud")) {
    orgaoEmissor = "Institui\xE7\xE3o de Ensino reconhecida no Chile";
  } else if (lowerNome.includes("contrat") || lowerNome.includes("ofert")) {
    orgaoEmissor = "Empregador chileno / Notar\xEDa";
  }
  let legibilidade = "Sem anexo bin\xE1rio leg\xEDvel \u2014 confer\xEAncia manual necess\xE1ria";
  let sugestao = "Revisar";
  let techSummary = "";
  if (inspected) {
    if (!inspected.validHeader) {
      legibilidade = `Cabe\xE7alho de arquivo divergente (${inspected.sizeKb} KB) \u2014 verificar integridade antes de aprovar`;
      sugestao = "Reprovar";
      techSummary = " Cabe\xE7alho bin\xE1rio inconsistente com PDF/PNG/JPEG/WEBP.";
    } else if (inspected.kind === "pdf") {
      const encWarn = inspected.encrypted ? " \xB7 PDF protegido/criptografado" : "";
      const pagesInfo = inspected.estimatedPages ? `, ~${inspected.estimatedPages} p\xE1g.` : "";
      const kwInfo = inspected.detectedKeywords.length > 0 ? ` \xB7 Ind\xEDcios: ${inspected.detectedKeywords.join(", ")}` : "";
      legibilidade = `PDF v${inspected.pdfVersion || "1.x"} v\xE1lido (${inspected.sizeKb} KB${pagesInfo}${encWarn}) \u2014 conferir visualmente`;
      techSummary = ` Inspe\xE7\xE3o local identificou PDF v\xE1lido${pagesInfo}${kwInfo}.`;
    } else if (inspected.width && inspected.height) {
      const lowRes = inspected.width < 600 || inspected.height < 600;
      legibilidade = `${inspected.kind.toUpperCase()} ${inspected.width}x${inspected.height} px (${inspected.sizeKb} KB)${lowRes ? " \u2014 resolu\xE7\xE3o baixa, confirmar legibilidade" : " \u2014 boa resolu\xE7\xE3o nominal"}`;
      techSummary = ` Imagem ${inspected.kind.toUpperCase()} validada (${inspected.width}x${inspected.height} px).`;
    } else {
      legibilidade = `${inspected.kind.toUpperCase()} v\xE1lido (${inspected.sizeKb} KB) \u2014 confer\xEAncia visual pelo analista`;
    }
  } else if (hasFile) {
    legibilidade = `Anexo referenciado (${mimeType || "arquivo"}) \u2014 confer\xEAncia visual obrigat\xF3ria pelo analista`;
  }
  return {
    rascunho: true,
    nomeIdentificado: nomeEsperado,
    dataEmissao,
    orgaoEmissor,
    idioma: "Portugu\xEAs / Espanhol (confirmar visualmente)",
    possuiApostila,
    legibilidade,
    sugestao,
    justificativa: `${AI_FALLBACK_LABEL}. Pr\xE9-confer\xEAncia gerada por regras e inspe\xE7\xE3o estrutural do arquivo (${nomeEsperado}).${techSummary} A decis\xE3o final permanece exclusivamente com o analista.`
  };
}

// server/geminiWrapper.ts
import { GoogleGenAI, ThinkingLevel } from "@google/genai";

// server/aiTelemetryAndRetry.ts
import crypto from "node:crypto";
var MAX_RECENT_LOGS = 60;
var MAX_RECENT_OUTCOMES = 50;
var HEALTH_WINDOW_MS = 10 * 60 * 1e3;
var recentLogs = [];
var recentOutcomes = [];
var consecutiveFailureCount = 0;
function createAiTraceId() {
  const ts = Date.now().toString(36);
  const rand = crypto.randomBytes(3).toString("hex");
  return `ai_${ts}_${rand}`;
}
function redactSensitiveAiText(raw, maxLen = 220) {
  const str = raw instanceof Error ? raw.message : typeof raw === "string" ? raw : String(raw ?? "");
  return str.replace(/AIza[0-9A-Za-z_-]{10,}/g, "[REDACTED_KEY]").replace(/gsk_[0-9A-Za-z_-]{10,}/g, "[REDACTED_KEY]").replace(/sk-or-[0-9A-Za-z_-]{10,}/g, "[REDACTED_KEY]").replace(/Bearer\s+[A-Za-z0-9._-]{12,}/gi, "Bearer [REDACTED]").replace(/\s+/g, " ").trim().slice(0, maxLen);
}
function logAiLifecycleEvent(entry) {
  const record = {
    timestamp: (/* @__PURE__ */ new Date()).toISOString(),
    traceId: entry.traceId,
    route: entry.route,
    phase: entry.phase,
    level: entry.level,
    ...entry.model ? { model: entry.model } : {},
    ...entry.tier ? { tier: entry.tier } : {},
    ...typeof entry.attempt === "number" ? { attempt: entry.attempt } : {},
    ...typeof entry.maxAttempts === "number" ? { maxAttempts: entry.maxAttempts } : {},
    ...typeof entry.latencyMs === "number" ? { latencyMs: Math.max(0, Math.round(entry.latencyMs)) } : {},
    ...typeof entry.delayMs === "number" ? { delayMs: Math.max(0, Math.round(entry.delayMs)) } : {},
    ...typeof entry.statusCode === "number" ? { statusCode: entry.statusCode } : {},
    ...entry.reason ? { reason: entry.reason } : {},
    ...entry.detail !== void 0 && entry.detail !== "" ? { detail: redactSensitiveAiText(entry.detail, 220) } : {}
  };
  recentLogs.push(record);
  if (recentLogs.length > MAX_RECENT_LOGS) {
    recentLogs.splice(0, recentLogs.length - MAX_RECENT_LOGS);
  }
  if (!entry.silentConsole) {
    const kv = [
      `trace=${record.traceId}`,
      `phase=${record.phase}`,
      record.model ? `model=${record.model}` : null,
      record.tier ? `tier=${record.tier}` : null,
      record.attempt !== void 0 ? `attempt=${record.attempt}${record.maxAttempts !== void 0 ? `/${record.maxAttempts}` : ""}` : null,
      record.latencyMs !== void 0 ? `latencyMs=${record.latencyMs}` : null,
      record.delayMs !== void 0 ? `backoffMs=${record.delayMs}` : null,
      record.statusCode !== void 0 ? `http=${record.statusCode}` : null,
      record.reason ? `reason=${record.reason}` : null,
      record.detail ? `detail="${record.detail}"` : null
    ].filter(Boolean).join(" ");
    const line = `[Gemini][${record.route}] ${kv}`;
    if (record.level === "error") {
      console.error(line);
    } else if (record.level === "warn") {
      console.warn(line);
    } else {
      console.info(line);
    }
  }
  return record;
}
function recordAiCallOutcome(record) {
  const ts = record.timestampMs ?? Date.now();
  recentOutcomes.push({ ...record, timestampMs: ts });
  if (recentOutcomes.length > MAX_RECENT_OUTCOMES) {
    recentOutcomes.splice(0, recentOutcomes.length - MAX_RECENT_OUTCOMES);
  }
  if (record.outcome === "primary_success") {
    consecutiveFailureCount = 0;
  } else if (record.outcome === "error") {
    consecutiveFailureCount += 1;
  } else {
    consecutiveFailureCount = 0;
  }
}
function getRecentAiLifecycleLogs(limit = 25) {
  const safeLimit = Math.max(1, Math.min(MAX_RECENT_LOGS, limit));
  return recentLogs.slice(-safeLimit).reverse();
}
function computeExponentialBackoffMs(params) {
  const { attempt, baseDelayMs, maxDelayMs = 3e4, retryAfterMs, rng = Math.random } = params;
  const safeAttempt = Math.max(1, Math.floor(attempt));
  const safeBase = Math.max(0, baseDelayMs);
  const exponential = safeBase * Math.pow(2, safeAttempt - 1);
  const jitterMax = Math.min(400, Math.round(exponential * 0.25));
  const jitter = Math.round(Math.max(0, Math.min(1, rng())) * jitterMax);
  const computed = exponential + jitter;
  if (retryAfterMs && Number.isFinite(retryAfterMs) && retryAfterMs > 0) {
    return Math.min(maxDelayMs, Math.max(computed, Math.round(retryAfterMs)));
  }
  return Math.min(maxDelayMs, computed);
}
function buildAiPublicRuntimeStatus(params) {
  const now = params.nowMs ?? Date.now();
  const cutoff = now - HEALTH_WINDOW_MS;
  const windowed = recentOutcomes.filter((o) => o.timestampMs >= cutoff);
  let primarySuccesses = 0;
  let fallbackActivations = 0;
  let failures = 0;
  let latencySum = 0;
  let latencyCount = 0;
  for (const item of windowed) {
    if (item.outcome === "primary_success") {
      primarySuccesses += 1;
    } else if (item.outcome === "backup_success" || item.outcome === "alt_provider_success" || item.outcome === "fallback_rules") {
      fallbackActivations += 1;
    } else if (item.outcome === "error") {
      failures += 1;
    }
    if (Number.isFinite(item.latencyMs) && item.latencyMs > 0) {
      latencySum += item.latencyMs;
      latencyCount += 1;
    }
  }
  const last = windowed.length > 0 ? windowed[windowed.length - 1] : void 0;
  const cooldownUntil = params.primaryCooldownUntilMs ?? 0;
  const inCooldown = cooldownUntil > now;
  const cooldownRemainingSec = inCooldown ? Math.max(1, Math.ceil((cooldownUntil - now) / 1e3)) : 0;
  let state = "operational";
  let reasonCode = "healthy";
  let messagePt = `Servi\xE7o de IA operacional (${params.primaryModel}).`;
  let messageEs = `Servicio de IA operativo (${params.primaryModel}).`;
  const lastWasAuthFailure = Boolean(
    last && last.outcome === "error" && (last.statusCode === 401 || last.statusCode === 403 || last.reason === "auth_api_error")
  );
  if (!params.cloudAiConfigured) {
    state = "fallback";
    reasonCode = "missing_api_key_local_rules";
    messagePt = "Motor Local (SERMIG/BCN) em opera\xE7\xE3o \u2014 todas as an\xE1lises funcionam sem precisar de API key.";
    messageEs = "Motor Local (SERMIG/BCN) en operaci\xF3n \u2014 todos los an\xE1lisis funcionan sin necesitar API key.";
  } else if (lastWasAuthFailure || consecutiveFailureCount >= 2) {
    state = "unavailable";
    reasonCode = last?.reason || "upstream_unavailable";
    messagePt = lastWasAuthFailure ? "Servi\xE7o de IA temporariamente indispon\xEDvel por falha de autentica\xE7\xE3o no servidor." : "Servi\xE7o de IA temporariamente indispon\xEDvel ap\xF3s m\xFAltiplas tentativas autom\xE1ticas. Tente novamente em instantes.";
    messageEs = lastWasAuthFailure ? "Servicio de IA temporalmente no disponible por error de autenticaci\xF3n en el servidor." : "Servicio de IA temporalmente no disponible tras m\xFAltiples intentos autom\xE1ticos. Intenta nuevamente en unos instantes.";
  } else if (inCooldown || last && (last.outcome === "fallback_rules" || last.outcome === "backup_success" || last.outcome === "alt_provider_success")) {
    state = "fallback";
    if (last?.outcome === "fallback_rules") {
      reasonCode = last.reason || "fallback_rules_active";
      messagePt = "IA em modo de fallback: utilizando o motor de regras migrat\xF3rias SERMIG/BCN enquanto a conex\xE3o principal se estabiliza.";
      messageEs = "IA en modo de respaldo: utilizando el motor de reglas migratorias SERMIG/BCN mientras la conexi\xF3n principal se estabiliza.";
    } else if (inCooldown) {
      reasonCode = "primary_cooldown_backup_active";
      messagePt = `IA em modo de fallback: alta demanda no modelo principal; respostas sendo atendidas pelo modelo reserva (${params.fallbackModel}).`;
      messageEs = `IA en modo de respaldo: alta demanda en el modelo principal; respuestas atendidas por el modelo de respaldo (${params.fallbackModel}).`;
    } else {
      reasonCode = last?.reason || "backup_model_active";
      messagePt = `IA operando em modo de fallback pelo modelo reserva (${last?.model || params.fallbackModel}) para manter a disponibilidade.`;
      messageEs = `IA operando en modo de respaldo mediante el modelo alternativo (${last?.model || params.fallbackModel}) para mantener la disponibilidad.`;
    }
  } else if (last && last.outcome === "error") {
    state = "unavailable";
    reasonCode = last.reason || "last_call_failed";
    messagePt = "A \xFAltima comunica\xE7\xE3o com a IA apresentou instabilidade. Novas tentativas com reconex\xE3o autom\xE1tica est\xE3o ativas.";
    messageEs = "La \xFAltima comunicaci\xF3n con la IA present\xF3 inestabilidad. Los reintentos autom\xE1ticos siguen activos.";
  }
  return {
    ok: true,
    state,
    geminiConfigured: params.geminiConfigured,
    cloudAiConfigured: params.cloudAiConfigured,
    activeProvider: params.activeProvider,
    primaryModel: params.primaryModel,
    fallbackModel: params.fallbackModel,
    activeEngine: params.activeEngine,
    inCooldown,
    cooldownRemainingSec,
    lastCheckedAt: new Date(now).toISOString(),
    reasonCode,
    messagePt,
    messageEs,
    ...last ? {
      lastOutcome: {
        route: last.route,
        outcome: last.outcome,
        model: last.model,
        latencyMs: last.latencyMs,
        attempts: last.attempts,
        ...last.reason ? { reason: last.reason } : {},
        at: new Date(last.timestampMs).toISOString()
      }
    } : {},
    stats: {
      windowMinutes: Math.round(HEALTH_WINDOW_MS / 6e4),
      totalCalls: windowed.length,
      primarySuccesses,
      fallbackActivations,
      failures,
      consecutiveFailures: consecutiveFailureCount,
      avgLatencyMs: latencyCount > 0 ? Math.round(latencySum / latencyCount) : null
    }
  };
}

// server/geminiWrapper.ts
var DEFAULT_GEMINI_PRIMARY_MODEL = "gemini-4-hydrogen";
var DEFAULT_GEMINI_FALLBACK_MODEL = "gemini-3.5-flash-lite";
var MSG_AI_HIGH_DEMAND = "Rascunho estruturado pelas regras SERMIG/BCN enquanto a IA est\xE1 com alta demanda. Voc\xEA pode tentar novamente em instantes.";
var MSG_AI_FALLBACK_UNSTABLE = "Rascunho estruturado pelas regras SERMIG/BCN em modo de fallback devido \xE0 instabilidade tempor\xE1ria na IA. Voc\xEA pode tentar novamente em instantes.";
var MSG_AI_OTHER_ERROR = "N\xE3o foi poss\xEDvel gerar o rascunho agora. Seus dados foram mantidos.";
var MSG_AI_MISSING_KEY = "Rascunho estruturado pelas regras migrat\xF3rias SERMIG/BCN. Revise e edite livremente antes de aprovar.";
var MSG_AI_INVALID_KEY = "N\xE3o foi poss\xEDvel autenticar no servi\xE7o de IA. Revise os dados ou utilize o assistente de regras.";
var MSG_AI_MODEL_NOT_FOUND = "Modelo de IA indispon\xEDvel na configura\xE7\xE3o atual do servidor.";
var MSG_AI_BLOCKED = "Conte\xFAdo bloqueado pelos filtros de seguran\xE7a da IA. Ajuste o texto e tente novamente.";
var MSG_AI_BAD_REQUEST = "A solicita\xE7\xE3o de IA n\xE3o p\xF4de ser processada com os par\xE2metros enviados. Revise os dados e tente novamente.";
var MSG_AI_CONCURRENT_REQUEST = "J\xE1 existe uma solicita\xE7\xE3o de IA em andamento para sua conta. Aguarde a conclus\xE3o antes de tentar novamente.";
var API_KEY_PLACEHOLDERS = /* @__PURE__ */ new Set([
  "MY_GEMINI_API_KEY",
  "YOUR_GEMINI_API_KEY",
  "GEMINI_API_KEY",
  "REPLACE_ME",
  "CHANGEME",
  "UNDEFINED",
  "NULL"
]);
function normalizeGeminiApiKey(raw) {
  if (typeof raw !== "string") return "";
  const stripped = raw.trim().replace(/^(['"])(.*)\1$/, "$2").trim();
  if (!stripped || stripped.length < 10) return "";
  if (API_KEY_PLACEHOLDERS.has(stripped.toUpperCase())) return "";
  if (/^MY_[A-Z0-9_]+$/i.test(stripped) || /^YOUR_[A-Z0-9_]+$/i.test(stripped)) return "";
  return stripped;
}
function isValidGeminiApiKey(raw) {
  return Boolean(normalizeGeminiApiKey(raw));
}
function resolveGeminiApiKeyFromEnv(env = process.env) {
  const candidates = [
    env.GEMINI_API_KEY,
    env.GOOGLE_GENERATIVE_AI_API_KEY,
    env.GOOGLE_API_KEY,
    env.API_KEY
  ];
  for (const candidate of candidates) {
    const clean = normalizeGeminiApiKey(candidate);
    if (clean) return clean;
  }
  return "";
}
var DEFAULT_GROQ_MODEL = "llama-3.3-70b-versatile";
var DEFAULT_OPENROUTER_MODEL = "meta-llama/llama-3.3-70b-instruct:free";
function resolveAlternativeAiProvidersFromEnv(env = process.env) {
  const providers = [];
  const groqKey = normalizeGeminiApiKey(env.GROQ_API_KEY);
  if (groqKey) {
    const groqModel = (env.GROQ_MODEL || DEFAULT_GROQ_MODEL).trim() || DEFAULT_GROQ_MODEL;
    providers.push({
      id: "groq",
      label: "Groq (gratuito)",
      endpoint: "https://api.groq.com/openai/v1/chat/completions",
      apiKey: groqKey,
      model: groqModel
    });
  }
  const openRouterKey = normalizeGeminiApiKey(env.OPENROUTER_API_KEY);
  if (openRouterKey) {
    const openRouterModel = (env.OPENROUTER_MODEL || DEFAULT_OPENROUTER_MODEL).trim() || DEFAULT_OPENROUTER_MODEL;
    providers.push({
      id: "openrouter",
      label: "OpenRouter (gratuito)",
      endpoint: "https://openrouter.ai/api/v1/chat/completions",
      apiKey: openRouterKey,
      model: openRouterModel
    });
  }
  return providers;
}
function extractTextPromptFromContents(contents) {
  if (typeof contents === "string") {
    return { text: contents, hasBinaryAttachment: false };
  }
  if (contents && typeof contents === "object") {
    const obj = contents;
    if (Array.isArray(obj.parts)) {
      const texts = [];
      let hasBinaryAttachment = false;
      for (const part of obj.parts) {
        if (typeof part?.text === "string" && part.text.trim()) {
          texts.push(part.text.trim());
        }
        if (part?.inlineData) {
          hasBinaryAttachment = true;
        }
      }
      return { text: texts.join("\n\n"), hasBinaryAttachment };
    }
  }
  return { text: JSON.stringify(contents || ""), hasBinaryAttachment: false };
}
async function callOpenAiCompatibleProvider(params) {
  const { text, hasBinaryAttachment } = extractTextPromptFromContents(params.contents);
  if (!text || hasBinaryAttachment) {
    return { ok: false, reason: hasBinaryAttachment ? "binary_not_supported" : "empty_prompt" };
  }
  const schemaHint = describeResponseSchemaHint(params.responseSchema);
  const fullSystem = `${params.systemInstruction}
Responda EXCLUSIVAMENTE com um \xFAnico objeto JSON v\xE1lido em Portugu\xEAs (Brasil), sem markdown nem texto fora do JSON.${schemaHint}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.max(800, params.timeoutMs));
  const doFetch = params.fetchFn || fetch;
  try {
    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${params.provider.apiKey}`
    };
    if (params.provider.id === "openrouter") {
      headers["X-Title"] = "DM Integra Chile";
    }
    const resp = await doFetch(params.provider.endpoint, {
      method: "POST",
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        model: params.provider.model,
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: fullSystem },
          { role: "user", content: text }
        ]
      })
    });
    if (!resp.ok) {
      return { ok: false, reason: `${params.provider.id}_http_${resp.status}` };
    }
    const json = await resp.json();
    const rawContent = json?.choices?.[0]?.message?.content;
    if (typeof rawContent !== "string" || !rawContent.trim()) {
      return { ok: false, reason: `${params.provider.id}_empty_response` };
    }
    const fakeGeminiResp = {
      text: rawContent,
      candidates: [{ finishReason: "STOP" }]
    };
    const extracted = extractAndValidateJson(fakeGeminiResp, params.validateJson);
    if (!extracted.ok) {
      return { ok: false, reason: `${params.provider.id}_invalid_json` };
    }
    return { ok: true, data: extracted.data };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, reason: msg.toLowerCase().includes("abort") ? `${params.provider.id}_timeout` : `${params.provider.id}_network` };
  } finally {
    clearTimeout(timer);
  }
}
var RETIRED_GEMINI_MODEL_RE = /^gemini-(?:1(?:\.\d+)?|2(?:\.\d+)?|3\.1-flash-lite$|pro|pro-vision)(?:-|$)/i;
function resolveGeminiModelFromEnv(raw, defaultModel) {
  if (typeof raw !== "string") return defaultModel;
  const cleaned = raw.trim().replace(/^(['"])(.*)\1$/, "$2").trim().replace(/^models\//i, "");
  if (!cleaned) return defaultModel;
  if (/^\d+$/.test(cleaned) || /^(true|false|null|undefined|none)$/i.test(cleaned) || !/^[a-zA-Z][a-zA-Z0-9._-]{2,79}$/.test(cleaned) || /^MY_/i.test(cleaned) || RETIRED_GEMINI_MODEL_RE.test(cleaned)) {
    return defaultModel;
  }
  return cleaned;
}
function getEffectiveRuntimeConfig(runtime, isVercelEnv = Boolean(process.env.VERCEL), hasExplicitOverride = false) {
  if (isVercelEnv && !hasExplicitOverride) {
    return {
      ...runtime,
      timeoutMs: Math.min(runtime.timeoutMs, 22e3),
      maxAttempts: Math.min(runtime.maxAttempts, 2),
      fallbackAttempts: Math.min(runtime.fallbackAttempts, 2),
      baseDelayMs: Math.min(runtime.baseDelayMs, 500),
      maxWallClockMs: Math.min(runtime.maxWallClockMs ?? 48e3, 48e3)
    };
  }
  return {
    ...runtime,
    maxWallClockMs: runtime.maxWallClockMs ?? (isVercelEnv ? 48e3 : 18e4)
  };
}
function formatFatalAiErrorMessage(fatal) {
  if (fatal.kind === "config_missing") return MSG_AI_MISSING_KEY;
  if (fatal.kind === "blocked") return MSG_AI_BLOCKED;
  if (fatal.statusCode === 401 || fatal.statusCode === 403 || fatal.safeReason === "auth_api_error" || fatal.safeReason === "definitive_api_error") {
    return MSG_AI_INVALID_KEY;
  }
  if (fatal.statusCode === 404) return MSG_AI_MODEL_NOT_FOUND;
  if (fatal.statusCode === 400) return MSG_AI_BAD_REQUEST;
  return MSG_AI_OTHER_ERROR;
}
function resolveBoundedIntEnv(raw, defaultValue, min, max, envName) {
  if (raw === void 0 || raw === null) return defaultValue;
  const trimmed = String(raw).trim().replace(/^(['"])(.*)\1$/, "$2").trim();
  if (!trimmed) return defaultValue;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed < min || parsed > max) {
    return defaultValue;
  }
  return parsed;
}
function getGeminiRuntimeConfig() {
  const apiKey = resolveGeminiApiKeyFromEnv();
  const primaryModel = resolveGeminiModelFromEnv(process.env.GEMINI_MODEL_PRIMARY, DEFAULT_GEMINI_PRIMARY_MODEL);
  const fallbackModel = resolveGeminiModelFromEnv(process.env.GEMINI_MODEL_FALLBACK, DEFAULT_GEMINI_FALLBACK_MODEL);
  const timeoutMs = resolveBoundedIntEnv(process.env.GEMINI_TIMEOUT_MS, 25e3, 1e3, 12e4, "GEMINI_TIMEOUT_MS");
  const maxAttempts = resolveBoundedIntEnv(process.env.GEMINI_MAX_ATTEMPTS, 2, 1, 6, "GEMINI_MAX_ATTEMPTS");
  const fallbackAttempts = resolveBoundedIntEnv(process.env.GEMINI_FALLBACK_ATTEMPTS, 2, 1, 4, "GEMINI_FALLBACK_ATTEMPTS");
  const baseDelayMs = resolveBoundedIntEnv(process.env.GEMINI_RETRY_BASE_MS, 700, 0, 15e3, "GEMINI_RETRY_BASE_MS");
  return {
    apiKey,
    primaryModel,
    fallbackModel,
    timeoutMs,
    maxAttempts,
    fallbackAttempts,
    baseDelayMs
  };
}
var activeUserCalls = /* @__PURE__ */ new Map();
var STALE_LOCK_MS = 90 * 1e3;
function lockKey(uid, route) {
  return `${uid}::${route}`;
}
function acquireUserAiLock(uid, route) {
  const now = Date.now();
  const key = lockKey(uid, route);
  const existing = activeUserCalls.get(key);
  if (existing && now - existing.startedAt < STALE_LOCK_MS) {
    return false;
  }
  activeUserCalls.set(key, { uid, route, startedAt: now });
  return true;
}
function releaseUserAiLock(uid, route) {
  if (route) {
    activeUserCalls.delete(lockKey(uid, route));
    return;
  }
  const prefix = `${uid}::`;
  for (const key of activeUserCalls.keys()) {
    if (key.startsWith(prefix)) {
      activeUserCalls.delete(key);
    }
  }
}
function readHeaderValue(headers, name) {
  if (!headers || typeof headers !== "object") return void 0;
  const h = headers;
  if (typeof h.get === "function") {
    const val = h.get(name) || h.get(name.toLowerCase());
    if (val) return val;
  }
  const lower = name.toLowerCase();
  for (const [k, v] of Object.entries(h)) {
    if (k.toLowerCase() === lower && typeof v === "string") return v;
  }
  return void 0;
}
function parseRetryAfterMs(raw) {
  if (!raw) return void 0;
  const trimmed = raw.trim();
  if (!trimmed) return void 0;
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const secs = Number(trimmed);
    return Number.isFinite(secs) && secs > 0 ? Math.min(3e4, Math.round(secs * 1e3)) : void 0;
  }
  const dateMs = Date.parse(trimmed);
  if (!Number.isNaN(dateMs)) {
    const delta = dateMs - Date.now();
    return delta > 0 ? Math.min(3e4, delta) : void 0;
  }
  return void 0;
}
function classifyGeminiError(err) {
  if (!err) {
    return { kind: "temporary", isHighDemand: false, retryable: true, safeReason: "unknown_error" };
  }
  const obj = typeof err === "object" ? err : {};
  const msg = err instanceof Error ? err.message : typeof err === "string" ? err : JSON.stringify(obj);
  const lower = msg.toLowerCase();
  if (lower.includes("config_missing") || lower.includes("gemini_api_key n\xE3o configurada")) {
    return { statusCode: 503, kind: "config_missing", isHighDemand: false, retryable: false, safeReason: "missing_api_key" };
  }
  if (lower.includes("malformed_json")) {
    return { kind: "malformed_json", isHighDemand: false, retryable: false, safeReason: "malformed_json" };
  }
  if (lower.includes("safety") || lower.includes("prohibited_content") || lower.includes("blocklist") || lower.includes("recitation") || lower.includes("response_blocked") || lower.includes("blocked")) {
    return { statusCode: 400, kind: "blocked", isHighDemand: false, retryable: false, safeReason: "response_blocked" };
  }
  if (lower.includes("timeout") || lower.includes("timed out") || obj.name === "AbortError" || obj.name === "TimeoutError") {
    return { statusCode: 504, kind: "timeout", isHighDemand: true, retryable: true, safeReason: "timeout" };
  }
  let statusCode;
  if (typeof obj.status === "number") statusCode = obj.status;
  else if (typeof obj.statusCode === "number") statusCode = obj.statusCode;
  else if (typeof obj.code === "number") statusCode = obj.code;
  if (!statusCode) {
    const codeMatch = msg.match(/"code"\s*:\s*(\d{3})\b|\b(503|429|500|502|504|400|401|403|404)\b/);
    if (codeMatch) {
      statusCode = Number(codeMatch[1] || codeMatch[2]);
    }
  }
  const respObj = obj.response && typeof obj.response === "object" ? obj.response : {};
  const retryAfterHeader = readHeaderValue(obj.headers, "retry-after") || readHeaderValue(respObj.headers, "retry-after");
  const retryAfterMs = parseRetryAfterMs(retryAfterHeader);
  if (statusCode === 400 || statusCode === 401 || statusCode === 403 || statusCode === 404) {
    return {
      statusCode,
      kind: "definitive",
      isHighDemand: false,
      retryable: false,
      safeReason: `http_${statusCode}`
    };
  }
  if (lower.includes("api_key_invalid") || lower.includes("permission_denied") || lower.includes("unauthenticated")) {
    return {
      statusCode: statusCode || 401,
      kind: "definitive",
      isHighDemand: false,
      retryable: false,
      safeReason: "auth_api_error"
    };
  }
  if (lower.includes("invalid_argument")) {
    return {
      statusCode: statusCode || 400,
      kind: "definitive",
      isHighDemand: false,
      retryable: false,
      safeReason: "http_400_invalid_argument"
    };
  }
  if (statusCode === 503 || statusCode === 429 || lower.includes("unavailable") || lower.includes("resource_exhausted") || lower.includes("high demand") || lower.includes("overloaded")) {
    return {
      statusCode: statusCode || 503,
      kind: "temporary",
      isHighDemand: true,
      retryable: true,
      retryAfterMs,
      safeReason: `http_${statusCode || 503}_high_demand`
    };
  }
  if (statusCode === 500 || statusCode === 502 || statusCode === 504 || lower.includes("econnreset") || lower.includes("etimedout") || lower.includes("econnrefused") || lower.includes("enotfound") || lower.includes("fetch failed") || lower.includes("network")) {
    return {
      statusCode: statusCode || 500,
      kind: "temporary",
      isHighDemand: false,
      retryable: true,
      retryAfterMs,
      safeReason: `transient_${statusCode || "network"}`
    };
  }
  return {
    statusCode,
    kind: "temporary",
    isHighDemand: false,
    retryable: true,
    retryAfterMs,
    safeReason: "transient_unknown"
  };
}
function computeRetryDelayMs(attemptIndex, baseDelayMs, retryAfterMs, rng = Math.random) {
  return computeExponentialBackoffMs({
    attempt: attemptIndex,
    baseDelayMs,
    maxDelayMs: 3e4,
    retryAfterMs,
    rng
  });
}
function extractAndValidateJson(response, validateJson) {
  const firstCandidate = response.candidates?.[0];
  const finishReason = firstCandidate?.finishReason ? String(firstCandidate.finishReason).toUpperCase() : "";
  if (finishReason === "SAFETY" || finishReason === "RECITATION" || finishReason === "PROHIBITED_CONTENT" || finishReason === "BLOCKLIST" || finishReason === "SPII") {
    return { ok: false, blocked: true };
  }
  const rawText = (response.text || "").trim();
  if (!rawText) {
    return { ok: false };
  }
  const cleaned = rawText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  const tryParseObject = (candidate) => {
    try {
      const parsed = JSON.parse(candidate);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
      return parsed;
    } catch {
      return null;
    }
  };
  let obj = tryParseObject(cleaned);
  if (!obj) {
    const fencedMatches = Array.from(rawText.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi));
    for (const match of fencedMatches) {
      const candidate = (match[1] || "").trim();
      if (!candidate) continue;
      obj = tryParseObject(candidate);
      if (obj) break;
    }
  }
  if (!obj) {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      obj = tryParseObject(cleaned.slice(firstBrace, lastBrace + 1));
    }
  }
  if (!obj) {
    return { ok: false };
  }
  if (validateJson) {
    const validated = validateJson(obj);
    if (!validated) return { ok: false };
    return { ok: true, data: validated };
  }
  return { ok: true, data: obj };
}
function describeResponseSchemaHint(responseSchema) {
  const props = responseSchema?.properties;
  if (!props || typeof props !== "object") return "";
  const entries = Object.entries(props).map(([k, v]) => `"${k}" (${String(v?.type || "STRING").toLowerCase()})`);
  return entries.length > 0 ? ` Campos JSON obrigat\xF3rios: ${entries.join(", ")}.` : "";
}
function defaultSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
async function runSingleAttemptWithTimeout(generateFn, args, timeoutMs, logCtx) {
  const controller = new AbortController();
  let timer;
  let settled = false;
  try {
    const timeoutPromise = new Promise((_resolve, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new Error(`Timeout after ${timeoutMs}ms`));
      }, timeoutMs);
    });
    const callPromise = generateFn({
      ...args,
      config: {
        ...args.config,
        abortSignal: controller.signal
      }
    });
    callPromise.catch((lateErr) => {
      if (settled && logCtx) {
        logAiLifecycleEvent({
          traceId: logCtx.traceId,
          route: logCtx.route,
          phase: "late_promise_rejection",
          level: "warn",
          model: logCtx.model,
          reason: "late_rejection_after_timeout",
          detail: lateErr,
          silentConsole: logCtx.silentConsole
        });
      }
    });
    const res = await Promise.race([callPromise, timeoutPromise]);
    settled = true;
    return res;
  } catch (err) {
    settled = true;
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
  }
}
var LIVE_PRIMARY_HIGH_DEMAND_COOLDOWN_MS = 25e3;
var liveModelCooldownUntil = /* @__PURE__ */ new Map();
function getLivePrimaryCooldownUntil(model) {
  return liveModelCooldownUntil.get(model) ?? 0;
}
async function chamarGemini(params) {
  const isLiveExecution = !params.generateFn && !params.configOverride;
  const shouldRecordTelemetry = params.recordTelemetry ?? isLiveExecution;
  const silentConsole = !isLiveExecution;
  const traceId = createAiTraceId();
  const baseRuntime = { ...getGeminiRuntimeConfig(), ...params.configOverride || {} };
  const runtime = getEffectiveRuntimeConfig(
    baseRuntime,
    Boolean(process.env.VERCEL),
    Boolean(params.configOverride && !params.configOverride.maxWallClockMs)
  );
  const startedAtMs = Date.now();
  const sleep = params.sleepFn || defaultSleep;
  const rng = params.rngFn || Math.random;
  logAiLifecycleEvent({
    traceId,
    route: params.route,
    phase: "request_start",
    level: "info",
    model: runtime.primaryModel,
    detail: `backup=${runtime.fallbackModel} timeoutMs=${runtime.timeoutMs} maxAttempts=${runtime.maxAttempts} wallClockMs=${runtime.maxWallClockMs}`,
    silentConsole
  });
  const recordOutcome = (outcome, model, attempts, statusCode, reason) => {
    if (!shouldRecordTelemetry) return;
    recordAiCallOutcome({
      route: params.route,
      traceId,
      outcome,
      model,
      latencyMs: Date.now() - startedAtMs,
      attempts,
      statusCode,
      reason
    });
  };
  const alternativeProviders = params.alternativeProviders !== void 0 ? params.alternativeProviders : resolveAlternativeAiProvidersFromEnv();
  const tryAlternativeProviders = async (tier) => {
    for (const provider of alternativeProviders) {
      const remainingMs = runtime.maxWallClockMs - (Date.now() - startedAtMs);
      if (remainingMs < 1200) break;
      const altStart = Date.now();
      params.onProgress?.({
        attempt: 1,
        maxAttempts: 1,
        modelTier: tier,
        message: `Consultando IA alternativa (${provider.label})\u2026`
      });
      const altRes = await callOpenAiCompatibleProvider({
        provider,
        systemInstruction: params.systemInstruction,
        responseSchema: params.responseSchema,
        contents: params.contents,
        validateJson: params.validateJson,
        timeoutMs: Math.min(runtime.timeoutMs, Math.max(1200, remainingMs - 400)),
        fetchFn: params.altFetchFn
      });
      if (altRes.ok) {
        const modelLabel = `${provider.id}/${provider.model}`;
        logAiLifecycleEvent({
          traceId,
          route: params.route,
          phase: "attempt_success",
          level: "info",
          model: modelLabel,
          tier,
          attempt: 1,
          maxAttempts: 1,
          latencyMs: Date.now() - altStart,
          reason: `ok_${provider.id}`,
          silentConsole
        });
        recordOutcome("alt_provider_success", modelLabel, 1, 200, `ok_${provider.id}`);
        return {
          ok: true,
          statusCode: 200,
          traceId,
          payload: {
            ...altRes.data,
            fallback: false,
            origem: tier,
            origemLabel: `Rascunho gerado por IA (${provider.label})`,
            modeloUsado: modelLabel,
            tentativas: 1,
            traceId
          },
          audit: {
            rota: params.route,
            modeloTipo: tier,
            modeloNome: modelLabel,
            tentativas: 1,
            resultado: "sucesso",
            statusMotivo: `ok_${provider.id}`
          }
        };
      }
      logAiLifecycleEvent({
        traceId,
        route: params.route,
        phase: "attempt_error",
        level: "warn",
        model: `${provider.id}/${provider.model}`,
        tier,
        latencyMs: Date.now() - altStart,
        reason: altRes.reason,
        silentConsole
      });
    }
    return null;
  };
  let generateFn = params.generateFn;
  if (!generateFn) {
    const cleanApiKey = normalizeGeminiApiKey(runtime.apiKey);
    if (!cleanApiKey) {
      if (alternativeProviders.length > 0) {
        const altSuccess = await tryAlternativeProviders("principal");
        if (altSuccess) return altSuccess;
      }
      const fb = await params.buildFallback();
      logAiLifecycleEvent({
        traceId,
        route: params.route,
        phase: "fallback_rules",
        level: "warn",
        model: "regras",
        tier: "regras",
        latencyMs: Date.now() - startedAtMs,
        reason: "missing_api_key",
        silentConsole
      });
      recordOutcome("fallback_rules", "regras", 0, 200, "missing_api_key");
      return {
        ok: true,
        statusCode: 200,
        traceId,
        payload: {
          ...fb,
          fallback: true,
          modoGratuitoLocal: true,
          origem: "regras",
          origemLabel: AI_FALLBACK_LABEL,
          modeloUsado: "regras",
          tentativas: 0,
          traceId,
          mensagemUsuario: MSG_AI_MISSING_KEY
        },
        audit: {
          rota: params.route,
          modeloTipo: "regras",
          modeloNome: "regras",
          tentativas: 0,
          resultado: "fallback_regras",
          statusMotivo: "missing_api_key"
        }
      };
    }
    const ai = new GoogleGenAI({
      apiKey: cleanApiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } }
    });
    generateFn = (args) => ai.models.generateContent({
      model: args.model,
      contents: args.contents,
      config: args.config
    });
  }
  let totalAttempts = 0;
  let lastError = null;
  let sawMalformedJson = false;
  const hasDistinctBackupModel = Boolean(runtime.fallbackModel && runtime.fallbackModel !== runtime.primaryModel);
  const tryModelPhase = async (modelName, tier, maxTries) => {
    let malformedRetriesLeft = 1;
    let omitThinkingConfig = false;
    let retriedWithoutThinking = false;
    const hasSearchTools = Boolean(params.tools && params.tools.length > 0);
    const primaryLiveTimeoutCap = hasSearchTools ? 26e3 : 2e4;
    const effectiveAttemptTimeoutCap = isLiveExecution && tier === "principal" && hasDistinctBackupModel ? Math.min(Math.max(runtime.timeoutMs, hasSearchTools ? 26e3 : runtime.timeoutMs), primaryLiveTimeoutCap) : runtime.timeoutMs;
    for (let attempt = 1; attempt <= maxTries; attempt++) {
      const remainingBudgetMs = runtime.maxWallClockMs - (Date.now() - startedAtMs);
      if (attempt > 1 && remainingBudgetMs < 2500) {
        lastError = lastError || {
          statusCode: 504,
          kind: "timeout",
          isHighDemand: true,
          retryable: true,
          safeReason: "wall_clock_budget_exhausted"
        };
        logAiLifecycleEvent({
          traceId,
          route: params.route,
          phase: "attempt_error",
          level: "warn",
          model: modelName,
          tier,
          attempt,
          maxAttempts: maxTries,
          latencyMs: Date.now() - startedAtMs,
          reason: "wall_clock_budget_exhausted",
          silentConsole
        });
        break;
      }
      totalAttempts += 1;
      params.onProgress?.({
        attempt,
        maxAttempts: maxTries,
        modelTier: tier,
        message: tier === "principal" ? attempt === 1 ? `Consultando IA (tentativa 1 de ${maxTries})\u2026` : `Tentativa ${attempt} de ${maxTries}\u2026` : `Tentando modelo reserva (${attempt} de ${maxTries})\u2026`
      });
      const attemptStartedAt = Date.now();
      logAiLifecycleEvent({
        traceId,
        route: params.route,
        phase: "attempt_start",
        level: "info",
        model: modelName,
        tier,
        attempt,
        maxAttempts: maxTries,
        silentConsole
      });
      try {
        const hasTools = Boolean(params.tools && params.tools.length > 0);
        const schemaHint = hasTools ? describeResponseSchemaHint(params.responseSchema) : "";
        const isGemini4 = /^gemini-4-/i.test(modelName);
        const includeThinking = isGemini4 && !omitThinkingConfig;
        const geminiThinkingLevel = ThinkingLevel.LOW;
        const requestConfig = hasTools ? {
          // When search grounding tools are active, omit responseMimeType/responseSchema to prevent 400 INVALID_ARGUMENT
          systemInstruction: `${params.systemInstruction}
Responda EXCLUSIVAMENTE com um \xFAnico objeto JSON v\xE1lido (sem markdown ou texto fora do JSON) seguindo exatamente o esquema solicitado.${schemaHint}`,
          tools: params.tools,
          ...includeThinking ? { thinkingConfig: { thinkingLevel: geminiThinkingLevel } } : {}
        } : {
          systemInstruction: params.systemInstruction,
          responseMimeType: "application/json",
          responseSchema: params.responseSchema,
          ...includeThinking ? { thinkingConfig: { thinkingLevel: geminiThinkingLevel } } : {}
        };
        const attemptTimeoutMs = Math.max(
          20,
          Math.min(effectiveAttemptTimeoutCap, Math.max(20, remainingBudgetMs - 1e3))
        );
        const resp = await runSingleAttemptWithTimeout(
          generateFn,
          {
            model: modelName,
            contents: params.contents,
            config: requestConfig
          },
          runtime.timeoutMs <= 200 ? runtime.timeoutMs : attemptTimeoutMs,
          { traceId, route: params.route, model: modelName, silentConsole }
        );
        const attachGrounding = (data) => {
          const chunks = resp.candidates?.[0]?.groundingMetadata?.groundingChunks;
          if (!Array.isArray(chunks) || chunks.length === 0) return data;
          const fontesOnline = chunks.map((c) => ({
            titulo: typeof c?.web?.title === "string" && c.web.title.trim() ? c.web.title.trim() : "Fonte oficial",
            url: typeof c?.web?.uri === "string" ? c.web.uri.trim() : ""
          })).filter((x) => Boolean(x.url)).slice(0, 8);
          if (fontesOnline.length === 0) return data;
          return { ...data, fontesOnline };
        };
        const parsed = extractAndValidateJson(resp, params.validateJson);
        if (parsed.ok) {
          logAiLifecycleEvent({
            traceId,
            route: params.route,
            phase: "attempt_success",
            level: "info",
            model: modelName,
            tier,
            attempt,
            maxAttempts: maxTries,
            latencyMs: Date.now() - attemptStartedAt,
            reason: "ok",
            silentConsole
          });
          return { matched: attachGrounding(parsed.data) };
        }
        if (parsed.blocked) {
          logAiLifecycleEvent({
            traceId,
            route: params.route,
            phase: "attempt_error",
            level: "warn",
            model: modelName,
            tier,
            attempt,
            maxAttempts: maxTries,
            latencyMs: Date.now() - attemptStartedAt,
            statusCode: 400,
            reason: "response_blocked",
            silentConsole
          });
          return {
            fatal: {
              statusCode: 400,
              kind: "blocked",
              isHighDemand: false,
              retryable: false,
              safeReason: "response_blocked"
            }
          };
        }
        sawMalformedJson = true;
        const retryRemainingMs = runtime.maxWallClockMs - (Date.now() - startedAtMs);
        if (malformedRetriesLeft > 0 && (runtime.timeoutMs <= 200 || retryRemainingMs >= 1500)) {
          malformedRetriesLeft -= 1;
          totalAttempts += 1;
          logAiLifecycleEvent({
            traceId,
            route: params.route,
            phase: "malformed_json_retry",
            level: "warn",
            model: modelName,
            tier,
            attempt,
            maxAttempts: maxTries,
            latencyMs: Date.now() - attemptStartedAt,
            reason: "malformed_json",
            silentConsole
          });
          params.onProgress?.({
            attempt,
            maxAttempts: maxTries,
            modelTier: tier,
            message: "Resposta JSON incompleta \u2014 repetindo uma vez\u2026"
          });
          const retryTimeoutMs = runtime.timeoutMs <= 200 ? runtime.timeoutMs : Math.max(20, Math.min(effectiveAttemptTimeoutCap, Math.max(20, retryRemainingMs - 1e3)));
          const retryResp = await runSingleAttemptWithTimeout(
            generateFn,
            {
              model: modelName,
              contents: params.contents,
              config: requestConfig
            },
            retryTimeoutMs,
            { traceId, route: params.route, model: modelName, silentConsole }
          );
          const second = extractAndValidateJson(retryResp, params.validateJson);
          if (second.ok) {
            logAiLifecycleEvent({
              traceId,
              route: params.route,
              phase: "attempt_success",
              level: "info",
              model: modelName,
              tier,
              attempt,
              maxAttempts: maxTries,
              latencyMs: Date.now() - attemptStartedAt,
              reason: "ok_after_malformed_retry",
              silentConsole
            });
            const retryChunks = retryResp.candidates?.[0]?.groundingMetadata?.groundingChunks;
            if (Array.isArray(retryChunks) && retryChunks.length > 0) {
              const fontesOnline = retryChunks.map((c) => ({
                titulo: typeof c?.web?.title === "string" && c.web.title.trim() ? c.web.title.trim() : "Fonte oficial",
                url: typeof c?.web?.uri === "string" ? c.web.uri.trim() : ""
              })).filter((x) => Boolean(x.url)).slice(0, 8);
              if (fontesOnline.length > 0) {
                return { matched: { ...second.data, fontesOnline } };
              }
            }
            return { matched: second.data };
          }
          if (second.blocked) {
            return {
              fatal: {
                statusCode: 400,
                kind: "blocked",
                isHighDemand: false,
                retryable: false,
                safeReason: "response_blocked"
              }
            };
          }
        }
        lastError = {
          kind: "malformed_json",
          isHighDemand: false,
          retryable: false,
          safeReason: "malformed_json_after_retry"
        };
        logAiLifecycleEvent({
          traceId,
          route: params.route,
          phase: "attempt_error",
          level: "warn",
          model: modelName,
          tier,
          attempt,
          maxAttempts: maxTries,
          latencyMs: Date.now() - attemptStartedAt,
          reason: "malformed_json_after_retry",
          silentConsole
        });
        return {};
      } catch (err) {
        const classified = classifyGeminiError(err);
        lastError = classified;
        logAiLifecycleEvent({
          traceId,
          route: params.route,
          phase: "attempt_error",
          level: "error",
          model: modelName,
          tier,
          attempt,
          maxAttempts: maxTries,
          latencyMs: Date.now() - attemptStartedAt,
          statusCode: classified.statusCode,
          reason: classified.safeReason,
          detail: redactSensitiveAiText(err, 180),
          silentConsole
        });
        if (isLiveExecution && /^gemini-4-/i.test(modelName) && classified.statusCode === 400 && !retriedWithoutThinking) {
          omitThinkingConfig = true;
          retriedWithoutThinking = true;
          logAiLifecycleEvent({
            traceId,
            route: params.route,
            phase: "thinking_config_retry",
            level: "warn",
            model: modelName,
            tier,
            attempt,
            maxAttempts: maxTries,
            statusCode: 400,
            reason: "retry_without_thinking_config",
            silentConsole
          });
          attempt -= 1;
          continue;
        }
        if (!classified.retryable) {
          return { fatal: classified };
        }
        if (isLiveExecution && tier === "principal" && hasDistinctBackupModel && (classified.isHighDemand || classified.kind === "timeout")) {
          if (classified.isHighDemand) {
            liveModelCooldownUntil.set(modelName, Date.now() + LIVE_PRIMARY_HIGH_DEMAND_COOLDOWN_MS);
          }
          logAiLifecycleEvent({
            traceId,
            route: params.route,
            phase: "model_failover",
            level: "warn",
            model: modelName,
            tier,
            attempt,
            maxAttempts: maxTries,
            latencyMs: Date.now() - startedAtMs,
            statusCode: classified.statusCode,
            reason: classified.safeReason,
            detail: `failover_to=${runtime.fallbackModel}`,
            silentConsole
          });
          break;
        }
        if (attempt < maxTries) {
          const delayMs = computeRetryDelayMs(attempt, runtime.baseDelayMs, classified.retryAfterMs, rng);
          const remainingAfter = runtime.maxWallClockMs - (Date.now() - startedAtMs);
          if (remainingAfter - delayMs < 2500 && runtime.maxWallClockMs < 1e5) {
            break;
          }
          logAiLifecycleEvent({
            traceId,
            route: params.route,
            phase: "retry_backoff",
            level: "warn",
            model: modelName,
            tier,
            attempt: attempt + 1,
            maxAttempts: maxTries,
            delayMs,
            statusCode: classified.statusCode,
            reason: classified.safeReason,
            silentConsole
          });
          params.onProgress?.({
            attempt: attempt + 1,
            maxAttempts: maxTries,
            modelTier: tier,
            message: `Tentativa ${attempt + 1} de ${maxTries}\u2026`
          });
          await sleep(delayMs);
        }
      }
    }
    return {};
  };
  let effectivePrimaryModel = runtime.primaryModel;
  const primaryInLiveCooldown = isLiveExecution && hasDistinctBackupModel && (liveModelCooldownUntil.get(effectivePrimaryModel) ?? 0) > Date.now();
  let primaryOutcome = {};
  if (!primaryInLiveCooldown) {
    primaryOutcome = await tryModelPhase(effectivePrimaryModel, "principal", runtime.maxAttempts);
    if (primaryOutcome.fatal?.statusCode === 404 && effectivePrimaryModel !== DEFAULT_GEMINI_PRIMARY_MODEL) {
      logAiLifecycleEvent({
        traceId,
        route: params.route,
        phase: "model_failover",
        level: "warn",
        model: effectivePrimaryModel,
        tier: "principal",
        statusCode: 404,
        reason: "configured_model_not_found",
        detail: `switching_to=${DEFAULT_GEMINI_PRIMARY_MODEL}`,
        silentConsole
      });
      effectivePrimaryModel = DEFAULT_GEMINI_PRIMARY_MODEL;
      primaryOutcome = await tryModelPhase(effectivePrimaryModel, "principal", runtime.maxAttempts);
    }
  } else {
    logAiLifecycleEvent({
      traceId,
      route: params.route,
      phase: "model_failover",
      level: "warn",
      model: effectivePrimaryModel,
      tier: "principal",
      reason: "primary_in_cooldown",
      detail: `routing_directly_to=${runtime.fallbackModel}`,
      silentConsole
    });
  }
  if (primaryOutcome.matched) {
    liveModelCooldownUntil.delete(effectivePrimaryModel);
    recordOutcome("primary_success", effectivePrimaryModel, totalAttempts, 200, "ok");
    return {
      ok: true,
      statusCode: 200,
      traceId,
      payload: {
        ...primaryOutcome.matched,
        fallback: false,
        origem: "principal",
        origemLabel: "Rascunho gerado por IA (modelo principal)",
        modeloUsado: effectivePrimaryModel,
        tentativas: totalAttempts,
        traceId
      },
      audit: {
        rota: params.route,
        modeloTipo: "principal",
        modeloNome: effectivePrimaryModel,
        tentativas: totalAttempts,
        resultado: "sucesso",
        statusMotivo: "ok"
      }
    };
  }
  const isPreviewModelPermissionIssue = Boolean(
    isLiveExecution && hasDistinctBackupModel && /^gemini-4-/i.test(effectivePrimaryModel) && primaryOutcome.fatal?.statusCode === 403
  );
  const isPrimaryAuthOrBlockFatal = Boolean(
    primaryOutcome.fatal && !isPreviewModelPermissionIssue && (primaryOutcome.fatal.kind === "blocked" || primaryOutcome.fatal.statusCode === 401 || primaryOutcome.fatal.statusCode === 403 || primaryOutcome.fatal.safeReason === "auth_api_error")
  );
  if (primaryOutcome.fatal && primaryOutcome.fatal.statusCode !== 404 && (!isLiveExecution || !hasDistinctBackupModel || isPrimaryAuthOrBlockFatal)) {
    logAiLifecycleEvent({
      traceId,
      route: params.route,
      phase: "request_failed",
      level: "error",
      model: effectivePrimaryModel,
      tier: "principal",
      latencyMs: Date.now() - startedAtMs,
      statusCode: primaryOutcome.fatal.statusCode || 400,
      reason: primaryOutcome.fatal.safeReason,
      silentConsole
    });
    recordOutcome(
      "error",
      effectivePrimaryModel,
      totalAttempts,
      primaryOutcome.fatal.statusCode || 400,
      primaryOutcome.fatal.safeReason
    );
    return {
      ok: false,
      statusCode: primaryOutcome.fatal.statusCode || 400,
      traceId,
      errorMessage: formatFatalAiErrorMessage(primaryOutcome.fatal),
      audit: {
        rota: params.route,
        modeloTipo: "principal",
        modeloNome: effectivePrimaryModel,
        tentativas: totalAttempts,
        resultado: "erro_definitivo",
        statusMotivo: primaryOutcome.fatal.safeReason
      }
    };
  }
  const remainingBeforeBackup = runtime.maxWallClockMs - (Date.now() - startedAtMs);
  if (runtime.fallbackModel && runtime.fallbackModel !== effectivePrimaryModel && (!sawMalformedJson || isLiveExecution) && remainingBeforeBackup >= 2500) {
    const backupOutcome = await tryModelPhase(runtime.fallbackModel, "reserva", runtime.fallbackAttempts);
    if (backupOutcome.matched) {
      recordOutcome("backup_success", runtime.fallbackModel, totalAttempts, 200, "ok_reserva");
      return {
        ok: true,
        statusCode: 200,
        traceId,
        payload: {
          ...backupOutcome.matched,
          fallback: false,
          origem: "reserva",
          origemLabel: "Rascunho gerado por IA (modelo reserva)",
          modeloUsado: runtime.fallbackModel,
          tentativas: totalAttempts,
          traceId
        },
        audit: {
          rota: params.route,
          modeloTipo: "reserva",
          modeloNome: runtime.fallbackModel,
          tentativas: totalAttempts,
          resultado: "sucesso",
          statusMotivo: "ok_reserva"
        }
      };
    }
    if (backupOutcome.fatal) {
      const canGracefullyDegradeLive = isLiveExecution && backupOutcome.fatal.kind !== "blocked" && (backupOutcome.fatal.statusCode === 404 || backupOutcome.fatal.statusCode === 400);
      if (!canGracefullyDegradeLive) {
        logAiLifecycleEvent({
          traceId,
          route: params.route,
          phase: "request_failed",
          level: "error",
          model: runtime.fallbackModel,
          tier: "reserva",
          latencyMs: Date.now() - startedAtMs,
          statusCode: backupOutcome.fatal.statusCode || 400,
          reason: backupOutcome.fatal.safeReason,
          silentConsole
        });
        recordOutcome(
          "error",
          runtime.fallbackModel,
          totalAttempts,
          backupOutcome.fatal.statusCode || 400,
          backupOutcome.fatal.safeReason
        );
        return {
          ok: false,
          statusCode: backupOutcome.fatal.statusCode || 400,
          traceId,
          errorMessage: formatFatalAiErrorMessage(backupOutcome.fatal),
          audit: {
            rota: params.route,
            modeloTipo: "reserva",
            modeloNome: runtime.fallbackModel,
            tentativas: totalAttempts,
            resultado: "erro_definitivo",
            statusMotivo: backupOutcome.fatal.safeReason
          }
        };
      }
      lastError = backupOutcome.fatal;
    }
  } else if (primaryOutcome.fatal) {
    const canGracefullyDegradeLive = isLiveExecution && primaryOutcome.fatal.kind !== "blocked" && primaryOutcome.fatal.statusCode === 404;
    if (!canGracefullyDegradeLive) {
      logAiLifecycleEvent({
        traceId,
        route: params.route,
        phase: "request_failed",
        level: "error",
        model: effectivePrimaryModel,
        tier: "principal",
        latencyMs: Date.now() - startedAtMs,
        statusCode: primaryOutcome.fatal.statusCode || 400,
        reason: primaryOutcome.fatal.safeReason,
        silentConsole
      });
      recordOutcome(
        "error",
        effectivePrimaryModel,
        totalAttempts,
        primaryOutcome.fatal.statusCode || 400,
        primaryOutcome.fatal.safeReason
      );
      return {
        ok: false,
        statusCode: primaryOutcome.fatal.statusCode || 400,
        traceId,
        errorMessage: formatFatalAiErrorMessage(primaryOutcome.fatal),
        audit: {
          rota: params.route,
          modeloTipo: "principal",
          modeloNome: effectivePrimaryModel,
          tentativas: totalAttempts,
          resultado: "erro_definitivo",
          statusMotivo: primaryOutcome.fatal.safeReason
        }
      };
    }
    lastError = primaryOutcome.fatal;
  }
  if (alternativeProviders.length > 0) {
    const altFailover = await tryAlternativeProviders("reserva");
    if (altFailover) {
      altFailover.payload.tentativas = totalAttempts + 1;
      altFailover.audit.tentativas = totalAttempts + 1;
      return altFailover;
    }
  }
  const fallbackDraft = await params.buildFallback();
  const finalErr = lastError;
  const isHighDemand = Boolean(finalErr?.isHighDemand);
  const mensagemUsuario = isHighDemand ? MSG_AI_HIGH_DEMAND : isLiveExecution ? MSG_AI_FALLBACK_UNSTABLE : MSG_AI_OTHER_ERROR;
  logAiLifecycleEvent({
    traceId,
    route: params.route,
    phase: "fallback_rules",
    level: "warn",
    model: "regras",
    tier: "regras",
    attempt: totalAttempts,
    latencyMs: Date.now() - startedAtMs,
    statusCode: finalErr?.statusCode,
    reason: finalErr?.safeReason || "fallback",
    silentConsole
  });
  recordOutcome("fallback_rules", "regras", totalAttempts, 200, finalErr?.safeReason || "fallback");
  return {
    ok: true,
    statusCode: 200,
    traceId,
    payload: {
      ...fallbackDraft,
      fallback: true,
      origem: "regras",
      origemLabel: AI_FALLBACK_LABEL,
      modeloUsado: "regras",
      tentativas: totalAttempts,
      traceId,
      mensagemUsuario
    },
    audit: {
      rota: params.route,
      modeloTipo: "regras",
      modeloNome: "regras",
      tentativas: totalAttempts,
      resultado: "fallback_regras",
      statusMotivo: finalErr?.safeReason || "fallback"
    }
  };
}

// server/geminiRoutes.ts
function getAiPublicRuntimeStatus() {
  const cfg = getGeminiRuntimeConfig();
  const geminiConfigured = isValidGeminiApiKey(cfg.apiKey);
  const altProviders = resolveAlternativeAiProvidersFromEnv();
  const groqProvider = altProviders.find((p) => p.id === "groq");
  const openRouterProvider = altProviders.find((p) => p.id === "openrouter");
  const cloudAiConfigured = geminiConfigured || altProviders.length > 0;
  const activeProvider = geminiConfigured ? "gemini" : groqProvider ? "groq" : openRouterProvider ? "openrouter" : "local_rules";
  const primaryModel = geminiConfigured ? cfg.primaryModel : altProviders[0]?.model || "motor_local";
  const activeEngine = geminiConfigured ? `IA Gemini (${cfg.primaryModel})` : groqProvider ? `IA em nuvem (${groqProvider.model})` : openRouterProvider ? `IA em nuvem (${openRouterProvider.model})` : "Motor Local Gratuito (SERMIG/BCN)";
  return buildAiPublicRuntimeStatus({
    geminiConfigured,
    cloudAiConfigured,
    activeProvider,
    primaryModel,
    fallbackModel: cfg.fallbackModel,
    activeEngine,
    primaryCooldownUntilMs: getLivePrimaryCooldownUntil(cfg.primaryModel)
  });
}
function getAiEngineHealthStatus() {
  const runtime = getAiPublicRuntimeStatus();
  const cfg = getGeminiRuntimeConfig();
  const altProviders = resolveAlternativeAiProvidersFromEnv();
  const groqProvider = altProviders.find((p) => p.id === "groq");
  const openRouterProvider = altProviders.find((p) => p.id === "openrouter");
  return {
    ok: true,
    geminiConfigured: runtime.geminiConfigured,
    cloudAiConfigured: runtime.cloudAiConfigured,
    activeProvider: runtime.activeProvider,
    providers: {
      gemini: runtime.geminiConfigured,
      groq: Boolean(groqProvider),
      openrouter: Boolean(openRouterProvider),
      localRules: true
    },
    vercelHobbyOptimized: true,
    mode: runtime.cloudAiConfigured ? "gemini_plus_rules" : "rules_live_hybrid",
    primaryModel: runtime.primaryModel,
    fallbackModel: cfg.fallbackModel,
    activeEngine: runtime.activeEngine,
    features: [
      "diagnostico",
      "parecer",
      "analisar-documento",
      "custos",
      "proposta",
      "norma",
      "norma-verificar",
      "parceiros-sinergia",
      "faq"
    ],
    runtime,
    recentLogs: getRecentAiLifecycleLogs(30)
  };
}
async function recordAiAuditLog({ projectId, databaseId, user, audit }) {
  console.info(
    `[AI_AUDIT] rota=${audit.rota} modelo=${audit.modeloTipo}(${audit.modeloNome}) tentativas=${audit.tentativas} resultado=${audit.resultado} motivo=${audit.statusMotivo}`
  );
  if (!user?.uid) return;
  try {
    const docId = `audit_ai_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const entityId = audit.rota.replace(/[^a-zA-Z0-9_-]/g, "_").replace(/^_+/, "") || "api_ai";
    const createdAt = (/* @__PURE__ */ new Date()).toISOString();
    const depois = JSON.stringify({
      rota: audit.rota,
      modeloTipo: audit.modeloTipo,
      modeloNome: audit.modeloNome,
      tentativas: audit.tentativas,
      resultado: audit.resultado
    });
    getLocalSqliteStore().setDoc(`auditLogs/${docId}`, {
      id: docId,
      actorUid: user.uid,
      actorEmail: user.email,
      actorRole: user.role,
      acao: "chamada_ia",
      entidade: "ia",
      entidadeId: entityId.slice(0, 128),
      campo: audit.modeloTipo,
      depois: depois.slice(0, 4e3),
      createdAt
    });
  } catch {
  }
}
function resolveAttachmentFromUploadUrl(uploadDir, arquivoUrl) {
  if (typeof arquivoUrl !== "string" || !arquivoUrl.trim()) return null;
  if (arquivoUrl.startsWith("data:")) {
    const match = arquivoUrl.match(/^data:([^;]+);base64,([A-Za-z0-9+/=\s]+)$/);
    if (!match) return null;
    const mimeType2 = match[1].toLowerCase().trim();
    const allowedMimes = /* @__PURE__ */ new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);
    if (!allowedMimes.has(mimeType2)) return null;
    const fileBase64 = match[2].replace(/\s+/g, "");
    if (!fileBase64 || fileBase64.length > 14 * 1024 * 1024) return null;
    return { fileBase64, mimeType: mimeType2 };
  }
  if (!arquivoUrl.startsWith("/uploads/")) return null;
  const rel = arquivoUrl.slice("/uploads/".length).split("?")[0];
  if (!rel || rel.includes("..") || rel.includes("/") || rel.includes("\\")) return null;
  const resolved = path2.resolve(uploadDir, rel);
  if (!resolved.startsWith(uploadDir + path2.sep)) return null;
  if (!fs2.existsSync(resolved)) return null;
  const stat = fs2.statSync(resolved);
  if (stat.size <= 0 || stat.size > 10 * 1024 * 1024) return null;
  const ext = path2.extname(resolved).toLowerCase();
  const mimeMap = {
    ".pdf": "application/pdf",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp"
  };
  const mimeType = mimeMap[ext];
  if (!mimeType) return null;
  const buf = fs2.readFileSync(resolved);
  return { fileBase64: buf.toString("base64"), mimeType };
}
var ALLOWED_REMOTE_ATTACHMENT_HOSTS = /* @__PURE__ */ new Set([
  "firebasestorage.googleapis.com",
  "storage.googleapis.com"
]);
var ALLOWED_REMOTE_ATTACHMENT_MIMES = /* @__PURE__ */ new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp"
]);
async function enrichBodyWithRemoteAttachment(body) {
  const existingBase64 = stripBase64DataPrefix(body.fileBase64);
  const existingMime = typeof body.mimeType === "string" ? body.mimeType.trim().toLowerCase() : "";
  if (existingBase64 && existingMime) {
    return body;
  }
  const rawUrl = typeof body.arquivoUrl === "string" ? body.arquivoUrl.trim() : "";
  if (!rawUrl.startsWith("https://")) {
    return body;
  }
  let parsedUrl;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    return body;
  }
  if (parsedUrl.protocol !== "https:" || !ALLOWED_REMOTE_ATTACHMENT_HOSTS.has(parsedUrl.hostname)) {
    return body;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6e3);
  try {
    let currentUrl = parsedUrl;
    let resp = null;
    for (let hop = 0; hop <= 2; hop += 1) {
      resp = await fetch(currentUrl.toString(), {
        method: "GET",
        redirect: "manual",
        signal: controller.signal
      });
      if (resp.status >= 300 && resp.status < 400) {
        const location = resp.headers.get("location");
        if (!location || hop === 2) return body;
        let nextUrl;
        try {
          nextUrl = new URL(location, currentUrl);
        } catch {
          return body;
        }
        if (nextUrl.protocol !== "https:" || !ALLOWED_REMOTE_ATTACHMENT_HOSTS.has(nextUrl.hostname)) {
          return body;
        }
        currentUrl = nextUrl;
        continue;
      }
      break;
    }
    if (!resp || !resp.ok) return body;
    const headerMime = (resp.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    const fallbackMime = /\.pdf(\?|$)/i.test(rawUrl) ? "application/pdf" : /\.png(\?|$)/i.test(rawUrl) ? "image/png" : /\.webp(\?|$)/i.test(rawUrl) ? "image/webp" : /\.jpe?g(\?|$)/i.test(rawUrl) ? "image/jpeg" : "";
    const mimeType = ALLOWED_REMOTE_ATTACHMENT_MIMES.has(headerMime) ? headerMime : fallbackMime;
    if (!ALLOWED_REMOTE_ATTACHMENT_MIMES.has(mimeType)) return body;
    const arrBuf = await resp.arrayBuffer();
    if (arrBuf.byteLength <= 0 || arrBuf.byteLength > 6 * 1024 * 1024) {
      return body;
    }
    return {
      ...body,
      fileBase64: Buffer.from(arrBuf).toString("base64"),
      mimeType
    };
  } catch {
    return body;
  } finally {
    clearTimeout(timer);
  }
}
function asStringArray(val) {
  if (Array.isArray(val)) {
    return val.filter((x) => typeof x === "string").map((x) => x.trim()).filter(Boolean);
  }
  if (typeof val === "string" && val.trim()) {
    return [val.trim()];
  }
  return null;
}
function asFiniteNumber(val) {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (!trimmed) return null;
    const stripped = trimmed.replace(/(?:R\$|US\$|USD|CLP|BRL|\$|%|\s)/gi, "");
    if (!stripped) return null;
    let normalized = stripped;
    if (/^-?\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(normalized)) {
      normalized = normalized.replace(/\./g, "").replace(",", ".");
    } else if (/^-?\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(normalized)) {
      normalized = normalized.replace(/,/g, "");
    } else {
      normalized = normalized.replace(",", ".");
    }
    if (/^-?\d+(?:\.\d+)?$/.test(normalized)) {
      const parsed = Number(normalized);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return null;
}
function unwrapAiEnvelope(parsed, extraKeys = []) {
  const keys = ["data", "resultado", "analise", "result", ...extraKeys];
  for (const key of keys) {
    const candidate = parsed[key];
    if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
      return candidate;
    }
  }
  return parsed;
}
function compactServerLegalSources(raw, maxItems = 15) {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item) => Boolean(item && typeof item === "object")).slice(0, maxItems).map((s) => ({
    titulo: typeof s.titulo === "string" ? s.titulo.slice(0, 160) : "",
    numeroAno: typeof s.numeroAno === "string" ? s.numeroAno.slice(0, 60) : "",
    artigos: typeof s.artigos === "string" ? s.artigos.slice(0, 240) : "",
    resumoPortugues: typeof s.resumoPortugues === "string" ? s.resumoPortugues.slice(0, 420) : typeof s.explicacaoSimples === "string" ? s.explicacaoSimples.slice(0, 420) : ""
  })).filter((s) => Boolean(s.titulo));
}
function compactServerCurrentSource(raw) {
  if (!raw || typeof raw !== "object") return {};
  const s = raw;
  return {
    id: typeof s.id === "string" ? s.id.slice(0, 128) : "",
    titulo: typeof s.titulo === "string" ? s.titulo.slice(0, 200) : "",
    numeroAno: typeof s.numeroAno === "string" ? s.numeroAno.slice(0, 80) : "",
    pais: typeof s.pais === "string" ? s.pais.slice(0, 40) : "Chile",
    artigos: typeof s.artigos === "string" ? s.artigos.slice(0, 600) : "",
    resumoPortugues: typeof s.resumoPortugues === "string" ? s.resumoPortugues.slice(0, 1200) : "",
    explicacaoCliente: typeof s.explicacaoCliente === "string" ? s.explicacaoCliente.slice(0, 800) : "",
    linkOficial: typeof s.linkOficial === "string" ? s.linkOficial.slice(0, 320) : "",
    statusVigencia: typeof s.statusVigencia === "string" ? s.statusVigencia.slice(0, 40) : ""
  };
}
function stripBase64DataPrefix(raw) {
  if (typeof raw !== "string") return "";
  return raw.replace(/^data:[^;]+;base64,/i, "").replace(/\s+/g, "");
}
async function runAiRouteExecution(reqUser, wantsProgressStream, res, params, deps) {
  const uid = reqUser?.uid || "anon";
  if (!acquireUserAiLock(uid, params.route)) {
    res.status(409).json({ error: MSG_AI_CONCURRENT_REQUEST });
    return null;
  }
  const effectiveWantsStream = wantsProgressStream && !process.env.VERCEL;
  let streamStarted = false;
  let clientClosed = false;
  const writeNdjson = (obj) => {
    if (!effectiveWantsStream || clientClosed || res.writableEnded || res.destroyed) return;
    if (!streamStarted) {
      streamStarted = true;
      res.status(200);
      res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("X-Accel-Buffering", "no");
      res.flushHeaders?.();
    }
    res.write(`${JSON.stringify(obj)}
`);
  };
  let heartbeatTimer = null;
  let lastProgressMsg = "Consultando IA\u2026";
  const onSocketClose = () => {
    clientClosed = true;
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
  };
  if (typeof res.once === "function") {
    res.once("close", onSocketClose);
  }
  try {
    if (effectiveWantsStream) {
      writeNdjson({ type: "progress", attempt: 1, maxAttempts: 2, modelTier: "principal", message: lastProgressMsg });
      heartbeatTimer = setInterval(() => {
        if (!clientClosed && !res.writableEnded && !res.destroyed) {
          writeNdjson({ type: "progress", attempt: 1, maxAttempts: 2, modelTier: "principal", message: lastProgressMsg });
        }
      }, 4e3);
    }
    const result = await chamarGemini({
      ...params,
      configOverride: deps.configOverride ?? params.configOverride,
      generateFn: deps.generateFn ?? params.generateFn,
      sleepFn: deps.sleepFn ?? params.sleepFn,
      onProgress: (ev) => {
        if (ev.message) lastProgressMsg = ev.message;
        params.onProgress?.(ev);
        writeNdjson({ type: "progress", ...ev });
      }
    });
    const auditFn = deps.auditFn || recordAiAuditLog;
    void auditFn({
      projectId: deps.projectId,
      databaseId: deps.databaseId,
      user: reqUser,
      audit: result.audit
    });
    if (effectiveWantsStream && streamStarted) {
      if (result.ok && result.payload) {
        writeNdjson({ type: "result", data: result.payload });
      } else {
        writeNdjson({
          type: "error",
          statusCode: result.statusCode,
          traceId: result.traceId,
          error: result.errorMessage || MSG_AI_OTHER_ERROR
        });
      }
      res.end();
    } else if (result.ok && result.payload) {
      if (!res.headersSent) {
        res.setHeader("X-AI-Trace-Id", result.traceId);
        res.setHeader("X-AI-Mode", result.payload.fallback ? "fallback_rules" : result.payload.origem);
      }
      res.status(result.statusCode).json(result.payload);
    } else {
      if (!res.headersSent) {
        res.setHeader("X-AI-Trace-Id", result.traceId);
        res.setHeader("X-AI-Mode", "error");
      }
      res.status(result.statusCode || 400).json({
        error: result.errorMessage || MSG_AI_OTHER_ERROR,
        traceId: result.traceId,
        code: result.audit.statusMotivo
      });
    }
    return result;
  } catch (err) {
    console.error(`[AI_ROUTE_ERROR] rota=${params.route}`, err instanceof Error ? err.message : err);
    if (effectiveWantsStream && streamStarted) {
      writeNdjson({ type: "error", statusCode: 500, error: MSG_AI_OTHER_ERROR });
      res.end();
    } else if (!res.headersSent) {
      res.status(500).json({ error: MSG_AI_OTHER_ERROR, code: "internal_route_error" });
    }
    return null;
  } finally {
    if (heartbeatTimer) clearInterval(heartbeatTimer);
    releaseUserAiLock(uid, params.route);
  }
}
function stripDiagnosticPiiForAi(raw) {
  if (!raw || typeof raw !== "object") return {};
  const src = raw;
  const { nome: _n, email: _e, whatsapp: _w, cidadeUf: _c, pessoasFamilia: _pf, ...safe } = src;
  return safe;
}
function normalizeCitationMatch(value) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}
function dedupeCleanStrings(items, maxItems = 8) {
  if (!items || items.length === 0) return [];
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const item of items) {
    const clean = item.trim();
    if (!clean) continue;
    const key = normalizeCitationMatch(clean);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= maxItems) break;
  }
  return out;
}
function groundDiagnosticCitations(rawCitations, sourcesBrief) {
  const catalogCitations = sourcesBrief.map((s) => {
    const num = s.numeroAno ? ` (${s.numeroAno})` : "";
    const art = s.artigos ? ` \u2014 ${s.artigos}` : "";
    return `${s.titulo}${num}${art}`;
  });
  if (sourcesBrief.length === 0) {
    return ["fonte a cadastrar"];
  }
  const candidateList = dedupeCleanStrings(rawCitations, 10);
  if (candidateList.length === 0) {
    return catalogCitations.slice(0, 6);
  }
  const grounded = candidateList.filter((cite) => {
    const normCite = normalizeCitationMatch(cite);
    if (normCite === "fonte a cadastrar") return true;
    return sourcesBrief.some((src) => {
      const normTitle = normalizeCitationMatch(src.titulo);
      const normNum = normalizeCitationMatch(src.numeroAno);
      const shortTitle = normTitle.split("\u2013")[0].split("-")[0].trim();
      return normNum.length >= 3 && normCite.includes(normNum) || shortTitle.length >= 6 && normCite.includes(shortTitle) || normTitle.length >= 6 && normTitle.includes(normCite);
    });
  });
  return grounded.length > 0 ? grounded : catalogCitations.slice(0, 6);
}
function buildDiagnosticoSpec(body) {
  const {
    answers,
    regrasAcionadas,
    visaCategories,
    legalSources,
    subcategoriaRecomendada,
    subcategoriaDetalhes,
    radarViabilidade,
    alternativas,
    flagsRisco,
    flagsRevisaoConsultor,
    contradicoes,
    alertas,
    prontidaoDocumental
  } = body;
  const sourcesBrief = compactServerLegalSources(legalSources, 20);
  const categoriesBrief = Array.isArray(visaCategories) ? visaCategories.slice(0, 20) : [];
  const safeAnswers = stripDiagnosticPiiForAi(answers);
  return {
    route: "/api/ai/diagnostico",
    contents: JSON.stringify({
      fatosVerificados: {
        perfil: safeAnswers,
        subcategoriaRecomendada: subcategoriaRecomendada || null,
        subcategoriaDetalhes: subcategoriaDetalhes || null,
        radarViabilidade: radarViabilidade || null,
        alternativas: Array.isArray(alternativas) ? alternativas.slice(0, 3) : [],
        flagsRisco: Array.isArray(flagsRisco) ? flagsRisco.slice(0, 8) : [],
        flagsRevisaoConsultor: Array.isArray(flagsRevisaoConsultor) ? flagsRevisaoConsultor.slice(0, 6) : [],
        contradicoes: Array.isArray(contradicoes) ? contradicoes.slice(0, 6) : [],
        alertas: Array.isArray(alertas) ? alertas.slice(0, 8) : [],
        prontidaoDocumental: prontidaoDocumental || null,
        regrasAcionadas: Array.isArray(regrasAcionadas) ? regrasAcionadas.slice(0, 30) : []
      },
      visaCategories: categoriesBrief,
      legalSources: sourcesBrief
    }),
    systemInstruction: 'Voc\xEA \xE9 um especialista t\xE9cnico em imigra\xE7\xE3o Brasil-Chile da consultoria D&M Integra Chile. Responda EXCLUSIVAMENTE em portugu\xEAs do Brasil e em JSON v\xE1lido. REGRA ABSOLUTA 1 (IMUTABILIDADE DO MOTOR): Nunca altere nem contradiga a subcategoriaRecomendada, a pontua\xE7\xE3o total ou qualquer um dos 7 pilares em fatosVerificados.radarViabilidade; apenas explique com precis\xE3o t\xE9cnica por que essa rota lidera e qual pilar merece a\xE7\xE3o priorit\xE1ria. REGRA ABSOLUTA 2 (ZERO ALUCINA\xC7\xC3O NORMATIVA): Nunca invente leis, decretos, resolu\xE7\xF5es, n\xFAmeros de artigos, taxas ou prazos que n\xE3o constem explicitamente em legalSources ou fatosVerificados. Em fontesCitadas, cite APENAS registros presentes em legalSources; se n\xE3o houver fonte cadastrada para alguma afirma\xE7\xE3o, escreva literalmente "fonte a cadastrar". REGRA ABSOLUTA 3 (PRECIS\xC3O FACTUAL): N\xE3o presuma fatos n\xE3o informados pelo usu\xE1rio. Separe claramente riscos confirmados (flagsRisco) de pontos reservados para entrevista sigilosa (flagsRevisaoConsultor) e contradi\xE7\xF5es detectadas (contradicoes). FORMATO: resumoExecutivo objetivo (2 a 4 frases citando a rota l\xEDder e a nota/veredito do Radar); riscos (at\xE9 5 itens concretos); perguntasConsultor (3 a 5 perguntas diretas para a reuni\xE3o); pontosAtencao (3 a 5 pontos alinhados aos pilares mais baixos do Radar); proximosPassos (3 a 5 passos na ordem cronol\xF3gica segura \u2014 mantendo emiss\xE3o de Antecedentes PF de 60 dias por \xFAltimo). Este texto \xE9 um rascunho orientativo edit\xE1vel e exige revis\xE3o humana.',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        resumoExecutivo: { type: Type.STRING },
        riscos: { type: Type.ARRAY, items: { type: Type.STRING } },
        perguntasConsultor: { type: Type.ARRAY, items: { type: Type.STRING } },
        pontosAtencao: { type: Type.ARRAY, items: { type: Type.STRING } },
        fontesCitadas: { type: Type.ARRAY, items: { type: Type.STRING } },
        proximosPassos: { type: Type.ARRAY, items: { type: Type.STRING } }
      },
      required: ["resumoExecutivo", "riscos", "perguntasConsultor", "pontosAtencao", "fontesCitadas", "proximosPassos"]
    },
    validateJson: (parsed) => {
      const unwrapped = parsed.data && typeof parsed.data === "object" && !Array.isArray(parsed.data) ? parsed.data : parsed.diagnostico && typeof parsed.diagnostico === "object" && !Array.isArray(parsed.diagnostico) ? parsed.diagnostico : parsed;
      const rawResumo = typeof unwrapped.resumoExecutivo === "string" ? unwrapped.resumoExecutivo : typeof unwrapped.resumo_executivo === "string" ? unwrapped.resumo_executivo : typeof unwrapped.resumo === "string" ? unwrapped.resumo : "";
      if (!rawResumo.trim()) return null;
      const fb = buildDiagnosticoFallback(body);
      const riscos = dedupeCleanStrings(asStringArray(unwrapped.riscos), 6);
      const perguntasConsultor = dedupeCleanStrings(
        asStringArray(unwrapped.perguntasConsultor ?? unwrapped.perguntas_consultor),
        6
      );
      const pontosAtencao = dedupeCleanStrings(
        asStringArray(unwrapped.pontosAtencao ?? unwrapped.pontos_atencao),
        6
      );
      const proximosPassos = dedupeCleanStrings(
        asStringArray(unwrapped.proximosPassos ?? unwrapped.proximos_passos),
        6
      );
      const fontesCitadas = groundDiagnosticCitations(
        asStringArray(unwrapped.fontesCitadas ?? unwrapped.fontes_citadas),
        sourcesBrief
      );
      return {
        rascunho: true,
        resumoExecutivo: rawResumo.trim(),
        riscos: riscos.length > 0 ? riscos : fb.riscos,
        perguntasConsultor: perguntasConsultor.length > 0 ? perguntasConsultor : fb.perguntasConsultor,
        pontosAtencao: pontosAtencao.length > 0 ? pontosAtencao : fb.pontosAtencao,
        fontesCitadas,
        proximosPassos: proximosPassos.length > 0 ? proximosPassos : fb.proximosPassos
      };
    },
    buildFallback: () => buildDiagnosticoFallback(body)
  };
}
function coerceParecerField(value) {
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value)) {
    return value.map((item) => {
      if (typeof item === "string") return item.trim();
      if (item && typeof item === "object") {
        return Object.values(item).filter((v) => typeof v === "string" && v.trim().length > 0).join(" \u2014 ");
      }
      return "";
    }).filter(Boolean).join("\n");
  }
  if (value && typeof value === "object") {
    return Object.entries(value).map(([k, v]) => {
      const text = coerceParecerField(v);
      return text ? `${k}: ${text}` : "";
    }).filter(Boolean).join("\n");
  }
  return "";
}
function buildParecerSpec(body) {
  const rawCase = body.caseData && typeof body.caseData === "object" ? body.caseData : {};
  const rawClient = body.clientData && typeof body.clientData === "object" ? body.clientData : {};
  const rawChecklist = body.checklistResumo && typeof body.checklistResumo === "object" ? body.checklistResumo : null;
  const rawPassport = rawClient.passaporte && typeof rawClient.passaporte === "object" ? rawClient.passaporte : null;
  const subcategoriaResolvida = typeof body.subcategoria === "string" && body.subcategoria.trim() ? body.subcategoria.trim().slice(0, 160) : typeof rawCase.subcategoria === "string" && rawCase.subcategoria.trim() ? rawCase.subcategoria.trim().slice(0, 160) : typeof rawCase.subcategoriaIa === "string" && rawCase.subcategoriaIa.trim() ? rawCase.subcategoriaIa.trim().slice(0, 160) : typeof rawCase.tipoServico === "string" && rawCase.tipoServico.trim() ? rawCase.tipoServico.trim().slice(0, 160) : "";
  const caseBrief = {
    id: rawCase.id,
    titulo: typeof rawCase.titulo === "string" ? rawCase.titulo.slice(0, 200) : "",
    tipoServico: typeof rawCase.tipoServico === "string" ? rawCase.tipoServico.slice(0, 120) : "",
    subcategoria: subcategoriaResolvida,
    etapaPipeline: rawCase.etapaPipeline,
    statusPipeline: rawCase.statusPipeline,
    statusSermig: rawCase.statusSermig,
    localSolicitacao: rawCase.localSolicitacao,
    notaViabilidadeGeral: rawCase.notaViabilidadeGeral,
    observacoes: typeof rawCase.observacoes === "string" ? rawCase.observacoes.slice(0, 1e3) : "",
    parecerConsultor: typeof rawCase.parecerConsultor === "string" ? rawCase.parecerConsultor.slice(0, 800) : ""
  };
  const clientBrief = {
    nomeCompleto: typeof rawClient.nomeCompleto === "string" ? rawClient.nomeCompleto.slice(0, 120) : void 0,
    nacionalidade: typeof rawClient.nacionalidade === "string" ? rawClient.nacionalidade.slice(0, 60) : void 0,
    localizacaoAtual: rawClient.localizacaoAtual,
    situacaoMigratoriaAtual: rawClient.situacaoMigratoriaAtual,
    motivoMudanca: rawClient.motivoMudanca,
    prazoDesejado: rawClient.prazoDesejado,
    profissao: rawClient.profissao,
    possuiFilhosMenores: rawClient.possuiFilhosMenores,
    quantidadeDependentes: rawClient.quantidadeDependentes,
    antecedentesCriminais: rawClient.antecedentesCriminais,
    restricaoEntrada: rawClient.restricaoEntrada,
    validadePassaporte: rawClient.validadePassaporte ?? rawPassport?.validade
  };
  const dependentsBrief = Array.isArray(body.dependents) ? body.dependents.filter((d) => Boolean(d && typeof d === "object")).slice(0, 12).map((d) => ({
    parentesco: d.parentesco,
    idade: d.idade,
    estudante: d.estudante,
    passaporteValidade: d.passaporteValidade
  })) : [];
  const checklistBrief = rawChecklist ? {
    total: Number(rawChecklist.total || 0),
    aprovados: Number(rawChecklist.aprovados || 0),
    pendentes: Number(rawChecklist.pendentes || 0),
    percentualProntidao: Number(rawChecklist.percentualProntidao || 0),
    pendenciasPrincipais: Array.isArray(rawChecklist.pendenciasPrincipais) ? rawChecklist.pendenciasPrincipais.filter((x) => typeof x === "string").slice(0, 8) : []
  } : void 0;
  const focoConsultor = typeof body.focoConsultor === "string" ? body.focoConsultor.trim().slice(0, 600) : "";
  const sourcesBrief = compactServerLegalSources(body.legalSources, 15);
  return {
    route: "/api/ai/parecer",
    contents: JSON.stringify({
      caseData: caseBrief,
      clientData: clientBrief,
      dependents: dependentsBrief,
      ...checklistBrief ? { checklistResumo: checklistBrief } : {},
      ...focoConsultor ? { focoConsultor } : {},
      legalSources: sourcesBrief
    }),
    systemInstruction: 'Voc\xEA \xE9 um especialista jur\xEDdico migrat\xF3rio Brasil-Chile da consultoria D&M Integra Chile. Elabore um rascunho de Parecer T\xE9cnico Migrat\xF3rio completo, claro, executivo e acolhedor em portugu\xEAs do Brasil (sem juridiqu\xEAs excessivo). Preencha os 4 campos obrigat\xF3rios como strings (enquadramentoLegal, elegibilidadeRiscos, fundamentacaoNormativa, recomendacoes). Considere o est\xE1gio atual do caso, a prontid\xE3o do checklist, os dependentes e qualquer focoConsultor informado. Cite SOMENTE normas existentes em legalSources enviadas no contexto; caso falte base cadastrada para alguma afirma\xE7\xE3o, escreva literalmente "fonte a cadastrar". Responda exclusivamente em JSON v\xE1lido.',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        enquadramentoLegal: { type: Type.STRING },
        elegibilidadeRiscos: { type: Type.STRING },
        fundamentacaoNormativa: { type: Type.STRING },
        recomendacoes: { type: Type.STRING }
      },
      required: ["enquadramentoLegal", "elegibilidadeRiscos", "fundamentacaoNormativa", "recomendacoes"]
    },
    validateJson: (parsed) => {
      const unwrapped = parsed.data && typeof parsed.data === "object" && !Array.isArray(parsed.data) ? parsed.data : parsed.parecer && typeof parsed.parecer === "object" && !Array.isArray(parsed.parecer) ? parsed.parecer : parsed.parecerTecnico && typeof parsed.parecerTecnico === "object" && !Array.isArray(parsed.parecerTecnico) ? parsed.parecerTecnico : parsed;
      const enquadramentoLegal = coerceParecerField(
        unwrapped.enquadramentoLegal ?? unwrapped.enquadramento_legal ?? unwrapped.enquadramento
      );
      const elegibilidadeRiscos = coerceParecerField(
        unwrapped.elegibilidadeRiscos ?? unwrapped.elegibilidade_riscos ?? unwrapped.riscos ?? unwrapped.elegibilidade
      );
      const fundamentacaoNormativa = coerceParecerField(
        unwrapped.fundamentacaoNormativa ?? unwrapped.fundamentacao_normativa ?? unwrapped.fundamentacao
      );
      const recomendacoes = coerceParecerField(
        unwrapped.recomendacoes ?? unwrapped.recomendacoes_cliente ?? unwrapped.recomendacoesCliente ?? unwrapped.proximosPassos
      );
      if (!enquadramentoLegal && !recomendacoes && !elegibilidadeRiscos) {
        return null;
      }
      const fb = buildParecerFallback(body);
      return {
        rascunho: true,
        enquadramentoLegal: enquadramentoLegal || fb.enquadramentoLegal,
        elegibilidadeRiscos: elegibilidadeRiscos || fb.elegibilidadeRiscos,
        fundamentacaoNormativa: fundamentacaoNormativa || fb.fundamentacaoNormativa || "fonte a cadastrar",
        recomendacoes: recomendacoes || fb.recomendacoes
      };
    },
    buildFallback: () => buildParecerFallback(body)
  };
}
function buildAnalisarDocumentoSpec(body, uploadDir) {
  const { nomeEsperado, textoObservacao, arquivoUrl } = body;
  let fileBase64 = stripBase64DataPrefix(body.fileBase64);
  let mimeType = typeof body.mimeType === "string" ? body.mimeType.trim().toLowerCase() : "";
  if ((!fileBase64 || !mimeType) && arquivoUrl) {
    const resolved = resolveAttachmentFromUploadUrl(uploadDir, arquivoUrl);
    if (resolved) {
      fileBase64 = resolved.fileBase64;
      mimeType = resolved.mimeType;
    }
  }
  const enrichedBody = { ...body, fileBase64, mimeType };
  const parts = [
    {
      text: `Analise o documento enviado para o checklist migrat\xF3rio "${nomeEsperado || "Documento"}". Observa\xE7\xE3o complementar: ${textoObservacao || "Nenhuma"}. Extraia nome identificado, data de emiss\xE3o (dd/mm/aaaa se vis\xEDvel), \xF3rg\xE3o emissor, idioma, se h\xE1 ind\xEDcio de Apostila da Haia, legibilidade e sugira Aprovar, Revisar ou Reprovar (sempre como sugest\xE3o para decis\xE3o humana).`
    }
  ];
  if (fileBase64 && mimeType) {
    parts.push({ inlineData: { mimeType, data: fileBase64 } });
  }
  return {
    route: "/api/ai/analisar-documento",
    contents: { parts },
    systemInstruction: "Voc\xEA realiza pr\xE9-confer\xEAncia documental em portugu\xEAs do Brasil. Nunca aprove automaticamente \u2014 devolva apenas sugest\xE3o t\xE9cnica fundamentada.",
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        nomeIdentificado: { type: Type.STRING },
        dataEmissao: { type: Type.STRING },
        orgaoEmissor: { type: Type.STRING },
        idioma: { type: Type.STRING },
        possuiApostila: { type: Type.BOOLEAN },
        legibilidade: { type: Type.STRING },
        sugestao: { type: Type.STRING },
        justificativa: { type: Type.STRING }
      },
      required: [
        "nomeIdentificado",
        "dataEmissao",
        "orgaoEmissor",
        "idioma",
        "possuiApostila",
        "legibilidade",
        "sugestao",
        "justificativa"
      ]
    },
    validateJson: (parsed) => {
      const u = unwrapAiEnvelope(parsed, ["documento"]);
      const nomeIdentificado = coerceParecerField(u.nomeIdentificado ?? u.nome_identificado);
      const sugestao = coerceParecerField(u.sugestao ?? u.decisaoSugerida ?? u.recomendacao);
      const justificativa = coerceParecerField(u.justificativa ?? u.observacao ?? u.resumo);
      if (!nomeIdentificado || !sugestao || !justificativa) {
        return null;
      }
      const rawApostila = u.possuiApostila ?? u.possui_apostila;
      const possuiApostila = typeof rawApostila === "boolean" ? rawApostila : typeof rawApostila === "string" ? /^(true|sim|yes|1)$/i.test(rawApostila.trim()) : false;
      return {
        rascunho: true,
        nomeIdentificado,
        dataEmissao: coerceParecerField(u.dataEmissao ?? u.data_emissao) || "N\xE3o informada",
        orgaoEmissor: coerceParecerField(u.orgaoEmissor ?? u.orgao_emissor) || "fonte a cadastrar",
        idioma: coerceParecerField(u.idioma) || "A conferir",
        possuiApostila,
        legibilidade: coerceParecerField(u.legibilidade) || "Regular",
        sugestao,
        justificativa
      };
    },
    buildFallback: () => buildAnalisarDocumentoFallback(enrichedBody)
  };
}
function buildCustosSpec(body) {
  const { currentCustos } = body;
  return {
    route: "/api/ai/custos",
    contents: JSON.stringify({ currentCustos, dataAtual: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10) }),
    systemInstruction: 'Forne\xE7a estimativas referenciais de custos oficiais para brasileiros no processo migrat\xF3rio ao Chile (taxas SERMIG em USD, Apostila CNJ em BRL, tradu\xE7\xE3o juramentada por p\xE1gina em BRL, C\xE9dula de Identidade no Chile em CLP). Marque explicitamente como "estimativa \u2014 confirmar na fonte oficial" e inclua observa\xE7\xE3o das fontes oficiais (SERMIG, CNJ, Registro Civil).',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        taxaSermigMercosulUsd: { type: Type.NUMBER },
        taxaSermigTemporalUsd: { type: Type.NUMBER },
        taxaSermigDefinitivaUsd: { type: Type.NUMBER },
        apostilaCnjBrl: { type: Type.NUMBER },
        traducaoJuramentadaBrl: { type: Type.NUMBER },
        cedulaIdentidadeClp: { type: Type.NUMBER },
        observacao: { type: Type.STRING },
        atualizadoEm: { type: Type.STRING }
      },
      required: [
        "taxaSermigMercosulUsd",
        "taxaSermigTemporalUsd",
        "taxaSermigDefinitivaUsd",
        "apostilaCnjBrl",
        "traducaoJuramentadaBrl",
        "cedulaIdentidadeClp",
        "observacao",
        "atualizadoEm"
      ]
    },
    validateJson: (parsed) => {
      const u = unwrapAiEnvelope(parsed, ["custos", "custosPadrao"]);
      const m = asFiniteNumber(u.taxaSermigMercosulUsd ?? u.taxa_sermig_mercosul_usd);
      const t = asFiniteNumber(u.taxaSermigTemporalUsd ?? u.taxa_sermig_temporal_usd);
      const d = asFiniteNumber(u.taxaSermigDefinitivaUsd ?? u.taxa_sermig_definitiva_usd);
      const a = asFiniteNumber(u.apostilaCnjBrl ?? u.apostila_cnj_brl);
      const tr = asFiniteNumber(u.traducaoJuramentadaBrl ?? u.traducao_juramentada_brl);
      const c = asFiniteNumber(u.cedulaIdentidadeClp ?? u.cedula_identidade_clp);
      if (m === null || t === null || d === null || a === null || tr === null || c === null) return null;
      return {
        estimativa: true,
        taxaSermigMercosulUsd: m,
        taxaSermigTemporalUsd: t,
        taxaSermigDefinitivaUsd: d,
        apostilaCnjBrl: a,
        traducaoJuramentadaBrl: tr,
        cedulaIdentidadeClp: c,
        observacao: coerceParecerField(u.observacao) || "Estimativa \u2014 confirmar na fonte oficial.",
        atualizadoEm: coerceParecerField(u.atualizadoEm ?? u.atualizado_em) || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)
      };
    },
    buildFallback: () => buildCustosFallback(body)
  };
}
function buildPropostaSpec(body) {
  const rawProp = body.proposal && typeof body.proposal === "object" ? body.proposal : {};
  const proposalBrief = {
    nome_empresa: typeof rawProp.nome_empresa === "string" ? rawProp.nome_empresa.slice(0, 200) : "",
    categoria: typeof rawProp.categoria === "string" ? rawProp.categoria.slice(0, 100) : "",
    pais: typeof rawProp.pais === "string" ? rawProp.pais.slice(0, 60) : "",
    cidade: typeof rawProp.cidade === "string" ? rawProp.cidade.slice(0, 120) : "",
    responsavel: typeof rawProp.responsavel === "string" ? rawProp.responsavel.slice(0, 120) : "",
    moeda: typeof rawProp.moeda === "string" ? rawProp.moeda.slice(0, 20) : "",
    proposta: typeof rawProp.proposta === "string" ? rawProp.proposta.slice(0, 2400) : "",
    mensagem: typeof rawProp.mensagem === "string" ? rawProp.mensagem.slice(0, 2400) : "",
    status: typeof rawProp.status === "string" ? rawProp.status.slice(0, 40) : ""
  };
  const sourcesBrief = compactServerLegalSources(body.legalSources, 15);
  return {
    route: "/api/ai/proposta",
    contents: JSON.stringify({ proposal: proposalBrief, legalSources: sourcesBrief }),
    systemInstruction: 'Avalie a proposta comercial de parceria para a D&M Integra Chile em portugu\xEAs do Brasil, confrontando ader\xEAncia legal/compliance somente com legalSources fornecidas (ou escreva "fonte a cadastrar"). Gere nota de 0 a 100, riscos, base aplicada, sugest\xE3o (indicar | indicar com ressalvas | recusar) e texto curto de indica\xE7\xE3o ao cliente.',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        nota: { type: Type.NUMBER },
        riscos: { type: Type.ARRAY, items: { type: Type.STRING } },
        baseAplicada: { type: Type.STRING },
        sugestaoDecisao: { type: Type.STRING },
        textoIndicacao: { type: Type.STRING }
      },
      required: ["nota", "riscos", "baseAplicada", "sugestaoDecisao", "textoIndicacao"]
    },
    validateJson: (parsed) => {
      const u = unwrapAiEnvelope(parsed, ["proposta", "parecer"]);
      const nota = asFiniteNumber(u.nota ?? u.score);
      const baseAplicada = coerceParecerField(u.baseAplicada ?? u.base_aplicada);
      const sugestaoDecisao = coerceParecerField(u.sugestaoDecisao ?? u.sugestao_decisao ?? u.sugestao);
      if (nota === null || !baseAplicada || !sugestaoDecisao) {
        return null;
      }
      return {
        rascunho: true,
        nota: Math.round(Math.min(100, Math.max(0, nota))),
        riscos: asStringArray(u.riscos) || [],
        baseAplicada,
        sugestaoDecisao,
        textoIndicacao: coerceParecerField(u.textoIndicacao ?? u.texto_indicacao)
      };
    },
    buildFallback: () => buildPropostaFallback(body)
  };
}
function buildNormaSpec(body, uploadDir) {
  const currentSourceBrief = compactServerCurrentSource(body.currentSource);
  const newText = typeof body.newText === "string" ? body.newText.trim().slice(0, 18e3) : "";
  const { arquivoUrl } = body;
  let fileBase64 = stripBase64DataPrefix(body.fileBase64);
  let mimeType = typeof body.mimeType === "string" ? body.mimeType.trim().toLowerCase() : "";
  if ((!fileBase64 || !mimeType) && arquivoUrl) {
    const resolved = resolveAttachmentFromUploadUrl(uploadDir, arquivoUrl);
    if (resolved) {
      fileBase64 = resolved.fileBase64;
      mimeType = resolved.mimeType;
    }
  }
  const enrichedBody = { ...body, fileBase64, mimeType };
  const parts = [
    {
      text: `Analise o texto/documento normativo e compare com a norma vigente cadastrada:
Norma atual: ${JSON.stringify(currentSourceBrief)}
Novo texto: ${newText || "(ver anexo)"}`
    }
  ];
  if (fileBase64 && mimeType) {
    parts.push({ inlineData: { mimeType, data: fileBase64 } });
  }
  return {
    route: "/api/ai/norma",
    contents: { parts },
    systemInstruction: 'Extraia artigos principais, compare com a vers\xE3o vigente, gere resumo executivo em portugu\xEAs do Brasil, explica\xE7\xE3o simples para o cliente ("Entenda a Lei"), impactos em visto/requisitos e diverg\xEAncias encontradas. Nunca invente dispositivos que n\xE3o constem no texto enviado.',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        artigosExtraidos: { type: Type.STRING },
        resumoExecutivo: { type: Type.STRING },
        explicacaoCliente: { type: Type.STRING },
        impactosVistos: { type: Type.ARRAY, items: { type: Type.STRING } },
        divergencias: { type: Type.ARRAY, items: { type: Type.STRING } }
      },
      required: ["artigosExtraidos", "resumoExecutivo", "explicacaoCliente", "impactosVistos", "divergencias"]
    },
    validateJson: (parsed) => {
      const u = unwrapAiEnvelope(parsed, ["norma"]);
      const resumoExecutivo = coerceParecerField(u.resumoExecutivo ?? u.resumo_executivo ?? u.resumo);
      if (!resumoExecutivo) return null;
      return {
        rascunho: true,
        artigosExtraidos: coerceParecerField(u.artigosExtraidos ?? u.artigos_extraidos) || "fonte a cadastrar",
        resumoExecutivo,
        explicacaoCliente: coerceParecerField(u.explicacaoCliente ?? u.explicacao_cliente),
        impactosVistos: asStringArray(u.impactosVistos ?? u.impactos_vistos) || [],
        divergencias: asStringArray(u.divergencias) || []
      };
    },
    buildFallback: () => buildNormaFallback(enrichedBody)
  };
}
function buildNormaVerificarSpec(body) {
  const currentSourceBrief = compactServerCurrentSource(body.currentSource);
  const titulo = currentSourceBrief.titulo || "";
  const numeroAno = currentSourceBrief.numeroAno || "";
  const pais = currentSourceBrief.pais || "Chile";
  const linkOficial = currentSourceBrief.linkOficial || "";
  const dataHoje = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  return {
    route: "/api/ai/norma-verificar",
    tools: [{ googleSearch: {} }],
    contents: `Data atual: ${dataHoje}.
Pesquise nas fontes oficiais (${pais === "Brasil" ? "planalto.gov.br, cnj.jus.br, gov.br/pf" : "serviciomigraciones.cl, bcn.cl/leychile, diariooficial.interior.gob.cl"}) sobre a seguinte norma/portal cadastrado na consultoria D&M Integra Chile:
T\xEDtulo: ${titulo}
N\xFAmero/Ano: ${numeroAno}
Link oficial cadastrado: ${linkOficial || "N\xE3o informado"}
Resumo vigente cadastrado no sistema: ${JSON.stringify(currentSourceBrief)}

Verifique se existem atualiza\xE7\xF5es normativas recentes, resolu\xE7\xF5es exentas complementares, mudan\xE7as de prazo (ex.: validade de antecedentes, prorroga\xE7\xE3o, estampado electr\xF3nico, requisitos por subcategoria) ou altera\xE7\xF5es na BCN LeyChile / SERMIG / Planalto. Retorne um comparativo t\xE9cnico objetivo em portugu\xEAs do Brasil sem inventar artigos ou n\xFAmeros n\xE3o encontrados na busca.`,
    systemInstruction: "Voc\xEA \xE9 um pesquisador jur\xEDdico migrat\xF3rio Brasil-Chile. Use a busca Google para consultar prioritariamente serviciomigraciones.cl, bcn.cl/leychile, planalto.gov.br e cnj.jus.br. Nunca invente artigos, decretos ou resolu\xE7\xF5es que n\xE3o apare\xE7am nos resultados da busca. Devolva apenas JSON v\xE1lido.",
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        possuiAtualizacao: { type: Type.BOOLEAN },
        situacaoAtual: { type: Type.STRING },
        artigosExtraidos: { type: Type.STRING },
        resumoExecutivo: { type: Type.STRING },
        explicacaoCliente: { type: Type.STRING },
        impactosVistos: { type: Type.ARRAY, items: { type: Type.STRING } },
        divergencias: { type: Type.ARRAY, items: { type: Type.STRING } },
        fontesCitadas: { type: Type.ARRAY, items: { type: Type.STRING } }
      },
      required: [
        "possuiAtualizacao",
        "situacaoAtual",
        "artigosExtraidos",
        "resumoExecutivo",
        "explicacaoCliente",
        "impactosVistos",
        "divergencias",
        "fontesCitadas"
      ]
    },
    validateJson: (parsed) => {
      const u = unwrapAiEnvelope(parsed, ["norma", "verificacao"]);
      const resumoExecutivo = coerceParecerField(u.resumoExecutivo ?? u.resumo_executivo ?? u.resumo);
      if (!resumoExecutivo) return null;
      const rawAtualizacao = u.possuiAtualizacao ?? u.possui_atualizacao;
      const possuiAtualizacao = typeof rawAtualizacao === "boolean" ? rawAtualizacao : typeof rawAtualizacao === "string" ? /^(true|sim|yes|1)$/i.test(rawAtualizacao.trim()) : false;
      return {
        rascunho: true,
        possuiAtualizacao,
        situacaoAtual: coerceParecerField(u.situacaoAtual ?? u.situacao_atual) || "Confirmar na fonte oficial",
        artigosExtraidos: coerceParecerField(u.artigosExtraidos ?? u.artigos_extraidos) || "fonte a cadastrar",
        resumoExecutivo,
        explicacaoCliente: coerceParecerField(u.explicacaoCliente ?? u.explicacao_cliente),
        impactosVistos: asStringArray(u.impactosVistos ?? u.impactos_vistos) || [],
        divergencias: asStringArray(u.divergencias) || [],
        fontesCitadas: asStringArray(u.fontesCitadas ?? u.fontes_citadas) || []
      };
    },
    buildFallback: () => buildNormaVerificarFallback(body)
  };
}

// server/routes/publicIndicatorsRouter.ts
import { Router } from "express";

// server/economicIndicatorsService.ts
var CHILE_IMM_2026_CLP = 539e3;
var BRASIL_SALARIO_MINIMO_2026_BRL = 1621;
var FALLBACK_CHILE_INDICATORS = {
  brlToClp: 180.05,
  clpToBrl: Number((1 / 180.05).toFixed(6)),
  clp1000ToBrl: Number((1e3 / 180.05).toFixed(2)),
  ufClp: 41534,
  utmClp: 72802,
  usdClp: 1023,
  usdBrl: 5.76,
  eurClp: 1111,
  eurBrl: 6.2,
  ipcPct: -0.2,
  tpmPct: 4.5,
  immClp: CHILE_IMM_2026_CLP,
  salarioMinimoBrl: BRASIL_SALARIO_MINIMO_2026_BRL,
  changePct: null,
  provider: "Refer\xEAncia base dez/2026",
  isLive: false,
  sources: ["Refer\xEAncia base dez/2026"],
  marketDate: null,
  ufDate: null,
  utmDate: null
};
var chileIndicatorsCache = null;
var lastForcedIndicatorRefreshMs = 0;
var INDICATORS_CACHE_TTL_MS = 10 * 60 * 1e3;
var INDICATORS_REFRESH_COOLDOWN_MS = 15 * 1e3;
function isValidNumberInRange(val, min, max) {
  return typeof val === "number" && Number.isFinite(val) && val >= min && val <= max;
}
function parseNumericStringInRange(val, min, max) {
  const num = typeof val === "number" ? val : typeof val === "string" ? Number(val.replace(",", ".").trim()) : NaN;
  return isValidNumberInRange(num, min, max) ? num : null;
}
async function fetchJsonWithTimeout(url, fetchImpl, timeoutMs = 4500) {
  try {
    const resp = await fetchImpl(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(timeoutMs)
    });
    if (!resp.ok) return null;
    return await resp.json();
  } catch {
    return null;
  }
}
function pickMidQuote(item, min, max) {
  if (!item) return null;
  const compra = isValidNumberInRange(item.compra, min, max) ? item.compra : null;
  const venta = isValidNumberInRange(item.venta, min, max) ? item.venta : null;
  if (compra !== null && venta !== null) return (compra + venta) / 2;
  return venta ?? compra ?? (isValidNumberInRange(item.ultimoCierre, min, max) ? item.ultimoCierre : null);
}
async function loadLiveChileEconomicIndicators(fetchImpl = fetch) {
  const [mindicadorFeed, dolarAllFeed, awesomeFeed, brlFeed] = await Promise.all([
    fetchJsonWithTimeout("https://mindicador.cl/api", fetchImpl, 4500),
    fetchJsonWithTimeout(
      "https://cl.dolarapi.com/v1/cotizaciones",
      fetchImpl,
      4500
    ),
    fetchJsonWithTimeout(
      "https://economia.awesomeapi.com.br/json/last/BRL-CLP,USD-BRL,EUR-BRL",
      fetchImpl,
      4500
    ),
    fetchJsonWithTimeout(
      "https://open.er-api.com/v6/latest/BRL",
      fetchImpl,
      4500
    )
  ]);
  let brlToClp = FALLBACK_CHILE_INDICATORS.brlToClp;
  let ufClp = FALLBACK_CHILE_INDICATORS.ufClp;
  let utmClp = FALLBACK_CHILE_INDICATORS.utmClp;
  let usdClp = FALLBACK_CHILE_INDICATORS.usdClp;
  let usdBrl = FALLBACK_CHILE_INDICATORS.usdBrl;
  let eurClp = FALLBACK_CHILE_INDICATORS.eurClp;
  let eurBrl = FALLBACK_CHILE_INDICATORS.eurBrl;
  let ipcPct = FALLBACK_CHILE_INDICATORS.ipcPct;
  let tpmPct = FALLBACK_CHILE_INDICATORS.tpmPct;
  let changePct = null;
  let provider = FALLBACK_CHILE_INDICATORS.provider;
  const sources = [];
  let marketDate = null;
  let ufDate = null;
  let utmDate = null;
  let fxLive = false;
  let ufLive = false;
  let usdClpLive = false;
  let eurClpLive = false;
  let usdBrlLive = false;
  let eurBrlLive = false;
  let liveHits = 0;
  const dolarByCode = /* @__PURE__ */ new Map();
  if (Array.isArray(dolarAllFeed)) {
    for (const item of dolarAllFeed) {
      if (item && typeof item.moneda === "string") {
        dolarByCode.set(item.moneda.toUpperCase(), item);
      }
    }
  }
  if (mindicadorFeed && typeof mindicadorFeed === "object") {
    let mindicadorUsed = false;
    const officialUf = parseNumericStringInRange(mindicadorFeed.uf?.valor, 25e3, 9e4);
    if (officialUf !== null) {
      ufClp = Math.round(officialUf);
      ufLive = true;
      mindicadorUsed = true;
      liveHits += 1;
      if (typeof mindicadorFeed.uf?.fecha === "string") {
        ufDate = mindicadorFeed.uf.fecha;
      }
    }
    const officialUtm = parseNumericStringInRange(mindicadorFeed.utm?.valor, 45e3, 15e4);
    if (officialUtm !== null) {
      utmClp = Math.round(officialUtm);
      mindicadorUsed = true;
      liveHits += 1;
      if (typeof mindicadorFeed.utm?.fecha === "string") {
        utmDate = mindicadorFeed.utm.fecha;
      }
    }
    const officialDolar = parseNumericStringInRange(mindicadorFeed.dolar?.valor, 400, 2e3);
    if (officialDolar !== null) {
      usdClp = Math.round(officialDolar);
      usdClpLive = true;
      mindicadorUsed = true;
      liveHits += 1;
    }
    const officialEuro = parseNumericStringInRange(mindicadorFeed.euro?.valor, 500, 2500);
    if (officialEuro !== null) {
      eurClp = Math.round(officialEuro);
      eurClpLive = true;
      mindicadorUsed = true;
      liveHits += 1;
    }
    const officialIpc = parseNumericStringInRange(mindicadorFeed.ipc?.valor, -10, 25);
    if (officialIpc !== null) {
      ipcPct = Number(officialIpc.toFixed(2));
      mindicadorUsed = true;
    }
    const officialTpm = parseNumericStringInRange(mindicadorFeed.tpm?.valor, 0, 25);
    if (officialTpm !== null) {
      tpmPct = Number(officialTpm.toFixed(2));
      mindicadorUsed = true;
    }
    if (mindicadorUsed) {
      sources.push("Banco Central de Chile (Mindicador.cl)");
      if (!marketDate && typeof mindicadorFeed.fecha === "string") {
        marketDate = mindicadorFeed.fecha;
      }
    }
  }
  const awesomeBid = parseNumericStringInRange(awesomeFeed?.BRLCLP?.bid, 50, 500);
  const awesomeAsk = parseNumericStringInRange(awesomeFeed?.BRLCLP?.ask, 50, 500);
  const awesomeBrlClp = awesomeBid !== null && awesomeAsk !== null ? (awesomeBid + awesomeAsk) / 2 : awesomeBid ?? awesomeAsk;
  if (awesomeBrlClp !== null) {
    brlToClp = Number(awesomeBrlClp.toFixed(2));
    fxLive = true;
    liveHits += 1;
    provider = "AwesomeAPI (Mercado Comercial)";
    sources.push("AwesomeAPI (BRL/CLP)");
    const pct = parseNumericStringInRange(awesomeFeed?.BRLCLP?.pctChange, -50, 50);
    if (pct !== null) {
      changePct = Number(pct.toFixed(2));
    }
    if (awesomeFeed?.BRLCLP?.create_date) {
      marketDate = awesomeFeed.BRLCLP.create_date;
    }
  }
  const awesomeUsdBrl = parseNumericStringInRange(awesomeFeed?.USDBRL?.bid, 2, 12);
  if (awesomeUsdBrl !== null) {
    usdBrl = Number(awesomeUsdBrl.toFixed(2));
    usdBrlLive = true;
  }
  const awesomeEurBrl = parseNumericStringInRange(awesomeFeed?.EURBRL?.bid, 2.5, 15);
  if (awesomeEurBrl !== null) {
    eurBrl = Number(awesomeEurBrl.toFixed(2));
    eurBrlLive = true;
  }
  const dolarBrl = dolarByCode.get("BRL");
  const dolarBrlMid = pickMidQuote(dolarBrl, 50, 500);
  if (dolarBrlMid !== null) {
    if (!fxLive) {
      brlToClp = Number(dolarBrlMid.toFixed(2));
      fxLive = true;
      liveHits += 1;
      provider = "DolarAPI Chile (Mercado CLP)";
      sources.push("DolarAPI Chile (BRL/CLP)");
      if (dolarBrl?.fechaActualizacion) {
        marketDate = dolarBrl.fechaActualizacion;
      }
    }
    if (changePct === null && isValidNumberInRange(dolarBrl?.ultimoCierre, 50, 500) && dolarBrl.ultimoCierre > 0) {
      const computedPct = (dolarBrlMid - dolarBrl.ultimoCierre) / dolarBrl.ultimoCierre * 100;
      if (isValidNumberInRange(computedPct, -50, 50)) {
        changePct = Number(computedPct.toFixed(2));
      }
    }
  }
  const dolarUsd = dolarByCode.get("USD");
  const dolarUsdMid = pickMidQuote(dolarUsd, 400, 2e3);
  if (dolarUsdMid !== null) {
    usdClp = Math.round(dolarUsdMid);
    usdClpLive = true;
    liveHits += 1;
    if (!sources.some((s) => s.startsWith("DolarAPI Chile"))) {
      sources.push("DolarAPI Chile");
    }
    if (!marketDate && dolarUsd?.fechaActualizacion) {
      marketDate = dolarUsd.fechaActualizacion;
    }
  }
  const dolarEur = dolarByCode.get("EUR");
  const dolarEurMid = pickMidQuote(dolarEur, 500, 2500);
  if (!eurClpLive && dolarEurMid !== null) {
    eurClp = Math.round(dolarEurMid);
    eurClpLive = true;
    liveHits += 1;
    if (!sources.some((s) => s.startsWith("DolarAPI Chile"))) {
      sources.push("DolarAPI Chile");
    }
  }
  if (brlFeed?.result === "success" && brlFeed.rates) {
    const rawBrlClp = brlFeed.rates.CLP;
    const rawBrlUsd = brlFeed.rates.USD;
    const rawBrlEur = brlFeed.rates.EUR;
    if (!fxLive && isValidNumberInRange(rawBrlClp, 50, 500)) {
      brlToClp = Number(rawBrlClp.toFixed(2));
      fxLive = true;
      liveHits += 1;
      provider = "ExchangeRate API (Open ER)";
      sources.push("ExchangeRate API (BRL/CLP)");
    }
    if (!usdBrlLive && isValidNumberInRange(rawBrlUsd, 0.05, 1) && isValidNumberInRange(1 / rawBrlUsd, 2, 12)) {
      usdBrl = Number((1 / rawBrlUsd).toFixed(2));
      usdBrlLive = true;
    }
    if (!eurBrlLive && isValidNumberInRange(rawBrlEur, 0.04, 1) && isValidNumberInRange(1 / rawBrlEur, 2.5, 15)) {
      eurBrl = Number((1 / rawBrlEur).toFixed(2));
      eurBrlLive = true;
    }
    if (!marketDate && brlFeed.time_last_update_utc) {
      marketDate = brlFeed.time_last_update_utc;
    }
  }
  if (!ufLive) {
    const clfFeed = await fetchJsonWithTimeout(
      "https://open.er-api.com/v6/latest/CLF",
      fetchImpl,
      4e3
    );
    const rawUfClp = clfFeed?.result === "success" ? clfFeed.rates?.CLP : void 0;
    if (isValidNumberInRange(rawUfClp, 25e3, 9e4)) {
      ufClp = Math.round(rawUfClp);
      ufLive = true;
      liveHits += 1;
      sources.push("Open ER (CLF/CLP)");
    }
  }
  if (!fxLive) {
    const fawazFeed = await fetchJsonWithTimeout(
      "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/brl.json",
      fetchImpl,
      4e3
    );
    const rawFawazClp = fawazFeed?.brl?.clp;
    if (isValidNumberInRange(rawFawazClp, 50, 500)) {
      brlToClp = Number(rawFawazClp.toFixed(2));
      fxLive = true;
      liveHits += 1;
      provider = "Currency API (CDN P\xFAblico)";
      sources.push("Currency API (BRL/CLP)");
      if (!marketDate && fawazFeed?.date) {
        marketDate = fawazFeed.date;
      }
    }
  }
  if (!usdBrlLive && fxLive && usdClpLive && isValidNumberInRange(usdClp / brlToClp, 2, 12)) {
    usdBrl = Number((usdClp / brlToClp).toFixed(2));
  }
  if (!eurBrlLive && fxLive && eurClpLive && isValidNumberInRange(eurClp / brlToClp, 2.5, 15)) {
    eurBrl = Number((eurClp / brlToClp).toFixed(2));
  }
  if (!usdClpLive && fxLive && usdBrlLive && isValidNumberInRange(usdBrl * brlToClp, 400, 2e3)) {
    usdClp = Math.round(usdBrl * brlToClp);
  }
  if (!eurClpLive && fxLive && eurBrlLive && isValidNumberInRange(eurBrl * brlToClp, 500, 2500)) {
    eurClp = Math.round(eurBrl * brlToClp);
  }
  if (liveHits === 0 && chileIndicatorsCache?.data.isLive) {
    return chileIndicatorsCache.data;
  }
  const clpToBrl = Number((1 / brlToClp).toFixed(6));
  const clp1000ToBrl = Number((1e3 / brlToClp).toFixed(2));
  return {
    brlToClp,
    clpToBrl,
    clp1000ToBrl,
    ufClp,
    utmClp,
    usdClp,
    usdBrl,
    eurClp,
    eurBrl,
    ipcPct,
    tpmPct,
    immClp: CHILE_IMM_2026_CLP,
    salarioMinimoBrl: BRASIL_SALARIO_MINIMO_2026_BRL,
    changePct,
    provider: liveHits > 0 ? provider : FALLBACK_CHILE_INDICATORS.provider,
    isLive: liveHits > 0,
    sources: liveHits > 0 ? sources : FALLBACK_CHILE_INDICATORS.sources,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    marketDate,
    ufDate,
    utmDate
  };
}
async function resolveChileEconomicIndicators(wantsRefresh, fetchImpl = fetch) {
  const now = Date.now();
  if (chileIndicatorsCache && !wantsRefresh && now - chileIndicatorsCache.fetchedAtMs < INDICATORS_CACHE_TTL_MS) {
    return chileIndicatorsCache.data;
  }
  if (wantsRefresh && chileIndicatorsCache && now - lastForcedIndicatorRefreshMs < INDICATORS_REFRESH_COOLDOWN_MS) {
    return chileIndicatorsCache.data;
  }
  if (wantsRefresh) {
    lastForcedIndicatorRefreshMs = now;
  }
  const data = await loadLiveChileEconomicIndicators(fetchImpl);
  chileIndicatorsCache = { data, fetchedAtMs: Date.now() };
  return data;
}

// src/utils/exchangeRateHistory.ts
var EXCHANGE_HISTORY_RANGES = [
  { id: "7d", days: 7, labelPt: "7D", labelEs: "7D", labelEn: "7D" },
  { id: "30d", days: 30, labelPt: "30D", labelEs: "30D", labelEn: "30D" },
  { id: "90d", days: 90, labelPt: "90D", labelEs: "90D", labelEn: "90D" },
  { id: "1y", days: 365, labelPt: "1A", labelEs: "1A", labelEn: "1Y" }
];
function normalizeExchangeHistoryRange(raw) {
  const clean = (raw || "").trim().toLowerCase();
  if (clean === "7d" || clean === "30d" || clean === "90d" || clean === "1y") {
    return clean;
  }
  return "30d";
}
function getDaysForHistoryRange(range) {
  const match = EXCHANGE_HISTORY_RANGES.find((item) => item.id === range);
  return match ? match.days : 30;
}
var SHORT_MONTHS_PT = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez"
];
function formatDateParts(date, range) {
  const year = date.getUTCFullYear();
  const monthIdx = date.getUTCMonth();
  const month = String(monthIdx + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  const iso = `${year}-${month}-${day}`;
  const fullDate = `${day}/${month}/${year}`;
  const label = range === "1y" ? `${SHORT_MONTHS_PT[monthIdx]}/${String(year).slice(-2)}` : `${day}/${month}`;
  return { iso, label, fullDate };
}
function makeHistoryPoint(date, brlToClpRaw, range) {
  const safeRate = Number(Math.max(50, Math.min(500, brlToClpRaw)).toFixed(2));
  const { iso, label, fullDate } = formatDateParts(date, range);
  return {
    date: iso,
    label,
    fullDate,
    brlToClp: safeRate,
    clp1000ToBrl: Number((1e3 / safeRate).toFixed(2))
  };
}
function parseAwesomeApiDailyHistory(raw, range) {
  if (!Array.isArray(raw) || raw.length === 0) return [];
  const byIsoDate = /* @__PURE__ */ new Map();
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const bid = Number(String(entry.bid ?? "").replace(",", "."));
    const ask = Number(String(entry.ask ?? "").replace(",", "."));
    const validBid = Number.isFinite(bid) && bid >= 50 && bid <= 500 ? bid : null;
    const validAsk = Number.isFinite(ask) && ask >= 50 && ask <= 500 ? ask : null;
    const mid = validBid !== null && validAsk !== null ? (validBid + validAsk) / 2 : validBid ?? validAsk;
    if (mid === null) continue;
    let dateObj = null;
    const tsNum = Number(entry.timestamp);
    if (Number.isFinite(tsNum) && tsNum > 1e9) {
      dateObj = new Date(tsNum * 1e3);
    } else if (typeof entry.create_date === "string" && entry.create_date.trim()) {
      const parsed = Date.parse(entry.create_date.replace(" ", "T") + "Z");
      if (Number.isFinite(parsed)) {
        dateObj = new Date(parsed);
      }
    }
    if (!dateObj || Number.isNaN(dateObj.getTime())) continue;
    const point = makeHistoryPoint(dateObj, mid, range);
    if (!byIsoDate.has(point.date)) {
      byIsoDate.set(point.date, point);
    }
  }
  const sorted = Array.from(byIsoDate.values()).sort((a, b) => a.date.localeCompare(b.date));
  if (range === "1y" && sorted.length > 65) {
    const step = Math.ceil(sorted.length / 52);
    const sampled = [];
    for (let i = 0; i < sorted.length; i += step) {
      sampled.push(sorted[i]);
    }
    const last = sorted[sorted.length - 1];
    if (sampled[sampled.length - 1]?.date !== last.date) {
      sampled.push(last);
    }
    return sampled;
  }
  return sorted;
}
function buildAnchoredFallbackHistory(currentBrlToClp, range, nowMs = Date.now()) {
  const anchor = typeof currentBrlToClp === "number" && Number.isFinite(currentBrlToClp) && currentBrlToClp >= 50 && currentBrlToClp <= 500 ? Number(currentBrlToClp.toFixed(2)) : 180.05;
  const totalDays = getDaysForHistoryRange(range);
  const sampleCount = range === "7d" ? 7 : range === "30d" ? 30 : range === "90d" ? 30 : 26;
  const stepDays = totalDays / Math.max(1, sampleCount - 1);
  const amplitude = range === "7d" ? 0.012 : range === "30d" ? 0.025 : range === "90d" ? 0.038 : 0.055;
  const points = [];
  for (let i = 0; i < sampleCount; i++) {
    const daysAgo = Math.round((sampleCount - 1 - i) * stepDays);
    const d = new Date(nowMs - daysAgo * 864e5);
    const progress = i / Math.max(1, sampleCount - 1);
    const fadeToAnchor = 1 - Math.pow(progress, 2.2);
    const wave = Math.sin(i * 0.65 + totalDays * 0.07) * 0.6 + Math.cos(i * 1.15 - 0.8) * 0.4;
    const rateVal = i === sampleCount - 1 ? anchor : anchor * (1 + wave * amplitude * fadeToAnchor);
    points.push(makeHistoryPoint(d, rateVal, range));
  }
  return {
    range,
    points,
    provider: "S\xE9rie de refer\xEAncia ancorada \xE0 cota\xE7\xE3o atual",
    isLive: false,
    updatedAt: new Date(nowMs).toISOString()
  };
}

// server/routes/publicIndicatorsRouter.ts
var exchangeHistoryCache = /* @__PURE__ */ new Map();
var EXCHANGE_HISTORY_CACHE_TTL_MS = 30 * 60 * 1e3;
function createPublicIndicatorsRouter(asyncRoute2) {
  const router = Router();
  router.get("/api/health", (_req, res) => {
    res.json({ ok: true, timestamp: (/* @__PURE__ */ new Date()).toISOString() });
  });
  router.get("/sitemap.xml", (req, res) => {
    const forwardedProto = (req.get("x-forwarded-proto") || req.protocol || "https").split(",")[0].trim();
    const host = (req.get("x-forwarded-host") || req.get("host") || "dmintegrachile.com").split(",")[0].trim();
    const safeBase = `${forwardedProto === "http" || forwardedProto === "https" ? forwardedProto : "https"}://${host.replace(/[^\w.:-]/g, "")}`;
    const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    const publicRoutes = [
      { path: "/", changefreq: "weekly", priority: "1.0" },
      { path: "/diagnostico", changefreq: "weekly", priority: "0.95" },
      { path: "/ferramentas", changefreq: "weekly", priority: "0.95" },
      { path: "/quem-somos", changefreq: "monthly", priority: "0.8" },
      { path: "/videos", changefreq: "weekly", priority: "0.8" },
      { path: "/parceiros", changefreq: "weekly", priority: "0.8" },
      { path: "/seja-parceiro", changefreq: "monthly", priority: "0.75" },
      { path: "/acompanhar", changefreq: "monthly", priority: "0.7" }
    ];
    const urlsXml = publicRoutes.map(
      (r) => `  <url>
    <loc>${safeBase}${r.path}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${r.changefreq}</changefreq>
    <priority>${r.priority}</priority>
  </url>`
    ).join("\n");
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlsXml}
</urlset>
`;
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.status(200).send(xml);
  });
  router.get("/api/chile-economic-indicators", asyncRoute2(async (req, res) => {
    const wantsRefresh = req.query.refresh === "1" || req.query.refresh === "true";
    const data = await resolveChileEconomicIndicators(wantsRefresh);
    res.setHeader("Cache-Control", wantsRefresh ? "no-cache" : "public, max-age=180");
    return res.json(data);
  }));
  router.get("/api/exchange-rate/clp-brl", asyncRoute2(async (req, res) => {
    const wantsRefresh = req.query.refresh === "1" || req.query.refresh === "true";
    const data = await resolveChileEconomicIndicators(wantsRefresh);
    res.setHeader("Cache-Control", wantsRefresh ? "no-cache" : "public, max-age=180");
    return res.json({
      pair: "CLP/BRL",
      ...data
    });
  }));
  router.get("/api/exchange-rate/clp-brl/history", asyncRoute2(async (req, res) => {
    const range = normalizeExchangeHistoryRange(String(req.query.range || "30d"));
    const cached = exchangeHistoryCache.get(range);
    if (cached && Date.now() - cached.fetchedAtMs < EXCHANGE_HISTORY_CACHE_TTL_MS) {
      res.setHeader("Cache-Control", "public, max-age=900");
      return res.json(cached.payload);
    }
    const days = getDaysForHistoryRange(range);
    try {
      const resp = await fetch(`https://economia.awesomeapi.com.br/json/daily/BRL-CLP/${days}`, {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(5e3)
      });
      if (resp.ok) {
        const raw = await resp.json();
        const points = parseAwesomeApiDailyHistory(raw, range);
        if (points.length >= 4) {
          const payload = {
            range,
            points,
            provider: "AwesomeAPI (Hist\xF3rico Di\xE1rio BRL/CLP)",
            isLive: true,
            updatedAt: (/* @__PURE__ */ new Date()).toISOString()
          };
          exchangeHistoryCache.set(range, { payload, fetchedAtMs: Date.now() });
          res.setHeader("Cache-Control", "public, max-age=900");
          return res.json(payload);
        }
      }
    } catch {
    }
    const live = await resolveChileEconomicIndicators(false);
    const fallback = buildAnchoredFallbackHistory(live.brlToClp, range);
    exchangeHistoryCache.set(range, { payload: fallback, fetchedAtMs: Date.now() - 20 * 60 * 1e3 });
    res.setHeader("Cache-Control", "public, max-age=300");
    return res.json(fallback);
  }));
  return router;
}

// server/routes/mediaLibraryRouter.ts
import fs4 from "node:fs";
import path4 from "node:path";
import { Router as Router2 } from "express";

// server/imagePreprocessor.ts
import fs3 from "node:fs";
import path3 from "node:path";
var cachedSharp = null;
async function getSharp() {
  if (!cachedSharp) {
    const mod = await import("sharp");
    cachedSharp = mod.default;
  }
  return cachedSharp;
}
var RASTER_IMAGE_EXTENSIONS = /* @__PURE__ */ new Set([".jpg", ".jpeg", ".png", ".webp"]);
var CONVERTIBLE_RASTER_MIMES = /* @__PURE__ */ new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);
var MAX_INPUT_PIXELS = 64e6;
function assertPathInsideBaseDir(targetPath, baseDir) {
  const resolvedBase = path3.resolve(baseDir);
  const resolvedTarget = path3.resolve(targetPath);
  if (resolvedTarget !== resolvedBase && !resolvedTarget.startsWith(resolvedBase + path3.sep)) {
    throw new Error("Caminho de arquivo fora do diret\xF3rio permitido.");
  }
  return resolvedTarget;
}
function isRasterImageUpload(mimeType, filename) {
  const normalizedMime = (mimeType || "").trim().toLowerCase();
  const ext = path3.extname(filename || "").toLowerCase();
  return CONVERTIBLE_RASTER_MIMES.has(normalizedMime) || RASTER_IMAGE_EXTENSIONS.has(ext);
}
function getCompanionMobileWebpFilename(filename) {
  const safeName = path3.basename(filename || "");
  if (!safeName.toLowerCase().endsWith(".webp") || safeName.toLowerCase().endsWith("-640w.webp")) {
    return null;
  }
  const base = safeName.slice(0, -5);
  return `${base}-640w.webp`;
}
async function preprocessUploadedImageToWebp(params) {
  const uploadDir = path3.resolve(params.uploadDir);
  const resolvedInput = assertPathInsideBaseDir(params.inputPath, uploadDir);
  const maxWidth = params.maxWidth ?? 1280;
  const mobileWidth = params.mobileWidth ?? 640;
  const quality = params.quality ?? 82;
  const mobileQuality = params.mobileQuality ?? 80;
  if (!fs3.existsSync(resolvedInput)) {
    throw new Error("Arquivo de imagem enviado n\xE3o encontrado para pr\xE9-processamento.");
  }
  const originalStat = fs3.statSync(resolvedInput);
  const originalSizeBytes = originalStat.size;
  const inputExt = path3.extname(resolvedInput).toLowerCase();
  const baseName = path3.basename(resolvedInput, inputExt).replace(/-640w$/i, "");
  const finalFilename = `${baseName}.webp`;
  const finalOutputPath = assertPathInsideBaseDir(path3.join(uploadDir, finalFilename), uploadDir);
  const tempOutputPath = assertPathInsideBaseDir(
    path3.join(uploadDir, `${baseName}.tmp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.webp`),
    uploadDir
  );
  let mobileFilename;
  let mobileOutputPath;
  try {
    const sharp2 = await getSharp();
    const probe = sharp2(resolvedInput, { limitInputPixels: MAX_INPUT_PIXELS });
    const meta = await probe.metadata();
    const allowedFormats = /* @__PURE__ */ new Set(["jpeg", "png", "webp"]);
    if (!meta.format || !allowedFormats.has(meta.format)) {
      throw new Error("O conte\xFAdo do arquivo n\xE3o corresponde a uma imagem v\xE1lida (JPG, PNG ou WebP).");
    }
    const desktopInfo = await sharp2(resolvedInput, { limitInputPixels: MAX_INPUT_PIXELS }).rotate().resize({
      width: maxWidth,
      withoutEnlargement: true,
      fit: "inside"
    }).webp({
      quality,
      alphaQuality: 92,
      effort: 4,
      smartSubsample: true
    }).toFile(tempOutputPath);
    if (desktopInfo.width > mobileWidth) {
      mobileFilename = `${baseName}-640w.webp`;
      mobileOutputPath = assertPathInsideBaseDir(path3.join(uploadDir, mobileFilename), uploadDir);
      await sharp2(resolvedInput, { limitInputPixels: MAX_INPUT_PIXELS }).rotate().resize({
        width: mobileWidth,
        withoutEnlargement: true,
        fit: "inside"
      }).webp({
        quality: mobileQuality,
        alphaQuality: 90,
        effort: 4,
        smartSubsample: true
      }).toFile(mobileOutputPath);
    }
    fs3.renameSync(tempOutputPath, finalOutputPath);
    if (resolvedInput !== finalOutputPath && fs3.existsSync(resolvedInput)) {
      fs3.unlinkSync(resolvedInput);
    }
    const finalStat = fs3.statSync(finalOutputPath);
    const savedPercent = originalSizeBytes > 0 ? Math.max(0, Math.round((originalSizeBytes - finalStat.size) / originalSizeBytes * 100)) : 0;
    return {
      outputFilename: finalFilename,
      outputPath: finalOutputPath,
      url: `/uploads/${finalFilename}`,
      mobileFilename,
      mobilePath: mobileOutputPath,
      mobileUrl: mobileFilename ? `/uploads/${mobileFilename}` : void 0,
      width: desktopInfo.width,
      height: desktopInfo.height,
      sizeBytes: finalStat.size,
      originalSizeBytes,
      savedPercent,
      mimeType: "image/webp",
      convertedToWebp: true
    };
  } catch (err) {
    for (const candidate of [tempOutputPath, mobileOutputPath, resolvedInput]) {
      if (candidate && fs3.existsSync(candidate)) {
        try {
          fs3.unlinkSync(candidate);
        } catch {
        }
      }
    }
    throw err instanceof Error ? err : new Error("Falha ao converter imagem enviada para WebP.");
  }
}

// server/routes/mediaLibraryRouter.ts
function createMediaLibraryRouter({
  uploadDir,
  requireAuth: requireAuth2,
  requireRole: requireRole2
}) {
  const router = Router2();
  const deleteUploadedFileWithCompanion = (rawFilename) => {
    const safeName = path4.basename(rawFilename || "");
    if (!safeName || safeName.includes("..") || safeName !== rawFilename) {
      throw new Error("Nome de arquivo inv\xE1lido.");
    }
    const fullPath = assertPathInsideBaseDir(path4.join(uploadDir, safeName), uploadDir);
    if (!fs4.existsSync(fullPath)) {
      return false;
    }
    fs4.unlinkSync(fullPath);
    const companion = getCompanionMobileWebpFilename(safeName);
    if (companion) {
      const companionPath = assertPathInsideBaseDir(path4.join(uploadDir, companion), uploadDir);
      if (fs4.existsSync(companionPath)) {
        fs4.unlinkSync(companionPath);
      }
    }
    return true;
  };
  router.get("/api/media", requireAuth2, requireRole2(["admin", "consultor", "assistente"]), (_req, res) => {
    try {
      const entries = fs4.readdirSync(uploadDir, { withFileTypes: true });
      const items = entries.filter(
        (e) => e.isFile() && /\.(png|jpe?g|webp|svg|ico)$/i.test(e.name) && !e.name.toLowerCase().endsWith("-640w.webp")
      ).map((e) => {
        const st = fs4.statSync(assertPathInsideBaseDir(path4.join(uploadDir, e.name), uploadDir));
        return {
          filename: e.name,
          url: `/uploads/${e.name}`,
          size: st.size,
          createdAt: st.mtime.toISOString(),
          updatedAt: st.mtime.toISOString()
        };
      }).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      res.json({ items, files: items });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Erro ao listar m\xEDdias." });
    }
  });
  router.delete("/api/media/:filename", requireAuth2, requireRole2(["admin"]), (req, res) => {
    try {
      const deleted = deleteUploadedFileWithCompanion(req.params.filename || "");
      if (!deleted) {
        res.status(404).json({ error: "Arquivo n\xE3o encontrado." });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Nome de arquivo inv\xE1lido." });
    }
  });
  router.delete("/api/uploads/:filename", requireAuth2, requireRole2(["admin", "consultor"]), (req, res) => {
    try {
      const deleted = deleteUploadedFileWithCompanion(req.params.filename || "");
      res.json({ ok: true, deleted });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Nome de arquivo inv\xE1lido." });
    }
  });
  return router;
}

// server/routes/b2bRouter.ts
import multer from "multer";
import { Router as Router3 } from "express";

// server/geminiB2BSearch.ts
import { GoogleGenAI as GoogleGenAI2, ThinkingLevel as ThinkingLevel2 } from "@google/genai";

// src/utils/partnerHelpers.ts
function normalizePartnerExternalUrl(raw) {
  const trimmed = (raw || "").trim();
  if (!trimmed) return null;
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return null;
  }
  let candidate = trimmed;
  if (candidate.startsWith("@")) {
    const handle = candidate.slice(1).replace(/[^a-zA-Z0-9._]/g, "");
    if (!handle) return null;
    candidate = `https://instagram.com/${handle}`;
  } else if (!/^https?:\/\//i.test(candidate)) {
    if (candidate.includes(" ") || !candidate.includes(".")) {
      return null;
    }
    candidate = `https://${candidate}`;
  }
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    if (!parsed.hostname || !parsed.hostname.includes(".")) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

// src/utils/trustedPartnersShowcase.ts
var PARTNER_PORTRAIT_BY_SPECIALTY = {
  imobiliaria: "/src/assets/images/partner_realtor_santiago_1795859850837.jpg",
  traducao: "/src/assets/images/partner_translator_legal_1795859849850.jpg",
  contabilidade: "/src/assets/images/partner_accountant_spa_1795859851403.jpg",
  advocacia: "/src/assets/images/partner_lawyer_binational_1795859853922.jpg",
  cambio: "/src/assets/images/partner_fx_exchange_chile_1795862396281.jpg",
  rh: "/src/assets/images/partners_executive_santiago_1795383896419.jpg"
};
var PARTNER_STUDIO_PORTRAIT_PRESETS = [
  {
    id: "studio_rh",
    label: "Recrutamento & RH Executivo",
    categoryHint: "Recrutamento / RH",
    url: PARTNER_PORTRAIT_BY_SPECIALTY.rh
  },
  {
    id: "studio_imob",
    label: "Corretor / Imobili\xE1ria Santiago",
    categoryHint: "Imobili\xE1ria",
    url: PARTNER_PORTRAIT_BY_SPECIALTY.imobiliaria
  },
  {
    id: "studio_adv",
    label: "Advocacia Binacional",
    categoryHint: "Escrit\xF3rio de Advocacia",
    url: PARTNER_PORTRAIT_BY_SPECIALTY.advocacia
  },
  {
    id: "studio_cont",
    label: "Contabilidade & SpA Chile",
    categoryHint: "Contabilidade / Abertura Empresa",
    url: PARTNER_PORTRAIT_BY_SPECIALTY.contabilidade
  },
  {
    id: "studio_trad",
    label: "Tradu\xE7\xE3o & Documental",
    categoryHint: "Tradutor Juramentado",
    url: PARTNER_PORTRAIT_BY_SPECIALTY.traducao
  },
  {
    id: "studio_cambio",
    label: "C\xE2mbio & Remessas",
    categoryHint: "Contabilidade / Abertura Empresa",
    url: PARTNER_PORTRAIT_BY_SPECIALTY.cambio
  }
];
var CURATED_TRUSTED_PARTNER_PROFILES = [
  {
    id: "parceiro-imobiliario-chile",
    category: "Imobili\xE1ria",
    portraitUrl: PARTNER_PORTRAIT_BY_SPECIALTY.imobiliaria,
    portraitAltPt: "Especialista imobili\xE1ria parceira em Santiago do Chile com vista para a Cordilheira",
    portraitAltEs: "Especialista inmobiliaria aliada en Santiago de Chile con vista a la Cordillera",
    sealCodePt: "Selo Curadoria D&M \xB7 Imobili\xE1rio",
    sealCodeEs: "Sello Curadur\xEDa D&M \xB7 Inmobiliario",
    kickerPt: "Indica\xE7\xE3o Imobili\xE1ria Curada",
    kickerEs: "Derivaci\xF3n Inmobiliaria Curada",
    titlePt: "Corretores & Imobili\xE1rias de Confian\xE7a",
    titleEs: "Corredores e Inmobiliarias de Confianza",
    regionPt: "Santiago (Providencia, Las Condes, \xD1u\xF1oa) & Regi\xF5es",
    regionEs: "Santiago (Providencia, Las Condes, \xD1u\xF1oa) y Regiones",
    summaryPt: "Profissionais independentes no mercado imobili\xE1rio chileno indicados para orientar busca de apartamentos, visitas e leitura de requisitos locais.",
    summaryEs: "Profesionales independientes del mercado inmobiliario chileno recomendados para orientar b\xFAsqueda de vivienda, visitas y requisitos locales.",
    bridgeNotePt: "Atuamos como ponte de indica\xE7\xE3o direta para parceiros imobili\xE1rios independentes, com an\xE1lise, visitas e contrata\xE7\xE3o conduzidas diretamente entre cliente e corretor.",
    bridgeNoteEs: "Actuamos como puente de derivaci\xF3n directa hacia aliados inmobiliarios independientes, con b\xFAsqueda, visitas y contrataci\xF3n directa entre cliente y corredor.",
    validationChecksPt: [
      "Hist\xF3rico e \xE9tica comercial verificados",
      "Experi\xEAncia real com rec\xE9m-chegados brasileiros",
      "Contrata\xE7\xE3o e proposta 100% diretas"
    ],
    validationChecksEs: [
      "Historial y \xE9tica comercial verificados",
      "Experiencia real con brasile\xF1os reci\xE9n llegados",
      "Contrataci\xF3n y propuesta 100% directas"
    ],
    whatsappTopicPt: "indica\xE7\xE3o de parceiro imobili\xE1rio de confian\xE7a no Chile",
    whatsappTopicEs: "derivaci\xF3n a un aliado inmobiliario de confianza en Chile"
  },
  {
    id: "parceiro-traducao-juramentada",
    category: "Tradutor Juramentado",
    portraitUrl: PARTNER_PORTRAIT_BY_SPECIALTY.traducao,
    portraitAltPt: "Tradutora juramentada parceira conferindo certid\xF5es oficiais em escrit\xF3rio",
    portraitAltEs: "Traductora jurada aliada revisando certificados oficiales en su estudio",
    sealCodePt: "Selo Curadoria D&M \xB7 Documental",
    sealCodeEs: "Sello Curadur\xEDa D&M \xB7 Documental",
    kickerPt: "Documenta\xE7\xE3o & Tradu\xE7\xE3o Oficial",
    kickerEs: "Documentaci\xF3n y Traducci\xF3n Oficial",
    titlePt: "Tradutores Juramentados PT\u2013ES",
    titleEs: "Traductores Jurados PT\u2013ES",
    regionPt: "Atendimento Digital Brasil & Chile",
    regionEs: "Atenci\xF3n Digital Brasil y Chile",
    summaryPt: "Tradutores p\xFAblicos habilitados indicados para tradu\xE7\xE3o juramentada de certid\xF5es civis, diplomas, procura\xE7\xF5es e documentos exigidos.",
    summaryEs: "Traductores p\xFAblicos habilitados recomendados para traducci\xF3n oficial de certificados civiles, diplomas y documentos exigidos.",
    bridgeNotePt: "A D&M orienta quais documentos exigem tradu\xE7\xE3o no seu visto; a contrata\xE7\xE3o do tradutor e o or\xE7amento s\xE3o feitos diretamente com o profissional.",
    bridgeNoteEs: "D&M orienta qu\xE9 documentos requieren traducci\xF3n en tu visa; la contrataci\xF3n y el presupuesto se acuerdan directamente con el traductor.",
    validationChecksPt: [
      "Registro oficial em Junta Comercial / credenciamento",
      "Padr\xE3o t\xE9cnico aceito nos tr\xE2mites migrat\xF3rios",
      "Or\xE7amento direto sem intermedi\xE1rios"
    ],
    validationChecksEs: [
      "Registro oficial y habilitaci\xF3n verificada",
      "Est\xE1ndar t\xE9cnico aceptado en tr\xE1mites migratorios",
      "Presupuesto directo sin intermediarios"
    ],
    whatsappTopicPt: "indica\xE7\xE3o de tradutor juramentado PT\u2013ES",
    whatsappTopicEs: "derivaci\xF3n a traductor jurado PT\u2013ES"
  },
  {
    id: "parceiro-contabilidade-spa",
    category: "Contabilidade / Abertura Empresa",
    portraitUrl: PARTNER_PORTRAIT_BY_SPECIALTY.contabilidade,
    portraitAltPt: "Contador parceiro em escrit\xF3rio corporativo no centro financeiro de Santiago",
    portraitAltEs: "Contador aliado en oficina corporativa del distrito financiero de Santiago",
    sealCodePt: "Selo Curadoria D&M \xB7 Tribut\xE1rio",
    sealCodeEs: "Sello Curadur\xEDa D&M \xB7 Tributario",
    kickerPt: "Empresas & Tributa\xE7\xE3o no Chile",
    kickerEs: "Empresas y Tributaci\xF3n en Chile",
    titlePt: "Contadores & Especialistas SpA / SII",
    titleEs: "Contadores y Especialistas SpA / SII",
    regionPt: "Santiago & Atendimento Remoto Chile",
    regionEs: "Santiago y Atenci\xF3n Remota Chile",
    summaryPt: "Contadores independentes indicados para constitui\xE7\xE3o de empresa (SpA), in\xEDcio de atividades no SII e planejamento fiscal p\xF3s-RUT.",
    summaryEs: "Contadores independientes recomendados para constituci\xF3n de empresa (SpA), inicio de actividades en el SII y planificaci\xF3n tributaria.",
    bridgeNotePt: "Nossa assessoria encerra no Visto e RUT; para demandas cont\xE1beis e empresariais, fazemos a ponte com contadores selecionados.",
    bridgeNoteEs: "Nuestra asesor\xEDa llega hasta Visa y RUT; para necesidades contables y societarias, hacemos el puente con contadores seleccionados.",
    validationChecksPt: [
      "Atua\xE7\xE3o regular junto ao SII chileno",
      "Clareza em honor\xE1rios e obriga\xE7\xF5es mensais",
      "V\xEDnculo contratual independente da D&M"
    ],
    validationChecksEs: [
      "Pr\xE1ctica regular ante el SII chileno",
      "Claridad en honorarios y obligaciones mensuales",
      "V\xEDnculo contractual independiente de D&M"
    ],
    whatsappTopicPt: "indica\xE7\xE3o de contador parceiro no Chile (SpA / SII)",
    whatsappTopicEs: "derivaci\xF3n a contador aliado en Chile (SpA / SII)"
  },
  {
    id: "parceiro-advocacia-contratual",
    category: "Escrit\xF3rio de Advocacia",
    portraitUrl: PARTNER_PORTRAIT_BY_SPECIALTY.advocacia,
    portraitAltPt: "Advogado parceiro binacional em escrit\xF3rio jur\xEDdico especializado em contratos",
    portraitAltEs: "Abogado aliado binacional en estudio jur\xEDdico especializado en contratos",
    sealCodePt: "Selo Curadoria D&M \xB7 Jur\xEDdico",
    sealCodeEs: "Sello Curadur\xEDa D&M \xB7 Legal",
    kickerPt: "Apoio Jur\xEDdico Complementar",
    kickerEs: "Apoyo Jur\xEDdico Complementario",
    titlePt: "Advocacia Contratual & Patrimonial",
    titleEs: "Abogac\xEDa Contractual y Patrimonial",
    regionPt: "Brasil & Chile \xB7 Atua\xE7\xE3o Binacional",
    regionEs: "Brasil y Chile \xB7 Pr\xE1ctica Binacional",
    summaryPt: "Escrit\xF3rios independentes indicados para revis\xE3o de contratos de loca\xE7\xE3o ou compra, demandas c\xEDveis, societ\xE1rias ou trabalhistas.",
    summaryEs: "Estudios independientes recomendados para revisi\xF3n de contratos de arriendo o compraventa, asuntos civiles, societarios o laborales.",
    bridgeNotePt: "Atuamos como ponte transparente quando surgem demandas jur\xEDdicas fora da assessoria administrativa de imigra\xE7\xE3o (SERMIG e RUT).",
    bridgeNoteEs: "Actuamos como puente transparente cuando surgen asuntos legales fuera de la asesor\xEDa administrativa de inmigraci\xF3n (SERMIG y RUT).",
    validationChecksPt: [
      "Profissionais devidamente habilitados no pa\xEDs de atua\xE7\xE3o",
      "An\xE1lise imparcial de contratos e riscos locais",
      "Atendimento e procura\xE7\xE3o direta com o escrit\xF3rio"
    ],
    validationChecksEs: [
      "Profesionales debidamente habilitados en su jurisdicci\xF3n",
      "Revisi\xF3n imparcial de contratos y riesgos locales",
      "Atenci\xF3n y mandato directo con el estudio"
    ],
    whatsappTopicPt: "indica\xE7\xE3o de advogado parceiro para demandas contratuais ou imobili\xE1rias",
    whatsappTopicEs: "derivaci\xF3n a abogado aliado para contratos o asuntos patrimoniales"
  },
  {
    id: "parceiro-rh-empregabilidade",
    category: "Recrutamento / RH",
    portraitUrl: PARTNER_PORTRAIT_BY_SPECIALTY.rh,
    portraitAltPt: "Especialistas de recrutamento e recoloca\xE7\xE3o profissional parceiros em Santiago do Chile",
    portraitAltEs: "Especialistas de reclutamiento y empleabilidad aliados en Santiago de Chile",
    sealCodePt: "Selo Curadoria D&M \xB7 RH & Carreira",
    sealCodeEs: "Sello Curadur\xEDa D&M \xB7 RR.HH. y Carrera",
    kickerPt: "Empregabilidade & Recoloca\xE7\xE3o no Chile",
    kickerEs: "Empleabilidad y Recolocaci\xF3n en Chile",
    titlePt: "Consultorias de RH & Recrutamento Binacional",
    titleEs: "Consultoras de RR.HH. y Reclutamiento Binacional",
    regionPt: "Santiago, Regi\xF5es & Vagas Remotas",
    regionEs: "Santiago, Regiones y Vacantes Remotas",
    summaryPt: "Empresas de RH, headhunters e especialistas em carreira independentes para adapta\xE7\xE3o de curr\xEDculo ao padr\xE3o chileno, preparo para entrevistas e conex\xE3o com vagas locais.",
    summaryEs: "Empresas de RR.HH., headhunters y especialistas de carrera independientes para adaptaci\xF3n de CV al est\xE1ndar chileno, preparaci\xF3n de entrevistas y conexi\xF3n con ofertas locales.",
    bridgeNotePt: "A D&M cuida exclusivamente do seu Visto e RUT (habilita\xE7\xE3o legal para trabalhar). Empregabilidade e processos seletivos s\xE3o conduzidos de forma independente pelas empresas de RH parceiras, sem promessa de contrata\xE7\xE3o garantida.",
    bridgeNoteEs: "D&M gestiona exclusivamente tu Visa y RUT (habilitaci\xF3n legal para trabajar). La empleabilidad y selecci\xF3n dependen de forma independiente de las empresas de RR.HH. aliadas, sin promesa de contrataci\xF3n garantizada.",
    validationChecksPt: [
      "Experi\xEAncia com inser\xE7\xE3o de profissionais estrangeiros no Chile",
      "Orienta\xE7\xE3o pr\xE1tica para mercado local e entrevistas em espanhol",
      "V\xEDnculo e contrata\xE7\xE3o 100% diretos com a consultoria de RH"
    ],
    validationChecksEs: [
      "Experiencia en inserci\xF3n de talento extranjero en Chile",
      "Gu\xEDa pr\xE1ctica para el mercado local y entrevistas laborales",
      "V\xEDnculo y contrataci\xF3n 100% directos con la consultora de RR.HH."
    ],
    whatsappTopicPt: "indica\xE7\xE3o de empresa de RH / recrutamento parceira no Chile",
    whatsappTopicEs: "derivaci\xF3n a empresa de RR.HH. / reclutamiento aliada en Chile"
  }
];

// src/utils/b2bProspection.ts
var MANDATORY_B2B_SIGNATURE = [
  "Atentamente,",
  "",
  "Deivison Joaquim",
  "Consultor T\xE9cnico | D&M Integra Chile",
  "WhatsApp: +55 (21) 99872-3702",
  "dmintegrachile.vercel.app"
].join("\n");
var CHILE_REGION_PRESETS = [
  "Regi\xF3n de La Araucan\xEDa (Villarrica, Puc\xF3n, Temuco)",
  "Regi\xF3n de Los Lagos (Puerto Varas, Puerto Montt, Chilo\xE9)",
  "Regi\xF3n Metropolitana (Santiago, Las Condes, Providencia)",
  "Regi\xF3n de Valpara\xEDso (Vi\xF1a del Mar, Conc\xF3n, Valpara\xEDso)",
  "Regi\xF3n del Biob\xEDo (Concepci\xF3n, San Pedro de la Paz)",
  "Regi\xF3n de Coquimbo (La Serena, Coquimbo)",
  "Regi\xF3n de Los R\xEDos (Valdivia)",
  "Regi\xF3n de Antofagasta (Antofagasta, Calama)",
  "Regi\xF3n de Tarapac\xE1 (Iquique)",
  "Regi\xF3n de O'Higgins (Rancagua, Machal\xED)",
  "Regi\xF3n del Maule (Talca, Curic\xF3)",
  "Regi\xF3n de Magallanes (Punta Arenas)",
  "Todo o Chile (Principais Cidades)"
];
var CHILE_NICHE_PRESETS = [
  "Corredoras de Propiedades",
  "Gesti\xF3n Inmobiliaria",
  "Contabilidad y Creaci\xF3n de Empresas (SpA)",
  "Relocation y Asesor\xEDa a Extranjeros",
  "Seguros de Salud y Viaje",
  "Reclutamiento y Selecci\xF3n (RR.HH.)",
  "Estudios Jur\xEDdicos",
  "Traducciones Juramentadas y Notar\xEDas",
  "Colegios Internacionales e Idiomas",
  "Agencias de Turismo y Hospitalidad",
  "Arquitectura y Construcci\xF3n",
  "Salud y Cl\xEDnicas Privadas"
];
var BLOCKED_EMAIL_DOMAINS = /* @__PURE__ */ new Set([
  "example.com",
  "example.cl",
  "example.org",
  "example.net",
  "test.com",
  "test.cl",
  "dominio.cl",
  "dominio.com",
  "tudominio.cl",
  "tuempresa.cl",
  "empresa.cl",
  "empresa.com",
  "correo.cl",
  "correo.com",
  "email.com",
  "email.cl",
  "mail.com",
  "placeholder.com",
  "invalid.com",
  "localhost",
  "sentry.io",
  "wixpress.com"
]);
var BLOCKED_LOCAL_PARTS = /* @__PURE__ */ new Set([
  "noreply",
  "no-reply",
  "donotreply",
  "do-not-reply",
  "mailer-daemon",
  "postmaster",
  "example",
  "ejemplo",
  "usuario",
  "tuemail",
  "seuemail",
  "test",
  "teste",
  "xxxx"
]);
function normalizeProspectEmail(raw) {
  return String(raw || "").trim().toLowerCase();
}
function isRealBusinessEmail(raw) {
  const email = normalizeProspectEmail(raw);
  if (!email || email.length < 6 || email.length > 200) return false;
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,24}$/.test(email)) return false;
  const [localPart, domain] = email.split("@");
  if (!localPart || !domain) return false;
  if (domain.includes("..") || localPart.startsWith(".") || localPart.endsWith(".")) return false;
  if (BLOCKED_EMAIL_DOMAINS.has(domain)) return false;
  if (BLOCKED_LOCAL_PARTS.has(localPart)) return false;
  if (/(example|ejemplo|placeholder|ficticio|inventado|dominio|tuempresa)/i.test(domain)) {
    return false;
  }
  return true;
}
function deduplicateProspectBatch(candidates, existingEmails, defaults, maxResults = 10) {
  const seen = /* @__PURE__ */ new Set();
  for (const existing of existingEmails) {
    const norm = normalizeProspectEmail(existing);
    if (norm) seen.add(norm);
  }
  const accepted = [];
  let discardedDuplicates = 0;
  let discardedInvalid = 0;
  for (const item of candidates) {
    const empresa = String(item.empresa || "").trim().slice(0, 180);
    const email = normalizeProspectEmail(item.email);
    const normalizedSource = normalizePartnerExternalUrl(item.fonteVerificada) || normalizePartnerExternalUrl(item.siteOuRede);
    const normalizedSite = normalizePartnerExternalUrl(item.siteOuRede) || normalizedSource;
    if (empresa.length < 2 || !isRealBusinessEmail(email) || !normalizedSource) {
      discardedInvalid++;
      continue;
    }
    if (seen.has(email)) {
      discardedDuplicates++;
      continue;
    }
    seen.add(email);
    accepted.push({
      empresa,
      responsavel: String(item.responsavel || "Equipo Directivo").trim().slice(0, 140) || "Equipo Directivo",
      regiao: String(item.regiao || defaults.regiao).trim().slice(0, 140) || defaults.regiao,
      nicho: String(item.nicho || defaults.nicho).trim().slice(0, 120) || defaults.nicho,
      email,
      siteOuRede: normalizedSite || normalizedSource,
      fonteVerificada: normalizedSource
    });
    if (accepted.length >= maxResults) break;
  }
  return { accepted, discardedDuplicates, discardedInvalid };
}
function buildStandardSpanishB2BEmail(input) {
  const empresa = input.empresa.trim();
  const responsavel = (input.responsavel || "").trim();
  const regiao = input.regiao.trim() || "Chile";
  const hasNamedPerson = responsavel.length >= 2 && !/^(equipo|equipe|contacto|contato|administraci[oó]n|gerencia|sin especificar|n\/a)/i.test(
    responsavel
  );
  const greeting = hasNamedPerson ? `Estimado/a ${responsavel} y equipo de ${empresa},` : `Estimado equipo de ${empresa},`;
  const subject = `Propuesta de Alianza B2B \xB7 D&M Integra Chile & ${empresa} (${regiao})`;
  const body = [
    greeting,
    "",
    `Les escribo desde D&M Integra Chile \u2013 Relocation & Assessoria con el prop\xF3sito de proponer una alianza estrat\xE9gica de Referidos Seleccionados y Rec\xEDprocos para atender a familias, profesionales e inversionistas brasile\xF1os que est\xE1n estableci\xE9ndose en ${regiao}.`,
    "",
    "Nuestra metodolog\xEDa de trabajo est\xE1 dise\xF1ada para generar sinergia real sin fricciones comerciales:",
    "\u2022 Foco exclusivo en migraci\xF3n: D&M Integra Chile act\xFAa exclusivamente en la asesor\xEDa migratoria (Visas SERMIG y obtenci\xF3n de RUT), sin competir en el rubro de nuestros socios.",
    "\u2022 Clientes precalificados: Derivamos a clientes que ya pasaron por nuestro diagn\xF3stico t\xE9cnico y ecosistema digital, con situaci\xF3n migratoria y objetivos claros en Chile.",
    "\u2022 Incorporaci\xF3n sin costo y 100% de autonomia: La contrataci\xF3n y negociaci\xF3n se realizan directamente entre el cliente y su empresa, preservando totalmente su independencia operativa y tarifaria.",
    "\u2022 Cumplimiento normativo: Operamos con protocolos transparentes y respeto estricto a la LGPD (Brasil) y a la Ley 19.628 sobre Protecci\xF3n de la Vida Privada (Chile).",
    "\u2022 Visibilidad verificada: Nuestros aliados homologados cuentan con perfil verificado en nuestra vitrina institucional: https://dmintegrachile.vercel.app/parceiros",
    "",
    "Adjunto nuestra presentaci\xF3n institucional con los detalles de la alianza. Si les resulta de inter\xE9s sumarse a nuestra red de socios en la regi\xF3n, pueden responder directamente este correo o registrar sus datos en:",
    "https://dmintegrachile.vercel.app/seja-parceiro",
    "",
    "Quedo a total disposici\xF3n para coordinar una breve conversaci\xF3n esta semana.",
    "",
    MANDATORY_B2B_SIGNATURE
  ].join("\n");
  return { subject, body };
}
function ensureMandatoryB2BSignature(rawBody) {
  const trimmed = String(rawBody || "").trim();
  if (!trimmed) return MANDATORY_B2B_SIGNATURE;
  const stripped = trimmed.replace(/\n*Atentamente,[\s\S]*$/i, "").replace(/\n*Saludos cordiales,[\s\S]*$/i, "").trim();
  return `${stripped}

${MANDATORY_B2B_SIGNATURE}`;
}
function buildSpanishFollowUpB2BEmail(input) {
  const empresa = input.empresa.trim();
  const responsavel = (input.responsavel || "").trim();
  const regiao = input.regiao.trim() || "Chile";
  const hasNamedPerson = responsavel.length >= 2 && !/^(equipo|equipe|contacto|contato|administraci[oó]n|gerencia|sin especificar|n\/a)/i.test(
    responsavel
  );
  const greeting = hasNamedPerson ? `Estimado/a ${responsavel},` : `Estimado equipo de ${empresa},`;
  const subject = `Seguimiento \xB7 Alianza B2B sin costo en ${regiao} (D&M Integra Chile & ${empresa})`;
  const body = [
    greeting,
    "",
    `Espero que se encuentren muy bien. Retomo brevemente mi correo anterior para saber si tuvieron oportunidad de revisar nuestra propuesta de alianza de Referidos Seleccionados y Rec\xEDprocos para atender a clientes brasile\xF1os que se est\xE1n trasladando a ${regiao}.`,
    "",
    "Solo para resumir en dos l\xEDneas:",
    "\u2022 Sin costo de incorporaci\xF3n ni exclusividad, manteniendo 100% de su autonom\xEDa comercial y tarifaria.",
    "\u2022 Nosotros nos encargamos exclusivamente de la parte migratoria (SERMIG y RUT) y derivamos clientes ya precalificados hacia su equipo.",
    "",
    "Pueden revisar nuestra vitrina de aliados en https://dmintegrachile.vercel.app/parceiros o confirmar inter\xE9s directamente en https://dmintegrachile.vercel.app/seja-parceiro.",
    "",
    "\xBFLes acomodar\xEDa una llamada breve de 10 minutos esta semana o prefieren que les env\xEDe alg\xFAn detalle adicional por aqu\xED?",
    "",
    MANDATORY_B2B_SIGNATURE
  ].join("\n");
  return { subject, body };
}
var B2B_CAMPAIGN_PLAYBOOKS = [
  {
    id: "sul_imobiliario",
    titulo: "Sul do Chile \xB7 Imobili\xE1rias & Relocation",
    resumo: "Corredoras em Villarrica/Puc\xF3n, Puerto Varas e Valdivia + gest\xE3o imobili\xE1ria",
    etapas: [
      { regiao: CHILE_REGION_PRESETS[0], nicho: CHILE_NICHE_PRESETS[0], quantidade: 10 },
      { regiao: CHILE_REGION_PRESETS[1], nicho: CHILE_NICHE_PRESETS[0], quantidade: 10 },
      { regiao: CHILE_REGION_PRESETS[6], nicho: CHILE_NICHE_PRESETS[0], quantidade: 8 }
    ]
  },
  {
    id: "santiago_corporativo",
    titulo: "Santiago \xB7 Contabilidade SpA, Jur\xEDdico & Relocation",
    resumo: "Escrit\xF3rios cont\xE1beis, jur\xEDdicos e assessoria corporativa para investidores",
    etapas: [
      { regiao: CHILE_REGION_PRESETS[2], nicho: CHILE_NICHE_PRESETS[2], quantidade: 10 },
      { regiao: CHILE_REGION_PRESETS[2], nicho: CHILE_NICHE_PRESETS[6], quantidade: 10 },
      { regiao: CHILE_REGION_PRESETS[2], nicho: CHILE_NICHE_PRESETS[3], quantidade: 8 }
    ]
  },
  {
    id: "litoral_relocation",
    titulo: "Vi\xF1a del Mar, Valpara\xEDso & La Serena \xB7 Moradia & Sa\xFAde",
    resumo: "Imobili\xE1rias e corretoras de seguros no litoral central e norte chico",
    etapas: [
      { regiao: CHILE_REGION_PRESETS[3], nicho: CHILE_NICHE_PRESETS[0], quantidade: 10 },
      { regiao: CHILE_REGION_PRESETS[3], nicho: CHILE_NICHE_PRESETS[4], quantidade: 8 },
      { regiao: CHILE_REGION_PRESETS[5], nicho: CHILE_NICHE_PRESETS[0], quantidade: 10 }
    ]
  },
  {
    id: "talento_rh",
    titulo: "Talento & Carreira \xB7 RR.HH. & Educa\xE7\xE3o no Chile",
    resumo: "Consultorias de RR.HH. em Santiago, Concepci\xF3n e Vi\xF1a del Mar + idiomas",
    etapas: [
      { regiao: CHILE_REGION_PRESETS[2], nicho: CHILE_NICHE_PRESETS[5], quantidade: 10 },
      { regiao: CHILE_REGION_PRESETS[4], nicho: CHILE_NICHE_PRESETS[5], quantidade: 8 },
      { regiao: CHILE_REGION_PRESETS[2], nicho: CHILE_NICHE_PRESETS[8], quantidade: 8 }
    ]
  },
  {
    id: "norte_mineracao_empresas",
    titulo: "Norte Grande \xB7 Antofagasta & Iquique B2B",
    resumo: "Corredoras, contabilidade e assessoria jur\xEDdica nos polos de minera\xE7\xE3o e com\xE9rcio",
    etapas: [
      { regiao: CHILE_REGION_PRESETS[7], nicho: CHILE_NICHE_PRESETS[0], quantidade: 10 },
      { regiao: CHILE_REGION_PRESETS[7], nicho: CHILE_NICHE_PRESETS[2], quantidade: 8 },
      { regiao: CHILE_REGION_PRESETS[8], nicho: CHILE_NICHE_PRESETS[6], quantidade: 8 }
    ]
  },
  {
    id: "chile_completo_imobiliario",
    titulo: "Varredura Nacional \xB7 Imobili\xE1rias em 4 Polos do Chile",
    resumo: "Capta\xE7\xE3o em escala nas 4 maiores regi\xF5es procuradas por brasileiros no Chile",
    etapas: [
      { regiao: CHILE_REGION_PRESETS[2], nicho: CHILE_NICHE_PRESETS[0], quantidade: 10 },
      { regiao: CHILE_REGION_PRESETS[3], nicho: CHILE_NICHE_PRESETS[0], quantidade: 8 },
      { regiao: CHILE_REGION_PRESETS[4], nicho: CHILE_NICHE_PRESETS[0], quantidade: 8 },
      { regiao: CHILE_REGION_PRESETS[1], nicho: CHILE_NICHE_PRESETS[0], quantidade: 8 }
    ]
  }
];
function buildSpanishFollowUp2B2BEmail(input) {
  const empresa = input.empresa.trim();
  const responsavel = (input.responsavel || "").trim();
  const regiao = input.regiao.trim() || "Chile";
  const hasNamedPerson = responsavel.length >= 2 && !/^(equipo|equipe|contacto|contato|administraci[oó]n|gerencia|sin especificar|n\/a)/i.test(
    responsavel
  );
  const greeting = hasNamedPerson ? `Estimado/a ${responsavel},` : `Estimado equipo de ${empresa},`;
  const subject = `Cierre de consulta \xB7 Red de Aliados en ${regiao} (${empresa})`;
  const body = [
    greeting,
    "",
    `Les escribo por \xFAltima vez para no recargar su bandeja. Estamos cerrando el cupo de socios homologados en ${regiao} para derivar a clientes brasile\xF1os que buscan servicios de ${input.nicho.trim() || "su especialidad"} ya con su proceso migratorio encaminado.`,
    "",
    "Si hoy no es prioridad, no hay ning\xFAn inconveniente. En caso de que les interese evaluar la alianza sin costo ni exclusividad m\xE1s adelante, pueden dejar sus datos en 1 minuto aqu\xED:",
    "https://dmintegrachile.vercel.app/seja-parceiro",
    "",
    "Muchas gracias por su tiempo y mucho \xE9xito en sus proyectos.",
    "",
    MANDATORY_B2B_SIGNATURE
  ].join("\n");
  return { subject, body };
}
function buildB2BDraftByStage(input) {
  if (input.stage === "followup_1") return buildSpanishFollowUpB2BEmail(input);
  if (input.stage === "followup_2") return buildSpanishFollowUp2B2BEmail(input);
  return buildStandardSpanishB2BEmail(input);
}
var FREE_WEBMAIL_DOMAINS = /* @__PURE__ */ new Set([
  "gmail.com",
  "googlemail.com",
  "hotmail.com",
  "hotmail.cl",
  "outlook.com",
  "outlook.cl",
  "live.com",
  "live.cl",
  "yahoo.com",
  "yahoo.es",
  "yahoo.com.br",
  "icloud.com",
  "me.com",
  "proton.me",
  "protonmail.com",
  "aol.com"
]);
function getProspectEmailDomain(email) {
  const norm = normalizeProspectEmail(email);
  const atIdx = norm.indexOf("@");
  return atIdx > 0 ? norm.slice(atIdx + 1) : "";
}
function isCorporateEmailDomain(email) {
  const domain = getProspectEmailDomain(email);
  if (!domain) return false;
  return !FREE_WEBMAIL_DOMAINS.has(domain);
}

// server/freeChileB2BSearch.ts
import dns from "node:dns/promises";
import net from "node:net";
var REQUEST_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";
var OSM_UA = "DMIntegraChile-B2B-Prospection/1.0 (+https://dmintegrachile.vercel.app)";
var MAX_HTML_BYTES = 28e4;
var BLOCKED_DIRECTORY_EMAIL_DOMAINS = /* @__PURE__ */ new Set([
  "gurusoluciones.com",
  "amarillas.cl",
  "paginasamarillas.cl",
  "yapo.cl",
  "mercadolibre.cl",
  "openstreetmap.org",
  "w3.org",
  "schema.org",
  "google.com",
  "gstatic.com",
  "facebook.com",
  "instagram.com",
  "whatsapp.com",
  "cloudflare.com",
  "sentry.io",
  "wixpress.com",
  "squarespace.com",
  "wordpress.org",
  "wordpress.com",
  "godaddy.com"
]);
var GLOBAL_SPONSORED_NOISE_RE = /\b(bicielectric|outlet\b|hielos\b|ambulancia|andamios|ferreteria|pizzeria|sushi\b|hamburgues|veterinari|peluqueri|barberi|cerrajeri|vulcaniz|repuestos?\s+auto|lubricentro|lavado\s+de\s+autos|cabanas?\s+turist|hostal\b|motel\b|botilleri|panaderi|carniceri|floreri|funerari|mudanzas?\s+de\s+escombros|gruas?\s+horquilla)\b/i;
function normalizeText(value) {
  return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}
function stripAccentsForChileApi(value) {
  return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w\s-]/g, " ").replace(/\s+/g, " ").trim();
}
function slugifyEs(value) {
  return normalizeText(value).replace(/[^a-z0-9\s-]/g, " ").replace(/\s+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
}
function decodeHtmlEntities(raw) {
  return raw.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&#64;/g, "@").replace(/&#x40;/gi, "@").replace(/&#46;/g, ".").replace(/&#(\d+);/g, (_m, code) => String.fromCharCode(Number(code) || 32)).replace(/\s+/g, " ").trim();
}
function isPrivateOrReservedIp(ip) {
  const clean = ip.trim().toLowerCase();
  if (!clean) return true;
  if (net.isIPv4(clean)) {
    const parts = clean.split(".").map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(clean)) {
    if (clean === "::1" || clean === "::" || clean.startsWith("fe80:") || clean.startsWith("fc") || clean.startsWith("fd")) {
      return true;
    }
    if (clean.startsWith("::ffff:")) {
      return isPrivateOrReservedIp(clean.slice("::ffff:".length));
    }
    return false;
  }
  return true;
}
async function assertSafePublicHttpUrl(rawUrl, lookupFn = (h) => dns.lookup(h, { all: true })) {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    if (parsed.username || parsed.password) return null;
    if (parsed.port && parsed.port !== "80" && parsed.port !== "443") return null;
    const host = parsed.hostname.toLowerCase();
    if (!host || host === "localhost" || host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".localhost")) {
      return null;
    }
    if (net.isIP(host)) {
      return isPrivateOrReservedIp(host) ? null : parsed;
    }
    const records = await lookupFn(host);
    if (!records || records.length === 0) return null;
    for (const rec of records) {
      if (isPrivateOrReservedIp(rec.address)) return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
async function fetchTextWithLimits(url, options = {}) {
  const doFetch = options.fetchFn || fetch;
  const timeoutMs = options.timeoutMs ?? 5500;
  const maxBytes = options.maxBytes ?? MAX_HTML_BYTES;
  let currentUrl = url;
  for (let hop = 0; hop <= 2; hop++) {
    if (options.validateSsrf) {
      const safe = await assertSafePublicHttpUrl(currentUrl, options.lookupFn);
      if (!safe) return { ok: false, status: 0, finalUrl: currentUrl, text: "" };
      currentUrl = safe.toString();
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const resp = await doFetch(currentUrl, {
        method: options.method || "GET",
        headers: options.headers,
        body: options.body,
        redirect: options.validateSsrf ? "manual" : "follow",
        signal: controller.signal
      });
      if (options.validateSsrf && resp.status >= 300 && resp.status < 400) {
        const location = resp.headers.get("location");
        if (!location) return { ok: false, status: resp.status, finalUrl: currentUrl, text: "" };
        currentUrl = new URL(location, currentUrl).toString();
        continue;
      }
      if (!resp.ok) {
        return { ok: false, status: resp.status, finalUrl: resp.url || currentUrl, text: "" };
      }
      const contentType = (resp.headers.get("content-type") || "").toLowerCase();
      if (contentType && !contentType.includes("text/") && !contentType.includes("json") && !contentType.includes("xml") && !contentType.includes("xhtml")) {
        return { ok: false, status: resp.status, finalUrl: resp.url || currentUrl, text: "" };
      }
      const buf = await resp.arrayBuffer();
      const sliced = buf.byteLength > maxBytes ? buf.slice(0, maxBytes) : buf;
      const text = new TextDecoder("utf-8", { fatal: false }).decode(sliced);
      return { ok: true, status: resp.status, finalUrl: resp.url || currentUrl, text };
    } catch {
      return { ok: false, status: 0, finalUrl: currentUrl, text: "" };
    } finally {
      clearTimeout(timer);
    }
  }
  return { ok: false, status: 0, finalUrl: currentUrl, text: "" };
}
function resolveNicheProfile(nicho) {
  const norm = normalizeText(nicho);
  if (/propiedad|inmobiliari|corredor.*prop|bienes raices|real estate|arriendo/.test(norm)) {
    return {
      amarillasSearchWords: [
        "corredores de propiedades",
        "gestion inmobiliaria",
        "inmobiliarias",
        "propiedades"
      ],
      amarillasTerms: ["corredores-de-propiedades", "propiedades", "inmobiliaria"],
      relevanceKeywords: [
        "propiedad",
        "inmobiliari",
        "corredor",
        "corretaje",
        "broker",
        "bienes raices",
        "arriendo",
        "gestion inmobiliaria",
        "real estate",
        "parcela",
        "casa",
        "hogar",
        "terreno"
      ],
      osmOffices: ["estate_agent", "property_management"],
      osmShops: ["estate_agent"],
      osmAmenities: []
    };
  }
  if (/contab|tribut|contador|impuest|audit|finanz|spa\b|creacion de empresas/.test(norm)) {
    return {
      amarillasSearchWords: [
        "contadores",
        "contabilidad",
        "asesoria tributaria",
        "auditoria",
        "asesoria contable"
      ],
      amarillasTerms: ["contadores", "contabilidad", "asesoria-tributaria"],
      relevanceKeywords: [
        "contab",
        "contador",
        "tribut",
        "auditor",
        "impuest",
        "sii",
        "finanz",
        "asesoria",
        "consultor",
        "pyme",
        "empresa"
      ],
      osmOffices: ["accountant", "tax_advisor", "financial"],
      osmShops: [],
      osmAmenities: []
    };
  }
  if (/reclut|seleccion|rr\.?\s*hh|recursos humanos|talento|headhunt|empleo|outsourcing/.test(norm)) {
    return {
      amarillasSearchWords: [
        "seleccion de personal",
        "recursos humanos",
        "consultoras",
        "outsourcing",
        "asesoria laboral"
      ],
      amarillasTerms: ["seleccion-de-personal", "recursos-humanos", "consultoras"],
      relevanceKeywords: [
        "reclut",
        "seleccion",
        "personal",
        "recursos humanos",
        "rrhh",
        "talento",
        "consultor",
        "gestion",
        "outsourcing",
        "laboral",
        "capital humano",
        "hays",
        "manpower",
        "adecco",
        "randstad"
      ],
      osmOffices: ["employment_agency", "consulting", "company"],
      osmShops: [],
      osmAmenities: []
    };
  }
  if (/relocat|movilidad|reubic|expatriad|extranjer|mudanz/.test(norm)) {
    return {
      amarillasSearchWords: [
        "mudanzas internacionales",
        "asesoria empresas",
        "asesoria legal",
        "traductores",
        "corredores de propiedades"
      ],
      amarillasTerms: ["mudanzas-internacionales", "asesoria-empresas", "traductores"],
      relevanceKeywords: [
        "relocation",
        "movilidad",
        "mobility",
        "expatriad",
        "extranjer",
        "reubic",
        "mudanza",
        "internacional",
        "asesoria",
        "consultor",
        "propiedad",
        "abogad",
        "traduc"
      ],
      osmOffices: ["consulting", "company", "travel_agency", "estate_agent"],
      osmShops: [],
      osmAmenities: []
    };
  }
  if (/segur|isapre|salud|poliza|viaje/.test(norm) && !/clinica|medic|dental|odont/.test(norm)) {
    return {
      amarillasSearchWords: [
        "corredores de seguros",
        "seguros",
        "isapres",
        "seguros generales"
      ],
      amarillasTerms: ["corredores-de-seguros", "seguros", "isapres"],
      relevanceKeywords: [
        "segur",
        "poliza",
        "corredor",
        "broker",
        "isapre",
        "salud",
        "asegurad",
        "prevision",
        "vida",
        "asistencia"
      ],
      osmOffices: ["insurance"],
      osmShops: [],
      osmAmenities: []
    };
  }
  if (/abogad|jurid|legal|estudio|litig/.test(norm)) {
    return {
      amarillasSearchWords: ["abogados", "estudios juridicos", "asesoria legal", "notarias"],
      amarillasTerms: ["abogados", "estudios-juridicos", "asesoria-legal"],
      relevanceKeywords: [
        "abogad",
        "jurid",
        "legal",
        "ley",
        "notari",
        "estudio",
        "litig",
        "defensa",
        "derecho",
        "asociados",
        "cia"
      ],
      osmOffices: ["lawyer", "notary"],
      osmShops: [],
      osmAmenities: []
    };
  }
  if (/traduc|interpre|notari|apostil/.test(norm)) {
    return {
      amarillasSearchWords: ["traductores", "traducciones", "notarias"],
      amarillasTerms: ["traductores", "traducciones", "notarias"],
      relevanceKeywords: ["traduc", "interpre", "idioma", "notari", "documento", "oficial"],
      osmOffices: ["notary", "consulting"],
      osmShops: [],
      osmAmenities: []
    };
  }
  if (/colegio|educac|escuela|idioma|universid|academia/.test(norm)) {
    return {
      amarillasSearchWords: ["institutos de idiomas", "colegios", "escuelas de idiomas", "educacion"],
      amarillasTerms: ["institutos-de-idiomas", "colegios", "escuelas-de-idiomas"],
      relevanceKeywords: [
        "colegio",
        "escuela",
        "educac",
        "instituto",
        "idioma",
        "academia",
        "bilingue",
        "ingles",
        "espanol"
      ],
      osmOffices: ["educational_institution"],
      osmShops: [],
      osmAmenities: ["language_school", "school"]
    };
  }
  if (/turism|viaje|hotel|hospitalidad|agencia/.test(norm)) {
    return {
      amarillasSearchWords: ["agencias de viajes", "turismo", "operadores turisticos"],
      amarillasTerms: ["agencias-de-viajes", "turismo"],
      relevanceKeywords: ["turism", "viaje", "travel", "tour", "agencia", "expedic", "hotel"],
      osmOffices: ["travel_agency"],
      osmShops: ["travel_agency"],
      osmAmenities: []
    };
  }
  if (/arquitect|construc|ingenieri|obras/.test(norm)) {
    return {
      amarillasSearchWords: ["arquitectos", "constructoras", "ingenieria y construccion"],
      amarillasTerms: ["arquitectos", "constructoras"],
      relevanceKeywords: ["arquitect", "construc", "ingenier", "proyect", "edific", "obra"],
      osmOffices: ["architect", "construction_company", "engineer"],
      osmShops: [],
      osmAmenities: []
    };
  }
  if (/clinica|medic|dental|odontolog|salud privada/.test(norm)) {
    return {
      amarillasSearchWords: ["clinicas", "centros medicos", "clinicas dentales"],
      amarillasTerms: ["clinicas", "centros-medicos", "clinicas-dentales"],
      relevanceKeywords: ["clinic", "medic", "dental", "odont", "salud", "doctor", "especialid"],
      osmOffices: ["therapist"],
      osmShops: [],
      osmAmenities: ["clinic", "dentist", "doctors"]
    };
  }
  if (/cambio|divisa|remesa|banco/.test(norm)) {
    return {
      amarillasSearchWords: ["casas de cambio", "cambio de moneda", "servicios financieros"],
      amarillasTerms: ["casas-de-cambio", "cambio-de-moneda"],
      relevanceKeywords: ["cambio", "divisa", "moneda", "remesa", "financier"],
      osmOffices: ["financial"],
      osmShops: ["money_lender"],
      osmAmenities: ["bureau_de_change"]
    };
  }
  const cleanWords = stripAccentsForChileApi(nicho);
  const baseSlug = slugifyEs(nicho).split("-").slice(0, 3).join("-") || "servicios";
  const words = normalizeText(nicho).split(/[^a-z0-9]+/).filter((w) => w.length >= 4);
  return {
    amarillasSearchWords: [cleanWords || "servicios profesionales", words[0] || "consultoras"].filter(Boolean),
    amarillasTerms: [baseSlug],
    relevanceKeywords: words.length > 0 ? words : [baseSlug],
    osmOffices: ["company", "consulting"],
    osmShops: [],
    osmAmenities: []
  };
}
function extractTargetCitiesFromRegion(regiao) {
  const raw = String(regiao || "").trim();
  if (!raw) return ["Santiago"];
  const normRaw = normalizeText(raw);
  if (normRaw.includes("todo o chile") || normRaw.includes("todo chile") || normRaw === "chile") {
    return ["Santiago", "Vi\xF1a del Mar", "Concepci\xF3n", "Puerto Varas", "Temuco", "Antofagasta"];
  }
  const cities = [];
  const pushUnique = (val) => {
    const clean = val.trim();
    if (!clean) return;
    const norm = normalizeText(clean);
    if (!norm || norm === "chile" || norm === "region" || norm === "metropolitana" || norm === "principais cidades") {
      return;
    }
    if (!cities.some((c) => normalizeText(c) === norm)) {
      cities.push(clean);
    }
  };
  const parenMatches = Array.from(raw.matchAll(/\(([^)]+)\)/g));
  for (const match of parenMatches) {
    for (const part of match[1].split(/[\/,;]+/)) {
      pushUnique(part);
    }
  }
  const outside = raw.replace(/\([^)]*\)/g, " ");
  for (const part of outside.split(/[\/,;–-]+/)) {
    const cleaned = part.replace(/^regi[oó]n\s+(?:de\s+(?:la\s+|los\s+|del\s+)?)?/i, "").trim();
    pushUnique(cleaned);
  }
  if (normRaw.includes("araucania")) {
    pushUnique("Villarrica");
    pushUnique("Puc\xF3n");
    pushUnique("Temuco");
  } else if (normRaw.includes("los lagos")) {
    pushUnique("Puerto Varas");
    pushUnique("Puerto Montt");
    pushUnique("Osorno");
    pushUnique("Castro");
  } else if (normRaw.includes("valparaiso") || normRaw.includes("vina")) {
    pushUnique("Vi\xF1a del Mar");
    pushUnique("Valpara\xEDso");
    pushUnique("Conc\xF3n");
    pushUnique("Quilpu\xE9");
  } else if (normRaw.includes("metropolitana") || normRaw.includes("santiago")) {
    pushUnique("Santiago");
    pushUnique("Las Condes");
    pushUnique("Providencia");
    pushUnique("Vitacura");
    pushUnique("\xD1u\xF1oa");
  } else if (normRaw.includes("biobio") || normRaw.includes("concepcion")) {
    pushUnique("Concepci\xF3n");
    pushUnique("San Pedro de la Paz");
    pushUnique("Talcahuano");
    pushUnique("Los \xC1ngeles");
  } else if (normRaw.includes("coquimbo") || normRaw.includes("serena")) {
    pushUnique("La Serena");
    pushUnique("Coquimbo");
    pushUnique("Ovalle");
  } else if (normRaw.includes("los rios") || normRaw.includes("valdivia")) {
    pushUnique("Valdivia");
    pushUnique("La Uni\xF3n");
  } else if (normRaw.includes("antofagasta") || normRaw.includes("calama")) {
    pushUnique("Antofagasta");
    pushUnique("Calama");
  } else if (normRaw.includes("tarapaca") || normRaw.includes("iquique")) {
    pushUnique("Iquique");
    pushUnique("Alto Hospicio");
  } else if (normRaw.includes("higgins") || normRaw.includes("rancagua")) {
    pushUnique("Rancagua");
    pushUnique("Machal\xED");
    pushUnique("San Fernando");
  } else if (normRaw.includes("maule") || normRaw.includes("talca") || normRaw.includes("curico")) {
    pushUnique("Talca");
    pushUnique("Curic\xF3");
    pushUnique("Linares");
  } else if (normRaw.includes("magallanes") || normRaw.includes("punta arenas")) {
    pushUnique("Punta Arenas");
    pushUnique("Puerto Natales");
  }
  return cities.length > 0 ? cities.slice(0, 6) : ["Santiago"];
}
function isInChileGeo(geo) {
  if (!geo) return null;
  const lat = Number(geo.latitude);
  const lon = Number(geo.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat === 0 && lon === 0) return null;
  return lat <= -17.3 && lat >= -56.6 && lon <= -66.2 && lon >= -76.2;
}
function isAllowedPublicEmail(email) {
  const clean = email.trim().toLowerCase();
  if (!isRealBusinessEmail(clean)) return false;
  const domain = clean.split("@")[1] || "";
  if (BLOCKED_DIRECTORY_EMAIL_DOMAINS.has(domain)) return false;
  for (const blocked of BLOCKED_DIRECTORY_EMAIL_DOMAINS) {
    if (domain.endsWith(`.${blocked}`)) return false;
  }
  if (/\.(png|jpg|jpeg|gif|svg|webp|css|js|woff|woff2|ttf|pdf|ico)$/i.test(clean)) return false;
  if (/^(gamail|gamil|gmial|gnail|hotmai|hotmal|outlok)\./i.test(domain)) return false;
  return true;
}
function pickBestBusinessEmail(emails, preferredHost, corporateOnly = false) {
  const valid = Array.from(
    new Set(
      emails.map((e) => String(e || "").trim().toLowerCase()).filter((e) => isAllowedPublicEmail(e))
    )
  );
  if (valid.length === 0) return null;
  const filtered = corporateOnly ? valid.filter((e) => isCorporateEmailDomain(e)) : valid;
  if (filtered.length === 0) return null;
  const hostNorm = (preferredHost || "").replace(/^www\./i, "").toLowerCase();
  const scored = filtered.map((email) => {
    const [local, domain] = email.split("@");
    let score = 0;
    if (isCorporateEmailDomain(email)) score += 30;
    if (domain.endsWith(".cl")) score += 10;
    if (hostNorm && (domain === hostNorm || domain.endsWith(`.${hostNorm}`) || hostNorm.endsWith(`.${domain}`))) {
      score += 40;
    }
    if (/^(contacto|info|ventas|hola|comercial|gerencia|alianzas|administracion|recepcion)$/i.test(local)) {
      score += 8;
    }
    return { email, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored[0]?.email || null;
}
function extractPublicEmailsFromHtml(html) {
  if (!html) return [];
  const found = [];
  const seen = /* @__PURE__ */ new Set();
  const push = (raw) => {
    const clean = decodeHtmlEntities(raw).replace(/^mailto:/i, "").split("?")[0].replace(/[),;:.]+$/, "").trim().toLowerCase();
    if (!clean || seen.has(clean)) return;
    if (!isAllowedPublicEmail(clean)) return;
    seen.add(clean);
    found.push(clean);
  };
  for (const m of html.matchAll(/href\s*=\s*["']mailto:([^"'?#\s]+)["']/gi)) {
    push(m[1]);
  }
  const visible = decodeHtmlEntities(
    html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ")
  );
  for (const m of visible.matchAll(/[a-zA-Z0-9._%+-]{2,}@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,10}/g)) {
    push(m[0]);
  }
  for (const m of visible.matchAll(
    /([a-zA-Z0-9._%+-]{2,})\s*(?:\[at\]|\(at\)|\[arroba\]|\(arroba\))\s*([a-zA-Z0-9.-]+\.[a-zA-Z]{2,10})/gi
  )) {
    push(`${m[1]}@${m[2]}`);
  }
  return found;
}
function discoverContactUrlsFromHtml(html, baseUrl) {
  if (!html) return [];
  const candidates = [];
  const seen = /* @__PURE__ */ new Set();
  const push = (rawHref) => {
    try {
      const resolved = new URL(rawHref, baseUrl);
      if (resolved.origin !== baseUrl.origin) return;
      if (resolved.pathname === baseUrl.pathname || resolved.pathname === "/") return;
      const key = `${resolved.origin}${resolved.pathname}`.replace(/\/+$/, "");
      if (seen.has(key)) return;
      seen.add(key);
      candidates.push(resolved.toString());
    } catch {
    }
  };
  for (const m of html.matchAll(/<a[^>]+href\s*=\s*["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const href = (m[1] || "").trim();
    const label = decodeHtmlEntities((m[2] || "").replace(/<[^>]+>/g, " "));
    const combined = normalizeText(`${href} ${label}`);
    if (/(contact|contacten|escrib|nosotros|quienes-somos|equipo|ubicacion|sucursal)/.test(combined)) {
      push(href);
      if (candidates.length >= 3) break;
    }
  }
  for (const path11 of ["/contacto", "/contact", "/contactenos", "/nosotros"]) {
    if (candidates.length >= 4) break;
    push(path11);
  }
  return candidates.slice(0, 3);
}
function parseAmarillasLocalBusinessJsonLd(html) {
  const results = [];
  const regex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = regex.exec(html)) !== null) {
    const raw = (match[1] || "").trim();
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw);
      const items = Array.isArray(parsed) ? parsed : [parsed];
      for (const item of items) {
        if (!item || typeof item !== "object") continue;
        const obj = item;
        const typeVal = String(obj["@type"] || "");
        if (!/LocalBusiness|Organization|ProfessionalService|RealEstateAgent/i.test(typeVal)) {
          continue;
        }
        const name = decodeHtmlEntities(String(obj.name || "")).slice(0, 180);
        if (name.length < 2) continue;
        let address = "";
        if (typeof obj.address === "string") {
          address = decodeHtmlEntities(obj.address);
        } else if (obj.address && typeof obj.address === "object") {
          const a = obj.address;
          address = decodeHtmlEntities(
            [a.addressLocality, a.addressRegion].filter((x) => typeof x === "string" && x.trim()).join(", ")
          );
        }
        const emailRaw = typeof obj.email === "string" ? obj.email.replace(/^mailto:/i, "").trim().toLowerCase() : "";
        const fichaUrl = typeof obj.url === "string" && /^https?:\/\//i.test(obj.url) ? obj.url.trim() : "";
        const description = decodeHtmlEntities(String(obj.description || "")).slice(0, 300);
        const geo = obj.geo && typeof obj.geo === "object" ? obj.geo : void 0;
        results.push({
          name,
          address,
          email: emailRaw,
          fichaUrl,
          description,
          inChile: isInChileGeo(geo)
        });
      }
    } catch {
    }
  }
  return results;
}
function normalizeWebsiteCandidate(raw) {
  const clean = String(raw || "").trim();
  if (!clean) return "";
  if (/^https?:\/\//i.test(clean)) return clean;
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(clean)) return `https://${clean}`;
  return "";
}
function parseAmarillasApiResults(payload, corporateOnly = false) {
  if (!payload || typeof payload !== "object") return { total: 0, listings: [] };
  const obj = payload;
  const total = Number(obj.total) || 0;
  const rawResults = Array.isArray(obj.results) ? obj.results : [];
  const listings = [];
  for (const item of rawResults) {
    if (!item || typeof item !== "object") continue;
    const name = decodeHtmlEntities(String(item.name || "")).slice(0, 180);
    if (name.length < 2) continue;
    const addr = item.mainAddress;
    const address = decodeHtmlEntities(
      String(
        addr?.localityToShow || addr?.localityForSEO || addr?.localidad || (addr?.addressLocality || "").replace(/\|/g, " - ")
      )
    ).slice(0, 140);
    const webRaw = item.contactMap?.WEB?.[0] || addr?.contactMap?.WEB?.[0] || "";
    const websiteUrl = normalizeWebsiteCandidate(webRaw);
    const socialUrl = normalizeWebsiteCandidate(
      item.contactMap?.INSTAGRAM?.[0] || addr?.contactMap?.INSTAGRAM?.[0] || item.contactMap?.FACEBOOK?.[0] || ""
    );
    let hostForPreference = "";
    if (websiteUrl) {
      try {
        hostForPreference = new URL(websiteUrl).hostname;
      } catch {
        hostForPreference = "";
      }
    }
    const emailPool = [
      ...Array.isArray(item.emails) ? item.emails : [],
      ...Array.isArray(addr?.emails) ? addr.emails : []
    ];
    const bestEmail = pickBestBusinessEmail(emailPool, hostForPreference, corporateOnly) || "";
    const rawInfoUrl = String(item.infoUrl || "").trim();
    const fichaUrl = rawInfoUrl ? rawInfoUrl.startsWith("http") ? rawInfoUrl : `https://www.amarillas.cl${rawInfoUrl.startsWith("/") ? "" : "/"}${rawInfoUrl}` : websiteUrl || socialUrl || "";
    const description = decodeHtmlEntities(
      [item.infoEmpresa, item.slogan, item.infoLine].filter(Boolean).join(" \xB7 ")
    ).slice(0, 300);
    listings.push({
      name,
      address,
      email: bestEmail,
      fichaUrl,
      websiteUrl: websiteUrl || void 0,
      description,
      inChile: isInChileGeo(
        addr ? { latitude: addr.latitude, longitude: addr.longitude } : void 0
      )
    });
  }
  return { total, listings };
}
function scoreCandidateRelevance(item, nicheProfile, targetCities) {
  const haystack = normalizeText(
    `${item.name} ${item.description} ${item.email.split("@")[1] || ""} ${item.websiteUrl || ""}`
  );
  const addrNorm = normalizeText(item.address);
  const nicheHits = nicheProfile.relevanceKeywords.filter(
    (kw) => haystack.includes(normalizeText(kw))
  ).length;
  const regionMatched = targetCities.some((city) => {
    const normCity = normalizeText(city);
    return normCity.length >= 3 && (addrNorm.includes(normCity) || haystack.includes(normCity));
  });
  const nicheMatched = nicheHits > 0;
  const noisy = !nicheMatched && GLOBAL_SPONSORED_NOISE_RE.test(haystack);
  const isCorp = item.email ? isCorporateEmailDomain(item.email) : Boolean(item.websiteUrl);
  const domain = item.email ? item.email.split("@")[1] || "" : "";
  let score = Math.min(32, nicheHits * 12) + (regionMatched ? 42 : 0);
  if (isCorp) score += 18;
  if (domain.endsWith(".cl")) score += 6;
  if (item.websiteUrl) score += 5;
  return { nicheMatched, regionMatched, noisy, score };
}
async function extractEmailFromCompanyWebsite(websiteUrl, options = {}) {
  const normalizedUrl = normalizeWebsiteCandidate(websiteUrl);
  if (!normalizedUrl) return null;
  const safeBase = await assertSafePublicHttpUrl(normalizedUrl, options.lookupFn);
  if (!safeBase) return null;
  const homeRes = await fetchTextWithLimits(safeBase.toString(), {
    headers: { "User-Agent": REQUEST_UA, "Accept-Language": "es-CL,es;q=0.9" },
    timeoutMs: 3600,
    validateSsrf: true,
    fetchFn: options.fetchFn,
    lookupFn: options.lookupFn
  });
  if (!homeRes.ok || !homeRes.text) return null;
  const homeEmails = extractPublicEmailsFromHtml(homeRes.text);
  const bestHome = pickBestBusinessEmail(homeEmails, safeBase.hostname, options.corporateOnly);
  if (bestHome) {
    return { email: bestHome, verifiedUrl: homeRes.finalUrl };
  }
  const contactUrls = discoverContactUrlsFromHtml(homeRes.text, safeBase);
  for (const contactUrl of contactUrls) {
    const contactRes = await fetchTextWithLimits(contactUrl, {
      headers: { "User-Agent": REQUEST_UA, "Accept-Language": "es-CL,es;q=0.9" },
      timeoutMs: 3200,
      validateSsrf: true,
      fetchFn: options.fetchFn,
      lookupFn: options.lookupFn
    });
    if (contactRes.ok && contactRes.text) {
      const contactEmails = extractPublicEmailsFromHtml(contactRes.text);
      const bestContact = pickBestBusinessEmail(
        contactEmails,
        safeBase.hostname,
        options.corporateOnly
      );
      if (bestContact) {
        return { email: bestContact, verifiedUrl: contactRes.finalUrl };
      }
    }
  }
  return null;
}
async function discoverFromAmarillasApi(params) {
  const candidates = [];
  const websiteTargets = [];
  const sources = [];
  const seenEmail = /* @__PURE__ */ new Set();
  const seenWebsite = /* @__PURE__ */ new Set();
  const seenQueryKey = /* @__PURE__ */ new Set();
  let scannedCount = 0;
  let pagesScanned = 0;
  let hadApiSuccess = false;
  const pageSize = 30;
  const maxPagesPerTerm = params.searchMode === "deep" ? 3 : 2;
  const searchWords = params.nicheProfile.amarillasSearchWords.slice(
    0,
    params.searchMode === "deep" ? 4 : 3
  );
  const citiesForApi = params.targetCities.slice(0, params.searchMode === "deep" ? 4 : 3).map((c) => ({ display: c, api: stripAccentsForChileApi(c) })).filter((c) => c.api.length >= 2);
  const runBatch = async (tasks) => {
    const dedupTasks = tasks.filter((t) => {
      const key = `${t.searchWord}|${t.locationWord}|${t.page}`;
      if (seenQueryKey.has(key)) return false;
      seenQueryKey.add(key);
      return true;
    });
    if (dedupTasks.length === 0) return [];
    const results = await Promise.all(
      dedupTasks.map(async (task) => {
        const url = `https://www.amarillas.cl/api/advertisements?searchWord=${encodeURIComponent(
          task.searchWord
        )}&locationWord=${encodeURIComponent(task.locationWord)}&page=${task.page}&size=${pageSize}`;
        const res = await fetchTextWithLimits(url, {
          headers: {
            "User-Agent": REQUEST_UA,
            Accept: "application/json",
            "Accept-Language": "es-CL,es;q=0.9",
            Referer: "https://www.amarillas.cl/"
          },
          timeoutMs: 5500,
          maxBytes: 42e4,
          fetchFn: params.fetchFn
        });
        if (!res.ok || !res.text || !res.text.trim().startsWith("{")) {
          return { task, total: 0, listings: [], ok: false };
        }
        try {
          const parsed = parseAmarillasApiResults(JSON.parse(res.text), params.corporateOnly);
          return { task, total: parsed.total, listings: parsed.listings, ok: true };
        } catch {
          return { task, total: 0, listings: [], ok: false };
        }
      })
    );
    const paginatable = [];
    for (const entry of results) {
      if (!entry.ok) continue;
      hadApiSuccess = true;
      pagesScanned += 1;
      scannedCount += entry.listings.length;
      if (entry.listings.length > 0) {
        const slug = slugifyEs(
          entry.task.locationWord ? `${entry.task.searchWord} ${entry.task.locationWord}` : entry.task.searchWord
        );
        sources.push({
          title: `Amarillas.cl \xB7 ${entry.task.searchWord}${entry.task.locationDisplay ? ` (${entry.task.locationDisplay})` : " (Chile)"}${entry.task.page > 0 ? ` \xB7 p.${entry.task.page + 1}` : ""}`,
          url: `https://www.amarillas.cl/buscar/q/${slug}/`
        });
      }
      if (entry.total > (entry.task.page + 1) * pageSize) {
        paginatable.push({ task: entry.task, total: entry.total });
      }
      for (const item of entry.listings) {
        if (item.inChile === false) continue;
        const rel = scoreCandidateRelevance(item, params.nicheProfile, params.targetCities);
        if (rel.noisy) continue;
        if (entry.task.isBroadFallback && !rel.nicheMatched) continue;
        if (!rel.nicheMatched && !rel.regionMatched && entry.task.locationWord) continue;
        const cityLabel = item.address ? item.address.toLowerCase().includes("chile") ? item.address : `${item.address}, Chile` : entry.task.locationDisplay ? `${entry.task.locationDisplay}, Chile` : params.regiao;
        if (item.email && isAllowedPublicEmail(item.email)) {
          if (params.existingEmailsSet.has(item.email) || seenEmail.has(item.email)) continue;
          if (params.corporateOnly && !isCorporateEmailDomain(item.email)) continue;
          seenEmail.add(item.email);
          candidates.push({
            empresa: item.name,
            responsavel: "Equipo Directivo",
            regiao: cityLabel,
            nicho: params.nicho,
            email: item.email,
            siteOuRede: item.websiteUrl || item.fichaUrl || "https://www.amarillas.cl/",
            fonteVerificada: item.fichaUrl || item.websiteUrl || "https://www.amarillas.cl/",
            _score: rel.score + (entry.task.isBroadFallback ? 0 : 12)
          });
        } else if (item.websiteUrl) {
          const siteKey = item.websiteUrl.toLowerCase().replace(/\/+$/, "");
          if (!seenWebsite.has(siteKey) && websiteTargets.length < 18) {
            seenWebsite.add(siteKey);
            websiteTargets.push({
              name: item.name,
              cityLabel,
              websiteUrl: item.websiteUrl,
              fichaUrl: item.fichaUrl || item.websiteUrl,
              score: rel.score
            });
          }
        }
      }
    }
    return paginatable;
  };
  const wave1 = [];
  for (const city of citiesForApi.slice(0, 3)) {
    for (const sw of searchWords.slice(0, 2)) {
      wave1.push({
        searchWord: sw,
        locationWord: city.api,
        locationDisplay: city.display,
        page: params.pageOffset,
        isBroadFallback: false
      });
    }
  }
  const moreFromWave1 = await runBatch(wave1.slice(0, 6));
  if (candidates.length < params.quantidade) {
    const wave2 = [];
    for (let step = 1; step < maxPagesPerTerm; step++) {
      for (const p of moreFromWave1) {
        if (p.total > (p.task.page + step) * pageSize) {
          wave2.push({ ...p.task, page: p.task.page + step });
        }
      }
    }
    for (const sw of searchWords.slice(2)) {
      for (const city of citiesForApi.slice(0, 2)) {
        wave2.push({
          searchWord: sw,
          locationWord: city.api,
          locationDisplay: city.display,
          page: params.pageOffset,
          isBroadFallback: false
        });
      }
    }
    if (citiesForApi[3]) {
      wave2.push({
        searchWord: searchWords[0],
        locationWord: citiesForApi[3].api,
        locationDisplay: citiesForApi[3].display,
        page: params.pageOffset,
        isBroadFallback: false
      });
    }
    await runBatch(wave2.slice(0, 6));
  }
  if (candidates.length < params.quantidade) {
    const wave3 = [];
    for (const sw of searchWords.slice(0, 2)) {
      wave3.push({
        searchWord: sw,
        locationWord: "",
        locationDisplay: "",
        page: params.pageOffset,
        isBroadFallback: true
      });
      wave3.push({
        searchWord: sw,
        locationWord: "",
        locationDisplay: "",
        page: params.pageOffset + 1,
        isBroadFallback: true
      });
    }
    await runBatch(wave3.slice(0, 4));
  }
  return { candidates, websiteTargets, sources, scannedCount, pagesScanned, hadApiSuccess };
}
async function discoverFromAmarillasHtmlFallback(params) {
  const slugs = [];
  const pushSlug = (s) => {
    const clean = slugifyEs(s);
    if (clean && !slugs.includes(clean)) slugs.push(clean);
  };
  for (const city of params.targetCities.slice(0, 3)) {
    for (const term of params.nicheProfile.amarillasTerms.slice(0, 2)) {
      pushSlug(`${term}-${city}`);
    }
  }
  pushSlug(`${params.nicheProfile.amarillasTerms[0]}-chile`);
  pushSlug(params.nicheProfile.amarillasTerms[0]);
  const urls = slugs.slice(0, 6).map((s) => `https://www.amarillas.cl/buscar/q/${s}/`);
  const sources = [];
  const seenKey = /* @__PURE__ */ new Set();
  const candidates = [];
  let scannedCount = 0;
  const responses = await Promise.all(
    urls.map(async (url) => {
      const res = await fetchTextWithLimits(url, {
        headers: {
          "User-Agent": REQUEST_UA,
          "Accept-Language": "es-CL,es;q=0.9"
        },
        timeoutMs: 5500,
        fetchFn: params.fetchFn
      });
      return { url, res };
    })
  );
  for (const { url, res } of responses) {
    if (!res.ok || !res.text) continue;
    const listings = parseAmarillasLocalBusinessJsonLd(res.text);
    scannedCount += listings.length;
    if (listings.length > 0) {
      sources.push({
        title: `Amarillas.cl \xB7 ${url.split("/q/")[1]?.replace(/\/$/, "").replace(/-/g, " ") || params.nicho}`,
        url
      });
    }
    for (const item of listings) {
      if (item.inChile === false) continue;
      if (!item.email || !isAllowedPublicEmail(item.email)) continue;
      if (params.existingEmailsSet.has(item.email)) continue;
      if (params.corporateOnly && !isCorporateEmailDomain(item.email)) continue;
      const rel = scoreCandidateRelevance(item, params.nicheProfile, params.targetCities);
      if (!rel.nicheMatched || rel.noisy) continue;
      if (seenKey.has(item.email)) continue;
      seenKey.add(item.email);
      const cityLabel = item.address ? `${item.address}, Chile` : params.regiao;
      candidates.push({
        empresa: item.name,
        responsavel: "Equipo Directivo",
        regiao: cityLabel,
        nicho: params.nicho,
        email: item.email,
        siteOuRede: item.fichaUrl || url,
        fonteVerificada: item.fichaUrl || url,
        _score: rel.score
      });
    }
  }
  return { candidates, sources, scannedCount };
}
var OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter"
];
async function discoverFromOpenStreetMap(params) {
  const candidates = [];
  const sources = [];
  let scannedCount = 0;
  let websitesEnriched = 0;
  if (params.needed <= 0) return { candidates, sources, scannedCount, websitesEnriched };
  const primaryCity = params.targetCities[0] || "Santiago";
  const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=cl&limit=1&q=${encodeURIComponent(
    `${primaryCity}, Chile`
  )}`;
  const nomRes = await fetchTextWithLimits(nomUrl, {
    headers: { "User-Agent": OSM_UA, "Accept-Language": "es-CL,es;q=0.9" },
    timeoutMs: 4200,
    fetchFn: params.fetchFn
  });
  let bbox = null;
  if (nomRes.ok && nomRes.text) {
    try {
      const parsed = JSON.parse(nomRes.text);
      const bb = parsed[0]?.boundingbox;
      if (Array.isArray(bb) && bb.length === 4) {
        const [south, north, west, east] = bb.map(Number);
        if ([south, north, west, east].every(Number.isFinite)) {
          const latMid = (south + north) / 2;
          const lonMid = (west + east) / 2;
          const halfLat = Math.min(0.35, Math.max(0.08, (north - south) / 2));
          const halfLon = Math.min(0.35, Math.max(0.08, (east - west) / 2));
          bbox = [latMid - halfLat, lonMid - halfLon, latMid + halfLat, lonMid + halfLon];
        }
      }
    } catch {
      bbox = null;
    }
  }
  if (!bbox) return { candidates, sources, scannedCount, websitesEnriched };
  const bbStr = bbox.map((n) => n.toFixed(4)).join(",");
  const clauses = [];
  if (params.nicheProfile.osmOffices.length > 0) {
    const officePat = params.nicheProfile.osmOffices.join("|");
    clauses.push(`node["office"~"${officePat}"]["name"](${bbStr});`);
    clauses.push(`way["office"~"${officePat}"]["name"](${bbStr});`);
  }
  if (params.nicheProfile.osmShops.length > 0) {
    const shopPat = params.nicheProfile.osmShops.join("|");
    clauses.push(`node["shop"~"${shopPat}"]["name"](${bbStr});`);
    clauses.push(`way["shop"~"${shopPat}"]["name"](${bbStr});`);
  }
  if (params.nicheProfile.osmAmenities.length > 0) {
    const amPat = params.nicheProfile.osmAmenities.join("|");
    clauses.push(`node["amenity"~"${amPat}"]["name"](${bbStr});`);
    clauses.push(`way["amenity"~"${amPat}"]["name"](${bbStr});`);
  }
  if (clauses.length === 0) {
    clauses.push(`node["office"="company"]["name"](${bbStr});`);
  }
  const overpassQuery = `[out:json][timeout:7];(${clauses.join("")});out center tags 40;`;
  let elements = [];
  for (const endpoint of OVERPASS_ENDPOINTS) {
    const res = await fetchTextWithLimits(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": OSM_UA
      },
      body: `data=${encodeURIComponent(overpassQuery)}`,
      timeoutMs: 6e3,
      fetchFn: params.fetchFn
    });
    if (!res.ok || !res.text || !res.text.trim().startsWith("{")) continue;
    try {
      const json = JSON.parse(res.text);
      if (Array.isArray(json.elements) && json.elements.length > 0) {
        elements = json.elements;
        sources.push({
          title: `OpenStreetMap \xB7 ${primaryCity}, Chile`,
          url: `https://www.openstreetmap.org/search?query=${encodeURIComponent(`${primaryCity}, Chile`)}`
        });
        break;
      }
    } catch {
    }
  }
  if (elements.length === 0) return { candidates, sources, scannedCount, websitesEnriched };
  scannedCount += elements.length;
  const withWebsiteOnly = [];
  for (const el of elements) {
    const tags = el.tags || {};
    const name = String(tags.name || "").trim().slice(0, 180);
    if (name.length < 2) continue;
    const city = String(tags["addr:city"] || primaryCity).trim();
    const website = normalizeWebsiteCandidate(tags.website || tags["contact:website"] || "");
    const directEmail = String(tags.email || tags["contact:email"] || "").trim().toLowerCase();
    if (directEmail && isAllowedPublicEmail(directEmail) && !params.existingEmailsSet.has(directEmail) && (!params.corporateOnly || isCorporateEmailDomain(directEmail))) {
      candidates.push({
        empresa: name,
        responsavel: "Equipo Directivo",
        regiao: `${city}, Chile`,
        nicho: params.nicho,
        email: directEmail,
        siteOuRede: website || `https://www.openstreetmap.org/node/${el.id || ""}`,
        fonteVerificada: website || `https://www.openstreetmap.org/node/${el.id || ""}`,
        _score: isCorporateEmailDomain(directEmail) ? 46 : 28
      });
    } else if (website && withWebsiteOnly.length < 10) {
      withWebsiteOnly.push({ name, city, website });
    }
  }
  if (candidates.length < params.needed && withWebsiteOnly.length > 0) {
    const scraped = await Promise.all(
      withWebsiteOnly.slice(0, 8).map(async (entry) => {
        const found = await extractEmailFromCompanyWebsite(entry.website, {
          corporateOnly: params.corporateOnly,
          fetchFn: params.fetchFn,
          lookupFn: params.lookupFn
        });
        return found ? { ...entry, ...found } : null;
      })
    );
    for (const item of scraped) {
      if (!item || params.existingEmailsSet.has(item.email)) continue;
      websitesEnriched += 1;
      candidates.push({
        empresa: item.name,
        responsavel: "Equipo Directivo",
        regiao: `${item.city}, Chile`,
        nicho: params.nicho,
        email: item.email,
        siteOuRede: item.website,
        fonteVerificada: item.verifiedUrl,
        _score: isCorporateEmailDomain(item.email) ? 50 : 32
      });
      sources.push({
        title: item.name,
        url: item.verifiedUrl
      });
    }
  }
  return { candidates, sources, scannedCount, websitesEnriched };
}
async function searchVerifiedChileB2BLeadsFree(params) {
  const regiao = params.regiao.trim().slice(0, 140);
  const nicho = params.nicho.trim().slice(0, 120);
  const quantidade = Math.min(25, Math.max(1, Math.round(params.quantidade || 8)));
  const corporateOnly = Boolean(params.corporateOnly);
  const searchMode = params.searchMode === "deep" ? "deep" : "fast";
  const pageOffset = Math.max(0, Math.min(15, Math.floor(Number(params.pageOffset) || 0)));
  if (regiao.length < 2 || nicho.length < 2) {
    throw new Error("Informe uma regi\xE3o/cidade no Chile e um nicho v\xE1lidos para a busca.");
  }
  const existingEmailsSet = new Set(
    params.existingEmails.map((e) => e.trim().toLowerCase()).filter(Boolean)
  );
  const targetCities = extractTargetCitiesFromRegion(regiao);
  const nicheProfile = resolveNicheProfile(nicho);
  const combined = [];
  const sources = [];
  const sourcesUsed = /* @__PURE__ */ new Set();
  let scannedCount = 0;
  let pagesScanned = 0;
  let websitesEnriched = 0;
  const apiRes = await discoverFromAmarillasApi({
    regiao,
    nicho,
    quantidade,
    targetCities,
    nicheProfile,
    existingEmailsSet,
    corporateOnly,
    searchMode,
    pageOffset,
    fetchFn: params.fetchFn
  });
  combined.push(...apiRes.candidates);
  sources.push(...apiRes.sources);
  scannedCount += apiRes.scannedCount;
  pagesScanned += apiRes.pagesScanned;
  if (apiRes.candidates.length > 0 || apiRes.hadApiSuccess) {
    sourcesUsed.add("Amarillas.cl API");
  }
  if (combined.length < quantidade && apiRes.websiteTargets.length > 0) {
    const enrichLimit = searchMode === "deep" ? 12 : 6;
    const targets = [...apiRes.websiteTargets].sort((a, b) => b.score - a.score).slice(0, enrichLimit);
    const enriched = await Promise.all(
      targets.map(async (target) => {
        const found = await extractEmailFromCompanyWebsite(target.websiteUrl, {
          corporateOnly,
          fetchFn: params.fetchFn,
          lookupFn: params.lookupFn
        });
        return found ? { ...target, ...found } : null;
      })
    );
    const seenNow = new Set(combined.map((c) => String(c.email || "").toLowerCase()));
    for (const item of enriched) {
      if (!item || existingEmailsSet.has(item.email) || seenNow.has(item.email)) continue;
      seenNow.add(item.email);
      websitesEnriched += 1;
      sourcesUsed.add("Sites Oficiais (.cl)");
      combined.push({
        empresa: item.name,
        responsavel: "Equipo Directivo",
        regiao: item.cityLabel,
        nicho,
        email: item.email,
        siteOuRede: item.websiteUrl,
        fonteVerificada: item.verifiedUrl,
        _score: item.score + (isCorporateEmailDomain(item.email) ? 24 : 8)
      });
      sources.push({
        title: `${item.name} (Site Oficial)`,
        url: item.verifiedUrl
      });
    }
  }
  if (combined.length < quantidade && (!apiRes.hadApiSuccess || combined.length === 0)) {
    const htmlRes = await discoverFromAmarillasHtmlFallback({
      regiao,
      nicho,
      targetCities,
      nicheProfile,
      existingEmailsSet,
      corporateOnly,
      fetchFn: params.fetchFn
    });
    if (htmlRes.candidates.length > 0) {
      sourcesUsed.add("Amarillas.cl Web");
    }
    combined.push(...htmlRes.candidates);
    sources.push(...htmlRes.sources);
    scannedCount += htmlRes.scannedCount;
  }
  if (combined.length < quantidade) {
    const osmRes = await discoverFromOpenStreetMap({
      regiao,
      nicho,
      targetCities,
      nicheProfile,
      existingEmailsSet,
      needed: quantidade - combined.length,
      corporateOnly,
      fetchFn: params.fetchFn,
      lookupFn: params.lookupFn
    });
    if (osmRes.candidates.length > 0) {
      sourcesUsed.add("OpenStreetMap");
    }
    combined.push(...osmRes.candidates);
    sources.push(...osmRes.sources);
    scannedCount += osmRes.scannedCount;
    websitesEnriched += osmRes.websitesEnriched;
  }
  combined.sort((a, b) => b._score - a._score);
  const deduped = deduplicateProspectBatch(
    combined,
    params.existingEmails,
    { regiao, nicho },
    quantidade
  );
  const uniqueSources = [];
  const seenUrls = /* @__PURE__ */ new Set();
  for (const s of sources) {
    if (!s.url || seenUrls.has(s.url)) continue;
    seenUrls.add(s.url);
    uniqueSources.push(s);
    if (uniqueSources.length >= 16) break;
  }
  const corporateCount = deduped.accepted.filter((l) => isCorporateEmailDomain(l.email)).length;
  const usedList = Array.from(sourcesUsed);
  return {
    leads: deduped.accepted,
    discardedDuplicates: deduped.discardedDuplicates,
    discardedInvalid: deduped.discardedInvalid,
    groundingSources: uniqueSources,
    model: "free-chile-web-v2",
    provider: "free_chile_web",
    providerLabel: usedList.length > 0 ? `Motor Chile Multi-Fonte (${usedList.join(" + ")})` : "Motor Chile Multi-Fonte (Amarillas.cl + Sites Oficiais + OpenStreetMap)",
    searchStats: {
      scannedCount,
      websitesEnriched,
      pagesScanned,
      corporateCount,
      sourcesUsed: usedList,
      nextPageOffset: pageOffset + Math.max(1, searchMode === "deep" ? 2 : 1)
    }
  };
}

// server/geminiB2BSearch.ts
function getB2BGeminiModels() {
  const primary = resolveGeminiModelFromEnv(process.env.GEMINI_MODEL_PRIMARY, DEFAULT_GEMINI_PRIMARY_MODEL);
  const fallback = resolveGeminiModelFromEnv(process.env.GEMINI_MODEL_FALLBACK, DEFAULT_GEMINI_FALLBACK_MODEL);
  return { primary, fallback };
}
function createGeminiClientIfConfigured() {
  const apiKey = resolveGeminiApiKeyFromEnv();
  if (!apiKey) return null;
  return new GoogleGenAI2({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build"
      }
    }
  });
}
function getB2BEngineStatus(env = process.env) {
  const geminiReady = Boolean(resolveGeminiApiKeyFromEnv(env));
  const altProviders = resolveAlternativeAiProvidersFromEnv(env);
  const groq = altProviders.find((p) => p.id === "groq");
  const openrouter = altProviders.find((p) => p.id === "openrouter");
  const activeSearchEngine = geminiReady ? "gemini" : "free_chile_web";
  const activeSearchLabel = geminiReady ? "H\xEDbrido: Gemini Search + Motor Chile Multi-Fonte (Amarillas.cl API + Sites + OSM)" : "Motor Chile Multi-Fonte (Amarillas.cl API + Sites Oficiais + OpenStreetMap)";
  const activeDraftEngine = geminiReady ? "gemini" : groq ? "groq" : openrouter ? "openrouter" : "template_es";
  const activeDraftLabel = geminiReady ? "Gemini IA" : groq ? `Groq Gratuito (${groq.model})` : openrouter ? `OpenRouter Gratuito (${openrouter.model})` : "Motor Executivo em Espanhol (Gratuito)";
  return {
    geminiReady,
    groqReady: Boolean(groq),
    openRouterReady: Boolean(openrouter),
    activeSearchEngine,
    activeSearchLabel,
    activeDraftEngine,
    activeDraftLabel
  };
}
function extractJsonArrayFromText(rawText) {
  const cleaned = rawText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  const tryParse = (candidate) => {
    try {
      const parsed = JSON.parse(candidate);
      if (Array.isArray(parsed)) return parsed;
      if (parsed && typeof parsed === "object" && Array.isArray(parsed.leads)) {
        return parsed.leads;
      }
      return null;
    } catch {
      return null;
    }
  };
  const direct = tryParse(cleaned);
  if (direct) return direct;
  const firstBracket = cleaned.indexOf("[");
  const lastBracket = cleaned.lastIndexOf("]");
  if (firstBracket !== -1 && lastBracket > firstBracket) {
    const sliced = tryParse(cleaned.slice(firstBracket, lastBracket + 1));
    if (sliced) return sliced;
  }
  return [];
}
function extractGroundingSources(response) {
  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const seen = /* @__PURE__ */ new Set();
  const sources = [];
  for (const chunk of chunks) {
    const url = (chunk.web?.uri || "").trim();
    if (!url || !/^https?:\/\//i.test(url) || seen.has(url)) continue;
    seen.add(url);
    sources.push({
      title: (chunk.web?.title || url).trim().slice(0, 140),
      url
    });
  }
  return sources.slice(0, 20);
}
function withTimeout(promise, ms, label) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} expirou ap\xF3s ${ms}ms`)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}
async function runGeminiGroundedSearch(params) {
  const { primary, fallback } = getB2BGeminiModels();
  const modelsToTry = primary === fallback ? [primary] : [primary, fallback];
  const targetPool = Math.min(params.quantidade + 6, 25);
  const corporateInstruction = params.corporateOnly ? "PRIORIDADE M\xC1XIMA: d\xEA prefer\xEAncia a empresas com dom\xEDnio corporativo pr\xF3prio (ex: @empresa.cl ou @empresa.com) e evite webmails (gmail/hotmail)." : "Prefira e-mails corporativos pr\xF3prios (.cl / .com), aceitando webmail p\xFAblico real apenas quando for o contato oficial divulgado.";
  const pageHint = (params.pageOffset || 0) > 0 ? `Esta \xE9 a rodada de aprofundamento #${(params.pageOffset || 0) + 1}: priorize empresas diferentes das l\xEDderes \xF3bvias j\xE1 conhecidas (busque escrit\xF3rios independentes, boutiques locais e firmas regionais).` : "";
  const excludeSnippet = params.existingEmails.length > 0 ? `N\xC3O inclua nenhum destes e-mails j\xE1 contatados anteriormente: ${params.existingEmails.slice(0, 80).join(", ")}.` : "";
  const prompt = `
Voc\xEA \xE9 um analista de prospec\xE7\xE3o B2B da consultoria D&M Integra Chile.
Use a ferramenta de busca na web (Google Search) para localizar at\xE9 ${targetPool} empresas REAIS, ATIVAS e VERIFICADAS no Chile que correspondam a:
- Regi\xE3o / Cidade alvo: ${params.regiao}
- Nicho / Rubro: ${params.nicho}

REGRAS OBRIGAT\xD3RIAS DE VERACIDADE:
1. Retorne SOMENTE empresas reais no Chile cuja p\xE1gina oficial ou diret\xF3rio comercial p\xFAblico apare\xE7a na busca.
2. \xC9 STRICTAMENTE PROIBIDO inventar, adivinhar ou deduzir e-mails (nunca crie contacto@..., info@..., ventas@... se o endere\xE7o exato n\xE3o apareceu publicamente na busca).
3. Se uma empresa real tem site oficial verificado (https://...) mas o e-mail n\xE3o apareceu no snippet da busca, inclua-a com "email": "" e o "siteOuRede" oficial exato para que nosso verificador acesse a p\xE1gina de contato real.
4. ${corporateInstruction}
5. Inclua a URL real exata (https://...) onde a empresa/contato foi verificada em "fonteVerificada" e o site oficial em "siteOuRede".
6. ${excludeSnippet}
${pageHint ? `7. ${pageHint}` : ""}

Responda EXCLUSIVAMENTE com um array JSON v\xE1lido (sem texto antes ou depois, sem markdown) neste formato exato:
[
  {
    "empresa": "Nome oficial da empresa ou corretora",
    "responsavel": "Nome do respons\xE1vel/corretor p\xFAblico ou 'Equipo Directivo'",
    "regiao": "Cidade / Regi\xE3o no Chile",
    "nicho": "${params.nicho}",
    "email": "email_real_publicado@dominio.cl ou string vazia se precisar verificar no site",
    "siteOuRede": "https://site-oficial.cl",
    "fonteVerificada": "https://url-exata-da-busca"
  }
]
`.trim();
  let lastErr = null;
  for (const model of modelsToTry) {
    try {
      const isGemini4 = /^gemini-4-/i.test(model);
      const response = await withTimeout(
        params.ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            tools: [{ googleSearch: {} }],
            ...isGemini4 ? { thinkingConfig: { thinkingLevel: ThinkingLevel2.MEDIUM } } : {}
          }
        }),
        22e3,
        `Gemini Search (${model})`
      );
      const text = (response.text || "").trim();
      const groundingSources = extractGroundingSources(response);
      const rawList = extractJsonArrayFromText(text);
      const needsWebsiteEnrich = [];
      const preparedList = rawList.map((item, idx) => {
        const emailClean = String(item.email || "").trim().toLowerCase();
        const hasValidEmail = isAllowedPublicEmail(emailClean) && (!params.corporateOnly || isCorporateEmailDomain(emailClean));
        if (!hasValidEmail && item.siteOuRede && /^https?:\/\//i.test(item.siteOuRede)) {
          if (needsWebsiteEnrich.length < (params.searchMode === "deep" ? 10 : 6)) {
            needsWebsiteEnrich.push({ idx, site: item.siteOuRede });
          }
        }
        return {
          ...item,
          email: hasValidEmail ? emailClean : ""
        };
      });
      let websitesEnriched = 0;
      if (needsWebsiteEnrich.length > 0) {
        const enriched = await Promise.all(
          needsWebsiteEnrich.map(async (entry) => {
            const found = await extractEmailFromCompanyWebsite(entry.site, {
              corporateOnly: params.corporateOnly
            });
            return found ? { idx: entry.idx, ...found } : null;
          })
        );
        for (const item of enriched) {
          if (!item) continue;
          websitesEnriched += 1;
          preparedList[item.idx] = {
            ...preparedList[item.idx],
            email: item.email,
            fonteVerificada: item.verifiedUrl
          };
          groundingSources.push({
            title: `${preparedList[item.idx].empresa || "Site Oficial"} (Verificado)`,
            url: item.verifiedUrl
          });
        }
      }
      const filteredList = params.corporateOnly ? preparedList.filter((item) => item.email && isCorporateEmailDomain(item.email)) : preparedList;
      const deduped = deduplicateProspectBatch(
        filteredList,
        params.existingEmails,
        { regiao: params.regiao, nicho: params.nicho },
        params.quantidade
      );
      const corporateCount = deduped.accepted.filter((l) => isCorporateEmailDomain(l.email)).length;
      return {
        leads: deduped.accepted,
        discardedDuplicates: deduped.discardedDuplicates,
        discardedInvalid: deduped.discardedInvalid,
        groundingSources: groundingSources.slice(0, 20),
        model,
        provider: "gemini",
        providerLabel: `Gemini + Google Search (${model})`,
        searchStats: {
          scannedCount: rawList.length,
          websitesEnriched,
          pagesScanned: 1,
          corporateCount,
          sourcesUsed: websitesEnriched > 0 ? ["Gemini Search", "Sites Oficiais (.cl)"] : ["Gemini Search"],
          nextPageOffset: (params.pageOffset || 0) + 1
        }
      };
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("Gemini Search indispon\xEDvel no momento.");
}
async function searchVerifiedChileB2BLeads(params) {
  const regiao = params.regiao.trim().slice(0, 140);
  const nicho = params.nicho.trim().slice(0, 120);
  const quantidade = Math.min(25, Math.max(1, Math.round(params.quantidade || 10)));
  const corporateOnly = Boolean(params.corporateOnly);
  const searchMode = params.searchMode === "deep" ? "deep" : "fast";
  const pageOffset = Math.max(0, Math.min(15, Math.floor(Number(params.pageOffset) || 0)));
  if (regiao.length < 2 || nicho.length < 2) {
    throw new Error("Informe uma regi\xE3o/cidade no Chile e um nicho v\xE1lidos para a busca.");
  }
  const ai = createGeminiClientIfConfigured();
  let geminiFallbackReason = "";
  let geminiResult = null;
  if (ai) {
    try {
      geminiResult = await runGeminiGroundedSearch({
        ai,
        regiao,
        nicho,
        quantidade,
        existingEmails: params.existingEmails,
        corporateOnly,
        searchMode,
        pageOffset
      });
      if (geminiResult.leads.length >= quantidade) {
        return geminiResult;
      }
      if (geminiResult.leads.length === 0) {
        geminiFallbackReason = "Gemini n\xE3o encontrou novas empresas com e-mail p\xFAblico neste nicho; lote preenchido automaticamente pelo Motor Chile Multi-Fonte (Amarillas.cl API + Sites Oficiais + OpenStreetMap).";
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn("[B2B Search] Gemini indispon\xEDvel, ativando Motor Chile Multi-Fonte:", msg.slice(0, 180));
      geminiFallbackReason = "API Gemini indispon\xEDvel no momento \u2014 lote obtido pelo Motor Chile Multi-Fonte (Amarillas.cl API + Sites Oficiais + OpenStreetMap).";
    }
  }
  const remainingNeeded = geminiResult ? Math.max(1, quantidade - geminiResult.leads.length) : quantidade;
  const combinedExclude = geminiResult ? [...params.existingEmails, ...geminiResult.leads.map((l) => l.email)] : params.existingEmails;
  const freeResult = await searchVerifiedChileB2BLeadsFree({
    regiao,
    nicho,
    quantidade: remainingNeeded,
    existingEmails: combinedExclude,
    corporateOnly,
    searchMode,
    pageOffset
  });
  if (geminiResult && geminiResult.leads.length > 0) {
    const mergedLeads = [...geminiResult.leads, ...freeResult.leads].slice(0, quantidade);
    const seenUrls = /* @__PURE__ */ new Set();
    const mergedSources = [];
    for (const s of [...geminiResult.groundingSources, ...freeResult.groundingSources]) {
      if (!s.url || seenUrls.has(s.url)) continue;
      seenUrls.add(s.url);
      mergedSources.push(s);
      if (mergedSources.length >= 20) break;
    }
    const sourcesUsed = Array.from(
      /* @__PURE__ */ new Set([
        ...geminiResult.searchStats?.sourcesUsed || ["Gemini Search"],
        ...freeResult.searchStats.sourcesUsed
      ])
    );
    return {
      leads: mergedLeads,
      discardedDuplicates: geminiResult.discardedDuplicates + freeResult.discardedDuplicates,
      discardedInvalid: geminiResult.discardedInvalid + freeResult.discardedInvalid,
      groundingSources: mergedSources,
      model: `${geminiResult.model} + ${freeResult.model}`,
      provider: "hybrid",
      providerLabel: `H\xEDbrido (${sourcesUsed.join(" + ")})`,
      fallbackNotice: freeResult.leads.length > 0 ? `Busca h\xEDbrida: ${geminiResult.leads.length} via Gemini + ${freeResult.leads.length} via Motor Chile Multi-Fonte.` : void 0,
      searchStats: {
        scannedCount: (geminiResult.searchStats?.scannedCount || 0) + freeResult.searchStats.scannedCount,
        websitesEnriched: (geminiResult.searchStats?.websitesEnriched || 0) + freeResult.searchStats.websitesEnriched,
        pagesScanned: (geminiResult.searchStats?.pagesScanned || 0) + freeResult.searchStats.pagesScanned,
        corporateCount: mergedLeads.filter((l) => isCorporateEmailDomain(l.email)).length,
        sourcesUsed,
        nextPageOffset: freeResult.searchStats.nextPageOffset
      }
    };
  }
  return {
    ...freeResult,
    ...geminiFallbackReason ? { fallbackNotice: geminiFallbackReason } : {}
  };
}
async function generateDraftViaAlternativeProvider(provider, prompt, fallback, fetchFn = fetch) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 14e3);
  try {
    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${provider.apiKey}`
    };
    if (provider.id === "openrouter") {
      headers["X-Title"] = "DM Integra Chile";
    }
    const resp = await fetchFn(provider.endpoint, {
      method: "POST",
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        model: provider.model,
        temperature: 0.25,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: 'Eres un consultor B2B senior de D&M Integra Chile. Responde EXCLUSIVAMENTE con un objeto JSON v\xE1lido {"subject": "...", "body": "..."} en espa\xF1ol profesional.'
          },
          { role: "user", content: prompt }
        ]
      })
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    const rawText = (data?.choices?.[0]?.message?.content || "").trim();
    if (!rawText) return null;
    const cleaned = rawText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
    const parsed = JSON.parse(cleaned);
    const subject = String(parsed.subject || fallback.subject).trim().slice(0, 220);
    const body = ensureMandatoryB2BSignature(String(parsed.body || fallback.body));
    return {
      subject,
      body,
      model: `${provider.id}/${provider.model}`,
      provider: provider.id
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
async function generateSpanishB2BDraft(params) {
  const empresa = params.empresa.trim().slice(0, 180);
  const responsavel = (params.responsavel || "").trim().slice(0, 140);
  const regiao = params.regiao.trim().slice(0, 140) || "Chile";
  const nicho = params.nicho.trim().slice(0, 120) || "Servicios Profesionales";
  const stage = params.stage === "followup_1" || params.stage === "followup_2" ? params.stage : "initial";
  const tone = params.tone === "consultivo" || params.tone === "direto" ? params.tone : "executivo";
  if (empresa.length < 2) {
    throw new Error("Nome da empresa obrigat\xF3rio para gerar o rascunho em espanhol.");
  }
  const baseTemplate = buildB2BDraftByStage({
    empresa,
    responsavel,
    regiao,
    nicho,
    stage
  });
  const stageInstruction = stage === "followup_1" ? "ETAPA DA CAD\xCANCIA: 1\xBA FOLLOW-UP GENTIL (4\u20137 dias ap\xF3s o primeiro envio). Retome brevemente a proposta anterior em 2\u20133 par\xE1grafos curtos, reforce aus\xEAncia de custo/exclusividade e convide para uma conversa r\xE1pida de 10 minutos." : stage === "followup_2" ? "ETAPA DA CAD\xCANCIA: 2\xBA FOLLOW-UP / ENCERRAMENTO ELEGANTE DE CICLO. Seja muito breve e respeitoso, avisando que este \xE9 o \xFAltimo contato para n\xE3o lotar a caixa de entrada e deixando o link de cadastro (https://dmintegrachile.vercel.app/seja-parceiro) aberto caso tenham interesse futuro." : "ETAPA DA CAD\xCANCIA: 1\xBA CONTATO DE PROSPEC\xC7\xC3O B2B. Apresente a proposta de alian\xE7a de Referidos Seleccionados y Rec\xEDprocos de forma clara e estruturada.";
  const toneInstruction = tone === "consultivo" ? "TOM: Consultivo e pr\xF3ximo, valorizando sinergia bilateral e experi\xEAncia das fam\xEDlias brasileiras chegando ao Chile." : tone === "direto" ? "TOM: Direto, ultra-objetivo e conciso (m\xE1ximo ~140 palavras antes da assinatura), ideal para executivos ocupados." : "TOM: Executivo institucional, s\xF3brio, cordial e persuasivo em espanhol chileno/neutro corporativo.";
  const prompt = `
Redija um e-mail B2B em ESPANHOL CHILENO / NEUTRO corporativo para apresentar a D&M Integra Chile \u2013 Relocation & Assessoria a uma potencial empresa parceira no Chile.

${stageInstruction}
${toneInstruction}

Dados do destinat\xE1rio:
- Empresa: ${empresa}
- Respons\xE1vel/Contato: ${responsavel || "Equipo Directivo"}
- Regi\xE3o/Cidade no Chile: ${regiao}
- Nicho/Rubro: ${nicho}
${params.siteOuRede ? `- Site/Rede: ${params.siteOuRede}` : ""}

PONTOS OBRIGAT\xD3RIOS QUE DEVEM CONSTAR NO CORPO:
1. Sauda\xE7\xE3o personalizada para ${responsavel || `el equipo de ${empresa}`} mencionando brevemente a atua\xE7\xE3o em ${regiao} (${nicho}).
2. Apresenta\xE7\xE3o da "D&M Integra Chile \u2013 Relocation & Assessoria" e do modelo de "Referidos Seleccionados y Rec\xEDprocos":
   - Foco exclusivo de D&M Integra Chile em assessoria migrat\xF3ria (SERMIG e RUT), sem competir com o servi\xE7o do parceiro.
   - Clientes brasileiros precalificados pelo nosso ecossistema digital.
   - Incorpora\xE7\xE3o sem custo e 100% de autonomia comercial e tarif\xE1ria.
   - Conformidade com LGPD (Brasil) e Ley 19.628 (Chile).
   - Links institucionais: https://dmintegrachile.vercel.app/parceiros e https://dmintegrachile.vercel.app/seja-parceiro
3. Finalizar EXATAMENTE com a assinatura fixa abaixo (sem alterar nenhuma linha):
${MANDATORY_B2B_SIGNATURE}

Retorne EXCLUSIVAMENTE um objeto JSON v\xE1lido (sem markdown) no formato:
{
  "subject": "Assunto executivo em espanhol",
  "body": "Corpo completo em texto puro com quebras de linha \\n"
}
`.trim();
  const ai = createGeminiClientIfConfigured();
  if (ai) {
    const { primary, fallback } = getB2BGeminiModels();
    const modelsToTry = primary === fallback ? [primary] : [primary, fallback];
    for (const model of modelsToTry) {
      try {
        const isGemini4 = /^gemini-4-/i.test(model);
        const response = await ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            ...isGemini4 ? { thinkingConfig: { thinkingLevel: ThinkingLevel2.LOW } } : {}
          }
        });
        const rawText = (response.text || "").trim();
        const cleaned = rawText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
        const parsed = JSON.parse(cleaned);
        const subject = String(parsed.subject || baseTemplate.subject).trim().slice(0, 220);
        const body = ensureMandatoryB2BSignature(String(parsed.body || baseTemplate.body));
        return { subject, body, model, provider: "gemini" };
      } catch {
      }
    }
  }
  const altProviders = resolveAlternativeAiProvidersFromEnv();
  for (const provider of altProviders) {
    const altRes = await generateDraftViaAlternativeProvider(provider, prompt, baseTemplate);
    if (altRes) return altRes;
  }
  return {
    subject: baseTemplate.subject,
    body: baseTemplate.body,
    model: "template-es-executivo",
    provider: "template_es"
  };
}

// server/b2bProspectionService.ts
import fs5 from "node:fs";
import path5 from "node:path";

// src/utils/dateUtils.ts
function parseFlexibleDate(str) {
  if (!str) return null;
  const trimmed = str.trim();
  const brMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (brMatch) {
    const [, dd, mm, yyyy] = brMatch;
    const d = /* @__PURE__ */ new Date(`${yyyy}-${mm}-${dd}T12:00:00-03:00`);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const isoDateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoDateOnly) {
    const d = /* @__PURE__ */ new Date(`${trimmed}T12:00:00-03:00`);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}
function formatDateBR(input) {
  if (!input) return "\u2014";
  const d = typeof input === "string" ? parseFlexibleDate(input) : input;
  if (!d || Number.isNaN(d.getTime())) return "\u2014";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  }).format(d);
}

// src/utils/emailReminderSchedule.ts
var EMAIL_REMINDER_TIMEZONE_OPTIONS = [
  { id: "America/Sao_Paulo", label: "Bras\xEDlia (GMT-3)", utcOffsetHours: -3 },
  { id: "America/Santiago", label: "Santiago do Chile (GMT-3 / GMT-4)", utcOffsetHours: -3 },
  { id: "UTC", label: "UTC (GMT+0)", utcOffsetHours: 0 }
];
var EMAIL_TEMPLATE_PRESETS = [
  {
    id: "padrao_sermig",
    label: "Padr\xE3o SERMIG",
    description: "Tom institucional equilibrado para acompanhamento preventivo.",
    subjectTemplate: "Lembrete de Vencimento ({{dias}}d): {{documento}} \u2014 {{empresa}}",
    introTemplate: 'Identificamos no seu processo junto ao SERMIG que o item "{{documento}}" possui validade pr\xF3xima do vencimento. Recomendamos providenciar a renova\xE7\xE3o ou o envio da vers\xE3o atualizada pelo Portal do Cliente para evitar atrasos na an\xE1lise migrat\xF3ria.'
  },
  {
    id: "urgente_renovacao",
    label: "Urg\xEAncia & Prorroga\xE7\xE3o",
    description: "Ideal para janelas curtas (\u2264 15 dias) e vistos/resid\xEAncias.",
    subjectTemplate: "[A\xC7\xC3O PRIORIT\xC1RIA] Validade pr\xF3xima: {{documento}} ({{dias}}d) \u2014 {{empresa}}",
    introTemplate: 'Aten\xE7\xE3o priorit\xE1ria: restam poucos dias para o vencimento de "{{documento}}". Para preservar sua regularidade migrat\xF3ria no Chile e evitar exig\xEAncias ou perda de prazo, encaminhe o documento renovado o quanto antes no Portal do Cliente.'
  },
  {
    id: "preventivo_cordial",
    label: "Preventivo Antecipado",
    description: "Comunica\xE7\xE3o acolhedora para avisos com 30 a 60 dias de anteced\xEAncia.",
    subjectTemplate: "Aviso preventivo de validade: {{documento}} \u2014 {{empresa}}",
    introTemplate: 'Passando com anteced\xEAncia para lembrar que "{{documento}}" entrar\xE1 em breve na janela de renova\xE7\xE3o. Como certid\xF5es, apostilas e tradu\xE7\xF5es podem exigir alguns dias \xFAteis, este aviso ajuda voc\xEA a se organizar com tranquilidade.'
  }
];
var DEFAULT_EMAIL_REMINDER_POLICY = {
  enabled: true,
  alertThresholdsDays: [30, 15, 7],
  cooldownDays: 7,
  scheduleTime: "09:00",
  timezone: "America/Sao_Paulo",
  frequency: "daily",
  includeCaseDocuments: true,
  includePassports: true,
  includeVisaAndResidence: true,
  copyConsultant: false,
  copyCustomEmail: "",
  subjectTemplate: EMAIL_TEMPLATE_PRESETS[0].subjectTemplate,
  introTemplate: EMAIL_TEMPLATE_PRESETS[0].introTemplate,
  updatedAt: (/* @__PURE__ */ new Date(0)).toISOString()
};
var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
var TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
function isValidScheduleTime(raw) {
  return Boolean(raw && TIME_RE.test(raw.trim()));
}
function isValidOptionalEmail(raw) {
  const trimmed = (raw || "").trim();
  if (!trimmed) return true;
  if (/[\r\n]/.test(trimmed) || trimmed.length > 254) return false;
  return EMAIL_RE.test(trimmed);
}
function normalizeAlertThresholds(raw) {
  if (!Array.isArray(raw)) return [...DEFAULT_EMAIL_REMINDER_POLICY.alertThresholdsDays];
  const unique = /* @__PURE__ */ new Set();
  for (const val of raw) {
    const n = Math.round(Number(val));
    if (Number.isFinite(n) && n >= 1 && n <= 180) {
      unique.add(n);
    }
  }
  const sorted = Array.from(unique).sort((a, b) => b - a);
  return sorted.length > 0 ? sorted.slice(0, 8) : [30, 15, 7];
}
function normalizeEmailReminderPolicy(raw) {
  const src = raw || {};
  const frequency = src.frequency === "daily" || src.frequency === "weekdays" || src.frequency === "every_12h" ? src.frequency : DEFAULT_EMAIL_REMINDER_POLICY.frequency;
  const timezone = src.timezone === "America/Sao_Paulo" || src.timezone === "America/Santiago" || src.timezone === "UTC" ? src.timezone : DEFAULT_EMAIL_REMINDER_POLICY.timezone;
  const scheduleTime = isValidScheduleTime(src.scheduleTime) ? src.scheduleTime.trim() : DEFAULT_EMAIL_REMINDER_POLICY.scheduleTime;
  const cooldownRaw = Math.round(Number(src.cooldownDays ?? DEFAULT_EMAIL_REMINDER_POLICY.cooldownDays));
  const cooldownDays = Number.isFinite(cooldownRaw) ? Math.min(60, Math.max(1, cooldownRaw)) : 7;
  const subjectTemplate = (src.subjectTemplate || DEFAULT_EMAIL_REMINDER_POLICY.subjectTemplate).replace(/[\r\n]+/g, " ").trim().slice(0, 200);
  const introTemplate = (src.introTemplate || DEFAULT_EMAIL_REMINDER_POLICY.introTemplate).trim().slice(0, 1500);
  const copyCustomEmail = (src.copyCustomEmail || "").trim().slice(0, 200);
  return {
    enabled: src.enabled ?? DEFAULT_EMAIL_REMINDER_POLICY.enabled,
    alertThresholdsDays: normalizeAlertThresholds(src.alertThresholdsDays),
    cooldownDays,
    scheduleTime,
    timezone,
    frequency,
    includeCaseDocuments: src.includeCaseDocuments ?? true,
    includePassports: src.includePassports ?? true,
    includeVisaAndResidence: src.includeVisaAndResidence ?? true,
    copyConsultant: Boolean(src.copyConsultant),
    ...copyCustomEmail ? { copyCustomEmail } : {},
    subjectTemplate: subjectTemplate || DEFAULT_EMAIL_REMINDER_POLICY.subjectTemplate,
    introTemplate: introTemplate || DEFAULT_EMAIL_REMINDER_POLICY.introTemplate,
    ...src.lastScheduledRunAt ? { lastScheduledRunAt: src.lastScheduledRunAt } : {},
    ...src.lastScheduledStatus ? { lastScheduledStatus: src.lastScheduledStatus } : {},
    ...src.lastScheduledSummary ? { lastScheduledSummary: src.lastScheduledSummary.slice(0, 400) } : {},
    ...src.nextScheduledRunAt ? { nextScheduledRunAt: src.nextScheduledRunAt } : {},
    ...src.updatedByUid ? { updatedByUid: src.updatedByUid } : {},
    ...src.updatedByEmail ? { updatedByEmail: src.updatedByEmail } : {},
    updatedAt: src.updatedAt || (/* @__PURE__ */ new Date()).toISOString()
  };
}
function validateEmailReminderPolicy(policy) {
  const errors = [];
  if (!Array.isArray(policy.alertThresholdsDays) || policy.alertThresholdsDays.length === 0) {
    errors.push("Selecione ao menos uma janela de anteced\xEAncia (ex.: 30, 15 ou 7 dias).");
  } else {
    const invalid = policy.alertThresholdsDays.some((d) => !Number.isFinite(d) || d < 1 || d > 180);
    if (invalid) {
      errors.push("Cada janela de anteced\xEAncia deve estar entre 1 e 180 dias.");
    }
  }
  if (!Number.isFinite(policy.cooldownDays) || policy.cooldownDays < 1 || policy.cooldownDays > 60) {
    errors.push("O intervalo anti-spam (cooldown) deve estar entre 1 e 60 dias.");
  }
  if (!isValidScheduleTime(policy.scheduleTime)) {
    errors.push("Informe um hor\xE1rio v\xE1lido no formato HH:MM (ex.: 09:00).");
  }
  if (!policy.includeCaseDocuments && !policy.includePassports && !policy.includeVisaAndResidence) {
    errors.push("Ative ao menos uma categoria monitorada (Documentos, Passaportes ou Vistos/Resid\xEAncias).");
  }
  if (!isValidOptionalEmail(policy.copyCustomEmail)) {
    errors.push("O e-mail adicional em c\xF3pia (CC) informado \xE9 inv\xE1lido.");
  }
  if (!policy.subjectTemplate || policy.subjectTemplate.trim().length < 5) {
    errors.push("Defina um modelo de assunto com ao menos 5 caracteres.");
  }
  if (!policy.introTemplate || policy.introTemplate.trim().length < 15) {
    errors.push("Defina um texto introdut\xF3rio com ao menos 15 caracteres.");
  }
  return errors;
}
function getMaxAlertWindowDays(policy) {
  const normalized = normalizeAlertThresholds(policy.alertThresholdsDays);
  return Math.max(...normalized, 30);
}
function getTimezoneUtcOffsetHours(tz) {
  const found = EMAIL_REMINDER_TIMEZONE_OPTIONS.find((item) => item.id === tz);
  return found ? found.utcOffsetHours : -3;
}
function computeNextReminderRunIso(policy, now = /* @__PURE__ */ new Date()) {
  const match = TIME_RE.exec((policy.scheduleTime || "09:00").trim());
  const targetHour = match ? Number(match[1]) : 9;
  const targetMinute = match ? Number(match[2]) : 0;
  const offsetHours = getTimezoneUtcOffsetHours(policy.timezone);
  const offsetMs = offsetHours * 3600 * 1e3;
  const localNowMs = now.getTime() + offsetMs;
  const localNow = new Date(localNowMs);
  const buildLocalCandidateUtc = (year, month, day, hour, minute) => Date.UTC(year, month, day, hour, minute, 0, 0) - offsetMs;
  if (policy.frequency === "every_12h") {
    const firstSlot = buildLocalCandidateUtc(
      localNow.getUTCFullYear(),
      localNow.getUTCMonth(),
      localNow.getUTCDate(),
      targetHour,
      targetMinute
    );
    const secondHour = (targetHour + 12) % 24;
    const secondDayOffset = targetHour + 12 >= 24 ? 1 : 0;
    const secondSlot = buildLocalCandidateUtc(
      localNow.getUTCFullYear(),
      localNow.getUTCMonth(),
      localNow.getUTCDate() + secondDayOffset,
      secondHour,
      targetMinute
    );
    const nextDaySlot = buildLocalCandidateUtc(
      localNow.getUTCFullYear(),
      localNow.getUTCMonth(),
      localNow.getUTCDate() + 1,
      targetHour,
      targetMinute
    );
    const candidates = [firstSlot, secondSlot, nextDaySlot].sort((a, b) => a - b);
    const chosen = candidates.find((ts) => ts > now.getTime() + 3e4) ?? nextDaySlot;
    return new Date(chosen).toISOString();
  }
  let dayOffset = 0;
  for (let i = 0; i < 8; i++) {
    const candidateUtc = buildLocalCandidateUtc(
      localNow.getUTCFullYear(),
      localNow.getUTCMonth(),
      localNow.getUTCDate() + dayOffset,
      targetHour,
      targetMinute
    );
    const candidateLocal = new Date(candidateUtc + offsetMs);
    const weekday = candidateLocal.getUTCDay();
    const isWeekdayOk = policy.frequency !== "weekdays" || weekday >= 1 && weekday <= 5;
    if (candidateUtc > now.getTime() + 3e4 && isWeekdayOk) {
      return new Date(candidateUtc).toISOString();
    }
    dayOffset += 1;
  }
  const fallback = buildLocalCandidateUtc(
    localNow.getUTCFullYear(),
    localNow.getUTCMonth(),
    localNow.getUTCDate() + 1,
    targetHour,
    targetMinute
  );
  return new Date(fallback).toISOString();
}
function renderEmailTemplatePreview(params) {
  const daysText = params.daysRemaining === null ? "\u2014" : params.daysRemaining <= 0 ? "0" : String(params.daysRemaining);
  const replaceTokens = (raw) => raw.replace(/\{\{\s*cliente\s*\}\}/gi, params.clientName || "Cliente").replace(/\{\{\s*documento\s*\}\}/gi, params.documentName || "Documento").replace(/\{\{\s*dias\s*\}\}/gi, daysText).replace(/\{\{\s*validade\s*\}\}/gi, params.expirationDateBR || "\u2014").replace(/\{\{\s*processo\s*\}\}/gi, params.caseTitle || "Processo Migrat\xF3rio").replace(/\{\{\s*empresa\s*\}\}/gi, params.brandName || "D&M Integra Chile");
  return {
    subject: replaceTokens(params.subjectTemplate || DEFAULT_EMAIL_REMINDER_POLICY.subjectTemplate).replace(/[\r\n]+/g, " ").trim(),
    intro: replaceTokens(params.introTemplate || DEFAULT_EMAIL_REMINDER_POLICY.introTemplate).trim()
  };
}

// server/emailReminderService.ts
function extractGmailAddress(raw) {
  if (!raw) return "";
  const match = raw.match(/([a-zA-Z0-9._%+-]+@(?:gmail|googlemail)\.com)\b/i);
  return match ? match[1].trim().toLowerCase() : "";
}
function getSmtpConfigFromEnv(env = process.env) {
  const gmailAppPassRaw = (env.GMAIL_APP_PASSWORD || "").trim();
  const hasGmailAppPass = Boolean(gmailAppPassRaw);
  const gmailUserExplicit = (env.GMAIL_USER || "").trim();
  const smtpUserExplicit = (env.SMTP_USER || "").trim();
  const alertRaw = Number(env.EXPIRATION_ALERT_DAYS || "30");
  const alertDays = Number.isFinite(alertRaw) && alertRaw >= 1 && alertRaw <= 180 ? Math.round(alertRaw) : 30;
  const cooldownRaw = Number(env.EXPIRATION_EMAIL_COOLDOWN_DAYS || "7");
  const cooldownDays = Number.isFinite(cooldownRaw) && cooldownRaw >= 1 ? Math.round(cooldownRaw) : 7;
  const replyTo = (env.SMTP_REPLY_TO || "").trim() || void 0;
  if (hasGmailAppPass) {
    const inferredGmailUser = gmailUserExplicit || extractGmailAddress(smtpUserExplicit) || extractGmailAddress(env.SMTP_FROM) || extractGmailAddress(env.ADMIN_EMAILS);
    const user2 = inferredGmailUser;
    const host2 = "smtp.gmail.com";
    const port2 = 465;
    const secure2 = true;
    const pass2 = gmailAppPassRaw.replace(/\s+/g, "");
    const from2 = user2 ? `D&M Integra Chile <${user2}>` : "D&M Integra Chile <noreply@dmintegrachile.com>";
    const missingVars2 = [];
    if (!user2) missingVars2.push("GMAIL_USER");
    if (!pass2) missingVars2.push("GMAIL_APP_PASSWORD");
    return {
      host: host2,
      port: port2,
      secure: secure2,
      user: user2,
      pass: pass2,
      from: from2,
      replyTo,
      alertDays,
      cooldownDays,
      configured: missingVars2.length === 0,
      missingVars: missingVars2
    };
  }
  const user = smtpUserExplicit || gmailUserExplicit;
  const isGmailUser = /@(gmail|googlemail)\.com$/i.test(user);
  const rawHost = (env.SMTP_HOST || "").trim();
  const host = rawHost || (isGmailUser ? "smtp.gmail.com" : "");
  const isGmailHost = host.toLowerCase().includes("gmail.com");
  const defaultPort = isGmailHost && !env.SMTP_PORT ? 465 : 587;
  const portRaw = Number(env.SMTP_PORT || String(defaultPort));
  const port = Number.isFinite(portRaw) && portRaw > 0 ? portRaw : defaultPort;
  const secureEnv = (env.SMTP_SECURE || "").trim().toLowerCase();
  const secure = secureEnv === "true" || secureEnv === "1" || port === 465;
  const rawPass = (env.SMTP_PASS || "").trim();
  const pass = isGmailHost ? rawPass.replace(/\s+/g, "") : rawPass;
  const from = (env.SMTP_FROM || (user ? `D&M Integra Chile <${user}>` : "D&M Integra Chile <noreply@dmintegrachile.com>")).trim();
  const missingVars = [];
  if (!host) missingVars.push("SMTP_HOST");
  if (!user) missingVars.push("SMTP_USER");
  if (!pass) missingVars.push("SMTP_PASS");
  const configured = missingVars.length === 0;
  return {
    host,
    port,
    secure,
    user,
    pass,
    from,
    replyTo,
    alertDays,
    cooldownDays,
    configured,
    missingVars
  };
}
function isValidEmailAddress(email) {
  if (!email) return false;
  const trimmed = email.trim();
  if (/[\r\n]/.test(trimmed) || trimmed.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}
function sanitizeHeaderLine(raw) {
  return String(raw || "").replace(/[\r\n]+/g, " ").trim();
}
function sanitizeHttpUrl(raw) {
  const trimmed = (raw || "").trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return "";
  } catch {
    return "";
  }
}
function escapeHtml(raw) {
  return String(raw || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function isReminderInEmailCooldown(params) {
  const {
    docId,
    caseId,
    nomeDocumento,
    severity,
    communicationLogs,
    cooldownDays = 7,
    now = /* @__PURE__ */ new Date()
  } = params;
  const effectiveCooldownDays = severity === "vencido" || severity === "critico" ? Math.min(cooldownDays, 2) : cooldownDays;
  const matching = communicationLogs.filter((log) => {
    if (log.canal !== "E-mail") return false;
    if (log.documentId && log.documentId === docId) return true;
    if (caseId && nomeDocumento && log.caseId === caseId && (log.assunto || "").includes("Vencimento") && (log.assunto || "").includes(nomeDocumento)) {
      return true;
    }
    return false;
  }).sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
  const latest = matching[0];
  if (!latest?.createdAt) {
    return { inCooldown: false, effectiveCooldownDays };
  }
  const parsedMs = Date.parse(latest.createdAt);
  if (!Number.isFinite(parsedMs)) {
    return { inCooldown: false, effectiveCooldownDays };
  }
  const diffDays = (now.getTime() - parsedMs) / 864e5;
  return {
    inCooldown: diffDays < effectiveCooldownDays,
    lastSentAt: latest.createdAt,
    effectiveCooldownDays
  };
}
function buildExpirationEmailTemplate(params) {
  const {
    brandName,
    clientName,
    caseTitle,
    items,
    portalUrl = "",
    replyTo,
    alertDays = 30,
    subjectTemplate,
    introTemplate
  } = params;
  const safeBrand = escapeHtml(brandName || "D&M Integra Chile \u2013 Relocation & Assessoria");
  const safeClient = escapeHtml(clientName || "Cliente");
  const safeCase = escapeHtml(caseTitle || "Processo Migrat\xF3rio");
  const cleanPortalUrl = sanitizeHttpUrl(portalUrl);
  const hasUrgent = items.some((i) => i.severity === "vencido" || i.severity === "critico");
  const hasVisaItem = items.some((i) => i.itemKind === "visto" || i.itemKind === "prazo_visto");
  const cleanBrandLine = sanitizeHeaderLine(brandName || "D&M Integra Chile");
  const subjectPrefix = hasUrgent ? "[URGENTE] " : hasVisaItem ? "[ALERTA DE VISTO \xB7 30 DIAS] " : "";
  const renderedCustom = subjectTemplate || introTemplate ? renderEmailTemplatePreview({
    subjectTemplate: subjectTemplate || "",
    introTemplate: introTemplate || "",
    clientName: clientName || "Cliente",
    documentName: items.length === 1 ? items[0].nomeDocumento : `${items.length} documentos/itens monitorados`,
    daysRemaining: items[0]?.daysRemaining ?? alertDays,
    expirationDateBR: items[0]?.dataValidadeBR || "\u2014",
    caseTitle: caseTitle || "Processo Migrat\xF3rio",
    brandName: cleanBrandLine
  }) : null;
  const subject = sanitizeHeaderLine(
    subjectTemplate && renderedCustom?.subject ? `${hasUrgent && !renderedCustom.subject.toUpperCase().includes("URGENTE") ? "[URGENTE] " : ""}${renderedCustom.subject}` : items.length === 1 ? `${subjectPrefix}Lembrete de Vencimento: ${items[0].nomeDocumento} \u2014 ${cleanBrandLine}` : `${subjectPrefix}Lembrete de Vencimento (${items.length} itens \u2264 ${alertDays} dias) \u2014 ${cleanBrandLine}`
  );
  const rowsHtml = items.map((item) => {
    const badgeColor = item.severity === "vencido" || item.severity === "critico" ? "#A61C2B" : "#8C6D14";
    const badgeBg = item.severity === "vencido" || item.severity === "critico" ? "#FEF2F2" : "#FEF9EC";
    const kindLabel = item.itemKind === "visto" ? "Visto / Resid\xEAncia" : item.itemKind === "prazo_visto" ? "Prazo Migrat\xF3rio" : item.obrigatorio ? "Documento Obrigat\xF3rio" : "Documento Complementar";
    const emissaoBr = item.dataEmissao ? formatDateBR(item.dataEmissao) : "\u2014";
    return `
        <tr>
          <td style="padding:12px 14px;border-bottom:1px solid #E5DFD2;vertical-align:top;">
            <div style="font-size:10px;letter-spacing:0.8px;text-transform:uppercase;color:${item.itemKind === "visto" || item.itemKind === "prazo_visto" ? "#146B43" : "#8C6D14"};font-weight:700;margin-bottom:3px;">${escapeHtml(kindLabel)}</div>
            <div style="font-weight:700;color:#0B1F33;font-size:14px;">${escapeHtml(item.nomeDocumento)}</div>
            <div style="font-size:12px;color:#4A5A6D;margin-top:2px;">Titular/Pessoa: ${escapeHtml(item.pessoa)}</div>
          </td>
          <td style="padding:12px 14px;border-bottom:1px solid #E5DFD2;font-size:13px;color:#334155;white-space:nowrap;vertical-align:top;">
            <div>Emiss\xE3o/Ref.: ${escapeHtml(emissaoBr)}</div>
            <div style="font-weight:700;color:#0B1F33;margin-top:2px;">Validade: ${escapeHtml(item.dataValidadeBR)}</div>
          </td>
          <td style="padding:12px 14px;border-bottom:1px solid #E5DFD2;vertical-align:top;text-align:right;">
            <span style="display:inline-block;padding:4px 9px;border-radius:6px;background:${badgeBg};color:${badgeColor};font-weight:700;font-size:12px;white-space:nowrap;border:1px solid ${badgeColor}33;">
              ${escapeHtml(item.statusLabel)}
            </span>
          </td>
        </tr>
      `;
  }).join("");
  const portalSectionHtml = cleanPortalUrl ? `<div style="margin:24px 0 8px 0;">
        <a href="${escapeHtml(cleanPortalUrl)}" style="display:inline-block;background:#0B1F33;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14px;padding:12px 22px;border-radius:8px;border-bottom:2px solid #C8A236;">
          Acessar Portal do Cliente
        </a>
      </div>` : "";
  const introContext = introTemplate && renderedCustom?.intro ? escapeHtml(renderedCustom.intro).replace(/\n/g, "<br />") : hasVisaItem ? `Identificamos no processo <strong>${safeCase}</strong> alerta(s) cr\xEDtico(s) de vencimento de visto, resid\xEAncia ou documento dentro da janela preventiva de <strong>${alertDays} dias</strong>. Recomendamos iniciar imediatamente os procedimentos de prorroga\xE7\xE3o, emiss\xE3o ou envio no Portal do Cliente para preservar sua regularidade junto ao SERMIG (Chile).` : `Identificamos no processo <strong>${safeCase}</strong> ${items.length === 1 ? `um documento exigido com validade vencida ou expirando dentro de ${alertDays} dias` : `${items.length} documentos exigidos com validade vencida ou expirando dentro de ${alertDays} dias`}. Recomendamos providenciar a reemiss\xE3o ou o envio da vers\xE3o atualizada para evitar atrasos junto ao SERMIG.`;
  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:0;background:#F7F5F0;font-family:'Plus Jakarta Sans',Arial,Helvetica,sans-serif;color:#0B1523;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F7F5F0;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="620" cellspacing="0" cellpadding="0" style="max-width:620px;width:100%;background:#FFFFFF;border-radius:12px;overflow:hidden;border:1px solid #E5DFD2;">
          <tr>
            <td style="height:5px;background:linear-gradient(90deg,#146B43 0%,#146B43 24%,#C8A236 24%,#C8A236 42%,#0B1F33 42%,#0B1F33 78%,#A61C2B 78%,#A61C2B 100%);font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <tr>
            <td style="padding:24px 28px;border-bottom:1px solid #1C324B;background:#0B1F33;color:#FFFFFF;">
              <div style="font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:#E5C76B;font-weight:700;">
                Alerta Preventivo Autom\xE1tico \xB7 Janela de ${alertDays} Dias
              </div>
              <div style="font-size:21px;font-weight:800;margin-top:4px;color:#FFFFFF;font-family:Georgia,serif;">
                ${safeBrand}
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 28px;">
              <p style="margin:0 0 12px 0;font-size:15px;line-height:1.5;">
                Ol\xE1, <strong>${safeClient}</strong>,
              </p>
              <p style="margin:0 0 18px 0;font-size:14px;line-height:1.6;color:#334155;">
                ${introContext}
              </p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #E5DFD2;border-radius:8px;overflow:hidden;border-collapse:collapse;">
                <thead>
                  <tr style="background:#FAF9F6;border-bottom:1px solid #E5DFD2;">
                    <th align="left" style="padding:10px 14px;font-size:11px;text-transform:uppercase;letter-spacing:0.6px;color:#4A5A6D;">Item / Documento</th>
                    <th align="left" style="padding:10px 14px;font-size:11px;text-transform:uppercase;letter-spacing:0.6px;color:#4A5A6D;">Datas</th>
                    <th align="right" style="padding:10px 14px;font-size:11px;text-transform:uppercase;letter-spacing:0.6px;color:#4A5A6D;">Prazo</th>
                  </tr>
                </thead>
                <tbody>
                  ${rowsHtml}
                </tbody>
              </table>

              ${portalSectionHtml}

              <p style="margin:18px 0 0 0;font-size:12.5px;line-height:1.5;color:#4A5A6D;">
                Caso voc\xEA j\xE1 tenha renovado, reemitido ou apostilado ${items.length === 1 ? "este item" : "estes itens"}, basta anexar o novo arquivo diretamente no Portal do Cliente${replyTo ? ` ou responder a este e-mail (${escapeHtml(replyTo)})` : ""}.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:14px 28px;background:#FAF9F6;border-top:1px solid #E5DFD2;font-size:11px;color:#64748B;">
              ${safeBrand} \xB7 Monitoramento autom\xE1tico de vistos e prazos migrat\xF3rios (SERMIG \xB7 Ley N\xBA 21.325).
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
  const lines = [
    `${brandName} \u2014 Alerta Preventivo de Vencimento (\u2264 ${alertDays} dias)`,
    "",
    `Ol\xE1, ${clientName || "Cliente"},`,
    `No processo "${caseTitle || "Processo Migrat\xF3rio"}", identificamos o(s) seguinte(s) visto(s)/documento(s) com vencimento em at\xE9 ${alertDays} dias ou vencidos:`,
    "",
    ...items.map(
      (i) => `- [${i.itemKind === "visto" ? "VISTO" : i.itemKind === "prazo_visto" ? "PRAZO" : "DOC"}] ${i.nomeDocumento} (${i.pessoa}): ${i.statusLabel} | Validade: ${i.dataValidadeBR}`
    ),
    "",
    cleanPortalUrl ? `Envie a atualiza\xE7\xE3o pelo Portal do Cliente: ${cleanPortalUrl}` : "Envie a atualiza\xE7\xE3o pelo Portal do Cliente."
  ];
  return { subject, html, text: lines.join("\n") };
}
function createNodemailerTransporter(config) {
  let innerPromise = null;
  const getInner = async () => {
    if (!innerPromise) {
      innerPromise = import("nodemailer").then((mod) => {
        const nm = mod.default ?? mod;
        return nm.createTransport({
          host: config.host,
          port: config.port,
          secure: config.secure,
          auth: {
            user: config.user,
            pass: config.pass
          },
          connectionTimeout: 1e4,
          greetingTimeout: 1e4,
          socketTimeout: 15e3
        });
      });
    }
    return innerPromise;
  };
  return {
    async verify() {
      const t = await getInner();
      if (typeof t.verify === "function") {
        return t.verify();
      }
      return true;
    },
    async sendMail(mailOptions) {
      const t = await getInner();
      return t.sendMail(mailOptions);
    }
  };
}
async function verifySmtpConnection(params) {
  const smtp = params?.smtpOverride ?? getSmtpConfigFromEnv();
  const hostLabel = smtp.host ? `${smtp.host}:${smtp.port}` : "N\xE3o configurado";
  if (!smtp.configured && !params?.transporterOverride) {
    return {
      ok: false,
      smtpConfigured: false,
      hostLabel,
      port: smtp.port,
      secure: smtp.secure,
      alertDays: smtp.alertDays,
      cooldownDays: smtp.cooldownDays,
      message: "Defina GMAIL_USER e GMAIL_APP_PASSWORD (ou SMTP_HOST, SMTP_USER e SMTP_PASS) nas vari\xE1veis/segredos do servidor onde o app est\xE1 hospedado e republique para habilitar o envio real."
    };
  }
  const transporter = params?.transporterOverride ?? createNodemailerTransporter(smtp);
  try {
    if (typeof transporter.verify === "function") {
      await transporter.verify();
    }
    return {
      ok: true,
      smtpConfigured: true,
      hostLabel,
      port: smtp.port,
      secure: smtp.secure,
      alertDays: smtp.alertDays,
      cooldownDays: smtp.cooldownDays,
      message: `Conex\xE3o SMTP validada com sucesso (${hostLabel}). Alertas autom\xE1ticos configurados para \u2264 ${smtp.alertDays} dias antes do vencimento.`
    };
  } catch (err) {
    return {
      ok: false,
      smtpConfigured: smtp.configured,
      hostLabel,
      port: smtp.port,
      secure: smtp.secure,
      alertDays: smtp.alertDays,
      cooldownDays: smtp.cooldownDays,
      message: err instanceof Error ? `Falha na autentica\xE7\xE3o/conex\xE3o SMTP: ${err.message}` : "N\xE3o foi poss\xEDvel validar a conex\xE3o com o servidor SMTP."
    };
  }
}
async function sendTestExpirationEmail(params) {
  const smtp = params.smtpOverride ?? getSmtpConfigFromEnv();
  const effectiveAlertDays = typeof params.alertDays === "number" && Number.isFinite(params.alertDays) ? Math.min(180, Math.max(1, Math.round(params.alertDays))) : smtp.alertDays;
  if (!isValidEmailAddress(params.toEmail)) {
    return {
      ok: false,
      smtpConfigured: smtp.configured,
      message: "Informe um endere\xE7o de e-mail v\xE1lido para receber o teste."
    };
  }
  if (!smtp.configured && !params.transporterOverride) {
    return {
      ok: false,
      smtpConfigured: false,
      message: "SMTP n\xE3o configurado neste servidor (defina GMAIL_USER e GMAIL_APP_PASSWORD ou SMTP_HOST, SMTP_USER e SMTP_PASS nas vari\xE1veis de ambiente e republique)."
    };
  }
  const sampleDate = new Date(Date.now() + effectiveAlertDays * 864e5);
  const sampleIso = sampleDate.toISOString().slice(0, 10);
  const sampleItems = [
    {
      docId: "test_visa_30d",
      itemKind: "visto",
      caseId: "case_test",
      caseTitle: "Teste de Alerta Autom\xE1tico \u2014 Resid\xEAncia Temporal Mercosul",
      clientId: "cli_test",
      clientName: "Teste Administrativo",
      clientEmail: params.toEmail.trim(),
      nomeDocumento: "Visto / Resid\xEAncia Temporal (Subcategoria 15 \u2014 Mercosul)",
      pessoa: "Titular",
      obrigatorio: true,
      status: "Aprovado",
      severity: "atencao",
      daysRemaining: effectiveAlertDays,
      dataValidadeEfetiva: sampleIso,
      dataValidadeBR: formatDateBR(sampleIso),
      statusLabel: `Expira em ${effectiveAlertDays} dias`
    }
  ];
  const tpl = buildExpirationEmailTemplate({
    brandName: params.brandName || "D&M Integra Chile \u2013 Relocation & Assessoria",
    clientName: "Equipe / Teste de Automa\xE7\xE3o",
    caseTitle: "Valida\xE7\xE3o de Envio Autom\xE1tico (Nodemailer SMTP)",
    items: sampleItems,
    portalUrl: params.portalUrl,
    replyTo: smtp.replyTo,
    alertDays: effectiveAlertDays,
    subjectTemplate: params.subjectTemplate,
    introTemplate: params.introTemplate
  });
  const transporter = params.transporterOverride ?? createNodemailerTransporter(smtp);
  try {
    const info = await transporter.sendMail({
      from: smtp.from,
      to: params.toEmail.trim(),
      replyTo: smtp.replyTo,
      subject: `[TESTE SMTP] ${tpl.subject}`,
      text: tpl.text,
      html: tpl.html
    });
    return {
      ok: true,
      smtpConfigured: true,
      messageId: info.messageId,
      message: `E-mail de teste enviado com sucesso para ${params.toEmail.trim()} via Nodemailer.`
    };
  } catch (err) {
    return {
      ok: false,
      smtpConfigured: true,
      message: err instanceof Error ? `Erro SMTP ao enviar teste: ${err.message}` : "Falha ao enviar e-mail de teste."
    };
  }
}
async function persistCommunicationLogViaRest(params) {
  const { log } = params;
  const record = {
    id: log.id,
    canal: "E-mail",
    assunto: log.assunto.slice(0, 250),
    mensagem: log.mensagem.slice(0, 5e3),
    lidaPelaEquipe: true,
    lidaPeloCliente: false,
    createdAt: log.createdAt
  };
  if (log.clientId) record.clientId = log.clientId;
  if (log.caseId) record.caseId = log.caseId;
  if (log.autorNome) record.autorNome = log.autorNome.slice(0, 200);
  if (log.origem) record.origem = log.origem;
  if (log.remetenteUid) record.remetenteUid = log.remetenteUid;
  if (log.documentId) record.documentId = log.documentId;
  if (log.documentNome) record.documentNome = log.documentNome.slice(0, 250);
  try {
    getLocalSqliteStore().setDoc(`communicationLogs/${log.id}`, record);
    return true;
  } catch {
    return false;
  }
}
async function dispatchExpirationReminderEmails(input) {
  const now = input.now ?? /* @__PURE__ */ new Date();
  const smtp = input.smtpOverride ?? getSmtpConfigFromEnv();
  const effectiveAlertDays = typeof input.alertDaysOverride === "number" && Number.isFinite(input.alertDaysOverride) ? Math.min(180, Math.max(1, Math.round(input.alertDaysOverride))) : smtp.alertDays;
  const effectiveCooldownDays = typeof input.cooldownDaysOverride === "number" && Number.isFinite(input.cooldownDaysOverride) ? Math.min(60, Math.max(1, Math.round(input.cooldownDaysOverride))) : smtp.cooldownDays;
  const brandName = (input.brandName || "D&M Integra Chile \u2013 Relocation & Assessoria").trim();
  const communicationLogs = input.communicationLogs || [];
  const eligibleItems = input.items.filter(
    (i) => i.severity === "vencido" || i.severity === "critico" || i.severity === "atencao" || typeof i.daysRemaining === "number" && i.daysRemaining <= effectiveAlertDays
  );
  const outcomes = [];
  const toSend = [];
  let skippedCooldown = 0;
  let skippedNoEmail = 0;
  for (const item of eligibleItems) {
    if (!isValidEmailAddress(item.clientEmail)) {
      skippedNoEmail += 1;
      outcomes.push({
        docId: item.docId,
        clientEmail: item.clientEmail || "",
        status: "skipped_no_email",
        reason: "Cliente sem e-mail v\xE1lido cadastrado."
      });
      continue;
    }
    if (!input.forceSend && !input.previewOnly) {
      const cd = isReminderInEmailCooldown({
        docId: item.docId,
        caseId: item.caseId,
        nomeDocumento: item.nomeDocumento,
        severity: item.severity,
        communicationLogs,
        cooldownDays: effectiveCooldownDays,
        now
      });
      if (cd.inCooldown) {
        skippedCooldown += 1;
        outcomes.push({
          docId: item.docId,
          clientEmail: item.clientEmail,
          status: "skipped_cooldown",
          reason: `Lembrete j\xE1 enviado recentemente (intervalo de ${cd.effectiveCooldownDays} dias).`
        });
        continue;
      }
    }
    toSend.push(item);
  }
  const grouped = /* @__PURE__ */ new Map();
  for (const item of toSend) {
    const key = `${item.clientEmail.trim().toLowerCase()}::${item.caseId}`;
    const bucket = grouped.get(key) || [];
    bucket.push(item);
    grouped.set(key, bucket);
  }
  if (input.previewOnly) {
    const previewSource = toSend.length > 0 ? Array.from(grouped.values())[0] : eligibleItems.slice(0, 3);
    if (previewSource.length === 0) {
      return {
        ok: false,
        smtpConfigured: smtp.configured,
        alertDays: smtp.alertDays,
        sentEmails: 0,
        coveredDocs: 0,
        skippedCooldown,
        skippedNoEmail,
        failedCount: 0,
        warning: `N\xE3o h\xE1 vistos ou documentos com vencimento em at\xE9 ${smtp.alertDays} dias para pr\xE9-visualizar.`,
        outcomes,
        createdLogs: []
      };
    }
    const tpl = buildExpirationEmailTemplate({
      brandName,
      clientName: previewSource[0].clientName,
      caseTitle: previewSource[0].caseTitle,
      items: previewSource,
      portalUrl: input.portalUrl,
      replyTo: smtp.replyTo,
      alertDays: effectiveAlertDays,
      subjectTemplate: input.subjectTemplate,
      introTemplate: input.introTemplate
    });
    return {
      ok: true,
      smtpConfigured: smtp.configured,
      alertDays: effectiveAlertDays,
      sentEmails: 0,
      coveredDocs: previewSource.length,
      skippedCooldown,
      skippedNoEmail,
      failedCount: 0,
      previewHtml: tpl.html,
      previewSubject: tpl.subject,
      previewTo: previewSource[0].clientEmail || "(sem e-mail cadastrado)",
      outcomes: previewSource.map((i) => ({
        docId: i.docId,
        clientEmail: i.clientEmail,
        status: "preview"
      })),
      createdLogs: []
    };
  }
  if (toSend.length === 0) {
    return {
      ok: true,
      smtpConfigured: smtp.configured,
      alertDays: smtp.alertDays,
      sentEmails: 0,
      coveredDocs: 0,
      skippedCooldown,
      skippedNoEmail,
      failedCount: 0,
      warning: skippedCooldown > 0 ? "Todos os lembretes eleg\xEDveis j\xE1 receberam e-mail recentemente dentro da janela de controle." : "Nenhum visto ou documento eleg\xEDvel com e-mail v\xE1lido para envio neste momento.",
      outcomes,
      createdLogs: []
    };
  }
  if (!smtp.configured && !input.transporterOverride) {
    return {
      ok: false,
      smtpConfigured: false,
      alertDays: smtp.alertDays,
      sentEmails: 0,
      coveredDocs: 0,
      skippedCooldown,
      skippedNoEmail,
      failedCount: 0,
      warning: 'Servi\xE7o SMTP ainda n\xE3o configurado neste servidor (defina GMAIL_USER e GMAIL_APP_PASSWORD ou SMTP_HOST, SMTP_USER e SMTP_PASS nas vari\xE1veis de ambiente e republique). Use "Pr\xE9-visualizar E-mail" para validar o modelo.',
      outcomes,
      createdLogs: []
    };
  }
  const transporter = input.transporterOverride ?? createNodemailerTransporter(smtp);
  const createdLogs = [];
  let sentEmails = 0;
  let coveredDocs = 0;
  let failedCount = 0;
  for (const [, groupItems] of grouped.entries()) {
    const first = groupItems[0];
    const tpl = buildExpirationEmailTemplate({
      brandName,
      clientName: first.clientName,
      caseTitle: first.caseTitle,
      items: groupItems,
      portalUrl: input.portalUrl,
      replyTo: smtp.replyTo,
      alertDays: effectiveAlertDays,
      subjectTemplate: input.subjectTemplate,
      introTemplate: input.introTemplate
    });
    try {
      const ccList = [];
      const clientLower = first.clientEmail.trim().toLowerCase();
      for (const candidate of [input.copyConsultantEmail, input.copyCustomEmail]) {
        if (candidate && isValidEmailAddress(candidate) && candidate.trim().toLowerCase() !== clientLower && !ccList.includes(candidate.trim().toLowerCase())) {
          ccList.push(candidate.trim());
        }
      }
      const ccTarget = ccList.length > 0 ? ccList.join(", ") : void 0;
      const info = await transporter.sendMail({
        from: smtp.from,
        to: first.clientEmail.trim(),
        cc: ccTarget,
        replyTo: smtp.replyTo,
        subject: tpl.subject,
        text: tpl.text,
        html: tpl.html
      });
      sentEmails += 1;
      coveredDocs += groupItems.length;
      const nowIso = now.toISOString();
      for (const item of groupItems) {
        outcomes.push({
          docId: item.docId,
          clientEmail: item.clientEmail,
          status: "sent",
          messageId: info.messageId
        });
        const logId = `comm_email_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const kindTag = item.itemKind === "visto" ? `Alerta de Visto (\u2264 ${effectiveAlertDays}d)` : item.itemKind === "prazo_visto" ? "Alerta de Prazo Migrat\xF3rio" : "Lembrete de Vencimento";
        const logEntry = {
          id: logId,
          clientId: item.clientId,
          caseId: item.caseId,
          canal: "E-mail",
          assunto: `${kindTag}: ${item.nomeDocumento}`,
          mensagem: `E-mail autom\xE1tico enviado via Nodemailer para ${item.clientEmail} (${item.statusLabel} \xB7 Validade: ${item.dataValidadeBR}).`,
          autorNome: input.staffName || "Automa\xE7\xE3o de E-mails (Nodemailer)",
          origem: "equipe",
          remetenteUid: input.staffUid,
          documentId: item.docId,
          documentNome: item.nomeDocumento,
          lidaPelaEquipe: true,
          lidaPeloCliente: false,
          createdAt: nowIso
        };
        if (input.rawToken && input.projectId && input.databaseId) {
          await persistCommunicationLogViaRest({
            log: logEntry,
            rawToken: input.rawToken,
            projectId: input.projectId,
            databaseId: input.databaseId
          });
        }
        createdLogs.push(logEntry);
      }
    } catch (err) {
      failedCount += groupItems.length;
      const reason = err instanceof Error ? err.message : "Falha SMTP ao enviar lembrete.";
      for (const item of groupItems) {
        outcomes.push({
          docId: item.docId,
          clientEmail: item.clientEmail,
          status: "failed",
          reason
        });
      }
    }
  }
  return {
    ok: failedCount === 0,
    smtpConfigured: true,
    alertDays: effectiveAlertDays,
    sentEmails,
    coveredDocs,
    skippedCooldown,
    skippedNoEmail,
    failedCount,
    outcomes,
    createdLogs
  };
}
async function dispatchClientSelfExpirationAlert(input) {
  const smtp = input.smtpOverride ?? getSmtpConfigFromEnv();
  const safeAlertDays = Math.min(180, Math.max(1, Math.round(Number(input.alertDays) || smtp.alertDays || 30)));
  const recipientEmail = (input.recipientEmail || "").trim().toLowerCase();
  if (!isValidEmailAddress(recipientEmail)) {
    return {
      ok: false,
      mode: input.mode,
      smtpConfigured: smtp.configured,
      sent: false,
      alertDays: safeAlertDays,
      recipientEmail,
      eligibleCount: 0,
      subject: "",
      previewHtml: "",
      message: "Sua conta n\xE3o possui um e-mail v\xE1lido verificado para receber alertas."
    };
  }
  const eligible = (input.items || []).slice(0, 30).filter((item) => typeof item.daysRemaining === "number" && item.daysRemaining <= safeAlertDays).map((item) => ({
    ...item,
    clientEmail: recipientEmail,
    clientName: (input.clientName || item.clientName || "Cliente").slice(0, 140)
  }));
  if (eligible.length === 0) {
    return {
      ok: true,
      mode: input.mode,
      smtpConfigured: smtp.configured,
      sent: false,
      alertDays: safeAlertDays,
      recipientEmail,
      eligibleCount: 0,
      subject: "",
      previewHtml: "",
      message: `Nenhum visto ou documento com vencimento dentro dos pr\xF3ximos ${safeAlertDays} dias.`
    };
  }
  const tpl = buildExpirationEmailTemplate({
    brandName: (input.brandName || "D&M Integra Chile \u2013 Assessoria de Imigra\xE7\xE3o").trim(),
    clientName: (input.clientName || "Cliente").trim().slice(0, 140),
    caseTitle: (input.caseTitle || "Acompanhamento de Visto e RUT").trim().slice(0, 180),
    items: eligible,
    portalUrl: input.portalUrl,
    replyTo: smtp.replyTo,
    alertDays: safeAlertDays
  });
  if (input.mode === "preview") {
    return {
      ok: true,
      mode: "preview",
      smtpConfigured: smtp.configured,
      sent: false,
      alertDays: safeAlertDays,
      recipientEmail,
      eligibleCount: eligible.length,
      subject: tpl.subject,
      previewHtml: tpl.html,
      message: `Pr\xE9via pronta com ${eligible.length} item(ns) na janela de ${safeAlertDays} dias.`
    };
  }
  if (!smtp.configured && !input.transporterOverride) {
    return {
      ok: false,
      mode: input.mode,
      smtpConfigured: false,
      sent: false,
      alertDays: safeAlertDays,
      recipientEmail,
      eligibleCount: eligible.length,
      subject: tpl.subject,
      previewHtml: tpl.html,
      message: "O servidor de e-mail (SMTP) ainda n\xE3o foi ativado pelo administrador. Voc\xEA j\xE1 pode visualizar a pr\xE9via do alerta aqui no painel."
    };
  }
  const transporter = input.transporterOverride ?? createNodemailerTransporter(smtp);
  try {
    const info = await transporter.sendMail({
      from: smtp.from,
      to: recipientEmail,
      replyTo: smtp.replyTo,
      subject: tpl.subject,
      text: tpl.text,
      html: tpl.html
    });
    return {
      ok: true,
      mode: input.mode,
      smtpConfigured: true,
      sent: true,
      alertDays: safeAlertDays,
      recipientEmail,
      eligibleCount: eligible.length,
      subject: tpl.subject,
      previewHtml: tpl.html,
      messageId: info.messageId,
      message: `Alerta enviado via SMTP para ${recipientEmail} (${eligible.length} item(ns) com vencimento em at\xE9 ${safeAlertDays} dias).`
    };
  } catch (err) {
    return {
      ok: false,
      mode: input.mode,
      smtpConfigured: true,
      sent: false,
      alertDays: safeAlertDays,
      recipientEmail,
      eligibleCount: eligible.length,
      subject: tpl.subject,
      previewHtml: tpl.html,
      message: err instanceof Error ? `Falha ao enviar alerta por e-mail: ${err.message}` : "N\xE3o foi poss\xEDvel concluir o envio SMTP no momento."
    };
  }
}
var EmailReminderScheduler = class {
  constructor() {
    this.policy = normalizeEmailReminderPolicy(DEFAULT_EMAIL_REMINDER_POLICY);
    this.queuedItems = [];
    this.communicationLogs = [];
    this.brandName = "D&M Integra Chile \u2013 Relocation & Assessoria";
    this.portalUrl = "";
    this.syncedAt = null;
    this.nextRunAt = null;
    this.lastRunAt = null;
    this.lastRunStatus = "idle";
    this.lastRunSummary = "Aguardando sincroniza\xE7\xE3o do painel administrativo.";
    this.totalRuns = 0;
    this.recentRuns = [];
    this.timer = null;
    this.running = false;
  }
  syncSchedule(params) {
    const now = params.now ?? /* @__PURE__ */ new Date();
    this.policy = normalizeEmailReminderPolicy(params.policy);
    this.queuedItems = (params.items || []).slice(0, 150);
    this.communicationLogs = (params.communicationLogs || []).slice(0, 500);
    if (params.brandName) this.brandName = params.brandName.trim().slice(0, 140);
    if (params.portalUrl) this.portalUrl = sanitizeHttpUrl(params.portalUrl);
    this.copyConsultantEmail = params.copyConsultantEmail && isValidEmailAddress(params.copyConsultantEmail) ? params.copyConsultantEmail.trim() : void 0;
    this.syncedAt = now.toISOString();
    this.nextRunAt = this.policy.enabled ? computeNextReminderRunIso(this.policy, now) : null;
    if (this.lastRunStatus === "idle") {
      this.lastRunSummary = this.policy.enabled ? `Agendado (${this.policy.scheduleTime} \xB7 ${this.policy.timezone}) com ${this.queuedItems.length} item(ns) na fila.` : "Agendamento pausado pelo administrador.";
    }
    return this.getStatus();
  }
  getStatus() {
    return {
      active: Boolean(this.timer),
      enabled: this.policy.enabled,
      scheduleTime: this.policy.scheduleTime,
      timezone: this.policy.timezone,
      frequency: this.policy.frequency,
      alertThresholdsDays: [...this.policy.alertThresholdsDays],
      cooldownDays: this.policy.cooldownDays,
      queuedCount: this.queuedItems.length,
      nextRunAt: this.nextRunAt,
      lastRunAt: this.lastRunAt,
      lastRunStatus: this.lastRunStatus,
      lastRunSummary: this.lastRunSummary,
      syncedAt: this.syncedAt,
      totalRuns: this.totalRuns,
      recentRuns: [...this.recentRuns]
    };
  }
  async checkDueAndRun(opts) {
    const now = opts?.now ?? /* @__PURE__ */ new Date();
    if (this.running || !this.policy.enabled || !this.nextRunAt) {
      return { ran: false, status: this.getStatus() };
    }
    const nextMs = Date.parse(this.nextRunAt);
    if (!Number.isFinite(nextMs) || now.getTime() < nextMs) {
      return { ran: false, status: this.getStatus() };
    }
    this.running = true;
    try {
      const smtp = opts?.smtpOverride ?? getSmtpConfigFromEnv();
      const maxWindow = getMaxAlertWindowDays(this.policy);
      if (!smtp.configured && !opts?.transporterOverride) {
        this.recordRun({
          ranAt: now.toISOString(),
          trigger: "scheduled",
          status: "skipped",
          sentEmails: 0,
          coveredDocs: 0,
          failedCount: 0,
          summary: `Execu\xE7\xE3o adiada: vari\xE1veis ausentes no .env (${smtp.missingVars.join(", ")}).`
        });
      } else if (this.queuedItems.length === 0) {
        this.recordRun({
          ranAt: now.toISOString(),
          trigger: "scheduled",
          status: "skipped",
          sentEmails: 0,
          coveredDocs: 0,
          failedCount: 0,
          summary: "Nenhum documento eleg\xEDvel na fila agendada para este ciclo."
        });
      } else {
        const result = await dispatchExpirationReminderEmails({
          items: this.queuedItems,
          communicationLogs: this.communicationLogs,
          brandName: this.brandName,
          portalUrl: this.portalUrl,
          copyConsultantEmail: this.policy.copyConsultant ? this.copyConsultantEmail : void 0,
          copyCustomEmail: this.policy.copyCustomEmail,
          alertDaysOverride: maxWindow,
          cooldownDaysOverride: this.policy.cooldownDays,
          subjectTemplate: this.policy.subjectTemplate,
          introTemplate: this.policy.introTemplate,
          staffName: "Agendador Autom\xE1tico SMTP (.env)",
          now,
          smtpOverride: opts?.smtpOverride,
          transporterOverride: opts?.transporterOverride
        });
        if (result.createdLogs.length > 0) {
          this.communicationLogs = [...result.createdLogs, ...this.communicationLogs].slice(0, 500);
        }
        const status = result.failedCount > 0 ? "failed" : result.sentEmails > 0 ? "sent" : "skipped";
        const summary = result.sentEmails > 0 ? `${result.sentEmails} e-mail(s) agendado(s) enviado(s) cobrindo ${result.coveredDocs} item(ns).` : result.warning || "Nenhum envio necess\xE1rio (itens em cooldown ou sem e-mail v\xE1lido).";
        this.recordRun({
          ranAt: now.toISOString(),
          trigger: "scheduled",
          status,
          sentEmails: result.sentEmails,
          coveredDocs: result.coveredDocs,
          failedCount: result.failedCount,
          summary
        });
      }
      this.nextRunAt = computeNextReminderRunIso(this.policy, new Date(now.getTime() + 6e4));
      return { ran: true, status: this.getStatus() };
    } finally {
      this.running = false;
    }
  }
  recordRun(entry) {
    this.lastRunAt = entry.ranAt;
    this.lastRunStatus = entry.status;
    this.lastRunSummary = entry.summary;
    this.totalRuns += 1;
    this.recentRuns = [entry, ...this.recentRuns].slice(0, 15);
  }
  start(intervalMs = 6e4) {
    if (this.timer) return;
    this.timer = setInterval(() => {
      void this.checkDueAndRun().catch(() => void 0);
    }, Math.max(1e4, intervalMs));
    if (typeof this.timer.unref === "function") {
      this.timer.unref();
    }
  }
  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
};

// server/b2bProspectionService.ts
var MAX_B2B_PDF_BYTES = 10 * 1024 * 1024;
var META_FILENAME = "pinned-attachment.json";
var STORED_PDF_FILENAME = "dm-integra-alianza-b2b.pdf";
var PinnedAttachmentMissingError = class extends Error {
  constructor(message = "O PDF institucional fixado n\xE3o foi encontrado no cache tempor\xE1rio do servidor. Reenvie ou aguarde a ressincroniza\xE7\xE3o autom\xE1tica antes de disparar.") {
    super(message);
    this.code = "PINNED_PDF_MISSING";
    this.name = "PinnedAttachmentMissingError";
  }
};
var memoryPinnedStore = /* @__PURE__ */ new Map();
function getB2BAttachmentsDir(uploadDir) {
  const dir = path5.resolve(uploadDir, "b2b-attachments");
  try {
    fs5.mkdirSync(dir, { recursive: true });
  } catch {
  }
  return dir;
}
function isValidPdfBuffer(buf) {
  if (!buf || buf.length < 5 || buf.length > MAX_B2B_PDF_BYTES) return false;
  return buf.subarray(0, 5).toString("ascii") === "%PDF-";
}
function sanitizePdfDisplayFilename(rawName) {
  const base = path5.basename(String(rawName || "").trim()).replace(/[^\w.\-\s()]/g, "");
  if (!base || !base.toLowerCase().endsWith(".pdf")) {
    return "DM Integra Chile - Alianza B2B (ES).pdf";
  }
  return base.slice(0, 140);
}
function savePinnedB2BAttachment(params) {
  if (!isValidPdfBuffer(params.buffer)) {
    throw new Error("Arquivo inv\xE1lido. Envie um PDF v\xE1lido (at\xE9 10 MB).");
  }
  const dir = getB2BAttachmentsDir(params.uploadDir);
  const pdfPath = assertPathInsideBaseDir(path5.join(dir, STORED_PDF_FILENAME), dir);
  const metaPath = assertPathInsideBaseDir(path5.join(dir, META_FILENAME), dir);
  const config = {
    id: "default",
    filename: sanitizePdfDisplayFilename(params.originalFilename),
    storedPath: STORED_PDF_FILENAME,
    sizeBytes: params.buffer.length,
    uploadedAt: (/* @__PURE__ */ new Date()).toISOString(),
    uploadedBy: params.uploadedBy.slice(0, 180)
  };
  memoryPinnedStore.set(dir, {
    config,
    buffer: Buffer.from(params.buffer)
  });
  try {
    fs5.writeFileSync(pdfPath, params.buffer);
    fs5.writeFileSync(metaPath, JSON.stringify(config, null, 2), "utf8");
  } catch {
  }
  return config;
}
function getPinnedB2BAttachment(uploadDir) {
  const dir = getB2BAttachmentsDir(uploadDir);
  const metaPath = assertPathInsideBaseDir(path5.join(dir, META_FILENAME), dir);
  const pdfPath = assertPathInsideBaseDir(path5.join(dir, STORED_PDF_FILENAME), dir);
  if (fs5.existsSync(metaPath) && fs5.existsSync(pdfPath)) {
    try {
      const raw = JSON.parse(fs5.readFileSync(metaPath, "utf8"));
      const resolvedPdf = assertPathInsideBaseDir(
        path5.join(dir, path5.basename(raw.storedPath || STORED_PDF_FILENAME)),
        dir
      );
      if (fs5.existsSync(resolvedPdf)) {
        const buffer = fs5.readFileSync(resolvedPdf);
        if (isValidPdfBuffer(buffer)) {
          memoryPinnedStore.set(dir, { config: raw, buffer });
          return { config: raw, filePath: resolvedPdf, buffer };
        }
      }
    } catch {
    }
  }
  const cached = memoryPinnedStore.get(dir);
  if (cached && isValidPdfBuffer(cached.buffer)) {
    try {
      fs5.writeFileSync(pdfPath, cached.buffer);
      fs5.writeFileSync(metaPath, JSON.stringify(cached.config, null, 2), "utf8");
      return { config: cached.config, filePath: pdfPath, buffer: cached.buffer };
    } catch {
      return { config: cached.config, filePath: null, buffer: cached.buffer };
    }
  }
  return { config: null, filePath: null, buffer: null };
}
function clearPinnedB2BAttachment(uploadDir) {
  const dir = getB2BAttachmentsDir(uploadDir);
  memoryPinnedStore.delete(dir);
  const metaPath = assertPathInsideBaseDir(path5.join(dir, META_FILENAME), dir);
  const pdfPath = assertPathInsideBaseDir(path5.join(dir, STORED_PDF_FILENAME), dir);
  try {
    if (fs5.existsSync(metaPath)) fs5.unlinkSync(metaPath);
    if (fs5.existsSync(pdfPath)) fs5.unlinkSync(pdfPath);
  } catch {
  }
}
function getB2BMailTransportStatus(env = process.env) {
  const smtp = getSmtpConfigFromEnv(env);
  if (smtp.configured) {
    return {
      ready: true,
      provider: "smtp",
      fromLabel: smtp.from,
      hint: `Envio autom\xE1tico ativo via SMTP (${smtp.host}:${smtp.port}).`,
      missingVars: []
    };
  }
  const brevoKey = (env.BREVO_API_KEY || "").trim();
  if (brevoKey) {
    const from = (env.BREVO_FROM || env.SMTP_FROM || env.GMAIL_USER || "D&M Integra Chile <contato@dmintegrachile.com>").trim();
    return {
      ready: true,
      provider: "brevo",
      fromLabel: from,
      hint: "Envio autom\xE1tico ativo via Brevo API (at\xE9 300 e-mails/dia gratuitos).",
      missingVars: []
    };
  }
  const resendKey = (env.RESEND_API_KEY || "").trim();
  if (resendKey) {
    const from = (env.RESEND_FROM || env.SMTP_FROM || "D&M Integra Chile <contato@dmintegrachile.com>").trim();
    return {
      ready: true,
      provider: "resend",
      fromLabel: from,
      hint: "Envio autom\xE1tico ativo via Resend API.",
      missingVars: []
    };
  }
  const hasGmailPassOnly = Boolean((env.GMAIL_APP_PASSWORD || "").trim()) && smtp.missingVars.includes("GMAIL_USER");
  return {
    ready: false,
    provider: "none",
    fromLabel: "",
    hint: hasGmailPassOnly ? "GMAIL_APP_PASSWORD detectada! Falta apenas definir GMAIL_USER com seu e-mail Gmail em Settings > Secrets para ativar o envio autom\xE1tico com PDF." : "Envio assistido via Gmail Web pronto agora. Para envio autom\xE1tico direto com PDF anexado, configure GMAIL_USER + GMAIL_APP_PASSWORD (Senha de App do Gmail), BREVO_API_KEY ou RESEND_API_KEY em Settings > Secrets.",
    missingVars: smtp.missingVars
  };
}
function parseCcList(rawCc) {
  if (!rawCc || !rawCc.trim()) return [];
  const items = rawCc.split(/[,;]+/).map((s) => s.trim().toLowerCase()).filter(Boolean);
  for (const addr of items) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(addr)) {
      throw new Error(`Endere\xE7o em CC inv\xE1lido: ${addr}`);
    }
  }
  return Array.from(new Set(items)).slice(0, 5);
}
function parseSenderNameAndEmail(rawFrom) {
  const trimmed = rawFrom.trim();
  const match = trimmed.match(/^(.+?)\s*<([^<>@\s]+@[^<>@\s]+\.[^<>@\s]+)>$/);
  if (match) {
    return {
      name: match[1].replace(/^["']|["']$/g, "").trim() || "D&M Integra Chile",
      email: match[2].trim().toLowerCase()
    };
  }
  if (isValidEmailAddress(trimmed)) {
    return { name: "D&M Integra Chile", email: trimmed.toLowerCase() };
  }
  return { name: "D&M Integra Chile", email: "contato@dmintegrachile.com" };
}
function escapeHtml2(value) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function plainTextToExecutiveHtml(body, trackingPixelUrl) {
  const escaped = escapeHtml2(body);
  const linked = escaped.replace(
    /(https?:\/\/[^\s<]+?)([.,;:!?)]*(?=\s|$|<))/g,
    '<a href="$1" style="color:#0F3D91;text-decoration:underline;">$1</a>$2'
  );
  const paragraphs = linked.split(/\n{2,}/).map((p) => `<p style="margin:0 0 14px 0;line-height:1.65;">${p.replace(/\n/g, "<br/>")}</p>`).join("");
  const safePixelUrl = typeof trackingPixelUrl === "string" && /^https?:\/\/[^\s"'<>]+$/.test(trackingPixelUrl.trim()) ? escapeHtml2(trackingPixelUrl.trim()) : "";
  const trackingImgHtml = safePixelUrl ? `<img src="${safePixelUrl}" width="1" height="1" alt="" style="display:block;width:1px;height:1px;border:0;opacity:0;" />` : "";
  return `<!doctype html>
<html lang="es">
  <body style="margin:0;padding:24px;background:#f8fafc;font-family:Inter,Segoe UI,Arial,sans-serif;color:#0f172a;font-size:14px;">
    <div style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">
      <div style="height:4px;background:linear-gradient(90deg,#0B1F33 0%,#C9A86A 50%,#0B1F33 100%);"></div>
      <div style="padding:28px;">
        ${paragraphs}
      </div>
    </div>
    ${trackingImgHtml}
  </body>
</html>`;
}
function formatSmtpDispatchError(err) {
  const raw = err instanceof Error ? err.message : String(err || "");
  const lower = raw.toLowerCase();
  if (lower.includes("535") || lower.includes("invalid login") || lower.includes("username and password not accepted") || lower.includes("eauth")) {
    return "Autentica\xE7\xE3o SMTP recusada pelo Gmail/servidor. Verifique se GMAIL_USER e GMAIL_APP_PASSWORD (Senha de App de 16 d\xEDgitos em Conta Google > Seguran\xE7a > Senhas de app) est\xE3o corretos nas vari\xE1veis do servidor.";
  }
  if (lower.includes("etimedout") || lower.includes("econnrefused") || lower.includes("enotfound")) {
    return `N\xE3o foi poss\xEDvel conectar ao servidor SMTP (${raw}). Verifique SMTP_HOST e SMTP_PORT (para Gmail use smtp.gmail.com e porta 465).`;
  }
  return raw || "Falha ao enviar e-mail pelo servidor SMTP.";
}
async function sendB2BProposalEmail(params) {
  const env = params.env ?? process.env;
  const doFetch = params.fetchFn ?? fetch;
  const to = String(params.to || "").trim().toLowerCase();
  if (!isRealBusinessEmail(to)) {
    throw new Error("Informe um e-mail destinat\xE1rio comercial v\xE1lido antes de enviar.");
  }
  const subject = String(params.subject || "").replace(/[\r\n]+/g, " ").trim().slice(0, 240);
  const body = String(params.body || "").trim().slice(0, 12e3);
  if (subject.length < 3 || body.length < 20) {
    throw new Error("Preencha assunto e corpo da proposta antes de enviar.");
  }
  const ccList = parseCcList(params.cc);
  const html = plainTextToExecutiveHtml(body, params.trackingPixelUrl);
  let attachmentBuffer = null;
  let attachedFilename = null;
  if (params.attachPinnedPdf !== false) {
    const pinned = getPinnedB2BAttachment(params.uploadDir);
    if (pinned.config && pinned.buffer) {
      attachmentBuffer = pinned.buffer;
      attachedFilename = pinned.config.filename;
    } else if (params.requirePinnedPdf) {
      throw new PinnedAttachmentMissingError();
    }
  }
  const smtp = getSmtpConfigFromEnv(env);
  if (smtp.configured) {
    try {
      const transporter = createNodemailerTransporter(smtp);
      const info = await transporter.sendMail({
        from: smtp.from,
        to,
        ...ccList.length > 0 ? { cc: ccList.join(", ") } : {},
        ...smtp.replyTo ? { replyTo: smtp.replyTo } : {},
        subject,
        text: body,
        html,
        ...attachmentBuffer && attachedFilename ? {
          attachments: [
            {
              filename: attachedFilename,
              content: attachmentBuffer,
              contentType: "application/pdf"
            }
          ]
        } : {}
      });
      return {
        ok: true,
        transport: "smtp",
        messageId: String(info?.messageId || `smtp_${Date.now()}`),
        sentAt: (/* @__PURE__ */ new Date()).toISOString(),
        attachedFilename
      };
    } catch (err) {
      throw new Error(formatSmtpDispatchError(err));
    }
  }
  const brevoKey = (env.BREVO_API_KEY || "").trim();
  if (brevoKey) {
    const sender = parseSenderNameAndEmail(
      env.BREVO_FROM || env.SMTP_FROM || env.GMAIL_USER || "D&M Integra Chile <contato@dmintegrachile.com>"
    );
    const payload = {
      sender,
      to: [{ email: to }],
      ...ccList.length > 0 ? { cc: ccList.map((email) => ({ email })) } : {},
      subject,
      htmlContent: html,
      textContent: body
    };
    if (attachmentBuffer && attachedFilename) {
      payload.attachment = [
        {
          name: attachedFilename,
          content: attachmentBuffer.toString("base64")
        }
      ];
    }
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15e3);
    let resp;
    try {
      resp = await doFetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          "api-key": brevoKey,
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body: JSON.stringify(payload),
        signal: controller.signal
      });
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        throw new Error("Tempo limite excedido ao conectar com a Brevo API (15s). Tente novamente.");
      }
      throw err;
    } finally {
      clearTimeout(timeoutId);
    }
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(data.message || `Falha no envio via Brevo (HTTP ${resp.status}).`);
    }
    return {
      ok: true,
      transport: "brevo",
      messageId: String(data.messageId || `brevo_${Date.now()}`),
      sentAt: (/* @__PURE__ */ new Date()).toISOString(),
      attachedFilename
    };
  }
  const resendKey = (env.RESEND_API_KEY || "").trim();
  if (resendKey) {
    const from = (env.RESEND_FROM || env.SMTP_FROM || "D&M Integra Chile <contato@dmintegrachile.com>").trim();
    const payload = {
      from,
      to: [to],
      ...ccList.length > 0 ? { cc: ccList } : {},
      subject,
      text: body,
      html
    };
    if (attachmentBuffer && attachedFilename) {
      payload.attachments = [
        {
          filename: attachedFilename,
          content: attachmentBuffer.toString("base64")
        }
      ];
    }
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15e3);
    let resp;
    try {
      resp = await doFetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload),
        signal: controller.signal
      });
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        throw new Error("Tempo limite excedido ao conectar com a Resend API (15s). Tente novamente.");
      }
      throw err;
    } finally {
      clearTimeout(timeoutId);
    }
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(data.message || `Falha no envio via Resend (HTTP ${resp.status}).`);
    }
    return {
      ok: true,
      transport: "resend",
      messageId: String(data.id || `resend_${Date.now()}`),
      sentAt: (/* @__PURE__ */ new Date()).toISOString(),
      attachedFilename
    };
  }
  throw new Error(
    'Envio autom\xE1tico ainda n\xE3o ativado neste servidor (defina GMAIL_USER + GMAIL_APP_PASSWORD, BREVO_API_KEY ou RESEND_API_KEY nas vari\xE1veis de ambiente e republique). Voc\xEA tamb\xE9m pode enviar agora clicando em "Abrir no Gmail" e depois em "Registrar Enviado".'
  );
}
async function sendB2BTestEmail(params) {
  const to = String(params.to || "").trim().toLowerCase();
  if (!isValidEmailAddress(to)) {
    throw new Error("Informe um e-mail v\xE1lido para receber o teste de disparo B2B.");
  }
  const res = await sendB2BProposalEmail({
    to,
    subject: "[Teste] Prospec\xE7\xE3o B2B \xB7 D&M Integra Chile",
    body: [
      "Ol\xE1,",
      "",
      "Este \xE9 um e-mail de valida\xE7\xE3o do m\xF3dulo de Prospec\xE7\xE3o B2B da D&M Integra Chile.",
      "Se voc\xEA recebeu esta mensagem (e o PDF institucional anexado, caso esteja fixado), o envio autom\xE1tico est\xE1 100% operacional.",
      "",
      "Atentamente,",
      "D&M Integra Chile"
    ].join("\n"),
    uploadDir: params.uploadDir,
    attachPinnedPdf: true,
    env: params.env
  });
  return {
    ok: true,
    transport: res.transport,
    messageId: res.messageId,
    attachedFilename: res.attachedFilename,
    message: `E-mail de teste enviado com sucesso para ${to} via ${res.transport.toUpperCase()}${res.attachedFilename ? ` (anexo: ${res.attachedFilename})` : ""}.`
  };
}

// server/b2bTrackingStore.ts
import crypto2 from "node:crypto";
import fs6 from "node:fs";
import path6 from "node:path";

// src/utils/b2bCadenceEngine.ts
var B2B_CADENCE_PRESETS = [
  {
    id: "preset_alianza_completa",
    nome: "Alian\xE7a Parceiros Chile \xB7 3 Etapas (D+0, D+3, D+7)",
    descricao: "Sequ\xEAncia completa: apresenta\xE7\xE3o executiva da ponte Brasil\u2013Chile, refor\xE7o de valor ap\xF3s 3 dias e encerramento gentil ap\xF3s 7 dias.",
    regiaoAlvo: "Todas",
    nichoAlvo: "Todos",
    anexarPdfInstitucional: true,
    intervaloEntreEnviosSeg: 10,
    pararAoResponder: true,
    etapas: [
      {
        ordem: 1,
        titulo: "1\xBA Contato \xB7 Apresenta\xE7\xE3o Institucional",
        diasAposAnterior: 0,
        assuntoTemplate: "Propuesta de Alianza Estrat\xE9gica en {{regiao}} \xB7 {{empresa}} & D&M Integra Chile",
        corpoTemplate: [
          "{{saudacao}},",
          "",
          "Es un gusto saludarles. Me pongo en contacto en representaci\xF3n de D&M Integra Chile, consultora especializada en regularizaci\xF3n migratoria (SERMIG), visas y relocalizaci\xF3n de familias e inversionistas brasile\xF1os que se establecen en {{regiao}}.",
          "",
          "Nuestro trabajo se enfoca exclusivamente en el \xE1rea migratoria y documental. Por ello, estructuramos una red de aliados homologados en {{nicho}} para derivar clientes brasile\xF1os calificados que llegan a Chile buscando servicios confiables y transparentes.",
          "",
          "La alianza funciona bajo un modelo de puente comercial directo, sin costos de adhesi\xF3n ni exclusividad, en estricto cumplimiento de la LGPD de Brasil y la Ley 19.628 de Chile:",
          "- Red de aliados: https://dmintegrachile.vercel.app/parceiros",
          "- Registro breve de socios: https://dmintegrachile.vercel.app/seja-parceiro",
          "",
          "\xBFTendr\xEDan disponibilidad para una breve conversaci\xF3n de 15 minutos esta semana para evaluar c\xF3mo conectar nuestros flujos en {{regiao}}?",
          "",
          MANDATORY_B2B_SIGNATURE
        ].join("\n")
      },
      {
        ordem: 2,
        titulo: "Follow-up #1 \xB7 Refor\xE7o de Valor",
        diasAposAnterior: 3,
        assuntoTemplate: "Seguimiento \xB7 Alianza para clientes brasile\xF1os en {{regiao}} ({{empresa}})",
        corpoTemplate: [
          "{{saudacao}},",
          "",
          "Retomo brevemente mi mensaje anterior por si qued\xF3 enterrado entre sus correos de la semana. En D&M Integra Chile acompa\xF1amos semanalmente a familias y profesionales brasile\xF1os que llegan a {{regiao}} con presupuesto definido y proceso migratorio ordenado.",
          "",
          "En {{empresa}} vemos un perfil muy alineado para atender a estos clientes en {{nicho}}, con contrataci\xF3n directa y sin ning\xFAn costo fijo para ustedes.",
          "",
          "Si desean revisar c\xF3mo funciona nuestra red o conversar 10 minutos por videollamada, basta responder a este correo o completar el registro r\xE1pido aqu\xED:",
          "https://dmintegrachile.vercel.app/seja-parceiro",
          "",
          MANDATORY_B2B_SIGNATURE
        ].join("\n")
      },
      {
        ordem: 3,
        titulo: "Follow-up #2 \xB7 Encerramento Gentil",
        diasAposAnterior: 4,
        assuntoTemplate: "Cierre de consulta \xB7 Red de Aliados en {{regiao}} ({{empresa}})",
        corpoTemplate: [
          "{{saudacao}},",
          "",
          "Les escribo un \xFAltimo mensaje breve para no saturar su bandeja. Estamos consolidando el grupo de aliados homologados en {{regiao}} para el \xE1rea de {{nicho}} de este trimestre.",
          "",
          "Si hoy no es el momento adecuado, no hay ning\xFAn inconveniente. Dejo a disposici\xF3n nuestro portal de socios por si en el futuro desean sumarse a la red de derivaci\xF3n sin costo ni exclusividad:",
          "https://dmintegrachile.vercel.app/seja-parceiro",
          "",
          "Muchas gracias por su tiempo y mucho \xE9xito con sus proyectos en {{empresa}}.",
          "",
          MANDATORY_B2B_SIGNATURE
        ].join("\n")
      }
    ]
  },
  {
    id: "preset_reativacao_enviados",
    nome: "Reativa\xE7\xE3o de Prospects Sem Retorno \xB7 2 Toques",
    descricao: "Ideal para empresas que j\xE1 receberam o 1\xBA e-mail: dispara follow-up consultivo ap\xF3s 4 dias e fechamento educado ap\xF3s mais 5 dias.",
    regiaoAlvo: "Todas",
    nichoAlvo: "Todos",
    anexarPdfInstitucional: false,
    intervaloEntreEnviosSeg: 12,
    pararAoResponder: true,
    etapas: [
      {
        ordem: 1,
        titulo: "Follow-up Consultivo (D+4)",
        diasAposAnterior: 4,
        assuntoTemplate: "Hola {{primeiro_nome}} \xB7 Alianza Brasil\u2013Chile con {{empresa}}",
        corpoTemplate: [
          "{{saudacao}},",
          "",
          "Espero que est\xE9n teniendo una excelente semana en {{regiao}}. Solo paso a confirmar si pudieron ver nuestra propuesta de alianza comercial para derivar clientes brasile\xF1os interesados en {{nicho}}.",
          "",
          "No tiene costo de suscripci\xF3n ni exclusividad: nuestro rol es \xFAnicamente construir el puente con clientes que ya vienen preparando su residencia en Chile junto a D&M Integra Chile.",
          "",
          "\xBFLes gustar\xEDa que les env\xEDe m\xE1s detalles o agendemos 10 minutos por Google Meet?",
          "",
          MANDATORY_B2B_SIGNATURE
        ].join("\n")
      },
      {
        ordem: 2,
        titulo: "\xDAltimo Contato Executivo (D+9)",
        diasAposAnterior: 5,
        assuntoTemplate: "\xDAltimo seguimiento \xB7 Red de Aliados {{regiao}}",
        corpoTemplate: [
          "{{saudacao}},",
          "",
          "Cierro por ahora este hilo para respetar su tiempo. Si m\xE1s adelante {{empresa}} desea recibir derivaciones calificadas de familias brasile\xF1as en {{regiao}}, nuestro canal queda abierto en:",
          "https://dmintegrachile.vercel.app/seja-parceiro",
          "",
          "Un saludo cordial y mucho \xE9xito.",
          "",
          MANDATORY_B2B_SIGNATURE
        ].join("\n")
      }
    ]
  },
  {
    id: "preset_imobiliarias_sul",
    nome: "Imobili\xE1rias & Relocation \xB7 Sul do Chile",
    descricao: "Cad\xEAncia focada em corretoras de im\xF3veis que atendem fam\xEDlias brasileiras buscando moradia e investimento no Sul do Chile.",
    regiaoAlvo: "Todas",
    nichoAlvo: "Corredoras de Propiedades",
    anexarPdfInstitucional: true,
    intervaloEntreEnviosSeg: 10,
    pararAoResponder: true,
    etapas: [
      {
        ordem: 1,
        titulo: "1\xBA Contato \xB7 Fam\xEDlias Brasileiras em Busca de Im\xF3vel",
        diasAposAnterior: 0,
        assuntoTemplate: "Clientes brasile\xF1os buscando arriendo y compra en {{regiao}} \xB7 {{empresa}}",
        corpoTemplate: [
          "{{saudacao}},",
          "",
          "En D&M Integra Chile asesoramos integralmente a familias e inversionistas brasile\xF1os en su visa y llegada a {{regiao}}. Uno de los primeros requerimientos de nuestros clientes es contar con una corredora local seria y transparente.",
          "",
          "Nos gustar\xEDa presentarles nuestra Red de Aliados Homologados para conectar a {{empresa}} con clientes brasile\xF1os que ya avanzan con su documentaci\xF3n migratoria y respaldo financiero:",
          "https://dmintegrachile.vercel.app/parceiros",
          "",
          "\xBFPodemos coordinar una breve llamada esta semana?",
          "",
          MANDATORY_B2B_SIGNATURE
        ].join("\n")
      },
      {
        ordem: 2,
        titulo: "Follow-up \xB7 Portf\xF3lio & Pr\xF3ximo Passo",
        diasAposAnterior: 4,
        assuntoTemplate: "Re: Clientes brasile\xF1os en {{regiao}} \xB7 {{empresa}}",
        corpoTemplate: [
          "{{saudacao}},",
          "",
          "Retomo nuestro correo anterior sobre la derivaci\xF3n de familias brasile\xF1as que buscan arriendo anual o inversi\xF3n inmobiliaria en {{regiao}}.",
          "",
          "El ingreso a la red de aliados no tiene costo fijo y toda contrataci\xF3n ocurre directamente entre el cliente y {{empresa}}. Si desean sumarse, pueden dejar sus datos aqu\xED:",
          "https://dmintegrachile.vercel.app/seja-parceiro",
          "",
          MANDATORY_B2B_SIGNATURE
        ].join("\n")
      }
    ]
  }
];
function computeOpenRatePercentage(uniqueOpens, sentCount) {
  if (!Number.isFinite(sentCount) || sentCount <= 0) return 0;
  const clampedUnique = Math.max(0, Math.min(sentCount, Number(uniqueOpens) || 0));
  return Math.round(clampedUnique / sentCount * 1e3) / 10;
}

// server/b2bTrackingStore.ts
var TRACKING_SUBDIR = "b2b-tracking";
var TRACKING_FILENAME = "tracking-events.json";
var MAX_STORED_RECORDS = 5e3;
var TOKEN_PATTERN = /^[A-Za-z0-9_-]{12,64}$/;
var TRANSPARENT_1X1_GIF_BUFFER = Buffer.from(
  "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
  "base64"
);
function isValidTrackingToken(token) {
  return typeof token === "string" && TOKEN_PATTERN.test(token);
}
function generateTrackingToken() {
  return crypto2.randomBytes(18).toString("base64url");
}
function classifyMailClientFamily(userAgent) {
  const ua = String(userAgent || "").toLowerCase();
  if (!ua) return "Cliente de E-mail";
  if (ua.includes("googleimageproxy")) return "Gmail";
  if (ua.includes("applewebkit") && (ua.includes("iphone") || ua.includes("ipad") || ua.includes("mac os"))) {
    return "Apple Mail";
  }
  if (ua.includes("outlook") || ua.includes("microsoft") || ua.includes("ms-office")) {
    return "Outlook";
  }
  if (ua.includes("yahoo") || ua.includes("yimg")) return "Yahoo Mail";
  if (ua.includes("thunderbird")) return "Thunderbird";
  if (ua.includes("dm-admin-test")) return "Teste do Painel";
  return "Web / Desktop";
}
function getTrackingPaths(uploadDir) {
  const dir = path6.resolve(uploadDir, TRACKING_SUBDIR);
  try {
    fs6.mkdirSync(dir, { recursive: true });
  } catch {
  }
  const filePath = assertPathInsideBaseDir(path6.join(dir, TRACKING_FILENAME), dir);
  const tmpPath = assertPathInsideBaseDir(path6.join(dir, `${TRACKING_FILENAME}.tmp`), dir);
  return { dir, filePath, tmpPath };
}
function readTrackingStore(uploadDir) {
  const { filePath } = getTrackingPaths(uploadDir);
  if (!fs6.existsSync(filePath)) {
    return { version: 1, records: [] };
  }
  try {
    const raw = JSON.parse(fs6.readFileSync(filePath, "utf8"));
    const records = Array.isArray(raw.records) ? raw.records.filter(
      (item) => Boolean(item) && typeof item.token === "string" && isValidTrackingToken(item.token)
    ) : [];
    return { version: 1, records };
  } catch {
    return { version: 1, records: [] };
  }
}
function writeTrackingStore(uploadDir, store) {
  const { filePath, tmpPath } = getTrackingPaths(uploadDir);
  const bounded = {
    version: 1,
    records: store.records.slice(-MAX_STORED_RECORDS)
  };
  try {
    fs6.writeFileSync(tmpPath, JSON.stringify(bounded, null, 2), "utf8");
    fs6.renameSync(tmpPath, filePath);
  } catch {
  }
}
function buildSafePublicTrackingPixelUrl(params) {
  if (!isValidTrackingToken(params.token)) return null;
  const env = params.env ?? process.env;
  const configuredBase = (env.APP_PUBLIC_URL || env.PUBLIC_APP_URL || env.APP_URL || "").trim().replace(/\/+$/, "");
  let baseUrl = "";
  if (configuredBase) {
    try {
      const parsed = new URL(configuredBase);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        baseUrl = `${parsed.protocol}//${parsed.host}`;
      }
    } catch {
      baseUrl = "";
    }
  }
  if (!baseUrl && params.requestHost) {
    const cleanHost = String(params.requestHost).trim().toLowerCase();
    if (/^[a-z0-9.-]+(?::\d{1,5})?$/.test(cleanHost)) {
      const cleanProto = params.requestProtocol === "http" && (cleanHost.startsWith("localhost") || cleanHost.startsWith("127.0.0.1")) ? "http" : "https";
      baseUrl = `${cleanProto}://${cleanHost}`;
    }
  }
  if (!baseUrl) return null;
  return `${baseUrl}/api/b2b/track/open/${encodeURIComponent(params.token)}.gif`;
}
function registerB2BTrackedDelivery(uploadDir, input) {
  const token = isValidTrackingToken(input.token) ? input.token : generateTrackingToken();
  const record = {
    token,
    campaignId: String(input.campaignId || "avulso").trim().slice(0, 128) || "avulso",
    campaignName: String(input.campaignName || "Disparo Direto (Est\xFAdio)").trim().slice(0, 180) || "Disparo Direto (Est\xFAdio)",
    prospectId: String(input.prospectId || "").trim().slice(0, 128),
    prospectName: String(input.prospectName || "Equipo Directivo").trim().slice(0, 160),
    prospectEmpresa: String(input.prospectEmpresa || "").trim().slice(0, 200),
    to: String(input.to || "").trim().toLowerCase().slice(0, 200),
    subject: String(input.subject || "").trim().slice(0, 240),
    stepOrder: Math.max(1, Math.min(5, Math.round(Number(input.stepOrder) || 1))),
    stepTitle: String(input.stepTitle || "1\xBA Contato").trim().slice(0, 120),
    transport: input.transport,
    sentAt: input.sentAt || (/* @__PURE__ */ new Date()).toISOString(),
    openCount: 0
  };
  const store = readTrackingStore(uploadDir);
  const existingIdx = store.records.findIndex((r) => r.token === token);
  if (existingIdx >= 0) {
    store.records[existingIdx] = record;
  } else {
    store.records.push(record);
  }
  writeTrackingStore(uploadDir, store);
  return record;
}
function recordB2BOpenEvent(uploadDir, token, userAgent, openedAtIso = (/* @__PURE__ */ new Date()).toISOString()) {
  if (!isValidTrackingToken(token)) {
    return { found: false };
  }
  const store = readTrackingStore(uploadDir);
  const idx = store.records.findIndex((r) => r.token === token);
  if (idx < 0) {
    return { found: false };
  }
  const current = store.records[idx];
  const updated = {
    ...current,
    openCount: Math.min(1e4, (current.openCount || 0) + 1),
    firstOpenedAt: current.firstOpenedAt || openedAtIso,
    lastOpenedAt: openedAtIso,
    lastClientFamily: classifyMailClientFamily(userAgent)
  };
  store.records[idx] = updated;
  writeTrackingStore(uploadDir, store);
  return { found: true, record: updated };
}
function getB2BTrackingSummary(uploadDir) {
  const store = readTrackingStore(uploadDir);
  const campaignsMap = {};
  let totalSent = 0;
  let totalUniqueOpens = 0;
  let totalOpens = 0;
  for (const rec of store.records) {
    totalSent += 1;
    const isOpened = (rec.openCount || 0) > 0;
    if (isOpened) totalUniqueOpens += 1;
    totalOpens += rec.openCount || 0;
    if (!campaignsMap[rec.campaignId]) {
      campaignsMap[rec.campaignId] = {
        campaignId: rec.campaignId,
        campaignName: rec.campaignName,
        sentCount: 0,
        uniqueOpens: 0,
        totalOpens: 0,
        steps: /* @__PURE__ */ new Map()
      };
    }
    const bucket = campaignsMap[rec.campaignId];
    bucket.campaignName = rec.campaignName || bucket.campaignName;
    bucket.sentCount += 1;
    if (isOpened) bucket.uniqueOpens += 1;
    bucket.totalOpens += rec.openCount || 0;
    if (!bucket.lastSentAt || rec.sentAt > bucket.lastSentAt) {
      bucket.lastSentAt = rec.sentAt;
    }
    if (rec.lastOpenedAt && (!bucket.lastOpenedAt || rec.lastOpenedAt > bucket.lastOpenedAt)) {
      bucket.lastOpenedAt = rec.lastOpenedAt;
    }
    const stepKey = rec.stepOrder || 1;
    const stepBucket = bucket.steps.get(stepKey) || {
      stepOrder: stepKey,
      stepTitle: rec.stepTitle || `Etapa ${stepKey}`,
      sentCount: 0,
      uniqueOpens: 0,
      totalOpens: 0,
      openRatePct: 0
    };
    stepBucket.sentCount += 1;
    if (isOpened) stepBucket.uniqueOpens += 1;
    stepBucket.totalOpens += rec.openCount || 0;
    stepBucket.openRatePct = computeOpenRatePercentage(
      stepBucket.uniqueOpens,
      stepBucket.sentCount
    );
    bucket.steps.set(stepKey, stepBucket);
  }
  const campaigns = {};
  for (const [id, b] of Object.entries(campaignsMap)) {
    campaigns[id] = {
      campaignId: b.campaignId,
      campaignName: b.campaignName,
      sentCount: b.sentCount,
      uniqueOpens: b.uniqueOpens,
      totalOpens: b.totalOpens,
      openRatePct: computeOpenRatePercentage(b.uniqueOpens, b.sentCount),
      lastSentAt: b.lastSentAt,
      lastOpenedAt: b.lastOpenedAt,
      byStep: Array.from(b.steps.values()).sort((a, bStep) => a.stepOrder - bStep.stepOrder)
    };
  }
  const recentDeliveries = [...store.records].sort((a, b) => (b.sentAt || "").localeCompare(a.sentAt || "")).slice(0, 120);
  return {
    ok: true,
    totals: {
      sentCount: totalSent,
      uniqueOpens: totalUniqueOpens,
      totalOpens,
      openRatePct: computeOpenRatePercentage(totalUniqueOpens, totalSent)
    },
    campaigns,
    recentDeliveries
  };
}

// server/routes/b2bRouter.ts
function createB2BRouter({
  uploadDir,
  requireAuth: requireAuth2,
  requireRole: requireRole2,
  uploadRateLimit: uploadRateLimit2,
  asyncRoute: asyncRoute2,
  createBoundedRateLimiter: createBoundedRateLimiter2
}) {
  const router = Router3();
  const b2bSearchRateLimit = createBoundedRateLimiter2({
    windowMs: 10 * 60 * 1e3,
    maxReqs: 120,
    keyFn: (req) => req.authUser?.uid || req.ip || "anon",
    errorMessage: "Muitas buscas B2B em sequ\xEAncia. Aguarde cerca de 1 minuto e tente novamente."
  });
  const b2bDraftRateLimit = createBoundedRateLimiter2({
    windowMs: 10 * 60 * 1e3,
    maxReqs: 300,
    keyFn: (req) => req.authUser?.uid || req.ip || "anon",
    errorMessage: "Muitas personaliza\xE7\xF5es de rascunho em sequ\xEAncia. Aguarde instantes e tente novamente."
  });
  const b2bUtilityRateLimit = createBoundedRateLimiter2({
    windowMs: 10 * 60 * 1e3,
    maxReqs: 60,
    keyFn: (req) => req.authUser?.uid || req.ip || "anon",
    errorMessage: "Muitas a\xE7\xF5es de teste em sequ\xEAncia. Aguarde instantes e tente novamente."
  });
  const b2bSendRateLimit = createBoundedRateLimiter2({
    windowMs: 60 * 60 * 1e3,
    maxReqs: 200,
    keyFn: (req) => req.authUser?.uid || req.ip || "anon",
    errorMessage: "Limite hor\xE1rio de envios B2B atingido. Aguarde antes de continuar os disparos."
  });
  const b2bTrackRateLimit = createBoundedRateLimiter2({
    windowMs: 60 * 1e3,
    maxReqs: 240,
    keyFn: (req) => req.ip || "anon",
    errorMessage: "Muitas requisi\xE7\xF5es de rastreamento."
  });
  const b2bPdfUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_B2B_PDF_BYTES }
  });
  router.get("/api/b2b/status", requireAuth2, requireRole2(["admin"]), (_req, res) => {
    const mail = getB2BMailTransportStatus();
    const pinned = getPinnedB2BAttachment(uploadDir);
    const engine = getB2BEngineStatus();
    res.json({
      ok: true,
      mail,
      geminiReady: engine.geminiReady,
      engine,
      pinnedAttachment: pinned.config
    });
  });
  router.post(
    "/api/b2b/search",
    requireAuth2,
    requireRole2(["admin"]),
    b2bSearchRateLimit,
    asyncRoute2(async (req, res) => {
      try {
        const body = req.body || {};
        const regiao = typeof body.regiao === "string" ? body.regiao.trim() : "";
        const nicho = typeof body.nicho === "string" ? body.nicho.trim() : "";
        const quantidade = Math.min(25, Math.max(1, Math.round(Number(body.quantidade) || 10)));
        const existingEmails = Array.isArray(body.existingEmails) ? body.existingEmails.filter((item) => typeof item === "string").slice(0, 2e3) : [];
        const corporateOnly = body.corporateOnly === true;
        const searchMode = body.searchMode === "deep" ? "deep" : "fast";
        const pageOffset = Math.max(0, Math.min(15, Math.floor(Number(body.pageOffset) || 0)));
        const result = await searchVerifiedChileB2BLeads({
          regiao,
          nicho,
          quantidade,
          existingEmails,
          corporateOnly,
          searchMode,
          pageOffset
        });
        res.json({ ok: true, ...result });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Falha ao buscar empresas reais no Chile.";
        res.status(400).json({ error: message });
      }
    })
  );
  router.post(
    "/api/b2b/draft",
    requireAuth2,
    requireRole2(["admin"]),
    b2bDraftRateLimit,
    asyncRoute2(async (req, res) => {
      try {
        const body = req.body || {};
        const stage = body.stage === "followup_1" || body.stage === "followup_2" ? body.stage : "initial";
        const tone = body.tone === "consultivo" || body.tone === "direto" ? body.tone : "executivo";
        const result = await generateSpanishB2BDraft({
          empresa: typeof body.empresa === "string" ? body.empresa : "",
          responsavel: typeof body.responsavel === "string" ? body.responsavel : "",
          regiao: typeof body.regiao === "string" ? body.regiao : "Chile",
          nicho: typeof body.nicho === "string" ? body.nicho : "Servicios Profesionales",
          siteOuRede: typeof body.siteOuRede === "string" ? body.siteOuRede : void 0,
          stage,
          tone
        });
        res.json({ ok: true, ...result });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Falha ao gerar rascunho em espanhol.";
        res.status(400).json({ error: message });
      }
    })
  );
  router.post(
    "/api/b2b/attachment",
    requireAuth2,
    requireRole2(["admin"]),
    uploadRateLimit2,
    (req, res) => {
      b2bPdfUpload.single("file")(req, res, (uploadErr) => {
        if (uploadErr) {
          const message = uploadErr instanceof Error ? uploadErr.message : "Falha no upload do PDF institucional.";
          res.status(400).json({ error: message });
          return;
        }
        if (!req.file || !req.file.buffer) {
          res.status(400).json({ error: "Selecione um arquivo PDF institucional (at\xE9 10 MB)." });
          return;
        }
        try {
          const config = savePinnedB2BAttachment({
            uploadDir,
            buffer: req.file.buffer,
            originalFilename: req.file.originalname || "DM Integra Chile - Alianza B2B (ES).pdf",
            uploadedBy: req.authUser?.email || req.authUser?.uid || "admin"
          });
          res.json({ ok: true, pinnedAttachment: config });
        } catch (err) {
          res.status(400).json({ error: err instanceof Error ? err.message : "PDF inv\xE1lido." });
        }
      });
    }
  );
  router.delete("/api/b2b/attachment", requireAuth2, requireRole2(["admin"]), (_req, res) => {
    clearPinnedB2BAttachment(uploadDir);
    res.json({ ok: true });
  });
  router.get("/api/b2b/attachment/download", requireAuth2, requireRole2(["admin"]), (_req, res) => {
    const pinned = getPinnedB2BAttachment(uploadDir);
    if (!pinned.config || !pinned.filePath && !pinned.buffer) {
      res.status(404).json({ code: "PINNED_PDF_MISSING", error: "Nenhum PDF institucional fixado no servidor." });
      return;
    }
    const safeName = pinned.config.filename.replace(/["\\\r\n]/g, "");
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${safeName}"`);
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (pinned.filePath) {
      res.sendFile(pinned.filePath);
      return;
    }
    res.end(pinned.buffer);
  });
  router.post(
    "/api/b2b/test-mail",
    requireAuth2,
    requireRole2(["admin"]),
    b2bUtilityRateLimit,
    asyncRoute2(async (req, res) => {
      try {
        const body = req.body || {};
        const target = typeof body.to === "string" && body.to.trim() ? body.to.trim() : req.authUser?.email || "";
        const result = await sendB2BTestEmail({
          to: target,
          uploadDir
        });
        res.json(result);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Falha ao enviar e-mail de teste.";
        res.status(400).json({ error: message });
      }
    })
  );
  router.get("/api/b2b/track/open/:tokenFile", b2bTrackRateLimit, (req, res) => {
    const rawParam = String(req.params.tokenFile || "").trim();
    const token = rawParam.endsWith(".gif") ? rawParam.slice(0, -4) : rawParam;
    if (isValidTrackingToken(token)) {
      try {
        recordB2BOpenEvent(uploadDir, token, String(req.headers["user-agent"] || ""));
      } catch {
      }
    }
    res.status(200);
    res.setHeader("Content-Type", "image/gif");
    res.setHeader("Content-Length", String(TRANSPARENT_1X1_GIF_BUFFER.length));
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    res.end(TRANSPARENT_1X1_GIF_BUFFER);
  });
  router.get(
    "/api/b2b/tracking/summary",
    requireAuth2,
    requireRole2(["admin"]),
    (_req, res) => {
      const summary = getB2BTrackingSummary(uploadDir);
      res.json(summary);
    }
  );
  router.post(
    "/api/b2b/tracking/register",
    requireAuth2,
    requireRole2(["admin"]),
    b2bSendRateLimit,
    (req, res) => {
      const body = req.body || {};
      const to = typeof body.to === "string" ? body.to.trim().toLowerCase() : "";
      const subject = typeof body.subject === "string" ? body.subject.trim() : "";
      if (!to || !subject) {
        res.status(400).json({ error: "Destinat\xE1rio e assunto s\xE3o obrigat\xF3rios para registrar rastreamento." });
        return;
      }
      const allowedTransports = /* @__PURE__ */ new Set(["smtp", "brevo", "resend", "gmail_web", "mailto"]);
      const transport = typeof body.transport === "string" && allowedTransports.has(body.transport) ? body.transport : "gmail_web";
      const record = registerB2BTrackedDelivery(uploadDir, {
        campaignId: typeof body.campaignId === "string" ? body.campaignId : void 0,
        campaignName: typeof body.campaignName === "string" ? body.campaignName : void 0,
        prospectId: typeof body.prospectId === "string" ? body.prospectId : void 0,
        prospectName: typeof body.prospectName === "string" ? body.prospectName : void 0,
        prospectEmpresa: typeof body.prospectEmpresa === "string" ? body.prospectEmpresa : void 0,
        to,
        subject,
        stepOrder: Number(body.stepOrder) || 1,
        stepTitle: typeof body.stepTitle === "string" ? body.stepTitle : void 0,
        transport
      });
      res.json({ ok: true, record });
    }
  );
  router.post(
    "/api/b2b/tracking/test-open",
    requireAuth2,
    requireRole2(["admin"]),
    b2bUtilityRateLimit,
    (req, res) => {
      const body = req.body || {};
      const token = typeof body.token === "string" ? body.token.trim() : "";
      if (!isValidTrackingToken(token)) {
        res.status(400).json({ error: "Token de rastreamento inv\xE1lido." });
        return;
      }
      const result = recordB2BOpenEvent(uploadDir, token, "dm-admin-test");
      if (!result.found) {
        res.status(404).json({ error: "Registro de envio n\xE3o encontrado para este token." });
        return;
      }
      res.json({ ok: true, record: result.record });
    }
  );
  router.post(
    "/api/b2b/send",
    requireAuth2,
    requireRole2(["admin"]),
    b2bSendRateLimit,
    asyncRoute2(async (req, res) => {
      try {
        const body = req.body || {};
        const trackingToken = generateTrackingToken();
        const forwardedProto = String(req.headers["x-forwarded-proto"] || req.protocol || "https").split(",")[0].trim();
        const requestHost = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
        const trackingPixelUrl = buildSafePublicTrackingPixelUrl({
          token: trackingToken,
          requestProtocol: forwardedProto,
          requestHost
        });
        const result = await sendB2BProposalEmail({
          to: typeof body.to === "string" ? body.to : "",
          cc: typeof body.cc === "string" ? body.cc : void 0,
          subject: typeof body.subject === "string" ? body.subject : "",
          body: typeof body.body === "string" ? body.body : "",
          uploadDir,
          attachPinnedPdf: body.attachPinnedPdf !== false,
          requirePinnedPdf: body.requirePinnedPdf === true,
          trackingPixelUrl
        });
        registerB2BTrackedDelivery(uploadDir, {
          token: trackingToken,
          campaignId: typeof body.campaignId === "string" ? body.campaignId : void 0,
          campaignName: typeof body.campaignName === "string" ? body.campaignName : void 0,
          prospectId: typeof body.prospectId === "string" ? body.prospectId : void 0,
          prospectName: typeof body.prospectName === "string" ? body.prospectName : void 0,
          prospectEmpresa: typeof body.prospectEmpresa === "string" ? body.prospectEmpresa : void 0,
          to: typeof body.to === "string" ? body.to : "",
          subject: typeof body.subject === "string" ? body.subject : "",
          stepOrder: Number(body.stepOrder) || 1,
          stepTitle: typeof body.stepTitle === "string" ? body.stepTitle : void 0,
          transport: result.transport,
          sentAt: result.sentAt
        });
        res.json({
          ...result,
          trackingToken,
          trackingPixelActive: Boolean(trackingPixelUrl)
        });
      } catch (err) {
        if (err instanceof PinnedAttachmentMissingError) {
          res.status(409).json({ code: err.code, error: err.message });
          return;
        }
        const message = err instanceof Error ? err.message : "Falha ao disparar o e-mail B2B.";
        res.status(400).json({ error: message });
      }
    })
  );
  return router;
}

// server/routes/videosRouter.ts
import { Router as Router4 } from "express";

// server/testimonialVideoService.ts
import crypto3 from "node:crypto";
import fs7 from "node:fs";
import path7 from "node:path";
var MAX_TESTIMONIAL_VIDEO_BYTES = 8 * 1024 * 1024;
var ALLOWED_VIDEO_MIMES = /* @__PURE__ */ new Set([
  "video/webm",
  "video/mp4",
  "video/quicktime"
]);
function normalizeVideoMimeType(rawMime) {
  return (rawMime || "").split(";")[0].trim().toLowerCase();
}
function isAllowedTestimonialVideoMime(rawMime) {
  return ALLOWED_VIDEO_MIMES.has(normalizeVideoMimeType(rawMime));
}
function detectVideoContainerByMagicBytes(header, declaredMime) {
  if (!header || header.length < 12) {
    return { ok: false, error: "Arquivo de v\xEDdeo incompleto ou corrompido." };
  }
  const normalizedMime = normalizeVideoMimeType(declaredMime);
  if (!ALLOWED_VIDEO_MIMES.has(normalizedMime)) {
    return {
      ok: false,
      error: "Formato de v\xEDdeo n\xE3o suportado. Grave via webcam ou envie WebM/MP4 at\xE9 8 MB."
    };
  }
  const isEbml = header[0] === 26 && header[1] === 69 && header[2] === 223 && header[3] === 163;
  if (isEbml) {
    return {
      ok: true,
      ext: ".webm",
      canonicalMime: "video/webm"
    };
  }
  const boxType = header.subarray(4, 8).toString("ascii");
  if (boxType === "ftyp") {
    const brand = header.subarray(8, 12).toString("ascii").toLowerCase();
    if (brand === "qt  " || normalizedMime === "video/quicktime") {
      return {
        ok: true,
        ext: ".mov",
        canonicalMime: "video/quicktime"
      };
    }
    return {
      ok: true,
      ext: ".mp4",
      canonicalMime: "video/mp4"
    };
  }
  return {
    ok: false,
    error: "O conte\xFAdo do arquivo n\xE3o corresponde a um v\xEDdeo WebM ou MP4 v\xE1lido."
  };
}
function saveValidatedTestimonialVideo(params) {
  const { buffer, declaredMime, uploadDir } = params;
  if (!buffer || buffer.length === 0) {
    return { ok: false, error: "Nenhum v\xEDdeo foi recebido.", statusCode: 400 };
  }
  if (buffer.length > MAX_TESTIMONIAL_VIDEO_BYTES) {
    return {
      ok: false,
      error: "O v\xEDdeo excede o limite de 8 MB. Grave um depoimento curto de at\xE9 30 segundos.",
      statusCode: 413
    };
  }
  const detected = detectVideoContainerByMagicBytes(buffer.subarray(0, 32), declaredMime);
  if (!detected.ok) {
    return { ok: false, error: detected.error, statusCode: 400 };
  }
  const testimonialsDir = assertPathInsideBaseDir(
    path7.join(uploadDir, "testimonials"),
    uploadDir
  );
  fs7.mkdirSync(testimonialsDir, { recursive: true });
  const randomToken = crypto3.randomBytes(6).toString("hex");
  const filename = `depoimento_${Date.now()}_${randomToken}${detected.ext}`;
  const targetPath = assertPathInsideBaseDir(
    path7.join(testimonialsDir, filename),
    testimonialsDir
  );
  fs7.writeFileSync(targetPath, buffer);
  return {
    ok: true,
    url: `/uploads/testimonials/${filename}`,
    filename,
    mimeType: detected.canonicalMime,
    size: buffer.length
  };
}

// server/explainerVideoService.ts
import crypto4 from "node:crypto";
import fs8 from "node:fs";
import path8 from "node:path";
var MAX_EXPLAINER_VIDEO_BYTES = 25 * 1024 * 1024;
function isAllowedExplainerVideoMime(rawMime) {
  return isAllowedTestimonialVideoMime(rawMime);
}
function saveValidatedExplainerVideo(params) {
  const { buffer, declaredMime, uploadDir } = params;
  if (!buffer || buffer.length === 0) {
    return { ok: false, error: "Nenhum arquivo de v\xEDdeo foi enviado.", statusCode: 400 };
  }
  if (buffer.length > MAX_EXPLAINER_VIDEO_BYTES) {
    return {
      ok: false,
      error: "O v\xEDdeo excede o limite de 25 MB. Comprima ou grave um clipe de at\xE9 90 segundos.",
      statusCode: 413
    };
  }
  const detected = detectVideoContainerByMagicBytes(buffer.subarray(0, 32), declaredMime);
  if (!detected.ok) {
    return { ok: false, error: detected.error, statusCode: 400 };
  }
  const explainersDir = assertPathInsideBaseDir(
    path8.join(uploadDir, "explainers"),
    uploadDir
  );
  fs8.mkdirSync(explainersDir, { recursive: true });
  const randomToken = crypto4.randomBytes(6).toString("hex");
  const filename = `guia_${Date.now()}_${randomToken}${detected.ext}`;
  const targetPath = assertPathInsideBaseDir(
    path8.join(explainersDir, filename),
    explainersDir
  );
  fs8.writeFileSync(targetPath, buffer);
  return {
    ok: true,
    url: `/uploads/explainers/${filename}`,
    filename,
    mimeType: detected.canonicalMime,
    size: buffer.length
  };
}
function deleteValidatedExplainerVideo(params) {
  const safeName = path8.basename(params.filename || "");
  if (!safeName || safeName !== params.filename || safeName.includes("..")) {
    throw new Error("Nome de arquivo de v\xEDdeo inv\xE1lido.");
  }
  const explainersDir = assertPathInsideBaseDir(
    path8.join(params.uploadDir, "explainers"),
    params.uploadDir
  );
  const fullPath = assertPathInsideBaseDir(path8.join(explainersDir, safeName), explainersDir);
  if (!fs8.existsSync(fullPath)) {
    return false;
  }
  fs8.unlinkSync(fullPath);
  return true;
}

// server/routes/videosRouter.ts
function createVideosRouter({
  uploadDir,
  requireAuth: requireAuth2,
  requireRole: requireRole2,
  testimonialVideoRateLimit: testimonialVideoRateLimit2,
  uploadTestimonialVideo: uploadTestimonialVideo2,
  uploadExplainerVideo: uploadExplainerVideo2
}) {
  const router = Router4();
  router.post("/api/testimonials/upload-video", testimonialVideoRateLimit2, (req, res) => {
    uploadTestimonialVideo2.single("video")(req, res, (err) => {
      if (err) {
        const msg = err instanceof Error ? err.message : "Falha ao enviar o v\xEDdeo do depoimento.";
        const statusCode = msg.toLowerCase().includes("large") ? 413 : 400;
        res.status(statusCode).json({ error: msg });
        return;
      }
      if (!req.file || !req.file.buffer) {
        res.status(400).json({ error: "Nenhum arquivo de v\xEDdeo enviado." });
        return;
      }
      const saved = saveValidatedTestimonialVideo({
        buffer: req.file.buffer,
        declaredMime: req.file.mimetype,
        uploadDir
      });
      if (!saved.ok) {
        res.status(saved.statusCode).json({ error: saved.error });
        return;
      }
      res.status(201).json({
        url: saved.url,
        filename: saved.filename,
        mimeType: saved.mimeType,
        size: saved.size
      });
    });
  });
  router.post(
    "/api/explainer-videos/upload",
    requireAuth2,
    requireRole2(["admin", "consultor"]),
    (req, res) => {
      uploadExplainerVideo2.single("video")(req, res, (err) => {
        if (err) {
          const msg = err instanceof Error ? err.message : "Falha ao enviar o v\xEDdeo explicativo.";
          const statusCode = msg.toLowerCase().includes("large") ? 413 : 400;
          res.status(statusCode).json({ error: msg });
          return;
        }
        if (!req.file || !req.file.buffer) {
          res.status(400).json({ error: "Nenhum arquivo de v\xEDdeo enviado." });
          return;
        }
        const saved = saveValidatedExplainerVideo({
          buffer: req.file.buffer,
          declaredMime: req.file.mimetype,
          uploadDir
        });
        if (!saved.ok) {
          res.status(saved.statusCode).json({ error: saved.error });
          return;
        }
        res.status(201).json({
          url: saved.url,
          filename: saved.filename,
          mimeType: saved.mimeType,
          size: saved.size
        });
      });
    }
  );
  router.delete(
    "/api/explainer-videos/:filename",
    requireAuth2,
    requireRole2(["admin", "consultor"]),
    (req, res) => {
      try {
        const deleted = deleteValidatedExplainerVideo({
          filename: req.params.filename || "",
          uploadDir
        });
        if (!deleted) {
          res.status(404).json({ error: "V\xEDdeo n\xE3o encontrado." });
          return;
        }
        res.json({ ok: true });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : "Nome de arquivo de v\xEDdeo inv\xE1lido."
        });
      }
    }
  );
  return router;
}

// server/routes/localDbRouter.ts
import crypto5 from "node:crypto";
import { Router as Router5 } from "express";

// server/localDbAuthz.ts
var PUBLIC_READ_COLLECTIONS = /* @__PURE__ */ new Set([
  "siteContent",
  "partnersPublic",
  "legalSources",
  "visaCategories",
  "visaRequirements",
  "diagnosticRuleVersions"
]);
var STAFF_ONLY_COLLECTIONS = /* @__PURE__ */ new Set([
  "mediaAssets",
  "ruleEngineDecisionLogs",
  "messageTemplates",
  "documentTemplates",
  "auditLogs"
]);
var CONSULTOR_AND_ADMIN_COLLECTIONS = /* @__PURE__ */ new Set([
  "partners",
  "partnerProposals"
]);
var ADMIN_ONLY_COLLECTIONS = /* @__PURE__ */ new Set([
  "b2bProspects",
  "b2bFollowUpCampaigns",
  "b2bProspectionConfig"
]);
var FINANCIAL_STAFF_COLLECTIONS = /* @__PURE__ */ new Set([
  "caseFinancials",
  "budgets"
]);
var CLIENT_OWNED_COLLECTIONS = /* @__PURE__ */ new Set([
  "dependents",
  "cases",
  "caseDocuments",
  "deadlines",
  "tasks",
  "appointments",
  "clientNotifications"
]);
function isActiveStaff(actor) {
  return actor.authenticated && actor.status === "ativo" && (actor.role === "admin" || actor.role === "consultor" || actor.role === "assistente");
}
function isActiveAdmin(actor) {
  return actor.authenticated && (actor.isPrimaryAdmin || actor.status === "ativo" && actor.role === "admin");
}
function isActiveAdminOrConsultor(actor) {
  return isActiveAdmin(actor) || actor.authenticated && actor.status === "ativo" && actor.role === "consultor";
}
function resolveDbActor(store, tokenUser, adminEmails) {
  if (!tokenUser) {
    return {
      authenticated: false,
      uid: "",
      email: "",
      role: "anon",
      status: "anon",
      clientId: null,
      isPrimaryAdmin: false
    };
  }
  const email = (tokenUser.email || "").trim().toLowerCase();
  const emailVerifiedForStaff = tokenUser.emailVerified !== false;
  const isPrimaryAdmin = Boolean(emailVerifiedForStaff && email && adminEmails.has(email));
  const userDoc = store.getDoc(`users/${tokenUser.uid}`);
  const rawRole = typeof userDoc?.data?.role === "string" ? userDoc.data.role.trim().toLowerCase() : "";
  const rawStatus = typeof userDoc?.data?.status === "string" ? userDoc.data.status.trim().toLowerCase() : "";
  const clientId = typeof userDoc?.data?.clientId === "string" && userDoc.data.clientId.trim() ? userDoc.data.clientId.trim() : null;
  if (isPrimaryAdmin) {
    return {
      authenticated: true,
      uid: tokenUser.uid,
      email,
      role: "admin",
      status: "ativo",
      clientId,
      isPrimaryAdmin: true
    };
  }
  const parsedRole = rawRole === "admin" || rawRole === "consultor" || rawRole === "assistente" || rawRole === "cliente" ? rawRole : "cliente";
  const validRole = parsedRole !== "cliente" && !emailVerifiedForStaff ? "cliente" : parsedRole;
  const validStatus = rawStatus === "ativo" || rawStatus === "pendente" || rawStatus === "inativo" ? rawStatus : "ativo";
  return {
    authenticated: true,
    uid: tokenUser.uid,
    email,
    role: validRole,
    status: validStatus,
    clientId,
    isPrimaryAdmin: false
  };
}
function actorOwnsClientId(store, actor, targetClientId) {
  if (!actor.authenticated || typeof targetClientId !== "string" || !targetClientId.trim()) {
    return false;
  }
  const cid = targetClientId.trim();
  if (actor.clientId && actor.clientId === cid) return true;
  const clientDoc = store.getDoc(`clients/${cid}`);
  if (!clientDoc) return false;
  const cUid = typeof clientDoc.data.userId === "string" ? clientDoc.data.userId : "";
  const cEmail = typeof clientDoc.data.email === "string" ? clientDoc.data.email.trim().toLowerCase() : "";
  return cUid !== "" && cUid === actor.uid || actor.email !== "" && cEmail === actor.email;
}
function splitPath(p) {
  return p.split("/").filter(Boolean);
}
function canReadDocument(store, actor, docPath, docData) {
  const { collectionPath, docId } = normalizeDocPath(docPath);
  const segs = splitPath(collectionPath);
  const root = segs[0];
  if (isActiveAdmin(actor)) return { allowed: true };
  if (segs.length === 1 && PUBLIC_READ_COLLECTIONS.has(root)) {
    if (root === "siteContent" && docData && docData.ativo === false && !isActiveStaff(actor)) {
      return { allowed: false, reason: "Conte\xFAdo inativo." };
    }
    return { allowed: true };
  }
  if (collectionPath === "config") {
    if (docId === "empresa") return { allowed: true };
    if (docId === "bancario") return { allowed: false, reason: "Somente administradores podem ler dados banc\xE1rios." };
    return isActiveStaff(actor) ? { allowed: true } : { allowed: false, reason: "Permiss\xE3o restrita \xE0 equipe." };
  }
  if (collectionPath === "diagnosticSessions") {
    if (isActiveStaff(actor)) return { allowed: true };
    if (docId.length >= 20 && (!docData || typeof docData.expiraEmMs !== "number" || docData.expiraEmMs > Date.now())) {
      return { allowed: true };
    }
    return { allowed: false, reason: "Sess\xE3o de diagn\xF3stico inv\xE1lida ou expirada." };
  }
  if (collectionPath === "clientTestimonials") {
    if (isActiveStaff(actor)) return { allowed: true };
    if (!docData) return { allowed: true };
    return docData.aprovado === true && docData.autorizado === true ? { allowed: true } : { allowed: false, reason: "Depoimento aguardando modera\xE7\xE3o." };
  }
  if (collectionPath === "users") {
    if (isActiveStaff(actor)) return { allowed: true };
    if (actor.authenticated && docId === actor.uid) return { allowed: true };
    return { allowed: false, reason: "Permiss\xE3o insuficiente para ler este perfil." };
  }
  if (collectionPath === "userPresence") {
    if (isActiveAdminOrConsultor(actor)) return { allowed: true };
    if (actor.authenticated && docId === actor.uid) return { allowed: true };
    return { allowed: false, reason: "Presen\xE7a ao vivo restrita \xE0 equipe ou ao pr\xF3prio usu\xE1rio." };
  }
  if (collectionPath === "accessDeniedLogs") {
    return isActiveAdminOrConsultor(actor) ? { allowed: true } : { allowed: false, reason: "Logs de acesso negado s\xE3o restritos a administradores e consultores." };
  }
  if (segs.length === 3 && segs[0] === "users") {
    const ownerUid = segs[1];
    if (isActiveStaff(actor)) return { allowed: true };
    if (actor.authenticated && actor.uid === ownerUid) return { allowed: true };
    return { allowed: false, reason: "Acesso negado a registros privados de outro usu\xE1rio." };
  }
  if (collectionPath === "adminAudit/painel/logs") {
    return isActiveStaff(actor) ? { allowed: true } : { allowed: false, reason: "Logs administrativos restritos \xE0 equipe." };
  }
  if (root === "clientBackups" || ADMIN_ONLY_COLLECTIONS.has(root)) {
    return { allowed: false, reason: "Recurso restrito a administradores." };
  }
  if (segs.length === 1 && FINANCIAL_STAFF_COLLECTIONS.has(root)) {
    if (isActiveAdminOrConsultor(actor)) return { allowed: true };
    if (root === "budgets" && docData && actorOwnsClientId(store, actor, docData.clientId)) {
      return { allowed: true };
    }
    return { allowed: false, reason: "Dados financeiros restritos a administradores e consultores." };
  }
  if (collectionPath === "financialRecords") {
    if (isActiveAdminOrConsultor(actor)) return { allowed: true };
    if (docData && actorOwnsClientId(store, actor, docData.clientId)) return { allowed: true };
    return { allowed: false, reason: "Lan\xE7amento financeiro restrito." };
  }
  if (collectionPath === "generatedDocuments") {
    if (isActiveAdminOrConsultor(actor)) return { allowed: true };
    if (isActiveStaff(actor)) {
      return !docData || docData.financeiro !== true ? { allowed: true } : { allowed: false, reason: "Documento financeiro restrito." };
    }
    if (docData && docData.liberadoAoCliente === true && actorOwnsClientId(store, actor, docData.clientId)) {
      return { allowed: true };
    }
    return { allowed: false, reason: "Documento n\xE3o liberado." };
  }
  if (collectionPath === "viabilityAssessments") {
    if (isActiveStaff(actor)) return { allowed: true };
    if (docData && docData.liberadoAoCliente === true && actorOwnsClientId(store, actor, docData.clientId)) {
      return { allowed: true };
    }
    return { allowed: false, reason: "Parecer n\xE3o liberado." };
  }
  if (segs.length === 1 && CONSULTOR_AND_ADMIN_COLLECTIONS.has(root)) {
    return isActiveAdminOrConsultor(actor) ? { allowed: true } : { allowed: false, reason: "Recurso restrito a administradores e consultores." };
  }
  if (segs.length === 1 && STAFF_ONLY_COLLECTIONS.has(root)) {
    return isActiveStaff(actor) ? { allowed: true } : { allowed: false, reason: "Recurso restrito \xE0 equipe." };
  }
  if (collectionPath === "leads") {
    if (isActiveStaff(actor)) return { allowed: true };
    if (!docData) return { allowed: false, reason: "Permiss\xE3o insuficiente." };
    const leadEmail = typeof docData.email === "string" ? docData.email.trim().toLowerCase() : "";
    if (actor.authenticated && actor.email && leadEmail === actor.email) {
      return { allowed: true };
    }
    return { allowed: false, reason: "Permiss\xE3o insuficiente para ler este lead." };
  }
  if (collectionPath === "clients") {
    if (isActiveStaff(actor)) return { allowed: true };
    if (actorOwnsClientId(store, actor, docId)) return { allowed: true };
    if (docData) {
      const cUid = typeof docData.userId === "string" ? docData.userId : "";
      const cEmail = typeof docData.email === "string" ? docData.email.trim().toLowerCase() : "";
      if (actor.authenticated && (cUid && cUid === actor.uid || actor.email && cEmail === actor.email)) {
        return { allowed: true };
      }
    }
    return { allowed: false, reason: "Permiss\xE3o insuficiente para ler este cliente." };
  }
  if (collectionPath === "communicationLogs") {
    if (isActiveStaff(actor)) return { allowed: true };
    if (!docData) return { allowed: false, reason: "Permiss\xE3o insuficiente." };
    if (actor.authenticated && docData.remetenteUid === actor.uid) return { allowed: true };
    if (actorOwnsClientId(store, actor, docData.clientId)) return { allowed: true };
    return { allowed: false, reason: "Mensagem restrita." };
  }
  if (collectionPath === "fcmTokens") {
    if (isActiveStaff(actor)) return { allowed: true };
    if (docData && actor.authenticated && docData.uid === actor.uid) return { allowed: true };
    return { allowed: false, reason: "Token restrito." };
  }
  if (segs.length === 1 && CLIENT_OWNED_COLLECTIONS.has(root)) {
    if (isActiveStaff(actor)) return { allowed: true };
    if (docData && actorOwnsClientId(store, actor, docData.clientId)) return { allowed: true };
    return { allowed: false, reason: "Registro restrito ao titular." };
  }
  return isActiveStaff(actor) ? { allowed: true } : { allowed: false, reason: "Acesso negado para esta cole\xE7\xE3o." };
}
function filterReadableDocs(store, actor, rawCollectionPath, docs) {
  const collectionPath = normalizeCollectionPath(rawCollectionPath);
  if (isActiveAdmin(actor)) return docs;
  const segs = splitPath(collectionPath);
  if (segs.length === 1 && PUBLIC_READ_COLLECTIONS.has(segs[0]) && segs[0] !== "siteContent") {
    return docs;
  }
  return docs.filter((item) => canReadDocument(store, actor, item.path, item.data).allowed);
}
function canQueryCollection(actor, rawCollectionPath) {
  const collectionPath = normalizeCollectionPath(rawCollectionPath);
  const segs = splitPath(collectionPath);
  const root = segs[0];
  if (isActiveAdmin(actor)) return { allowed: true };
  if (segs.length === 1 && PUBLIC_READ_COLLECTIONS.has(root) || collectionPath === "clientTestimonials") {
    return { allowed: true };
  }
  if (collectionPath === "diagnosticSessions") {
    return isActiveStaff(actor) ? { allowed: true } : { allowed: false, reason: "Listagem de sess\xF5es de diagn\xF3stico restrita \xE0 equipe." };
  }
  if (root === "clientBackups" || ADMIN_ONLY_COLLECTIONS.has(root)) {
    return { allowed: false, reason: "Recurso restrito a administradores." };
  }
  if (collectionPath === "config") {
    return isActiveStaff(actor) ? { allowed: true } : { allowed: false, reason: "Configura\xE7\xF5es restritas \xE0 equipe." };
  }
  if (segs.length === 1 && CONSULTOR_AND_ADMIN_COLLECTIONS.has(root)) {
    return isActiveAdminOrConsultor(actor) ? { allowed: true } : { allowed: false, reason: "Cole\xE7\xE3o restrita a administradores e consultores." };
  }
  if (segs.length === 1 && STAFF_ONLY_COLLECTIONS.has(root)) {
    return isActiveStaff(actor) ? { allowed: true } : { allowed: false, reason: "Cole\xE7\xE3o restrita \xE0 equipe." };
  }
  if (collectionPath === "adminAudit/painel/logs") {
    return isActiveStaff(actor) ? { allowed: true } : { allowed: false, reason: "Auditoria restrita \xE0 equipe." };
  }
  if (collectionPath === "caseFinancials") {
    return isActiveAdminOrConsultor(actor) ? { allowed: true } : { allowed: false, reason: "Financeiro restrito a administradores e consultores." };
  }
  if (segs.length === 3 && segs[0] === "users") {
    if (isActiveStaff(actor)) return { allowed: true };
    return actor.authenticated && actor.uid === segs[1] ? { allowed: true } : { allowed: false, reason: "Acesso negado." };
  }
  if (collectionPath === "userPresence") {
    return isActiveAdminOrConsultor(actor) ? { allowed: true } : { allowed: false, reason: "Monitoramento de presen\xE7a restrito a administradores e consultores." };
  }
  if (collectionPath === "accessDeniedLogs") {
    return isActiveAdminOrConsultor(actor) ? { allowed: true } : { allowed: false, reason: "Logs de acesso negado s\xE3o restritos a administradores e consultores." };
  }
  if (!actor.authenticated) {
    return { allowed: false, reason: "Autentica\xE7\xE3o necess\xE1ria para listar esta cole\xE7\xE3o." };
  }
  return { allowed: true };
}
function canWriteDocument(store, actor, op, docPath, payload) {
  const { collectionPath, docId } = normalizeDocPath(docPath);
  const segs = splitPath(collectionPath);
  const root = segs[0];
  const existing = store.getDoc(docPath);
  if (collectionPath === "accessDeniedLogs") {
    if (op === "set" && !existing && actor.authenticated && payload?.actorUid === actor.uid) {
      return { allowed: true };
    }
    return { allowed: false, reason: "Logs de acesso negado s\xE3o imut\xE1veis e aceitam apenas cria\xE7\xE3o pelo pr\xF3prio usu\xE1rio." };
  }
  if (isActiveAdmin(actor)) return { allowed: true };
  if (collectionPath === "config") {
    return { allowed: false, reason: "Somente administradores podem alterar configura\xE7\xF5es." };
  }
  if (root === "clientBackups" || ADMIN_ONLY_COLLECTIONS.has(root)) {
    return { allowed: false, reason: "Somente administradores podem gerenciar este recurso." };
  }
  if (collectionPath === "users") {
    if (op === "delete") {
      return { allowed: false, reason: "Somente administradores podem remover usu\xE1rios." };
    }
    if (!actor.authenticated || docId !== actor.uid) {
      return { allowed: false, reason: "Voc\xEA s\xF3 pode atualizar seu pr\xF3prio perfil." };
    }
    const attemptedRole = typeof payload?.role === "string" ? payload.role.trim().toLowerCase() : null;
    const attemptedStatus = typeof payload?.status === "string" ? payload.status.trim().toLowerCase() : null;
    const hasClientIdProp = Boolean(payload && Object.prototype.hasOwnProperty.call(payload, "clientId"));
    const attemptedClientId = typeof payload?.clientId === "string" ? payload.clientId.trim() : payload?.clientId ?? null;
    if (!existing) {
      if (attemptedRole && attemptedRole !== "cliente") {
        return { allowed: false, reason: "N\xE3o \xE9 permitido atribuir perfil privilegiado." };
      }
      if (attemptedStatus && attemptedStatus !== "pendente" && attemptedStatus !== "ativo") {
        return { allowed: false, reason: "Status inicial inv\xE1lido para cadastro pr\xF3prio." };
      }
      if (hasClientIdProp && attemptedClientId) {
        if (!actorOwnsClientId(store, actor, attemptedClientId)) {
          return { allowed: false, reason: "N\xE3o \xE9 permitido vincular perfil a outro cliente." };
        }
      }
      return { allowed: true };
    }
    const existingRole = typeof existing.data.role === "string" ? existing.data.role.trim().toLowerCase() : "cliente";
    if (attemptedRole && attemptedRole !== existingRole) {
      return { allowed: false, reason: "Somente administradores podem alterar perfis de acesso." };
    }
    const existingStatus = typeof existing.data.status === "string" ? existing.data.status.trim().toLowerCase() : "ativo";
    if (attemptedStatus && attemptedStatus !== existingStatus) {
      return { allowed: false, reason: "Somente administradores podem alterar o status da conta." };
    }
    const existingClientId = typeof existing.data.clientId === "string" ? existing.data.clientId.trim() : "";
    if (hasClientIdProp && String(attemptedClientId || "") !== existingClientId) {
      if (existingClientId || !attemptedClientId || !actorOwnsClientId(store, actor, attemptedClientId)) {
        return { allowed: false, reason: "Somente administradores podem alterar o v\xEDnculo de cliente." };
      }
    }
    return { allowed: true };
  }
  if (collectionPath === "userPresence") {
    if (op === "delete") {
      return isActiveAdmin(actor) ? { allowed: true } : { allowed: false, reason: "Somente administradores podem remover registros de presen\xE7a." };
    }
    if (actor.authenticated && docId === actor.uid) {
      return { allowed: true };
    }
    return { allowed: false, reason: "Voc\xEA s\xF3 pode atualizar sua pr\xF3pria presen\xE7a." };
  }
  if (segs.length === 3 && segs[0] === "users") {
    const ownerUid = segs[1];
    if (isActiveStaff(actor)) return { allowed: true };
    if (actor.authenticated && actor.uid === ownerUid) return { allowed: true };
    return { allowed: false, reason: "Voc\xEA s\xF3 pode gerenciar seus pr\xF3prios registros privados." };
  }
  if (collectionPath === "diagnosticSessions") {
    return op === "delete" && !isActiveStaff(actor) ? { allowed: false, reason: "Permiss\xE3o insuficiente." } : { allowed: true };
  }
  if (collectionPath === "leads") {
    if (op === "delete") return { allowed: false, reason: "Somente administradores podem excluir leads." };
    if (isActiveStaff(actor)) return { allowed: true };
    if (!existing && op === "set") return { allowed: true };
    const isSafeSelfLeadUpdate = Boolean(existing) && existing.data.statusFunil === "Novo" && Boolean(payload) && (!("statusFunil" in payload) || payload.statusFunil === "Novo") && !("notas" in payload);
    if (isSafeSelfLeadUpdate && actor.authenticated) {
      const leadEmail = typeof existing.data.email === "string" ? existing.data.email.trim().toLowerCase() : "";
      if (leadEmail && leadEmail === actor.email) return { allowed: true };
    }
    if (isSafeSelfLeadUpdate && typeof existing.data.sessionToken === "string" && existing.data.sessionToken.length >= 20 && payload?.sessionToken === existing.data.sessionToken) {
      return { allowed: true };
    }
    return { allowed: false, reason: "Permiss\xE3o insuficiente para alterar este diagn\xF3stico." };
  }
  if (collectionPath === "partnerProposals") {
    if (!existing && op === "set") return { allowed: true };
    return isActiveAdminOrConsultor(actor) ? { allowed: true } : { allowed: false, reason: "Gest\xE3o de propostas restrita a administradores e consultores." };
  }
  if (collectionPath === "ruleEngineDecisionLogs") {
    if (!existing && op === "set") return { allowed: true };
    return isActiveStaff(actor) ? { allowed: true } : { allowed: false, reason: "Logs de decis\xE3o s\xE3o somente leitura." };
  }
  if (collectionPath === "clientTestimonials") {
    if (!existing && op === "set" && payload?.aprovado !== true) return { allowed: true };
    return isActiveStaff(actor) ? { allowed: true } : { allowed: false, reason: "Modera\xE7\xE3o de depoimentos restrita \xE0 equipe." };
  }
  if (collectionPath === "caseFinancials") {
    return isActiveAdminOrConsultor(actor) ? { allowed: true } : { allowed: false, reason: "Opera\xE7\xE3o financeira restrita a administradores e consultores." };
  }
  if (collectionPath === "budgets") {
    if (isActiveAdminOrConsultor(actor)) return { allowed: true };
    if (op === "update" && existing && actorOwnsClientId(store, actor, existing.data.clientId) && payload && Object.keys(payload).every((k) => k === "status" || k === "aprovadoEm" || k === "updatedAt") && (payload.status === "Aprovado" || payload.status === "Recusado")) {
      return { allowed: true };
    }
    return { allowed: false, reason: "Opera\xE7\xE3o de or\xE7amento restrita \xE0 equipe ou aprova\xE7\xE3o do titular." };
  }
  if (collectionPath === "financialRecords") {
    if (isActiveAdminOrConsultor(actor)) return { allowed: true };
    if (op === "update" && existing && actorOwnsClientId(store, actor, existing.data.clientId) && payload && Object.keys(payload).every((k) => k === "comprovanteUrl" || k === "updatedAt")) {
      return { allowed: true };
    }
    return { allowed: false, reason: "Opera\xE7\xE3o financeira restrita a administradores e consultores." };
  }
  if (collectionPath === "clients") {
    if (op === "delete") return { allowed: false, reason: "Somente administradores podem excluir clientes." };
    if (isActiveStaff(actor)) return { allowed: true };
    if (existing && op === "update" && actor.authenticated) {
      const cEmail = typeof existing.data.email === "string" ? existing.data.email.trim().toLowerCase() : "";
      const ownsRecord = actorOwnsClientId(store, actor, docId) || Boolean(actor.email) && cEmail === actor.email;
      const allowedClientSelfKeys = /* @__PURE__ */ new Set([
        "userId",
        "nomeCompleto",
        "whatsapp",
        "cpf",
        "dataNascimento",
        "estadoCivil",
        "nacionalidade",
        "naturalidade",
        "enderecoCompleto",
        "profissao",
        "escolaridade",
        "passaporte",
        "preferenciaContato",
        "contatoEmergencia",
        "objetivoChile",
        "dataPrevistaMudanca",
        "lgpdAceito",
        "lgpdAceitoEm",
        "lgpdVersao",
        "updatedAt"
      ]);
      if (ownsRecord && payload && Object.keys(payload).every((k) => allowedClientSelfKeys.has(k))) {
        if ("userId" in payload && payload.userId !== actor.uid) {
          return { allowed: false, reason: "N\xE3o \xE9 permitido vincular ficha a outro usu\xE1rio." };
        }
        return { allowed: true };
      }
    }
    return { allowed: false, reason: "Altera\xE7\xE3o de clientes restrita \xE0 equipe." };
  }
  if (collectionPath === "cases") {
    if (isActiveStaff(actor)) return { allowed: true };
    if (op === "update" && existing && actorOwnsClientId(store, actor, existing.data.clientId) && payload && Object.keys(payload).every((k) => k === "npsNota" || k === "npsComentario" || k === "updatedAt")) {
      return { allowed: true };
    }
    return { allowed: false, reason: "Altera\xE7\xE3o de casos restrita \xE0 equipe." };
  }
  if (collectionPath === "dependents") {
    if (isActiveStaff(actor)) return { allowed: true };
    if (op === "set" && !existing && actorOwnsClientId(store, actor, payload?.clientId)) {
      return { allowed: true };
    }
    if (op === "update" && existing && actorOwnsClientId(store, actor, existing.data.clientId)) {
      return { allowed: true };
    }
    return { allowed: false, reason: "Gest\xE3o de dependentes restrita ao titular ou equipe." };
  }
  if (collectionPath === "appointments") {
    if (isActiveStaff(actor)) return { allowed: true };
    if (op === "set" && !existing && actorOwnsClientId(store, actor, payload?.clientId)) {
      return { allowed: true };
    }
    return { allowed: false, reason: "Gest\xE3o de agendamentos restrita \xE0 equipe." };
  }
  if (collectionPath === "partners" || collectionPath === "partnersPublic") {
    return isActiveAdminOrConsultor(actor) ? { allowed: true } : { allowed: false, reason: "Gest\xE3o de parceiros restrita a administradores e consultores." };
  }
  if (collectionPath === "caseDocuments") {
    if (isActiveStaff(actor)) return { allowed: true };
    const allowedClientDocKeys = /* @__PURE__ */ new Set([
      "arquivoUrl",
      "arquivoNome",
      "storagePath",
      "arquivoMimeType",
      "arquivoTamanhoBytes",
      "storageBackend",
      "metadataTags",
      "reviewMetadata",
      "enviadoPorUid",
      "enviadoEm",
      "status",
      "etapaEsteira",
      "dataEmissao",
      "dataValidadeCalculada",
      "versao",
      "historicoVersoes",
      "updatedAt"
    ]);
    if (op !== "delete" && existing && payload && actorOwnsClientId(store, actor, existing.data.clientId) && Object.keys(payload).every((k) => allowedClientDocKeys.has(k)) && (!("status" in payload) || payload.status === "Enviado" || payload.status === "Pendente")) {
      return { allowed: true };
    }
    return { allowed: false, reason: "Permiss\xE3o insuficiente para alterar este documento." };
  }
  if (collectionPath === "generatedDocuments") {
    if (isActiveStaff(actor)) return { allowed: true };
    const isCancelled = typeof existing?.data.canceladoEm === "string" && existing.data.canceladoEm.trim() !== "" || typeof existing?.data.motivoCancelamento === "string" && existing.data.motivoCancelamento.trim() !== "";
    const allowedClientSignKeys = /* @__PURE__ */ new Set([
      "confirmadoLeituraEm",
      "confirmadoLeituraPor",
      "status",
      "assinaturaUrl",
      "assinaturaDataUrl",
      "assinadoEm",
      "assinaturaMetodo",
      "assinadoPorNome",
      "assinadoPorEmail",
      "assinadoPorDocumento",
      "assinaturaHashSha256",
      "assinaturaUserAgent",
      "assinaturaAceiteTermo",
      "updatedAt"
    ]);
    if (op !== "delete" && existing && payload && !isCancelled && existing.data.liberadoAoCliente === true && actorOwnsClientId(store, actor, existing.data.clientId) && Object.keys(payload).every((k) => allowedClientSignKeys.has(k)) && (!("status" in payload) || payload.status === "Assinado")) {
      return { allowed: true };
    }
    return { allowed: false, reason: "Permiss\xE3o insuficiente para assinar este documento." };
  }
  if (collectionPath === "tasks") {
    if (isActiveStaff(actor)) return { allowed: true };
    if (op === "set" && !existing && actorOwnsClientId(store, actor, payload?.clientId)) {
      return { allowed: true };
    }
    return { allowed: false, reason: "Permiss\xE3o insuficiente para alterar tarefas." };
  }
  if (collectionPath === "communicationLogs") {
    if (isActiveStaff(actor)) return { allowed: true };
    if (!actor.authenticated) return { allowed: false, reason: "Autentica\xE7\xE3o necess\xE1ria." };
    if (op === "set" && !existing) {
      if (payload?.remetenteUid === actor.uid && payload?.canal === "Chat Portal") {
        return { allowed: true };
      }
    }
    if (op === "update" && existing && payload && actorOwnsClientId(store, actor, existing.data.clientId) && Object.keys(payload).every((k) => k === "lidaPeloCliente" || k === "updatedAt")) {
      return { allowed: true };
    }
    return { allowed: false, reason: "Permiss\xE3o insuficiente para alterar esta comunica\xE7\xE3o." };
  }
  if (collectionPath === "clientNotifications") {
    if (isActiveStaff(actor)) return { allowed: true };
    if (op === "update" && existing && payload && actorOwnsClientId(store, actor, existing.data.clientId) && Object.keys(payload).every((k) => k === "lida" || k === "lidaEm" || k === "updatedAt")) {
      return { allowed: true };
    }
    return { allowed: false, reason: "Permiss\xE3o insuficiente para alterar notifica\xE7\xF5es." };
  }
  if (collectionPath === "fcmTokens") {
    if (isActiveStaff(actor)) return { allowed: true };
    if (!actor.authenticated) return { allowed: false, reason: "Autentica\xE7\xE3o necess\xE1ria." };
    if (!existing && payload?.uid === actor.uid) return { allowed: true };
    if (existing && existing.data.uid === actor.uid) return { allowed: true };
    return { allowed: false, reason: "Permiss\xE3o insuficiente para este token." };
  }
  if (collectionPath === "auditLogs") {
    if (op === "set" && !existing && actor.authenticated) return { allowed: true };
    return isActiveAdmin(actor) ? { allowed: true } : { allowed: false, reason: "Logs de auditoria s\xE3o imut\xE1veis." };
  }
  if (collectionPath === "adminAudit/painel/logs") {
    if (op === "set" && !existing && isActiveStaff(actor)) return { allowed: true };
    return { allowed: false, reason: "Logs administrativos s\xE3o imut\xE1veis." };
  }
  return isActiveStaff(actor) ? { allowed: true } : { allowed: false, reason: "A\xE7\xE3o restrita \xE0 equipe autorizada." };
}

// server/routes/localDbRouter.ts
var SSE_PUBLIC_COLLECTIONS = /* @__PURE__ */ new Set([
  "siteContent",
  "partnersPublic",
  "legalSources",
  "visaCategories",
  "visaRequirements",
  "diagnosticRuleVersions",
  "mediaAssets",
  "clientTestimonials",
  "config"
]);
var MAX_SSE_CLIENTS = 200;
var SSE_TICKET_TTL_MS = 6e4;
var MAX_SSE_TICKETS = 500;
function createLocalDbRouter({
  requireAuth: requireAuth2,
  optionalAuth: optionalAuth2,
  requireRole: requireRole2,
  getAdminEmails: getAdminEmails2
}) {
  const router = Router5();
  let activeSseClients = 0;
  const sseAuthTickets = /* @__PURE__ */ new Map();
  const pruneExpiredSseTickets = (now = Date.now()) => {
    for (const [key, entry] of sseAuthTickets) {
      if (entry.expiresAt <= now) {
        sseAuthTickets.delete(key);
      }
    }
  };
  router.get("/api/db/health", (_req, res) => {
    try {
      getLocalSqliteStore();
      res.json({
        ok: true,
        engine: "sqlite",
        quotaLimited: false,
        realtime: "sse"
      });
    } catch {
      res.status(500).json({ ok: false, error: "Banco de dados local indispon\xEDvel." });
    }
  });
  router.post("/api/db/events-ticket", requireAuth2, (req, res) => {
    const uid = req.authUser?.uid || "";
    if (!uid) {
      res.status(401).json({ error: "Autentica\xE7\xE3o necess\xE1ria." });
      return;
    }
    const now = Date.now();
    pruneExpiredSseTickets(now);
    while (sseAuthTickets.size >= MAX_SSE_TICKETS) {
      const oldest = sseAuthTickets.keys().next().value;
      if (!oldest) break;
      sseAuthTickets.delete(oldest);
    }
    const ticket = crypto5.randomBytes(24).toString("base64url");
    sseAuthTickets.set(ticket, { uid, expiresAt: now + SSE_TICKET_TTL_MS });
    res.json({ ticket, expiresInMs: SSE_TICKET_TTL_MS });
  });
  router.get("/api/db/events", optionalAuth2, (req, res) => {
    if (activeSseClients >= MAX_SSE_CLIENTS) {
      res.status(503).json({ error: "Limite de conex\xF5es em tempo real atingido. Tente novamente em instantes." });
      return;
    }
    activeSseClients += 1;
    let cleaned = false;
    let ticketAuthed = false;
    const rawTicket = typeof req.query.ticket === "string" ? req.query.ticket.trim() : "";
    if (rawTicket) {
      const entry = sseAuthTickets.get(rawTicket);
      sseAuthTickets.delete(rawTicket);
      if (entry && entry.expiresAt > Date.now() && entry.uid) {
        ticketAuthed = true;
      }
    }
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();
    res.write(`event: connected
data: ${JSON.stringify({ ok: true, ts: Date.now() })}

`);
    const isAuthenticatedSubscriber = Boolean(req.authUser?.uid) || ticketAuthed;
    const store = getLocalSqliteStore();
    const unsubscribe = store.subscribeChanges((ev) => {
      const rootCollection = String(ev.collectionPath || "").split("/")[0];
      if (!isAuthenticatedSubscriber && !SSE_PUBLIC_COLLECTIONS.has(rootCollection)) {
        return;
      }
      try {
        res.write(`event: change
data: ${JSON.stringify(ev)}

`);
      } catch {
      }
    });
    const keepAlive = setInterval(() => {
      try {
        res.write(": ping\n\n");
      } catch {
      }
    }, 25e3);
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      activeSseClients = Math.max(0, activeSseClients - 1);
      clearInterval(keepAlive);
      unsubscribe();
      try {
        res.end();
      } catch {
      }
    };
    req.on("close", cleanup);
    req.on("error", cleanup);
  });
  router.post("/api/db/get", optionalAuth2, (req, res) => {
    try {
      const docPath = typeof req.body?.path === "string" ? req.body.path : "";
      const store = getLocalSqliteStore();
      const actor = resolveDbActor(
        store,
        req.authUser ? { uid: req.authUser.uid, email: req.authUser.email || "", emailVerified: req.authUser.email_verified === true } : null,
        getAdminEmails2()
      );
      const existing = store.getDoc(docPath);
      const decision = canReadDocument(store, actor, docPath, existing?.data || null);
      if (!decision.allowed) {
        res.status(403).json({
          code: "permission-denied",
          error: decision.reason || "Permiss\xE3o insuficiente para leitura."
        });
        return;
      }
      if (!existing) {
        res.json({ exists: false, id: docPath.split("/").pop() || "", data: null });
        return;
      }
      res.json({ exists: true, id: existing.id, path: existing.path, data: existing.data });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Caminho inv\xE1lido." });
    }
  });
  router.post("/api/db/query", optionalAuth2, (req, res) => {
    try {
      const collectionPath = typeof req.body?.collectionPath === "string" ? req.body.collectionPath : "";
      const whereFilters = Array.isArray(req.body?.where) ? req.body.where : [];
      const orderByClauses = Array.isArray(req.body?.orderBy) ? req.body.orderBy : [];
      const limitNum = typeof req.body?.limit === "number" && Number.isFinite(req.body.limit) ? req.body.limit : void 0;
      const store = getLocalSqliteStore();
      const actor = resolveDbActor(
        store,
        req.authUser ? { uid: req.authUser.uid, email: req.authUser.email || "", emailVerified: req.authUser.email_verified === true } : null,
        getAdminEmails2()
      );
      const decision = canQueryCollection(actor, collectionPath);
      if (!decision.allowed) {
        res.status(403).json({
          code: "permission-denied",
          error: decision.reason || "Permiss\xE3o insuficiente para consultar esta cole\xE7\xE3o."
        });
        return;
      }
      const rawDocs = store.listCollection(collectionPath, {
        where: whereFilters,
        orderBy: orderByClauses
      });
      let readable = filterReadableDocs(store, actor, collectionPath, rawDocs);
      if (limitNum && limitNum > 0 && readable.length > limitNum) {
        readable = readable.slice(0, limitNum);
      }
      res.json({
        docs: readable.map((d) => ({
          id: d.id,
          path: d.path,
          data: d.data
        }))
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Consulta inv\xE1lida." });
    }
  });
  router.post("/api/db/write", optionalAuth2, (req, res) => {
    try {
      const op = req.body?.op;
      const docPath = typeof req.body?.path === "string" ? req.body.path : "";
      const data = req.body?.data && typeof req.body.data === "object" && !Array.isArray(req.body.data) ? req.body.data : void 0;
      const merge = Boolean(req.body?.merge);
      if (op !== "set" && op !== "update" && op !== "delete") {
        res.status(400).json({ error: "Opera\xE7\xE3o de escrita inv\xE1lida." });
        return;
      }
      const store = getLocalSqliteStore();
      const actor = resolveDbActor(
        store,
        req.authUser ? { uid: req.authUser.uid, email: req.authUser.email || "", emailVerified: req.authUser.email_verified === true } : null,
        getAdminEmails2()
      );
      const decision = canWriteDocument(store, actor, op, docPath, data);
      if (!decision.allowed) {
        res.status(403).json({
          code: "permission-denied",
          error: decision.reason || "Permiss\xE3o insuficiente para escrita."
        });
        return;
      }
      if (op === "set") {
        const saved = store.setDoc(docPath, data || {}, { merge });
        res.json({ ok: true, id: saved.id, path: saved.path });
        return;
      }
      if (op === "update") {
        const updated = store.updateDoc(docPath, data || {});
        res.json({ ok: true, id: updated.id, path: updated.path });
        return;
      }
      const deleted = store.deleteDoc(docPath);
      res.json({ ok: true, deleted });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao gravar registro.";
      const status = msg.startsWith("not-found:") ? 404 : 400;
      res.status(status).json({ error: msg });
    }
  });
  router.post("/api/db/batch", optionalAuth2, (req, res) => {
    try {
      const ops = Array.isArray(req.body?.ops) ? req.body.ops : [];
      if (ops.length === 0) {
        res.json({ ok: true, count: 0 });
        return;
      }
      if (ops.length > 500) {
        res.status(400).json({ error: "Limite de 500 opera\xE7\xF5es por lote excedido." });
        return;
      }
      const store = getLocalSqliteStore();
      const actor = resolveDbActor(
        store,
        req.authUser ? { uid: req.authUser.uid, email: req.authUser.email || "", emailVerified: req.authUser.email_verified === true } : null,
        getAdminEmails2()
      );
      for (const op of ops) {
        if (!op || op.type !== "set" && op.type !== "update" && op.type !== "delete") {
          res.status(400).json({ error: "Opera\xE7\xE3o inv\xE1lida no lote." });
          return;
        }
        const decision = canWriteDocument(store, actor, op.type, op.path, op.data);
        if (!decision.allowed) {
          res.status(403).json({
            code: "permission-denied",
            error: decision.reason || `Permiss\xE3o insuficiente para ${op.path}.`
          });
          return;
        }
      }
      const count = store.runBatch(ops);
      res.json({ ok: true, count });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao executar lote.";
      const status = msg.startsWith("not-found:") ? 404 : 400;
      res.status(status).json({ error: msg });
    }
  });
  router.get("/api/db/stats", requireAuth2, requireRole2(["admin", "consultor", "assistente"]), (_req, res) => {
    try {
      const stats = getLocalSqliteStore().getStats();
      res.json({
        ok: true,
        engine: "sqlite",
        quotaLimited: false,
        ...stats
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Erro ao ler estat\xEDsticas." });
    }
  });
  router.get("/api/db/export", requireAuth2, requireRole2(["admin"]), (_req, res) => {
    try {
      const collections = getLocalSqliteStore().exportAllCollections();
      res.json({
        exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
        engine: "sqlite",
        collections
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Erro ao exportar banco." });
    }
  });
  router.post("/api/db/import", requireAuth2, requireRole2(["admin"]), (req, res) => {
    try {
      const raw = req.body?.collections ?? req.body;
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        res.status(400).json({ error: "Formato JSON inv\xE1lido. Esperado objeto com cole\xE7\xF5es." });
        return;
      }
      const merge = req.body?.merge !== false;
      const result = getLocalSqliteStore().importCollections(
        raw,
        { merge }
      );
      res.json({ ok: true, ...result });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Erro ao importar JSON." });
    }
  });
  return router;
}

// server/firebaseServerConfig.ts
import fs9 from "node:fs";
import path9 from "node:path";
var FALLBACK_CONFIG = {
  projectId: "gen-lang-client-0947959506",
  firestoreDatabaseId: "ai-studio-9fb61fde-cee1-40db-bb8b-ce86ef2d5c98",
  authDomain: "gen-lang-client-0947959506.firebaseapp.com",
  storageBucket: "gen-lang-client-0947959506.firebasestorage.app",
  messagingSenderId: "1076872213311",
  appId: "1:1076872213311:web:07abae77b1858f0646198a"
};
var cachedConfig = null;
function loadFirebaseServerConfig() {
  if (cachedConfig) return cachedConfig;
  const candidates = [
    path9.resolve(process.cwd(), "firebase-applet-config.json"),
    path9.resolve(process.cwd(), "src", "firebase-applet-config.json")
  ];
  for (const candidate of candidates) {
    try {
      if (fs9.existsSync(candidate)) {
        const raw = fs9.readFileSync(candidate, "utf8");
        const parsed = JSON.parse(raw);
        if (parsed.projectId) {
          cachedConfig = {
            ...FALLBACK_CONFIG,
            ...parsed,
            projectId: parsed.projectId,
            firestoreDatabaseId: parsed.firestoreDatabaseId || "(default)"
          };
          return cachedConfig;
        }
      }
    } catch {
    }
  }
  cachedConfig = {
    ...FALLBACK_CONFIG,
    projectId: process.env.FIREBASE_PROJECT_ID || FALLBACK_CONFIG.projectId,
    firestoreDatabaseId: process.env.FIRESTORE_DATABASE_ID || FALLBACK_CONFIG.firestoreDatabaseId
  };
  return cachedConfig;
}

// server/fcmService.ts
var firebaseConfig = loadFirebaseServerConfig();
function isTokenSubscribedToType(tipo, preferencias) {
  if (!preferencias || typeof preferencias !== "object") return true;
  if (tipo === "documento") return preferencias.documentos !== false;
  if (tipo === "mensagem_equipe") return preferencias.mensagensEquipe !== false;
  return preferencias.statusProcesso !== false;
}
var UNREGISTERED_ERROR_CODES = /* @__PURE__ */ new Set([
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
  "messaging/invalid-argument"
]);
function isUnregisteredFcmErrorCode(code) {
  return Boolean(code && UNREGISTERED_ERROR_CODES.has(code));
}
function isIamPermissionError(err) {
  if (!err || typeof err !== "object") return false;
  const record = err;
  const msg = typeof record.message === "string" ? record.message : "";
  return record.code === 7 || record.code === "PERMISSION_DENIED" || record.code === "permission-denied" || msg.includes("PERMISSION_DENIED") || msg.includes("Missing or insufficient permissions") || msg.includes("Could not load the default credentials") || msg.includes("Unable to detect a Project Id");
}
function buildProcessNotificationMessage(input) {
  const safeTitle = (input.titulo || "Atualiza\xE7\xE3o do Processo \u2014 D&M Integra Chile").trim().slice(0, 140);
  const safeBody = (input.mensagem || "Seu processo migrat\xF3rio recebeu uma atualiza\xE7\xE3o no Portal do Cliente.").trim().slice(0, 480);
  const data = {
    title: safeTitle,
    body: safeBody,
    tipo: input.tipo || "geral",
    clientId: (input.clientId || "").slice(0, 100),
    caseId: (input.caseId || "").slice(0, 100),
    notificationId: (input.notificationId || "").slice(0, 100),
    url: (input.targetUrl || "/portal").slice(0, 160)
  };
  if (typeof input.etapaPipeline === "number" && Number.isFinite(input.etapaPipeline)) {
    data.etapaPipeline = String(Math.round(input.etapaPipeline));
  }
  if (input.statusSermig) {
    data.statusSermig = String(input.statusSermig).slice(0, 80);
  }
  return { title: safeTitle, body: safeBody, data };
}
var cachedAdminApp = null;
var cachedAdminMessaging = null;
async function getAdminMessaging() {
  const [{ getApp, getApps, initializeApp }, { getMessaging }] = await Promise.all([
    import("firebase-admin/app"),
    import("firebase-admin/messaging")
  ]);
  if (!cachedAdminApp) {
    cachedAdminApp = getApps().length ? getApp() : initializeApp({ projectId: firebaseConfig.projectId });
  }
  if (!cachedAdminMessaging) {
    cachedAdminMessaging = getMessaging(cachedAdminApp);
  }
  return cachedAdminMessaging;
}
async function dispatchProcessPushNotification(input) {
  if (!input.clientId || !input.clientId.trim()) {
    return {
      ok: false,
      sentCount: 0,
      failedCount: 0,
      totalTokens: 0,
      deactivatedTokens: 0,
      warning: "clientId \xE9 obrigat\xF3rio para envio de notifica\xE7\xE3o push."
    };
  }
  try {
    const store = getLocalSqliteStore();
    const tokenRows = store.listCollection("fcmTokens", {
      where: [
        { field: "clientId", op: "==", value: input.clientId.trim() },
        { field: "ativo", op: "==", value: true }
      ]
    });
    if (tokenRows.length === 0) {
      if (input.notificationId) {
        try {
          store.setDoc(
            `clientNotifications/${input.notificationId}`,
            {
              pushEnviado: false,
              pushEnviadosQtd: 0,
              updatedAt: (/* @__PURE__ */ new Date()).toISOString()
            },
            { merge: true }
          );
        } catch {
        }
      }
      return {
        ok: true,
        sentCount: 0,
        failedCount: 0,
        totalTokens: 0,
        deactivatedTokens: 0,
        warning: "Cliente ainda n\xE3o ativou notifica\xE7\xF5es push no navegador; alerta registrado no Portal do Cliente."
      };
    }
    const tokenDocs = tokenRows.map((row) => {
      const data = row.data;
      return {
        docId: row.id,
        token: typeof data.token === "string" ? data.token.trim() : "",
        preferencias: data.preferencias
      };
    }).filter(
      (item) => item.token.length >= 20 && isTokenSubscribedToType(input.tipo, item.preferencias)
    );
    if (tokenDocs.length === 0) {
      return {
        ok: true,
        sentCount: 0,
        failedCount: 0,
        totalTokens: 0,
        deactivatedTokens: 0,
        warning: "Cliente optou por n\xE3o receber alertas push desta categoria; aviso registrado no Portal do Cliente."
      };
    }
    const adminMessaging = await getAdminMessaging();
    const msg = buildProcessNotificationMessage(input);
    const batchResp = await adminMessaging.sendEachForMulticast({
      tokens: tokenDocs.map((t) => t.token),
      notification: {
        title: msg.title,
        body: msg.body
      },
      data: msg.data,
      webpush: {
        notification: {
          title: msg.title,
          body: msg.body,
          tag: msg.data.notificationId || msg.data.caseId || "dm-integra-processo"
        },
        fcmOptions: {
          link: msg.data.url
        }
      }
    });
    let deactivatedTokens = 0;
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    for (let idx = 0; idx < batchResp.responses.length; idx++) {
      const resp = batchResp.responses[idx];
      if (!resp.success && isUnregisteredFcmErrorCode(resp.error?.code)) {
        const targetDocId = tokenDocs[idx]?.docId;
        if (targetDocId) {
          deactivatedTokens += 1;
          try {
            store.setDoc(`fcmTokens/${targetDocId}`, { ativo: false, updatedAt: nowIso }, { merge: true });
          } catch {
          }
        }
      }
    }
    if (input.notificationId) {
      try {
        store.setDoc(
          `clientNotifications/${input.notificationId}`,
          {
            pushEnviado: batchResp.successCount > 0,
            pushEnviadosQtd: batchResp.successCount,
            updatedAt: nowIso
          },
          { merge: true }
        );
      } catch {
      }
    }
    return {
      ok: true,
      sentCount: batchResp.successCount,
      failedCount: batchResp.failureCount,
      totalTokens: tokenDocs.length,
      deactivatedTokens
    };
  } catch (err) {
    if (isIamPermissionError(err)) {
      return {
        ok: false,
        iamPending: true,
        sentCount: 0,
        failedCount: 0,
        totalTokens: 0,
        deactivatedTokens: 0,
        warning: "Permiss\xE3o IAM pendente no projeto Firebase para envio via Cloud Messaging no servidor; o alerta j\xE1 est\xE1 dispon\xEDvel no Portal do Cliente."
      };
    }
    return {
      ok: false,
      sentCount: 0,
      failedCount: 0,
      totalTokens: 0,
      deactivatedTokens: 0,
      warning: err instanceof Error ? err.message : "N\xE3o foi poss\xEDvel concluir o disparo FCM no momento."
    };
  }
}

// server/sermigPhotoCutoutService.ts
import sharp from "sharp";
var cachedRemoveBackground = null;
async function loadRemoveBackground() {
  if (cachedRemoveBackground) return cachedRemoveBackground;
  const mod = await import("@imgly/background-removal-node");
  const fn = mod.removeBackground || mod.default;
  if (typeof fn !== "function") {
    throw new Error("Motor de recorte de est\xFAdio indispon\xEDvel neste servidor.");
  }
  cachedRemoveBackground = fn;
  return fn;
}
var MAX_INPUT_BYTES = 6 * 1024 * 1024;
var INFERENCE_TIMEOUT_MS = 25e3;
var inferenceQueue = Promise.resolve();
function runSerialized(task) {
  const next = inferenceQueue.then(task, task);
  inferenceQueue = next.then(
    () => void 0,
    () => void 0
  );
  return next;
}
function clampDim(value, fallback) {
  const n = typeof value === "number" && Number.isFinite(value) ? Math.round(value) : fallback;
  return Math.max(64, Math.min(1200, n));
}
function decodeBase64Image(raw) {
  const trimmed = raw.trim();
  const commaIdx = trimmed.indexOf(",");
  const base64Payload = trimmed.startsWith("data:") && commaIdx >= 0 ? trimmed.slice(commaIdx + 1) : trimmed;
  if (!base64Payload || base64Payload.length > Math.ceil(MAX_INPUT_BYTES * 4 / 3) + 128) {
    throw new Error("Imagem inv\xE1lida ou acima do limite permitido (6 MB).");
  }
  const buf = Buffer.from(base64Payload, "base64");
  if (buf.byteLength < 64 || buf.byteLength > MAX_INPUT_BYTES) {
    throw new Error("Tamanho da imagem inv\xE1lido para recorte de fundo.");
  }
  return buf;
}
async function withTimeout2(promise, ms, label) {
  let timer = null;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(label)), ms);
      })
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
async function generateStudioPortraitAlphaMask(input) {
  const startedAt = Date.now();
  const targetWidth = clampDim(input.targetWidth, 600);
  const targetHeight = clampDim(input.targetHeight, 750);
  const rawBuffer = decodeBase64Image(input.imageBase64);
  const normalizedBuffer = await sharp(rawBuffer).rotate().resize(targetWidth, targetHeight, { fit: "fill" }).flatten({ background: { r: 255, g: 255, b: 255 } }).jpeg({ quality: 92 }).toBuffer();
  return runSerialized(async () => {
    const removeBackground = await loadRemoveBackground();
    const inputBlob = new Blob([new Uint8Array(normalizedBuffer)], { type: "image/jpeg" });
    const matteBlob = await withTimeout2(
      removeBackground(inputBlob, {
        model: "small",
        output: {
          format: "image/png"
        }
      }),
      INFERENCE_TIMEOUT_MS,
      "Tempo limite excedido ao recortar o fundo da fotografia."
    );
    const matteArrayBuf = await matteBlob.arrayBuffer();
    const matteBuf = Buffer.from(matteArrayBuf);
    const { data: alphaRaw, info } = await sharp(matteBuf).resize(targetWidth, targetHeight, { fit: "fill" }).ensureAlpha().extractChannel("alpha").raw().toBuffer({ resolveWithObject: true });
    let fgPixels = 0;
    for (let i = 0; i < alphaRaw.length; i++) {
      if (alphaRaw[i] >= 128) fgPixels++;
    }
    const subjectRatio = alphaRaw.length > 0 ? fgPixels / alphaRaw.length : 0;
    if (subjectRatio < 0.04 || subjectRatio > 0.97) {
      throw new Error(
        `N\xE3o foi poss\xEDvel identificar um retrato n\xEDtido na imagem (cobertura=${(subjectRatio * 100).toFixed(1)}%).`
      );
    }
    const alphaPngBuf = await sharp(alphaRaw, {
      raw: {
        width: info.width,
        height: info.height,
        channels: 1
      }
    }).png({ compressionLevel: 9 }).toBuffer();
    return {
      alphaMaskDataUrl: `data:image/png;base64,${alphaPngBuf.toString("base64")}`,
      width: info.width,
      height: info.height,
      subjectRatio,
      engine: "studio_isnet_server",
      durationMs: Date.now() - startedAt
    };
  });
}

// server/partnerSynergyService.ts
import { GoogleGenAI as GoogleGenAI3, ThinkingLevel as ThinkingLevel3, Type as Type2 } from "@google/genai";
var LOCAL_SYNERGY_ENGINE_MODEL = "motor-local-gratuito";
var VALID_PRIORITIES = /* @__PURE__ */ new Set(["Essencial", "Recomendado", "Complementar"]);
function sanitizeSynergyInput(body) {
  const rawProfile = body.profile && typeof body.profile === "object" ? body.profile : null;
  const rawPartners = Array.isArray(body.partners) ? body.partners : null;
  if (!rawProfile) {
    return { ok: false, error: "Informe o perfil do cliente para an\xE1lise de sinergia." };
  }
  if (!rawPartners || rawPartners.length === 0) {
    return { ok: false, error: "N\xE3o h\xE1 parceiros homologados dispon\xEDveis para an\xE1lise." };
  }
  const locale = rawProfile.locale === "es-CL" ? "es-CL" : "pt-BR";
  const objetivo = typeof rawProfile.objetivo === "string" ? rawProfile.objetivo.trim().slice(0, 160) : "";
  const etapaAtual = typeof rawProfile.etapaAtual === "string" ? rawProfile.etapaAtual.trim().slice(0, 160) : "";
  const composicaoFamiliar = typeof rawProfile.composicaoFamiliar === "string" ? rawProfile.composicaoFamiliar.trim().slice(0, 120) : "";
  const urgencia = typeof rawProfile.urgencia === "string" ? rawProfile.urgencia.trim().slice(0, 120) : "";
  const paisAtual = typeof rawProfile.paisAtual === "string" ? rawProfile.paisAtual.trim().slice(0, 80) : "";
  const necessidadesExtras = typeof rawProfile.necessidadesExtras === "string" ? rawProfile.necessidadesExtras.trim().slice(0, 600) : "";
  if (!objetivo || !etapaAtual) {
    return {
      ok: false,
      error: locale === "es-CL" ? "Selecciona tu objetivo principal y etapa actual antes de analizar la sinergia." : "Selecione o objetivo principal e a etapa atual antes de analisar a sinergia."
    };
  }
  const seenIds = /* @__PURE__ */ new Set();
  const partners = [];
  for (const item of rawPartners.slice(0, 40)) {
    if (!item || typeof item !== "object") continue;
    const rec = item;
    const id = typeof rec.id === "string" ? rec.id.trim().slice(0, 128) : "";
    const nome = typeof rec.nome === "string" ? rec.nome.trim().slice(0, 160) : "";
    if (!id || !nome || seenIds.has(id)) continue;
    seenIds.add(id);
    partners.push({
      id,
      nome,
      categoria: typeof rec.categoria === "string" ? rec.categoria.trim().slice(0, 100) : "Outro",
      pais: typeof rec.pais === "string" ? rec.pais.trim().slice(0, 60) : "Chile",
      cidadeRegiao: typeof rec.cidadeRegiao === "string" ? rec.cidadeRegiao.trim().slice(0, 140) : "",
      avaliacao: typeof rec.avaliacao === "number" && Number.isFinite(rec.avaliacao) ? Math.min(5, Math.max(1, Number(rec.avaliacao.toFixed(1)))) : 5,
      descricaoPublica: typeof rec.descricaoPublica === "string" ? rec.descricaoPublica.trim().slice(0, 500) : ""
    });
  }
  if (partners.length === 0) {
    return {
      ok: false,
      error: locale === "es-CL" ? "No se encontraron aliados v\xE1lidos para realizar la evaluaci\xF3n." : "Nenhum parceiro v\xE1lido foi enviado para an\xE1lise."
    };
  }
  return {
    ok: true,
    profile: {
      objetivo,
      etapaAtual,
      composicaoFamiliar: composicaoFamiliar || (locale === "es-CL" ? "Individual" : "Individual"),
      urgencia: urgencia || (locale === "es-CL" ? "1 a 3 meses" : "1 a 3 meses"),
      paisAtual: paisAtual || void 0,
      necessidadesExtras: necessidadesExtras || void 0,
      locale
    },
    partners
  };
}
function normalizePriority(raw) {
  if (typeof raw === "string") {
    const clean = raw.trim();
    if (VALID_PRIORITIES.has(clean)) {
      return clean;
    }
    const lower = clean.toLowerCase();
    if (lower.includes("essenc") || lower.includes("esenc") || lower.includes("alta") || lower.includes("crit")) {
      return "Essencial";
    }
    if (lower.includes("recom") || lower.includes("m\xE9d") || lower.includes("med")) {
      return "Recomendado";
    }
  }
  return "Complementar";
}
function buildPartnerSynergySchema() {
  return {
    type: Type2.OBJECT,
    properties: {
      resumoEstrategico: { type: Type2.STRING },
      etapaSugerida: { type: Type2.STRING },
      recomendacoes: {
        type: Type2.ARRAY,
        items: {
          type: Type2.OBJECT,
          properties: {
            partnerId: { type: Type2.STRING },
            scoreSinergia: { type: Type2.NUMBER },
            prioridade: { type: Type2.STRING },
            justificativa: { type: Type2.STRING },
            momentoIdeal: { type: Type2.STRING },
            proximoPasso: { type: Type2.STRING }
          },
          required: [
            "partnerId",
            "scoreSinergia",
            "prioridade",
            "justificativa",
            "momentoIdeal",
            "proximoPasso"
          ]
        }
      }
    },
    required: ["resumoEstrategico", "etapaSugerida", "recomendacoes"]
  };
}
function normalizeLookupKey(raw) {
  return raw.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}
function parseSynergyScore(raw) {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (typeof raw === "string") {
    const match = raw.trim().match(/^(\d+(?:[.,]\d+)?)/);
    if (match) {
      const parsed = Number(match[1].replace(",", "."));
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return null;
}
function validateAndGroundSynergyResponse(parsed, catalogPartners) {
  const unwrapped = parsed.data && typeof parsed.data === "object" && !Array.isArray(parsed.data) ? parsed.data : parsed.analise && typeof parsed.analise === "object" && !Array.isArray(parsed.analise) ? parsed.analise : parsed.resultado && typeof parsed.resultado === "object" && !Array.isArray(parsed.resultado) ? parsed.resultado : parsed;
  const rawResumo = unwrapped.resumoEstrategico ?? unwrapped.resumo_estrategico ?? unwrapped.resumo;
  const rawEtapa = unwrapped.etapaSugerida ?? unwrapped.etapa_sugerida ?? unwrapped.etapa;
  const rawRecs = unwrapped.recomendacoes ?? unwrapped.recommendations;
  const resumoEstrategico = typeof rawResumo === "string" ? rawResumo.trim().slice(0, 900) : "";
  const etapaSugerida = typeof rawEtapa === "string" ? rawEtapa.trim().slice(0, 180) : "";
  if (!resumoEstrategico || !Array.isArray(rawRecs)) {
    return null;
  }
  const partnerIdByExact = /* @__PURE__ */ new Map();
  const partnerIdByLower = /* @__PURE__ */ new Map();
  const partnerIdByName = /* @__PURE__ */ new Map();
  for (const p of catalogPartners) {
    partnerIdByExact.set(p.id, p.id);
    partnerIdByLower.set(p.id.toLowerCase(), p.id);
    partnerIdByName.set(normalizeLookupKey(p.nome), p.id);
  }
  const seen = /* @__PURE__ */ new Set();
  const grounded = [];
  for (const item of rawRecs) {
    if (!item || typeof item !== "object") continue;
    const rec = item;
    const rawCandidateId = typeof (rec.partnerId ?? rec.partner_id ?? rec.id) === "string" ? String(rec.partnerId ?? rec.partner_id ?? rec.id).trim() : "";
    const rawCandidateName = typeof (rec.nome ?? rec.partnerName ?? rec.parceiro) === "string" ? String(rec.nome ?? rec.partnerName ?? rec.parceiro).trim() : "";
    const resolvedPartnerId = partnerIdByExact.get(rawCandidateId) || partnerIdByLower.get(rawCandidateId.toLowerCase()) || partnerIdByName.get(normalizeLookupKey(rawCandidateId)) || (rawCandidateName ? partnerIdByName.get(normalizeLookupKey(rawCandidateName)) : void 0);
    if (!resolvedPartnerId || seen.has(resolvedPartnerId)) continue;
    const rawScore = parseSynergyScore(rec.scoreSinergia ?? rec.score_sinergia ?? rec.score);
    if (rawScore === null) continue;
    const rawJust = rec.justificativa ?? rec.motivo ?? rec.razao;
    const rawMomento = rec.momentoIdeal ?? rec.momento_ideal;
    const rawProximo = rec.proximoPasso ?? rec.proximo_passo;
    const justificativa = typeof rawJust === "string" ? rawJust.trim().slice(0, 420) : "";
    const momentoIdeal = typeof rawMomento === "string" ? rawMomento.trim().slice(0, 140) : "";
    const proximoPasso = typeof rawProximo === "string" ? rawProximo.trim().slice(0, 220) : "";
    if (!justificativa) continue;
    seen.add(resolvedPartnerId);
    grounded.push({
      partnerId: resolvedPartnerId,
      scoreSinergia: Math.round(Math.min(100, Math.max(0, rawScore))),
      prioridade: normalizePriority(rec.prioridade),
      justificativa,
      momentoIdeal: momentoIdeal || "Imediato",
      proximoPasso: proximoPasso || "Solicitar or\xE7amento inicial"
    });
  }
  if (grounded.length === 0) {
    return null;
  }
  grounded.sort((a, b) => b.scoreSinergia - a.scoreSinergia);
  return {
    resumoEstrategico,
    etapaSugerida: etapaSugerida || "Planejamento e Execu\xE7\xE3o",
    recomendacoes: grounded.slice(0, 6)
  };
}
function detectPartnerBucket(partner) {
  const combined = normalizeLookupKey(`${partner.categoria} ${partner.nome} ${partner.descricaoPublica}`);
  if (/tradut|traducc|jurament/.test(combined)) return "traducao";
  if (/cartor|apostil|notari|haia|haya/.test(combined)) return "cartorio";
  if (/contab|empresa|spa|tribut|sii|invest|fiscal/.test(combined)) return "contabilidade";
  if (/imob|inmob|reloc|alugu|arriend|apartament|morad|viviend|depto/.test(combined)) return "imobiliaria";
  if (/advoc|abog|jurid|legal|direit|derech/.test(combined)) return "juridico";
  if (/segur|saud|salud|isapre|fonasa|medic|plan/.test(combined)) return "saude";
  if (/escol|coleg|univers|educ|idiom|espanhol|espanol/.test(combined)) return "educacao";
  if (/cambi|remess|banco|financ/.test(combined)) return "cambio";
  return "geral";
}
function buildLocalPartnerSynergyAnalysis(profile, partners) {
  const isEs = profile.locale === "es-CL";
  const objNorm = normalizeLookupKey(profile.objetivo);
  const etapaNorm = normalizeLookupKey(profile.etapaAtual);
  const famNorm = normalizeLookupKey(profile.composicaoFamiliar);
  const urgNorm = normalizeLookupKey(profile.urgencia);
  const extrasNorm = normalizeLookupKey(profile.necessidadesExtras || "");
  const isEntrepreneur = /empreend|empres|spa|negoc|invest/.test(objNorm) || /spa|empres|sii|cnpj|rut invest/.test(extrasNorm);
  const isWork = /trabalh|trabaj|contrat|laboral/.test(objNorm);
  const isStudy = /estud|pos|postgrad|univers/.test(objNorm);
  const isRetire = /aposent|jubil|rentist|renda/.test(objNorm);
  const isFamilyRelocation = /reloc|famil|filh|hij|escol|coleg/.test(`${objNorm} ${famNorm} ${extrasNorm}`);
  const hasKids = /filh|hij|menor|escol|coleg/.test(`${famNorm} ${extrasNorm}`);
  const isCouple = /casal|parej|conjuge|conyuge/.test(famNorm);
  const isEarlyBrazil = /brasil|planej|planif|inicial/.test(etapaNorm);
  const isDocsStage = /document|apostil|traduc/.test(etapaNorm);
  const isArrivingSoon = /chegad|llegad|30|90/.test(etapaNorm);
  const isAlreadyInChile = /ja estou no chile|ya estoy en chile|instalac|regulariz/.test(etapaNorm);
  const isUrgent = /imediat|inmediat|30 dias/.test(urgNorm);
  const SHORT_DOMAIN_TERMS = /* @__PURE__ */ new Set(["spa", "sii", "rut", "pdi", "cnj", "pet"]);
  const extraTokens = extrasNorm.split(/[^a-z0-9]+/).filter((tok) => tok.length >= 4 || SHORT_DOMAIN_TERMS.has(tok));
  const scored = partners.map((partner) => {
    const bucket = detectPartnerBucket(partner);
    const partnerText = normalizeLookupKey(
      `${partner.nome} ${partner.categoria} ${partner.pais} ${partner.cidadeRegiao} ${partner.descricaoPublica}`
    );
    const partnerWords = partnerText.split(/[^a-z0-9]+/).filter(Boolean);
    let rawScore = 66 + Math.round((partner.avaliacao - 4) * 4);
    if (isEarlyBrazil || isDocsStage) {
      if (bucket === "traducao" || bucket === "cartorio") rawScore += 14;
      if (bucket === "juridico") rawScore += 10;
      if (bucket === "imobiliaria") rawScore += 6;
    }
    if (isArrivingSoon || isAlreadyInChile) {
      if (bucket === "imobiliaria") rawScore += 18;
      if (bucket === "saude") rawScore += 14;
      if (bucket === "contabilidade") rawScore += 10;
      if (bucket === "juridico") rawScore += 10;
      if (bucket === "traducao") rawScore += 8;
    }
    if (isEntrepreneur) {
      if (bucket === "contabilidade") rawScore += 30;
      if (bucket === "juridico") rawScore += 12;
      if (bucket === "traducao") rawScore += 4;
    }
    if (isWork) {
      if (bucket === "traducao" || bucket === "cartorio") rawScore += 12;
      if (bucket === "imobiliaria") rawScore += 12;
      if (bucket === "saude") rawScore += 10;
    }
    if (isStudy) {
      if (bucket === "educacao") rawScore += 28;
      if (bucket === "traducao" || bucket === "cartorio") rawScore += 12;
      if (bucket === "imobiliaria") rawScore += 10;
    }
    if (isRetire) {
      if (bucket === "traducao" || bucket === "cartorio") rawScore += 14;
      if (bucket === "saude") rawScore += 18;
      if (bucket === "imobiliaria") rawScore += 12;
    }
    if (isFamilyRelocation || hasKids) {
      if (bucket === "educacao") rawScore += hasKids ? 22 : 8;
      if (bucket === "imobiliaria") rawScore += 14;
      if (bucket === "saude") rawScore += 12;
    } else if (isCouple) {
      if (bucket === "imobiliaria") rawScore += 8;
    }
    for (const tok of extraTokens) {
      const matched = tok.length <= 4 ? partnerWords.includes(tok) : partnerWords.some((w) => w.startsWith(tok.slice(0, tok.length - 1)));
      if (matched) {
        rawScore += 7;
      }
    }
    const isBrazilPartner = /brasil/i.test(partner.pais);
    const isChilePartner = /chile/i.test(partner.pais);
    if ((isEarlyBrazil || isDocsStage) && isBrazilPartner) rawScore += 4;
    if ((isArrivingSoon || isAlreadyInChile) && isChilePartner) rawScore += 4;
    return {
      partner,
      bucket,
      rawScore,
      score: Math.min(96, Math.max(65, Math.round(rawScore)))
    };
  });
  scored.sort((a, b) => b.rawScore - a.rawScore || b.partner.avaliacao - a.partner.avaliacao);
  const selected = scored.slice(0, Math.min(4, scored.length));
  const buildBucketTexts = (item, idx) => {
    const { partner, bucket } = item;
    const regionSuffix = partner.cidadeRegiao ? ` (${partner.cidadeRegiao})` : "";
    if (bucket === "traducao") {
      return isEs ? {
        justificativa: `${partner.nome} agiliza traducciones oficiales exigidas por el SERMIG y organismos chilenos para tu objetivo (${profile.objetivo}), evitando rechazos por formato documental.`,
        momentoIdeal: isAlreadyInChile ? "Inmediato para regularizaci\xF3n" : "Antes de cargar el expediente en SERMIG",
        proximoPasso: "Enviar PDFs legibles de tus certificados para cotizaci\xF3n por p\xE1gina y plazo."
      } : {
        justificativa: `${partner.nome} agiliza tradu\xE7\xF5es juramentadas aceitas pelo SERMIG e \xF3rg\xE3os chilenos para o seu objetivo (${profile.objetivo}), evitando exig\xEAncias ou retrabalho documental.`,
        momentoIdeal: isAlreadyInChile ? "Imediato para regulariza\xE7\xE3o" : "Antes do protocolo no SERMIG",
        proximoPasso: "Enviar os PDFs das certid\xF5es para or\xE7amento de prazo e valor por p\xE1gina."
      };
    }
    if (bucket === "cartorio") {
      return isEs ? {
        justificativa: `${partner.nome} facilita la emisi\xF3n actualizada y Apostilla de La Haya en Brasil, etapa cr\xEDtica para mantener la vigencia de antecedentes y actas civiles.`,
        momentoIdeal: "En la etapa documental en Brasil",
        proximoPasso: "Validar la lista de certificados que requieren apostilla f\xEDsica o digital."
      } : {
        justificativa: `${partner.nome} facilita emiss\xF5es atualizadas e Apostila de Haia no Brasil, etapa cr\xEDtica para preservar a validade de certid\xF5es civis e antecedentes criminais.`,
        momentoIdeal: "Na prepara\xE7\xE3o documental no Brasil",
        proximoPasso: "Confirmar quais certid\xF5es precisam de 2\xAA via atualizada antes do apostilamento."
      };
    }
    if (bucket === "contabilidade") {
      return isEs ? {
        justificativa: `${partner.nome}${regionSuffix} ofrece soporte especializado para estructurar SpA, RUT de inversionista y cumplimiento tributario ante el SII alineado a ${profile.objetivo}.`,
        momentoIdeal: isEntrepreneur ? "En paralelo a tu tr\xE1mite migratorio" : "Al iniciar actividades econ\xF3micas en Chile",
        proximoPasso: "Agendar reuni\xF3n inicial para definir giro comercial, capital y r\xE9gimen tributario."
      } : {
        justificativa: `${partner.nome}${regionSuffix} apoia na estrutura\xE7\xE3o societ\xE1ria (SpA), RUT de investidor e enquadramento tribut\xE1rio no SII alinhados ao seu objetivo (${profile.objetivo}).`,
        momentoIdeal: isEntrepreneur ? "Em paralelo ao planejamento do visto" : "Ao estruturar renda ou empresa no Chile",
        proximoPasso: "Agendar alinhamento inicial sobre objeto social, capital e obriga\xE7\xF5es no SII."
      };
    }
    if (bucket === "imobiliaria") {
      return isEs ? {
        justificativa: `${partner.nome}${regionSuffix} reduce el riesgo al arrendar sin historial crediticio local, adaptando barrios y contratos a tu perfil (${profile.composicaoFamiliar}).`,
        momentoIdeal: isAlreadyInChile || isUrgent ? "Inmediato" : "30 a 45 d\xEDas antes del viaje",
        proximoPasso: "Definir comunas prioritarias, presupuesto mensual y requisitos de garant\xEDa."
      } : {
        justificativa: `${partner.nome}${regionSuffix} reduz riscos ao alugar sem hist\xF3rico local no Chile, adequando bairros e garantias ao perfil ${profile.composicaoFamiliar.toLowerCase()}.`,
        momentoIdeal: isAlreadyInChile || isUrgent ? "Imediato" : "30 a 45 dias antes do embarque",
        proximoPasso: "Alinhar bairros desejados, or\xE7amento mensal em CLP/UF e documenta\xE7\xE3o de loca\xE7\xE3o."
      };
    }
    if (bucket === "saude") {
      return isEs ? {
        justificativa: `${partner.nome} cubre la protecci\xF3n m\xE9dica inicial y transici\xF3n al sistema de salud en Chile (Isapre/Fonasa o seguro internacional) para ${profile.composicaoFamiliar}.`,
        momentoIdeal: isAlreadyInChile ? "Durante tu instalaci\xF3n en Chile" : "Antes de emitir pasajes",
        proximoPasso: "Solicitar comparativo de coberturas para el periodo de llegada y residencia."
      } : {
        justificativa: `${partner.nome} garante prote\xE7\xE3o m\xE9dica na chegada e apoio na transi\xE7\xE3o para o sistema de sa\xFAde chileno (Fonasa/Isapre ou seguro internacional) para perfil ${profile.composicaoFamiliar.toLowerCase()}.`,
        momentoIdeal: isAlreadyInChile ? "Durante a instala\xE7\xE3o no Chile" : "Antes do embarque",
        proximoPasso: "Solicitar comparativo de cobertura inicial e car\xEAncias para o seu n\xFAcleo familiar."
      };
    }
    if (bucket === "educacao") {
      return isEs ? {
        justificativa: `${partner.nome}${regionSuffix} acompa\xF1a la inserci\xF3n acad\xE9mica o b\xFAsqueda de colegios y convalidaciones clave para ${profile.composicaoFamiliar}.`,
        momentoIdeal: "60 a 90 d\xEDas antes del inicio del semestre escolar",
        proximoPasso: "Consultar calendario de admisi\xF3n y certificados escolares apostillados requeridos."
      } : {
        justificativa: `${partner.nome}${regionSuffix} apoia na matr\xEDcula escolar/acad\xEAmica e orienta\xE7\xE3o sobre documenta\xE7\xE3o estudantil para ${profile.composicaoFamiliar.toLowerCase()}.`,
        momentoIdeal: "60 a 90 dias antes do per\xEDodo letivo",
        proximoPasso: "Verificar calend\xE1rio de admiss\xE3o e hist\xF3ricos escolares que exigem apostila."
      };
    }
    if (bucket === "juridico") {
      return isEs ? {
        justificativa: `${partner.nome}${regionSuffix} aporta respaldo legal especializado en contratos, poderes o situaciones complejas vinculadas a ${profile.objetivo}.`,
        momentoIdeal: idx === 0 ? "Desde el inicio de tu planificaci\xF3n" : "Al revisar contratos o poderes bilaterales",
        proximoPasso: "Compartir tu escenario para validar si requieres representaci\xF3n o poderes espec\xEDficos."
      } : {
        justificativa: `${partner.nome}${regionSuffix} oferece respaldo jur\xEDdico especializado para contratos, procura\xE7\xF5es ou valida\xE7\xF5es bilaterais ligadas ao objetivo (${profile.objetivo}).`,
        momentoIdeal: idx === 0 ? "Desde o in\xEDcio do planejamento" : "Na revis\xE3o de contratos e procura\xE7\xF5es",
        proximoPasso: "Apresentar seu cen\xE1rio para confirmar necessidade de procura\xE7\xE3o ou revis\xE3o contratual."
      };
    }
    return isEs ? {
      justificativa: `${partner.nome} (${partner.categoria}) complementa tu transici\xF3n a Chile con foco pr\xE1ctico en ${profile.objetivo} y etapa ${profile.etapaAtual}.`,
      momentoIdeal: isUrgent ? "Corto plazo" : "Seg\xFAn avance de tu cronograma",
      proximoPasso: "Solicitar una orientaci\xF3n inicial indicando tu fecha estimada de llegada."
    } : {
      justificativa: `${partner.nome} (${partner.categoria}) complementa sua mudan\xE7a para o Chile com ader\xEAncia ao objetivo (${profile.objetivo}) e \xE0 etapa atual.`,
      momentoIdeal: isUrgent ? "Curto prazo" : "Conforme avan\xE7o do seu cronograma",
      proximoPasso: "Solicitar contato inicial informando seu objetivo e janela prevista de mudan\xE7a."
    };
  };
  const recomendacoes = selected.map((item, idx) => {
    const prioridade = idx === 0 || item.score >= 86 ? "Essencial" : item.score >= 76 ? "Recomendado" : "Complementar";
    const texts = buildBucketTexts(item, idx);
    return {
      partnerId: item.partner.id,
      scoreSinergia: item.score,
      prioridade,
      ...texts
    };
  });
  const etapaSugerida = isAlreadyInChile ? isEs ? "Instalaci\xF3n, vivienda y regularizaci\xF3n en Chile" : "Instala\xE7\xE3o, moradia e regulariza\xE7\xE3o no Chile" : isEntrepreneur ? isEs ? "Documentaci\xF3n base y estructura societaria (SpA)" : "Documenta\xE7\xE3o base e estrutura\xE7\xE3o societ\xE1ria (SpA)" : isDocsStage ? isEs ? "Apostilla, traducciones y protocolo SERMIG" : "Apostilamento, tradu\xE7\xF5es e protocolo SERMIG" : isEs ? "Planificaci\xF3n documental y preparaci\xF3n de llegada" : "Planejamento documental e prepara\xE7\xE3o da chegada";
  const topNames = selected.slice(0, 2).map((s) => s.partner.nome).join(isEs ? " y " : " e ");
  const resumoEstrategico = isEs ? `Para tu perfil (${profile.objetivo} \xB7 ${profile.composicaoFamiliar}) en la etapa "${profile.etapaAtual}", priorizamos ${selected.length} aliados homologados comenzando por ${topNames}, ordenados para evitar retrasos documentales y costos duplicados.` : `Para o seu perfil (${profile.objetivo} \xB7 ${profile.composicaoFamiliar}) na etapa "${profile.etapaAtual}", priorizamos ${selected.length} parceiros homologados come\xE7ando por ${topNames}, na ordem mais segura para evitar retrabalho documental e custos duplicados.`;
  return {
    resumoEstrategico,
    etapaSugerida,
    recomendacoes
  };
}
async function analyzePartnerSynergy(options) {
  const { profile, partners } = options;
  const isEs = profile.locale === "es-CL";
  const isLiveExecution = !options.generateFn;
  const allowLocalFallback = options.allowLocalFallback ?? isLiveExecution;
  const shouldRecordTelemetry = options.recordTelemetry ?? isLiveExecution;
  const silentConsole = !isLiveExecution;
  const traceId = createAiTraceId();
  const startedAtMs = Date.now();
  const sleep = options.sleepFn ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  const rng = options.rngFn ?? Math.random;
  const maxAttemptsPerModel = Math.max(1, Math.min(4, options.maxAttemptsPerModel ?? 2));
  const baseDelayMs = options.baseDelayMs ?? (isLiveExecution ? 600 : 0);
  const model = resolveGeminiModelFromEnv(
    options.model ?? process.env.GEMINI_MODEL_PRIMARY,
    DEFAULT_GEMINI_PRIMARY_MODEL
  );
  const fallbackModel = resolveGeminiModelFromEnv(
    options.fallbackModel ?? process.env.GEMINI_MODEL_FALLBACK,
    DEFAULT_GEMINI_FALLBACK_MODEL
  );
  const timeoutMs = Math.max(2e3, Math.min(45e3, options.timeoutMs ?? 3e4));
  logAiLifecycleEvent({
    traceId,
    route: "/api/ai/parceiros-sinergia",
    phase: "request_start",
    level: "info",
    model,
    detail: `backup=${fallbackModel} timeoutMs=${timeoutMs} maxAttemptsPerModel=${maxAttemptsPerModel}`,
    silentConsole
  });
  const recordOutcome = (outcome, usedModel, attempts, statusCode2, reason) => {
    if (!shouldRecordTelemetry) return;
    recordAiCallOutcome({
      route: "/api/ai/parceiros-sinergia",
      traceId,
      outcome,
      model: usedModel,
      latencyMs: Date.now() - startedAtMs,
      attempts,
      statusCode: statusCode2,
      reason
    });
  };
  const languageDirective = isEs ? "Responde EXCLUSIVAMENTE en espa\xF1ol de Chile (es-CL), tono ejecutivo, claro y pr\xE1ctico." : "Responda EXCLUSIVAMENTE em portugu\xEAs do Brasil (pt-BR), em tom executivo, claro e objetivo.";
  const systemInstruction = [
    "Voc\xEA \xE9 um especialista s\xEAnior em imigra\xE7\xE3o Brasil-Chile e relocation corporativo da D&M Integra Chile.",
    languageDirective,
    "Sua tarefa \xE9 analisar o perfil migrat\xF3rio do cliente e cruzar com a lista de parceiros homologados fornecida em JSON.",
    "REGRAS OBRIGAT\xD3RIAS:",
    '1. Recomende SOMENTE parceiros cujo "partnerId" exista exatamente no array "partners" enviado na entrada. Nunca invente parceiros ou IDs.',
    "2. Selecione at\xE9 4 parceiros com maior sinergia real para o momento e objetivo do cliente, ordenados do maior scoreSinergia (0 a 100) para o menor.",
    '3. O campo "prioridade" deve ser exatamente um destes valores: "Essencial", "Recomendado" ou "Complementar".',
    '4. Justifique de forma personalizada por que cada parceiro ajuda esse perfil espec\xEDfico (ex.: tradu\xE7\xE3o juramentada, apostilamento no Brasil, abertura de empresa no Chile, im\xF3vel, seguro sa\xFAde, assessoria jur\xEDdica), indicando "momentoIdeal" e "proximoPasso" pr\xE1ticos.',
    "5. Nunca invente pre\xE7os, leis n\xE3o citadas ou garantias de aprova\xE7\xE3o de visto."
  ].join("\n");
  const contents = JSON.stringify({
    clientProfile: {
      objetivo: profile.objetivo,
      etapaAtual: profile.etapaAtual,
      composicaoFamiliar: profile.composicaoFamiliar,
      urgencia: profile.urgencia,
      paisAtual: profile.paisAtual || "",
      necessidadesExtras: profile.necessidadesExtras || ""
    },
    partners
  });
  const buildLocalFallbackOutcome = (reason, attemptsSoFar) => {
    const localData = buildLocalPartnerSynergyAnalysis(profile, partners);
    logAiLifecycleEvent({
      traceId,
      route: "/api/ai/parceiros-sinergia",
      phase: "fallback_rules",
      level: "info",
      model: LOCAL_SYNERGY_ENGINE_MODEL,
      tier: "regras",
      latencyMs: Date.now() - startedAtMs,
      statusCode: 200,
      reason,
      silentConsole
    });
    recordOutcome("fallback_rules", LOCAL_SYNERGY_ENGINE_MODEL, attemptsSoFar, 200, reason);
    return {
      ok: true,
      traceId,
      usedFallbackModel: true,
      localFallback: true,
      data: {
        ...localData,
        modeloUsado: LOCAL_SYNERGY_ENGINE_MODEL,
        analisadoEm: (/* @__PURE__ */ new Date()).toISOString(),
        traceId
      }
    };
  };
  const tryAlternativeCloudProviders = async (attemptsSoFar) => {
    if (!isLiveExecution) return null;
    const altProviders = resolveAlternativeAiProvidersFromEnv();
    for (const provider of altProviders) {
      const altStart = Date.now();
      const altResp = await callOpenAiCompatibleProvider({
        provider,
        systemInstruction,
        responseSchema: buildPartnerSynergySchema(),
        contents,
        validateJson: (parsed) => validateAndGroundSynergyResponse(parsed, partners),
        timeoutMs: Math.min(timeoutMs, 18e3)
      });
      if (altResp.ok) {
        logAiLifecycleEvent({
          traceId,
          route: "/api/ai/parceiros-sinergia",
          phase: "attempt_success",
          level: "info",
          model: provider.model,
          tier: "reserva",
          latencyMs: Date.now() - altStart,
          reason: `alt_${provider.id}_ok`,
          silentConsole
        });
        recordOutcome("alt_provider_success", provider.model, attemptsSoFar + 1, 200, `alt_${provider.id}_ok`);
        return {
          ok: true,
          traceId,
          usedFallbackModel: true,
          localFallback: false,
          data: {
            ...altResp.data,
            modeloUsado: provider.model,
            analisadoEm: (/* @__PURE__ */ new Date()).toISOString(),
            traceId
          }
        };
      }
      logAiLifecycleEvent({
        traceId,
        route: "/api/ai/parceiros-sinergia",
        phase: "attempt_error",
        level: "warn",
        model: provider.model,
        tier: "reserva",
        latencyMs: Date.now() - altStart,
        reason: altResp.reason,
        silentConsole
      });
    }
    return null;
  };
  let generateFn = options.generateFn;
  if (!generateFn) {
    const apiKey = normalizeGeminiApiKey(options.apiKey ?? resolveGeminiApiKeyFromEnv());
    if (!apiKey) {
      const altResult = await tryAlternativeCloudProviders(0);
      if (altResult) return altResult;
      if (allowLocalFallback) {
        return buildLocalFallbackOutcome("missing_api_key_local_rules", 0);
      }
      logAiLifecycleEvent({
        traceId,
        route: "/api/ai/parceiros-sinergia",
        phase: "request_failed",
        level: "warn",
        model,
        statusCode: 503,
        reason: "missing_api_key",
        silentConsole
      });
      recordOutcome("error", model, 0, 503, "missing_api_key");
      return {
        ok: false,
        statusCode: 503,
        code: "missing_api_key",
        traceId,
        error: isEs ? "El m\xF3dulo de inteligencia artificial a\xFAn no tiene clave configurada en el servidor. Intenta nuevamente m\xE1s tarde." : "O m\xF3dulo de intelig\xEAncia artificial ainda n\xE3o possui chave configurada no servidor. Tente novamente mais tarde."
      };
    }
    const ai = new GoogleGenAI3({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } }
    });
    generateFn = (args) => ai.models.generateContent({
      model: args.model,
      contents: args.contents,
      config: args.config
    });
  }
  const candidateModels = fallbackModel && fallbackModel !== model ? [model, fallbackModel] : [model];
  let lastClassified = null;
  let totalAttempts = 0;
  for (let idx = 0; idx < candidateModels.length; idx += 1) {
    const activeModel = candidateModels[idx];
    const tier = idx === 0 ? "principal" : "reserva";
    const hasMoreCandidates = idx + 1 < candidateModels.length;
    const isGemini4 = /^gemini-4-/i.test(activeModel);
    const attemptTimeoutMs = hasMoreCandidates && isLiveExecution ? Math.min(timeoutMs, 2e4) : timeoutMs;
    let omitThinkingConfig = false;
    let retriedWithoutThinking = false;
    let malformedRetriesLeft = 1;
    let transientAttempt = 0;
    while (true) {
      totalAttempts += 1;
      const attemptStartedAt = Date.now();
      logAiLifecycleEvent({
        traceId,
        route: "/api/ai/parceiros-sinergia",
        phase: "attempt_start",
        level: "info",
        model: activeModel,
        tier,
        attempt: transientAttempt + 1,
        maxAttempts: maxAttemptsPerModel,
        silentConsole
      });
      const controller = new AbortController();
      let timer;
      let settled = false;
      try {
        const timeoutPromise = new Promise((_resolve, reject) => {
          timer = setTimeout(() => {
            controller.abort();
            reject(new Error(`Timeout after ${attemptTimeoutMs}ms`));
          }, attemptTimeoutMs);
        });
        const callPromise = generateFn({
          model: activeModel,
          contents,
          config: {
            systemInstruction,
            responseMimeType: "application/json",
            responseSchema: buildPartnerSynergySchema(),
            ...isGemini4 && !omitThinkingConfig ? { thinkingConfig: { thinkingLevel: ThinkingLevel3.LOW } } : {},
            abortSignal: controller.signal
          }
        });
        callPromise.catch((lateErr) => {
          if (settled) {
            logAiLifecycleEvent({
              traceId,
              route: "/api/ai/parceiros-sinergia",
              phase: "late_promise_rejection",
              level: "warn",
              model: activeModel,
              tier,
              reason: "late_rejection_after_timeout",
              detail: lateErr,
              silentConsole
            });
          }
        });
        const response = await Promise.race([callPromise, timeoutPromise]);
        settled = true;
        const extracted = extractAndValidateJson(
          response,
          (parsed) => validateAndGroundSynergyResponse(parsed, partners)
        );
        if (!extracted.ok) {
          if (extracted.blocked) {
            logAiLifecycleEvent({
              traceId,
              route: "/api/ai/parceiros-sinergia",
              phase: "request_failed",
              level: "warn",
              model: activeModel,
              tier,
              latencyMs: Date.now() - attemptStartedAt,
              statusCode: 400,
              reason: "response_blocked",
              silentConsole
            });
            recordOutcome("error", activeModel, totalAttempts, 400, "response_blocked");
            return {
              ok: false,
              statusCode: 400,
              code: "response_blocked",
              traceId,
              error: isEs ? "La consulta fue bloqueada por filtros de seguridad. Ajusta la descripci\xF3n e intenta nuevamente." : "A an\xE1lise foi bloqueada pelos filtros de seguran\xE7a. Ajuste a descri\xE7\xE3o e tente novamente."
            };
          }
          if (malformedRetriesLeft > 0) {
            malformedRetriesLeft -= 1;
            logAiLifecycleEvent({
              traceId,
              route: "/api/ai/parceiros-sinergia",
              phase: "malformed_json_retry",
              level: "warn",
              model: activeModel,
              tier,
              latencyMs: Date.now() - attemptStartedAt,
              reason: "malformed_json",
              silentConsole
            });
            continue;
          }
          if (hasMoreCandidates) {
            logAiLifecycleEvent({
              traceId,
              route: "/api/ai/parceiros-sinergia",
              phase: "model_failover",
              level: "warn",
              model: activeModel,
              tier,
              latencyMs: Date.now() - attemptStartedAt,
              reason: "malformed_json",
              detail: `failover_to=${candidateModels[idx + 1]}`,
              silentConsole
            });
            break;
          }
          recordOutcome("error", activeModel, totalAttempts, 502, "invalid_ai_response");
          return {
            ok: false,
            statusCode: 502,
            code: "invalid_ai_response",
            traceId,
            error: isEs ? "La IA devolvi\xF3 una respuesta incompleta. Intenta analizar nuevamente en unos segundos." : "A IA retornou uma resposta incompleta. Tente analisar novamente em alguns segundos."
          };
        }
        logAiLifecycleEvent({
          traceId,
          route: "/api/ai/parceiros-sinergia",
          phase: "attempt_success",
          level: "info",
          model: activeModel,
          tier,
          attempt: transientAttempt + 1,
          maxAttempts: maxAttemptsPerModel,
          latencyMs: Date.now() - attemptStartedAt,
          reason: tier === "principal" ? "ok" : "ok_reserva",
          silentConsole
        });
        recordOutcome(
          tier === "principal" ? "primary_success" : "backup_success",
          activeModel,
          totalAttempts,
          200,
          tier === "principal" ? "ok" : "ok_reserva"
        );
        return {
          ok: true,
          traceId,
          usedFallbackModel: tier === "reserva",
          data: {
            ...extracted.data,
            modeloUsado: activeModel,
            analisadoEm: (/* @__PURE__ */ new Date()).toISOString(),
            traceId
          }
        };
      } catch (err) {
        settled = true;
        const classified2 = classifyGeminiError(err);
        lastClassified = classified2;
        logAiLifecycleEvent({
          traceId,
          route: "/api/ai/parceiros-sinergia",
          phase: "attempt_error",
          level: "error",
          model: activeModel,
          tier,
          attempt: transientAttempt + 1,
          maxAttempts: maxAttemptsPerModel,
          latencyMs: Date.now() - attemptStartedAt,
          statusCode: classified2.statusCode,
          reason: classified2.safeReason,
          detail: redactSensitiveAiText(err, 180),
          silentConsole
        });
        if (isGemini4 && classified2.statusCode === 400 && !retriedWithoutThinking) {
          omitThinkingConfig = true;
          retriedWithoutThinking = true;
          logAiLifecycleEvent({
            traceId,
            route: "/api/ai/parceiros-sinergia",
            phase: "thinking_config_retry",
            level: "warn",
            model: activeModel,
            tier,
            statusCode: 400,
            reason: "retry_without_thinking_config",
            silentConsole
          });
          continue;
        }
        const shouldBackoffSameModel = classified2.retryable && classified2.kind !== "timeout" && transientAttempt + 1 < maxAttemptsPerModel && (!hasMoreCandidates || !classified2.isHighDemand);
        if (shouldBackoffSameModel) {
          transientAttempt += 1;
          const delayMs = computeExponentialBackoffMs({
            attempt: transientAttempt,
            baseDelayMs,
            maxDelayMs: 6e3,
            retryAfterMs: classified2.retryAfterMs,
            rng
          });
          logAiLifecycleEvent({
            traceId,
            route: "/api/ai/parceiros-sinergia",
            phase: "retry_backoff",
            level: "warn",
            model: activeModel,
            tier,
            attempt: transientAttempt + 1,
            maxAttempts: maxAttemptsPerModel,
            delayMs,
            statusCode: classified2.statusCode,
            reason: classified2.safeReason,
            silentConsole
          });
          if (delayMs > 0) {
            await sleep(delayMs);
          }
          continue;
        }
        if ((classified2.retryable || classified2.statusCode === 404 || classified2.statusCode === 400 || isGemini4 && classified2.statusCode === 403) && hasMoreCandidates) {
          logAiLifecycleEvent({
            traceId,
            route: "/api/ai/parceiros-sinergia",
            phase: "model_failover",
            level: "warn",
            model: activeModel,
            tier,
            statusCode: classified2.statusCode,
            reason: classified2.safeReason,
            detail: `failover_to=${candidateModels[idx + 1]}`,
            silentConsole
          });
          break;
        }
        idx = candidateModels.length;
        break;
      } finally {
        if (timer) clearTimeout(timer);
      }
    }
  }
  if (isLiveExecution) {
    const altResult = await tryAlternativeCloudProviders(totalAttempts);
    if (altResult) return altResult;
  }
  if (allowLocalFallback) {
    return buildLocalFallbackOutcome(lastClassified?.safeReason || "cloud_error_local_fallback", totalAttempts);
  }
  const classified = lastClassified || {
    kind: "temporary",
    isHighDemand: false,
    retryable: true,
    safeReason: "transient_unknown"
  };
  const statusCode = classified.kind === "timeout" ? 504 : classified.statusCode === 429 ? 429 : classified.statusCode === 401 || classified.statusCode === 403 ? 502 : classified.statusCode === 400 ? 400 : 502;
  const isAuthError = classified.statusCode === 401 || classified.statusCode === 403 || classified.safeReason === "auth_api_error";
  const errorMessage = isAuthError ? isEs ? "No fue posible autenticar en el servicio de IA. Verifica la clave configurada en el servidor." : "N\xE3o foi poss\xEDvel autenticar no servi\xE7o de IA. Verifique a chave configurada no servidor." : classified.isHighDemand || statusCode === 429 || statusCode === 504 ? isEs ? "El servicio de IA est\xE1 con alta demanda en este momento. Intenta nuevamente en unos segundos." : "O servi\xE7o de IA est\xE1 com alta demanda no momento. Tente novamente em alguns segundos." : isEs ? "No fue posible completar el an\xE1lisis de sinergia con IA en este momento." : "N\xE3o foi poss\xEDvel concluir a an\xE1lise de sinergia com IA no momento.";
  logAiLifecycleEvent({
    traceId,
    route: "/api/ai/parceiros-sinergia",
    phase: "request_failed",
    level: "error",
    model: candidateModels[candidateModels.length - 1],
    latencyMs: Date.now() - startedAtMs,
    statusCode: classified.statusCode ?? statusCode,
    reason: classified.safeReason,
    silentConsole
  });
  recordOutcome(
    "error",
    candidateModels[candidateModels.length - 1],
    totalAttempts,
    classified.statusCode ?? statusCode,
    classified.safeReason
  );
  return {
    ok: false,
    statusCode,
    code: classified.safeReason,
    traceId,
    error: errorMessage
  };
}

// server/faqLegalService.ts
import { GoogleGenAI as GoogleGenAI4, ThinkingLevel as ThinkingLevel4, Type as Type3 } from "@google/genai";
var LOCAL_FAQ_ENGINE_MODEL = "motor-local-gratuito";
function sanitizeFaqLegalInput(body) {
  const locale = body.locale === "es-CL" ? "es-CL" : "pt-BR";
  const rawQuestion = typeof body.question === "string" ? body.question.trim().replace(/\s+/g, " ") : "";
  if (rawQuestion.length < 4) {
    return {
      ok: false,
      error: locale === "es-CL" ? "Escribe una pregunta de al menos 4 caracteres para consultar la Base Legal." : "Digite uma d\xFAvida com pelo menos 4 caracteres para consultar a Base Legal."
    };
  }
  const question = rawQuestion.slice(0, 420);
  const rawSources = Array.isArray(body.legalSources) ? body.legalSources : [];
  const seenSourceIds = /* @__PURE__ */ new Set();
  const legalSources = [];
  for (const item of rawSources.slice(0, 32)) {
    if (!item || typeof item !== "object") continue;
    const rec = item;
    const id = typeof rec.id === "string" ? rec.id.trim().slice(0, 128) : "";
    const titulo = typeof rec.titulo === "string" ? rec.titulo.trim().slice(0, 260) : "";
    if (!id || !titulo || seenSourceIds.has(id)) continue;
    seenSourceIds.add(id);
    const statusVigencia = typeof rec.statusVigencia === "string" ? rec.statusVigencia.trim().slice(0, 40) : "Vigente";
    if (statusVigencia === "Revogada") continue;
    const resumoRaw = typeof rec.explicacaoCliente === "string" && rec.explicacaoCliente.trim() || typeof rec.resumoPortugues === "string" && rec.resumoPortugues.trim() || typeof rec.resumo === "string" && rec.resumo.trim() || "";
    legalSources.push({
      id,
      titulo,
      tipo: typeof rec.tipo === "string" ? rec.tipo.trim().slice(0, 60) : "Norma",
      pais: typeof rec.pais === "string" ? rec.pais.trim().slice(0, 40) : "Chile",
      numeroAno: typeof rec.numeroAno === "string" ? rec.numeroAno.trim().slice(0, 100) : "",
      orgaoEmissor: typeof rec.orgaoEmissor === "string" ? rec.orgaoEmissor.trim().slice(0, 160) : "SERMIG",
      artigos: typeof rec.artigos === "string" ? rec.artigos.trim().slice(0, 260) : void 0,
      resumo: resumoRaw.slice(0, 900),
      versao: typeof rec.versao === "string" ? rec.versao.trim().slice(0, 40) : void 0,
      statusVigencia,
      ultimaVerificacao: typeof rec.ultimaVerificacao === "string" ? rec.ultimaVerificacao.trim().slice(0, 40) : void 0,
      linkOficial: typeof rec.linkOficial === "string" ? rec.linkOficial.trim().slice(0, 400) : void 0
    });
  }
  const rawVisas = Array.isArray(body.visaCategories) ? body.visaCategories : [];
  const seenVisaCodes = /* @__PURE__ */ new Set();
  const visaCategories = [];
  for (const item of rawVisas.slice(0, 24)) {
    if (!item || typeof item !== "object") continue;
    const rec = item;
    if (rec.ativo === false) continue;
    const codigo = typeof rec.codigo === "string" ? rec.codigo.trim().slice(0, 24) : "";
    const nomePortugues = typeof rec.nomePortugues === "string" ? rec.nomePortugues.trim().slice(0, 180) : "";
    if (!codigo || !nomePortugues || seenVisaCodes.has(codigo)) continue;
    seenVisaCodes.add(codigo);
    visaCategories.push({
      codigo,
      nomePortugues,
      nomeEspanhol: typeof rec.nomeEspanhol === "string" ? rec.nomeEspanhol.trim().slice(0, 180) : nomePortugues,
      permiteDentroChile: typeof rec.permiteDentroChile === "string" ? rec.permiteDentroChile.trim().slice(0, 30) : "Condicional",
      vigenciaMeses: typeof rec.vigenciaMeses === "number" && Number.isFinite(rec.vigenciaMeses) ? rec.vigenciaMeses : 24,
      levaDefinitiva: Boolean(rec.levaDefinitiva),
      permiteTrabalhar: Boolean(rec.permiteTrabalhar),
      exigeRenda: Boolean(rec.exigeRenda),
      ultimaVerificacao: typeof rec.ultimaVerificacao === "string" ? rec.ultimaVerificacao.trim().slice(0, 40) : void 0
    });
  }
  if (legalSources.length === 0 && visaCategories.length === 0) {
    return {
      ok: false,
      error: locale === "es-CL" ? "La Base Legal interna a\xFAn no est\xE1 cargada para responder consultas." : "A Base Legal interna ainda n\xE3o est\xE1 carregada para responder d\xFAvidas."
    };
  }
  const ultimaRevisaoNormativa = typeof body.ultimaRevisaoNormativa === "string" ? body.ultimaRevisaoNormativa.trim().slice(0, 40) : void 0;
  return {
    ok: true,
    input: {
      question,
      locale,
      legalSources,
      visaCategories,
      ultimaRevisaoNormativa
    }
  };
}
function buildFaqLegalSchema() {
  return {
    type: Type3.OBJECT,
    properties: {
      resposta: { type: Type3.STRING },
      cobertura: { type: Type3.STRING },
      citedSourceIds: {
        type: Type3.ARRAY,
        items: { type: Type3.STRING }
      },
      citedVisaCodes: {
        type: Type3.ARRAY,
        items: { type: Type3.STRING }
      },
      alertaImportante: { type: Type3.STRING },
      proximoPassoSugerido: { type: Type3.STRING }
    },
    required: ["resposta", "cobertura", "citedSourceIds", "citedVisaCodes", "proximoPassoSugerido"]
  };
}
function normalizeCoverage(raw) {
  if (typeof raw === "string") {
    const clean = raw.trim().toLowerCase();
    if (clean === "coberto" || clean === "covered") return "coberto";
    if (clean === "parcial" || clean === "partial") return "parcial";
    if (clean === "fora_da_base" || clean.includes("fora") || clean.includes("fuera")) return "fora_da_base";
  }
  return "parcial";
}
function normalizeNextStep(raw) {
  if (typeof raw === "string") {
    const clean = raw.trim().toLowerCase();
    if (clean === "diagnostico") return "diagnostico";
    if (clean === "atendimento") return "atendimento";
    if (clean === "leitura") return "leitura";
  }
  return "diagnostico";
}
function resolveLatestLegalBaseDate(sources, visas, fallbackDate) {
  const candidates = [];
  if (fallbackDate && /^\d{4}-\d{2}-\d{2}/.test(fallbackDate)) {
    candidates.push(fallbackDate.slice(0, 10));
  }
  for (const src of sources) {
    if (src.ultimaVerificacao && /^\d{4}-\d{2}-\d{2}/.test(src.ultimaVerificacao)) {
      candidates.push(src.ultimaVerificacao.slice(0, 10));
    }
  }
  for (const visa of visas) {
    if (visa.ultimaVerificacao && /^\d{4}-\d{2}-\d{2}/.test(visa.ultimaVerificacao)) {
      candidates.push(visa.ultimaVerificacao.slice(0, 10));
    }
  }
  if (candidates.length === 0) {
    return (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  }
  candidates.sort((a, b) => b.localeCompare(a));
  return candidates[0];
}
function normalizeMatchKey(value) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
function unwrapFaqEnvelope(raw) {
  if (typeof raw.resposta === "string") return raw;
  for (const key of ["data", "resultado", "faq", "result"]) {
    const nested = raw[key];
    if (nested && typeof nested === "object" && !Array.isArray(nested)) {
      return nested;
    }
  }
  return raw;
}
function validateAndGroundFaqResponse(rawParsed, input) {
  const parsed = unwrapFaqEnvelope(rawParsed);
  const resposta = typeof parsed.resposta === "string" ? parsed.resposta.trim().slice(0, 1800) : "";
  if (!resposta) {
    return null;
  }
  const sourceMap = new Map(input.legalSources.map((s) => [s.id, s]));
  const sourceByLowerId = new Map(input.legalSources.map((s) => [s.id.toLowerCase(), s]));
  const sourceByNumeroOrTitle = /* @__PURE__ */ new Map();
  for (const s of input.legalSources) {
    if (s.numeroAno) {
      sourceByNumeroOrTitle.set(normalizeMatchKey(s.numeroAno), s);
    }
    sourceByNumeroOrTitle.set(normalizeMatchKey(s.titulo), s);
  }
  const visaMap = new Map(input.visaCategories.map((v) => [v.codigo, v]));
  const visaByLowerCode = new Map(input.visaCategories.map((v) => [v.codigo.toLowerCase(), v]));
  const visaByName = /* @__PURE__ */ new Map();
  for (const v of input.visaCategories) {
    visaByName.set(normalizeMatchKey(v.nomePortugues), v);
    if (v.nomeEspanhol) {
      visaByName.set(normalizeMatchKey(v.nomeEspanhol), v);
    }
  }
  const rawCitedIds = Array.isArray(parsed.citedSourceIds) ? parsed.citedSourceIds : Array.isArray(parsed.cited_source_ids) ? parsed.cited_source_ids : [];
  const seenIds = /* @__PURE__ */ new Set();
  const normasCitadas = [];
  for (const rawId of rawCitedIds) {
    if (typeof rawId !== "string") continue;
    const cleanId = rawId.trim();
    if (!cleanId) continue;
    const src = sourceMap.get(cleanId) ?? sourceByLowerId.get(cleanId.toLowerCase()) ?? sourceByNumeroOrTitle.get(normalizeMatchKey(cleanId));
    if (!src || seenIds.has(src.id)) continue;
    seenIds.add(src.id);
    normasCitadas.push({
      id: src.id,
      titulo: src.titulo,
      numeroAno: src.numeroAno || src.tipo,
      orgaoEmissor: src.orgaoEmissor,
      ultimaVerificacao: src.ultimaVerificacao || input.ultimaRevisaoNormativa || "Vigente",
      statusVigencia: src.statusVigencia,
      linkOficial: src.linkOficial
    });
    if (normasCitadas.length >= 4) break;
  }
  const rawVisaCodes = Array.isArray(parsed.citedVisaCodes) ? parsed.citedVisaCodes : Array.isArray(parsed.cited_visa_codes) ? parsed.cited_visa_codes : [];
  const seenVisaCodes = /* @__PURE__ */ new Set();
  const subcategoriasRelacionadas = [];
  for (const rawCode of rawVisaCodes) {
    if (typeof rawCode !== "string") continue;
    const cleanCode = rawCode.trim();
    if (!cleanCode) continue;
    const visa = visaMap.get(cleanCode) ?? visaByLowerCode.get(cleanCode.toLowerCase()) ?? visaByName.get(normalizeMatchKey(cleanCode));
    if (!visa || seenVisaCodes.has(visa.codigo)) continue;
    seenVisaCodes.add(visa.codigo);
    const label = input.locale === "es-CL" ? visa.nomeEspanhol : visa.nomePortugues;
    subcategoriasRelacionadas.push(`${visa.codigo} \u2014 ${label}`);
    if (subcategoriasRelacionadas.length >= 4) break;
  }
  let cobertura = normalizeCoverage(parsed.cobertura);
  if (cobertura === "coberto" && normasCitadas.length === 0 && subcategoriasRelacionadas.length === 0) {
    cobertura = "parcial";
  }
  const rawAlert = parsed.alertaImportante ?? parsed.alerta_importante;
  const alertaImportante = typeof rawAlert === "string" && rawAlert.trim() ? rawAlert.trim().slice(0, 320) : void 0;
  return {
    resposta,
    cobertura,
    normasCitadas,
    subcategoriasRelacionadas,
    alertaImportante,
    proximoPassoSugerido: normalizeNextStep(
      parsed.proximoPassoSugerido ?? parsed.proximo_passo_sugerido
    ),
    dataBaseLegal: resolveLatestLegalBaseDate(
      input.legalSources,
      input.visaCategories,
      input.ultimaRevisaoNormativa
    )
  };
}
var FAQ_STOPWORDS = /* @__PURE__ */ new Set([
  "a",
  "o",
  "os",
  "as",
  "um",
  "uma",
  "uns",
  "umas",
  "de",
  "da",
  "do",
  "das",
  "dos",
  "em",
  "no",
  "na",
  "nos",
  "nas",
  "para",
  "pra",
  "por",
  "com",
  "sem",
  "que",
  "qual",
  "quais",
  "como",
  "quando",
  "onde",
  "posso",
  "pode",
  "podem",
  "preciso",
  "precisa",
  "precisam",
  "meu",
  "minha",
  "meus",
  "minhas",
  "seu",
  "sua",
  "seus",
  "suas",
  "eu",
  "voce",
  "nos",
  "eles",
  "elas",
  "esta",
  "estar",
  "estou",
  "estando",
  "ja",
  "se",
  "ou",
  "e",
  "ao",
  "aos",
  "ter",
  "tenho",
  "tem",
  "fazer",
  "pedir",
  "solicitar",
  "el",
  "la",
  "los",
  "las",
  "un",
  "una",
  "unos",
  "unas",
  "del",
  "al",
  "en",
  "con",
  "sin",
  "por",
  "para",
  "que",
  "cual",
  "cuales",
  "como",
  "cuando",
  "donde",
  "puedo",
  "puede",
  "pueden",
  "necesito",
  "necesita",
  "mi",
  "mis",
  "tu",
  "tus",
  "yo",
  "soy",
  "estoy",
  "esta",
  "estan",
  "ya",
  "si",
  "o",
  "y",
  "tener",
  "hacer",
  "visto",
  "visa",
  "chile",
  "brasileiro",
  "brasileiros",
  "brasileno",
  "brasilenos",
  "brasil"
]);
var FAQ_DOMAIN_TOPICS = [
  {
    id: "mercosul",
    triggers: ["mercosul", "mercosur", "acordo", "acuerdo", "177"],
    boostTerms: ["mercosul", "mercosur", "177", "acordo", "acuerdo", "residencia"]
  },
  {
    id: "turista_dentro_chile",
    triggers: ["turista", "dentro", "fronteira", "frontera", "transitoria", "permanencia", "entrar", "consulado", "fora", "fuera"],
    boostTerms: ["fora", "fuera", "dentro", "transitoria", "turista", "21325", "21 325", "177", "consulado", "plataforma"]
  },
  {
    id: "definitiva_prazo",
    triggers: ["definitiva", "permanente", "24", "meses", "tempo", "dura", "duracao", "duracion", "prazo", "plazo", "renovacao", "prorroga", "vigencia", "cuanto", "quanto"],
    boostTerms: ["definitiva", "permanente", "temporal", "24", "prorroga", "renovacao", "vigencia", "21325", "21 325"]
  },
  {
    id: "apostila_docs",
    triggers: ["apostila", "apostilla", "haia", "haya", "antecedentes", "policia", "federal", "certidao", "certificado", "traducao", "traduccion", "juramentada", "documento", "documentos", "60", "passaporte", "pasaporte"],
    boostTerms: ["apostila", "apostilla", "haia", "haya", "antecedentes", "certidao", "traducao", "documento", "cnj", "policia"]
  },
  {
    id: "trabalho_nomade",
    triggers: ["trabalho", "trabalhar", "trabajar", "trabajo", "emprego", "empleo", "contrato", "autonomo", "freelancer", "nomade", "nomada", "digital", "remoto", "empresa", "empreender", "emprender", "spa", "investidor", "inversionista"],
    boostTerms: ["trabalho", "trabajo", "laboral", "remunerada", "atividade", "licita", "autonomo", "empreender", "inversion", "mercosul"]
  },
  {
    id: "familia",
    triggers: ["familia", "conjuge", "conyuge", "esposa", "marido", "casamento", "matrimonio", "filho", "filhos", "hijo", "hijos", "menor", "menores", "reunificacao", "reunificacion", "dependente", "dependiente", "uniao", "estavel"],
    boostTerms: ["familia", "reunificacao", "reunificacion", "vinculo", "dependente", "conjuge", "filho"]
  },
  {
    id: "estudo",
    triggers: ["estudo", "estudar", "estudios", "estudiar", "estudante", "estudiante", "universidade", "universidad", "faculdade", "pos", "postgrado", "mestrado", "doutorado", "graduacao"],
    boostTerms: ["estudante", "estudiante", "estudo", "estudios", "educacao", "academico"]
  },
  {
    id: "renda_aposentado",
    triggers: ["renda", "rentista", "aposentado", "aposentadoria", "jubilado", "jubilacion", "passiva", "pasiva", "financeiro", "salario", "comprovar"],
    boostTerms: ["renda", "rentista", "aposentado", "jubilado", "subsistencia", "financeira"]
  },
  {
    id: "rut_pos_chegada",
    triggers: ["rut", "run", "cedula", "carnet", "estampado", "pdi", "registro", "civil", "sermig", "clave", "unica", "multa", "irregular"],
    boostTerms: ["rut", "cedula", "estampado", "pdi", "registro", "civil", "sermig", "multa", "sancion"]
  }
];
function tokenizeFaqText(raw) {
  return normalizeMatchKey(raw).split(/\s+/).filter((token) => token.length >= 2 && !FAQ_STOPWORDS.has(token));
}
function tokenMatches(needle, haystack) {
  const words = haystack.split(" ");
  const needleWords = needle.split(" ");
  if (needleWords.length > 1) {
    return ` ${haystack} `.includes(` ${needle} `);
  }
  if (needle.length <= 4) {
    return words.includes(needle);
  }
  const stem = needle.length >= 6 ? needle.slice(0, needle.length - 1) : needle;
  return words.some((w) => w === needle || w.startsWith(needle) || stem.length >= 5 && w.startsWith(stem));
}
function buildLocalFaqLegalAnswer(input) {
  const isEs = input.locale === "es-CL";
  const normalizedQ = normalizeMatchKey(input.question);
  const qTokens = tokenizeFaqText(input.question);
  const activeTopics = /* @__PURE__ */ new Set();
  const expandedTerms = new Set(qTokens);
  for (const topic of FAQ_DOMAIN_TOPICS) {
    if (topic.triggers.some((trig) => tokenMatches(trig, normalizedQ))) {
      activeTopics.add(topic.id);
      for (const b of topic.boostTerms) {
        expandedTerms.add(b);
      }
    }
  }
  const scoredSources = input.legalSources.map((src) => {
    const titleNorm = normalizeMatchKey(`${src.titulo} ${src.numeroAno} ${src.artigos || ""}`);
    const bodyNorm = normalizeMatchKey(`${src.resumo} ${src.orgaoEmissor} ${src.tipo} ${src.pais}`);
    const fullNorm = `${titleNorm} ${bodyNorm}`;
    let score = 0;
    for (const tok of qTokens) {
      if (tokenMatches(tok, titleNorm)) score += 6;
      else if (tokenMatches(tok, bodyNorm)) score += 3;
    }
    for (const term of expandedTerms) {
      if (qTokens.includes(term)) continue;
      if (tokenMatches(term, titleNorm)) score += 3;
      else if (tokenMatches(term, bodyNorm)) score += 1.5;
    }
    if (activeTopics.has("mercosul") && /mercosul|mercosur|177/.test(fullNorm)) score += 8;
    if (activeTopics.has("turista_dentro_chile") && /fora do chile|fuera de chile|21 325|21325|177|transitoria/.test(fullNorm)) score += 6;
    if (activeTopics.has("apostila_docs") && /apostil|haia|haya|antecedente|traduc|cnj/.test(fullNorm)) score += 8;
    if (activeTopics.has("definitiva_prazo") && /definitiv|permanen|24|prorroga|temporal/.test(fullNorm)) score += 6;
    if (activeTopics.has("rut_pos_chegada") && /rut|cedula|pdi|estampado|registro civil|sermig/.test(fullNorm)) score += 6;
    return { src, score };
  }).filter((entry) => entry.score > 0).sort((a, b) => b.score - a.score);
  const scoredVisas = input.visaCategories.map((visa) => {
    const nameNorm = normalizeMatchKey(`${visa.codigo} ${visa.nomePortugues} ${visa.nomeEspanhol}`);
    let score = 0;
    for (const tok of qTokens) {
      if (tokenMatches(tok, nameNorm)) score += 7;
    }
    for (const term of expandedTerms) {
      if (qTokens.includes(term)) continue;
      if (tokenMatches(term, nameNorm)) score += 2.5;
    }
    if (activeTopics.has("mercosul") && /mercosul|mercosur/.test(nameNorm)) score += 10;
    if (activeTopics.has("trabalho_nomade") && visa.permiteTrabalhar) score += 3;
    if (activeTopics.has("trabalho_nomade") && /trabalh|laboral|nomad|autonom|atividades|actividades|empreend|invest/.test(nameNorm)) score += 7;
    if (activeTopics.has("estudo") && /estud/.test(nameNorm)) score += 10;
    if (activeTopics.has("familia") && /famil|reunif|vincul/.test(nameNorm)) score += 10;
    if (activeTopics.has("renda_aposentado") && (visa.exigeRenda || /aposent|jubil|rentist|renda/.test(nameNorm))) score += 8;
    if (activeTopics.has("definitiva_prazo") && visa.levaDefinitiva) score += 2;
    if (activeTopics.has("turista_dentro_chile") && visa.permiteDentroChile) score += 2;
    return { visa, score };
  }).filter((entry) => entry.score > 0).sort((a, b) => b.score - a.score);
  const topSources = scoredSources.slice(0, 3).map((e) => e.src);
  const topVisas = scoredVisas.slice(0, 3).map((e) => e.visa);
  const bestScore = Math.max(scoredSources[0]?.score ?? 0, scoredVisas[0]?.score ?? 0);
  const normasCitadas = topSources.map((src) => ({
    id: src.id,
    titulo: src.titulo,
    numeroAno: src.numeroAno || src.tipo,
    orgaoEmissor: src.orgaoEmissor,
    ultimaVerificacao: src.ultimaVerificacao || input.ultimaRevisaoNormativa || "Vigente",
    statusVigencia: src.statusVigencia,
    linkOficial: src.linkOficial
  }));
  const subcategoriasRelacionadas = topVisas.map((visa) => {
    const label = isEs ? visa.nomeEspanhol : visa.nomePortugues;
    return `${visa.codigo} \u2014 ${label}`;
  });
  const dataBaseLegal = resolveLatestLegalBaseDate(
    input.legalSources,
    input.visaCategories,
    input.ultimaRevisaoNormativa
  );
  if (topSources.length === 0 && topVisas.length === 0) {
    return {
      resposta: isEs ? "Este tema espec\xEDfico no figura de manera directa en las normas resumidas de nuestra Base Legal interna actual. Para evitar interpretaciones imprecisas, te recomendamos realizar el Diagn\xF3stico Gratuito o validar tu situaci\xF3n directamente con nuestro equipo consultor." : "Este tema espec\xEDfico n\xE3o consta de forma direta nas normas resumidas da nossa Base Legal interna atual. Para evitar interpreta\xE7\xF5es imprecisas, recomendamos realizar o Diagn\xF3stico Gratuito ou validar sua situa\xE7\xE3o diretamente com nossa equipe consultora.",
      cobertura: "fora_da_base",
      normasCitadas: [],
      subcategoriasRelacionadas: [],
      alertaImportante: isEs ? "Las reglas del SERMIG pueden variar seg\xFAn historial migratorio, plazos vigentes y subcategor\xEDa aplicable." : "As exig\xEAncias do SERMIG podem variar conforme hist\xF3rico migrat\xF3rio, prazos vigentes e subcategoria aplic\xE1vel.",
      proximoPassoSugerido: "atendimento",
      dataBaseLegal
    };
  }
  const sentences = [];
  const primarySrc = topSources[0];
  if (primarySrc) {
    const refLabel = primarySrc.numeroAno ? `${primarySrc.titulo} (${primarySrc.numeroAno})` : primarySrc.titulo;
    const cleanResumo = primarySrc.resumo.trim().replace(/\s+/g, " ");
    if (cleanResumo) {
      const normalizedResumo = /[.!?]$/.test(cleanResumo) ? cleanResumo : `${cleanResumo}.`;
      sentences.push(
        isEs ? `Seg\xFAn nuestra Base Legal interna (${refLabel}): ${normalizedResumo}` : `Conforme nossa Base Legal interna (${refLabel}): ${normalizedResumo}`
      );
    } else {
      sentences.push(
        isEs ? `La referencia aplicable en nuestra Base Legal es ${refLabel}, emitida por ${primarySrc.orgaoEmissor}.` : `A refer\xEAncia aplic\xE1vel em nossa Base Legal \xE9 ${refLabel}, emitida por ${primarySrc.orgaoEmissor}.`
      );
    }
  }
  if (topSources.length > 1 && scoredSources[1].score >= 6) {
    const secondSrc = topSources[1];
    const secondResumo = secondSrc.resumo.trim().replace(/\s+/g, " ");
    if (secondResumo) {
      const ref2 = secondSrc.numeroAno ? `${secondSrc.titulo} (${secondSrc.numeroAno})` : secondSrc.titulo;
      const truncated = secondResumo.length > 220 ? `${secondResumo.slice(0, 217).trim()}...` : secondResumo;
      sentences.push(
        isEs ? `De forma complementaria, ${ref2} se\xF1ala: ${truncated}` : `De forma complementar, ${ref2} estabelece: ${truncated}`
      );
    }
  }
  const primaryVisa = topVisas[0];
  if (primaryVisa) {
    const visaName = isEs ? primaryVisa.nomeEspanhol : primaryVisa.nomePortugues;
    const insideNorm = normalizeMatchKey(primaryVisa.permiteDentroChile);
    const allowsInsideText = insideNorm === "nao" || insideNorm === "no" ? isEs ? "requiere solicitud inicial fuera de Chile (plataforma SERMIG)" : "exige protocolo inicial fora do Chile (plataforma SERMIG)" : insideNorm === "sim" || insideNorm === "si" ? isEs ? "admite solicitud dentro de Chile seg\xFAn requisitos vigentes" : "admite pedido dentro do Chile conforme requisitos vigentes" : isEs ? "depende de excepciones o condiciones espec\xEDficas para tramitar dentro de Chile" : "depende de exce\xE7\xF5es ou condi\xE7\xF5es espec\xEDficas para protocolo dentro do Chile";
    const workText = primaryVisa.permiteTrabalhar ? isEs ? "permite realizar actividades remuneradas" : "permite exercer atividade remunerada" : isEs ? "no habilita trabajo remunerado por defecto" : "n\xE3o habilita trabalho remunerado por padr\xE3o";
    const definitivaText = primaryVisa.levaDefinitiva ? isEs ? "habilita postular a Residencia Definitiva cumpliendo el plazo legal" : "permite evoluir para Resid\xEAncia Definitiva cumprido o prazo legal" : isEs ? "no conduce directamente a Residencia Definitiva" : "n\xE3o conduz diretamente \xE0 Resid\xEAncia Definitiva";
    const incomeText = primaryVisa.exigeRenda ? isEs ? " y exige acreditaci\xF3n de ingresos o sustento econ\xF3mico" : " e exige comprova\xE7\xE3o de renda ou sustento econ\xF4mico" : "";
    sentences.push(
      isEs ? `En la subcategor\xEDa ${visaName} (${primaryVisa.codigo}): vigencia referencial de ${primaryVisa.vigenciaMeses} meses, ${allowsInsideText}, ${workText} y ${definitivaText}${incomeText}.` : `Na subcategoria ${visaName} (${primaryVisa.codigo}): vig\xEAncia referencial de ${primaryVisa.vigenciaMeses} meses, ${allowsInsideText}, ${workText} e ${definitivaText}${incomeText}.`
    );
  }
  let alertaImportante;
  if (activeTopics.has("turista_dentro_chile") && primaryVisa && /^n[aã]o|^no/i.test(primaryVisa.permiteDentroChile)) {
    alertaImportante = isEs ? "Atenci\xF3n: ingresar como turista sin validar la regla de solicitud fuera de Chile puede obligarte a salir del pa\xEDs para iniciar el tr\xE1mite. Confirma tu ruta antes de viajar." : "Aten\xE7\xE3o: entrar como turista sem validar a regra de pedido fora do Chile pode exigir sa\xEDda do pa\xEDs para protocolar a resid\xEAncia. Confirme sua rota antes de viajar.";
  } else if (activeTopics.has("apostila_docs")) {
    alertaImportante = isEs ? "Recuerda verificar la vigencia de los antecedentes (frecuentemente 60 d\xEDas corridos desde la emisi\xF3n) antes de apostillar o protocolar en el SERMIG." : "Lembre-se de respeitar a janela de validade dos antecedentes criminais (em regra 60 dias da emiss\xE3o) antes de apostilar e protocolar no SERMIG.";
  } else {
    alertaImportante = isEs ? "Orientaci\xF3n generada sobre nuestra Base Legal interna verificada (SERMIG/BCN). La aprobaci\xF3n final depende siempre del an\xE1lisis oficial del SERMIG." : "Orienta\xE7\xE3o gerada sobre a nossa Base Legal interna verificada (SERMIG/BCN). A aprova\xE7\xE3o final depende sempre da an\xE1lise oficial do SERMIG.";
  }
  const cobertura = bestScore >= 7 ? "coberto" : "parcial";
  const proximoPassoSugerido = activeTopics.has("rut_pos_chegada") && /multa|irregular/.test(normalizedQ) ? "atendimento" : cobertura === "coberto" ? "diagnostico" : "atendimento";
  return {
    resposta: sentences.join("\n\n"),
    cobertura,
    normasCitadas,
    subcategoriasRelacionadas,
    alertaImportante,
    proximoPassoSugerido,
    dataBaseLegal
  };
}
async function answerFaqFromLegalBase(options) {
  const { input } = options;
  const isEs = input.locale === "es-CL";
  const isLiveExecution = !options.generateFn;
  const allowLocalFallback = options.allowLocalFallback ?? isLiveExecution;
  const shouldRecordTelemetry = options.recordTelemetry ?? isLiveExecution;
  const silentConsole = !isLiveExecution;
  const traceId = createAiTraceId();
  const startedAtMs = Date.now();
  const sleep = options.sleepFn ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  const rng = options.rngFn ?? Math.random;
  const maxAttemptsPerModel = Math.max(1, Math.min(4, options.maxAttemptsPerModel ?? 2));
  const baseDelayMs = options.baseDelayMs ?? (isLiveExecution ? 600 : 0);
  const model = resolveGeminiModelFromEnv(
    options.model ?? process.env.GEMINI_MODEL_PRIMARY,
    DEFAULT_GEMINI_PRIMARY_MODEL
  );
  const timeoutMs = Math.max(2e3, Math.min(5e4, options.timeoutMs ?? 3e4));
  const fallbackModel = resolveGeminiModelFromEnv(
    options.fallbackModel ?? process.env.GEMINI_MODEL_FALLBACK,
    DEFAULT_GEMINI_FALLBACK_MODEL
  );
  logAiLifecycleEvent({
    traceId,
    route: "/api/ai/faq",
    phase: "request_start",
    level: "info",
    model,
    detail: `backup=${fallbackModel} timeoutMs=${timeoutMs} maxAttemptsPerModel=${maxAttemptsPerModel}`,
    silentConsole
  });
  const recordOutcome = (outcome, usedModel, attempts, statusCode2, reason) => {
    if (!shouldRecordTelemetry) return;
    recordAiCallOutcome({
      route: "/api/ai/faq",
      traceId,
      outcome,
      model: usedModel,
      latencyMs: Date.now() - startedAtMs,
      attempts,
      statusCode: statusCode2,
      reason
    });
  };
  const languageDirective = isEs ? "Responde EXCLUSIVAMENTE en espa\xF1ol de Chile (es-CL), de forma clara, ejecutiva y directa." : "Responda EXCLUSIVAMENTE em portugu\xEAs do Brasil (pt-BR), em linguagem clara, executiva e direta.";
  const systemInstruction = [
    "Voc\xEA \xE9 o Assistente Jur\xEDdico-Informativo da D&M Integra Chile respons\xE1vel pelo FAQ Inteligente da p\xE1gina inicial.",
    languageDirective,
    "MODO ESTRITO \u2014 BASE LEGAL INTERNA EXCLUSIVA:",
    '1. Responda APENAS utilizando as normas em "legalSources" e subcategorias em "visaCategories" enviadas no JSON de entrada. \xC9 PROIBIDO usar conhecimento externo, suposi\xE7\xF5es ou citar leis/valores que n\xE3o constem no JSON recebido.',
    '2. Cite no array "citedSourceIds" somente os IDs exatos presentes em "legalSources" usados na resposta.',
    '3. Cite no array "citedVisaCodes" somente os c\xF3digos exatos presentes em "visaCategories" relevantes \xE0 pergunta.',
    '4. Defina "cobertura" como:',
    '   - "coberto": a d\xFAvida \xE9 respondida diretamente pelas normas/subcategorias internas fornecidas.',
    '   - "parcial": h\xE1 base geral nas normas internas, mas depende de an\xE1lise individual do caso.',
    '   - "fora_da_base": o tema perguntado n\xE3o est\xE1 coberto nas normas internas fornecidas (explique com transpar\xEAncia que o tema n\xE3o consta na Base Legal interna atual e recomende valida\xE7\xE3o com a equipe ou Diagn\xF3stico).',
    '5. Defina "proximoPassoSugerido" como "diagnostico", "atendimento" ou "leitura".',
    "6. Seja objetivo (entre 2 e 5 frases na resposta) e nunca garanta aprova\xE7\xE3o de visto pelo SERMIG."
  ].join("\n");
  const contents = JSON.stringify({
    question: input.question,
    ultimaRevisaoNormativa: input.ultimaRevisaoNormativa || "",
    legalSources: input.legalSources,
    visaCategories: input.visaCategories
  });
  const buildLocalFallbackOutcome = (reason, attemptsSoFar) => {
    const localData = buildLocalFaqLegalAnswer(input);
    logAiLifecycleEvent({
      traceId,
      route: "/api/ai/faq",
      phase: "fallback_rules",
      level: "info",
      model: LOCAL_FAQ_ENGINE_MODEL,
      tier: "regras",
      latencyMs: Date.now() - startedAtMs,
      statusCode: 200,
      reason,
      silentConsole
    });
    recordOutcome("fallback_rules", LOCAL_FAQ_ENGINE_MODEL, attemptsSoFar, 200, reason);
    return {
      ok: true,
      traceId,
      usedFallbackModel: true,
      localFallback: true,
      data: {
        ...localData,
        modeloUsado: LOCAL_FAQ_ENGINE_MODEL,
        respondidoEm: (/* @__PURE__ */ new Date()).toISOString(),
        traceId
      }
    };
  };
  const tryAlternativeCloudProviders = async (attemptsSoFar) => {
    if (!isLiveExecution) return null;
    const altProviders = resolveAlternativeAiProvidersFromEnv();
    for (const provider of altProviders) {
      const altStart = Date.now();
      const altResp = await callOpenAiCompatibleProvider({
        provider,
        systemInstruction,
        responseSchema: buildFaqLegalSchema(),
        contents,
        validateJson: (parsed) => validateAndGroundFaqResponse(parsed, input),
        timeoutMs: Math.min(timeoutMs, 18e3)
      });
      if (altResp.ok) {
        logAiLifecycleEvent({
          traceId,
          route: "/api/ai/faq",
          phase: "attempt_success",
          level: "info",
          model: provider.model,
          tier: "reserva",
          latencyMs: Date.now() - altStart,
          reason: `alt_${provider.id}_ok`,
          silentConsole
        });
        recordOutcome("alt_provider_success", provider.model, attemptsSoFar + 1, 200, `alt_${provider.id}_ok`);
        return {
          ok: true,
          traceId,
          usedFallbackModel: true,
          localFallback: false,
          data: {
            ...altResp.data,
            modeloUsado: provider.model,
            respondidoEm: (/* @__PURE__ */ new Date()).toISOString(),
            traceId
          }
        };
      }
      logAiLifecycleEvent({
        traceId,
        route: "/api/ai/faq",
        phase: "attempt_error",
        level: "warn",
        model: provider.model,
        tier: "reserva",
        latencyMs: Date.now() - altStart,
        reason: altResp.reason,
        silentConsole
      });
    }
    return null;
  };
  let generateFn = options.generateFn;
  if (!generateFn) {
    const apiKey = normalizeGeminiApiKey(options.apiKey ?? resolveGeminiApiKeyFromEnv());
    if (!apiKey) {
      const altResult = await tryAlternativeCloudProviders(0);
      if (altResult) return altResult;
      if (allowLocalFallback) {
        return buildLocalFallbackOutcome("missing_api_key_local_rules", 0);
      }
      logAiLifecycleEvent({
        traceId,
        route: "/api/ai/faq",
        phase: "request_failed",
        level: "warn",
        model,
        statusCode: 503,
        reason: "missing_api_key",
        silentConsole
      });
      recordOutcome("error", model, 0, 503, "missing_api_key");
      return {
        ok: false,
        statusCode: 503,
        code: "missing_api_key",
        traceId,
        error: isEs ? "El asistente de Base Legal a\xFAn no tiene clave configurada en el servidor." : "O assistente da Base Legal ainda n\xE3o possui chave configurada no servidor."
      };
    }
    const ai = new GoogleGenAI4({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } }
    });
    generateFn = (args) => ai.models.generateContent({
      model: args.model,
      contents: args.contents,
      config: args.config
    });
  }
  const candidateModels = fallbackModel && fallbackModel !== model ? [model, fallbackModel] : [model];
  const invokeModelOnce = async (activeModel, attemptTimeoutMs, includeThinkingConfig) => {
    const controller = new AbortController();
    let timer;
    let settled = false;
    try {
      const timeoutPromise = new Promise((_resolve, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error(`Timeout after ${attemptTimeoutMs}ms`));
        }, attemptTimeoutMs);
      });
      const callPromise = generateFn({
        model: activeModel,
        contents,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: buildFaqLegalSchema(),
          ...includeThinkingConfig ? { thinkingConfig: { thinkingLevel: ThinkingLevel4.LOW } } : {},
          abortSignal: controller.signal
        }
      });
      callPromise.catch((lateErr) => {
        if (settled) {
          logAiLifecycleEvent({
            traceId,
            route: "/api/ai/faq",
            phase: "late_promise_rejection",
            level: "warn",
            model: activeModel,
            reason: "late_rejection_after_timeout",
            detail: lateErr,
            silentConsole
          });
        }
      });
      const res = await Promise.race([callPromise, timeoutPromise]);
      settled = true;
      return res;
    } catch (err) {
      settled = true;
      throw err;
    } finally {
      if (timer) clearTimeout(timer);
    }
  };
  let lastClassified = null;
  let lastMalformed = false;
  let totalAttempts = 0;
  for (let idx = 0; idx < candidateModels.length; idx += 1) {
    const activeModel = candidateModels[idx];
    const tier = idx === 0 ? "principal" : "reserva";
    const hasMoreCandidates = idx + 1 < candidateModels.length;
    const isGemini4 = /^gemini-4-/i.test(activeModel);
    const attemptTimeoutMs = hasMoreCandidates && isLiveExecution ? Math.min(timeoutMs, 2e4) : timeoutMs;
    let includeThinkingConfig = isGemini4;
    let retriedWithoutThinking = false;
    let retriedMalformedJson = false;
    let transientAttempt = 0;
    while (true) {
      totalAttempts += 1;
      const attemptStartedAt = Date.now();
      logAiLifecycleEvent({
        traceId,
        route: "/api/ai/faq",
        phase: "attempt_start",
        level: "info",
        model: activeModel,
        tier,
        attempt: transientAttempt + 1,
        maxAttempts: maxAttemptsPerModel,
        silentConsole
      });
      try {
        const response = await invokeModelOnce(activeModel, attemptTimeoutMs, includeThinkingConfig);
        const extracted = extractAndValidateJson(
          response,
          (parsed) => validateAndGroundFaqResponse(parsed, input)
        );
        if (!extracted.ok) {
          if (extracted.blocked) {
            logAiLifecycleEvent({
              traceId,
              route: "/api/ai/faq",
              phase: "request_failed",
              level: "warn",
              model: activeModel,
              tier,
              latencyMs: Date.now() - attemptStartedAt,
              statusCode: 400,
              reason: "response_blocked",
              silentConsole
            });
            recordOutcome("error", activeModel, totalAttempts, 400, "response_blocked");
            return {
              ok: false,
              statusCode: 400,
              code: "response_blocked",
              traceId,
              error: isEs ? "La consulta fue bloqueada por filtros de seguridad. Reformula tu pregunta." : "A consulta foi bloqueada pelos filtros de seguran\xE7a. Reformule sua pergunta."
            };
          }
          lastMalformed = true;
          if (!retriedMalformedJson && isLiveExecution) {
            retriedMalformedJson = true;
            logAiLifecycleEvent({
              traceId,
              route: "/api/ai/faq",
              phase: "malformed_json_retry",
              level: "warn",
              model: activeModel,
              tier,
              latencyMs: Date.now() - attemptStartedAt,
              reason: "malformed_json",
              silentConsole
            });
            continue;
          }
          if (hasMoreCandidates) {
            logAiLifecycleEvent({
              traceId,
              route: "/api/ai/faq",
              phase: "model_failover",
              level: "warn",
              model: activeModel,
              tier,
              latencyMs: Date.now() - attemptStartedAt,
              reason: "malformed_json",
              detail: `failover_to=${candidateModels[idx + 1]}`,
              silentConsole
            });
            break;
          }
          recordOutcome("error", activeModel, totalAttempts, 502, "invalid_ai_response");
          return {
            ok: false,
            statusCode: 502,
            code: "invalid_ai_response",
            traceId,
            error: isEs ? "No fue posible estructurar la respuesta de la Base Legal. Intenta nuevamente." : "N\xE3o foi poss\xEDvel estruturar a resposta da Base Legal. Tente novamente."
          };
        }
        logAiLifecycleEvent({
          traceId,
          route: "/api/ai/faq",
          phase: "attempt_success",
          level: "info",
          model: activeModel,
          tier,
          attempt: transientAttempt + 1,
          maxAttempts: maxAttemptsPerModel,
          latencyMs: Date.now() - attemptStartedAt,
          reason: tier === "principal" ? "ok" : "ok_reserva",
          silentConsole
        });
        recordOutcome(
          tier === "principal" ? "primary_success" : "backup_success",
          activeModel,
          totalAttempts,
          200,
          tier === "principal" ? "ok" : "ok_reserva"
        );
        return {
          ok: true,
          traceId,
          usedFallbackModel: tier === "reserva",
          data: {
            ...extracted.data,
            modeloUsado: activeModel,
            respondidoEm: (/* @__PURE__ */ new Date()).toISOString(),
            traceId
          }
        };
      } catch (err) {
        const classified2 = classifyGeminiError(err);
        lastClassified = classified2;
        logAiLifecycleEvent({
          traceId,
          route: "/api/ai/faq",
          phase: "attempt_error",
          level: "error",
          model: activeModel,
          tier,
          attempt: transientAttempt + 1,
          maxAttempts: maxAttemptsPerModel,
          latencyMs: Date.now() - attemptStartedAt,
          statusCode: classified2.statusCode,
          reason: classified2.safeReason,
          detail: redactSensitiveAiText(err, 180),
          silentConsole
        });
        if (classified2.statusCode === 400 && includeThinkingConfig && !retriedWithoutThinking) {
          retriedWithoutThinking = true;
          includeThinkingConfig = false;
          logAiLifecycleEvent({
            traceId,
            route: "/api/ai/faq",
            phase: "thinking_config_retry",
            level: "warn",
            model: activeModel,
            tier,
            statusCode: 400,
            reason: "retry_without_thinking_config",
            silentConsole
          });
          continue;
        }
        const shouldBackoffSameModel = classified2.retryable && classified2.kind !== "timeout" && transientAttempt + 1 < maxAttemptsPerModel && (!hasMoreCandidates || !classified2.isHighDemand);
        if (shouldBackoffSameModel) {
          transientAttempt += 1;
          const delayMs = computeExponentialBackoffMs({
            attempt: transientAttempt,
            baseDelayMs,
            maxDelayMs: 6e3,
            retryAfterMs: classified2.retryAfterMs,
            rng
          });
          logAiLifecycleEvent({
            traceId,
            route: "/api/ai/faq",
            phase: "retry_backoff",
            level: "warn",
            model: activeModel,
            tier,
            attempt: transientAttempt + 1,
            maxAttempts: maxAttemptsPerModel,
            delayMs,
            statusCode: classified2.statusCode,
            reason: classified2.safeReason,
            silentConsole
          });
          if (delayMs > 0) {
            await sleep(delayMs);
          }
          continue;
        }
        if ((classified2.retryable || classified2.statusCode === 404 || classified2.statusCode === 400 || isGemini4 && classified2.statusCode === 403) && hasMoreCandidates) {
          logAiLifecycleEvent({
            traceId,
            route: "/api/ai/faq",
            phase: "model_failover",
            level: "warn",
            model: activeModel,
            tier,
            statusCode: classified2.statusCode,
            reason: classified2.safeReason,
            detail: `failover_to=${candidateModels[idx + 1]}`,
            silentConsole
          });
          break;
        }
        idx = candidateModels.length;
        break;
      }
    }
  }
  if (isLiveExecution) {
    const altResult = await tryAlternativeCloudProviders(totalAttempts);
    if (altResult) return altResult;
  }
  if (allowLocalFallback) {
    const fallbackReason = lastMalformed && !lastClassified ? "invalid_ai_response_local_fallback" : lastClassified?.safeReason || "cloud_error_local_fallback";
    return buildLocalFallbackOutcome(fallbackReason, totalAttempts);
  }
  if (lastMalformed && !lastClassified) {
    logAiLifecycleEvent({
      traceId,
      route: "/api/ai/faq",
      phase: "request_failed",
      level: "error",
      model: candidateModels[candidateModels.length - 1],
      latencyMs: Date.now() - startedAtMs,
      statusCode: 502,
      reason: "invalid_ai_response",
      silentConsole
    });
    recordOutcome("error", candidateModels[candidateModels.length - 1], totalAttempts, 502, "invalid_ai_response");
    return {
      ok: false,
      statusCode: 502,
      code: "invalid_ai_response",
      traceId,
      error: isEs ? "No fue posible estructurar la respuesta de la Base Legal. Intenta nuevamente." : "N\xE3o foi poss\xEDvel estruturar a resposta da Base Legal. Tente novamente."
    };
  }
  const classified = lastClassified || {
    kind: "temporary",
    isHighDemand: false,
    retryable: true,
    safeReason: "transient_unknown"
  };
  const statusCode = classified.kind === "timeout" ? 504 : classified.statusCode === 429 ? 429 : classified.statusCode === 401 || classified.statusCode === 403 ? 502 : classified.statusCode === 400 ? 400 : 502;
  const errorMessage = classified.statusCode === 401 || classified.statusCode === 403 ? isEs ? "Error de autenticaci\xF3n en el servicio de IA en el servidor. Verifica la clave configurada." : "Falha de autentica\xE7\xE3o no servi\xE7o de IA do servidor. Verifique a chave configurada." : classified.isHighDemand || statusCode === 429 || statusCode === 504 ? isEs ? "El asistente de Base Legal est\xE1 con alta demanda. Intenta nuevamente en unos segundos." : "O assistente da Base Legal est\xE1 com alta demanda no momento. Tente novamente em alguns segundos." : isEs ? "No fue posible consultar la Base Legal en este momento." : "N\xE3o foi poss\xEDvel consultar a Base Legal neste momento.";
  logAiLifecycleEvent({
    traceId,
    route: "/api/ai/faq",
    phase: "request_failed",
    level: "error",
    model: candidateModels[candidateModels.length - 1],
    latencyMs: Date.now() - startedAtMs,
    statusCode: classified.statusCode ?? statusCode,
    reason: classified.safeReason,
    silentConsole
  });
  recordOutcome(
    "error",
    candidateModels[candidateModels.length - 1],
    totalAttempts,
    classified.statusCode ?? statusCode,
    classified.safeReason
  );
  return {
    ok: false,
    statusCode,
    code: classified.safeReason,
    traceId,
    error: errorMessage
  };
}

// server.ts
var firebaseConfig2 = loadFirebaseServerConfig();
var IS_VERCEL = Boolean(process.env.VERCEL);
var PORT = Number(process.env.PORT || 3e3);
var PROJECT_ID = firebaseConfig2.projectId;
var DATABASE_ID = firebaseConfig2.firestoreDatabaseId || "(default)";
var UPLOAD_DIR = IS_VERCEL ? path10.join(os2.tmpdir(), "dm-integra-uploads") : path10.resolve(process.cwd(), "uploads");
try {
  fs10.mkdirSync(UPLOAD_DIR, { recursive: true });
} catch {
}
function getAdminEmails() {
  const raw = process.env.ADMIN_EMAILS || "";
  const list = raw.split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  list.push("deivisonjoaquim@gmail.com");
  return new Set(list);
}
var FirebaseCertFetchError = class extends Error {
  constructor(message = "N\xE3o foi poss\xEDvel obter os certificados p\xFAblicos do Firebase Auth.") {
    super(message);
    this.statusCode = 503;
    this.name = "FirebaseCertFetchError";
  }
};
var cachedCerts = null;
async function getFirebasePublicCerts(forceRefresh = false) {
  if (!forceRefresh && cachedCerts && Date.now() < cachedCerts.expiresAt) {
    return cachedCerts.certs;
  }
  const certUrl = "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";
  let lastErr = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6e3);
    try {
      const resp = await fetch(certUrl, { signal: controller.signal });
      if (!resp.ok) {
        lastErr = new Error(`HTTP ${resp.status}`);
        if (resp.status >= 500 && attempt < 2) {
          await new Promise((r) => setTimeout(r, 300 * Math.pow(2, attempt)));
          continue;
        }
        throw new FirebaseCertFetchError();
      }
      const cacheControl = resp.headers.get("cache-control") || "";
      const maxAgeMatch = /max-age=(\d+)/.exec(cacheControl);
      const maxAgeMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1e3 : 3600 * 1e3;
      const certs = await resp.json();
      cachedCerts = { certs, expiresAt: Date.now() + maxAgeMs };
      return certs;
    } catch (err) {
      if (err instanceof FirebaseCertFetchError) throw err;
      lastErr = err;
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 300 * Math.pow(2, attempt)));
        continue;
      }
    } finally {
      clearTimeout(timer);
    }
  }
  if (cachedCerts && Object.keys(cachedCerts.certs).length > 0) {
    console.warn("[AUTH] Usando cache de certificados Firebase durante instabilidade tempor\xE1ria:", lastErr instanceof Error ? lastErr.message : lastErr);
    return cachedCerts.certs;
  }
  console.error("[AUTH] Falha ao obter certificados p\xFAblicos do Firebase Auth:", lastErr instanceof Error ? lastErr.message : lastErr);
  throw new FirebaseCertFetchError();
}
async function verifyFirebaseIdToken(idToken) {
  const parts = idToken.split(".");
  if (parts.length !== 3) {
    throw new Error("Sess\xE3o inv\xE1lida ou expirada. Fa\xE7a login novamente.");
  }
  const [headerB64, payloadB64, sigB64] = parts;
  let header;
  let payload;
  try {
    header = JSON.parse(Buffer.from(headerB64, "base64url").toString("utf8"));
    payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
  } catch {
    throw new Error("Sess\xE3o inv\xE1lida ou expirada. Fa\xE7a login novamente.");
  }
  if (header.alg !== "RS256" || !header.kid) {
    throw new Error("Sess\xE3o inv\xE1lida ou expirada. Fa\xE7a login novamente.");
  }
  let certs = await getFirebasePublicCerts(false);
  let cert = certs[header.kid];
  if (!cert) {
    certs = await getFirebasePublicCerts(true);
    cert = certs[header.kid];
  }
  if (!cert) {
    throw new Error("Chave de assinatura do token n\xE3o encontrada. Fa\xE7a login novamente.");
  }
  const verifier = crypto6.createVerify("RSA-SHA256");
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signature = Buffer.from(sigB64, "base64url");
  if (!verifier.verify(cert, signature)) {
    throw new Error("Assinatura do token inv\xE1lida. Fa\xE7a login novamente.");
  }
  const nowSec = Math.floor(Date.now() / 1e3);
  if (payload.aud !== PROJECT_ID) {
    throw new Error("Audi\xEAncia do token incompat\xEDvel.");
  }
  if (payload.iss !== `https://securetoken.google.com/${PROJECT_ID}`) {
    throw new Error("Emissor do token inv\xE1lido.");
  }
  if (!payload.sub || !payload.exp || payload.exp < nowSec - 120) {
    throw new Error("Token expirado ou sem identificador de usu\xE1rio.");
  }
  return {
    uid: payload.sub,
    email: (payload.email || "").toLowerCase(),
    email_verified: Boolean(payload.email_verified),
    name: payload.name,
    picture: payload.picture
  };
}
function fetchUserRoleFromLocalDb(uid) {
  try {
    const doc = getLocalSqliteStore().getDoc(`users/${uid}`);
    if (!doc) return null;
    const role = typeof doc.data.role === "string" ? doc.data.role.trim().toLowerCase() : "cliente";
    const status = typeof doc.data.status === "string" ? doc.data.status.trim().toLowerCase() : "pendente";
    return { role, status };
  } catch {
    return null;
  }
}
async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Autentica\xE7\xE3o obrigat\xF3ria. Fa\xE7a login para utilizar este recurso." });
    return;
  }
  const token = authHeader.slice(7).trim();
  try {
    const decoded = await verifyFirebaseIdToken(token);
    const adminEmails = getAdminEmails();
    const userDoc = fetchUserRoleFromLocalDb(decoded.uid);
    const canElevateStaff = decoded.email_verified === true;
    const role = canElevateStaff ? adminEmails.has(decoded.email) ? "admin" : userDoc?.role || "cliente" : "cliente";
    const status = canElevateStaff && adminEmails.has(decoded.email) ? "ativo" : userDoc?.status || "ativo";
    req.authUser = { ...decoded, role, status, rawToken: token };
    next();
  } catch (err) {
    const isTransientCertFailure = err instanceof FirebaseCertFetchError;
    const message = err instanceof Error ? err.message : "Sess\xE3o inv\xE1lida ou expirada.";
    console.warn(`[AUTH] Falha na verifica\xE7\xE3o de token em ${req.path}: ${message}`);
    res.status(isTransientCertFailure ? 503 : 401).json({ error: message });
  }
}
function requireRole(allowed) {
  return (req, res, next) => {
    const role = req.authUser?.role || "";
    const status = req.authUser?.status || "";
    if (status === "inativo") {
      res.status(403).json({ error: "Usu\xE1rio inativo. Contate o administrador." });
      return;
    }
    const isStaffOnlyEndpoint = !allowed.includes("cliente");
    if (isStaffOnlyEndpoint && req.authUser?.email_verified !== true) {
      res.status(403).json({ error: "Acesso administrativo exige conta com e-mail verificado." });
      return;
    }
    if (!allowed.includes(role)) {
      res.status(403).json({ error: "Seu papel de acesso n\xE3o possui permiss\xE3o para esta opera\xE7\xE3o." });
      return;
    }
    next();
  };
}
async function optionalAuth(req, _res, next) {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) {
    next();
    return;
  }
  const token = authHeader.slice(7).trim();
  try {
    const decoded = await verifyFirebaseIdToken(token);
    const adminEmails = getAdminEmails();
    const userDoc = fetchUserRoleFromLocalDb(decoded.uid);
    const canElevateStaff = decoded.email_verified === true;
    const role = canElevateStaff ? adminEmails.has(decoded.email) ? "admin" : userDoc?.role || "cliente" : "cliente";
    const status = canElevateStaff && adminEmails.has(decoded.email) ? "ativo" : userDoc?.status || "ativo";
    req.authUser = { ...decoded, role, status, rawToken: token };
  } catch {
  }
  next();
}
function asyncRoute(handler) {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}
function createBoundedRateLimiter(options) {
  const buckets = /* @__PURE__ */ new Map();
  const maxEntries = options.maxEntries ?? 2e3;
  return (req, res, next) => {
    const key = options.keyFn(req);
    const now = Date.now();
    const limit = typeof options.maxReqs === "function" ? options.maxReqs(req) : options.maxReqs;
    const hits = (buckets.get(key) || []).filter((ts) => now - ts < options.windowMs);
    if (hits.length >= limit) {
      const oldestHit = hits[0] ?? now;
      const retryAfterSeconds = Math.max(1, Math.ceil((options.windowMs - (now - oldestHit)) / 1e3));
      res.setHeader("Retry-After", String(retryAfterSeconds));
      res.status(429).json({
        error: options.errorMessage,
        retryAfterSeconds
      });
      return;
    }
    hits.push(now);
    buckets.set(key, hits);
    if (buckets.size > maxEntries) {
      for (const [bucketKey, timestamps] of buckets.entries()) {
        const fresh = timestamps.filter((ts) => now - ts < options.windowMs);
        if (fresh.length === 0) {
          buckets.delete(bucketKey);
        }
        if (buckets.size <= maxEntries) break;
      }
      while (buckets.size > maxEntries) {
        const oldest = buckets.keys().next().value;
        if (!oldest) break;
        buckets.delete(oldest);
      }
    }
    next();
  };
}
var aiRateLimit = createBoundedRateLimiter({
  windowMs: 5 * 60 * 1e3,
  maxReqs: 25,
  keyFn: (req) => req.authUser?.uid || req.ip || "anon",
  errorMessage: "Limite tempor\xE1rio de requisi\xE7\xF5es de IA atingido. Aguarde alguns minutos."
});
var publicDiagnosticoRateLimit = createBoundedRateLimiter({
  windowMs: 5 * 60 * 1e3,
  maxReqs: (req) => req.authUser?.uid ? 25 : 15,
  keyFn: (req) => req.authUser?.uid ? `uid:${req.authUser.uid}` : `ip:${req.ip || "anon_diag"}`,
  errorMessage: "Limite tempor\xE1rio de requisi\xE7\xF5es de IA atingido. Aguarde alguns minutos."
});
var photoCutoutRateLimit = createBoundedRateLimiter({
  windowMs: 10 * 60 * 1e3,
  maxReqs: 40,
  keyFn: (req) => req.authUser?.uid ? `uid:${req.authUser.uid}` : `ip:${req.ip || "anon_photo"}`,
  errorMessage: "Muitas solicita\xE7\xF5es de recorte de fotografia em sequ\xEAncia. Aguarde alguns instantes."
});
var publicSynergyRateLimit = createBoundedRateLimiter({
  windowMs: 5 * 60 * 1e3,
  maxReqs: 15,
  keyFn: (req) => req.ip || "anon_synergy",
  errorMessage: "Limite tempor\xE1rio de an\xE1lises de sinergia atingido. Aguarde alguns minutos e tente novamente."
});
var publicFaqRateLimit = createBoundedRateLimiter({
  windowMs: 5 * 60 * 1e3,
  maxReqs: 20,
  keyFn: (req) => req.ip || "anon_faq",
  errorMessage: "Limite tempor\xE1rio de consultas ao FAQ Jur\xEDdico atingido. Aguarde alguns minutos e tente novamente."
});
var publicAiStatusRateLimit = createBoundedRateLimiter({
  windowMs: 60 * 1e3,
  maxReqs: 60,
  keyFn: (req) => req.ip || "anon_ai_status",
  errorMessage: "Limite tempor\xE1rio de verifica\xE7\xF5es de status da IA atingido."
});
var testimonialVideoRateLimit = createBoundedRateLimiter({
  windowMs: 15 * 60 * 1e3,
  maxReqs: 6,
  keyFn: (req) => req.ip || "anon_video",
  errorMessage: "Limite tempor\xE1rio de envio de v\xEDdeos atingido. Aguarde alguns minutos e tente novamente."
});
var uploadRateLimit = createBoundedRateLimiter({
  windowMs: 15 * 60 * 1e3,
  maxReqs: 30,
  keyFn: (req) => req.authUser?.uid || req.ip || "anon_upload",
  errorMessage: "Limite tempor\xE1rio de envios de arquivos atingido. Aguarde alguns minutos."
});
var uploadTestimonialVideo = multer2({
  storage: multer2.memoryStorage(),
  limits: { fileSize: MAX_TESTIMONIAL_VIDEO_BYTES },
  fileFilter: (_req, file, cb) => {
    if (!isAllowedTestimonialVideoMime(file.mimetype)) {
      cb(new Error("Formato de v\xEDdeo inv\xE1lido. Use WebM ou MP4 de at\xE9 8 MB."));
      return;
    }
    cb(null, true);
  }
});
var uploadExplainerVideo = multer2({
  storage: multer2.memoryStorage(),
  limits: { fileSize: MAX_EXPLAINER_VIDEO_BYTES },
  fileFilter: (_req, file, cb) => {
    if (!isAllowedExplainerVideoMime(file.mimetype)) {
      cb(new Error("Formato de v\xEDdeo inv\xE1lido. Envie MP4, WebM ou MOV de at\xE9 25 MB."));
      return;
    }
    cb(null, true);
  }
});
var aiRouteDeps = {
  uploadDir: UPLOAD_DIR,
  projectId: PROJECT_ID,
  databaseId: DATABASE_ID
};
var storage = multer2.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path10.extname(file.originalname).toLowerCase();
    const safeBase = path10.basename(file.originalname, ext).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 48);
    cb(null, `${Date.now()}_${safeBase}${ext}`);
  }
});
var upload = multer2({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = [
      "application/pdf",
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/svg+xml",
      "image/x-icon",
      "image/vnd.microsoft.icon"
    ];
    if (!allowed.includes(file.mimetype)) {
      cb(new Error("Formato inv\xE1lido. Envie PDF, PNG, JPG, WEBP, SVG ou ICO at\xE9 10 MB."));
      return;
    }
    cb(null, true);
  }
});
function sanitizeSvgContent(raw) {
  let clean = raw;
  let prev = "";
  let passes = 0;
  while (clean !== prev && passes < 5) {
    prev = clean;
    clean = clean.replace(/<(script|foreignObject|iframe|object|embed|animate|set)[\s\S]*?>[\s\S]*?<\/\1>/gi, "").replace(/<(script|foreignObject|iframe|object|embed|animate|set)[^>]*\/?>/gi, "").replace(/\son[a-z]+\s*=\s*(['"])[\s\S]*?\1/gi, "").replace(/\son[a-z]+\s*=\s*[^\s>]+/gi, "").replace(/(?:xlink:)?href\s*=\s*(['"]?)\s*(?:javascript|vbscript|data\s*:\s*text\/html)[^'">\s]*\1/gi, "").replace(/javascript:/gi, "").replace(/vbscript:/gi, "");
    passes += 1;
  }
  return clean;
}
var app = express();
app.disable("x-powered-by");
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "geolocation=(), payment=()");
  if (req.path.startsWith("/api/db/") || req.path.startsWith("/api/b2b/") || req.path.startsWith("/api/emails/")) {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  }
  next();
});
app.use((req, res, next) => {
  const acceptEncoding = String(req.headers["accept-encoding"] || "");
  if (IS_VERCEL || !acceptEncoding.includes("gzip") || req.headers["x-ai-progress"] === "1") {
    next();
    return;
  }
  const origJson = res.json.bind(res);
  res.json = ((body) => {
    try {
      const payload = Buffer.from(JSON.stringify(body), "utf8");
      if (payload.length >= 1024 && !res.headersSent) {
        const compressed = zlib.gzipSync(payload, { level: 6 });
        res.setHeader("Content-Encoding", "gzip");
        res.setHeader("Vary", "Accept-Encoding");
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.setHeader("Content-Length", String(compressed.length));
        return res.send(compressed);
      }
    } catch {
    }
    return origJson(body);
  });
  next();
});
app.use(express.json({ limit: "12mb" }));
app.use(
  "/uploads",
  express.static(UPLOAD_DIR, {
    maxAge: "365d",
    setHeaders: (res, filePath) => {
      res.setHeader("X-Content-Type-Options", "nosniff");
      if (/\.svg$/i.test(filePath)) {
        res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
      }
      if (/\.(webp|svg|png|jpe?g|ico)$/i.test(filePath)) {
        res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      } else if (/\.(webm|mp4|mov)$/i.test(filePath)) {
        res.setHeader("Cache-Control", "public, max-age=604800");
        res.setHeader("Content-Disposition", "inline");
      }
    }
  })
);
var MEDIAPIPE_WASM_DIR = path10.join(process.cwd(), "node_modules", "@mediapipe", "tasks-vision", "wasm");
if (fs10.existsSync(MEDIAPIPE_WASM_DIR)) {
  app.use(
    "/assets/mediapipe/wasm",
    express.static(MEDIAPIPE_WASM_DIR, {
      maxAge: "365d",
      setHeaders: (res, filePath) => {
        res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        if (/\.wasm$/i.test(filePath)) {
          res.setHeader("Content-Type", "application/wasm");
        } else if (/\.js$/i.test(filePath)) {
          res.setHeader("Content-Type", "application/javascript; charset=utf-8");
        }
      }
    })
  );
}
app.use(createPublicIndicatorsRouter(asyncRoute));
app.get("/api/ai/status", publicAiStatusRateLimit, (_req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  res.json(getAiPublicRuntimeStatus());
});
app.get(
  "/api/ai/health",
  requireAuth,
  requireRole(["admin", "consultor", "assistente"]),
  (_req, res) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    res.json(getAiEngineHealthStatus());
  }
);
app.get(
  "/api/notifications/health",
  requireAuth,
  requireRole(["admin", "consultor", "assistente"]),
  (_req, res) => {
    res.json({
      ok: true,
      vapidEnvConfigured: Boolean((process.env.VITE_FIREBASE_VAPID_KEY || "").trim()),
      projectId: PROJECT_ID
    });
  }
);
app.post(
  "/api/notifications/process-update",
  requireAuth,
  requireRole(["admin", "consultor", "assistente"]),
  asyncRoute(async (req, res) => {
    const body = req.body || {};
    if (!body.clientId || !body.titulo || !body.mensagem) {
      res.status(400).json({ error: "Campos clientId, titulo e mensagem s\xE3o obrigat\xF3rios." });
      return;
    }
    const result = await dispatchProcessPushNotification({
      clientId: body.clientId,
      caseId: body.caseId,
      notificationId: body.notificationId,
      tipo: body.tipo || "geral",
      titulo: body.titulo,
      mensagem: body.mensagem,
      etapaPipeline: body.etapaPipeline,
      statusSermig: body.statusSermig,
      targetUrl: body.targetUrl || "/portal"
    });
    res.json(result);
  })
);
var emailReminderScheduler = new EmailReminderScheduler();
if (!IS_VERCEL) {
  emailReminderScheduler.start(6e4);
}
app.get(
  "/api/emails/health",
  requireAuth,
  requireRole(["admin", "consultor", "assistente"]),
  (_req, res) => {
    const smtp = getSmtpConfigFromEnv();
    res.json({
      ok: true,
      smtpConfigured: smtp.configured,
      hostConfigured: Boolean(smtp.host),
      host: smtp.host || "",
      port: smtp.port,
      secure: smtp.secure,
      from: smtp.from,
      replyTo: smtp.replyTo || "",
      missingVars: smtp.missingVars,
      alertDays: smtp.alertDays,
      cooldownDays: smtp.cooldownDays,
      scheduler: emailReminderScheduler.getStatus()
    });
  }
);
app.post(
  "/api/emails/schedule",
  requireAuth,
  requireRole(["admin"]),
  (req, res) => {
    const body = req.body || {};
    if (!body.policy || typeof body.policy !== "object") {
      res.status(400).json({ error: "Informe a pol\xEDtica de agendamento de lembretes." });
      return;
    }
    const normalizedPolicy = normalizeEmailReminderPolicy(body.policy);
    const validationErrors = validateEmailReminderPolicy(normalizedPolicy);
    if (validationErrors.length > 0) {
      res.status(400).json({ error: validationErrors[0], errors: validationErrors });
      return;
    }
    const appUrl = (process.env.APP_URL || "").trim().replace(/\/$/, "");
    const portalUrl = body.portalUrl || (appUrl ? `${appUrl}/portal` : "");
    const status = emailReminderScheduler.syncSchedule({
      policy: normalizedPolicy,
      items: Array.isArray(body.items) ? body.items.slice(0, 150) : [],
      communicationLogs: Array.isArray(body.communicationLogs) ? body.communicationLogs.slice(0, 500) : [],
      brandName: typeof body.brandName === "string" ? body.brandName.slice(0, 140) : void 0,
      portalUrl,
      copyConsultantEmail: req.authUser?.email
    });
    res.json({
      ok: true,
      smtpConfigured: getSmtpConfigFromEnv().configured,
      scheduler: status
    });
  }
);
app.post(
  "/api/emails/verify-smtp",
  requireAuth,
  requireRole(["admin", "consultor"]),
  asyncRoute(async (_req, res) => {
    const result = await verifySmtpConnection();
    res.json(result);
  })
);
app.post(
  "/api/emails/test",
  requireAuth,
  requireRole(["admin", "consultor"]),
  asyncRoute(async (req, res) => {
    const body = req.body || {};
    const targetEmail = (body.toEmail || req.authUser?.email || "").trim();
    const appUrl = (process.env.APP_URL || "").trim().replace(/\/$/, "");
    const portalUrl = body.portalUrl || (appUrl ? `${appUrl}/portal` : "");
    const result = await sendTestExpirationEmail({
      toEmail: targetEmail,
      brandName: body.brandName,
      portalUrl,
      subjectTemplate: typeof body.subjectTemplate === "string" ? body.subjectTemplate.slice(0, 200) : void 0,
      introTemplate: typeof body.introTemplate === "string" ? body.introTemplate.slice(0, 1500) : void 0,
      alertDays: typeof body.alertDays === "number" ? body.alertDays : void 0
    });
    res.status(result.ok ? 200 : 400).json(result);
  })
);
app.post(
  "/api/emails/expiration-reminders",
  requireAuth,
  requireRole(["admin", "consultor", "assistente"]),
  asyncRoute(async (req, res) => {
    const body = req.body || {};
    if (!Array.isArray(body.items)) {
      res.status(400).json({ error: "Informe a lista de documentos para verifica\xE7\xE3o de vencimento." });
      return;
    }
    const appUrl = (process.env.APP_URL || "").trim().replace(/\/$/, "");
    const portalUrl = body.portalUrl || (appUrl ? `${appUrl}/portal` : "");
    const result = await dispatchExpirationReminderEmails({
      items: body.items.slice(0, 100),
      communicationLogs: Array.isArray(body.communicationLogs) ? body.communicationLogs.slice(0, 500) : [],
      brandName: body.brandName,
      portalUrl,
      copyConsultantEmail: body.copyConsultant ? req.authUser?.email : void 0,
      copyCustomEmail: typeof body.copyCustomEmail === "string" ? body.copyCustomEmail.trim().slice(0, 200) : void 0,
      forceSend: Boolean(body.forceSend),
      previewOnly: Boolean(body.previewOnly),
      alertDaysOverride: typeof body.alertDaysOverride === "number" ? body.alertDaysOverride : void 0,
      cooldownDaysOverride: typeof body.cooldownDaysOverride === "number" ? body.cooldownDaysOverride : void 0,
      subjectTemplate: typeof body.subjectTemplate === "string" ? body.subjectTemplate.slice(0, 200) : void 0,
      introTemplate: typeof body.introTemplate === "string" ? body.introTemplate.slice(0, 1500) : void 0,
      staffUid: req.authUser?.uid,
      staffName: req.authUser?.name || req.authUser?.email || "Equipe D&M Integra Chile",
      rawToken: req.authUser?.rawToken,
      projectId: PROJECT_ID,
      databaseId: DATABASE_ID
    });
    res.json(result);
  })
);
var clientEmailAutoCooldowns = /* @__PURE__ */ new Map();
var clientEmailAlertRateLimit = createBoundedRateLimiter({
  windowMs: 60 * 60 * 1e3,
  maxReqs: 15,
  keyFn: (req) => req.authUser?.uid || req.ip || "anon",
  errorMessage: "Limite tempor\xE1rio de solicita\xE7\xF5es de alerta por e-mail atingido. Tente novamente em breve."
});
app.get(
  "/api/portal/expiration-alerts/status",
  requireAuth,
  (req, res) => {
    const smtp = getSmtpConfigFromEnv();
    res.json({
      ok: true,
      smtpConfigured: smtp.configured,
      defaultAlertDays: smtp.alertDays,
      cooldownDays: smtp.cooldownDays,
      clientEmail: req.authUser?.email || ""
    });
  }
);
app.post(
  "/api/portal/expiration-alerts/dispatch",
  requireAuth,
  clientEmailAlertRateLimit,
  asyncRoute(async (req, res) => {
    const body = req.body || {};
    if (!Array.isArray(body.items)) {
      res.status(400).json({ error: "Informe a lista de prazos/documentos para gerar o alerta." });
      return;
    }
    const mode = body.mode === "preview" || body.mode === "auto" || body.mode === "manual" ? body.mode : "preview";
    if (mode !== "preview" && req.authUser?.email_verified !== true) {
      res.status(403).json({
        error: "O envio externo de alertas por e-mail requer confirma\xE7\xE3o pr\xE9via do endere\xE7o de e-mail."
      });
      return;
    }
    const verifiedEmail = (req.authUser?.email || "").trim().toLowerCase();
    const safeAlertDays = Math.min(180, Math.max(1, Math.round(Number(body.alertDays) || 30)));
    const safeItems = body.items.slice(0, 30);
    if (mode === "auto") {
      const fp = `${req.authUser?.uid || verifiedEmail}::${safeAlertDays}::${safeItems.map((i) => `${i.docId}:${i.dataValidadeEfetiva}`).sort().join("|")}`;
      const lastSent = clientEmailAutoCooldowns.get(fp) || 0;
      if (Date.now() - lastSent < 12 * 60 * 60 * 1e3) {
        res.json({
          ok: true,
          mode: "auto",
          smtpConfigured: getSmtpConfigFromEnv().configured,
          sent: false,
          skippedCooldown: true,
          alertDays: safeAlertDays,
          recipientEmail: verifiedEmail,
          eligibleCount: safeItems.filter((i) => typeof i.daysRemaining === "number" && i.daysRemaining <= safeAlertDays).length,
          subject: "",
          previewHtml: "",
          message: "Alerta autom\xE1tico j\xE1 enviado recentemente para estes prazos."
        });
        return;
      }
    }
    const appUrl = (process.env.APP_URL || "").trim().replace(/\/$/, "");
    const portalUrl = body.portalUrl || (appUrl ? `${appUrl}/portal` : "");
    const result = await dispatchClientSelfExpirationAlert({
      recipientEmail: verifiedEmail,
      clientName: String(body.clientName || req.authUser?.name || "Cliente").slice(0, 140),
      caseTitle: typeof body.caseTitle === "string" ? body.caseTitle.slice(0, 180) : void 0,
      brandName: typeof body.brandName === "string" ? body.brandName.slice(0, 140) : void 0,
      portalUrl,
      alertDays: safeAlertDays,
      mode,
      items: safeItems
    });
    if (mode === "auto" && result.sent) {
      const fp = `${req.authUser?.uid || verifiedEmail}::${safeAlertDays}::${safeItems.map((i) => `${i.docId}:${i.dataValidadeEfetiva}`).sort().join("|")}`;
      clientEmailAutoCooldowns.set(fp, Date.now());
      if (clientEmailAutoCooldowns.size > 1e3) {
        const oldestKey = clientEmailAutoCooldowns.keys().next().value;
        if (oldestKey) clientEmailAutoCooldowns.delete(oldestKey);
      }
    }
    res.json({ ...result, skippedCooldown: false });
  })
);
app.post("/api/auth/check-admin", requireAuth, (req, res) => {
  const adminEmails = getAdminEmails();
  const isAdminEmail = Boolean(
    req.authUser && req.authUser.email_verified === true && adminEmails.has(req.authUser.email)
  );
  res.json({
    isAdminEmail,
    email: req.authUser?.email || ""
  });
});
app.post(
  "/api/sermig/remove-background",
  optionalAuth,
  photoCutoutRateLimit,
  asyncRoute(async (req, res) => {
    const body = req.body || {};
    if (typeof body.imageBase64 !== "string" || body.imageBase64.trim().length < 32) {
      res.status(400).json({ error: "Envie uma imagem v\xE1lida em base64 para remo\xE7\xE3o de fundo." });
      return;
    }
    const rawW = body.targetWidth ?? body.width;
    const rawH = body.targetHeight ?? body.height;
    const parsedW = typeof rawW === "number" && Number.isFinite(rawW) ? rawW : void 0;
    const parsedH = typeof rawH === "number" && Number.isFinite(rawH) ? rawH : void 0;
    try {
      const result = await generateStudioPortraitAlphaMask({
        imageBase64: body.imageBase64,
        targetWidth: parsedW,
        targetHeight: parsedH
      });
      res.setHeader("Cache-Control", "no-store");
      res.json({
        ok: true,
        ...result
      });
    } catch (err) {
      const message = err instanceof Error && err.message ? err.message : "N\xE3o foi poss\xEDvel concluir a remo\xE7\xE3o de fundo de est\xFAdio.";
      console.warn("[SERMIG Cutout API] Falha ao remover fundo:", message);
      const status = /inválid|limite|obrigatóri/i.test(message) ? 400 : 422;
      res.status(status).json({ error: message });
    }
  })
);
app.post("/api/upload", requireAuth, uploadRateLimit, (req, res) => {
  if (req.authUser?.status === "inativo") {
    res.status(403).json({ error: "Usu\xE1rio inativo. Contate o administrador." });
    return;
  }
  upload.single("file")(req, res, async (err) => {
    if (err) {
      const msg = err instanceof Error ? err.message : "Falha no upload do arquivo.";
      res.status(400).json({ error: msg });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: "Nenhum arquivo enviado." });
      return;
    }
    if (req.file.mimetype === "image/svg+xml" || req.file.originalname.toLowerCase().endsWith(".svg")) {
      try {
        const safeSvgPath = assertPathInsideBaseDir(req.file.path, UPLOAD_DIR);
        const rawSvg = fs10.readFileSync(safeSvgPath, "utf8");
        fs10.writeFileSync(safeSvgPath, sanitizeSvgContent(rawSvg), "utf8");
      } catch {
      }
      res.json({
        url: `/uploads/${req.file.filename}`,
        filename: req.file.originalname,
        size: req.file.size,
        mimeType: req.file.mimetype,
        convertedToWebp: false
      });
      return;
    }
    const preserveFormat = String(req.query.preserveFormat || "").toLowerCase() === "1" || String(req.query.preserveFormat || "").toLowerCase() === "true";
    if (!preserveFormat && isRasterImageUpload(req.file.mimetype, req.file.originalname)) {
      try {
        const processed = await preprocessUploadedImageToWebp({
          inputPath: req.file.path,
          uploadDir: UPLOAD_DIR
        });
        const originalBase = path10.basename(req.file.originalname, path10.extname(req.file.originalname));
        res.json({
          url: processed.url,
          mobileUrl: processed.mobileUrl,
          filename: `${originalBase}.webp`,
          size: processed.sizeBytes,
          originalSize: processed.originalSizeBytes,
          savedPercent: processed.savedPercent,
          width: processed.width,
          height: processed.height,
          mimeType: processed.mimeType,
          convertedToWebp: true
        });
        return;
      } catch (conversionErr) {
        try {
          const orphanPath = assertPathInsideBaseDir(req.file.path, UPLOAD_DIR);
          if (fs10.existsSync(orphanPath)) fs10.unlinkSync(orphanPath);
        } catch {
        }
        const msg = conversionErr instanceof Error ? conversionErr.message : "Falha ao pr\xE9-processar a imagem enviada para WebP.";
        res.status(400).json({ error: msg });
        return;
      }
    }
    if (IS_VERCEL && req.file.size <= 620 * 1024) {
      try {
        const safePath = assertPathInsideBaseDir(req.file.path, UPLOAD_DIR);
        const fileBuffer = fs10.readFileSync(safePath);
        try {
          if (fs10.existsSync(safePath)) fs10.unlinkSync(safePath);
        } catch {
        }
        const safeMime = req.file.mimetype || "application/octet-stream";
        res.json({
          url: `data:${safeMime};base64,${fileBuffer.toString("base64")}`,
          filename: req.file.originalname,
          size: req.file.size,
          mimeType: safeMime,
          convertedToWebp: false,
          storageBackend: "inline_data_url"
        });
        return;
      } catch {
      }
    }
    res.json({
      url: `/uploads/${req.file.filename}`,
      filename: req.file.originalname,
      size: req.file.size,
      mimeType: req.file.mimetype,
      convertedToWebp: false
    });
  });
});
app.use(createMediaLibraryRouter({ uploadDir: UPLOAD_DIR, requireAuth, requireRole }));
app.use(
  createB2BRouter({
    uploadDir: UPLOAD_DIR,
    requireAuth,
    requireRole,
    uploadRateLimit,
    asyncRoute,
    createBoundedRateLimiter
  })
);
app.post("/api/ai/diagnostico", optionalAuth, publicDiagnosticoRateLimit, asyncRoute(async (req, res) => {
  const body = req.body || {};
  const rawSize = Buffer.byteLength(JSON.stringify(body), "utf8");
  if (rawSize > 256 * 1024) {
    res.status(413).json({ error: "Carga de dados do diagn\xF3stico excede o limite m\xE1ximo permitido (256 KB)." });
    return;
  }
  if (!body.answers || !Array.isArray(body.regrasAcionadas)) {
    res.status(400).json({ error: "Dados do diagn\xF3stico incompletos." });
    return;
  }
  const wantsStream = req.headers["x-ai-progress"] === "1";
  const effectiveUser = req.authUser || {
    uid: `anon_${crypto6.createHash("sha256").update(String(req.ip || "public")).digest("hex").slice(0, 12)}`,
    email: "public@dm-integra.local",
    role: "cliente"
  };
  await runAiRouteExecution(effectiveUser, wantsStream, res, buildDiagnosticoSpec(body), aiRouteDeps);
}));
app.post(
  "/api/ai/parecer",
  requireAuth,
  requireRole(["admin", "consultor"]),
  aiRateLimit,
  asyncRoute(async (req, res) => {
    const body = req.body || {};
    const wantsStream = req.headers["x-ai-progress"] === "1";
    await runAiRouteExecution(req.authUser, wantsStream, res, buildParecerSpec(body), aiRouteDeps);
  })
);
app.post(
  "/api/ai/analisar-documento",
  requireAuth,
  requireRole(["admin", "consultor", "assistente"]),
  aiRateLimit,
  asyncRoute(async (req, res) => {
    const rawBody = req.body || {};
    const body = await enrichBodyWithRemoteAttachment(rawBody);
    const wantsStream = req.headers["x-ai-progress"] === "1";
    await runAiRouteExecution(req.authUser, wantsStream, res, buildAnalisarDocumentoSpec(body, UPLOAD_DIR), aiRouteDeps);
  })
);
app.post(
  "/api/ai/custos",
  requireAuth,
  requireRole(["admin", "consultor"]),
  aiRateLimit,
  asyncRoute(async (req, res) => {
    const body = req.body || {};
    const wantsStream = req.headers["x-ai-progress"] === "1";
    await runAiRouteExecution(req.authUser, wantsStream, res, buildCustosSpec(body), aiRouteDeps);
  })
);
app.post(
  "/api/ai/proposta",
  requireAuth,
  requireRole(["admin", "consultor"]),
  aiRateLimit,
  asyncRoute(async (req, res) => {
    const body = req.body || {};
    const wantsStream = req.headers["x-ai-progress"] === "1";
    await runAiRouteExecution(req.authUser, wantsStream, res, buildPropostaSpec(body), aiRouteDeps);
  })
);
app.post(
  "/api/ai/norma",
  requireAuth,
  requireRole(["admin", "consultor"]),
  aiRateLimit,
  asyncRoute(async (req, res) => {
    const rawBody = req.body || {};
    const body = await enrichBodyWithRemoteAttachment(rawBody);
    const wantsStream = req.headers["x-ai-progress"] === "1";
    await runAiRouteExecution(req.authUser, wantsStream, res, buildNormaSpec(body, UPLOAD_DIR), aiRouteDeps);
  })
);
app.post(
  "/api/ai/norma-verificar",
  requireAuth,
  requireRole(["admin", "consultor"]),
  aiRateLimit,
  asyncRoute(async (req, res) => {
    const body = req.body || {};
    if (!body.currentSource || typeof body.currentSource !== "object") {
      res.status(400).json({ error: "Informe a norma atual para consulta oficial." });
      return;
    }
    const wantsStream = req.headers["x-ai-progress"] === "1";
    await runAiRouteExecution(req.authUser, wantsStream, res, buildNormaVerificarSpec(body), aiRouteDeps);
  })
);
app.post("/api/ai/parceiros-sinergia", publicSynergyRateLimit, asyncRoute(async (req, res) => {
  const body = req.body && typeof req.body === "object" ? req.body : {};
  const rawSize = Buffer.byteLength(JSON.stringify(body), "utf8");
  if (rawSize > 64 * 1024) {
    res.status(413).json({ error: "Dados enviados excedem o limite permitido (64 KB)." });
    return;
  }
  const sanitized = sanitizeSynergyInput(body);
  if (!sanitized.ok) {
    res.status(400).json({ error: sanitized.error });
    return;
  }
  const outcome = await analyzePartnerSynergy({
    profile: sanitized.profile,
    partners: sanitized.partners
  });
  res.setHeader("X-AI-Trace-Id", outcome.traceId);
  if (!outcome.ok) {
    res.setHeader("X-AI-Mode", "error");
    res.status(outcome.statusCode).json({ error: outcome.error, code: outcome.code, traceId: outcome.traceId });
    return;
  }
  res.setHeader(
    "X-AI-Mode",
    outcome.localFallback ? "fallback_rules" : outcome.usedFallbackModel ? "reserva" : "principal"
  );
  res.status(200).json(outcome.data);
}));
app.post("/api/ai/faq", publicFaqRateLimit, asyncRoute(async (req, res) => {
  const body = req.body && typeof req.body === "object" ? req.body : {};
  const rawSize = Buffer.byteLength(JSON.stringify(body), "utf8");
  if (rawSize > 64 * 1024) {
    res.status(413).json({ error: "Dados enviados excedem o limite permitido (64 KB)." });
    return;
  }
  const sanitized = sanitizeFaqLegalInput(body);
  if (!sanitized.ok) {
    res.status(400).json({ error: sanitized.error });
    return;
  }
  const outcome = await answerFaqFromLegalBase({
    input: sanitized.input
  });
  res.setHeader("X-AI-Trace-Id", outcome.traceId);
  if (!outcome.ok) {
    res.setHeader("X-AI-Mode", "error");
    res.status(outcome.statusCode).json({ error: outcome.error, code: outcome.code, traceId: outcome.traceId });
    return;
  }
  res.setHeader(
    "X-AI-Mode",
    outcome.localFallback ? "fallback_rules" : outcome.usedFallbackModel ? "reserva" : "principal"
  );
  res.status(200).json(outcome.data);
}));
app.use(
  createVideosRouter({
    uploadDir: UPLOAD_DIR,
    requireAuth,
    requireRole,
    testimonialVideoRateLimit,
    uploadTestimonialVideo,
    uploadExplainerVideo
  })
);
app.post(
  "/api/legal/sermig-check",
  requireAuth,
  requireRole(["admin", "consultor"]),
  asyncRoute(async (req, res) => {
    const body = req.body || {};
    if (!Array.isArray(body.sources) || body.sources.length === 0) {
      res.status(400).json({ error: "Informe ao menos uma norma oficial para verifica\xE7\xE3o." });
      return;
    }
    const cleanSources = body.sources.filter((item) => Boolean(item && typeof item === "object")).map((item) => ({
      id: typeof item.id === "string" ? item.id.slice(0, 128) : "",
      titulo: typeof item.titulo === "string" ? item.titulo.slice(0, 240) : "Norma oficial",
      url: typeof item.url === "string" ? item.url.slice(0, 600) : ""
    })).filter((item) => Boolean(item.id));
    if (cleanSources.length === 0) {
      res.status(400).json({ error: "Nenhuma norma v\xE1lida encontrada na solicita\xE7\xE3o." });
      return;
    }
    try {
      const report = await runBatchOfficialLegalCheck(cleanSources);
      res.json(report);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : "Erro ao verificar disponibilidade das fontes SERMIG/BCN."
      });
    }
  })
);
app.get("/api/legal/sermig-check/health", (_req, res) => {
  res.json({ ok: true, mode: IS_VERCEL ? "vercel-serverless" : "node-server" });
});
app.use(
  createLocalDbRouter({
    requireAuth,
    optionalAuth,
    requireRole,
    getAdminEmails
  })
);
app.all("/api/*", (_req, res) => {
  res.status(404).json({ error: "Rota de API n\xE3o encontrada." });
});
app.use("/api", (err, _req, res, next) => {
  const e = err;
  if (e?.type === "entity.too.large" || e?.status === 413 || e?.statusCode === 413) {
    res.status(413).json({ error: "Os dados ou arquivo enviados excedem o limite permitido pelo servidor (12 MB)." });
    return;
  }
  if (err instanceof SyntaxError && (e?.status === 400 || e?.statusCode === 400)) {
    res.status(400).json({ error: "Formato JSON inv\xE1lido na solicita\xE7\xE3o enviada." });
    return;
  }
  if (!res.headersSent && err) {
    res.status(e?.status || 500).json({ error: "Falha interna ao processar a solicita\xE7\xE3o na API." });
    return;
  }
  next(err);
});
async function startServer() {
  const httpServer = http.createServer(app);
  if (process.env.NODE_ENV !== "production") {
    const vitePkg = "vite";
    const { createServer: createViteServer } = await import(
      /* @vite-ignore */
      vitePkg
    );
    const disableHmr = process.env.DISABLE_HMR === "true";
    const vite = await createViteServer({
      plugins: disableHmr ? [
        {
          name: "disable-vite-client-ws-when-hmr-off",
          transform(code, id) {
            if (id.includes("vite/dist/client/client.mjs")) {
              return code.replace("await wsTransport.connect(handlers);", "return;").replace("await wsTransport.disconnect();", "return;").replace("wsTransport.send(data);", "return;");
            }
            return null;
          }
        }
      ] : [],
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : { server: httpServer },
        ws: disableHmr ? false : { server: httpServer }
      },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path10.resolve(process.cwd(), "dist");
    app.use(
      express.static(distDir, {
        maxAge: "365d",
        immutable: true,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith(".html")) {
            res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
          } else if (/\.(webp|svg|png|jpe?g|woff2|js|css)$/i.test(filePath)) {
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          }
        }
      })
    );
    app.get("*", (_req, res) => {
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      res.sendFile(path10.join(distDir, "index.html"));
    });
  }
  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Servidor D&M Integra Chile ativo em http://localhost:${PORT}`);
  });
}
if (!IS_VERCEL && process.env.NODE_ENV !== "test" && process.env.DM_SKIP_LISTEN !== "1") {
  void startServer();
}
var server_default = app;
export {
  app,
  server_default as default
};
