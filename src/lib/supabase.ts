import { createClient, type Session, type SupabaseClient, type User as SupabaseUser } from '@supabase/supabase-js';

export interface AppAuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
  isAnonymous: boolean;
  tenantId: string | null;
  providerData: Array<{ providerId: string; email: string | null }>;
  getIdToken: (forceRefresh?: boolean) => Promise<string>;
}

const rawSupabaseUrl = (
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_URL) ||
  (typeof process !== 'undefined' && (process.env?.VITE_SUPABASE_URL || process.env?.SUPABASE_URL)) ||
  ''
).trim();

const rawSupabaseAnonKey = (
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_ANON_KEY) ||
  (typeof process !== 'undefined' &&
    (process.env?.VITE_SUPABASE_ANON_KEY || process.env?.SUPABASE_ANON_KEY)) ||
  ''
).trim();

export function isSupabaseConfigured(): boolean {
  return Boolean(
    rawSupabaseUrl &&
      rawSupabaseAnonKey &&
      /^https?:\/\/.+/i.test(rawSupabaseUrl) &&
      rawSupabaseAnonKey.length >= 20,
  );
}

function extractProjectRef(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname.split('.')[0] || parsed.hostname;
  } catch {
    return 'nao-configurado';
  }
}

export const supabaseConfigSummary = {
  configured: isSupabaseConfigured(),
  url: rawSupabaseUrl || '',
  projectRef: rawSupabaseUrl ? extractProjectRef(rawSupabaseUrl) : 'nao-configurado',
  publicBucket: 'public-media',
  privateBucket: 'private-documents',
} as const;

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!cachedClient) {
    cachedClient = createClient(rawSupabaseUrl, rawSupabaseAnonKey, {
      auth: {
        persistSession: typeof window !== 'undefined',
        autoRefreshToken: typeof window !== 'undefined',
        detectSessionInUrl: typeof window !== 'undefined',
        storageKey: 'dm_integra_supabase_auth',
      },
      realtime: {
        params: {
          eventsPerSecond: 5,
        },
      },
    });
  }
  return cachedClient;
}

export const supabase = getSupabaseClient();

let currentSessionCache: Session | null = null;
let currentAuthUserCache: AppAuthUser | null = null;
let provisionalAdminAuthUser: AppAuthUser | null = null;
let provisionalAdminBearerToken: string | null = null;
const authStateListeners = new Set<(user: AppAuthUser | null) => void>();
let authSubscriptionInitialized = false;

export function setProvisionalAdminSession(
  params: {
    token: string;
    uid: string;
    email: string;
    nome: string;
  } | null,
): AppAuthUser | null {
  if (!params) {
    provisionalAdminBearerToken = null;
    provisionalAdminAuthUser = null;
    return null;
  }
  provisionalAdminBearerToken = params.token;
  provisionalAdminAuthUser = {
    uid: params.uid,
    email: params.email,
    displayName: params.nome,
    photoURL: null,
    emailVerified: true,
    isAnonymous: false,
    tenantId: null,
    providerData: [{ providerId: 'provisional-admin', email: params.email }],
    getIdToken: async () => provisionalAdminBearerToken || '',
  };
  return provisionalAdminAuthUser;
}

export function getProvisionalAdminToken(): string | null {
  return provisionalAdminBearerToken;
}

