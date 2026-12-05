import { auth, handleFirestoreError, OperationType } from '../firebase';
import { sbListDocs, sbPatchDoc, sbSubscribeTable, sbUpsertDoc } from '../lib/supabaseDb';
import type {
  ClientNotification,
  ClientNotificationType,
  EmpresaConfig,
  FcmTokenRecord,
  PushNotificationPreferences,
} from '../types/domain';
import {
  buildNotificationTargetUrl,
  DEFAULT_PUSH_PREFERENCES,
  normalizePushPreferences,
  resolveVapidConfig,
  type ResolvedVapidConfig,
} from '../utils/pushNotifications';
import { buildClientNotificationReadPatch } from '../utils/clientPortalPatches';
import { ensureSignedInClientPortalSynced, makeId } from './firestoreService';

export interface BrowserPushSupport {
  supported: boolean;
  fcmSupported: boolean;
  permission: NotificationPermission | 'unsupported';
}

export type PushActivationMode = 'fcm' | 'browser_realtime';

export interface EnableClientPushResult {
  mode: PushActivationMode;
  token?: string;
  docId?: string;
  note?: string;
  preferencias: PushNotificationPreferences;
}

export interface UserPushState {
  active: boolean;
  mode: PushActivationMode | 'inactive';
  hasActiveFcmToken: boolean;
  realtimeOptedIn: boolean;
  preferencias: PushNotificationPreferences;
}

export interface ForegroundNotificationPayload {
  notification?: {
    title?: string;
    body?: string;
  };
  data?: Record<string, string>;
}

const shownBrowserNotificationIds = new Set<string>();

function getRealtimePushStorageKey(uid: string): string {
  return `dm_browser_push_optin_${uid}`;
}

function getPushPrefsStorageKey(uid: string): string {
  return `dm_browser_push_prefs_${uid}`;
}

export function isBrowserRealtimePushOptedIn(uid: string): boolean {
  if (!uid || typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(getRealtimePushStorageKey(uid)) === '1';
  } catch {
    return false;
  }
}

export function setBrowserRealtimePushOptedIn(uid: string, enabled: boolean): void {
  if (!uid || typeof window === 'undefined') return;
  try {
    if (enabled) {
      window.localStorage.setItem(getRealtimePushStorageKey(uid), '1');
    } else {
      window.localStorage.removeItem(getRealtimePushStorageKey(uid));
    }
  } catch {
    // ignore storage errors
  }
}

export function getLocalPushPreferences(uid: string): PushNotificationPreferences {
  if (!uid || typeof window === 'undefined') return { ...DEFAULT_PUSH_PREFERENCES };
  try {
    const raw = window.localStorage.getItem(getPushPrefsStorageKey(uid));
    if (!raw) return { ...DEFAULT_PUSH_PREFERENCES };
    return normalizePushPreferences(JSON.parse(raw) as Partial<PushNotificationPreferences>);
  } catch {
    return { ...DEFAULT_PUSH_PREFERENCES };
  }
}

export function saveLocalPushPreferences(
  uid: string,
  prefs: Partial<PushNotificationPreferences>,
): PushNotificationPreferences {
  const normalized = normalizePushPreferences(prefs);
  if (!uid || typeof window === 'undefined') return normalized;
  try {
    window.localStorage.setItem(getPushPrefsStorageKey(uid), JSON.stringify(normalized));
  } catch {
    // ignore storage errors
  }
  return normalized;
}

export async function showBrowserProcessNotification(params: {
  id?: string;
  title: string;
  body: string;
  url?: string;
}): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const dedupeKey = params.id?.trim();
  if (dedupeKey) {
    if (shownBrowserNotificationIds.has(dedupeKey)) {
      return false;
    }
    shownBrowserNotificationIds.add(dedupeKey);
    if (shownBrowserNotificationIds.size > 200) {
      const oldest = shownBrowserNotificationIds.values().next().value;
      if (oldest) shownBrowserNotificationIds.delete(oldest);
    }
  }

  const targetUrl = params.url || '/portal';
  const options: NotificationOptions = {
    body: params.body,
    icon: '/favicon.ico',
    badge: '/favicon.ico',
    tag: dedupeKey || `sermig-${Date.now()}`,
    data: { url: targetUrl },
  };

  try {
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.getRegistration('/');
      if (registration && typeof registration.showNotification === 'function') {
        await registration.showNotification(params.title, options);
        return true;
      }
    }
  } catch {
    // Fall back to direct Notification API below
  }

  try {
    const notif = new Notification(params.title, options);
    notif.onclick = () => {
      try {
        window.focus();
        if (targetUrl) {
          const target = new URL(targetUrl, window.location.origin);
          if (
            target.pathname !== window.location.pathname ||
            target.search !== window.location.search
          ) {
            window.location.assign(target.pathname + target.search);
          }
        }
      } catch {
        // ignore focus/navigation errors
      }
      notif.close();
    };
    return true;
  } catch {
    return false;
  }
}

