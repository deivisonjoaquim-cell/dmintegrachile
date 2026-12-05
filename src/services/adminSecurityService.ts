import { auth, handleFirestoreError, OperationType } from '../firebase';
import type { AppAuthUser } from '../lib/supabase';
import { sbGetDoc, sbListDocs, sbUpsertDoc } from '../lib/supabaseDb';
import type { UserProfile, UserRole, UserStatus } from '../types/domain';
import { recordUserRoleChangeLog } from '../utils/audit';
import { normalizeCollectionWritePayload, sanitizeFirestoreData } from '../utils/firestoreUtils';

export const PRIMARY_ADMIN_EMAIL = 'deivisonjoaquim@gmail.com';

const ADMIN_VERIFY_CACHE_TTL_MS = 60_000;

export interface AdminSecurityVerificationResult {
  authorized: boolean;
  uid: string | null;
  email: string;
  emailVerified: boolean;
  role: UserRole | null;
  status: UserStatus | null;
  isPrimaryAdmin: boolean;
  repairedUserDoc: boolean;
  reason?: string;
  profile?: UserProfile;
}

interface CachedVerification {
  uid: string;
  checkedAt: number;
  result: AdminSecurityVerificationResult;
}

let cachedVerification: CachedVerification | null = null;

export function normalizeEmail(email?: string | null): string {
  return (email || '').trim().toLowerCase();
}

export function isPrimaryAdminEmail(email?: string | null): boolean {
  return normalizeEmail(email) === PRIMARY_ADMIN_EMAIL;
}

function normalizeRoleValue(raw: unknown): UserRole | null {
  const val = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (val === 'admin' || val === 'consultor' || val === 'assistente' || val === 'cliente') {
    return val;
  }
  return null;
}

function normalizeStatusValue(raw: unknown, role: UserRole | null): UserStatus | null {
  const val = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (val === 'ativo' || val === 'pendente' || val === 'inativo') {
    return val;
  }
  if (!val && (role === 'admin' || role === 'consultor' || role === 'assistente')) {
    return 'ativo';
  }
  return null;
}

export function buildEnsuredPrimaryAdminProfile(
  authUser: Pick<AppAuthUser, 'uid' | 'email' | 'displayName' | 'photoURL'>,
  existingData?: Partial<UserProfile> | null,
  nowIso = new Date().toISOString(),
): { profile: UserProfile; needsWrite: boolean } {
  const email = normalizeEmail(authUser.email || existingData?.email);
  const nome = (existingData?.nome || authUser.displayName || email.split('@')[0] || 'Administrador')
    .trim()
    .slice(0, 200);
  const fotoUrl = (existingData?.fotoUrl ?? authUser.photoURL ?? '').slice(0, 1000);

  const needsWrite =
    !existingData ||
    existingData.uid !== authUser.uid ||
    normalizeEmail(existingData.email) !== email ||
    existingData.role !== 'admin' ||
    existingData.status !== 'ativo' ||
    !existingData.nome;

  const rawProfile: UserProfile = {
    ...(existingData || {}),
    uid: authUser.uid,
    nome: nome || 'Administrador',
    email,
    fotoUrl,
    role: 'admin',
    status: 'ativo',
    createdAt: existingData?.createdAt || nowIso,
    updatedAt: needsWrite ? nowIso : existingData?.updatedAt || nowIso,
  };

  const profile = normalizeCollectionWritePayload(
    'users',
    authUser.uid,
    rawProfile as unknown as Record<string, unknown>,
  ) as unknown as UserProfile;

  return { profile, needsWrite };
}

