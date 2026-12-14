import type { AuthProviderKind, UserProfile, UserRole } from '../types/domain';

export const STAFF_ROLES: readonly UserRole[] = ['admin', 'consultor', 'assistente'];

export function isStaffRole(role?: string | null): role is 'admin' | 'consultor' | 'assistente' {
  return role === 'admin' || role === 'consultor' || role === 'assistente';
}

export function isActiveStaffProfile(profile?: Pick<UserProfile, 'role' | 'status'> | null): boolean {
  return Boolean(profile && isStaffRole(profile.role) && profile.status === 'ativo');
}

export interface ResolveUserProfileInput {
  uid: string;
  email: string;
  displayName?: string | null;
  photoURL?: string | null;
  authProvider?: AuthProviderKind;
  isAdminEmail: boolean;
  existingData?: Partial<UserProfile> | null;
  nowIso: string;
}

export interface ResolvedUserProfileResult {
  profile: UserProfile;
  needsCreate: boolean;
  needsAdminRepair: boolean;
}

/**
 * Resolve de forma determinística o perfil e as permissões de um usuário autenticado
 * a partir do documento persistido em `users/{uid}` e das regras de papel da conta.
 */
export function resolveUserProfileFromFirestoreData(
  input: ResolveUserProfileInput,
): ResolvedUserProfileResult {
  const normalizedEmail = (input.email || '').trim().toLowerCase();
  const fallbackName = (input.displayName || normalizedEmail.split('@')[0] || 'Usuário').slice(0, 200);
  const fallbackPhoto = (input.photoURL || '').slice(0, 1000);

  if (!input.existingData) {
    const profile: UserProfile = {
      uid: input.uid,
      nome: fallbackName,
      email: normalizedEmail,
      fotoUrl: fallbackPhoto,
      ...(input.authProvider ? { authProvider: input.authProvider } : {}),
      role: input.isAdminEmail ? 'admin' : 'cliente',
      status: input.isAdminEmail ? 'ativo' : 'pendente',
      lastLoginAt: input.nowIso,
      createdAt: input.nowIso,
      updatedAt: input.nowIso,
    };
    return { profile, needsCreate: true, needsAdminRepair: false };
  }

  const existing = input.existingData;
  const rawRole = typeof existing.role === 'string' ? existing.role.trim().toLowerCase() : '';
  const resolvedRole: UserRole =
    rawRole === 'admin' || rawRole === 'consultor' || rawRole === 'assistente' || rawRole === 'cliente'
      ? rawRole
      : input.isAdminEmail
        ? 'admin'
        : 'cliente';

  const rawStatus = typeof existing.status === 'string' ? existing.status.trim().toLowerCase() : '';
  const resolvedStatus: UserProfile['status'] =
    rawStatus === 'ativo' || rawStatus === 'pendente' || rawStatus === 'inativo'
      ? rawStatus
      : isStaffRole(resolvedRole) || input.isAdminEmail
        ? 'ativo'
        : 'pendente';

  const baseProfile: UserProfile = {
    ...existing,
    uid: existing.uid || input.uid,
    nome: existing.nome || fallbackName,
    email: (existing.email || normalizedEmail).trim().toLowerCase(),
    fotoUrl: existing.fotoUrl ?? fallbackPhoto,
    ...(existing.authProvider || input.authProvider
      ? { authProvider: existing.authProvider || input.authProvider }
      : {}),
    role: resolvedRole,
    status: resolvedStatus,
    createdAt: existing.createdAt || input.nowIso,
    updatedAt: existing.updatedAt || input.nowIso,
  };

  const needsAdminRepair =
    input.isAdminEmail &&
    (baseProfile.role !== 'admin' || baseProfile.status !== 'ativo' || !existing.uid);

  if (needsAdminRepair) {
    return {
      profile: {
        ...baseProfile,
        uid: input.uid,
        nome: (baseProfile.nome || input.displayName || 'Administrador').slice(0, 200),
        email: normalizedEmail || baseProfile.email,
        role: 'admin',
        status: 'ativo',
        updatedAt: input.nowIso,
      },
      needsCreate: false,
      needsAdminRepair: true,
    };
  }

  return {
    profile: baseProfile,
    needsCreate: false,
    needsAdminRepair: false,
  };
}

/**
 * Detecta se houve alteração de permissão (`role`, `status` ou `clientId`) em `users/{uid}`
 * que exija atualização automática do estado de autenticação/token em tempo real.
 */
