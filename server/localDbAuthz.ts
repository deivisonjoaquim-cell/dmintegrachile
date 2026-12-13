import type { LocalDocRecord, LocalSqliteStore } from './localSqliteDb.ts';
import { normalizeCollectionPath, normalizeDocPath } from './localSqliteDb.ts';

export type DbActorRole = 'admin' | 'consultor' | 'assistente' | 'cliente' | 'anon';

export interface DbActorContext {
  authenticated: boolean;
  uid: string;
  email: string;
  role: DbActorRole;
  status: 'ativo' | 'pendente' | 'inativo' | 'anon';
  clientId: string | null;
  isPrimaryAdmin: boolean;
}

export interface AuthzDecision {
  allowed: boolean;
  reason?: string;
}

const PUBLIC_READ_COLLECTIONS = new Set([
  'siteContent',
  'partnersPublic',
  'legalSources',
  'visaCategories',
  'visaRequirements',
  'diagnosticRuleVersions',
]);

const STAFF_ONLY_COLLECTIONS = new Set([
  'mediaAssets',
  'ruleEngineDecisionLogs',
  'messageTemplates',
  'documentTemplates',
  'auditLogs',
]);

const CONSULTOR_AND_ADMIN_COLLECTIONS = new Set([
  'partners',
  'partnerProposals',
]);

const ADMIN_ONLY_COLLECTIONS = new Set([
  'b2bProspects',
  'b2bFollowUpCampaigns',
  'b2bProspectionConfig',
]);

const FINANCIAL_STAFF_COLLECTIONS = new Set([
  'caseFinancials',
  'budgets',
]);

const CLIENT_OWNED_COLLECTIONS = new Set([
  'dependents',
  'cases',
  'caseDocuments',
  'deadlines',
  'tasks',
  'appointments',
  'clientNotifications',
]);

export function isActiveStaff(actor: DbActorContext): boolean {
  return (
    actor.authenticated &&
    actor.status === 'ativo' &&
    (actor.role === 'admin' || actor.role === 'consultor' || actor.role === 'assistente')
  );
}

export function isActiveAdmin(actor: DbActorContext): boolean {
  return (
    actor.authenticated &&
    (actor.isPrimaryAdmin || (actor.status === 'ativo' && actor.role === 'admin'))
  );
}

export function isActiveAdminOrConsultor(actor: DbActorContext): boolean {
  return (
    isActiveAdmin(actor) ||
    (actor.authenticated && actor.status === 'ativo' && actor.role === 'consultor')
  );
}

export function resolveDbActor(
  store: LocalSqliteStore,
  tokenUser: { uid: string; email: string; emailVerified?: boolean } | null,
  adminEmails: Set<string>,
): DbActorContext {
  if (!tokenUser) {
    return {
      authenticated: false,
      uid: '',
      email: '',
      role: 'anon',
      status: 'anon',
      clientId: null,
      isPrimaryAdmin: false,
    };
  }

  const email = (tokenUser.email || '').trim().toLowerCase();
  const emailVerifiedForStaff = tokenUser.emailVerified !== false;
  const isPrimaryAdmin = Boolean(emailVerifiedForStaff && email && adminEmails.has(email));
  const userDoc = store.getDoc(`users/${tokenUser.uid}`);
  const rawRole = typeof userDoc?.data?.role === 'string' ? userDoc.data.role.trim().toLowerCase() : '';
  const rawStatus = typeof userDoc?.data?.status === 'string' ? userDoc.data.status.trim().toLowerCase() : '';
  const clientId =
    typeof userDoc?.data?.clientId === 'string' && userDoc.data.clientId.trim()
      ? userDoc.data.clientId.trim()
      : null;

  if (isPrimaryAdmin) {
    return {
      authenticated: true,
      uid: tokenUser.uid,
      email,
      role: 'admin',
      status: 'ativo',
      clientId,
      isPrimaryAdmin: true,
    };
  }

  const parsedRole: DbActorRole =
    rawRole === 'admin' || rawRole === 'consultor' || rawRole === 'assistente' || rawRole === 'cliente'
      ? rawRole
      : 'cliente';
  // Unverified email accounts can never elevate to staff privileges
  const validRole: DbActorRole =
    parsedRole !== 'cliente' && !emailVerifiedForStaff ? 'cliente' : parsedRole;
  const validStatus: 'ativo' | 'pendente' | 'inativo' =
    rawStatus === 'ativo' || rawStatus === 'pendente' || rawStatus === 'inativo'
      ? rawStatus
      : 'ativo';

  return {
    authenticated: true,
    uid: tokenUser.uid,
    email,
    role: validRole,
    status: validStatus,
    clientId,
    isPrimaryAdmin: false,
  };
}

