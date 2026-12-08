import type {
  AuthProviderKind,
  Client,
  Lead,
  PresenceDeviceType,
  PresencePortalStage,
  UserPresence,
  UserProfile,
  UserRole,
} from '../types/domain';
import { classifyClientEmailProvider } from './clientEmailAuth';

/** Um usuário é considerado "Online agora" se enviou heartbeat há menos de 5 minutos. */
export const PRESENCE_ONLINE_WINDOW_MS = 5 * 60 * 1000;
/** Intervalo de heartbeat enquanto a aba está visível (otimizado para cota gratuita Spark: 3 min). */
export const PRESENCE_HEARTBEAT_INTERVAL_MS = 180 * 1000;
/** Janela de atividade recente ("Recente" — últimos 15 minutos). */
export const PRESENCE_RECENT_WINDOW_MS = 15 * 60 * 1000;
/** Janela para KPI de cadastros recentes (7 dias). */
export const NEW_REGISTRATION_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export type PresenceStatusKind = 'online_portal' | 'online_site' | 'recent' | 'offline';

export interface UserActivityDirectoryRow {
  uid: string;
  nome: string;
  email: string;
  fotoUrl?: string;
  role: UserRole;
  accountStatus: UserProfile['status'];
  authProvider: AuthProviderKind;
  authProviderLabel: string;
  isNonGmail: boolean;
  emailProviderLabel: string;
  presenceStatus: PresenceStatusKind;
  isOnlineNow: boolean;
  isInClientPortalNow: boolean;
  currentPath: string;
  currentSection: string;
  portalStage?: PresencePortalStage;
  deviceType?: PresenceDeviceType;
  lastSeenAt?: string;
  lastSeenMs: number | null;
  sessionStartedAt?: string;
  createdAt?: string;
  registeredMs: number | null;
  isNewLast7Days: boolean;
  relativeLastSeen: string;
  sessionDurationLabel: string | null;
  linkedClient?: Client;
  linkedLead?: Lead;
  crmLinkStatus: 'equipe' | 'portal_liberado' | 'portal_pendente' | 'sem_ficha_crm';
}

export interface UserActivitySummaryKPIs {
  totalRegistered: number;
  totalClientsRegistered: number;
  totalStaffRegistered: number;
  onlineNowCount: number;
  onlineInClientPortalCount: number;
  onlineInSiteOrPanelCount: number;
  newLast7DaysCount: number;
  unlinkedClientsCount: number;
  nonGmailClientsCount: number;
}

export interface UserActivityDirectoryResult {
  rows: UserActivityDirectoryRow[];
  onlineInPortalRows: UserActivityDirectoryRow[];
  kpis: UserActivitySummaryKPIs;
}

export type UserActivityFilterId =
  | 'todos'
  | 'online'
  | 'no_portal'
  | 'clientes'
  | 'sem_crm'
  | 'sem_gmail'
  | 'novos_7d'
  | 'equipe';

export function resolveAuthProviderFromFirebaseUser(
  fbUser: { providerData?: Array<{ providerId?: string | null }> } | null | undefined,
): AuthProviderKind {
  const providers = fbUser?.providerData || [];
  if (providers.some((p) => p?.providerId === 'google.com')) return 'google';
  if (providers.some((p) => p?.providerId === 'password')) return 'password';
  return 'other';
}

export function formatAuthProviderLabel(provider?: AuthProviderKind): string {
  if (provider === 'google') return 'Google';
  if (provider === 'password') return 'E-mail e senha';
  return 'Cadastro web';
}

export function detectPresenceDeviceType(userAgent?: string, screenWidth?: number): PresenceDeviceType {
  const ua = (userAgent || '').toLowerCase();
  if (/ipad|tablet|playbook|silk/.test(ua)) return 'tablet';
  if (/mobi|android|iphone|ipod|blackberry|iemobile|opera mini/.test(ua)) return 'mobile';
  if (typeof screenWidth === 'number' && screenWidth > 0) {
    if (screenWidth < 640) return 'mobile';
    if (screenWidth < 1024) return 'tablet';
  }
  return 'desktop';
}

const PORTAL_TAB_LABELS: Record<string, string> = {
  resumo: 'Resumo & Docs',
  processo: 'Portal · Meu Processo',
  documentos: 'Portal · Documentos',
  custos: 'Portal · Custos no Chile',
  parceiros: 'Parceiros',
  biblioteca: 'Portal · Base Legal',
  simulador: 'Portal · Simulador SERMIG',
  financeiro: 'Portal · Financeiro & Contratos',
  suporte: 'Portal · Suporte & Chat',
  dados: 'Portal · Meus Dados',
};

