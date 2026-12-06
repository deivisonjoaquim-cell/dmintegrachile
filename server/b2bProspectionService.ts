import fs from 'node:fs';
import path from 'node:path';
import type { B2BProspectionAttachmentConfig } from '../src/types/domain.ts';
import { isRealBusinessEmail } from '../src/utils/b2bProspection.ts';
import { assertPathInsideBaseDir } from './imagePreprocessor.ts';
import {
  createNodemailerTransporter,
  getSmtpConfigFromEnv,
} from './emailReminderService.ts';

export const MAX_B2B_PDF_BYTES = 10 * 1024 * 1024; // 10 MB
const META_FILENAME = 'pinned-attachment.json';
const STORED_PDF_FILENAME = 'dm-integra-alianza-b2b.pdf';

export function getB2BAttachmentsDir(uploadDir: string): string {
  const dir = path.resolve(uploadDir, 'b2b-attachments');
  try {
    fs.mkdirSync(dir, { recursive: true });
  } catch {
    // Ignore read-only environments
  }
  return dir;
}

export function isValidPdfBuffer(buf: Buffer): boolean {
  if (!buf || buf.length < 5 || buf.length > MAX_B2B_PDF_BYTES) return false;
  return buf.subarray(0, 5).toString('ascii') === '%PDF-';
}

export function sanitizePdfDisplayFilename(rawName: string): string {
  const base = path.basename(String(rawName || '').trim()).replace(/[^\w.\-\s()]/g, '');
  if (!base || !base.toLowerCase().endsWith('.pdf')) {
    return 'DM Integra Chile - Alianza B2B (ES).pdf';
  }
  return base.slice(0, 140);
}

export function savePinnedB2BAttachment(params: {
  uploadDir: string;
  buffer: Buffer;
  originalFilename: string;
  uploadedBy: string;
}): B2BProspectionAttachmentConfig {
  if (!isValidPdfBuffer(params.buffer)) {
    throw new Error('Arquivo inválido. Envie um PDF válido (até 10 MB).');
  }

  const dir = getB2BAttachmentsDir(params.uploadDir);
  const pdfPath = assertPathInsideBaseDir(path.join(dir, STORED_PDF_FILENAME), dir);
  const metaPath = assertPathInsideBaseDir(path.join(dir, META_FILENAME), dir);

  fs.writeFileSync(pdfPath, params.buffer);

  const config: B2BProspectionAttachmentConfig = {
    id: 'default',
    filename: sanitizePdfDisplayFilename(params.originalFilename),
    storedPath: STORED_PDF_FILENAME,
    sizeBytes: params.buffer.length,
    uploadedAt: new Date().toISOString(),
    uploadedBy: params.uploadedBy.slice(0, 180),
  };

  fs.writeFileSync(metaPath, JSON.stringify(config, null, 2), 'utf8');
  return config;
}

export function getPinnedB2BAttachment(uploadDir: string): {
  config: B2BProspectionAttachmentConfig | null;
  filePath: string | null;
} {
  const dir = getB2BAttachmentsDir(uploadDir);
  const metaPath = assertPathInsideBaseDir(path.join(dir, META_FILENAME), dir);
  const pdfPath = assertPathInsideBaseDir(path.join(dir, STORED_PDF_FILENAME), dir);

  if (!fs.existsSync(metaPath) || !fs.existsSync(pdfPath)) {
    return { config: null, filePath: null };
  }

  try {
    const raw = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as B2BProspectionAttachmentConfig;
    const resolvedPdf = assertPathInsideBaseDir(path.join(dir, path.basename(raw.storedPath || STORED_PDF_FILENAME)), dir);
    if (!fs.existsSync(resolvedPdf)) return { config: null, filePath: null };
    return { config: raw, filePath: resolvedPdf };
  } catch {
    return { config: null, filePath: null };
  }
}

export function clearPinnedB2BAttachment(uploadDir: string): void {
  const dir = getB2BAttachmentsDir(uploadDir);
  const metaPath = assertPathInsideBaseDir(path.join(dir, META_FILENAME), dir);
  const pdfPath = assertPathInsideBaseDir(path.join(dir, STORED_PDF_FILENAME), dir);
  try {
    if (fs.existsSync(metaPath)) fs.unlinkSync(metaPath);
    if (fs.existsSync(pdfPath)) fs.unlinkSync(pdfPath);
  } catch {
    // ignore cleanup errors
  }
}

export function getB2BMailTransportStatus(): {
  ready: boolean;
  provider: 'smtp' | 'resend' | 'none';
  fromLabel: string;
  hint: string;
} {
  const smtp = getSmtpConfigFromEnv();
  if (smtp.configured) {
    return {
      ready: true,
      provider: 'smtp',
      fromLabel: smtp.from,
      hint: `Envio real via SMTP (${smtp.host}:${smtp.port}).`,
    };
  }

  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  if (resendKey) {
    const from = (process.env.RESEND_FROM || process.env.SMTP_FROM || 'D&M Integra Chile <contato@dmintegrachile.com>').trim();
    return {
      ready: true,
      provider: 'resend',
      fromLabel: from,
      hint: 'Envio real via Resend API.',
    };
  }

  return {
    ready: false,
    provider: 'none',
    fromLabel: '',
    hint: 'Configure SMTP_HOST, SMTP_USER e SMTP_PASS (Gmail App Password) ou RESEND_API_KEY nos Secrets do servidor para disparar e-mails reais.',
  };
}

