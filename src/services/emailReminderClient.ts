import { auth } from '../firebase';
import type { CommunicationLog, EmailReminderRunStatus, EmailReminderSchedulePolicy } from '../types/domain';
import { isDevE2eActive } from '../utils/devE2eBridge';
import type { ExpirationItemKind, ExpirationReminderItem } from '../utils/documentExpiration';

async function getFirebaseIdToken(forceRefresh = false): Promise<string> {
  if (import.meta.env.DEV && isDevE2eActive()) {
    return 'dev-e2e-id-token';
  }
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Sessão não autenticada. Faça login novamente para enviar e-mails.');
  }
  return user.getIdToken(forceRefresh);
}

async function fetchAuthedEmailApi(url: string, init: RequestInit = {}): Promise<Response> {
  const buildHeaders = async (forceRefresh: boolean): Promise<Headers> => {
    const token = await getFirebaseIdToken(forceRefresh);
    const headers = new Headers(init.headers || undefined);
    headers.set('Authorization', `Bearer ${token}`);
    return headers;
  };

  let resp = await fetch(url, { ...init, headers: await buildHeaders(false) });
  if (resp.status === 401 && auth.currentUser && !(import.meta.env.DEV && isDevE2eActive())) {
    resp = await fetch(url, { ...init, headers: await buildHeaders(true) });
  }
  return resp;
}

export interface EmailSchedulerStatusResponse {
  active: boolean;
  enabled: boolean;
  scheduleTime: string;
  timezone: EmailReminderSchedulePolicy['timezone'];
  frequency: EmailReminderSchedulePolicy['frequency'];
  alertThresholdsDays: number[];
  cooldownDays: number;
  queuedCount: number;
  nextRunAt: string | null;
  lastRunAt: string | null;
  lastRunStatus: EmailReminderRunStatus;
  lastRunSummary: string;
  syncedAt: string | null;
  totalRuns: number;
  recentRuns: Array<{
    ranAt: string;
    trigger: 'scheduled' | 'manual_sync';
    status: EmailReminderRunStatus;
    sentEmails: number;
    coveredDocs: number;
    failedCount: number;
    summary: string;
  }>;
}

export interface EmailServiceHealth {
  ok: boolean;
  smtpConfigured: boolean;
  hostConfigured?: boolean;
  host?: string;
  port?: number;
  secure?: boolean;
  from?: string;
  replyTo?: string;
  missingVars?: string[];
  alertDays: number;
  cooldownDays: number;
  scheduler?: EmailSchedulerStatusResponse;
  error?: string;
}

export interface SmtpVerificationResponse {
  ok: boolean;
  smtpConfigured: boolean;
  hostLabel: string;
  port: number;
  secure: boolean;
  alertDays: number;
  cooldownDays: number;
  message: string;
}

export interface EmailReminderPayloadItem {
  docId: string;
  itemKind?: ExpirationItemKind;
  caseId: string;
  caseTitle: string;
  clientId: string;
  clientName: string;
  clientEmail: string;
  nomeDocumento: string;
  pessoa: string;
  obrigatorio: boolean;
  status: string;
  severity: ExpirationReminderItem['severity'];
  daysRemaining: number | null;
  dataEmissao?: string;
  dataValidadeEfetiva?: string;
  dataValidadeBR: string;
  statusLabel: string;
}

export interface EmailDispatchResponse {
  ok: boolean;
  smtpConfigured: boolean;
  alertDays?: number;
  sentEmails: number;
  coveredDocs: number;
  skippedCooldown: number;
  skippedNoEmail: number;
  failedCount: number;
  warning?: string;
  previewHtml?: string;
  previewSubject?: string;
  previewTo?: string;
  outcomes: Array<{
    docId: string;
    clientEmail: string;
    status: 'sent' | 'preview' | 'skipped_cooldown' | 'skipped_no_email' | 'failed';
    reason?: string;
    messageId?: string;
  }>;
  createdLogs: CommunicationLog[];
}

