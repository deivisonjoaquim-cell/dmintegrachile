import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  COLLECTION_TABLE_MAP,
  buildSupabaseRow,
  extractDomainDoc,
  normalizeMigrationImportPayload,
  type LogicalCollection,
} from '../src/lib/supabaseDb.ts';
import {
  SUPABASE_REQUIRED_BUCKETS,
  SUPABASE_REQUIRED_TABLES,
} from '../src/data/supabaseTables.ts';

export interface SupabaseServerConfig {
  url: string;
  anonKey: string;
  serviceRoleKey: string;
  projectRef: string;
  configured: boolean;
  serviceRoleConfigured: boolean;
}

export interface VerifiedSupabaseTokenUser {
  uid: string;
  email: string;
  email_verified: boolean;
  name?: string;
  picture?: string;
}

export interface SupabaseHealthStatus {
  configured: boolean;
  serviceRoleConfigured: boolean;
  connected: boolean;
  projectRef: string;
  urlHost: string;
  tablesReady: number;
  tablesTotal: number;
  missingTables: string[];
  buckets: Array<{
    name: string;
    exists: boolean;
    isPublic: boolean;
  }>;
  error?: string;
}

function extractProjectRef(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    return parsed.hostname.split('.')[0] || parsed.hostname;
  } catch {
    return 'nao-configurado';
  }
}

function extractHost(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname;
  } catch {
    return '';
  }
}

export function getSupabaseServerConfig(): SupabaseServerConfig {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const anonKey = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const configured = Boolean(url && /^https?:\/\/.+/i.test(url) && (serviceRoleKey.length >= 20 || anonKey.length >= 20));
  const serviceRoleConfigured = Boolean(url && /^https?:\/\/.+/i.test(url) && serviceRoleKey.length >= 20);

  return {
    url,
    anonKey,
    serviceRoleKey,
    projectRef: url ? extractProjectRef(url) : 'nao-configurado',
    configured,
    serviceRoleConfigured,
  };
}

let cachedAdminClient: { key: string; client: SupabaseClient } | null = null;

/**
 * Cliente administrativo Supabase (service_role) exclusivamente para uso no backend.
 * Nunca expor `SUPABASE_SERVICE_ROLE_KEY` ao cliente ou prefixar com `VITE_`.
 */
export function getSupabaseAdminClient(): SupabaseClient | null {
  const cfg = getSupabaseServerConfig();
  if (!cfg.serviceRoleConfigured) return null;
  const cacheKey = `${cfg.url}::${cfg.serviceRoleKey.slice(0, 12)}`;
  if (!cachedAdminClient || cachedAdminClient.key !== cacheKey) {
    cachedAdminClient = {
      key: cacheKey,
      client: createClient(cfg.url, cfg.serviceRoleKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      }),
    };
  }
  return cachedAdminClient.client;
}

/**
 * Cliente autenticado com o Bearer JWT do próprio usuário (respeitando RLS),
 * usado como fallback quando `SUPABASE_SERVICE_ROLE_KEY` ainda não está configurada.
 */
