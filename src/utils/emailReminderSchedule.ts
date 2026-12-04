import type {
  Case,
  CaseDocument,
  Client,
  CommunicationLog,
  Deadline,
  Dependent,
  EmailReminderFrequency,
  EmailReminderSchedulePolicy,
  EmailReminderTimezone,
  VisaRequirement,
} from '../types/domain.ts';
import {
  collectExpirationReminders,
  type ExpirationReminderItem,
} from './documentExpiration.ts';

export const ALERT_THRESHOLD_PRESETS: readonly number[] = [60, 45, 30, 15, 7, 3] as const;

export const EMAIL_REMINDER_FREQUENCY_OPTIONS: Array<{
  id: EmailReminderFrequency;
  label: string;
  description: string;
}> = [
  {
    id: 'daily',
    label: 'Diariamente',
    description: 'Verifica a fila e dispara lembretes todos os dias no horário definido.',
  },
  {
    id: 'weekdays',
    label: 'Dias úteis (Seg–Sex)',
    description: 'Executa apenas de segunda a sexta-feira no horário agendado.',
  },
  {
    id: 'every_12h',
    label: 'A cada 12 horas',
    description: 'Executa duas vezes ao dia para acompanhamento intensivo de vencimentos.',
  },
];

export const EMAIL_REMINDER_TIMEZONE_OPTIONS: Array<{
  id: EmailReminderTimezone;
  label: string;
  utcOffsetHours: number;
}> = [
  { id: 'America/Sao_Paulo', label: 'Brasília (GMT-3)', utcOffsetHours: -3 },
  { id: 'America/Santiago', label: 'Santiago do Chile (GMT-3 / GMT-4)', utcOffsetHours: -3 },
  { id: 'UTC', label: 'UTC (GMT+0)', utcOffsetHours: 0 },
];

export interface EmailReminderTemplatePreset {
  id: string;
  label: string;
  description: string;
  subjectTemplate: string;
  introTemplate: string;
}

export const EMAIL_TEMPLATE_PRESETS: EmailReminderTemplatePreset[] = [
  {
    id: 'padrao_sermig',
    label: 'Padrão SERMIG',
    description: 'Tom institucional equilibrado para acompanhamento preventivo.',
    subjectTemplate: 'Lembrete de Vencimento ({{dias}}d): {{documento}} — {{empresa}}',
    introTemplate:
      'Identificamos no seu processo junto ao SERMIG que o item "{{documento}}" possui validade próxima do vencimento. Recomendamos providenciar a renovação ou o envio da versão atualizada pelo Portal do Cliente para evitar atrasos na análise migratória.',
  },
  {
    id: 'urgente_renovacao',
    label: 'Urgência & Prorrogação',
    description: 'Ideal para janelas curtas (≤ 15 dias) e vistos/residências.',
    subjectTemplate: '[AÇÃO PRIORITÁRIA] Validade próxima: {{documento}} ({{dias}}d) — {{empresa}}',
    introTemplate:
      'Atenção prioritária: restam poucos dias para o vencimento de "{{documento}}". Para preservar sua regularidade migratória no Chile e evitar exigências ou perda de prazo, encaminhe o documento renovado o quanto antes no Portal do Cliente.',
  },
  {
    id: 'preventivo_cordial',
    label: 'Preventivo Antecipado',
    description: 'Comunicação acolhedora para avisos com 30 a 60 dias de antecedência.',
    subjectTemplate: 'Aviso preventivo de validade: {{documento}} — {{empresa}}',
    introTemplate:
      'Passando com antecedência para lembrar que "{{documento}}" entrará em breve na janela de renovação. Como certidões, apostilas e traduções podem exigir alguns dias úteis, este aviso ajuda você a se organizar com tranquilidade.',
  },
];