export function actorOwnsClientId(
  store: LocalSqliteStore,
  actor: DbActorContext,
  targetClientId: unknown,
): boolean {
  if (!actor.authenticated || typeof targetClientId !== 'string' || !targetClientId.trim()) {
    return false;
  }
  const cid = targetClientId.trim();
  if (actor.clientId && actor.clientId === cid) return true;
  const clientDoc = store.getDoc(`clients/${cid}`);
  if (!clientDoc) return false;
  const cUid = typeof clientDoc.data.userId === 'string' ? clientDoc.data.userId : '';
  const cEmail = typeof clientDoc.data.email === 'string' ? clientDoc.data.email.trim().toLowerCase() : '';
  return (cUid !== '' && cUid === actor.uid) || (actor.email !== '' && cEmail === actor.email);
}

function splitPath(p: string): string[] {
  return p.split('/').filter(Boolean);
}

export function canReadDocument(
  store: LocalSqliteStore,
  actor: DbActorContext,
  docPath: string,
  docData: Record<string, unknown> | null,
): AuthzDecision {
  const { collectionPath, docId } = normalizeDocPath(docPath);
  const segs = splitPath(collectionPath);
  const root = segs[0];

  // Admin can read everything
  if (isActiveAdmin(actor)) return { allowed: true };

  // Public collections
  if (segs.length === 1 && PUBLIC_READ_COLLECTIONS.has(root)) {
    if (root === 'siteContent' && docData && docData.ativo === false && !isActiveStaff(actor)) {
      return { allowed: false, reason: 'Conteúdo inativo.' };
    }
    return { allowed: true };
  }

  // config/*
  if (collectionPath === 'config') {
    if (docId === 'empresa') return { allowed: true };
    if (docId === 'bancario') return { allowed: false, reason: 'Somente administradores podem ler dados bancários.' };
    return isActiveStaff(actor)
      ? { allowed: true }
      : { allowed: false, reason: 'Permissão restrita à equipe.' };
  }

  // diagnosticSessions (public token-based resume requires high-entropy docId & non-expired token; staff reads all)
  if (collectionPath === 'diagnosticSessions') {
    if (isActiveStaff(actor)) return { allowed: true };
    if (
      docId.length >= 20 &&
      (!docData || typeof docData.expiraEmMs !== 'number' || docData.expiraEmMs > Date.now())
    ) {
      return { allowed: true };
    }
    return { allowed: false, reason: 'Sessão de diagnóstico inválida ou expirada.' };
  }

  // clientTestimonials (approved & authorized are public; staff reads all)
  if (collectionPath === 'clientTestimonials') {
    if (isActiveStaff(actor)) return { allowed: true };
    if (!docData) return { allowed: true };
    return docData.aprovado === true && docData.autorizado === true
      ? { allowed: true }
      : { allowed: false, reason: 'Depoimento aguardando moderação.' };
  }

  // users/{uid}
  if (collectionPath === 'users') {
    if (isActiveStaff(actor)) return { allowed: true };
    if (actor.authenticated && docId === actor.uid) return { allowed: true };
    return { allowed: false, reason: 'Permissão insuficiente para ler este perfil.' };
  }

  // userPresence/{uid}
  if (collectionPath === 'userPresence') {
    if (isActiveAdminOrConsultor(actor)) return { allowed: true };
    if (actor.authenticated && docId === actor.uid) return { allowed: true };
    return { allowed: false, reason: 'Presença ao vivo restrita à equipe ou ao próprio usuário.' };
  }

  // accessDeniedLogs/{logId}
  if (collectionPath === 'accessDeniedLogs') {
    return isActiveAdminOrConsultor(actor)
      ? { allowed: true }
      : { allowed: false, reason: 'Logs de acesso negado são restritos a administradores e consultores.' };
  }

  // users/{uid}/identityDocuments or users/{uid}/costSimulations
  if (segs.length === 3 && segs[0] === 'users') {
    const ownerUid = segs[1];
    if (isActiveStaff(actor)) return { allowed: true };
    if (actor.authenticated && actor.uid === ownerUid) return { allowed: true };
    return { allowed: false, reason: 'Acesso negado a registros privados de outro usuário.' };
  }

  // adminAudit/painel/logs
  if (collectionPath === 'adminAudit/painel/logs') {
    return isActiveStaff(actor)
      ? { allowed: true }
      : { allowed: false, reason: 'Logs administrativos restritos à equipe.' };
  }

  // clientBackups & chunks & admin-only collections (including nested subcollections such as b2bProspectionConfig/*/chunks)
  if (root === 'clientBackups' || ADMIN_ONLY_COLLECTIONS.has(root)) {
    return { allowed: false, reason: 'Recurso restrito a administradores.' };
  }

  // Financial collections (admin & consultor only, except financialRecords own client read)
  if (segs.length === 1 && FINANCIAL_STAFF_COLLECTIONS.has(root)) {
    if (isActiveAdminOrConsultor(actor)) return { allowed: true };
    if (root === 'budgets' && docData && actorOwnsClientId(store, actor, docData.clientId)) {
      return { allowed: true };
    }
    return { allowed: false, reason: 'Dados financeiros restritos a administradores e consultores.' };
  }

  if (collectionPath === 'financialRecords') {
    if (isActiveAdminOrConsultor(actor)) return { allowed: true };
    if (docData && actorOwnsClientId(store, actor, docData.clientId)) return { allowed: true };
    return { allowed: false, reason: 'Lançamento financeiro restrito.' };
  }

  if (collectionPath === 'generatedDocuments') {
    if (isActiveAdminOrConsultor(actor)) return { allowed: true };
    if (isActiveStaff(actor)) {
      return !docData || docData.financeiro !== true
        ? { allowed: true }
        : { allowed: false, reason: 'Documento financeiro restrito.' };
    }
    if (docData && docData.liberadoAoCliente === true && actorOwnsClientId(store, actor, docData.clientId)) {
      return { allowed: true };
    }
    return { allowed: false, reason: 'Documento não liberado.' };
  }

  if (collectionPath === 'viabilityAssessments') {
    if (isActiveStaff(actor)) return { allowed: true };
    if (docData && docData.liberadoAoCliente === true && actorOwnsClientId(store, actor, docData.clientId)) {
      return { allowed: true };
    }
    return { allowed: false, reason: 'Parecer não liberado.' };
  }

  // Admin & consultor collections (partners, partnerProposals)
  if (segs.length === 1 && CONSULTOR_AND_ADMIN_COLLECTIONS.has(root)) {
    return isActiveAdminOrConsultor(actor)
      ? { allowed: true }
      : { allowed: false, reason: 'Recurso restrito a administradores e consultores.' };
  }

  // Staff-only collections
  if (segs.length === 1 && STAFF_ONLY_COLLECTIONS.has(root)) {
    return isActiveStaff(actor)
      ? { allowed: true }
      : { allowed: false, reason: 'Recurso restrito à equipe.' };
  }

  // leads
  if (collectionPath === 'leads') {
    if (isActiveStaff(actor)) return { allowed: true };
    if (!docData) return { allowed: false, reason: 'Permissão insuficiente.' };
    const leadEmail = typeof docData.email === 'string' ? docData.email.trim().toLowerCase() : '';
    if (actor.authenticated && actor.email && leadEmail === actor.email) {
      return { allowed: true };
    }
    return { allowed: false, reason: 'Permissão insuficiente para ler este lead.' };
  }

  // clients
  if (collectionPath === 'clients') {
    if (isActiveStaff(actor)) return { allowed: true };
    if (actorOwnsClientId(store, actor, docId)) return { allowed: true };
    if (docData) {
      const cUid = typeof docData.userId === 'string' ? docData.userId : '';
      const cEmail = typeof docData.email === 'string' ? docData.email.trim().toLowerCase() : '';
      if (actor.authenticated && ((cUid && cUid === actor.uid) || (actor.email && cEmail === actor.email))) {
        return { allowed: true };
      }
    }
    return { allowed: false, reason: 'Permissão insuficiente para ler este cliente.' };
  }

  // communicationLogs
  if (collectionPath === 'communicationLogs') {
    if (isActiveStaff(actor)) return { allowed: true };
    if (!docData) return { allowed: false, reason: 'Permissão insuficiente.' };
    if (actor.authenticated && docData.remetenteUid === actor.uid) return { allowed: true };
    if (actorOwnsClientId(store, actor, docData.clientId)) return { allowed: true };
    return { allowed: false, reason: 'Mensagem restrita.' };
  }

  // fcmTokens
  if (collectionPath === 'fcmTokens') {
    if (isActiveStaff(actor)) return { allowed: true };
    if (docData && actor.authenticated && docData.uid === actor.uid) return { allowed: true };
    return { allowed: false, reason: 'Token restrito.' };
  }

  // Client-owned collections (cases, caseDocuments, dependents, deadlines, tasks, appointments, clientNotifications)
  if (segs.length === 1 && CLIENT_OWNED_COLLECTIONS.has(root)) {
    if (isActiveStaff(actor)) return { allowed: true };
    if (docData && actorOwnsClientId(store, actor, docData.clientId)) return { allowed: true };
    return { allowed: false, reason: 'Registro restrito ao titular.' };
  }

  // Default deny for unknown collections unless staff
  return isActiveStaff(actor)
    ? { allowed: true }
    : { allowed: false, reason: 'Acesso negado para esta coleção.' };
}

