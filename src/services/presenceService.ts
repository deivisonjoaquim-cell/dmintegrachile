import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import type {
  AuthProviderKind,
  PresencePortalStage,
  UserPresence,
  UserProfile,
  UserRole,
} from '../types/domain';
import {
  isQuotaCooldownActive,
  isQuotaExceededError,
  markQuotaExceeded,
  safeGetDocs,
} from '../utils/firestoreQuotaGuard';
import { sanitizeFirestoreData } from '../utils/firestoreUtils';
import {
  detectPresenceDeviceType,
  formatCurrentSectionLabel,
} from '../utils/userPresenceModel';

type PortalSectionListener = (tab: string | null) => void;
let currentPortalTabMemo: string | null = null;
const portalTabListeners = new Set<PortalSectionListener>();

/**
 * Permite que PortalClientePage reporte a aba ativa (ex.: "documentos", "simulador")
 * sem causar re-renders em AppContext.
 */
export function reportActiveClientPortalTab(tab: string | null): void {
  if (currentPortalTabMemo === tab) return;
  currentPortalTabMemo = tab;
  portalTabListeners.forEach((fn) => fn(tab));
}

export function getReportedClientPortalTab(): string | null {
  return currentPortalTabMemo;
}

export function subscribeClientPortalTabChanges(fn: PortalSectionListener): () => void {
  portalTabListeners.add(fn);
  return () => {
    portalTabListeners.delete(fn);
  };
}

const MIN_PRESENCE_WRITE_GAP_MS = 30_000; // Nunca grava presença mais de 1x a cada 30s (exceto logout/offline)
const SAME_FINGERPRINT_SKIP_MS = 150_000; // Se nada mudou, aguarda 2m30s antes de renovar heartbeat
const REGISTERED_USERS_CACHE_TTL_MS = 5 * 60 * 1000; // Cache de 5 min para lista de usuários (evita onSnapshot permanente de 250 docs)

let activeSessionStartedIso: string | null = null;
let activeSessionUid: string | null = null;
let lastPublishedFingerprint = '';
let lastPublishedAtMs = 0;

let cachedRegisteredUsers: { fetchedAtMs: number; list: UserProfile[] } | null = null;

function ensureSessionStartedIso(uid: string, nowIso: string): string {
  if (activeSessionUid !== uid || !activeSessionStartedIso) {
    activeSessionUid = uid;
    activeSessionStartedIso = nowIso;
  }
  return activeSessionStartedIso;
}

export function resetLocalPresenceSession(): void {
  activeSessionUid = null;
  activeSessionStartedIso = null;
  lastPublishedFingerprint = '';
  lastPublishedAtMs = 0;
  currentPortalTabMemo = null;
}

export function invalidateRegisteredUsersCache(): void {
  cachedRegisteredUsers = null;
}

export async function fetchRegisteredUsersCached(force = false): Promise<UserProfile[]> {
  if (!auth.currentUser) return [];
  const nowMs = Date.now();
  if (!force && cachedRegisteredUsers && nowMs - cachedRegisteredUsers.fetchedAtMs < REGISTERED_USERS_CACHE_TTL_MS) {
    return cachedRegisteredUsers.list;
  }
  if (isQuotaCooldownActive()) {
    return cachedRegisteredUsers?.list || [];
  }
  const snap = await safeGetDocs(query(collection(db, 'users'), limit(120)));
  const list: UserProfile[] = snap.docs.map((d) => ({
    ...(d.data() as UserProfile),
    uid: (d.data() as UserProfile).uid || d.id,
  }));
  cachedRegisteredUsers = { fetchedAtMs: nowMs, list };
  return list;
}