export const DEFAULT_EMAIL_REMINDER_POLICY: EmailReminderSchedulePolicy = {
  enabled: true,
  alertThresholdsDays: [30, 15, 7],
  cooldownDays: 7,
  scheduleTime: '09:00',
  timezone: 'America/Sao_Paulo',
  frequency: 'daily',
  includeCaseDocuments: true,
  includePassports: true,
  includeVisaAndResidence: true,
  copyConsultant: false,
  copyCustomEmail: '',
  subjectTemplate: EMAIL_TEMPLATE_PRESETS[0].subjectTemplate,
  introTemplate: EMAIL_TEMPLATE_PRESETS[0].introTemplate,
  updatedAt: new Date(0).toISOString(),
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isValidScheduleTime(raw?: string): boolean {
  return Boolean(raw && TIME_RE.test(raw.trim()));
}

export function isValidOptionalEmail(raw?: string): boolean {
  const trimmed = (raw || '').trim();
  if (!trimmed) return true;
  if (/[\r\n]/.test(trimmed) || trimmed.length > 254) return false;
  return EMAIL_RE.test(trimmed);
}

export function normalizeAlertThresholds(raw?: number[]): number[] {
  if (!Array.isArray(raw)) return [...DEFAULT_EMAIL_REMINDER_POLICY.alertThresholdsDays];
  const unique = new Set<number>();
  for (const val of raw) {
    const n = Math.round(Number(val));
    if (Number.isFinite(n) && n >= 1 && n <= 180) {
      unique.add(n);
    }
  }
  const sorted = Array.from(unique).sort((a, b) => b - a);
  return sorted.length > 0 ? sorted.slice(0, 8) : [30, 15, 7];
}

export function normalizeEmailReminderPolicy(
  raw?: Partial<EmailReminderSchedulePolicy> | null,
): EmailReminderSchedulePolicy {
  const src = raw || {};
  const frequency: EmailReminderFrequency =
    src.frequency === 'daily' || src.frequency === 'weekdays' || src.frequency === 'every_12h'
      ? src.frequency
      : DEFAULT_EMAIL_REMINDER_POLICY.frequency;

  const timezone: EmailReminderTimezone =
    src.timezone === 'America/Sao_Paulo' || src.timezone === 'America/Santiago' || src.timezone === 'UTC'
      ? src.timezone
      : DEFAULT_EMAIL_REMINDER_POLICY.timezone;

  const scheduleTime = isValidScheduleTime(src.scheduleTime)
    ? (src.scheduleTime as string).trim()
    : DEFAULT_EMAIL_REMINDER_POLICY.scheduleTime;

  const cooldownRaw = Math.round(Number(src.cooldownDays ?? DEFAULT_EMAIL_REMINDER_POLICY.cooldownDays));
  const cooldownDays = Number.isFinite(cooldownRaw) ? Math.min(60, Math.max(1, cooldownRaw)) : 7;

  const subjectTemplate = (src.subjectTemplate || DEFAULT_EMAIL_REMINDER_POLICY.subjectTemplate)
    .replace(/[\r\n]+/g, ' ')
    .trim()
    .slice(0, 200);

  const introTemplate = (src.introTemplate || DEFAULT_EMAIL_REMINDER_POLICY.introTemplate)
    .trim()
    .slice(0, 1500);

  const copyCustomEmail = (src.copyCustomEmail || '').trim().slice(0, 200);

  return {
    enabled: src.enabled ?? DEFAULT_EMAIL_REMINDER_POLICY.enabled,
    alertThresholdsDays: normalizeAlertThresholds(src.alertThresholdsDays),
    cooldownDays,
    scheduleTime,
    timezone,
    frequency,
    includeCaseDocuments: src.includeCaseDocuments ?? true,
    includePassports: src.includePassports ?? true,
    includeVisaAndResidence: src.includeVisaAndResidence ?? true,
    copyConsultant: Boolean(src.copyConsultant),
    ...(copyCustomEmail ? { copyCustomEmail } : {}),
    subjectTemplate: subjectTemplate || DEFAULT_EMAIL_REMINDER_POLICY.subjectTemplate,
    introTemplate: introTemplate || DEFAULT_EMAIL_REMINDER_POLICY.introTemplate,
    ...(src.lastScheduledRunAt ? { lastScheduledRunAt: src.lastScheduledRunAt } : {}),
    ...(src.lastScheduledStatus ? { lastScheduledStatus: src.lastScheduledStatus } : {}),
    ...(src.lastScheduledSummary ? { lastScheduledSummary: src.lastScheduledSummary.slice(0, 400) } : {}),
    ...(src.nextScheduledRunAt ? { nextScheduledRunAt: src.nextScheduledRunAt } : {}),
    ...(src.updatedByUid ? { updatedByUid: src.updatedByUid } : {}),
    ...(src.updatedByEmail ? { updatedByEmail: src.updatedByEmail } : {}),
    updatedAt: src.updatedAt || new Date().toISOString(),
  };
}

export function validateEmailReminderPolicy(policy: EmailReminderSchedulePolicy): string[] {
  const errors: string[] = [];

  if (!Array.isArray(policy.alertThresholdsDays) || policy.alertThresholdsDays.length === 0) {
    errors.push('Selecione ao menos uma janela de antecedência (ex.: 30, 15 ou 7 dias).');
  } else {
    const invalid = policy.alertThresholdsDays.some((d) => !Number.isFinite(d) || d < 1 || d > 180);
    if (invalid) {
      errors.push('Cada janela de antecedência deve estar entre 1 e 180 dias.');
    }
  }

  if (!Number.isFinite(policy.cooldownDays) || policy.cooldownDays < 1 || policy.cooldownDays > 60) {
    errors.push('O intervalo anti-spam (cooldown) deve estar entre 1 e 60 dias.');
  }

  if (!isValidScheduleTime(policy.scheduleTime)) {
    errors.push('Informe um horário válido no formato HH:MM (ex.: 09:00).');
  }

  if (!policy.includeCaseDocuments && !policy.includePassports && !policy.includeVisaAndResidence) {
    errors.push('Ative ao menos uma categoria monitorada (Documentos, Passaportes ou Vistos/Residências).');
  }

  if (!isValidOptionalEmail(policy.copyCustomEmail)) {
    errors.push('O e-mail adicional em cópia (CC) informado é inválido.');
  }

  if (!policy.subjectTemplate || policy.subjectTemplate.trim().length < 5) {
    errors.push('Defina um modelo de assunto com ao menos 5 caracteres.');
  }

  if (!policy.introTemplate || policy.introTemplate.trim().length < 15) {
    errors.push('Defina um texto introdutório com ao menos 15 caracteres.');
  }

  return errors;
}

export function getMaxAlertWindowDays(policy: Pick<EmailReminderSchedulePolicy, 'alertThresholdsDays'>): number {
  const normalized = normalizeAlertThresholds(policy.alertThresholdsDays);
  return Math.max(...normalized, 30);
}

function getTimezoneUtcOffsetHours(tz: EmailReminderTimezone): number {
  const found = EMAIL_REMINDER_TIMEZONE_OPTIONS.find((item) => item.id === tz);
  return found ? found.utcOffsetHours : -3;
}

/**
 * Calcula a próxima execução agendada (ISO UTC) a partir da hora local configurada,
 * fuso horário e frequência (diária, dias úteis ou a cada 12h).
 */
export function computeNextReminderRunIso(
  policy: Pick<EmailReminderSchedulePolicy, 'scheduleTime' | 'timezone' | 'frequency' | 'lastScheduledRunAt'>,
  now: Date = new Date(),
): string {
  const match = TIME_RE.exec((policy.scheduleTime || '09:00').trim());
  const targetHour = match ? Number(match[1]) : 9;
  const targetMinute = match ? Number(match[2]) : 0;
  const offsetHours = getTimezoneUtcOffsetHours(policy.timezone);
  const offsetMs = offsetHours * 3600 * 1000;

  // Representação no fuso alvo deslocando o epoch UTC
  const localNowMs = now.getTime() + offsetMs;
  const localNow = new Date(localNowMs);

  const buildLocalCandidateUtc = (year: number, month: number, day: number, hour: number, minute: number) =>
    Date.UTC(year, month, day, hour, minute, 0, 0) - offsetMs;

  if (policy.frequency === 'every_12h') {
    const firstSlot = buildLocalCandidateUtc(
      localNow.getUTCFullYear(),
      localNow.getUTCMonth(),
      localNow.getUTCDate(),
      targetHour,
      targetMinute,
    );
    const secondHour = (targetHour + 12) % 24;
    const secondDayOffset = targetHour + 12 >= 24 ? 1 : 0;
    const secondSlot = buildLocalCandidateUtc(
      localNow.getUTCFullYear(),
      localNow.getUTCMonth(),
      localNow.getUTCDate() + secondDayOffset,
      secondHour,
      targetMinute,
    );
    const nextDaySlot = buildLocalCandidateUtc(
      localNow.getUTCFullYear(),
      localNow.getUTCMonth(),
      localNow.getUTCDate() + 1,
      targetHour,
      targetMinute,
    );

    const candidates = [firstSlot, secondSlot, nextDaySlot].sort((a, b) => a - b);
    const chosen = candidates.find((ts) => ts > now.getTime() + 30_000) ?? nextDaySlot;
    return new Date(chosen).toISOString();
  }

  let dayOffset = 0;
  for (let i = 0; i < 8; i++) {
    const candidateUtc = buildLocalCandidateUtc(
      localNow.getUTCFullYear(),
      localNow.getUTCMonth(),
      localNow.getUTCDate() + dayOffset,
      targetHour,
      targetMinute,
    );
    const candidateLocal = new Date(candidateUtc + offsetMs);
    const weekday = candidateLocal.getUTCDay(); // 0=Dom, 6=Sáb
    const isWeekdayOk = policy.frequency !== 'weekdays' || (weekday >= 1 && weekday <= 5);

    if (candidateUtc > now.getTime() + 30_000 && isWeekdayOk) {
      return new Date(candidateUtc).toISOString();
    }
    dayOffset += 1;
  }

  const fallback = buildLocalCandidateUtc(
    localNow.getUTCFullYear(),
    localNow.getUTCMonth(),
    localNow.getUTCDate() + 1,
    targetHour,
    targetMinute,
  );
  return new Date(fallback).toISOString();
}

export type ScheduledReminderQueueStatus = 'scheduled' | 'cooldown' | 'missing_email';

export interface ScheduledReminderQueueItem {
  item: ExpirationReminderItem;
  queueStatus: ScheduledReminderQueueStatus;
  matchedThresholdDays: number;
  recipientEmail: string;
  lastSentAt?: string;
  effectiveCooldownDays: number;
  nextDispatchIso: string;
  reason: string;
}

export interface ScheduledReminderQueueSummary {
  items: ScheduledReminderQueueItem[];
  readyToSend: ScheduledReminderQueueItem[];
  inCooldown: ScheduledReminderQueueItem[];
  missingEmail: ScheduledReminderQueueItem[];
  monitoredTotal: number;
  nextRunIso: string;
}

function isPassportReminderItem(item: ExpirationReminderItem): boolean {
  return (
    item.sourceKind === 'passaporte_cadastro' ||
    /passaporte/i.test(item.doc.nomeDocumento || '')
  );
}

function matchesPolicyScope(
  item: ExpirationReminderItem,
  policy: Pick<
    EmailReminderSchedulePolicy,
    'includeCaseDocuments' | 'includePassports' | 'includeVisaAndResidence'
  >,
): boolean {
  if (item.itemKind === 'visto' || item.itemKind === 'prazo_visto') {
    return policy.includeVisaAndResidence;
  }
  if (isPassportReminderItem(item)) {
    return policy.includePassports;
  }
  return policy.includeCaseDocuments;
}

function resolveMatchedThreshold(daysRemaining: number | null, thresholds: number[]): number {
  const asc = [...normalizeAlertThresholds(thresholds)].sort((a, b) => a - b);
  if (daysRemaining === null || daysRemaining <= 0) {
    return asc[0] ?? 7;
  }
  const hit = asc.find((t) => daysRemaining <= t);
  return hit ?? asc[asc.length - 1] ?? 30;
}

function findLatestEmailLogForItem(
  item: ExpirationReminderItem,
  communicationLogs: CommunicationLog[],
): CommunicationLog | undefined {
  return communicationLogs
    .filter((log) => {
      if (log.canal !== 'E-mail') return false;
      if (log.documentId && log.documentId === item.doc.id) return true;
      if (
        log.caseId === item.caseObj.id &&
        (log.assunto || '').includes('Vencimento') &&
        (log.assunto || '').includes(item.doc.nomeDocumento)
      ) {
        return true;
      }
      return false;
    })
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))[0];
}