export function mapSupabaseUserToAppUser(
  user: SupabaseUser | null,
  session?: Session | null,
): AppAuthUser | null {
  if (!user) return null;
  const meta = (user.user_metadata || {}) as Record<string, unknown>;
  const displayName =
    (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
    (typeof meta.name === 'string' && meta.name.trim()) ||
    (typeof meta.nome === 'string' && meta.nome.trim()) ||
    (user.email ? user.email.split('@')[0] : null);
  const photoURL =
    (typeof meta.avatar_url === 'string' && meta.avatar_url.trim()) ||
    (typeof meta.picture === 'string' && meta.picture.trim()) ||
    null;
  const provider =
    (typeof user.app_metadata?.provider === 'string' && user.app_metadata.provider) || 'email';
  const emailVerified = Boolean(user.email_confirmed_at || user.confirmed_at || provider === 'google');

  return {
    uid: user.id,
    email: user.email || null,
    displayName,
    photoURL,
    emailVerified,
    isAnonymous: Boolean(user.is_anonymous),
    tenantId: null,
    providerData: [{ providerId: provider, email: user.email || null }],
    getIdToken: async (forceRefresh = false): Promise<string> => {
      const client = getSupabaseClient();
      if (!client) return session?.access_token || currentSessionCache?.access_token || '';
      if (forceRefresh) {
        const refreshed = await client.auth.refreshSession().catch(() => null);
        if (refreshed?.data?.session?.access_token) {
          currentSessionCache = refreshed.data.session;
          return refreshed.data.session.access_token;
        }
      }
      const { data } = await client.auth.getSession();
      if (data.session?.access_token) {
        currentSessionCache = data.session;
        return data.session.access_token;
      }
      return session?.access_token || currentSessionCache?.access_token || '';
    },
  };
}

function updateCachedSession(session: Session | null): void {
  currentSessionCache = session;
  currentAuthUserCache = mapSupabaseUserToAppUser(session?.user ?? null, session);
  for (const listener of authStateListeners) {
    try {
      listener(currentAuthUserCache);
    } catch {
      // keep listeners isolated
    }
  }
}

function ensureAuthSubscription(): void {
  if (authSubscriptionInitialized) return;
  authSubscriptionInitialized = true;
  const client = getSupabaseClient();
  if (!client || typeof window === 'undefined') return;

  void client.auth.getSession().then(({ data }) => {
    updateCachedSession(data.session ?? null);
  });

  client.auth.onAuthStateChange((_event, session) => {
    updateCachedSession(session ?? null);
  });
}

export function onSupabaseAuthStateChanged(
  callback: (user: AppAuthUser | null) => void,
): () => void {
  const client = getSupabaseClient();
  if (!client) {
    // Sem Supabase configurado, emite sessão provisória em memória (se ativa) ou null
    queueMicrotask(() => callback(provisionalAdminAuthUser));
    return () => {};
  }

  ensureAuthSubscription();
  authStateListeners.add(callback);

  void client.auth.getSession().then(({ data }) => {
    const mapped = mapSupabaseUserToAppUser(data.session?.user ?? null, data.session ?? null);
    currentSessionCache = data.session ?? null;
    currentAuthUserCache = mapped;
    callback(mapped ?? provisionalAdminAuthUser);
  });

  return () => {
    authStateListeners.delete(callback);
  };
}

export function getCurrentAuthUser(): AppAuthUser | null {
  return currentAuthUserCache ?? provisionalAdminAuthUser;
}

export async function getSupabaseAccessToken(forceRefresh = false): Promise<string> {
  if (currentAuthUserCache) {
    return currentAuthUserCache.getIdToken(forceRefresh);
  }
  if (provisionalAdminBearerToken) {
    return provisionalAdminBearerToken;
  }
  const client = getSupabaseClient();
  if (!client) return '';
  if (forceRefresh) {
    const { data } = await client.auth.refreshSession().catch(() => ({ data: { session: null } }));
    if (data.session?.access_token) {
      currentSessionCache = data.session;
      return data.session.access_token;
    }
  }
  const { data } = await client.auth.getSession();
  currentSessionCache = data.session ?? null;
  return data.session?.access_token || '';
}

function buildAuthRedirectUrl(): string {
  if (typeof window === 'undefined') return '';
  const hash = window.location.hash || '';
  return `${window.location.origin}${window.location.pathname}${hash}`;
}

export async function signInWithGoogleSupabase(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error(
      'Supabase ainda não configurado. Defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY nas variáveis de ambiente.',
    );
  }
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: buildAuthRedirectUrl(),
      queryParams: {
        prompt: 'select_account',
      },
    },
  });
  if (error) {
    throw error;
  }
}