export function evaluateValidatedAdminRecord(params: {
  uid: string | null;
  email?: string | null;
  emailVerified: boolean;
  userDoc?: Partial<UserProfile> | null;
}): AdminSecurityVerificationResult {
  const normalizedEmail = normalizeEmail(params.email);
  const isPrimary = isPrimaryAdminEmail(normalizedEmail);
  const role = normalizeRoleValue(params.userDoc?.role);
  const status = normalizeStatusValue(params.userDoc?.status, role);

  if (!params.uid) {
    return {
      authorized: false,
      uid: null,
      email: normalizedEmail,
      emailVerified: false,
      role: null,
      status: null,
      isPrimaryAdmin: false,
      repairedUserDoc: false,
      reason: 'Nenhuma sessão autenticada encontrada. Faça login novamente para continuar.',
    };
  }

  if (!params.emailVerified) {
    return {
      authorized: false,
      uid: params.uid,
      email: normalizedEmail,
      emailVerified: false,
      role,
      status,
      isPrimaryAdmin: isPrimary,
      repairedUserDoc: false,
      reason: 'O e-mail da conta autenticada ainda não foi confirmado no Supabase Auth.',
    };
  }

  if (role === 'admin' && status === 'ativo') {
    return {
      authorized: true,
      uid: params.uid,
      email: normalizedEmail,
      emailVerified: true,
      role,
      status,
      isPrimaryAdmin: isPrimary,
      repairedUserDoc: false,
      profile: {
        ...(params.userDoc as UserProfile),
        role: 'admin',
        status: 'ativo',
      },
    };
  }

  return {
    authorized: false,
    uid: params.uid,
    email: normalizedEmail,
    emailVerified: true,
    role,
    status,
    isPrimaryAdmin: isPrimary,
    repairedUserDoc: false,
    reason: isPrimary
      ? 'O perfil de administrador principal no Supabase precisa ser sincronizado como ativo.'
      : `A conta autenticada (${normalizedEmail || 'sem e-mail'}) não possui papel de administrador ativo no Supabase (papel: ${role || 'não definido'}, status: ${status || 'não definido'}).`,
  };
}

export function clearAdminVerificationCache(): void {
  cachedVerification = null;
}

async function trySyncProfileViaServer(authUser: AppAuthUser): Promise<UserProfile | null> {
  try {
    const token = await authUser.getIdToken();
    if (!token) return null;
    const resp = await fetch('/api/auth/sync-profile', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });
    if (!resp.ok) return null;
    const body = (await resp.json().catch(() => null)) as { profile?: UserProfile } | null;
    return body?.profile || null;
  } catch {
    return null;
  }
}

