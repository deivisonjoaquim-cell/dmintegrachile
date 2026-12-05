import type { App } from 'firebase-admin/app';
import type { Messaging } from 'firebase-admin/messaging';
import { loadFirebaseServerConfig } from './firebaseServerConfig.ts';
import { getLocalSqliteStore } from './localSqliteDb.ts';

const firebaseConfig = loadFirebaseServerConfig();

export type ProcessNotificationType =
  | 'etapa_pipeline'
  | 'status_sermig'
  | 'documento'
  | 'mensagem_equipe'
  | 'parecer'
  | 'prazo'
  | 'geral';

interface StoredPushPreferences {
  statusProcesso?: boolean;
  documentos?: boolean;
  mensagensEquipe?: boolean;
}

export function isTokenSubscribedToType(
  tipo: ProcessNotificationType,
  preferencias?: StoredPushPreferences | null,
): boolean {
  if (!preferencias || typeof preferencias !== 'object') return true;
  if (tipo === 'documento') return preferencias.documentos !== false;
  if (tipo === 'mensagem_equipe') return preferencias.mensagensEquipe !== false;
  return preferencias.statusProcesso !== false;
}

export interface ProcessPushRequest {
  clientId: string;
  caseId?: string;
  notificationId?: string;
  tipo: ProcessNotificationType;
  titulo: string;
  mensagem: string;
  etapaPipeline?: number;
  statusSermig?: string;
  targetUrl?: string;
}

export interface ProcessPushResult {
  ok: boolean;
  iamPending?: boolean;
  sentCount: number;
  failedCount: number;
  totalTokens: number;
  deactivatedTokens: number;
  warning?: string;
}

const UNREGISTERED_ERROR_CODES = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
  'messaging/invalid-argument',
]);

export function isUnregisteredFcmErrorCode(code?: string): boolean {
  return Boolean(code && UNREGISTERED_ERROR_CODES.has(code));
}

export function isIamPermissionError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const record = err as { code?: unknown; message?: unknown };
  const msg = typeof record.message === 'string' ? record.message : '';
  return (
    record.code === 7 ||
    record.code === 'PERMISSION_DENIED' ||
    record.code === 'permission-denied' ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('Missing or insufficient permissions') ||
    msg.includes('Could not load the default credentials') ||
    msg.includes('Unable to detect a Project Id')
  );
}

export function buildProcessNotificationMessage(input: ProcessPushRequest): {
  title: string;
  body: string;
  data: Record<string, string>;
} {
  const safeTitle = (input.titulo || 'Atualização do Processo — D&M Integra Chile')
    .trim()
    .slice(0, 140);
  const safeBody = (
    input.mensagem ||
    'Seu processo migratório recebeu uma atualização no Portal do Cliente.'
  )
    .trim()
    .slice(0, 480);

  const data: Record<string, string> = {
    title: safeTitle,
    body: safeBody,
    tipo: input.tipo || 'geral',
    clientId: (input.clientId || '').slice(0, 100),
    caseId: (input.caseId || '').slice(0, 100),
    notificationId: (input.notificationId || '').slice(0, 100),
    url: (input.targetUrl || '/portal').slice(0, 160),
  };

  if (typeof input.etapaPipeline === 'number' && Number.isFinite(input.etapaPipeline)) {
    data.etapaPipeline = String(Math.round(input.etapaPipeline));
  }
  if (input.statusSermig) {
    data.statusSermig = String(input.statusSermig).slice(0, 80);
  }

  return { title: safeTitle, body: safeBody, data };
}

let cachedAdminApp: App | null = null;
let cachedAdminMessaging: Messaging | null = null;

async function getAdminMessaging(): Promise<Messaging> {
  const [{ getApp, getApps, initializeApp }, { getMessaging }] = await Promise.all([
    import('firebase-admin/app'),
    import('firebase-admin/messaging'),
  ]);
  if (!cachedAdminApp) {
    cachedAdminApp = getApps().length
      ? getApp()
      : initializeApp({ projectId: firebaseConfig.projectId });
  }
  if (!cachedAdminMessaging) {
    cachedAdminMessaging = getMessaging(cachedAdminApp);
  }
  return cachedAdminMessaging;
}