export function createSupabaseUserScopedClient(accessToken: string): SupabaseClient | null {
  const cfg = getSupabaseServerConfig();
  if (!cfg.url || !cfg.anonKey) return null;
  return createClient(cfg.url, cfg.anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
}

export class SupabaseAuthUnavailableError extends Error {
  readonly statusCode = 503;
  constructor(message = 'Serviço de autenticação Supabase indisponível ou não configurado no servidor.') {
    super(message);
    this.name = 'SupabaseAuthUnavailableError';
  }
}

/**
 * Valida o Bearer access_token emitido pelo Supabase Auth diretamente junto ao servidor Auth.
 */
export async function verifySupabaseAccessToken(accessToken: string): Promise<VerifiedSupabaseTokenUser> {
  const token = (accessToken || '').trim();
  if (!token || token.split('.').length !== 3) {
    throw new Error('Sessão inválida ou expirada. Faça login novamente.');
  }

  const cfg = getSupabaseServerConfig();
  if (!cfg.configured) {
    throw new SupabaseAuthUnavailableError(
      'Supabase não configurado no servidor. Defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY (ou VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY).',
    );
  }

  const adminClient = getSupabaseAdminClient();
  if (adminClient) {
    const { data, error } = await adminClient.auth.getUser(token);
    if (error || !data?.user) {
      throw new Error('Sessão inválida ou expirada. Faça login novamente.');
    }
    const u = data.user;
    const meta = (u.user_metadata || {}) as Record<string, unknown>;
    const provider = typeof u.app_metadata?.provider === 'string' ? u.app_metadata.provider : 'email';
    return {
      uid: u.id,
      email: (u.email || '').trim().toLowerCase(),
      email_verified: Boolean(u.email_confirmed_at || u.confirmed_at || provider === 'google'),
      name:
        (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
        (typeof meta.name === 'string' && meta.name.trim()) ||
        (typeof meta.nome === 'string' && meta.nome.trim()) ||
        undefined,
      picture:
        (typeof meta.avatar_url === 'string' && meta.avatar_url.trim()) ||
        (typeof meta.picture === 'string' && meta.picture.trim()) ||
        undefined,
    };
  }

  // Fallback seguro: valida o JWT via endpoint oficial /auth/v1/user usando a anon key do projeto
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const resp = await fetch(`${cfg.url}/auth/v1/user`, {
      method: 'GET',
      headers: {
        apikey: cfg.anonKey,
        Authorization: `Bearer ${token}`,
      },
      signal: controller.signal,
    });
    if (resp.status === 401 || resp.status === 403) {
      throw new Error('Sessão inválida ou expirada. Faça login novamente.');
    }
    if (!resp.ok) {
      throw new SupabaseAuthUnavailableError(`Supabase Auth retornou HTTP ${resp.status}.`);
    }
    const u = (await resp.json()) as {
      id?: string;
      email?: string;
      email_confirmed_at?: string | null;
      confirmed_at?: string | null;
      app_metadata?: { provider?: string };
      user_metadata?: Record<string, unknown>;
    };
    if (!u?.id) {
      throw new Error('Sessão inválida ou expirada. Faça login novamente.');
    }
    const meta = u.user_metadata || {};
    const provider = u.app_metadata?.provider || 'email';
    return {
      uid: u.id,
      email: (u.email || '').trim().toLowerCase(),
      email_verified: Boolean(u.email_confirmed_at || u.confirmed_at || provider === 'google'),
      name:
        (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
        (typeof meta.name === 'string' && meta.name.trim()) ||
        (typeof meta.nome === 'string' && meta.nome.trim()) ||
        undefined,
      picture:
        (typeof meta.avatar_url === 'string' && meta.avatar_url.trim()) ||
        (typeof meta.picture === 'string' && meta.picture.trim()) ||
        undefined,
    };
  } catch (err) {
    if (err instanceof SupabaseAuthUnavailableError) throw err;
    if (err instanceof Error && err.message.includes('Sessão inválida')) throw err;
    throw new SupabaseAuthUnavailableError('Falha temporária ao validar a sessão no Supabase Auth.');
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchUserRoleFromSupabase(
  uid: string,
  accessToken: string,
): Promise<{ role: string; status: string; clientId?: string | null } | null> {
  const client = getSupabaseAdminClient() || createSupabaseUserScopedClient(accessToken);
  if (!client) return null;
  try {
    const { data, error } = await client
      .from('user_profiles')
      .select('role, status, client_id')
      .eq('id', uid)
      .maybeSingle();
    if (error || !data) return null;
    const row = data as { role?: string; status?: string; client_id?: string | null };
    return {
      role: (row.role || 'cliente').trim().toLowerCase(),
      status: (row.status || 'pendente').trim().toLowerCase(),
      clientId: row.client_id ?? null,
    };
  } catch {
    return null;
  }
}

/**
 * Sincroniza o perfil do usuário autenticado na tabela `user_profiles`, promovendo
 * automaticamente apenas os e-mails listados em `ADMIN_EMAILS` / owner principal, e
 * vinculando clientes pré-cadastrados pelo e-mail verificado.
 */
export async function syncSupabaseUserProfile(params: {
  decoded: VerifiedSupabaseTokenUser;
  accessToken: string;
  adminEmails: Set<string>;
}): Promise<{
  uid: string;
  email: string;
  nome: string;
  fotoUrl: string;
  role: 'admin' | 'consultor' | 'assistente' | 'cliente';
  status: 'ativo' | 'pendente' | 'inativo';
  clientId?: string;
}> {
  const { decoded, accessToken, adminEmails } = params;
  const client = getSupabaseAdminClient() || createSupabaseUserScopedClient(accessToken);
  const nowIso = new Date().toISOString();
  const normalizedEmail = decoded.email.trim().toLowerCase();
  const isOwnerAdmin = adminEmails.has(normalizedEmail);
  const fallbackName = (decoded.name || normalizedEmail.split('@')[0] || 'Usuário').trim().slice(0, 200);
  const fallbackPhoto = (decoded.picture || '').trim().slice(0, 1000);

  if (!client) {
    return {
      uid: decoded.uid,
      email: normalizedEmail,
      nome: fallbackName,
      fotoUrl: fallbackPhoto,
      role: isOwnerAdmin ? 'admin' : 'cliente',
      status: isOwnerAdmin ? 'ativo' : 'pendente',
    };
  }

  const { data: existingRow } = await client
    .from('user_profiles')
    .select('*')
    .eq('id', decoded.uid)
    .maybeSingle();

  const existing = existingRow
    ? extractDomainDoc<Record<string, unknown>>(existingRow as Record<string, unknown>)
    : null;

  let role: 'admin' | 'consultor' | 'assistente' | 'cliente' = isOwnerAdmin
    ? 'admin'
    : (['admin', 'consultor', 'assistente', 'cliente'].includes(String(existing?.role || ''))
        ? (String(existing?.role) as 'admin' | 'consultor' | 'assistente' | 'cliente')
        : 'cliente');
  let status: 'ativo' | 'pendente' | 'inativo' = isOwnerAdmin
    ? 'ativo'
    : (['ativo', 'pendente', 'inativo'].includes(String(existing?.status || ''))
        ? (String(existing?.status) as 'ativo' | 'pendente' | 'inativo')
        : 'pendente');
  let clientId =
    typeof existing?.clientId === 'string' && existing.clientId.trim()
      ? existing.clientId.trim()
      : undefined;

  if (role === 'cliente' && status !== 'inativo' && normalizedEmail) {
    const { data: matchedClients } = await client
      .from('clients')
      .select('id, user_id, portal_liberado, arquivado, payload')
      .or(`user_id.eq.${decoded.uid},email.eq.${normalizedEmail}`)
      .limit(5);

    const candidates = (matchedClients || []) as Array<{
      id: string;
      user_id?: string | null;
      portal_liberado?: boolean;
      arquivado?: boolean;
      payload?: Record<string, unknown>;
    }>;

    const chosen =
      candidates.find((c) => c.portal_liberado && !c.arquivado) ||
      candidates.find((c) => !c.arquivado) ||
      candidates[0];

    if (chosen) {
      clientId = chosen.id;
      if (chosen.portal_liberado && !chosen.arquivado) {
        status = 'ativo';
      }
      if (!chosen.user_id) {
        const nextClientPayload = {
          ...(chosen.payload || {}),
          id: chosen.id,
          userId: decoded.uid,
          updatedAt: nowIso,
        };
        await client
          .from('clients')
          .update({
            user_id: decoded.uid,
            payload: nextClientPayload,
            updated_at: nowIso,
          })
          .eq('id', chosen.id);
      }
    }
  }

  const profilePayload = {
    ...(existing || {}),
    uid: decoded.uid,
    id: decoded.uid,
    email: normalizedEmail,
    nome: (typeof existing?.nome === 'string' && existing.nome.trim()) || fallbackName,
    fotoUrl: (typeof existing?.fotoUrl === 'string' && existing.fotoUrl.trim()) || fallbackPhoto,
    role,
    status,
    ...(clientId ? { clientId } : {}),
    createdAt: (typeof existing?.createdAt === 'string' && existing.createdAt) || nowIso,
    updatedAt: nowIso,
  };

  const row = buildSupabaseRow('users', decoded.uid, profilePayload);
  await client.from('user_profiles').upsert(row, { onConflict: 'id' });

  return {
    uid: decoded.uid,
    email: normalizedEmail,
    nome: String(profilePayload.nome),
    fotoUrl: String(profilePayload.fotoUrl),
    role,
    status,
    clientId,
  };
}

/**
 * Verifica saúde do projeto Supabase: conexão, todas as 38 tabelas do schema
 * e existência dos buckets `public-media` e `private-documents`.
 */
export async function checkSupabaseHealth(accessToken?: string): Promise<SupabaseHealthStatus> {
  const cfg = getSupabaseServerConfig();
  const base: SupabaseHealthStatus = {
    configured: cfg.configured,
    serviceRoleConfigured: cfg.serviceRoleConfigured,
    connected: false,
    projectRef: cfg.projectRef,
    urlHost: extractHost(cfg.url),
    tablesReady: 0,
    tablesTotal: SUPABASE_REQUIRED_TABLES.length,
    missingTables: [...SUPABASE_REQUIRED_TABLES],
    buckets: SUPABASE_REQUIRED_BUCKETS.map((name) => ({
      name,
      exists: false,
      isPublic: name === 'public-media',
    })),
  };

  if (!cfg.configured) {
    return {
      ...base,
      error: 'Variáveis VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY (e/ou SUPABASE_SERVICE_ROLE_KEY) não configuradas.',
    };
  }

  const client =
    getSupabaseAdminClient() ||
    (accessToken ? createSupabaseUserScopedClient(accessToken) : null) ||
    (cfg.url && cfg.anonKey
      ? createClient(cfg.url, cfg.anonKey, { auth: { persistSession: false } })
      : null);

  if (!client) {
    return { ...base, error: 'Não foi possível inicializar o cliente Supabase.' };
  }

  const missingTables: string[] = [];
  let anySucceeded = false;

  const tableChecks = await Promise.all(
    SUPABASE_REQUIRED_TABLES.map(async (tableName) => {
      try {
        const pkCol = tableName === 'app_configs' ? 'key' : 'id';
        const { error } = await client.from(tableName).select(pkCol).limit(1);
        if (!error) {
          return { tableName, ok: true };
        }
        const msg = (error.message || '').toLowerCase();
        // Erro de permissão RLS indica que a tabela EXISTE no PostgreSQL
        if (msg.includes('permission denied') || msg.includes('row-level security')) {
          return { tableName, ok: true };
        }
        return { tableName, ok: false };
      } catch {
        return { tableName, ok: false };
      }
    }),
  );

  for (const res of tableChecks) {
    if (res.ok) {
      anySucceeded = true;
    } else {
      missingTables.push(res.tableName);
    }
  }

  const bucketsStatus = await Promise.all(
    SUPABASE_REQUIRED_BUCKETS.map(async (bucketName) => {
      try {
        if (cfg.serviceRoleConfigured) {
          const { data, error } = await client.storage.getBucket(bucketName);
          if (!error && data) {
            return { name: bucketName, exists: true, isPublic: Boolean(data.public) };
          }
        }
        const { error } = await client.storage.from(bucketName).list('', { limit: 1 });
        if (!error) {
          return { name: bucketName, exists: true, isPublic: bucketName === 'public-media' };
        }
        const msg = (error.message || '').toLowerCase();
        if (msg.includes('row-level security') || msg.includes('permission')) {
          return { name: bucketName, exists: true, isPublic: bucketName === 'public-media' };
        }
        return { name: bucketName, exists: false, isPublic: bucketName === 'public-media' };
      } catch {
        return { name: bucketName, exists: false, isPublic: bucketName === 'public-media' };
      }
    }),
  );

  return {
    configured: cfg.configured,
    serviceRoleConfigured: cfg.serviceRoleConfigured,
    connected: anySucceeded,
    projectRef: cfg.projectRef,
    urlHost: extractHost(cfg.url),
    tablesReady: SUPABASE_REQUIRED_TABLES.length - missingTables.length,
    tablesTotal: SUPABASE_REQUIRED_TABLES.length,
    missingTables,
    buckets: bucketsStatus,
  };
}

/**
 * Importa um bundle JSON (backup do Firestore ou exportação anterior) para as
 * tabelas PostgreSQL correspondentes em lotes idempotentes de 100 registros.
 */
export async function importMigrationBundleToSupabase(params: {
  rawPayload: unknown;
  accessToken: string;
}): Promise<{
  totalImported: number;
  byCollection: Record<string, number>;
  ignoredKeys: string[];
  errors: Array<{ collection: string; message: string }>;
}> {
  const client = getSupabaseAdminClient() || createSupabaseUserScopedClient(params.accessToken);
  if (!client) {
    throw new Error('Supabase não configurado no servidor.');
  }

  const normalized = normalizeMigrationImportPayload(params.rawPayload);
  if (normalized.totalRecords > 50_000) {
    throw new Error('O arquivo excede o limite de 50.000 registros por importação. Divida o arquivo em lotes menores.');
  }

  const byCollection: Record<string, number> = {};
  const errors: Array<{ collection: string; message: string }> = [];
  let totalImported = 0;

  for (const [colKey, records] of Object.entries(normalized.collections)) {
    if (!records || records.length === 0) continue;
    const meta = COLLECTION_TABLE_MAP[colKey as LogicalCollection];
    if (!meta) continue;

    let colCount = 0;
    for (let i = 0; i < records.length; i += 100) {
      const chunk = records.slice(i, i + 100).map((rec) => buildSupabaseRow(colKey, rec.id, rec.data));
      const { error } = await client.from(meta.table).upsert(chunk, { onConflict: meta.pkColumn });
      if (error) {
        errors.push({ collection: colKey, message: error.message });
        break;
      }
      colCount += chunk.length;
      totalImported += chunk.length;
    }
    byCollection[colKey] = colCount;
  }

  return {
    totalImported,
    byCollection,
    ignoredKeys: normalized.ignoredKeys,
    errors,
  };
}

/**
 * Exporta todas as tabelas lógicas cadastradas no Supabase em um único bundle JSON
 * compatível com o formato de importação do assistente Admin.
 */
export async function exportAllSupabaseTables(accessToken: string): Promise<{
  exportedAt: string;
  source: 'supabase';
  projectRef: string;
  totalRecords: number;
  collections: Partial<Record<LogicalCollection, Record<string, unknown>[]>>;
}> {
  const cfg = getSupabaseServerConfig();
  const client = getSupabaseAdminClient() || createSupabaseUserScopedClient(accessToken);
  if (!client) {
    throw new Error('Supabase não configurado no servidor.');
  }

  const collections: Partial<Record<LogicalCollection, Record<string, unknown>[]>> = {};
  let totalRecords = 0;

  for (const [colKey, meta] of Object.entries(COLLECTION_TABLE_MAP) as Array<
    [LogicalCollection, { table: string; pkColumn: 'id' | 'key' }]
  >) {
    try {
      const { data, error } = await client.from(meta.table).select('*').limit(10_000);
      if (error || !data) continue;
      const docs = (data as Array<Record<string, unknown>>)
        .map((row) => extractDomainDoc<Record<string, unknown>>(row))
        .filter((d): d is Record<string, unknown> => Boolean(d));
      if (docs.length > 0) {
        collections[colKey] = docs;
        totalRecords += docs.length;
      }
    } catch {
      // ignora tabela opcional ausente
    }
  }

  return {
    exportedAt: new Date().toISOString(),
    source: 'supabase',
    projectRef: cfg.projectRef,
    totalRecords,
    collections,
  };
}

/**
 * Gera URL assinada temporária no bucket `private-documents` após checar
 * sanitização do caminho e permissão (equipe ou titular do documento).
 */
export async function createPrivateDocumentSignedUrlServer(params: {
  storagePath: string;
  expiresInSeconds?: number;
  userUid: string;
  userRole: string;
  userClientId?: string | null;
  accessToken: string;
}): Promise<{ signedUrl: string; expiresIn: number }> {
  const cleanPath = (params.storagePath || '').trim().replace(/^\/+/, '');
  if (
    !cleanPath ||
    cleanPath.length > 500 ||
    cleanPath.includes('..') ||
    cleanPath.includes('\\') ||
    /[\0\r\n]/.test(cleanPath)
  ) {
    throw new Error('Caminho de arquivo inválido.');
  }

  const isStaff = ['admin', 'consultor', 'assistente'].includes(params.userRole);
  const client = getSupabaseAdminClient() || createSupabaseUserScopedClient(params.accessToken);
  if (!client) {
    throw new Error('Supabase Storage não configurado no servidor.');
  }

  if (!isStaff) {
    const ownedByClientId = Boolean(
      params.userClientId &&
        (cleanPath.includes(`/${params.userClientId}/`) || cleanPath.startsWith(`${params.userClientId}/`)),
    );
    const ownedByUid = cleanPath.includes(`/${params.userUid}/`) || cleanPath.startsWith(`${params.userUid}/`);

    let allowed = ownedByClientId || ownedByUid;
    if (!allowed && params.userClientId) {
      const { data } = await client
        .from('case_documents')
        .select('id')
        .eq('client_id', params.userClientId)
        .eq('storage_path', cleanPath)
        .maybeSingle();
      allowed = Boolean(data);
    }

    if (!allowed) {
      throw new Error('Você não possui permissão para acessar este documento.');
    }
  }

  const expiresIn = Math.min(3600, Math.max(60, Math.round(params.expiresInSeconds || 900)));
  const { data, error } = await client.storage
    .from('private-documents')
    .createSignedUrl(cleanPath, expiresIn);

  if (error || !data?.signedUrl) {
    throw new Error(error?.message || 'Não foi possível gerar link seguro para o documento.');
  }

  return { signedUrl: data.signedUrl, expiresIn };
}

/**
 * Grava um registro simples de auditoria ou comunicação via Supabase no backend
 * (usado por geminiRoutes e emailReminderService, sem depender do Firestore REST).
 */
export async function insertServerRecordToSupabase(params: {
  collection: LogicalCollection;
  id: string;
  data: Record<string, unknown>;
  accessToken?: string;
}): Promise<boolean> {
  const client =
    getSupabaseAdminClient() ||
    (params.accessToken ? createSupabaseUserScopedClient(params.accessToken) : null);
  if (!client) return false;
  try {
    const meta = COLLECTION_TABLE_MAP[params.collection];
    const row = buildSupabaseRow(params.collection, params.id, params.data);
    const { error } = await client.from(meta.table).upsert(row, { onConflict: meta.pkColumn });
    return !error;
  } catch {
    return false;
  }
}
