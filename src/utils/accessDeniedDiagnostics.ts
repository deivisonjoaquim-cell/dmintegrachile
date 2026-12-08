import type {
  AccessDeniedConflictOrigin,
  AccessDeniedLog,
  Client,
  UserProfile,
} from '../types/domain';

export interface AccessDeniedRuntimeSnapshot {
  actorUid: string;
  actorEmail: string;
  emailVerified: boolean;
  authProvider: 'google' | 'password' | 'other';
  userRole: string;
  userStatus: string;
  userClientId?: string;
  portalClientId?: string;
  portalClientUserId?: string;
  portalClientUnlocked?: boolean;
  operation: string;
  targetPath: string;
  originRoute?: string;
  source?: string;
  errorSummary?: string;
}

export interface AccessDeniedDiagnosticVerdict {
  conflictOrigin: AccessDeniedConflictOrigin;
  categoryLabel: string;
  shortTag: string;
  severity: 'critica' | 'alta' | 'media';
  probableCause: string;
  recommendedAction: string;
  targetCollection: string;
  targetDocId: string;
  checks: Array<{
    label: string;
    status: 'ok' | 'warn' | 'fail';
    detail: string;
  }>;
}

const ADMIN_ONLY_COLLECTIONS = new Set([
  'b2bProspects',
  'b2bProspectionConfig',
  'clientBackups',
]);

const FINANCIAL_STAFF_COLLECTIONS = new Set([
  'caseFinancials',
  'budgets',
  'financialRecords',
]);

const STAFF_ONLY_COLLECTIONS = new Set([
  'partners',
  'partnerProposals',
  'ruleEngineDecisionLogs',
  'messageTemplates',
  'documentTemplates',
  'auditLogs',
  'adminAudit',
  'accessDeniedLogs',
]);

const CLIENT_OWNED_COLLECTIONS = new Set([
  'clients',
  'dependents',
  'cases',
  'caseDocuments',
  'deadlines',
  'tasks',
  'appointments',
  'viabilityAssessments',
  'generatedDocuments',
  'clientNotifications',
  'communicationLogs',
  'budgets',
  'financialRecords',
]);

export function parseFirestoreTargetPath(rawPath?: string | null): {
  targetPath: string;
  targetCollection: string;
  targetDocId: string;
} {
  const clean = (rawPath || '').trim().replace(/^\/+|\/+$/g, '');
  if (!clean) {
    return { targetPath: 'desconhecido', targetCollection: 'desconhecido', targetDocId: '' };
  }
  const parts = clean.split('/').filter(Boolean);
  return {
    targetPath: clean.slice(0, 220),
    targetCollection: (parts[0] || 'desconhecido').slice(0, 80),
    targetDocId: (parts[1] || '').slice(0, 128),
  };
}

export function getConflictOriginMeta(origin: AccessDeniedConflictOrigin): {
  label: string;
  shortTag: string;
  toneClass: string;
} {
  switch (origin) {
    case 'tabela_usuarios':
      return {
        label: 'Conflito na Tabela de Usuários',
        shortTag: 'Tabela users',
        toneClass: 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
      };
    case 'regra_rls':
      return {
        label: 'Bloqueio na Regra de RLS',
        shortTag: 'Regra RLS',
        toneClass: 'bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300 border-red-200 dark:border-red-800',
      };
    case 'vinculo_cliente':
      return {
        label: 'Conflito de Vínculo (users ↔ clients)',
        shortTag: 'Vínculo cliente',
        toneClass: 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-800 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
      };
    case 'sessao_email':
      return {
        label: 'Sessão / E-mail Não Verificado',
        shortTag: 'E-mail / Sessão',
        toneClass: 'bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-800',
      };
    case 'escopo_papel':
    default:
      return {
        label: 'Restrição de Papel (RBAC)',
        shortTag: 'Escopo RBAC',
        toneClass: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700',
      };
  }
}

/**
 * Classifica deterministicamente uma tentativa de acesso negado para distinguir
 * se o bloqueio decorreu de conflito na tabela `users`, vínculo `users ↔ clients`,
 * verificação de e-mail, escopo RBAC ou política/regra de RLS (`firestore.rules`).
 */