export function hasAuthPermissionDelta(
  current: Pick<UserProfile, 'role' | 'status' | 'clientId'> | null | undefined,
  incoming: Partial<Pick<UserProfile, 'role' | 'status' | 'clientId'>> | null | undefined,
): boolean {
  if (!current || !incoming) return false;
  const nextRole =
    incoming.role === 'admin' ||
    incoming.role === 'consultor' ||
    incoming.role === 'assistente' ||
    incoming.role === 'cliente'
      ? incoming.role
      : current.role;
  const nextStatus =
    incoming.status === 'ativo' || incoming.status === 'pendente' || incoming.status === 'inativo'
      ? incoming.status
      : current.status;
  const currentClientId = (current.clientId ?? '').trim();
  const nextClientId =
    typeof incoming.clientId === 'string' ? incoming.clientId.trim() : currentClientId;

  return (
    nextRole !== current.role ||
    nextStatus !== current.status ||
    nextClientId !== currentClientId
  );
}

/**
 * Determina se uma sincronização do Portal do Cliente deve exibir a tela bloqueante
 * "Sincronizando Portal do Cliente...". Só bloqueia na carga inicial do UID;
 * re-sincronizações em segundo plano para o mesmo UID jamais desmontam o portal.
 */
export function shouldShowBlockingPortalSyncLoading(params: {
  uid: string | null | undefined;
  lastSyncedUid: string | null | undefined;
  silent?: boolean;
}): boolean {
  if (!params.uid || params.silent) return false;
  return params.lastSyncedUid !== params.uid;
}

/**
 * Evita reescritas redundantes em `users/{uid}` quando o documento persistido no servidor
 * já possui `clientId` e `status` corretos (impedindo loops `updateDoc -> onSnapshot -> resync`).
 */
export function shouldWriteUserClientLinkDoc(params: {
  hasPersistedUserDoc: boolean;
  needsUserDocUpdate: boolean;
}): boolean {
  return !params.hasPersistedUserDoc || params.needsUserDocUpdate;
}

export const MIN_NOTIF_PORTAL_REFRESH_INTERVAL_MS = 5000;
export const STALE_NOTIF_GRACE_WINDOW_MS = 10000;

export interface NotificationSnapshotEvaluation {
  nextInitialLoaded: boolean;
  freshUnreadIds: string[];
  shouldNotify: boolean;
  shouldRefreshPortal: boolean;
}

/**
 * Avalia um snapshot de `clientNotifications` de forma determinística, evitando que
 * a transição inicial `cache vazio -> servidor` dispare recargas ou toasts em loop
 * para notificações antigas já existentes antes da abertura do portal.
 */
export function evaluateClientNotificationSnapshot(params: {
  items: Array<{ id: string; lida?: boolean; createdAt?: string }>;
  fromCache: boolean;
  initialLoaded: boolean;
  seenIds: ReadonlySet<string>;
  sessionStartedAtMs: number;
  lastRefreshAtMs: number;
  nowMs: number;
}): NotificationSnapshotEvaluation {
  const {
    items,
    fromCache,
    initialLoaded,
    seenIds,
    sessionStartedAtMs,
    lastRefreshAtMs,
    nowMs,
  } = params;

  if (!initialLoaded) {
    // Se o primeiro snapshot veio vazio do cache local, aguarda a hidratação real do servidor
    // para popular `seenIds` sem disparar falso alerta ou recarga da tela.
    if (fromCache && items.length === 0) {
      return {
        nextInitialLoaded: false,
        freshUnreadIds: [],
        shouldNotify: false,
        shouldRefreshPortal: false,
      };
    }
    return {
      nextInitialLoaded: true,
      freshUnreadIds: [],
      shouldNotify: false,
      shouldRefreshPortal: false,
    };
  }

  const freshUnread = items.filter((item) => {
    if (item.lida || seenIds.has(item.id)) return false;
    if (item.createdAt) {
      const createdMs = Date.parse(item.createdAt);
      if (Number.isFinite(createdMs) && createdMs < sessionStartedAtMs - STALE_NOTIF_GRACE_WINDOW_MS) {
        return false;
      }
    }
    return true;
  });

  if (freshUnread.length === 0) {
    return {
      nextInitialLoaded: true,
      freshUnreadIds: [],
      shouldNotify: false,
      shouldRefreshPortal: false,
    };
  }

  const canRefresh = nowMs - lastRefreshAtMs >= MIN_NOTIF_PORTAL_REFRESH_INTERVAL_MS;
  return {
    nextInitialLoaded: true,
    freshUnreadIds: freshUnread.map((item) => item.id),
    shouldNotify: true,
    shouldRefreshPortal: canRefresh,
  };
}

