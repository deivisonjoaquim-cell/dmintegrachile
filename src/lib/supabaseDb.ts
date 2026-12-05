import type { RealtimeChannel } from '@supabase/supabase-js';
import { getSupabaseClient, isSupabaseConfigured } from './supabase';

export type LogicalCollection =
  | 'users'
  | 'config'
  | 'siteContent'
  | 'partners'
  | 'partnersPublic'
  | 'partnerProposals'
  | 'legalSources'
  | 'visaCategories'
  | 'visaRequirements'
  | 'leads'
  | 'diagnosticSessions'
  | 'diagnosticRuleVersions'
  | 'ruleEngineDecisionLogs'
  | 'clients'
  | 'dependents'
  | 'cases'
  | 'caseFinancials'
  | 'caseDocuments'
  | 'tasks'
  | 'deadlines'
  | 'appointments'
  | 'communicationLogs'
  | 'viabilityAssessments'
  | 'budgets'
  | 'financialRecords'
  | 'messageTemplates'
  | 'documentTemplates'
  | 'generatedDocuments'
  | 'mediaAssets'
  | 'fcmTokens'
  | 'clientNotifications'
  | 'clientTestimonials'
  | 'userIdentityDocuments'
  | 'clientCostSimulations'
  | 'clientBackups'
  | 'clientBackupChunks'
  | 'auditLogs'
  | 'adminActionLogs';

export interface TableMappingMeta {
  table: string;
  pkColumn: 'id' | 'key';
}

export const COLLECTION_TABLE_MAP: Record<LogicalCollection, TableMappingMeta> = {
  users: { table: 'user_profiles', pkColumn: 'id' },
  config: { table: 'app_configs', pkColumn: 'key' },
  siteContent: { table: 'site_content', pkColumn: 'id' },
  partners: { table: 'partners', pkColumn: 'id' },
  partnersPublic: { table: 'partners_public', pkColumn: 'id' },
  partnerProposals: { table: 'partner_proposals', pkColumn: 'id' },
  legalSources: { table: 'legal_sources', pkColumn: 'id' },
  visaCategories: { table: 'visa_categories', pkColumn: 'id' },
  visaRequirements: { table: 'visa_requirements', pkColumn: 'id' },
  leads: { table: 'leads', pkColumn: 'id' },
  diagnosticSessions: { table: 'diagnostic_sessions', pkColumn: 'id' },
  diagnosticRuleVersions: { table: 'diagnostic_rule_versions', pkColumn: 'id' },
  ruleEngineDecisionLogs: { table: 'rule_engine_decision_logs', pkColumn: 'id' },
  clients: { table: 'clients', pkColumn: 'id' },
  dependents: { table: 'dependents', pkColumn: 'id' },
  cases: { table: 'cases', pkColumn: 'id' },
  caseFinancials: { table: 'case_financials', pkColumn: 'id' },
  caseDocuments: { table: 'case_documents', pkColumn: 'id' },
  tasks: { table: 'tasks', pkColumn: 'id' },
  deadlines: { table: 'deadlines', pkColumn: 'id' },
  appointments: { table: 'appointments', pkColumn: 'id' },
  communicationLogs: { table: 'communication_logs', pkColumn: 'id' },
  viabilityAssessments: { table: 'viability_assessments', pkColumn: 'id' },
  budgets: { table: 'budgets', pkColumn: 'id' },
  financialRecords: { table: 'financial_records', pkColumn: 'id' },
  messageTemplates: { table: 'message_templates', pkColumn: 'id' },
  documentTemplates: { table: 'document_templates', pkColumn: 'id' },
  generatedDocuments: { table: 'generated_documents', pkColumn: 'id' },
  mediaAssets: { table: 'media_assets', pkColumn: 'id' },
  fcmTokens: { table: 'push_subscriptions', pkColumn: 'id' },
  clientNotifications: { table: 'client_notifications', pkColumn: 'id' },
  clientTestimonials: { table: 'client_testimonials', pkColumn: 'id' },
  userIdentityDocuments: { table: 'user_identity_documents', pkColumn: 'id' },
  clientCostSimulations: { table: 'client_cost_simulations', pkColumn: 'id' },
  clientBackups: { table: 'client_backup_snapshots', pkColumn: 'id' },
  clientBackupChunks: { table: 'client_backup_chunks', pkColumn: 'id' },
  auditLogs: { table: 'audit_logs', pkColumn: 'id' },
  adminActionLogs: { table: 'admin_action_logs', pkColumn: 'id' },
};