export function diagnoseAccessDeniedAttempt(
  snapshot: AccessDeniedRuntimeSnapshot,
): AccessDeniedDiagnosticVerdict {
  const { targetPath, targetCollection, targetDocId } = parseFirestoreTargetPath(snapshot.targetPath);
  const role = (snapshot.userRole || 'desconhecido').trim().toLowerCase();
  const status = (snapshot.userStatus || 'desconhecido').trim().toLowerCase();
  const op = (snapshot.operation || 'write').trim().toLowerCase();
  const isStaffRole = role === 'admin' || role === 'consultor' || role === 'assistente';

  const checks: AccessDeniedDiagnosticVerdict['checks'] = [
    {
      label: 'Registro na tabela users',
      status: status === 'ausente' || status === 'inativo' ? 'fail' : status === 'pendente' ? 'warn' : 'ok',
      detail:
        status === 'ausente'
          ? `Documento users/${snapshot.actorUid} não encontrado.`
          : `Papel "${role}" · status "${status}"${snapshot.userClientId ? ` · clientId=${snapshot.userClientId}` : ' · sem clientId'}.`,
    },
    {
      label: 'Verificação de e-mail',
      status: snapshot.emailVerified ? 'ok' : isStaffRole ? 'fail' : 'warn',
      detail: snapshot.emailVerified
        ? `E-mail verificado (${snapshot.authProvider}).`
        : `E-mail não verificado (${snapshot.authProvider}).`,
    },
  ];

  // 1. Documento ausente ou conta inativa na tabela `users`
  if (status === 'ausente' || status === 'inativo') {
    const meta = getConflictOriginMeta('tabela_usuarios');
    return {
      conflictOrigin: 'tabela_usuarios',
      categoryLabel: meta.label,
      shortTag: meta.shortTag,
      severity: 'critica',
      probableCause:
        status === 'inativo'
          ? `A conta "${snapshot.actorEmail}" está marcada como INATIVA na tabela de usuários (users/${snapshot.actorUid}), o que bloqueia operações protegidas.`
          : `O perfil users/${snapshot.actorUid} não existe ou não sincronizou na tabela de usuários antes da operação "${op}" em "${targetPath}".`,
      recommendedAction:
        status === 'inativo'
          ? 'Reative o status da conta para "ativo" em Administração → Equipe/Usuários caso o acesso seja legítimo.'
          : 'Verifique se o cadastro inicial em users/{uid} foi concluído e peça ao usuário para recarregar a sessão.',
      targetCollection,
      targetDocId,
      checks,
    };
  }

  // 2. Staff sem e-mail verificado (bloqueado por isSignedIn() nas regras)
  if (isStaffRole && !snapshot.emailVerified) {
    const meta = getConflictOriginMeta('sessao_email');
    return {
      conflictOrigin: 'sessao_email',
      categoryLabel: meta.label,
      shortTag: meta.shortTag,
      severity: 'critica',
      probableCause: `Conta com papel de equipe ("${role}") está com e-mail não verificado no token de autenticação. As regras exigem e-mail verificado para privilégios administrativos.`,
      recommendedAction: 'Solicite login com conta Google verificada ou confirmação de e-mail antes de operar o painel administrativo.',
      targetCollection,
      targetDocId,
      checks,
    };
  }

  // 3. Restrições explícitas de escopo de papel (RBAC esperado)
  if (
    targetPath === 'config/bancario' &&
    role !== 'admin'
  ) {
    const meta = getConflictOriginMeta('escopo_papel');
    return {
      conflictOrigin: 'escopo_papel',
      categoryLabel: meta.label,
      shortTag: meta.shortTag,
      severity: 'media',
      probableCause: `Tentativa de "${op}" em "config/bancario" por usuário com papel "${role}". Dados bancários são exclusivos de administradores.`,
      recommendedAction: 'Comportamento esperado de sigilo RBAC. Caso precise liberar acesso, promova a conta para "admin" em Equipe.',
      targetCollection,
      targetDocId,
      checks,
    };
  }

  if (role === 'assistente' && FINANCIAL_STAFF_COLLECTIONS.has(targetCollection)) {
    const meta = getConflictOriginMeta('escopo_papel');
    return {
      conflictOrigin: 'escopo_papel',
      categoryLabel: meta.label,
      shortTag: meta.shortTag,
      severity: 'media',
      probableCause: `Conta com papel "assistente" tentou "${op}" na coleção financeira "${targetCollection}". Assistentes têm isolamento financeiro estrito.`,
      recommendedAction: 'Comportamento esperado de isolamento financeiro. Para acesso financeiro, altere o papel na tabela users para "consultor" ou "admin".',
      targetCollection,
      targetDocId,
      checks,
    };
  }

  if (
    role === 'cliente' &&
    (ADMIN_ONLY_COLLECTIONS.has(targetCollection) ||
      (STAFF_ONLY_COLLECTIONS.has(targetCollection) && targetCollection !== 'auditLogs'))
  ) {
    const meta = getConflictOriginMeta('escopo_papel');
    return {
      conflictOrigin: 'escopo_papel',
      categoryLabel: meta.label,
      shortTag: meta.shortTag,
      severity: 'media',
      probableCause: `Usuário com papel "cliente" na tabela users tentou "${op}" na coleção exclusiva de equipe "${targetCollection}".`,
      recommendedAction: 'Se este usuário deveria atuar como equipe, atualize o campo role na tabela users; caso contrário, o bloqueio está correto.',
      targetCollection,
      targetDocId,
      checks,
    };
  }

  // 4. Operações de cliente em `leads` ou `auditLogs` sem e-mail verificado
  if (
    role === 'cliente' &&
    !snapshot.emailVerified &&
    (targetCollection === 'leads' || targetCollection === 'auditLogs')
  ) {
    const meta = getConflictOriginMeta('sessao_email');
    return {
      conflictOrigin: 'sessao_email',
      categoryLabel: meta.label,
      shortTag: meta.shortTag,
      severity: 'media',
      probableCause: `Conta "${snapshot.actorEmail}" (e-mail não verificado) tentou "${op}" em "${targetCollection}", que exige e-mail verificado para consultas por e-mail/auditoria.`,
      recommendedAction: 'Oriente o cliente a confirmar o e-mail ou utilize a liberação manual no painel administrativo (operações de dados básicos não exigem verificação).',
      targetCollection,
      targetDocId,
      checks,
    };
  }

  // 5. Conflito de vínculo entre `users/{uid}` e `clients/{id}` para clientes
  if (role === 'cliente' && CLIENT_OWNED_COLLECTIONS.has(targetCollection)) {
    const hasClientLinkOnUser = Boolean(snapshot.userClientId && snapshot.userClientId.trim());
    const isDirectClientDoc = targetCollection === 'clients' && Boolean(targetDocId);
    const clientIdMismatch =
      isDirectClientDoc &&
      hasClientLinkOnUser &&
      snapshot.userClientId !== targetDocId;
    const clientUserIdMismatch =
      Boolean(snapshot.portalClientUserId) &&
      snapshot.portalClientUserId !== snapshot.actorUid;
    const missingLink =
      !hasClientLinkOnUser &&
      (!snapshot.portalClientUserId || snapshot.portalClientUserId !== snapshot.actorUid);

    checks.push({
      label: 'Vínculo users ↔ clients',
      status: clientIdMismatch || clientUserIdMismatch || missingLink ? 'fail' : 'ok',
      detail: clientIdMismatch
        ? `users.clientId (${snapshot.userClientId}) diverge do alvo clients/${targetDocId}.`
        : clientUserIdMismatch
          ? `clients.userId (${snapshot.portalClientUserId}) pertence a outro UID.`
          : missingLink
            ? 'users.clientId vazio e clients.userId não vinculado ao UID atual.'
            : `Vínculo consistente (${snapshot.userClientId || snapshot.portalClientId || targetDocId}).`,
    });

    if (clientIdMismatch || clientUserIdMismatch || missingLink) {
      const meta = getConflictOriginMeta('vinculo_cliente');
      return {
        conflictOrigin: 'vinculo_cliente',
        categoryLabel: meta.label,
        shortTag: meta.shortTag,
        severity: 'alta',
        probableCause: clientIdMismatch
          ? `Conflito de vínculo: o perfil na tabela users aponta para clientId="${snapshot.userClientId}", mas o portal tentou "${op}" em "${targetPath}".`
          : clientUserIdMismatch
            ? `A ficha de cliente está vinculada a outro UID (${snapshot.portalClientUserId}) diferente da conta ativa (${snapshot.actorUid}).`
            : `A conta "${snapshot.actorEmail}" ainda não possui vínculo clientId/userId sincronizado para operar em "${targetPath}".`,
        recommendedAction: 'Abra Clientes & Portal → Usuários & Presença e clique em "Vincular / Liberar Portal" para alinhar users.clientId e clients.userId.',
        targetCollection,
        targetDocId,
        checks,
      };
    }

    if (snapshot.portalClientUnlocked === false && targetCollection !== 'clients' && targetCollection !== 'communicationLogs') {
      const meta = getConflictOriginMeta('vinculo_cliente');
      return {
        conflictOrigin: 'vinculo_cliente',
        categoryLabel: meta.label,
        shortTag: meta.shortTag,
        severity: 'media',
        probableCause: `O cadastro do cliente está vinculado, mas "portalLiberado" ainda é falso — coleções de processo ("${targetCollection}") exigem portal liberado.`,
        recommendedAction: 'Libere o Portal do Cliente no cadastro do cliente para habilitar o acesso às coleções do processo.',
        targetCollection,
        targetDocId,
        checks,
      };
    }
  }

  // 6. Tentativa de um usuário editar `users/{outroUid}`
  if (targetCollection === 'users' && targetDocId && targetDocId !== snapshot.actorUid && !isStaffRole) {
    const meta = getConflictOriginMeta('escopo_papel');
    return {
      conflictOrigin: 'escopo_papel',
      categoryLabel: meta.label,
      shortTag: meta.shortTag,
      severity: 'alta',
      probableCause: `Conta "${snapshot.actorEmail}" (UID ${snapshot.actorUid}) tentou "${op}" no perfil de outro usuário (users/${targetDocId}).`,
      recommendedAction: 'Bloqueio legítimo de isolamento entre contas. Investigue se houve tentativa indevida ou UID incorreto no formulário.',
      targetCollection,
      targetDocId,
      checks,
    };
  }

  // 7. Se perfil na tabela users, e-mail e vínculo estavam consistentes -> Bloqueio direto na Regra de RLS (firestore.rules)
  checks.push({
    label: 'Avaliação da Regra RLS (firestore.rules)',
    status: 'fail',
    detail: `Credenciais e tabela users consistentes para "${op}" em "${targetPath}", mas a regra de segurança rejeitou a operação.`,
  });

  const meta = getConflictOriginMeta('regra_rls');
  return {
    conflictOrigin: 'regra_rls',
    categoryLabel: meta.label,
    shortTag: meta.shortTag,
    severity: 'critica',
    probableCause: `Bloqueio direto na regra de segurança (RLS / firestore.rules) durante "${op}" em "${targetPath}". O usuário ("${role}" · "${status}") tinha perfil válido na tabela users, indicando campo fora da allowlist (affectedKeys), validação de formato/tamanho ou condição restritiva na regra.`,
    recommendedAction: `Inspecione a regra de "${targetCollection}" em firestore.rules (validador de campos/affectedKeys) e confirme se as regras mais recentes foram publicadas.`,
    targetCollection,
    targetDocId,
    checks,
  };
}

