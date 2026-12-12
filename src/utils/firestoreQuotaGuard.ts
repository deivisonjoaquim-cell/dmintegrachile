import {
  getDoc,
  getDocFromCache,
  getDocs,
  getDocsFromCache,
  type DocumentData,
  type DocumentReference,
  type DocumentSnapshot,
  type Query,
  type QuerySnapshot,
} from 'firebase/firestore';

export const QUOTA_COOLDOWN_MS = 30 * 60 * 1000; // 30 minutes cooldown after resource-exhausted
export const PUBLIC_CATALOG_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours local snapshot TTL (busted on admin edits)
export const STAFF_WORKSPACE_CACHE_TTL_MS = 45 * 60 * 1000; // 45 minutes workspace TTL (patched in-place on writes)
export const PORTAL_DATA_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes client portal memory cache TTL
export const BACKUP_POLICY_CACHE_TTL_MS = 60 * 60 * 1000; // 60 minutes backup policy TTL
export const SEED_SCHEMA_VERSION = '2026-12-v1';

const QUOTA_COOLDOWN_KEY = 'dm_firestore_quota_cooldown_until_v1';
const SEED_VERSION_KEY = 'dm_firestore_seed_schema_version_v1';
const WORKSPACE_CACHE_PREFIX = 'dm_staff_workspace_cache_v1_';
const BACKUP_POLICY_CACHE_KEY = 'dm_backup_policy_cache_v1';
const MAX_WORKSPACE_STORAGE_CHARS = 1_800_000;

export interface QuotaGuardState {
  cooldownUntilMs: number;
  active: boolean;
  lastErrorAtMs: number | null;
  lastReason: string | null;
}

type QuotaGuardListener = (state: QuotaGuardState) => void;

const listeners = new Set<QuotaGuardListener>();
let memoryCooldownUntilMs = 0;
let memoryLastErrorAtMs: number | null = null;
let memoryLastReason: string | null = null;
let memoryCompletedSeedVersion: string | null = null;

function readLocalStorageItem(key: string): string | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeLocalStorageItem(key: string, value: string): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function removeLocalStorageItem(key: string): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

function readPersistedCooldownUntil(): number {
  const raw = readLocalStorageItem(QUOTA_COOLDOWN_KEY);
  if (!raw) return memoryCooldownUntilMs;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return memoryCooldownUntilMs;
  return Math.max(memoryCooldownUntilMs, parsed);
}

function emitState(nowMs = Date.now()): void {
  const state = getQuotaGuardState(nowMs);
  for (const listener of listeners) {
    try {
      listener(state);
    } catch {
      // never break callers
    }
  }
}

/**
 * Pure detector for Firestore quota exhaustion errors across raw FirebaseError,
 * Error strings, and JSON-wrapped `handleFirestoreError` payloads.
 */
export function isQuotaExceededError(error: unknown): boolean {
  if (!error) return false;
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : typeof error === 'object' && error !== null && 'message' in error
          ? String((error as { message?: unknown }).message || '')
          : String(error);

  const combined = `${code} ${message}`.toLowerCase();
  return (
    combined.includes('resource-exhausted') ||
    combined.includes('resource_exhausted') ||
    combined.includes('quota exceeded') ||
    combined.includes('quota limit')
  );
}

export function isOfflineOrCacheMissError(error: unknown): boolean {
  if (!error) return false;
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  const msg = error instanceof Error ? error.message : String(error);
  const lower = `${code} ${msg}`.toLowerCase();
  return (
    lower.includes('unavailable') ||
    lower.includes('client is offline') ||
    lower.includes('failed to get document because the client is offline') ||
    lower.includes('failed to get document from cache') ||
    lower.includes('network-request-failed')
  );
}

export function getQuotaGuardState(nowMs = Date.now()): QuotaGuardState {
  const cooldownUntilMs = readPersistedCooldownUntil();
  const active = cooldownUntilMs > nowMs;
  return {
    cooldownUntilMs: active ? cooldownUntilMs : 0,
    active,
    lastErrorAtMs: memoryLastErrorAtMs,
    lastReason: memoryLastReason,
  };
}

export function isQuotaCooldownActive(nowMs = Date.now()): boolean {
  return readPersistedCooldownUntil() > nowMs;
}