const PRE_CONTRACT_TAB_SHORT: Record<string, string> = {
  resumo: 'Resumo & Docs',
  dados: 'Meus Dados',
  custos: 'Custos no Chile',
  parceiros: 'Parceiros',
};

export function formatCurrentSectionLabel(input: {
  pathname: string;
  portalTab?: string | null;
  portalStage?: string | null;
  role?: UserRole;
}): { currentPath: string; currentSection: string; inClientPortal: boolean } {
  const rawPath = (input.pathname || '/').split('?')[0].replace(/\/+$/, '') || '/';
  const currentPath = rawPath.slice(0, 160);

  if (currentPath === '/portal' || currentPath === '/acompanhar') {
    const inClientPortal = input.role === 'cliente' || currentPath === '/portal';
    const preTabLabel = input.portalTab ? PRE_CONTRACT_TAB_SHORT[input.portalTab] : null;
    if (input.portalStage === 'gratuito') {
      return {
        currentPath,
        currentSection: preTabLabel
          ? `Portal do Cliente · Área Gratuita (${preTabLabel})`
          : 'Portal do Cliente · Área Gratuita',
        inClientPortal,
      };
    }
    if (input.portalStage === 'pendente_liberacao') {
      return {
        currentPath,
        currentSection: preTabLabel
          ? `Portal do Cliente · Aguardando liberação (${preTabLabel})`
          : 'Portal do Cliente · Aguardando liberação',
        inClientPortal,
      };
    }
    if (input.portalTab && PORTAL_TAB_LABELS[input.portalTab]) {
      return {
        currentPath,
        currentSection: PORTAL_TAB_LABELS[input.portalTab],
        inClientPortal,
      };
    }
    return {
      currentPath,
      currentSection: currentPath === '/portal' ? 'Portal do Cliente' : 'Acesso ao Portal',
      inClientPortal,
    };
  }

  if (currentPath.startsWith('/painel')) {
    return { currentPath, currentSection: 'Painel Administrativo', inClientPortal: false };
  }
  if (currentPath === '/ferramentas') {
    return { currentPath, currentSection: 'Ferramentas Gratuitas', inClientPortal: false };
  }
  if (currentPath === '/diagnostico') {
    return { currentPath, currentSection: 'Diagnóstico Migratório', inClientPortal: false };
  }
  if (currentPath === '/parceiros') {
    return { currentPath, currentSection: 'Parceiros Credenciados', inClientPortal: false };
  }
  if (currentPath === '/seja-parceiro') {
    return { currentPath, currentSection: 'Inscrição de Parceiro', inClientPortal: false };
  }
  if (currentPath === '/videos') {
    return { currentPath, currentSection: 'Vídeos & Depoimentos', inClientPortal: false };
  }
  if (currentPath === '/quem-somos') {
    return { currentPath, currentSection: 'Quem Somos', inClientPortal: false };
  }
  return { currentPath, currentSection: 'Site Institucional', inClientPortal: false };
}

export function evaluatePresenceStatus(
  presence: Pick<UserPresence, 'online' | 'inClientPortal' | 'lastSeenMs'> | null | undefined,
  nowMs: number,
): PresenceStatusKind {
  if (!presence || typeof presence.lastSeenMs !== 'number' || !Number.isFinite(presence.lastSeenMs)) {
    return 'offline';
  }
  const ageMs = Math.max(0, nowMs - presence.lastSeenMs);
  if (presence.online && ageMs <= PRESENCE_ONLINE_WINDOW_MS) {
    return presence.inClientPortal ? 'online_portal' : 'online_site';
  }
  if (ageMs <= PRESENCE_RECENT_WINDOW_MS) {
    return 'recent';
  }
  return 'offline';
}

export function formatRelativePresence(
  lastSeenMs: number | null,
  status: PresenceStatusKind,
  nowMs: number,
): string {
  if (status === 'online_portal' || status === 'online_site') return 'Online agora';
  if (lastSeenMs === null || !Number.isFinite(lastSeenMs)) return 'Sem atividade registrada';
  const diffSec = Math.max(0, Math.floor((nowMs - lastSeenMs) / 1000));
  if (diffSec < 60) return 'há poucos segundos';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `há ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `há ${diffHours}h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'ontem';
  if (diffDays < 30) return `há ${diffDays} dias`;
  const diffMonths = Math.floor(diffDays / 30);
  return diffMonths === 1 ? 'há 1 mês' : `há ${diffMonths} meses`;
}