export function filterReadableDocs(
  store: LocalSqliteStore,
  actor: DbActorContext,
  rawCollectionPath: string,
  docs: LocalDocRecord[],
): LocalDocRecord[] {
  const collectionPath = normalizeCollectionPath(rawCollectionPath);
  if (isActiveAdmin(actor)) return docs;

  // Fast-path for public collections
  const segs = splitPath(collectionPath);
  if (segs.length === 1 && PUBLIC_READ_COLLECTIONS.has(segs[0]) && segs[0] !== 'siteContent') {
    return docs;
  }

  return docs.filter((item) => canReadDocument(store, actor, item.path, item.data).allowed);
}

export function canQueryCollection(
  actor: DbActorContext,
  rawCollectionPath: string,
): AuthzDecision {
  const collectionPath = normalizeCollectionPath(rawCollectionPath);
  const segs = splitPath(collectionPath);
  const root = segs[0];

  if (isActiveAdmin(actor)) return { allowed: true };

  if (
    (segs.length === 1 && PUBLIC_READ_COLLECTIONS.has(root)) ||
    collectionPath === 'clientTestimonials'
  ) {
    return { allowed: true };
  }

  // Listing all diagnosticSessions is strictly staff-only (visitors resume via single-doc get with token ID)
  if (collectionPath === 'diagnosticSessions') {
    return isActiveStaff(actor)
      ? { allowed: true }
      : { allowed: false, reason: 'Listagem de sessões de diagnóstico restrita à equipe.' };
  }

  if (root === 'clientBackups' || ADMIN_ONLY_COLLECTIONS.has(root)) {
    return { allowed: false, reason: 'Recurso restrito a administradores.' };
  }

  if (collectionPath === 'config') {
    return isActiveStaff(actor)
      ? { allowed: true }
      : { allowed: false, reason: 'Configurações restritas à equipe.' };
  }

  if (segs.length === 1 && CONSULTOR_AND_ADMIN_COLLECTIONS.has(root)) {
    return isActiveAdminOrConsultor(actor)
      ? { allowed: true }
      : { allowed: false, reason: 'Coleção restrita a administradores e consultores.' };
  }

  if (segs.length === 1 && STAFF_ONLY_COLLECTIONS.has(root)) {
    return isActiveStaff(actor)
      ? { allowed: true }
      : { allowed: false, reason: 'Coleção restrita à equipe.' };
  }

  if (collectionPath === 'adminAudit/painel/logs') {
    return isActiveStaff(actor)
      ? { allowed: true }
      : { allowed: false, reason: 'Auditoria restrita à equipe.' };
  }

  if (collectionPath === 'caseFinancials') {
    return isActiveAdminOrConsultor(actor)
      ? { allowed: true }
      : { allowed: false, reason: 'Financeiro restrito a administradores e consultores.' };
  }

  if (segs.length === 3 && segs[0] === 'users') {
    if (isActiveStaff(actor)) return { allowed: true };
    return actor.authenticated && actor.uid === segs[1]
      ? { allowed: true }
      : { allowed: false, reason: 'Acesso negado.' };
  }

  if (collectionPath === 'userPresence') {
    return isActiveAdminOrConsultor(actor)
      ? { allowed: true }
      : { allowed: false, reason: 'Monitoramento de presença restrito a administradores e consultores.' };
  }

  if (collectionPath === 'accessDeniedLogs') {
    return isActiveAdminOrConsultor(actor)
      ? { allowed: true }
      : { allowed: false, reason: 'Logs de acesso negado são restritos a administradores e consultores.' };
  }

  if (!actor.authenticated) {
    return { allowed: false, reason: 'Autenticação necessária para listar esta coleção.' };
  }

  return { allowed: true };
}

