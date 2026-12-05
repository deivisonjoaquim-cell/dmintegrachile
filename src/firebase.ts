import { getApp, getApps, initializeApp } from 'firebase/app';
import { browserLocalPersistence, getAuth, GoogleAuthProvider, setPersistence } from 'firebase/auth';
import { getMessaging, isSupported as isMessagingSupported, type Messaging } from 'firebase/messaging';
import firebaseConfig from '../firebase-applet-config.json';
import {
  checkLocalDbHealth,
  localDb,
  setLocalDbAuthTokenProvider,
} from './lib/localDbClient';
import { reportAppError } from './services/errorService';

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const firebaseProjectId = firebaseConfig.projectId;
export const firebaseDatabaseId = 'local-sqlite';
export const firebaseConfigSummary = {
  projectId: firebaseConfig.projectId,
  authDomain: firebaseConfig.authDomain,
  firestoreDatabaseId: 'local-sqlite',
  storageBucket: firebaseConfig.storageBucket,
  messagingSenderId: firebaseConfig.messagingSenderId,
  appId: firebaseConfig.appId,
} as const;

// Banco de dados local embarcado (SQLite no servidor Express — sem limite diário ou custo de Firestore)
export const db = localDb;
export const auth = getAuth(app);
auth.languageCode = 'pt-BR';

// Propaga automaticamente o ID Token do Firebase Auth para validação RBAC no servidor
setLocalDbAuthTokenProvider(async () => {
  const user = auth.currentUser;
  if (!user) return null;
  try {
    return await user.getIdToken();
  } catch {
    return null;
  }
});

let cachedMessaging: Messaging | null = null;

/**
 * Lazily resolves Firebase Cloud Messaging only in browsers that support Web Push & Service Workers.
 */
export async function getFirebaseMessagingSafe(): Promise<Messaging | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  const supported = await isMessagingSupported().catch(() => false);
  if (!supported) return null;
  if (!cachedMessaging) {
    cachedMessaging = getMessaging(app);
  }
  return cachedMessaging;
}

if (typeof window !== 'undefined') {
  void setPersistence(auth, browserLocalPersistence).catch(() => {
    // Fallback automático caso o navegador bloqueie localStorage em modo restrito
  });
}

export const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('email');
googleProvider.addScope('profile');
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  const serialized = JSON.stringify(errInfo);
  console.error('Database Error: ', serialized);
  const enrichedError = new Error(serialized);
  reportAppError(enrichedError, {
    source: 'database',
    operation: operationType,
    path,
  });
  throw enrichedError;
}

export async function testConnection(): Promise<boolean> {
  try {
    return await checkLocalDbHealth();
  } catch (error) {
    reportAppError(error, {
      source: 'database-connection',
      operation: OperationType.GET,
      path: '/api/db/health',
    });
    return false;
  }
}

void testConnection();