/**
 * Seleciona o processo principal do cliente priorizando o caso que efetivamente possui
 * documentos no checklist em tempo real (evita selecionar um caso vazio quando há mais de um).
 */
export function selectPrimaryClientCase<T extends { id: string; updatedAt?: string; createdAt?: string }>(
  cases: T[],
  docs: Array<{ caseId?: string }>,
): T | null {
  if (cases.length === 0) return null;
  if (cases.length === 1 || docs.length === 0) return cases[0];

  const counts = new Map<string, number>();
  for (const d of docs) {
    if (d.caseId) {
      counts.set(d.caseId, (counts.get(d.caseId) || 0) + 1);
    }
  }
  const sorted = [...cases].sort((a, b) => {
    const aCount = counts.get(a.id) || 0;
    const bCount = counts.get(b.id) || 0;
    if (aCount > 0 && bCount === 0) return -1;
    if (bCount > 0 && aCount === 0) return 1;
    return (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || '');
  });
  return sorted[0] || cases[0];
}

/**
 * Gera uma chave determinística para impedir retentativas em loop de vínculo
 * `users/{uid} <-> clients/{clientId}` para o mesmo estado de liberação.
 */
export function buildClientLinkAttemptKey(params: {
  uid: string;
  clientId: string;
  portalLiberado: boolean;
}): string {
  return `${params.uid}::${params.clientId}::${params.portalLiberado ? '1' : '0'}`;
}

/**
 * Determina se o listener em tempo real deve disparar o vínculo automático
 * `linkGoogleUserToClientOrLead`, bloqueando loops infinitos caso a tentativa
 * já tenha sido executada para o mesmo `(uid, clientId, portalLiberado)`.
 */
export function shouldAttemptClientAutoLink(params: {
  userProfile: Pick<UserProfile, 'uid' | 'role' | 'status' | 'clientId'> | null | undefined;
  client: { id: string; portalLiberado?: boolean; arquivado?: boolean; userId?: string } | null | undefined;
  attemptedKeys: ReadonlySet<string>;
}): { shouldAttempt: boolean; key: string | null } {
  const { userProfile, client, attemptedKeys } = params;
  if (!userProfile || !client) return { shouldAttempt: false, key: null };
  if (userProfile.role !== 'cliente' || userProfile.status === 'inativo') {
    return { shouldAttempt: false, key: null };
  }
  if (client.portalLiberado !== true || client.arquivado === true) {
    return { shouldAttempt: false, key: null };
  }
  const needsCommit =
    userProfile.clientId !== client.id ||
    userProfile.status !== 'ativo' ||
    !client.userId;
  if (!needsCommit) {
    return { shouldAttempt: false, key: null };
  }
  const key = buildClientLinkAttemptKey({
    uid: userProfile.uid,
    clientId: client.id,
    portalLiberado: true,
  });
  if (attemptedKeys.has(key)) {
    return { shouldAttempt: false, key };
  }
  return { shouldAttempt: true, key };
}

/**
 * Resolve o estágio do Portal do Cliente sem jamais prender a interface
 * em estado infinito de 'loading' caso o vínculo do perfil não consiga
 * atualizar `users/{uid}.clientId` em uma tentativa anterior.
 */
export function resolveSafePortalStage(params: {
  authLoading: boolean;
  portalAccessLoading: boolean;
  userProfile: Pick<UserProfile, 'role' | 'status' | 'clientId'> | null | undefined;
  portalAccessKind: 'unauthenticated' | 'inactive' | 'active_paid' | 'pending_release' | 'free_diagnostic_only' | 'no_record' | null;
  portalAccessClientId?: string | null;
  linkAttemptExhausted: boolean;
}): 'loading' | 'unauthenticated' | 'gratuito' | 'pendente' | 'contratado' | 'inativo' {
  const {
    authLoading,
    portalAccessLoading,
    userProfile,
    portalAccessKind,
    portalAccessClientId,
    linkAttemptExhausted,
  } = params;

  if (authLoading) return 'loading';
  if (!userProfile || userProfile.role !== 'cliente') return 'unauthenticated';
  if (portalAccessLoading) return 'loading';
  if (!portalAccessKind || portalAccessKind === 'unauthenticated') return 'unauthenticated';
  if (portalAccessKind === 'inactive') return 'inativo';
  if (portalAccessKind === 'active_paid') {
    if (portalAccessClientId && userProfile.clientId !== portalAccessClientId) {
      return linkAttemptExhausted ? 'pendente' : 'loading';
    }
    return 'contratado';
  }
  if (portalAccessKind === 'pending_release') return 'pendente';
  return 'gratuito';
}