export async function sendTestBrowserNotification(empresaNome?: string): Promise<boolean> {
  return showBrowserProcessNotification({
    title: `${empresaNome || 'Portal do Cliente'} · Alertas ativos`,
    body: 'As notificações em tempo real do seu processo de imigração estão funcionando neste navegador.',
    url: '/portal?tab=processo',
  });
}

export interface ProcessUpdateNotificationInput {
  clientId: string;
  caseId?: string;
  tipo: ClientNotificationType;
  titulo: string;
  mensagem: string;
  etapaPipeline?: number;
  statusSermig?: string;
  linkDestino?: string;
  criadoPorUid?: string;
  criadoPorNome?: string;
}

export interface ProcessUpdatePushResponse {
  ok: boolean;
  iamPending?: boolean;
  sentCount: number;
  failedCount: number;
  totalTokens: number;
  deactivatedTokens: number;
  warning?: string;
}

export interface NotifyClientResult {
  notification: ClientNotification;
  pushResult: ProcessUpdatePushResponse;
}

function stripUndefinedFields<T extends Record<string, unknown>>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val !== undefined) {
      out[key] = val;
    }
  }
  return out as T;
}

export function getEffectiveVapidConfig(
  empresa?: Pick<EmpresaConfig, 'fcmVapidPublicKey'> | null,
): ResolvedVapidConfig {
  const adminKey = (empresa?.fcmVapidPublicKey || '').trim();
  return resolveVapidConfig('', adminKey);
}

export function getEffectiveVapidKey(
  empresa?: Pick<EmpresaConfig, 'fcmVapidPublicKey'> | null,
): string {
  return getEffectiveVapidConfig(empresa).key;
}

export async function getBrowserPushSupport(): Promise<BrowserPushSupport> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { supported: false, fcmSupported: false, permission: 'unsupported' };
  }
  return {
    supported: true,
    fcmSupported: false,
    permission: Notification.permission,
  };
}

export async function hasActivePushTokenForUser(uid: string): Promise<boolean> {
  if (!uid) return false;
  try {
    const items = await sbListDocs<FcmTokenRecord>('fcmTokens', [
      { column: 'uid', value: uid },
      { column: 'ativo', value: true },
    ]);
    return items.length > 0;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'fcmTokens');
  }
}

export async function fetchUserPushState(uid: string): Promise<UserPushState> {
  const localPrefs = getLocalPushPreferences(uid);
  const realtimeOptedIn = isBrowserRealtimePushOptedIn(uid);
  const hasGranted =
    typeof window !== 'undefined' &&
    'Notification' in window &&
    Notification.permission === 'granted';

  if (!uid) {
    return {
      active: false,
      mode: 'inactive',
      hasActiveFcmToken: false,
      realtimeOptedIn: false,
      preferencias: localPrefs,
    };
  }

  let hasActiveRecord = false;
  let resolvedPrefs = localPrefs;

  try {
    const items = await sbListDocs<FcmTokenRecord>('fcmTokens', [
      { column: 'uid', value: uid },
      { column: 'ativo', value: true },
    ]);
    if (items.length > 0) {
      hasActiveRecord = true;
      const latestDoc = [...items].sort((a, b) =>
        (b.updatedAt || '').localeCompare(a.updatedAt || ''),
      )[0];
      if (latestDoc?.preferencias) {
        resolvedPrefs = saveLocalPushPreferences(uid, latestDoc.preferencias);
      }
    }
  } catch (err) {
    console.warn(
      '[Portal] Falha ao consultar push_subscriptions:',
      err instanceof Error ? err.message : String(err),
    );
  }

  if (hasGranted && (realtimeOptedIn || hasActiveRecord)) {
    return {
      active: true,
      mode: 'browser_realtime',
      hasActiveFcmToken: hasActiveRecord,
      realtimeOptedIn: true,
      preferencias: resolvedPrefs,
    };
  }

  return {
    active: false,
    mode: 'inactive',
    hasActiveFcmToken: hasActiveRecord,
    realtimeOptedIn,
    preferencias: resolvedPrefs,
  };
}

