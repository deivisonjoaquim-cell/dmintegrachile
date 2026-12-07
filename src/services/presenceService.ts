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

let activeSessionStartedIso: string | null = null;
let activeSessionUid: string | null = null;
let lastPublishedFingerprint = '';
let lastPublishedAtMs = 0;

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
  if (auth.currentUser.emailVerified !== true) return;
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

  // Evita escritas redundantes em menos de 12s quando nada mudou
  if (!params.force && fingerprint === lastPublishedFingerprint && nowMs - lastPublishedAtMs < 12_000) {
    return;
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
 * Inscreve Admin ou Consultor em tempo real nas coleções `userPresence` (limit 150)
 * e `users` (limit 250) para visualizar cadastros e quem está online usando o Portal do Cliente.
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

  const unsubPresence = onSnapshot(
    query(collection(db, 'userPresence'), limit(150)),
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

  const unsubUsers = onSnapshot(
    query(collection(db, 'users'), limit(250)),
    (snap) => {
      const list: UserProfile[] = snap.docs.map((d) => ({
        ...(d.data() as UserProfile),
        uid: (d.data() as UserProfile).uid || d.id,
      }));
      callbacks.onUsers(list);
    },
    (err) => {
      if (isQuotaExceededError(err)) {
        markQuotaExceeded(err instanceof Error ? err.message : String(err));
      }
      callbacks.onError?.(err instanceof Error ? err.message : 'Erro ao escutar usuários cadastrados.');
    },
  );

  return () => {
    unsubPresence();
    unsubUsers();
  };
}