/**
 * Reavalia um registro salvo de `accessDeniedLogs` cruzando com o estado ATUAL
 * da tabela `users` e de `clients` no Painel Administrativo, mostrando tanto o
 * diagnóstico original quanto se o conflito já foi resolvido ou ainda persiste.
 */
export function crossCheckAccessDeniedWithLiveRecords(
  log: AccessDeniedLog,
  liveUsers: UserProfile[],
  liveClients: Client[],
): {
  liveUser: UserProfile | null;
  liveClient: Client | null;
  liveVerdict: AccessDeniedDiagnosticVerdict;
  driftNotes: string[];
} {
  const liveUser =
    liveUsers.find((u) => u.uid === log.actorUid) ||
    liveUsers.find((u) => (u.email || '').trim().toLowerCase() === (log.actorEmail || '').trim().toLowerCase()) ||
    null;

  const candidateClientId =
    (log.targetCollection === 'clients' && log.targetDocId) ||
    liveUser?.clientId ||
    log.userClientId ||
    '';

  const liveClient =
    (candidateClientId ? liveClients.find((c) => c.id === candidateClientId) : null) ||
    liveClients.find((c) => c.userId === log.actorUid) ||
    liveClients.find((c) => (c.email || '').trim().toLowerCase() === (log.actorEmail || '').trim().toLowerCase()) ||
    null;

  const liveVerdict = diagnoseAccessDeniedAttempt({
    actorUid: log.actorUid,
    actorEmail: log.actorEmail,
    emailVerified: log.emailVerified,
    authProvider: log.authProvider,
    userRole: liveUser?.role || (liveUser ? 'cliente' : log.userRole),
    userStatus: liveUser ? liveUser.status || 'ativo' : 'ausente',
    userClientId: liveUser?.clientId || '',
    portalClientId: liveClient?.id,
    portalClientUserId: liveClient?.userId,
    portalClientUnlocked: liveClient ? liveClient.portalLiberado === true : undefined,
    operation: log.operation,
    targetPath: log.targetPath,
    originRoute: log.originRoute,
    source: log.source,
    errorSummary: log.errorSummary,
  });

  const driftNotes: string[] = [];
  if (liveUser && liveUser.status && liveUser.status !== log.userStatus) {
    driftNotes.push(`Status em users mudou: "${log.userStatus}" → "${liveUser.status}".`);
  }
  if (liveUser && liveUser.role && liveUser.role !== log.userRole) {
    driftNotes.push(`Papel em users mudou: "${log.userRole}" → "${liveUser.role}".`);
  }
  if (liveUser && (liveUser.clientId || '') !== (log.userClientId || '')) {
    driftNotes.push(`Vínculo clientId mudou: "${log.userClientId || 'vazio'}" → "${liveUser.clientId || 'vazio'}".`);
  }
  if (liveClient && liveClient.userId !== log.actorUid) {
    driftNotes.push(`clients/${liveClient.id}.userId está "${liveClient.userId || 'vazio'}" (esperado: ${log.actorUid}).`);
  }
  if (liveClient && !liveClient.portalLiberado) {
    driftNotes.push(`clients/${liveClient.id} ainda está com portalLiberado = false.`);
  }

  return {
    liveUser,
    liveClient,
    liveVerdict,
    driftNotes,
  };
}
