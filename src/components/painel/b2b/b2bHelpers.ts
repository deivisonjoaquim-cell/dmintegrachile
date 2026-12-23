import type React from 'react';
import type { B2BDeliveryTransport, B2BProspectStatus } from '../../../types/domain';
import type { B2BDraftStage, B2BDraftTone } from '../../../utils/b2bProspection';
import { getSafeHref } from '../../../utils/formatters';

export type B2BViewTab = 'fila' | 'cadencia' | 'historico';
export type AddDrawerMode = 'single' | 'bulk';

export interface BatchProgressState {
  kind: 'campaign' | 'prepare_drafts' | 'auto_send';
  label: string;
  current: number;
  total: number;
  succeeded: number;
  failed: number;
  detail: string;
}

export const STATUS_TEXT_TONES: Record<B2BProspectStatus, string> = {
  Pendente: 'text-amber-700 dark:text-amber-300',
  'Rascunho Pronto': 'text-sky-700 dark:text-sky-300',
  Enviado: 'text-emerald-700 dark:text-emerald-400',
  Respondeu: 'text-violet-700 dark:text-violet-300',
  Pulado: 'text-slate-500 dark:text-slate-400',
};

export const TRANSPORT_LABELS: Record<B2BDeliveryTransport, string> = {
  smtp: 'SMTP',
  brevo: 'Brevo',
  resend: 'Resend',
  gmail_web: 'Gmail Web',
  mailto: 'App E-mail',
};

export const STAGE_LABELS: Record<B2BDraftStage, string> = {
  initial: '1º Contato',
  followup_1: 'Follow-up #1',
  followup_2: 'Último Toque',
};

export const TONE_LABELS: Record<B2BDraftTone, string> = {
  executivo: 'Executivo',
  consultivo: 'Consultivo',
  direto: 'Direto',
};

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function formatSentTimestamp(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function sanitizeExternalUrl(raw?: string): string | null {
  return getSafeHref(raw, { allowRelativeUpload: false });
}

export function sleepAbortable(ms: number, stopRef: React.MutableRefObject<boolean>): Promise<boolean> {
  return new Promise((resolve) => {
    const started = Date.now();
    const timer = window.setInterval(() => {
      if (stopRef.current) {
        window.clearInterval(timer);
        resolve(false);
      } else if (Date.now() - started >= ms) {
        window.clearInterval(timer);
        resolve(true);
      }
    }, 250);
  });
}