export function buildScheduledReminderQueue(params: {
  policy: EmailReminderSchedulePolicy;
  docs: CaseDocument[];
  cases: Case[];
  clients: Client[];
  dependents?: Dependent[];
  visaRequirements?: VisaRequirement[];
  deadlines?: Deadline[];
  communicationLogs?: CommunicationLog[];
  now?: Date;
}): ScheduledReminderQueueSummary {
  const {
    policy,
    docs,
    cases,
    clients,
    dependents = [],
    visaRequirements = [],
    deadlines = [],
    communicationLogs = [],
    now = new Date(),
  } = params;

  const maxWindow = getMaxAlertWindowDays(policy);
  const nextRunIso = computeNextReminderRunIso(policy, now);
  const summary = collectExpirationReminders({
    docs,
    cases,
    clients,
    dependents,
    visaRequirements,
    deadlines,
    hoje: now,
    warningDays: maxWindow,
  });

  const scoped = summary.expiringItems.filter((item) => matchesPolicyScope(item, policy));

  const queue: ScheduledReminderQueueItem[] = scoped.map((item) => {
    const email = (item.client?.email || '').trim();
    const matchedThresholdDays = resolveMatchedThreshold(item.daysRemaining, policy.alertThresholdsDays);
    const effectiveCooldownDays =
      item.severity === 'vencido' || item.severity === 'critico'
        ? Math.min(policy.cooldownDays, 2)
        : policy.cooldownDays;

    if (!email || !EMAIL_RE.test(email)) {
      return {
        item,
        queueStatus: 'missing_email',
        matchedThresholdDays,
        recipientEmail: '',
        effectiveCooldownDays,
        nextDispatchIso: nextRunIso,
        reason: 'Cliente sem e-mail válido cadastrado no CRM.',
      };
    }

    const latestLog = findLatestEmailLogForItem(item, communicationLogs);
    if (latestLog?.createdAt) {
      const parsedMs = Date.parse(latestLog.createdAt);
      if (Number.isFinite(parsedMs)) {
        const diffDays = (now.getTime() - parsedMs) / 86400000;
        if (diffDays < effectiveCooldownDays) {
          const remainingDays = Math.max(1, Math.ceil(effectiveCooldownDays - diffDays));
          return {
            item,
            queueStatus: 'cooldown',
            matchedThresholdDays,
            recipientEmail: email,
            lastSentAt: latestLog.createdAt,
            effectiveCooldownDays,
            nextDispatchIso: nextRunIso,
            reason: `Enviado recentemente · novo envio liberado em ${remainingDays} dia(s).`,
          };
        }
      }
    }

    return {
      item,
      queueStatus: 'scheduled',
      matchedThresholdDays,
      recipientEmail: email,
      lastSentAt: latestLog?.createdAt,
      effectiveCooldownDays,
      nextDispatchIso: nextRunIso,
      reason: policy.enabled
        ? `Na fila da janela ≤ ${matchedThresholdDays}d`
        : `Elegível (≤ ${matchedThresholdDays}d) · agendador pausado`,
    };
  });

  return {
    items: queue,
    readyToSend: queue.filter((q) => q.queueStatus === 'scheduled'),
    inCooldown: queue.filter((q) => q.queueStatus === 'cooldown'),
    missingEmail: queue.filter((q) => q.queueStatus === 'missing_email'),
    monitoredTotal: summary.monitoredCount,
    nextRunIso,
  };
}

