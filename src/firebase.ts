import {
  getCurrentAuthUser,
  supabaseConfigSummary,
  testSupabaseConnection,
  type AppAuthUser,
} from './lib/supabase';
import { reportAppError } from './services/errorService';

export {
  getCurrentAuthUser,
  isSupabaseConfigured,
  supabase,
  supabaseConfigSummary,
  type AppAuthUser,
} from './lib/supabase';

/**
 * Resumo de configuração mantido sob nome compatível para componentes legados.
 * Aponta integralmente para o projeto Supabase configurado.
 */
export const firebaseConfigSummary = {
  projectId: supabaseConfigSummary.projectRef,
  authDomain: supabaseConfigSummary.url,
  firestoreDatabaseId: 'supabase-postgresql',
  storageBucket: supabaseConfigSummary.privateBucket,
  messagingSenderId: '',
  appId: supabaseConfigSummary.projectRef,
} as const;

/**
 * Facade síncrona de autenticação baseada exclusivamente em Supabase Auth.
 */
export const auth = {
  get currentUser(): AppAuthUser | null {
    return getCurrentAuthUser();
  },
  languageCode: 'pt-BR',
};

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface DatabaseErrorInfo {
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

export type FirestoreErrorInfo = DatabaseErrorInfo;

export function handleDatabaseError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const activeUser = getCurrentAuthUser();
  const errInfo: DatabaseErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: activeUser?.uid ?? null,
      email: activeUser?.email ?? null,
      emailVerified: activeUser?.emailVerified ?? null,
      isAnonymous: activeUser?.isAnonymous ?? null,
      tenantId: activeUser?.tenantId ?? null,
      providerInfo:
        activeUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  const serialized = JSON.stringify(errInfo);
  console.error('[Supabase DB Error]: ', serialized);
  const enrichedError = new Error(serialized);
  reportAppError(enrichedError, {
    source: 'supabase',
    operation: operationType,
    path,
  });
  throw enrichedError;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  return handleDatabaseError(error, operationType, path);
}

export async function testConnection(): Promise<boolean> {
  return testSupabaseConnection();
}