export function getQuotaCooldownRemainingMs(nowMs = Date.now()): number {
  const until = readPersistedCooldownUntil();
  return until > nowMs ? until - nowMs : 0;
}

export function markQuotaExceeded(reason?: string, nowMs = Date.now(), cooldownMs = QUOTA_COOLDOWN_MS): void {
  const nextUntil = nowMs + Math.max(1_000, cooldownMs);
  memoryCooldownUntilMs = Math.max(memoryCooldownUntilMs, nextUntil);
  memoryLastErrorAtMs = nowMs;
  if (reason) {
    memoryLastReason = reason.slice(0, 300);
  }
  writeLocalStorageItem(QUOTA_COOLDOWN_KEY, String(memoryCooldownUntilMs));
  emitState(nowMs);
}

export function clearQuotaCooldown(): void {
  memoryCooldownUntilMs = 0;
  memoryLastErrorAtMs = null;
  memoryLastReason = null;
  removeLocalStorageItem(QUOTA_COOLDOWN_KEY);
  emitState();
}

export function subscribeQuotaGuard(listener: QuotaGuardListener): () => void {
  listeners.add(listener);
  listener(getQuotaGuardState());
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Pure TTL checker used for public catalog snapshots, staff workspace cache, and backup policy cache.
 */
export function isCacheFresh(savedAtIso: string | number | null | undefined, ttlMs: number, nowMs = Date.now()): boolean {
  if (!savedAtIso || ttlMs <= 0) return false;
  const ts = typeof savedAtIso === 'number' ? savedAtIso : Date.parse(savedAtIso);
  if (!Number.isFinite(ts) || ts <= 0) return false;
  const ageMs = nowMs - ts;
  return ageMs >= 0 && ageMs < ttlMs;
}

/**
 * Persisted sentinel preventing idempotent seed routines from scanning 10 collections on every admin login.
 */
export function hasCompletedSeedVersion(version = SEED_SCHEMA_VERSION): boolean {
  if (memoryCompletedSeedVersion === version) return true;
  const stored = readLocalStorageItem(SEED_VERSION_KEY);
  if (stored === version) {
    memoryCompletedSeedVersion = version;
    return true;
  }
  return false;
}

export function markCompletedSeedVersion(version = SEED_SCHEMA_VERSION): void {
  memoryCompletedSeedVersion = version;
  writeLocalStorageItem(SEED_VERSION_KEY, version);
}

export function resetCompletedSeedVersion(): void {
  memoryCompletedSeedVersion = null;
  removeLocalStorageItem(SEED_VERSION_KEY);
}

/**
 * Quota-safe `getDoc`: serves directly from IndexedDB local cache during quota cooldown,
 * and falls back seamlessly to local cache if a live read hits `resource-exhausted` or offline.
 * Critical auth/session reads can pass `bypassCooldown: true` so a stale local cooldown never locks login.
 */
export async function safeGetDoc<T = DocumentData>(
  ref: DocumentReference<T>,
  options?: { preferCache?: boolean; bypassCooldown?: boolean },
): Promise<DocumentSnapshot<T>> {
  const shouldUseCooldownCache = !options?.bypassCooldown && isQuotaCooldownActive();
  if (options?.preferCache || shouldUseCooldownCache) {
    try {
      return await getDocFromCache(ref);
    } catch {
      if (shouldUseCooldownCache) {
        throw new Error('resource-exhausted: Firestore em modo de proteção de cota (cache local indisponível para este item).');
      }
    }
  }
  try {
    const snap = await getDoc(ref);
    if (options?.bypassCooldown && isQuotaCooldownActive()) {
      clearQuotaCooldown();
    }
    return snap;
  } catch (err) {
    if (isQuotaExceededError(err)) {
      markQuotaExceeded(err instanceof Error ? err.message : String(err));
      try {
        return await getDocFromCache(ref);
      } catch {
        throw err;
      }
    }
    if (isOfflineOrCacheMissError(err)) {
      try {
        return await getDocFromCache(ref);
      } catch {
        throw err;
      }
    }
    throw err;
  }
}

/**
 * Quota-safe `getDocs`: serves directly from IndexedDB local cache during quota cooldown,
 * and falls back seamlessly to local cache if a live query hits `resource-exhausted` or offline.
 */
export async function safeGetDocs<T = DocumentData>(
  q: Query<T>,
  options?: { preferCache?: boolean },
): Promise<QuerySnapshot<T>> {
  if (options?.preferCache || isQuotaCooldownActive()) {
    try {
      return await getDocsFromCache(q);
    } catch {
      if (isQuotaCooldownActive()) {
        throw new Error('resource-exhausted: Firestore em modo de proteção de cota (cache local indisponível para esta lista).');
      }
    }
  }
  try {
    return await getDocs(q);
  } catch (err) {
    if (isQuotaExceededError(err)) {
      markQuotaExceeded(err instanceof Error ? err.message : String(err));
      try {
        return await getDocsFromCache(q);
      } catch {
        throw err;
      }
    }
    if (isOfflineOrCacheMissError(err)) {
      try {
        return await getDocsFromCache(q);
      } catch {
        throw err;
      }
    }
    throw err;
  }
}

/**
 * Strips huge inline base64 strings before saving a fallback snapshot to localStorage
 * so workspace data stays compact and always fits browser storage limits.
 */
export function compactForLocalCache<T>(value: T, maxStringLength = 16_000): T {
  const visit = (node: unknown): unknown => {
    if (typeof node === 'string') {
      if (node.length > maxStringLength && node.startsWith('data:')) {
        return '';
      }
      return node;
    }
    if (Array.isArray(node)) {
      return node.map(visit);
    }
    if (node && typeof node === 'object') {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
        out[k] = visit(v);
      }
      return out;
    }
    return node;
  };
  return visit(value) as T;
}