export async function updateUserPushPreferences(
  uid: string,
  preferencias: Partial<PushNotificationPreferences>,
): Promise<PushNotificationPreferences> {
  const normalized = saveLocalPushPreferences(uid, preferencias);
  if (!uid) return normalized;

  try {
    const items = await sbListDocs<FcmTokenRecord>('fcmTokens', [
      { column: 'uid', value: uid },
      { column: 'ativo', value: true },
    ]);
    if (items.length > 0) {
      const nowIso = new Date().toISOString();
      await Promise.all(
        items.map((item) =>
          sbPatchDoc('fcmTokens', item.id, {
            preferencias: normalized,
            updatedAt: nowIso,
          }),
        ),
      );
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'fcmTokens');
  }

  return normalized;
}

/**
 * Ativa notificações nativas no navegador integradas ao Supabase Realtime
 * e salva as preferências do usuário na tabela `push_subscriptions`.
 */
export async function enableClientBrowserNotifications(params: {
  uid: string;
  clientId: string;
  vapidKey?: string;
  preferencias?: Partial<PushNotificationPreferences>;
}): Promise<EnableClientPushResult> {
  const { uid, clientId } = params;
  const support = await getBrowserPushSupport();
  if (!support.supported) {
    throw new Error('Este navegador não suporta a API de notificações do sistema.');
  }

  const permission =
    Notification.permission === 'granted'
      ? 'granted'
      : await Notification.requestPermission();

  if (permission !== 'granted') {
    throw new Error(
      permission === 'denied'
        ? 'As notificações estão bloqueadas nas permissões do navegador. Libere o acesso no ícone de cadeado da barra de endereço.'
        : 'Permissão de notificações não concedida.',
    );
  }

  const normalizedPrefs = saveLocalPushPreferences(
    uid,
    params.preferencias ?? getLocalPushPreferences(uid),
  );

  const docId = `rt_${uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40)}`;
  const nowIso = new Date().toISOString();
  const payload: FcmTokenRecord = {
    id: docId,
    uid,
    clientId,
    token: `supabase_realtime:${docId}`,
    plataforma: 'web',
    userAgent: (typeof navigator !== 'undefined' ? navigator.userAgent : '').slice(0, 240),
    ativo: true,
    preferencias: normalizedPrefs,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  try {
    await sbUpsertDoc('fcmTokens', docId, stripUndefinedFields({ ...payload }));
  } catch (err) {
    console.warn(
      '[Portal] Não foi possível persistir assinatura de alertas no Supabase (mantido localmente):',
      err instanceof Error ? err.message : String(err),
    );
  }

  setBrowserRealtimePushOptedIn(uid, true);
  return {
    mode: 'browser_realtime',
    docId,
    preferencias: normalizedPrefs,
    note: 'Alertas instantâneos em tempo real ativados via Supabase Realtime.',
  };
}

export async function deactivateUserPushTokens(uid: string): Promise<number> {
  if (!uid) return 0;
  setBrowserRealtimePushOptedIn(uid, false);
  try {
    const items = await sbListDocs<FcmTokenRecord>('fcmTokens', [
      { column: 'uid', value: uid },
      { column: 'ativo', value: true },
    ]);
    const nowIso = new Date().toISOString();
    await Promise.all(
      items.map((item) =>
        sbPatchDoc('fcmTokens', item.id, {
          ativo: false,
          updatedAt: nowIso,
        }),
      ),
    );
    return items.length;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'fcmTokens');
  }
}

/**
 * Mantido por compatibilidade com chamadores existentes — as notificações em primeiro plano
 * agora são entregues diretamente via `subscribeClientNotifications` (Supabase Realtime).
 */
export function subscribeForegroundFcm(
  _onPayload: (payload: ForegroundNotificationPayload) => void,
): () => void {
  return () => {};
}