export async function dispatchProcessPushNotification(
  input: ProcessPushRequest,
): Promise<ProcessPushResult> {
  if (!input.clientId || !input.clientId.trim()) {
    return {
      ok: false,
      sentCount: 0,
      failedCount: 0,
      totalTokens: 0,
      deactivatedTokens: 0,
      warning: 'clientId é obrigatório para envio de notificação push.',
    };
  }

  try {
    const store = getLocalSqliteStore();
    const tokenRows = store.listCollection('fcmTokens', {
      where: [
        { field: 'clientId', op: '==', value: input.clientId.trim() },
        { field: 'ativo', op: '==', value: true },
      ],
    });

    if (tokenRows.length === 0) {
      if (input.notificationId) {
        try {
          store.setDoc(
            `clientNotifications/${input.notificationId}`,
            {
              pushEnviado: false,
              pushEnviadosQtd: 0,
              updatedAt: new Date().toISOString(),
            },
            { merge: true },
          );
        } catch {
          // ignore
        }
      }
      return {
        ok: true,
        sentCount: 0,
        failedCount: 0,
        totalTokens: 0,
        deactivatedTokens: 0,
        warning:
          'Cliente ainda não ativou notificações push no navegador; alerta registrado no Portal do Cliente.',
      };
    }

    const tokenDocs = tokenRows
      .map((row) => {
        const data = row.data as {
          token?: string;
          preferencias?: StoredPushPreferences;
        };
        return {
          docId: row.id,
          token: typeof data.token === 'string' ? data.token.trim() : '',
          preferencias: data.preferencias,
        };
      })
      .filter(
        (item) =>
          item.token.length >= 20 &&
          isTokenSubscribedToType(input.tipo, item.preferencias),
      );

    if (tokenDocs.length === 0) {
      return {
        ok: true,
        sentCount: 0,
        failedCount: 0,
        totalTokens: 0,
        deactivatedTokens: 0,
        warning:
          'Cliente optou por não receber alertas push desta categoria; aviso registrado no Portal do Cliente.',
      };
    }

    const adminMessaging = await getAdminMessaging();
    const msg = buildProcessNotificationMessage(input);
    const batchResp = await adminMessaging.sendEachForMulticast({
      tokens: tokenDocs.map((t) => t.token),
      notification: {
        title: msg.title,
        body: msg.body,
      },
      data: msg.data,
      webpush: {
        notification: {
          title: msg.title,
          body: msg.body,
          tag: msg.data.notificationId || msg.data.caseId || 'dm-integra-processo',
        },
        fcmOptions: {
          link: msg.data.url,
        },
      },
    });

    let deactivatedTokens = 0;
    const nowIso = new Date().toISOString();

    for (let idx = 0; idx < batchResp.responses.length; idx++) {
      const resp = batchResp.responses[idx];
      if (!resp.success && isUnregisteredFcmErrorCode(resp.error?.code)) {
        const targetDocId = tokenDocs[idx]?.docId;
        if (targetDocId) {
          deactivatedTokens += 1;
          try {
            store.setDoc(`fcmTokens/${targetDocId}`, { ativo: false, updatedAt: nowIso }, { merge: true });
          } catch {
            // ignore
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
            updatedAt: nowIso,
          },
          { merge: true },
        );
      } catch {
        // ignore
      }
    }

    return {
      ok: true,
      sentCount: batchResp.successCount,
      failedCount: batchResp.failureCount,
      totalTokens: tokenDocs.length,
      deactivatedTokens,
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
        warning:
          'Permissão IAM pendente no projeto Firebase para envio via Cloud Messaging no servidor; o alerta já está disponível no Portal do Cliente.',
      };
    }
    return {
      ok: false,
      sentCount: 0,
      failedCount: 0,
      totalTokens: 0,
      deactivatedTokens: 0,
      warning:
        err instanceof Error
          ? err.message
          : 'Não foi possível concluir o disparo FCM no momento.',
    };
  }
}