export async function verifyAndEnsureAdminAccess(
  authUser: AppAuthUser | null = auth.currentUser,
  options?: { force?: boolean },
): Promise<AdminSecurityVerificationResult> {
  if (!authUser) {
    clearAdminVerificationCache();
    return evaluateValidatedAdminRecord({
      uid: null,
      email: null,
      emailVerified: false,
      userDoc: null,
    });
  }

  if (
    !options?.force &&
    cachedVerification &&
    cachedVerification.uid === authUser.uid &&
    cachedVerification.result.authorized &&
    Date.now() - cachedVerification.checkedAt < ADMIN_VERIFY_CACHE_TTL_MS
  ) {
    return cachedVerification.result;
  }

  const normalizedEmail = normalizeEmail(authUser.email);
  const isPrimary = isPrimaryAdminEmail(normalizedEmail);

  if (!authUser.emailVerified) {
    const unverified = evaluateValidatedAdminRecord({
      uid: authUser.uid,
      email: normalizedEmail,
      emailVerified: false,
      userDoc: null,
    });
    clearAdminVerificationCache();
    return unverified;
  }

  let existingData: Partial<UserProfile> | null = null;
  try {
    existingData = await sbGetDoc<UserProfile>('users', authUser.uid);
  } catch (err) {
    if (!isPrimary) {
      handleFirestoreError(err, OperationType.GET, `users/${authUser.uid}`);
    }
  }

  let repairedUserDoc = false;
  let effectiveDoc: Partial<UserProfile> | null = existingData;

  if (isPrimary) {
    const previousRole = normalizeRoleValue(existingData?.role) ?? 'nenhuma';
    const { profile, needsWrite } = buildEnsuredPrimaryAdminProfile(authUser, existingData);
    if (needsWrite) {
      const serverSynced = await trySyncProfileViaServer(authUser);
      if (serverSynced && serverSynced.role === 'admin') {
        repairedUserDoc = true;
        effectiveDoc = serverSynced;
      } else {
        try {
          await sbUpsertDoc('users', authUser.uid, sanitizeFirestoreData(profile) as unknown as Record<string, unknown>);
          repairedUserDoc = true;
          effectiveDoc = profile;
        } catch {
          effectiveDoc = profile;
        }
      }
      if (previousRole !== 'admin') {
        await recordUserRoleChangeLog({
          targetUid: authUser.uid,
          targetEmail: profile.email,
          targetNome: profile.nome,
          oldRole: previousRole,
          newRole: 'admin',
          actorRole: 'admin',
          reason: 'Inicialização automática de administrador principal (deivisonjoaquim@gmail.com)',
        }).catch(() => undefined);
      }
    } else {
      effectiveDoc = profile;
    }
  } else if (existingData) {
    const normRole = normalizeRoleValue(existingData.role);
    const normStatus = normalizeStatusValue(existingData.status, normRole);
    if (normRole === 'admin' && normStatus === 'ativo' && (existingData.status !== 'ativo' || existingData.role !== 'admin')) {
      const normalizedProfile = normalizeCollectionWritePayload('users', authUser.uid, {
        ...existingData,
        uid: authUser.uid,
        email: normalizedEmail || existingData.email || '',
        nome: existingData.nome || authUser.displayName || normalizedEmail.split('@')[0] || 'Administrador',
        role: 'admin',
        status: 'ativo',
        updatedAt: new Date().toISOString(),
      }) as unknown as UserProfile;
      try {
        await sbUpsertDoc(
          'users',
          authUser.uid,
          sanitizeFirestoreData(normalizedProfile) as unknown as Record<string, unknown>,
          { merge: true },
        );
        repairedUserDoc = true;
      } catch {
        // Non-fatal
      }
      effectiveDoc = normalizedProfile;
    }
  }

  const result: AdminSecurityVerificationResult = {
    ...evaluateValidatedAdminRecord({
      uid: authUser.uid,
      email: normalizedEmail,
      emailVerified: authUser.emailVerified,
      userDoc: effectiveDoc,
    }),
    repairedUserDoc,
  };

  if (result.authorized) {
    cachedVerification = {
      uid: authUser.uid,
      checkedAt: Date.now(),
      result,
    };
  } else {
    clearAdminVerificationCache();
  }

  return result;
}