export function formatSessionDuration(sessionStartedAt: string | undefined, nowMs: number): string | null {
  if (!sessionStartedAt) return null;
  const startedMs = Date.parse(sessionStartedAt);
  if (!Number.isFinite(startedMs)) return null;
  const diffMin = Math.max(0, Math.floor((nowMs - startedMs) / 60000));
  if (diffMin < 1) return 'entrou agora';
  if (diffMin < 60) return `${diffMin} min na sessão`;
  const h = Math.floor(diffMin / 60);
  const m = diffMin % 60;
  return m > 0 ? `${h}h ${m}min na sessão` : `${h}h na sessão`;
}

function safeParseMs(iso?: string): number | null {
  if (!iso) return null;
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : null;
}

const PRESENCE_SORT_PRIORITY: Record<PresenceStatusKind, number> = {
  online_portal: 0,
  online_site: 1,
  recent: 2,
  offline: 3,
};

export function buildUserActivityDirectory(input: {
  users: UserProfile[];
  presenceList: UserPresence[];
  clients: Client[];
  leads: Lead[];
  nowMs?: number;
}): UserActivityDirectoryResult {
  const nowMs = input.nowMs ?? Date.now();

  const presenceByUid = new Map<string, UserPresence>();
  for (const p of input.presenceList) {
    if (p?.uid) presenceByUid.set(p.uid, p);
  }

  const clientById = new Map<string, Client>();
  const clientByUid = new Map<string, Client>();
  const clientByEmail = new Map<string, Client>();
  for (const cl of input.clients) {
    if (cl.arquivado) continue;
    clientById.set(cl.id, cl);
    if (cl.userId) clientByUid.set(cl.userId, cl);
    const norm = (cl.email || '').trim().toLowerCase();
    if (norm && !clientByEmail.has(norm)) clientByEmail.set(norm, cl);
  }

  const leadByEmail = new Map<string, Lead>();
  for (const ld of input.leads) {
    const norm = (ld.email || '').trim().toLowerCase();
    if (norm && !leadByEmail.has(norm)) leadByEmail.set(norm, ld);
  }

  // Consolida todos os UIDs (tanto de `users` quanto eventuais docs em `userPresence`)
  const mergedUsers = new Map<string, UserProfile>();
  for (const u of input.users) {
    if (u?.uid) mergedUsers.set(u.uid, u);
  }
  for (const p of input.presenceList) {
    if (p?.uid && !mergedUsers.has(p.uid)) {
      mergedUsers.set(p.uid, {
        uid: p.uid,
        nome: p.nome,
        email: p.email,
        role: p.role,
        status: p.role === 'cliente' ? 'pendente' : 'ativo',
        clientId: p.clientId,
        authProvider: p.authProvider,
        createdAt: p.sessionStartedAt,
        updatedAt: p.updatedAt,
      });
    }
  }

  const rows: UserActivityDirectoryRow[] = [];

  for (const u of mergedUsers.values()) {
    const emailNorm = (u.email || '').trim().toLowerCase();
    const presence = presenceByUid.get(u.uid) || null;
    const emailProvider = classifyClientEmailProvider(emailNorm);

    const linkedClient =
      (u.clientId ? clientById.get(u.clientId) : undefined) ||
      clientByUid.get(u.uid) ||
      (emailNorm ? clientByEmail.get(emailNorm) : undefined);

    const linkedLead = emailNorm ? leadByEmail.get(emailNorm) : undefined;

    const presenceStatus = evaluatePresenceStatus(presence, nowMs);
    const isOnlineNow = presenceStatus === 'online_portal' || presenceStatus === 'online_site';
    const isInClientPortalNow = presenceStatus === 'online_portal';

    const lastSeenMs =
      presence && Number.isFinite(presence.lastSeenMs)
        ? presence.lastSeenMs
        : safeParseMs(u.lastLoginAt || u.updatedAt || u.createdAt);

    const registeredMs = safeParseMs(u.createdAt);
    const isNewLast7Days =
      registeredMs !== null && nowMs - registeredMs <= NEW_REGISTRATION_WINDOW_MS;

    const inferredAuthProvider: AuthProviderKind =
      presence?.authProvider ||
      u.authProvider ||
      (emailProvider.isValid && !emailProvider.isGoogleDomain ? 'password' : 'google');

    let crmLinkStatus: UserActivityDirectoryRow['crmLinkStatus'];
    if (u.role !== 'cliente') {
      crmLinkStatus = 'equipe';
    } else if (linkedClient?.portalLiberado) {
      crmLinkStatus = 'portal_liberado';
    } else if (linkedClient) {
      crmLinkStatus = 'portal_pendente';
    } else {
      crmLinkStatus = 'sem_ficha_crm';
    }

    rows.push({
      uid: u.uid,
      nome: u.nome || linkedClient?.nomeCompleto || emailNorm || 'Usuário',
      email: emailNorm,
      fotoUrl: u.fotoUrl,
      role: u.role,
      accountStatus: u.status,
      authProvider: inferredAuthProvider,
      authProviderLabel: formatAuthProviderLabel(inferredAuthProvider),
      isNonGmail: emailProvider.isValid && !emailProvider.isGoogleDomain,
      emailProviderLabel: emailProvider.providerLabel,
      presenceStatus,
      isOnlineNow,
      isInClientPortalNow,
      currentPath: presence?.currentPath || '/',
      currentSection: presence?.currentSection || 'Sem sessão recente',
      portalStage: presence?.portalStage,
      deviceType: presence?.deviceType,
      lastSeenAt: presence?.lastSeenAt || u.lastLoginAt || u.updatedAt,
      lastSeenMs,
      sessionStartedAt: presence?.sessionStartedAt,
      createdAt: u.createdAt,
      registeredMs,
      isNewLast7Days,
      relativeLastSeen: formatRelativePresence(lastSeenMs, presenceStatus, nowMs),
      sessionDurationLabel: isOnlineNow ? formatSessionDuration(presence?.sessionStartedAt, nowMs) : null,
      linkedClient,
      linkedLead,
      crmLinkStatus,
    });
  }

  rows.sort((a, b) => {
    const prioDiff = PRESENCE_SORT_PRIORITY[a.presenceStatus] - PRESENCE_SORT_PRIORITY[b.presenceStatus];
    if (prioDiff !== 0) return prioDiff;
    const seenDiff = (b.lastSeenMs ?? 0) - (a.lastSeenMs ?? 0);
    if (seenDiff !== 0) return seenDiff;
    return (b.registeredMs ?? 0) - (a.registeredMs ?? 0);
  });

  const onlineInPortalRows = rows.filter((r) => r.isInClientPortalNow);
  const clientRows = rows.filter((r) => r.role === 'cliente');

  const kpis: UserActivitySummaryKPIs = {
    totalRegistered: rows.length,
    totalClientsRegistered: clientRows.length,
    totalStaffRegistered: rows.length - clientRows.length,
    onlineNowCount: rows.filter((r) => r.isOnlineNow).length,
    onlineInClientPortalCount: onlineInPortalRows.length,
    onlineInSiteOrPanelCount: rows.filter((r) => r.presenceStatus === 'online_site').length,
    newLast7DaysCount: rows.filter((r) => r.isNewLast7Days).length,
    unlinkedClientsCount: clientRows.filter((r) => r.crmLinkStatus === 'sem_ficha_crm').length,
    nonGmailClientsCount: clientRows.filter((r) => r.isNonGmail).length,
  };

  return { rows, onlineInPortalRows, kpis };
}

export function filterUserActivityRows(
  rows: UserActivityDirectoryRow[],
  filter: UserActivityFilterId,
  queryText: string,
): UserActivityDirectoryRow[] {
  const q = queryText.trim().toLowerCase();
  return rows.filter((row) => {
    if (filter === 'online' && !row.isOnlineNow) return false;
    if (filter === 'no_portal' && !row.isInClientPortalNow) return false;
    if (filter === 'clientes' && row.role !== 'cliente') return false;
    if (filter === 'sem_crm' && row.crmLinkStatus !== 'sem_ficha_crm') return false;
    if (filter === 'sem_gmail' && (!row.isNonGmail || row.role !== 'cliente')) return false;
    if (filter === 'novos_7d' && !row.isNewLast7Days) return false;
    if (filter === 'equipe' && row.role === 'cliente') return false;

    if (!q) return true;
    return (
      row.nome.toLowerCase().includes(q) ||
      row.email.toLowerCase().includes(q) ||
      row.currentSection.toLowerCase().includes(q) ||
      row.authProviderLabel.toLowerCase().includes(q) ||
      (row.linkedClient?.whatsapp || '').toLowerCase().includes(q)
    );
  });
}
