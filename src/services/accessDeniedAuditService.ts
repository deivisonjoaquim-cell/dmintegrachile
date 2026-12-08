import {
  collection,
  doc,
  limit,
  orderBy,
  query,
  setDoc,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import type { AccessDeniedLog } from '../types/domain';
import {
  diagnoseAccessDeniedAttempt,
  parseFirestoreTargetPath,
} from '../utils/accessDeniedDiagnostics';
import {
  isQuotaCooldownActive,
  isQuotaExceededError,
  markQuotaExceeded,
  safeGetDocs,
} from '../utils/firestoreQuotaGuard';
import { sanitizeFirestoreData } from '../utils/firestoreUtils';

function makeAccessDeniedLogId(): string {
  const rnd = Math.random().toString(36).slice(2, 10);
  return `adl_${Date.now().toString(36)}_${rnd}`;
}

export interface AccessDeniedRuntimeContext {
  userRole?: string;
  userStatus?: string;
  userClientId?: string;
  portalClientId?: string;
  portalClientUserId?: string;
  portalClientUnlocked?: boolean;
}

type ContextProvider = () => AccessDeniedRuntimeContext | null;

let runtimeContextProvider: ContextProvider | null = null;

// Proteção Spark Free Tier: deduplica e limita gravações de logs de acesso negado por sessão
const DEDUPE_WINDOW_MS = 5 * 60 * 1000; // 5 minutos por (uid + operação + caminho)
const MAX_LOGS_PER_SESSION = 8;
const CACHE_TTL_MS = 2 * 60 * 1000; // Cache de 2 min no painel admin (evita leituras repetidas)

const recentLoggedKeys = new Map<string, number>();
let sessionWriteCount = 0;
let cachedDeniedLogs: { fetchedAtMs: number; items: AccessDeniedLog[] } | null = null;

export function registerAccessDeniedContextProvider(provider: ContextProvider): void {
  runtimeContextProvider = provider;
}

export function clearAccessDeniedLogsCache(): void {
  cachedDeniedLogs = null;
}

function resolveProviderKind(): 'google' | 'password' | 'other' {
  const providers = (auth.currentUser?.providerData || []).map((p) => p?.providerId);
  if (providers.includes('google.com')) return 'google';
  if (providers.includes('password')) return 'password';
  return 'other';
}

function normalizeOperation(op?: string): AccessDeniedLog['operation'] {
  const lower = (op || 'write').trim().toLowerCase();
  if (
    lower === 'get' ||
    lower === 'list' ||
    lower === 'create' ||
    lower === 'update' ||
    lower === 'delete' ||
    lower === 'write'
  ) {
    return lower;
  }
  return 'write';
}

/**
 * Registra de forma assíncrona e econômica (não-bloqueante e com deduplicação) uma tentativa
 * de acesso negado na coleção imutável `accessDeniedLogs` para diagnóstico no Painel Admin.
 */
export async function recordAccessDeniedEvent(params: {
  operation?: string;
  targetPath?: string | null;
  source?: string;
  errorSummary?: string;
  errorCode?: string;
}): Promise<void> {
  if (typeof window === 'undefined') return;
  if (isQuotaCooldownActive()) return;
  if (sessionWriteCount >= MAX_LOGS_PER_SESSION) return;

  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.uid) return;
  const normalizedEmail = (fbUser.email || '').trim().toLowerCase();
  if (!normalizedEmail || normalizedEmail.length < 3) return;

  const parsed = parseFirestoreTargetPath(params.targetPath);
  // Nunca registra erros da própria coleção para evitar recursão infinita
  if (parsed.targetCollection === 'accessDeniedLogs') return;

  const op = normalizeOperation(params.operation);
  const nowMs = Date.now();
  const dedupeKey = `${fbUser.uid}|${op}|${parsed.targetPath}`;
  const lastLogged = recentLoggedKeys.get(dedupeKey) || 0;
  if (nowMs - lastLogged < DEDUPE_WINDOW_MS) {
    return;
  }
  recentLoggedKeys.set(dedupeKey, nowMs);

  const ctx = runtimeContextProvider ? runtimeContextProvider() : null;
  const authProvider = resolveProviderKind();
  const originRoute = (window.location.pathname || '/').slice(0, 120);
  const userRole = (ctx?.userRole || 'desconhecido').slice(0, 40);
  const userStatus = (ctx?.userStatus || 'desconhecido').slice(0, 40);
  const userClientId = (ctx?.userClientId || '').slice(0, 128);

  const verdict = diagnoseAccessDeniedAttempt({
    actorUid: fbUser.uid,
    actorEmail: normalizedEmail,
    emailVerified: fbUser.emailVerified === true,
    authProvider,
    userRole,
    userStatus,
    userClientId,
    portalClientId: ctx?.portalClientId,
    portalClientUserId: ctx?.portalClientUserId,
    portalClientUnlocked: ctx?.portalClientUnlocked,
    operation: op,
    targetPath: parsed.targetPath,
    originRoute,
    source: params.source,
    errorSummary: params.errorSummary,
  });

  const logId = makeAccessDeniedLogId();
  const payload: AccessDeniedLog = {
    id: logId,
    actorUid: fbUser.uid.slice(0, 128),
    actorEmail: normalizedEmail.slice(0, 200),
    emailVerified: fbUser.emailVerified === true,
    authProvider,
    userRole,
    userStatus,
    ...(userClientId ? { userClientId } : {}),
    operation: op,
    targetPath: parsed.targetPath,
    targetCollection: parsed.targetCollection,
    ...(parsed.targetDocId ? { targetDocId: parsed.targetDocId } : {}),
    originRoute,
    source: (params.source || 'firestore').slice(0, 80),
    errorCode: (params.errorCode || 'permission-denied').slice(0, 60),
    errorSummary: (params.errorSummary || 'Missing or insufficient permissions.').slice(0, 300),
    conflictOrigin: verdict.conflictOrigin,
    probableCause: verdict.probableCause.slice(0, 500),
    recommendedAction: verdict.recommendedAction.slice(0, 400),
    createdAt: new Date(nowMs).toISOString(),
  };

  sessionWriteCount += 1;
  try {
    await setDoc(doc(db, 'accessDeniedLogs', logId), sanitizeFirestoreData(payload));
    cachedDeniedLogs = null;
  } catch (err) {
    if (isQuotaExceededError(err)) {
      markQuotaExceeded(err instanceof Error ? err.message : String(err));
    }
    // Non-blocking: falha no log nunca pode quebrar a experiência do usuário
  }
}