export function canWriteDocument(
  store: LocalSqliteStore,
  actor: DbActorContext,
  op: 'set' | 'update' | 'delete',
  docPath: string,
  payload: Record<string, unknown> | undefined,
): AuthzDecision {
  const { collectionPath, docId } = normalizeDocPath(docPath);
  const segs = splitPath(collectionPath);
  const root = segs[0];
  const existing = store.getDoc(docPath);

  // accessDeniedLogs: strictly immutable even for admins (matches firestore.rules allow update, delete: if false)
  if (collectionPath === 'accessDeniedLogs') {
    if (op === 'set' && !existing && actor.authenticated && payload?.actorUid === actor.uid) {
      return { allowed: true };
    }
    return { allowed: false, reason: 'Logs de acesso negado são imutáveis e aceitam apenas criação pelo próprio usuário.' };
  }

  if (isActiveAdmin(actor)) return { allowed: true };

  // config/* -> admin only
  if (collectionPath === 'config') {
    return { allowed: false, reason: 'Somente administradores podem alterar configurações.' };
  }

  // clientBackups & admin-only collections (including subcollections) -> admin only
  if (root === 'clientBackups' || ADMIN_ONLY_COLLECTIONS.has(root)) {
    return { allowed: false, reason: 'Somente administradores podem gerenciar este recurso.' };
  }

  // users/{uid}
  if (collectionPath === 'users') {
    if (op === 'delete') {
      return { allowed: false, reason: 'Somente administradores podem remover usuários.' };
    }
    if (!actor.authenticated || docId !== actor.uid) {
      return { allowed: false, reason: 'Você só pode atualizar seu próprio perfil.' };
    }
    // Block self role, status, or clientId escalation/tampering
    const attemptedRole = typeof payload?.role === 'string' ? payload.role.trim().toLowerCase() : null;
    const attemptedStatus = typeof payload?.status === 'string' ? payload.status.trim().toLowerCase() : null;
    const hasClientIdProp = Boolean(payload && Object.prototype.hasOwnProperty.call(payload, 'clientId'));
    const attemptedClientId =
      typeof payload?.clientId === 'string' ? payload.clientId.trim() : payload?.clientId ?? null;

    if (!existing) {
      if (attemptedRole && attemptedRole !== 'cliente') {
        return { allowed: false, reason: 'Não é permitido atribuir perfil privilegiado.' };
      }
      if (attemptedStatus && attemptedStatus !== 'pendente' && attemptedStatus !== 'ativo') {
        return { allowed: false, reason: 'Status inicial inválido para cadastro próprio.' };
      }
      if (hasClientIdProp && attemptedClientId) {
        // Only allow linking clientId on self-registration if the client record already belongs to this user/email
        if (!actorOwnsClientId(store, actor, attemptedClientId)) {
          return { allowed: false, reason: 'Não é permitido vincular perfil a outro cliente.' };
        }
      }
      return { allowed: true };
    }

    const existingRole =
      typeof existing.data.role === 'string' ? existing.data.role.trim().toLowerCase() : 'cliente';
    if (attemptedRole && attemptedRole !== existingRole) {
      return { allowed: false, reason: 'Somente administradores podem alterar perfis de acesso.' };
    }
    const existingStatus =
      typeof existing.data.status === 'string' ? existing.data.status.trim().toLowerCase() : 'ativo';
    if (attemptedStatus && attemptedStatus !== existingStatus) {
      return { allowed: false, reason: 'Somente administradores podem alterar o status da conta.' };
    }
    const existingClientId =
      typeof existing.data.clientId === 'string' ? existing.data.clientId.trim() : '';
    if (hasClientIdProp && String(attemptedClientId || '') !== existingClientId) {
      // Allow linking own clientId only if it was previously empty AND matches verified email/uid ownership
      if (existingClientId || !attemptedClientId || !actorOwnsClientId(store, actor, attemptedClientId)) {
        return { allowed: false, reason: 'Somente administradores podem alterar o vínculo de cliente.' };
      }
    }
    return { allowed: true };
  }

  // userPresence/{uid}
  if (collectionPath === 'userPresence') {
    if (op === 'delete') {
      return isActiveAdmin(actor)
        ? { allowed: true }
        : { allowed: false, reason: 'Somente administradores podem remover registros de presença.' };
    }
    if (actor.authenticated && docId === actor.uid) {
      return { allowed: true };
    }
    return { allowed: false, reason: 'Você só pode atualizar sua própria presença.' };
  }

  // users/{uid}/identityDocuments & users/{uid}/costSimulations
  if (segs.length === 3 && segs[0] === 'users') {
    const ownerUid = segs[1];
    if (isActiveStaff(actor)) return { allowed: true };
    if (actor.authenticated && actor.uid === ownerUid) return { allowed: true };
    return { allowed: false, reason: 'Você só pode gerenciar seus próprios registros privados.' };
  }

  // Public creations: leads, partnerProposals, ruleEngineDecisionLogs, diagnosticSessions, clientTestimonials
  if (collectionPath === 'diagnosticSessions') {
    return op === 'delete' && !isActiveStaff(actor)
      ? { allowed: false, reason: 'Permissão insuficiente.' }
      : { allowed: true };
  }

  if (collectionPath === 'leads') {
    if (op === 'delete') return { allowed: false, reason: 'Somente administradores podem excluir leads.' };
    if (isActiveStaff(actor)) return { allowed: true };
    if (!existing && op === 'set') return { allowed: true };
    const isSafeSelfLeadUpdate =
      Boolean(existing) &&
      existing!.data.statusFunil === 'Novo' &&
      Boolean(payload) &&
      (!('statusFunil' in payload!) || payload!.statusFunil === 'Novo') &&
      !('notas' in payload!);
    // Allow lead owner or active high-entropy session token update of non-internal fields only while statusFunil == 'Novo'
    if (isSafeSelfLeadUpdate && actor.authenticated) {
      const leadEmail = typeof existing!.data.email === 'string' ? existing!.data.email.trim().toLowerCase() : '';
      if (leadEmail && leadEmail === actor.email) return { allowed: true };
    }
    if (
      isSafeSelfLeadUpdate &&
      typeof existing!.data.sessionToken === 'string' &&
      existing!.data.sessionToken.length >= 20 &&
      payload?.sessionToken === existing!.data.sessionToken
    ) {
      return { allowed: true };
    }
    return { allowed: false, reason: 'Permissão insuficiente para alterar este diagnóstico.' };
  }

  if (collectionPath === 'partnerProposals') {
    if (!existing && op === 'set') return { allowed: true };
    return isActiveAdminOrConsultor(actor)
      ? { allowed: true }
      : { allowed: false, reason: 'Gestão de propostas restrita a administradores e consultores.' };
  }

  if (collectionPath === 'ruleEngineDecisionLogs') {
    if (!existing && op === 'set') return { allowed: true };
    return isActiveStaff(actor)
      ? { allowed: true }
      : { allowed: false, reason: 'Logs de decisão são somente leitura.' };
  }

  if (collectionPath === 'clientTestimonials') {
    if (!existing && op === 'set' && payload?.aprovado !== true) return { allowed: true };
    return isActiveStaff(actor)
      ? { allowed: true }
      : { allowed: false, reason: 'Moderação de depoimentos restrita à equipe.' };
  }

  // Financial collections (admin & consultor full; client limited self-service updates)
  if (collectionPath === 'caseFinancials') {
    return isActiveAdminOrConsultor(actor)
      ? { allowed: true }
      : { allowed: false, reason: 'Operação financeira restrita a administradores e consultores.' };
  }

  if (collectionPath === 'budgets') {
    if (isActiveAdminOrConsultor(actor)) return { allowed: true };
    if (
      op === 'update' &&
      existing &&
      actorOwnsClientId(store, actor, existing.data.clientId) &&
      payload &&
      Object.keys(payload).every((k) => k === 'status' || k === 'aprovadoEm' || k === 'updatedAt') &&
      (payload.status === 'Aprovado' || payload.status === 'Recusado')
    ) {
      return { allowed: true };
    }
    return { allowed: false, reason: 'Operação de orçamento restrita à equipe ou aprovação do titular.' };
  }

  if (collectionPath === 'financialRecords') {
    if (isActiveAdminOrConsultor(actor)) return { allowed: true };
    if (
      op === 'update' &&
      existing &&
      actorOwnsClientId(store, actor, existing.data.clientId) &&
      payload &&
      Object.keys(payload).every((k) => k === 'comprovanteUrl' || k === 'updatedAt')
    ) {
      return { allowed: true };
    }
    return { allowed: false, reason: 'Operação financeira restrita a administradores e consultores.' };
  }

  // clients
  if (collectionPath === 'clients') {
    if (op === 'delete') return { allowed: false, reason: 'Somente administradores podem excluir clientes.' };
    if (isActiveStaff(actor)) return { allowed: true };
    if (existing && op === 'update' && actor.authenticated) {
      const cEmail = typeof existing.data.email === 'string' ? existing.data.email.trim().toLowerCase() : '';
      const ownsRecord =
        actorOwnsClientId(store, actor, docId) || (Boolean(actor.email) && cEmail === actor.email);
      const allowedClientSelfKeys = new Set([
        'userId',
        'nomeCompleto',
        'whatsapp',
        'cpf',
        'dataNascimento',
        'estadoCivil',
        'nacionalidade',
        'naturalidade',
        'enderecoCompleto',
        'profissao',
        'escolaridade',
        'passaporte',
        'preferenciaContato',
        'contatoEmergencia',
        'objetivoChile',
        'dataPrevistaMudanca',
        'lgpdAceito',
        'lgpdAceitoEm',
        'lgpdVersao',
        'updatedAt',
      ]);
      if (ownsRecord && payload && Object.keys(payload).every((k) => allowedClientSelfKeys.has(k))) {
        if ('userId' in payload && payload.userId !== actor.uid) {
          return { allowed: false, reason: 'Não é permitido vincular ficha a outro usuário.' };
        }
        return { allowed: true };
      }
    }
    return { allowed: false, reason: 'Alteração de clientes restrita à equipe.' };
  }

  // cases (staff full; client can submit NPS feedback on own case)
  if (collectionPath === 'cases') {
    if (isActiveStaff(actor)) return { allowed: true };
    if (
      op === 'update' &&
      existing &&
      actorOwnsClientId(store, actor, existing.data.clientId) &&
      payload &&
      Object.keys(payload).every((k) => k === 'npsNota' || k === 'npsComentario' || k === 'updatedAt')
    ) {
      return { allowed: true };
    }
    return { allowed: false, reason: 'Alteração de casos restrita à equipe.' };
  }

  // dependents (staff full; client can add/update own dependents)
  if (collectionPath === 'dependents') {
    if (isActiveStaff(actor)) return { allowed: true };
    if (op === 'set' && !existing && actorOwnsClientId(store, actor, payload?.clientId)) {
      return { allowed: true };
    }
    if (op === 'update' && existing && actorOwnsClientId(store, actor, existing.data.clientId)) {
      return { allowed: true };
    }
    return { allowed: false, reason: 'Gestão de dependentes restrita ao titular ou equipe.' };
  }

  // appointments (staff full; client can create own appointment)
  if (collectionPath === 'appointments') {
    if (isActiveStaff(actor)) return { allowed: true };
    if (op === 'set' && !existing && actorOwnsClientId(store, actor, payload?.clientId)) {
      return { allowed: true };
    }
    return { allowed: false, reason: 'Gestão de agendamentos restrita à equipe.' };
  }

  // partners & partnersPublic (admin & consultor only — matches firestore.rules)
  if (collectionPath === 'partners' || collectionPath === 'partnersPublic') {
    return isActiveAdminOrConsultor(actor)
      ? { allowed: true }
      : { allowed: false, reason: 'Gestão de parceiros restrita a administradores e consultores.' };
  }

  // caseDocuments (staff full; client can only update upload/submission fields on own doc, never approve)
  if (collectionPath === 'caseDocuments') {
    if (isActiveStaff(actor)) return { allowed: true };
    const allowedClientDocKeys = new Set([
      'arquivoUrl',
      'arquivoNome',
      'storagePath',
      'arquivoMimeType',
      'arquivoTamanhoBytes',
      'storageBackend',
      'metadataTags',
      'reviewMetadata',
      'enviadoPorUid',
      'enviadoEm',
      'status',
      'etapaEsteira',
      'dataEmissao',
      'dataValidadeCalculada',
      'versao',
      'historicoVersoes',
      'updatedAt',
    ]);
    if (
      op !== 'delete' &&
      existing &&
      payload &&
      actorOwnsClientId(store, actor, existing.data.clientId) &&
      Object.keys(payload).every((k) => allowedClientDocKeys.has(k)) &&
      (!('status' in payload) || payload.status === 'Enviado' || payload.status === 'Pendente')
    ) {
      return { allowed: true };
    }
    return { allowed: false, reason: 'Permissão insuficiente para alterar este documento.' };
  }

  // generatedDocuments (staff full; client can only confirm reading or sign released, non-cancelled own doc)
  if (collectionPath === 'generatedDocuments') {
    if (isActiveStaff(actor)) return { allowed: true };
    const isCancelled =
      (typeof existing?.data.canceladoEm === 'string' && existing.data.canceladoEm.trim() !== '') ||
      (typeof existing?.data.motivoCancelamento === 'string' && existing.data.motivoCancelamento.trim() !== '');
    const allowedClientSignKeys = new Set([
      'confirmadoLeituraEm',
      'confirmadoLeituraPor',
      'status',
      'assinaturaUrl',
      'assinaturaDataUrl',
      'assinadoEm',
      'assinaturaMetodo',
      'assinadoPorNome',
      'assinadoPorEmail',
      'assinadoPorDocumento',
      'assinaturaHashSha256',
      'assinaturaUserAgent',
      'assinaturaAceiteTermo',
      'updatedAt',
    ]);
    if (
      op !== 'delete' &&
      existing &&
      payload &&
      !isCancelled &&
      existing.data.liberadoAoCliente === true &&
      actorOwnsClientId(store, actor, existing.data.clientId) &&
      Object.keys(payload).every((k) => allowedClientSignKeys.has(k)) &&
      (!('status' in payload) || payload.status === 'Assinado')
    ) {
      return { allowed: true };
    }
    return { allowed: false, reason: 'Permissão insuficiente para assinar este documento.' };
  }

  // tasks (staff full; client can create own task/request)
  if (collectionPath === 'tasks') {
    if (isActiveStaff(actor)) return { allowed: true };
    if (op === 'set' && !existing && actorOwnsClientId(store, actor, payload?.clientId)) {
      return { allowed: true };
    }
    return { allowed: false, reason: 'Permissão insuficiente para alterar tarefas.' };
  }

  // communicationLogs (staff full; client can send chat messages and only mark own messages read)
  if (collectionPath === 'communicationLogs') {
    if (isActiveStaff(actor)) return { allowed: true };
    if (!actor.authenticated) return { allowed: false, reason: 'Autenticação necessária.' };
    if (op === 'set' && !existing) {
      if (payload?.remetenteUid === actor.uid && payload?.canal === 'Chat Portal') {
        return { allowed: true };
      }
    }
    if (
      op === 'update' &&
      existing &&
      payload &&
      actorOwnsClientId(store, actor, existing.data.clientId) &&
      Object.keys(payload).every((k) => k === 'lidaPeloCliente' || k === 'updatedAt')
    ) {
      return { allowed: true };
    }
    return { allowed: false, reason: 'Permissão insuficiente para alterar esta comunicação.' };
  }

  // clientNotifications (staff full; client can only mark own notifications read)
  if (collectionPath === 'clientNotifications') {
    if (isActiveStaff(actor)) return { allowed: true };
    if (
      op === 'update' &&
      existing &&
      payload &&
      actorOwnsClientId(store, actor, existing.data.clientId) &&
      Object.keys(payload).every((k) => k === 'lida' || k === 'lidaEm' || k === 'updatedAt')
    ) {
      return { allowed: true };
    }
    return { allowed: false, reason: 'Permissão insuficiente para alterar notificações.' };
  }

  // fcmTokens (own user or staff)
  if (collectionPath === 'fcmTokens') {
    if (isActiveStaff(actor)) return { allowed: true };
    if (!actor.authenticated) return { allowed: false, reason: 'Autenticação necessária.' };
    if (!existing && payload?.uid === actor.uid) return { allowed: true };
    if (existing && existing.data.uid === actor.uid) return { allowed: true };
    return { allowed: false, reason: 'Permissão insuficiente para este token.' };
  }

  // auditLogs (any authenticated user can insert)
  if (collectionPath === 'auditLogs') {
    if (op === 'set' && !existing && actor.authenticated) return { allowed: true };
    return isActiveAdmin(actor)
      ? { allowed: true }
      : { allowed: false, reason: 'Logs de auditoria são imutáveis.' };
  }

  // adminAudit/painel/logs (staff insert only)
  if (collectionPath === 'adminAudit/painel/logs') {
    if (op === 'set' && !existing && isActiveStaff(actor)) return { allowed: true };
    return { allowed: false, reason: 'Logs administrativos são imutáveis.' };
  }

  // All remaining collections -> active staff only
  return isActiveStaff(actor)
    ? { allowed: true }
    : { allowed: false, reason: 'Ação restrita à equipe autorizada.' };
}