export function mapReminderItemsToEmailPayload(items: ExpirationReminderItem[]): EmailReminderPayloadItem[] {
  return items.map((item) => ({
    docId: item.doc.id,
    itemKind: item.itemKind,
    caseId: item.caseObj.id,
    caseTitle: item.caseObj.titulo,
    clientId: item.client?.id || item.doc.clientId,
    clientName: item.client?.nomeCompleto || 'Cliente',
    clientEmail: item.client?.email || '',
    nomeDocumento: item.doc.nomeDocumento,
    pessoa: item.doc.pessoa || 'Titular',
    obrigatorio: item.doc.obrigatorio,
    status: item.doc.status,
    severity: item.severity,
    daysRemaining: item.daysRemaining,
    dataEmissao: item.dataEmissao,
    dataValidadeEfetiva: item.dataValidadeEfetiva,
    dataValidadeBR: item.dataValidadeBR,
    statusLabel: item.statusLabel,
  }));
}

export function findLatestEmailLogForDoc(
  docId: string,
  communicationLogs: CommunicationLog[],
): CommunicationLog | undefined {
  return communicationLogs
    .filter((log) => log.canal === 'E-mail' && log.documentId === docId)
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))[0];
}

export async function fetchEmailAutomationHealth(): Promise<EmailServiceHealth> {
  if (!auth.currentUser && !(import.meta.env.DEV && isDevE2eActive())) {
    return {
      ok: false,
      smtpConfigured: false,
      alertDays: 30,
      cooldownDays: 7,
      error: 'Sessão administrativa não autenticada no momento. Faça login novamente e clique em "Atualizar Status".',
    };
  }
  const resp = await fetchAuthedEmailApi('/api/emails/health');
  if (!resp.ok) {
    const errPayload = (await resp.json().catch(() => ({}))) as { error?: string };
    return {
      ok: false,
      smtpConfigured: false,
      alertDays: 30,
      cooldownDays: 7,
      error: errPayload.error || `Falha HTTP ${resp.status} ao consultar o status SMTP do servidor.`,
    };
  }
  const data = (await resp.json()) as Partial<EmailServiceHealth>;
  return {
    ok: Boolean(data.ok),
    smtpConfigured: Boolean(data.smtpConfigured),
    hostConfigured: Boolean(data.hostConfigured),
    host: data.host || '',
    port: data.port,
    secure: data.secure,
    from: data.from,
    replyTo: data.replyTo || '',
    missingVars: Array.isArray(data.missingVars) ? data.missingVars : [],
    alertDays: Number(data.alertDays || 30),
    cooldownDays: Number(data.cooldownDays || 7),
    scheduler: data.scheduler,
  };
}

export async function syncEmailReminderScheduleClient(params: {
  policy: EmailReminderSchedulePolicy;
  items: ExpirationReminderItem[];
  communicationLogs: CommunicationLog[];
  brandName?: string;
}): Promise<{ ok: boolean; smtpConfigured: boolean; scheduler: EmailSchedulerStatusResponse }> {
  const portalUrl =
    typeof window !== 'undefined' && window.location?.origin
      ? `${window.location.origin}/portal`
      : '';
  const resp = await fetchAuthedEmailApi('/api/emails/schedule', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      policy: params.policy,
      items: mapReminderItemsToEmailPayload(params.items),
      communicationLogs: params.communicationLogs,
      brandName: params.brandName,
      portalUrl,
    }),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    ok?: boolean;
    smtpConfigured?: boolean;
    scheduler?: EmailSchedulerStatusResponse;
    error?: string;
  };
  if (!resp.ok || !data.scheduler) {
    throw new Error(data.error || 'Falha ao sincronizar o agendamento de lembretes no servidor.');
  }
  return {
    ok: Boolean(data.ok),
    smtpConfigured: Boolean(data.smtpConfigured),
    scheduler: data.scheduler,
  };
}

export async function verifySmtpConnectionClient(): Promise<SmtpVerificationResponse> {
  const resp = await fetchAuthedEmailApi('/api/emails/verify-smtp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  const data = (await resp.json().catch(() => ({}))) as Partial<SmtpVerificationResponse> & { error?: string };
  if (!resp.ok) {
    throw new Error(data.error || 'Falha ao verificar a conexão SMTP do servidor.');
  }
  return data as SmtpVerificationResponse;
}

export async function sendTestReminderEmailClient(params?: {
  toEmail?: string;
  brandName?: string;
  subjectTemplate?: string;
  introTemplate?: string;
  alertDays?: number;
}): Promise<{ ok: boolean; smtpConfigured: boolean; message: string; messageId?: string }> {
  const portalUrl =
    typeof window !== 'undefined' && window.location?.origin
      ? `${window.location.origin}/portal`
      : '';
  const resp = await fetchAuthedEmailApi('/api/emails/test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      toEmail: params?.toEmail,
      brandName: params?.brandName,
      portalUrl,
      subjectTemplate: params?.subjectTemplate,
      introTemplate: params?.introTemplate,
      alertDays: params?.alertDays,
    }),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    ok?: boolean;
    smtpConfigured?: boolean;
    message?: string;
    messageId?: string;
    error?: string;
  };
  return {
    ok: Boolean(resp.ok && data.ok),
    smtpConfigured: Boolean(data.smtpConfigured),
    message: data.message || data.error || 'Não foi possível enviar o e-mail de teste.',
    messageId: data.messageId,
  };
}