export interface CachedWorkspaceEnvelope<T> {
  savedAt: string;
  role: string;
  data: T;
}

export function saveStaffWorkspaceCache<T>(role: string, data: T, nowMs = Date.now()): boolean {
  const key = `${WORKSPACE_CACHE_PREFIX}${role}`;
  const envelope: CachedWorkspaceEnvelope<T> = {
    savedAt: new Date(nowMs).toISOString(),
    role,
    data: compactForLocalCache(data),
  };
  try {
    const serialized = JSON.stringify(envelope);
    if (serialized.length > MAX_WORKSPACE_STORAGE_CHARS) {
      return false;
    }
    return writeLocalStorageItem(key, serialized);
  } catch {
    return false;
  }
}

export function loadStaffWorkspaceCache<T>(role: string): CachedWorkspaceEnvelope<T> | null {
  const key = `${WORKSPACE_CACHE_PREFIX}${role}`;
  const raw = readLocalStorageItem(key);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as CachedWorkspaceEnvelope<T>;
    if (!parsed || typeof parsed !== 'object' || !parsed.data || typeof parsed.savedAt !== 'string') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearStaffWorkspaceCache(role?: string): void {
  if (role) {
    removeLocalStorageItem(`${WORKSPACE_CACHE_PREFIX}${role}`);
    return;
  }
  for (const r of ['admin', 'consultor', 'assistente']) {
    removeLocalStorageItem(`${WORKSPACE_CACHE_PREFIX}${r}`);
  }
}

export interface CachedBackupPolicyEnvelope<T> {
  savedAt: string;
  policy: T;
}

export function saveBackupPolicyCache<T>(policy: T, nowMs = Date.now()): boolean {
  try {
    return writeLocalStorageItem(
      BACKUP_POLICY_CACHE_KEY,
      JSON.stringify({ savedAt: new Date(nowMs).toISOString(), policy }),
    );
  } catch {
    return false;
  }
}

export function loadBackupPolicyCache<T>(ttlMs = BACKUP_POLICY_CACHE_TTL_MS, nowMs = Date.now()): T | null {
  const raw = readLocalStorageItem(BACKUP_POLICY_CACHE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as CachedBackupPolicyEnvelope<T>;
    if (!parsed || !parsed.policy || !isCacheFresh(parsed.savedAt, ttlMs, nowMs)) {
      return null;
    }
    return parsed.policy;
  } catch {
    return null;
  }
}

export function clearBackupPolicyCache(): void {
  removeLocalStorageItem(BACKUP_POLICY_CACHE_KEY);
}