function parseCcList(rawCc?: string): string[] {
  if (!rawCc || !rawCc.trim()) return [];
  const items = rawCc
    .split(/[,;]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  for (const addr of items) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(addr)) {
      throw new Error(`Endereço em CC inválido: ${addr}`);
    }
  }
  return Array.from(new Set(items)).slice(0, 5);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function plainTextToExecutiveHtml(body: string): string {
  const escaped = escapeHtml(body);
  const linked = escaped.replace(
    /(https?:\/\/[^\s<]+)/g,
    '<a href="$1" style="color:#0F3D91;text-decoration:underline;">$1</a>',
  );
  const paragraphs = linked
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px 0;line-height:1.6;">${p.replace(/\n/g, '<br/>')}</p>`)
    .join('');

  return `<!doctype html>
<html lang="es">
  <body style="margin:0;padding:24px;background:#f8fafc;font-family:Inter,Segoe UI,Arial,sans-serif;color:#0f172a;font-size:14px;">
    <div style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;padding:28px;">
      ${paragraphs}
    </div>
  </body>
</html>`;
}

export async function sendB2BProposalEmail(params: {
  to: string;
  cc?: string;
  subject: string;
  body: string;
  uploadDir: string;
  attachPinnedPdf?: boolean;
}): Promise<{
  ok: true;
  transport: 'smtp' | 'resend';
  messageId: string;
  sentAt: string;
  attachedFilename: string | null;
}> {
  const to = String(params.to || '').trim().toLowerCase();
  if (!isRealBusinessEmail(to)) {
    throw new Error('Informe um e-mail destinatário comercial válido antes de enviar.');
  }

  const subject = String(params.subject || '').trim().slice(0, 240);
  const body = String(params.body || '').trim().slice(0, 12000);
  if (subject.length < 3 || body.length < 20) {
    throw new Error('Preencha assunto e corpo da proposta antes de enviar.');
  }

  const ccList = parseCcList(params.cc);
  const html = plainTextToExecutiveHtml(body);

  let attachmentBuffer: Buffer | null = null;
  let attachedFilename: string | null = null;
  if (params.attachPinnedPdf !== false) {
    const pinned = getPinnedB2BAttachment(params.uploadDir);
    if (pinned.config && pinned.filePath) {
      attachmentBuffer = fs.readFileSync(pinned.filePath);
      attachedFilename = pinned.config.filename;
    }
  }

  const smtp = getSmtpConfigFromEnv();
  if (smtp.configured) {
    const transporter = createNodemailerTransporter(smtp);
    const info = await transporter.sendMail({
      from: smtp.from,
      to,
      ...(ccList.length > 0 ? { cc: ccList.join(', ') } : {}),
      ...(smtp.replyTo ? { replyTo: smtp.replyTo } : {}),
      subject,
      text: body,
      html,
      ...(attachmentBuffer && attachedFilename
        ? {
            attachments: [
              {
                filename: attachedFilename,
                content: attachmentBuffer,
                contentType: 'application/pdf',
              },
            ],
          }
        : {}),
    });

    return {
      ok: true,
      transport: 'smtp',
      messageId: String(info?.messageId || `smtp_${Date.now()}`),
      sentAt: new Date().toISOString(),
      attachedFilename,
    };
  }

  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  if (resendKey) {
    const from = (
      process.env.RESEND_FROM ||
      process.env.SMTP_FROM ||
      'D&M Integra Chile <contato@dmintegrachile.com>'
    ).trim();

    const payload: Record<string, unknown> = {
      from,
      to: [to],
      ...(ccList.length > 0 ? { cc: ccList } : {}),
      subject,
      text: body,
      html,
    };

    if (attachmentBuffer && attachedFilename) {
      payload.attachments = [
        {
          filename: attachedFilename,
          content: attachmentBuffer.toString('base64'),
        },
      ];
    }

    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = (await resp.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!resp.ok) {
      throw new Error(data.message || `Falha no envio via Resend (HTTP ${resp.status}).`);
    }

    return {
      ok: true,
      transport: 'resend',
      messageId: String(data.id || `resend_${Date.now()}`),
      sentAt: new Date().toISOString(),
      attachedFilename,
    };
  }

  throw new Error(
    'Nenhum serviço de e-mail configurado no servidor. Defina SMTP_HOST, SMTP_USER e SMTP_PASS (Gmail App Password) ou RESEND_API_KEY nos Secrets.',
  );
}
