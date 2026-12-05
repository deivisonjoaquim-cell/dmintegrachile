import { auth, handleFirestoreError, OperationType } from '../firebase';
import { sbGetDoc, sbUpsertDoc } from '../lib/supabaseDb';
import type { EmailReminderSchedulePolicy, UserProfile } from '../types/domain';
import { registrarAuditoria } from '../utils/audit';
import {
  devE2eSaveDocument,
  getDevE2eDataset,
  isDevE2eActive,
} from '../utils/devE2eBridge';
import {
  computeNextReminderRunIso,
  DEFAULT_EMAIL_REMINDER_POLICY,
  normalizeEmailReminderPolicy,
} from '../utils/emailReminderSchedule';
import { sanitizeFirestoreData } from '../utils/firestoreUtils';

const EMAIL_REMINDER_POLICY_PATH = 'config/emailReminders';

function getE2eEmailReminderPolicy(): EmailReminderSchedulePolicy {
  const ds = getDevE2eDataset();
  const list = (ds.emailReminders as EmailReminderSchedulePolicy[] | undefined) || [];
  if (list.length > 0) {
    return normalizeEmailReminderPolicy(list[0]);
  }
  return normalizeEmailReminderPolicy({
    ...DEFAULT_EMAIL_REMINDER_POLICY,
    nextScheduledRunAt: computeNextReminderRunIso(DEFAULT_EMAIL_REMINDER_POLICY),
    updatedAt: new Date().toISOString(),
  });
}

export async function fetchEmailReminderPolicyAdmin(): Promise<EmailReminderSchedulePolicy> {
  if (import.meta.env.DEV && isDevE2eActive()) {
    return getE2eEmailReminderPolicy();
  }
  try {
    const raw = await sbGetDoc<Partial<EmailReminderSchedulePolicy>>('config', 'emailReminders');
    if (!raw) {
      const normalized = normalizeEmailReminderPolicy(DEFAULT_EMAIL_REMINDER_POLICY);
      return {
        ...normalized,
        nextScheduledRunAt: normalized.enabled ? computeNextReminderRunIso(normalized) : undefined,
        updatedAt: new Date().toISOString(),
      };
    }
    const normalized = normalizeEmailReminderPolicy(raw);
    return {
      ...normalized,
      nextScheduledRunAt:
        normalized.nextScheduledRunAt ||
        (normalized.enabled ? computeNextReminderRunIso(normalized) : undefined),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, EMAIL_REMINDER_POLICY_PATH);
  }
}

export async function saveEmailReminderPolicyAdmin(
  policy: EmailReminderSchedulePolicy,
  actor?: UserProfile | null,
): Promise<EmailReminderSchedulePolicy> {
  const nowIso = new Date().toISOString();
  const normalized = normalizeEmailReminderPolicy(policy);
  const nextRun = normalized.enabled ? computeNextReminderRunIso(normalized) : undefined;

  const safePolicy: EmailReminderSchedulePolicy = sanitizeFirestoreData({
    ...normalized,
    ...(nextRun ? { nextScheduledRunAt: nextRun } : {}),
    updatedByUid: actor?.uid || auth.currentUser?.uid || 'admin',
    updatedByEmail: actor?.email || auth.currentUser?.email || 'admin',
    updatedAt: nowIso,
  });

  if (import.meta.env.DEV && isDevE2eActive()) {
    devE2eSaveDocument(
      'emailReminders',
      'emailReminders',
      safePolicy as unknown as Record<string, unknown>,
    );
    return safePolicy;
  }

  try {
    await sbUpsertDoc('config', 'emailReminders', safePolicy as unknown as Record<string, unknown>);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, EMAIL_REMINDER_POLICY_PATH);
  }

  if (actor) {
    await registrarAuditoria(
      'atualizar_politica_lembretes_email',
      'config',
      'emailReminders',
      'agendamento_smtp',
      null,
      `Lembretes SMTP ${safePolicy.enabled ? 'ativados' : 'pausados'} (${safePolicy.frequency} às ${safePolicy.scheduleTime} · janelas ${safePolicy.alertThresholdsDays.join('/')}d)`,
      actor.role,
    ).catch(() => undefined);
  }

  return safePolicy;
}