/**
 * Busca sob demanda (com cache de 2 min e sem onSnapshot permanente) os registros recentes
 * de tentativas de acesso negado para o Painel Administrativo (Admin / Consultor).
 */
export async function fetchAccessDeniedLogsCached(
  options?: { force?: boolean; maxDocs?: number },
): Promise<AccessDeniedLog[]> {
  if (!auth.currentUser) return [];
  const nowMs = Date.now();
  if (
    !options?.force &&
    cachedDeniedLogs &&
    nowMs - cachedDeniedLogs.fetchedAtMs < CACHE_TTL_MS
  ) {
    return cachedDeniedLogs.items;
  }
  if (isQuotaCooldownActive()) {
    return cachedDeniedLogs?.items || [];
  }

  const maxDocs = Math.min(Math.max(options?.maxDocs ?? 80, 10), 120);
  try {
    const snap = await safeGetDocs(
      query(collection(db, 'accessDeniedLogs'), orderBy('createdAt', 'desc'), limit(maxDocs)),
    );
    const items: AccessDeniedLog[] = snap.docs.map((d) => ({
      ...(d.data() as AccessDeniedLog),
      id: (d.data() as AccessDeniedLog).id || d.id,
    }));
    cachedDeniedLogs = { fetchedAtMs: nowMs, items };
    return items;
  } catch (err) {
    if (isQuotaExceededError(err)) {
      markQuotaExceeded(err instanceof Error ? err.message : String(err));
      return cachedDeniedLogs?.items || [];
    }
    throw err;
  }
}