export async function publishUserPresenceHeartbeat(params: {
  profile: UserProfile;
  authProvider: AuthProviderKind;
  pathname: string;
  portalTab?: string | null;
  portalStage?: PresencePortalStage;
  online?: boolean;
  force?: boolean;
}): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== params.profile.uid) return;
  if (isQuotaCooldownActive()) return;

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const online = params.online !== false;
  const sessionStartedAt = ensureSessionStartedIso(params.profile.uid, nowIso);

  const section = formatCurrentSectionLabel({
    pathname: params.pathname,
    portalTab: params.portalTab ?? currentPortalTabMemo,
    portalStage: params.portalStage,
    role: params.profile.role,
  });

  const deviceType = detectPresenceDeviceType(
    typeof navigator !== 'undefined' ? navigator.userAgent : '',
    typeof window !== 'undefined' ? window.innerWidth : undefined,
  );

  const fingerprint = [
    params.profile.uid,
    online ? '1' : '0',
    section.currentPath,
    section.currentSection,
    params.portalStage || '',
    params.profile.clientId || '',
  ].join('|');

  const elapsedMs = nowMs - lastPublishedAtMs;
  // Proteção Spark Free Tier: evita rajadas de escritas ao alternar abas/rotas rapidamente
  if (online && lastPublishedAtMs > 0) {
    if (fingerprint === lastPublishedFingerprint && elapsedMs < SAME_FINGERPRINT_SKIP_MS) {
      return;
    }
    if (!params.force && elapsedMs < MIN_PRESENCE_WRITE_GAP_MS) {
      return;
    }
  }

  const normalizedEmail = (params.profile.email || auth.currentUser.email || '').trim().toLowerCase();
  if (!normalizedEmail || normalizedEmail.length < 3) return;

  const payload: UserPresence = {
    uid: params.profile.uid.slice(0, 128),
    nome: (params.profile.nome || normalizedEmail.split('@')[0] || 'Usuário').slice(0, 200),
    email: normalizedEmail.slice(0, 200),
    role: params.profile.role,
    authProvider: params.authProvider,
    ...(params.profile.clientId ? { clientId: params.profile.clientId.slice(0, 128) } : {}),
    online,
    inClientPortal: online && section.inClientPortal,
    ...(params.portalStage ? { portalStage: params.portalStage } : {}),
    currentPath: section.currentPath,
    currentSection: section.currentSection,
    deviceType,
    lastSeenAt: nowIso,
    lastSeenMs: nowMs,
    sessionStartedAt,
    updatedAt: nowIso,
  };

  try {
    await setDoc(doc(db, 'userPresence', params.profile.uid), sanitizeFirestoreData(payload));
    lastPublishedFingerprint = fingerprint;
    lastPublishedAtMs = nowMs;
  } catch (err) {
    if (isQuotaExceededError(err)) {
      markQuotaExceeded(err instanceof Error ? err.message : String(err));
    }
    // Non-blocking: presença nunca deve interromper o uso do portal pelo cliente
  }
}

export async function markUserPresenceOffline(profile: UserProfile | null, authProvider: AuthProviderKind): Promise<void> {
  if (!profile) return;
  const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
  await publishUserPresenceHeartbeat({
    profile,
    authProvider,
    pathname,
    portalStage: profile.role === 'cliente' ? undefined : 'staff',
    online: false,
    force: true,
  });
  resetLocalPresenceSession();
}

export interface LivePresenceSubscriptionCallbacks {
  onUsers: (users: UserProfile[]) => void;
  onPresence: (presence: UserPresence[]) => void;
  onError?: (message: string) => void;
}

/**
 * Inscreve Admin ou Consultor de forma econômica (otimizada para plano gratuito Spark):
 * - `users`: leitura única com cache de 5 minutos (limit 120) — evita onSnapshot contínuo de 250+ docs;
 * - `userPresence`: onSnapshot leve (limit 60) pausado automaticamente quando a aba do navegador está oculta.
 */
export function subscribeLivePresenceAndUsers(
  role: UserRole,
  callbacks: LivePresenceSubscriptionCallbacks,
): Unsubscribe {
  if (role !== 'admin' && role !== 'consultor') {
    callbacks.onUsers([]);
    callbacks.onPresence([]);
    return () => {};
  }
  if (!auth.currentUser || isQuotaCooldownActive()) {
    return () => {};
  }

  let disposed = false;
  let unsubPresence: Unsubscribe | null = null;

  const refreshUsersOnce = async (force = false) => {
    try {
      const list = await fetchRegisteredUsersCached(force);
      if (!disposed) callbacks.onUsers(list);
    } catch (err) {
      if (isQuotaExceededError(err)) {
        markQuotaExceeded(err instanceof Error ? err.message : String(err));
      }
      if (!disposed) {
        callbacks.onError?.(err instanceof Error ? err.message : 'Erro ao carregar usuários cadastrados.');
      }
    }
  };

  const attachPresence = () => {
    if (disposed || unsubPresence || !auth.currentUser || isQuotaCooldownActive()) return;
    unsubPresence = onSnapshot(
      query(collection(db, 'userPresence'), limit(60)),
      (snap) => {
        const list: UserPresence[] = snap.docs.map((d) => ({
          ...(d.data() as UserPresence),
          uid: (d.data() as UserPresence).uid || d.id,
        }));
        callbacks.onPresence(list);
      },
      (err) => {
        if (isQuotaExceededError(err)) {
          markQuotaExceeded(err instanceof Error ? err.message : String(err));
        }
        callbacks.onError?.(err instanceof Error ? err.message : 'Erro ao escutar presença ao vivo.');
      },
    );
  };

  const detachPresence = () => {
    if (unsubPresence) {
      unsubPresence();
      unsubPresence = null;
    }
  };

  void refreshUsersOnce(false);
  if (typeof document === 'undefined' || document.visibilityState !== 'hidden') {
    attachPresence();
  }

  const onVisibilityChange = () => {
    if (disposed) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      detachPresence();
    } else {
      attachPresence();
      void refreshUsersOnce(false);
    }
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }

  return () => {
    disposed = true;
    detachPresence();
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
  };
}