export async function sendExpirationReminderEmails(params: {
  items: ExpirationReminderItem[];
  communicationLogs: CommunicationLog[];
  brandName?: string;
  copyConsultant?: boolean;
  copyCustomEmail?: string;
  forceSend?: boolean;
  previewOnly?: boolean;
  alertDaysOverride?: number;
  cooldownDaysOverride?: number;
  subjectTemplate?: string;
  introTemplate?: string;
}): Promise<EmailDispatchResponse> {
  const payloadItems = mapReminderItemsToEmailPayload(params.items);
  const portalUrl =
    typeof window !== 'undefined' && window.location?.origin
      ? `${window.location.origin}/portal`
      : '';

  const resp = await fetchAuthedEmailApi('/api/emails/expiration-reminders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      items: payloadItems,
      communicationLogs: params.communicationLogs,
      brandName: params.brandName,
      portalUrl,
      copyConsultant: Boolean(params.copyConsultant),
      copyCustomEmail: params.copyCustomEmail,
      forceSend: Boolean(params.forceSend),
      previewOnly: Boolean(params.previewOnly),
      alertDaysOverride: params.alertDaysOverride,
      cooldownDaysOverride: params.cooldownDaysOverride,
      subjectTemplate: params.subjectTemplate,
      introTemplate: params.introTemplate,
    }),
  });

  const data = (await resp.json().catch(() => ({}))) as Partial<EmailDispatchResponse> & {
    error?: string;
  };
  if (!resp.ok) {
    throw new Error(data.error || 'Falha ao acionar serviço de automação de e-mails.');
  }

  return data as EmailDispatchResponse;
}

export interface PortalEmailAlertStatus {
  ok: boolean;
  smtpConfigured: boolean;
  defaultAlertDays: number;
  cooldownDays: number;
  clientEmail: string;
}

export interface PortalExpirationAlertDispatchResponse {
  ok: boolean;
  mode: 'preview' | 'auto' | 'manual';
  smtpConfigured: boolean;
  sent: boolean;
  skippedCooldown?: boolean;
  alertDays: number;
  recipientEmail: string;
  eligibleCount: number;
  subject: string;
  previewHtml: string;
  messageId?: string;
  message: string;
}

export async function fetchPortalEmailAlertStatus(): Promise<PortalEmailAlertStatus> {
  const token = await getFirebaseIdToken();
  const resp = await fetch('/api/portal/expiration-alerts/status', {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!resp.ok) {
    return {
      ok: false,
      smtpConfigured: false,
      defaultAlertDays: 30,
      cooldownDays: 7,
      clientEmail: auth.currentUser?.email || '',
    };
  }
  return (await resp.json()) as PortalEmailAlertStatus;
}

export async function dispatchPortalExpirationEmailAlert(params: {
  items: ExpirationReminderItem[];
  alertDays: number;
  mode: 'preview' | 'auto' | 'manual';
  clientName: string;
  caseTitle?: string;
  brandName?: string;
}): Promise<PortalExpirationAlertDispatchResponse> {
  const token = await getFirebaseIdToken();
  const payloadItems = mapReminderItemsToEmailPayload(params.items);
  const portalUrl =
    typeof window !== 'undefined' && window.location?.origin
      ? `${window.location.origin}/portal`
      : '';

  const resp = await fetch('/api/portal/expiration-alerts/dispatch', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      items: payloadItems,
      alertDays: params.alertDays,
      mode: params.mode,
      clientName: params.clientName,
      caseTitle: params.caseTitle,
      brandName: params.brandName,
      portalUrl,
    }),
  });

  const data = (await resp.json().catch(() => ({}))) as Partial<PortalExpirationAlertDispatchResponse> & {
    error?: string;
  };
  if (!resp.ok) {
    throw new Error(data.error || 'Não foi possível processar o alerta de vencimento por e-mail.');
  }
  return data as PortalExpirationAlertDispatchResponse;
}