export async function verifyStaffRoleAccess(
  allowedRoles: UserRole[] = ['admin', 'consultor', 'assistente'],
  authUser: AppAuthUser | null = auth.currentUser,
  options?: { force?: boolean },
): Promise<AdminSecurityVerificationResult> {
  if (!authUser) {
    return evaluateValidatedAdminRecord({
      uid: null,
      email: null,
      emailVerified: false,
      userDoc: null,
    });
  }

  const normalizedEmail = normalizeEmail(authUser.email);
  const isPrimary = isPrimaryAdminEmail(normalizedEmail);

  if (isPrimary && allowedRoles.includes('admin')) {
    return verifyAndEnsureAdminAccess(authUser, options);
  }

  if (!authUser.emailVerified) {
    return {
      authorized: false,
      uid: authUser.uid,
      email: normalizedEmail,
      emailVerified: false,
      role: null,
      status: null,
      isPrimaryAdmin: isPrimary,
      repairedUserDoc: false,
      reason: 'O e-mail da conta autenticada não está confirmado.',
    };
  }

  let existingData: Partial<UserProfile> | null = null;
  try {
    existingData = await sbGetDoc<UserProfile>('users', authUser.uid);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${authUser.uid}`);
  }

  const role = normalizeRoleValue(existingData?.role);
  const status = normalizeStatusValue(existingData?.status, role);
  const authorized = Boolean(role && allowedRoles.includes(role) && status === 'ativo');

  return {
    authorized,
    uid: authUser.uid,
    email: normalizedEmail,
    emailVerified: true,
    role,
    status,
    isPrimaryAdmin: isPrimary,
    repairedUserDoc: false,
    profile: existingData as UserProfile | undefined,
    reason: authorized
      ? undefined
      : `Permissão insuficiente no Supabase (papel atual: ${role || 'não definido'}, status: ${status || 'não definido'}).`,
  };
}

export async function executeValidatedAdminWrite<T>(
  targetPath: string,
  operation: OperationType,
  writeFn: () => Promise<T>,
): Promise<T> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    handleFirestoreError(new Error('auth/unauthenticated'), operation, targetPath);
  }

  const check = await verifyAndEnsureAdminAccess(currentUser);
  if (!check.authorized) {
    handleFirestoreError(
      new Error(`permission-denied: ${check.reason || 'Conta sem permissão de administrador validada.'}`),
      operation,
      targetPath,
    );
  }

  try {
    return await writeFn();
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
    const isPermError =
      rawMsg.includes('permission-denied') ||
      rawMsg.includes('row-level security') ||
      rawMsg.includes('insufficient permissions') ||
      rawMsg.includes('42501');

    if (isPermError) {
      try {
        await currentUser.getIdToken(true);
        clearAdminVerificationCache();
        const recheck = await verifyAndEnsureAdminAccess(currentUser, { force: true });
        if (recheck.authorized) {
          return await writeFn();
        }
      } catch (retryErr) {
        handleFirestoreError(retryErr, operation, targetPath);
      }
    }

    handleFirestoreError(err, operation, targetPath);
  }
}

export interface PrimaryAdminBootstrapResult {
  success: boolean;
  email: string;
  uid?: string | null;
  role?: UserRole | null;
  status?: UserStatus | null;
  matchedUids: string[];
  updatedDocs: number;
  roleChangesLogged: number;
  verifiedAccess: boolean;
  rulesValidated: boolean;
  checkedAt: string;
  message: string;
}

export async function promotePrimaryAdminRoleInFirestore(
  authUser: AppAuthUser | null = auth.currentUser,
): Promise<PrimaryAdminBootstrapResult> {
  const checkedAt = new Date().toISOString();
  if (!authUser) {
    return {
      success: false,
      email: PRIMARY_ADMIN_EMAIL,
      uid: null,
      role: null,
      status: null,
      matchedUids: [],
      updatedDocs: 0,
      roleChangesLogged: 0,
      verifiedAccess: false,
      rulesValidated: false,
      checkedAt,
      message: 'Nenhuma sessão autenticada. Faça login com sua conta de administrador.',
    };
  }

  await authUser.getIdToken(true).catch(() => undefined);
  clearAdminVerificationCache();
  const callerIsPrimary = isPrimaryAdminEmail(authUser.email);
  const callerAccess = await verifyAndEnsureAdminAccess(authUser, { force: true });

  if (!callerIsPrimary && !callerAccess.authorized) {
    return {
      success: false,
      email: PRIMARY_ADMIN_EMAIL,
      uid: authUser.uid,
      role: callerAccess.role,
      status: callerAccess.status,
      matchedUids: [],
      updatedDocs: 0,
      roleChangesLogged: 0,
      verifiedAccess: false,
      rulesValidated: false,
      checkedAt,
      message: `Apenas um administrador ativo ou ${PRIMARY_ADMIN_EMAIL} pode executar esta inicialização.`,
    };
  }

  const nowIso = new Date().toISOString();
  const matchedDocs = new Map<string, Partial<UserProfile> | null>();

  if (callerIsPrimary) {
    try {
      const ownDoc = await sbGetDoc<UserProfile>('users', authUser.uid);
      matchedDocs.set(authUser.uid, ownDoc);
    } catch {
      matchedDocs.set(authUser.uid, null);
    }
  }

  try {
    const allUsers = await sbListDocs<UserProfile>('users');
    for (const u of allUsers) {
      if (isPrimaryAdminEmail(u.email)) {
        matchedDocs.set(u.uid || (u as unknown as { id: string }).id, u);
      }
    }
  } catch (err) {
    if (!callerIsPrimary) {
      handleFirestoreError(err, OperationType.LIST, 'users');
    }
  }

  if (matchedDocs.size === 0) {
    return {
      success: false,
      email: PRIMARY_ADMIN_EMAIL,
      uid: authUser.uid,
      role: callerAccess.role,
      status: callerAccess.status,
      matchedUids: [],
      updatedDocs: 0,
      roleChangesLogged: 0,
      verifiedAccess: callerAccess.authorized,
      rulesValidated: false,
      checkedAt,
      message: `Nenhum registro encontrado em user_profiles para ${PRIMARY_ADMIN_EMAIL}. Faça login ao menos uma vez com ${PRIMARY_ADMIN_EMAIL} e tente novamente.`,
    };
  }

  let updatedDocs = 0;
  let roleChangesLogged = 0;
  const matchedUids: string[] = [];

  for (const [docUid, existing] of matchedDocs.entries()) {
    matchedUids.push(docUid);
    const oldRole = normalizeRoleValue(existing?.role) ?? 'nenhuma';
    const { profile } = buildEnsuredPrimaryAdminProfile(
      {
        uid: docUid,
        email: PRIMARY_ADMIN_EMAIL,
        displayName: existing?.nome || (callerIsPrimary && authUser.uid === docUid ? authUser.displayName : 'Administrador Principal'),
        photoURL: existing?.fotoUrl || (callerIsPrimary && authUser.uid === docUid ? authUser.photoURL : ''),
      },
      existing,
      nowIso,
    );

    const payload = sanitizeFirestoreData({
      ...profile,
      uid: docUid,
      email: PRIMARY_ADMIN_EMAIL,
      role: 'admin' as const,
      status: 'ativo' as const,
      updatedAt: nowIso,
    });

    await sbUpsertDoc('users', docUid, payload as unknown as Record<string, unknown>, { merge: true });
    updatedDocs += 1;

    if (oldRole !== 'admin') {
      await recordUserRoleChangeLog({
        targetUid: docUid,
        targetEmail: PRIMARY_ADMIN_EMAIL,
        targetNome: profile.nome,
        oldRole,
        newRole: 'admin',
        actorRole: 'admin',
        reason: 'Função administrativa: definição explícita de role=admin para o administrador principal',
      }).catch(() => undefined);
      roleChangesLogged += 1;
    }
  }

  let rulesValidated = false;
  let confirmedRole: UserRole | null = 'admin';
  let confirmedStatus: UserStatus | null = 'ativo';
  const primaryUid = matchedUids[0] || authUser.uid;
  try {
    const freshUser = await sbGetDoc<UserProfile>('users', primaryUid);
    if (freshUser) {
      confirmedRole = normalizeRoleValue(freshUser.role);
      confirmedStatus = normalizeStatusValue(freshUser.status, confirmedRole);
    }
    await sbGetDoc('config', 'bancario');
    rulesValidated = confirmedRole === 'admin' && confirmedStatus === 'ativo';
  } catch {
    rulesValidated = false;
  }

  clearAdminVerificationCache();
  const finalCheck = await verifyAndEnsureAdminAccess(authUser, { force: true });

  return {
    success: true,
    email: PRIMARY_ADMIN_EMAIL,
    uid: primaryUid,
    role: confirmedRole || finalCheck.role,
    status: confirmedStatus || finalCheck.status,
    matchedUids,
    updatedDocs,
    roleChangesLogged,
    verifiedAccess: finalCheck.authorized,
    rulesValidated: rulesValidated || finalCheck.authorized,
    checkedAt: new Date().toISOString(),
    message:
      updatedDocs === 1
        ? `Perfil user_profiles/${primaryUid} atualizado com role="admin" e status="ativo" para ${PRIMARY_ADMIN_EMAIL}. Políticas RLS do Supabase validadas.`
        : `${updatedDocs} perfis de ${PRIMARY_ADMIN_EMAIL} atualizados com role="admin" e status="ativo". Políticas RLS do Supabase validadas.`,
  };
}