export function resolveCollectionMeta(collectionName: string): TableMappingMeta {
  const key = collectionName as LogicalCollection;
  if (COLLECTION_TABLE_MAP[key]) {
    return COLLECTION_TABLE_MAP[key];
  }
  throw new Error(`Coleção desconhecida no mapeamento Supabase: "${collectionName}".`);
}

function strOr(val: unknown, fallback = ''): string {
  return typeof val === 'string' ? val : val == null ? fallback : String(val);
}

function nullableStr(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  return trimmed ? trimmed : null;
}

function boolOr(val: unknown, fallback = false): boolean {
  return typeof val === 'boolean' ? val : fallback;
}

function intOr(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}

/**
 * Converte um documento de domínio TypeScript em uma linha pronta para upsert
 * na tabela PostgreSQL correspondente, populando colunas indexadas + payload JSONB.
 */
export function buildSupabaseRow(
  collectionName: string,
  docId: string,
  rawPayload: Record<string, unknown>,
): Record<string, unknown> {
  const nowIso = new Date().toISOString();
  const createdAt =
    typeof rawPayload.createdAt === 'string' && rawPayload.createdAt.length >= 10
      ? rawPayload.createdAt
      : nowIso;
  const updatedAt =
    typeof rawPayload.updatedAt === 'string' && rawPayload.updatedAt.length >= 10
      ? rawPayload.updatedAt
      : nowIso;

  const payload: Record<string, unknown> =
    collectionName === 'config'
      ? { ...rawPayload, updatedAt }
      : { ...rawPayload, id: docId, createdAt, updatedAt };

  switch (collectionName as LogicalCollection) {
    case 'config':
      return {
        key: docId,
        is_public: docId === 'empresa',
        payload,
        updated_at: updatedAt,
      };
    case 'users':
      return {
        id: docId,
        email: strOr(payload.email).trim().toLowerCase(),
        nome: strOr(payload.nome),
        foto_url: strOr(payload.fotoUrl),
        role: ['admin', 'consultor', 'assistente', 'cliente'].includes(strOr(payload.role))
          ? strOr(payload.role)
          : 'cliente',
        status: ['ativo', 'pendente', 'inativo'].includes(strOr(payload.status))
          ? strOr(payload.status)
          : 'ativo',
        client_id: nullableStr(payload.clientId),
        payload: { ...payload, uid: strOr(payload.uid, docId) },
        created_at: createdAt,
        updated_at: updatedAt,
      };
    case 'siteContent':
      return {
        id: docId,
        secao: strOr(payload.secao),
        ordem: intOr(payload.ordem, 1),
        ativo: boolOr(payload.ativo, true),
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
    case 'partners':
      return {
        id: docId,
        categoria: strOr(payload.categoria),
        pais: strOr(payload.pais),
        recomendado_aos_clientes: boolOr(payload.recomendadoAosClientes, false),
        status_homologacao: strOr(payload.statusHomologacao, 'Em Análise'),
        deleted: boolOr(payload.deleted, false),
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
    case 'partnersPublic':
      return {
        id: docId,
        categoria: strOr(payload.categoria),
        pais: strOr(payload.pais),
        recomendado_aos_clientes: boolOr(payload.recomendadoAosClientes, true),
        status_homologacao: strOr(payload.statusHomologacao, 'Ativo/Indicado'),
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
    case 'partnerProposals':
      return {
        id: docId,
        status: strOr(payload.status, 'Pendente'),
        email: strOr(payload.email).trim().toLowerCase(),
        categoria: strOr(payload.categoria),
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
    case 'legalSources':
      return {
        id: docId,
        pais: strOr(payload.pais, 'Chile'),
        status_vigencia: strOr(payload.statusVigencia, 'Vigente'),
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
    case 'visaCategories':
      return {
        id: docId,
        codigo: strOr(payload.codigo),
        ativo: boolOr(payload.ativo, true),
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
    case 'visaRequirements':
      return {
        id: docId,
        visa_category_id: strOr(payload.visaCategoryId),
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
    case 'leads':
      return {
        id: docId,
        email: strOr(payload.email).trim().toLowerCase(),
        nome: strOr(payload.nome),
        whatsapp: strOr(payload.whatsapp),
        status_funil: strOr(payload.statusFunil, 'Novo'),
        temperatura: strOr(payload.temperatura, 'Morno'),
        session_token: nullableStr(payload.sessionToken),
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
    case 'diagnosticSessions':
      return {
        id: docId,
        lead_id: nullableStr(payload.leadId),
        concluido: boolOr(payload.concluido, false),
        expira_em_ms: intOr(payload.expiraEmMs, 0),
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
    case 'diagnosticRuleVersions':
      return {
        id: docId,
        versao: strOr(payload.versao),
        ativa: boolOr(payload.ativa, false),
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
    case 'ruleEngineDecisionLogs':
      return {
        id: docId,
        lead_id: nullableStr(payload.leadId),
        session_token: nullableStr(payload.sessionToken),
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
    case 'clients':
      return {
        id: docId,
        user_id: nullableStr(payload.userId),
        email: strOr(payload.email).trim().toLowerCase(),
        nome_completo: strOr(payload.nomeCompleto),
        portal_liberado: boolOr(payload.portalLiberado, false),
        status_acesso_portal: strOr(payload.statusAcessoPortal, 'Não solicitado'),
        arquivado: boolOr(payload.arquivado, false),
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
    case 'dependents':
      return {
        id: docId,
        client_id: strOr(payload.clientId),
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
    case 'cases':
      return {
        id: docId,
        client_id: strOr(payload.clientId),
        consultor_id: nullableStr(payload.consultorId),
        visa_category_id: nullableStr(payload.visaCategoryId),
        etapa_pipeline: intOr(payload.etapaPipeline, 1),
        status_sermig: strOr(payload.statusSermig),
        portal_liberado: boolOr(payload.portalLiberado, false),
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
    case 'caseFinancials':
      return {
        id: docId,
        case_id: strOr(payload.caseId),
        client_id: strOr(payload.clientId),
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
    case 'caseDocuments':
      return {
        id: docId,
        case_id: strOr(payload.caseId),
        client_id: strOr(payload.clientId),
        enviado_por_uid: nullableStr(payload.enviadoPorUid),
        status: strOr(payload.status, 'Pendente'),
        storage_path: nullableStr(payload.storagePath),
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
    case 'tasks':
      return {
        id: docId,
        case_id: nullableStr(payload.caseId),
        client_id: nullableStr(payload.clientId),
        status: strOr(payload.status, 'Pendente'),
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
    case 'deadlines':
      return {
        id: docId,
        case_id: nullableStr(payload.caseId),
        client_id: nullableStr(payload.clientId),
        concluido: boolOr(payload.concluido, false),
        data_limite: nullableStr(payload.dataLimite),
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
    case 'appointments':
      return {
        id: docId,
        case_id: nullableStr(payload.caseId),
        client_id: nullableStr(payload.clientId),
        status: strOr(payload.status, 'Agendado'),
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
    case 'communicationLogs':
      return {
        id: docId,
        client_id: nullableStr(payload.clientId),
        case_id: nullableStr(payload.caseId),
        lead_id: nullableStr(payload.leadId),
        canal: strOr(payload.canal, 'Sistema'),
        origem: nullableStr(payload.origem),
        remetente_uid: nullableStr(payload.remetenteUid),
        document_id: nullableStr(payload.documentId),
        lida_pela_equipe: boolOr(payload.lidaPelaEquipe, false),
        lida_pelo_cliente: boolOr(payload.lidaPeloCliente, false),
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
    case 'viabilityAssessments':
      return {
        id: docId,
        case_id: strOr(payload.caseId),
        client_id: strOr(payload.clientId),
        liberado_ao_cliente: boolOr(payload.liberadoAoCliente, false),
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
    case 'budgets':
      return {
        id: docId,
        client_id: nullableStr(payload.clientId),
        case_id: nullableStr(payload.caseId),
        status: strOr(payload.status, 'Rascunho'),
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
    case 'financialRecords':
      return {
        id: docId,
        client_id: nullableStr(payload.clientId),
        case_id: nullableStr(payload.caseId),
        status: strOr(payload.status, 'Pendente'),
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
    case 'messageTemplates':
      return {
        id: docId,
        codigo: strOr(payload.codigo),
        canal: strOr(payload.canal, 'WhatsApp'),
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
    case 'documentTemplates':
      return {
        id: docId,
        codigo: strOr(payload.codigo),
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
    case 'generatedDocuments':
      return {
        id: docId,
        client_id: strOr(payload.clientId),
        case_id: nullableStr(payload.caseId),
        status: strOr(payload.status, 'Rascunho'),
        liberado_ao_cliente: boolOr(payload.liberadoAoCliente, false),
        financeiro: boolOr(payload.financeiro, false),
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
    case 'mediaAssets':
      return {
        id: docId,
        categoria: strOr(payload.categoria, 'geral'),
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
    case 'fcmTokens':
      return {
        id: docId,
        uid: strOr(payload.uid),
        client_id: strOr(payload.clientId),
        ativo: boolOr(payload.ativo, true),
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
    case 'clientNotifications':
      return {
        id: docId,
        client_id: strOr(payload.clientId),
        case_id: nullableStr(payload.caseId),
        tipo: strOr(payload.tipo, 'geral'),
        lida: boolOr(payload.lida, false),
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
    case 'clientTestimonials':
      return {
        id: docId,
        aprovado: boolOr(payload.aprovado, false),
        autorizado: boolOr(payload.autorizado, false),
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
    case 'userIdentityDocuments':
      return {
        id: docId,
        owner_uid: strOr(payload.ownerUid),
        doc_type: strOr(payload.docType, 'outro'),
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
    case 'clientCostSimulations':
      return {
        id: docId,
        owner_uid: strOr(payload.ownerUid),
        client_id: nullableStr(payload.clientId),
        city_id: strOr(payload.cityId),
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
    case 'clientBackups':
      return {
        id: docId,
        status: strOr(payload.status, 'completed'),
        pinned: boolOr(payload.pinned, false),
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
    case 'clientBackupChunks':
      return {
        id: docId,
        backup_id: strOr(payload.backupId),
        chunk_index: intOr(payload.chunkIndex, 0),
        collection_name: strOr(payload.collectionName),
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
    case 'auditLogs':
      return {
        id: docId,
        actor_uid: strOr(payload.actorUid),
        entidade: strOr(payload.entidade),
        entidade_id: strOr(payload.entidadeId),
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
    case 'adminActionLogs':
      return {
        id: docId,
        actor_uid: strOr(payload.actorUid),
        entidade: strOr(payload.entidade),
        entidade_id: strOr(payload.entidadeId),
        tipo_operacao: strOr(payload.tipoOperacao, 'update'),
        sensivel: boolOr(payload.sensivel, false),
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
    default:
      return {
        id: docId,
        payload,
        created_at: createdAt,
        updated_at: updatedAt,
      };
  }
}

export function extractDomainDoc<T>(row: Record<string, unknown> | null | undefined): T | null {
  if (!row) return null;
  const payload =
    row.payload && typeof row.payload === 'object' && !Array.isArray(row.payload)
      ? (row.payload as Record<string, unknown>)
      : {};
  const idVal = typeof row.id === 'string' ? row.id : typeof row.key === 'string' ? row.key : undefined;
  return {
    ...payload,
    ...(idVal !== undefined && payload.id === undefined ? { id: idVal } : {}),
  } as T;
}

export interface SbFilter {
  column: string;
  op?: 'eq' | 'neq' | 'ilike' | 'in';
  value: unknown;
}

export interface SbListOptions {
  orderBy?: { column: string; ascending?: boolean };
  limit?: number;
}

function assertSupabaseReady() {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) {
    throw new Error(
      'Supabase não configurado. Informe VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY para persistir dados na nuvem.',
    );
  }
  return client;
}

export async function sbGetDoc<T>(collectionName: LogicalCollection | string, docId: string): Promise<T | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const meta = resolveCollectionMeta(collectionName);
  const { data, error } = await client
    .from(meta.table)
    .select('*')
    .eq(meta.pkColumn, docId)
    .maybeSingle();
  if (error) {
    throw new Error(error.message);
  }
  return extractDomainDoc<T>(data as Record<string, unknown> | null);
}

export async function sbListDocs<T>(
  collectionName: LogicalCollection | string,
  filters: SbFilter[] = [],
  options?: SbListOptions,
): Promise<T[]> {
  const client = getSupabaseClient();
  if (!client) return [];
  const meta = resolveCollectionMeta(collectionName);
  let query = client.from(meta.table).select('*');

  for (const f of filters) {
    if (f.op === 'neq') {
      query = query.neq(f.column, f.value);
    } else if (f.op === 'ilike') {
      query = query.ilike(f.column, String(f.value));
    } else if (f.op === 'in' && Array.isArray(f.value)) {
      query = query.in(f.column, f.value);
    } else {
      query = query.eq(f.column, f.value);
    }
  }

  if (options?.orderBy) {
    query = query.order(options.orderBy.column, {
      ascending: options.orderBy.ascending ?? false,
    });
  }
  if (options?.limit && options.limit > 0) {
    query = query.limit(options.limit);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message);
  }
  return ((data || []) as Array<Record<string, unknown>>)
    .map((row) => extractDomainDoc<T>(row))
    .filter((item): item is T => item !== null);
}

export async function sbUpsertDoc<T extends Record<string, unknown>>(
  collectionName: LogicalCollection | string,
  docId: string,
  data: T,
  options?: { merge?: boolean },
): Promise<Record<string, unknown>> {
  const client = assertSupabaseReady();
  const meta = resolveCollectionMeta(collectionName);

  let effectiveData: Record<string, unknown> = { ...data };
  if (options?.merge) {
    const existing = await sbGetDoc<Record<string, unknown>>(collectionName, docId).catch(() => null);
    if (existing) {
      effectiveData = { ...existing, ...data };
    }
  }

  const row = buildSupabaseRow(collectionName, docId, effectiveData);
  const { error } = await client.from(meta.table).upsert(row, { onConflict: meta.pkColumn });
  if (error) {
    throw new Error(error.message);
  }
  return (row.payload as Record<string, unknown>) || effectiveData;
}

export async function sbPatchDoc<T extends Record<string, unknown>>(
  collectionName: LogicalCollection | string,
  docId: string,
  patch: T,
): Promise<Record<string, unknown>> {
  return sbUpsertDoc(collectionName, docId, patch, { merge: true });
}

export async function sbDeleteDoc(
  collectionName: LogicalCollection | string,
  docId: string,
): Promise<void> {
  const client = assertSupabaseReady();
  const meta = resolveCollectionMeta(collectionName);
  const { error } = await client.from(meta.table).delete().eq(meta.pkColumn, docId);
  if (error) {
    throw new Error(error.message);
  }
}

export async function sbDeleteMany(
  collectionName: LogicalCollection | string,
  ids: string[],
): Promise<void> {
  if (ids.length === 0) return;
  const client = assertSupabaseReady();
  const meta = resolveCollectionMeta(collectionName);
  for (let i = 0; i < ids.length; i += 200) {
    const chunk = ids.slice(i, i + 200);
    const { error } = await client.from(meta.table).delete().in(meta.pkColumn, chunk);
    if (error) {
      throw new Error(error.message);
    }
  }
}

export async function sbBatchUpsert(
  collectionName: LogicalCollection | string,
  records: Array<{ id: string; data: Record<string, unknown> }>,
): Promise<number> {
  if (records.length === 0) return 0;
  const client = assertSupabaseReady();
  const meta = resolveCollectionMeta(collectionName);
  let written = 0;

  for (let i = 0; i < records.length; i += 100) {
    const chunk = records
      .slice(i, i + 100)
      .map((rec) => buildSupabaseRow(collectionName, rec.id, rec.data));
    const { error } = await client.from(meta.table).upsert(chunk, { onConflict: meta.pkColumn });
    if (error) {
      throw new Error(error.message);
    }
    written += chunk.length;
  }

  return written;
}

/**
 * Assinatura reativa unificada em tabelas do Supabase:
 * realiza leitura inicial + escuta `postgres_changes` com debounce para evitar
 * rajadas de requisições e desconecta o canal automaticamente no unmount.
 */
export function sbSubscribeTable<T>(
  collectionName: LogicalCollection | string,
  filters: SbFilter[],
  onData: (items: T[]) => void,
  onError?: (err: unknown) => void,
  options?: SbListOptions,
): () => void {
  const client = getSupabaseClient();
  if (!client) {
    onData([]);
    return () => {};
  }

  const meta = resolveCollectionMeta(collectionName);
  let disposed = false;
  let refreshTimer: ReturnType<typeof setTimeout> | null = null;

  const fetchSnapshot = async () => {
    if (disposed) return;
    try {
      const items = await sbListDocs<T>(collectionName, filters, options);
      if (!disposed) {
        onData(items);
      }
    } catch (err) {
      if (!disposed) {
        onError?.(err);
      }
    }
  };

  void fetchSnapshot();

  const channelName = `dm_rt_${meta.table}_${Math.random().toString(36).slice(2, 9)}`;
  const eqFilter = filters.find((f) => (!f.op || f.op === 'eq') && typeof f.value === 'string');
  const pgFilter = eqFilter ? `${eqFilter.column}=eq.${eqFilter.value}` : undefined;

  const channel: RealtimeChannel = client
    .channel(channelName)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: meta.table,
        ...(pgFilter ? { filter: pgFilter } : {}),
      },
      () => {
        if (disposed) return;
        if (refreshTimer) clearTimeout(refreshTimer);
        refreshTimer = setTimeout(() => {
          void fetchSnapshot();
        }, 250);
      },
    )
    .subscribe();

  return () => {
    disposed = true;
    if (refreshTimer) {
      clearTimeout(refreshTimer);
      refreshTimer = null;
    }
    void client.removeChannel(channel);
  };
}

export function sbSubscribeDoc<T>(
  collectionName: LogicalCollection | string,
  docId: string,
  onData: (item: T | null) => void,
  onError?: (err: unknown) => void,
): () => void {
  const client = getSupabaseClient();
  if (!client || !docId) {
    onData(null);
    return () => {};
  }

  const meta = resolveCollectionMeta(collectionName);
  let disposed = false;
  let refreshTimer: ReturnType<typeof setTimeout> | null = null;

  const fetchOne = async () => {
    if (disposed) return;
    try {
      const item = await sbGetDoc<T>(collectionName, docId);
      if (!disposed) {
        onData(item);
      }
    } catch (err) {
      if (!disposed) {
        onError?.(err);
      }
    }
  };

  void fetchOne();

  const channelName = `dm_doc_${meta.table}_${docId.slice(0, 20)}_${Math.random().toString(36).slice(2, 7)}`;
  const channel: RealtimeChannel = client
    .channel(channelName)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: meta.table,
        filter: `${meta.pkColumn}=eq.${docId}`,
      },
      () => {
        if (disposed) return;
        if (refreshTimer) clearTimeout(refreshTimer);
        refreshTimer = setTimeout(() => {
          void fetchOne();
        }, 200);
      },
    )
    .subscribe();

  return () => {
    disposed = true;
    if (refreshTimer) {
      clearTimeout(refreshTimer);
      refreshTimer = null;
    }
    void client.removeChannel(channel);
  };
}

/**
 * Normaliza arquivos JSON exportados do backup do Firestore ou de ferramentas externas
 * para o formato de coleções lógicas aceito pelo importador em lote do Supabase.
 */
export function normalizeMigrationImportPayload(rawInput: unknown): {
  collections: Partial<Record<LogicalCollection, Array<{ id: string; data: Record<string, unknown> }>>>;
  totalRecords: number;
  ignoredKeys: string[];
} {
  if (!rawInput || typeof rawInput !== 'object') {
    throw new Error('O arquivo JSON selecionado está vazio ou em formato inválido.');
  }

  const obj = rawInput as Record<string, unknown>;
  const sourceMap =
    obj.collections && typeof obj.collections === 'object' && !Array.isArray(obj.collections)
      ? (obj.collections as Record<string, unknown>)
      : obj;

  const collections: Partial<Record<LogicalCollection, Array<{ id: string; data: Record<string, unknown> }>>> = {};
  const ignoredKeys: string[] = [];
  let totalRecords = 0;

  for (const [rawKey, rawVal] of Object.entries(sourceMap)) {
    if (!(rawKey in COLLECTION_TABLE_MAP)) {
      if (!['manifest', 'integrityCheck', 'exportedAt', 'version', 'source'].includes(rawKey)) {
        ignoredKeys.push(rawKey);
      }
      continue;
    }

    const colKey = rawKey as LogicalCollection;
    const normalizedItems: Array<{ id: string; data: Record<string, unknown> }> = [];

    if (Array.isArray(rawVal)) {
      rawVal.forEach((entry, index) => {
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return;
        const rec = entry as Record<string, unknown>;
        const id =
          (typeof rec.id === 'string' && rec.id.trim()) ||
          (typeof rec.uid === 'string' && rec.uid.trim()) ||
          (typeof rec.key === 'string' && rec.key.trim()) ||
          `${colKey}_${index + 1}`;
        normalizedItems.push({ id, data: rec });
      });
    } else if (rawVal && typeof rawVal === 'object') {
      for (const [entryId, entryData] of Object.entries(rawVal as Record<string, unknown>)) {
        if (!entryData || typeof entryData !== 'object' || Array.isArray(entryData)) continue;
        normalizedItems.push({
          id: entryId,
          data: { ...(entryData as Record<string, unknown>), id: entryId },
        });
      }
    }

    if (normalizedItems.length > 0) {
      collections[colKey] = normalizedItems;
      totalRecords += normalizedItems.length;
    }
  }

  return { collections, totalRecords, ignoredKeys };
}