export async function signInWithEmailSupabase(
  email: string,
  password: string,
): Promise<AppAuthUser | null> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error(
      'Supabase ainda não configurado. Defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY nas variáveis de ambiente.',
    );
  }
  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (error) throw error;
  updateCachedSession(data.session ?? null);
  return currentAuthUserCache;
}

export async function signUpWithEmailSupabase(params: {
  email: string;
  password: string;
  nome?: string;
}): Promise<{ user: AppAuthUser | null; needsEmailConfirmation: boolean }> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error(
      'Supabase ainda não configurado. Defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY nas variáveis de ambiente.',
    );
  }
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanName = (params.nome || cleanEmail.split('@')[0] || 'Usuário').trim().slice(0, 120);
  const { data, error } = await client.auth.signUp({
    email: cleanEmail,
    password: params.password,
    options: {
      emailRedirectTo: buildAuthRedirectUrl(),
      data: {
        full_name: cleanName,
        nome: cleanName,
      },
    },
  });
  if (error) throw error;
  if (data.session) {
    updateCachedSession(data.session);
    return { user: currentAuthUserCache, needsEmailConfirmation: false };
  }
  return {
    user: mapSupabaseUserToAppUser(data.user ?? null, null),
    needsEmailConfirmation: true,
  };
}

export async function resetPasswordWithEmailSupabase(email: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error(
      'Supabase ainda não configurado. Defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY nas variáveis de ambiente.',
    );
  }
  const { error } = await client.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
    redirectTo: buildAuthRedirectUrl(),
  });
  if (error) throw error;
}

export async function signOutSupabase(): Promise<void> {
  const tokenToRevoke = provisionalAdminBearerToken;
  setProvisionalAdminSession(null);
  if (tokenToRevoke && typeof fetch === 'function') {
    await fetch('/api/admin/bootstrap-auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenToRevoke}` },
    }).catch(() => undefined);
  }
  const client = getSupabaseClient();
  updateCachedSession(null);
  if (!client) return;
  await client.auth.signOut().catch(() => undefined);
}

export async function testSupabaseConnection(): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  try {
    const { error } = await client.from('app_configs').select('key').limit(1);
    return !error;
  } catch {
    return false;
  }
}

export function mapSupabaseAuthErrorPT(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  const lower = raw.toLowerCase();
  if (lower.includes('supabase ainda não configurado')) {
    return raw;
  }
  if (lower.includes('invalid login credentials')) {
    return 'E-mail ou senha inválidos. Verifique seus dados ou clique em "Esqueci minha senha".';
  }
  if (lower.includes('email not confirmed')) {
    return 'Seu e-mail ainda não foi confirmado. Verifique sua caixa de entrada e clique no link de confirmação.';
  }
  if (lower.includes('user already registered')) {
    return 'Já existe uma conta cadastrada com este e-mail. Use a opção "Entrar" ou recupere sua senha.';
  }
  if (lower.includes('password should be at least')) {
    return 'A senha deve ter no mínimo 6 caracteres.';
  }
  if (lower.includes('provider is not enabled') || lower.includes('unsupported provider')) {
    return 'O login com Google ainda não está ativado no painel do Supabase Auth. Você pode entrar com E-mail e Senha ou ativar o provedor Google em Authentication → Providers.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Muitas tentativas em sequência. Aguarde alguns instantes e tente novamente.';
  }
  if (lower.includes('failed to fetch') || lower.includes('network')) {
    return 'Falha de conexão com o servidor de autenticação. Verifique sua internet e tente novamente.';
  }
  return raw && raw.length <= 180
    ? raw
    : 'Não foi possível concluir a autenticação. Tente novamente em instantes.';
}