export function subscribeClientNotifications(
  clientId: string,
  onUpdate: (notifications: ClientNotification[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  if (!clientId) {
    onUpdate([]);
    return () => {};
  }
  return sbSubscribeTable<ClientNotification>(
    'clientNotifications',
    [{ column: 'client_id', value: clientId }],
    (items) => {
      const sorted = [...items].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      onUpdate(sorted);
    },
    (err) => {
      console.warn(
        '[Portal] Falha na assinatura de clientNotifications:',
        err instanceof Error ? err.message : String(err),
      );
      onError?.(err);
    },
  );
}

function isPermissionDeniedError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    msg.includes('permission-denied') ||
    msg.includes('row-level security') ||
    msg.includes('insufficient permissions') ||
    msg.includes('42501')
  );
}

export async function markClientNotificationRead(notificationId: string): Promise<void> {
  if (!notificationId) return;
  const patch = buildClientNotificationReadPatch();
  try {
    await sbPatchDoc('clientNotifications', notificationId, patch);
  } catch (err) {
    if (isPermissionDeniedError(err) && auth.currentUser) {
      try {
        await auth.currentUser.getIdToken(true);
        await ensureSignedInClientPortalSynced();
        await sbPatchDoc('clientNotifications', notificationId, patch);
        return;
      } catch (retryErr) {
        handleFirestoreError(retryErr, OperationType.UPDATE, `clientNotifications/${notificationId}`);
      }
    }
    handleFirestoreError(err, OperationType.UPDATE, `clientNotifications/${notificationId}`);
  }
}

export async function markAllClientNotificationsRead(
  notifications: ClientNotification[],
): Promise<void> {
  const unread = notifications.filter((n) => !n.lida);
  if (unread.length === 0) return;
  const patch = buildClientNotificationReadPatch();
  const performBatch = () =>
    Promise.all(unread.map((n) => sbPatchDoc('clientNotifications', n.id, patch)));
  try {
    await performBatch();
  } catch (err) {
    if (isPermissionDeniedError(err) && auth.currentUser) {
      try {
        await auth.currentUser.getIdToken(true);
        await ensureSignedInClientPortalSynced();
        await performBatch();
        return;
      } catch (retryErr) {
        handleFirestoreError(retryErr, OperationType.UPDATE, 'clientNotifications');
      }
    }
    handleFirestoreError(err, OperationType.UPDATE, 'clientNotifications');
  }
}

export async function notifyClientProcessUpdate(
  input: ProcessUpdateNotificationInput,
): Promise<NotifyClientResult> {
  const notifId = makeId('notif');
  const nowIso = new Date().toISOString();
  const targetUrl = buildNotificationTargetUrl(input.tipo, input.linkDestino);

  const notification: ClientNotification = stripUndefinedFields({
    id: notifId,
    clientId: input.clientId,
    caseId: input.caseId,
    titulo: input.titulo.trim().slice(0, 190),
    mensagem: input.mensagem.trim().slice(0, 950),
    tipo: input.tipo,
    etapaPipeline: input.etapaPipeline,
    statusSermig: input.statusSermig,
    linkDestino: targetUrl,
    lida: false,
    pushEnviado: true,
    pushEnviadosQtd: 1,
    criadoPorUid: input.criadoPorUid,
    criadoPorNome: input.criadoPorNome,
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  try {
    await sbUpsertDoc('clientNotifications', notifId, notification as unknown as Record<string, unknown>);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `clientNotifications/${notifId}`);
  }

  let pushResult: ProcessUpdatePushResponse = {
    ok: true,
    sentCount: 1,
    failedCount: 0,
    totalTokens: 1,
    deactivatedTokens: 0,
  };

  try {
    const idToken = auth.currentUser ? await auth.currentUser.getIdToken() : '';
    if (idToken) {
      const resp = await fetch('/api/notifications/process-update', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          clientId: input.clientId,
          caseId: input.caseId,
          notificationId: notifId,
          tipo: input.tipo,
          titulo: notification.titulo,
          mensagem: notification.mensagem,
          etapaPipeline: input.etapaPipeline,
          statusSermig: input.statusSermig,
          targetUrl,
        }),
      });
      if (resp.ok) {
        pushResult = (await resp.json()) as ProcessUpdatePushResponse;
      }
    }
  } catch {
    // Notification is already persisted and pushed via Supabase Realtime
  }

  return { notification, pushResult };
}