export function renderEmailTemplatePreview(params: {
  subjectTemplate: string;
  introTemplate: string;
  clientName: string;
  documentName: string;
  daysRemaining: number | null;
  expirationDateBR: string;
  caseTitle: string;
  brandName: string;
}): { subject: string; intro: string } {
  const daysText =
    params.daysRemaining === null
      ? '—'
      : params.daysRemaining <= 0
        ? '0'
        : String(params.daysRemaining);

  const replaceTokens = (raw: string) =>
    raw
      .replace(/\{\{\s*cliente\s*\}\}/gi, params.clientName || 'Cliente')
      .replace(/\{\{\s*documento\s*\}\}/gi, params.documentName || 'Documento')
      .replace(/\{\{\s*dias\s*\}\}/gi, daysText)
      .replace(/\{\{\s*validade\s*\}\}/gi, params.expirationDateBR || '—')
      .replace(/\{\{\s*processo\s*\}\}/gi, params.caseTitle || 'Processo Migratório')
      .replace(/\{\{\s*empresa\s*\}\}/gi, params.brandName || 'D&M Integra Chile');

  return {
    subject: replaceTokens(params.subjectTemplate || DEFAULT_EMAIL_REMINDER_POLICY.subjectTemplate)
      .replace(/[\r\n]+/g, ' ')
      .trim(),
    intro: replaceTokens(params.introTemplate || DEFAULT_EMAIL_REMINDER_POLICY.introTemplate).trim(),
  };
}
