import fs from 'node:fs';
import path from 'node:path';
import type { B2BProspectionAttachmentConfig } from '../src/types/domain.ts';
import { isRealBusinessEmail } from '../src/utils/b2bProspection.ts';
import { assertPathInsideBaseDir } from './imagePreprocessor.ts';
import {
  createNodemailerTransporter,
  getSmtpConfigFromEnv,
  isValidEmailAddress,
} from './emailReminderService.ts';

export const MAX_B2B_PDF_BYTES = 10 * 1024 * 1024; // 10 MB
const META_FILENAME = 'pinned-attachment.json';
const STORED_PDF_FILENAME = 'dm-integra-alianza-b2b.pdf';

export class PinnedAttachmentMissingError extends Error {
  readonly code = 'PINNED_PDF_MISSING';
  constructor(
    message = 'O PDF institucional fixado não foi encontrado no cache temporário do servidor. Reenvie ou aguarde a ressincronização automática antes de disparar.',
  ) {
    super(message);
    this.name = 'PinnedAttachmentMissingError';
  }
}

const memoryPinnedStore = new Map<
  string,
  { config: B2BProspectionAttachmentConfig; buffer: Buffer }
>();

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

  const config: B2BProspectionAttachmentConfig = {
    id: 'default',
    filename: sanitizePdfDisplayFilename(params.originalFilename),
    storedPath: STORED_PDF_FILENAME,
    sizeBytes: params.buffer.length,
    uploadedAt: new Date().toISOString(),
    uploadedBy: params.uploadedBy.slice(0, 180),
  };

  // Always retain an in-memory copy so transient disk/tmp resets never drop the PDF mid-process
  memoryPinnedStore.set(dir, {
    config,
    buffer: Buffer.from(params.buffer),
  });

  try {
    fs.writeFileSync(pdfPath, params.buffer);
    fs.writeFileSync(metaPath, JSON.stringify(config, null, 2), 'utf8');
  } catch {
    // Even if ephemeral disk is read-only or unavailable, in-memory cache keeps dispatch operational
  }
  return config;
}

export function getPinnedB2BAttachment(uploadDir: string): {
  config: B2BProspectionAttachmentConfig | null;
  filePath: string | null;
  buffer: Buffer | null;
} {
  const dir = getB2BAttachmentsDir(uploadDir);
  const metaPath = assertPathInsideBaseDir(path.join(dir, META_FILENAME), dir);
  const pdfPath = assertPathInsideBaseDir(path.join(dir, STORED_PDF_FILENAME), dir);

  if (fs.existsSync(metaPath) && fs.existsSync(pdfPath)) {
    try {
      const raw = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as B2BProspectionAttachmentConfig;
      const resolvedPdf = assertPathInsideBaseDir(
        path.join(dir, path.basename(raw.storedPath || STORED_PDF_FILENAME)),
        dir,
      );
      if (fs.existsSync(resolvedPdf)) {
        const buffer = fs.readFileSync(resolvedPdf);
        if (isValidPdfBuffer(buffer)) {
          memoryPinnedStore.set(dir, { config: raw, buffer });
          return { config: raw, filePath: resolvedPdf, buffer };
        }
      }
    } catch {
      // Fall through to in-memory cache
    }
  }

  const cached = memoryPinnedStore.get(dir);
  if (cached && isValidPdfBuffer(cached.buffer)) {
    try {
      fs.writeFileSync(pdfPath, cached.buffer);
      fs.writeFileSync(metaPath, JSON.stringify(cached.config, null, 2), 'utf8');
      return { config: cached.config, filePath: pdfPath, buffer: cached.buffer };
    } catch {
      return { config: cached.config, filePath: null, buffer: cached.buffer };
    }
  }

  return { config: null, filePath: null, buffer: null };
}

export function clearPinnedB2BAttachment(uploadDir: string): void {
  const dir = getB2BAttachmentsDir(uploadDir);
  memoryPinnedStore.delete(dir);
  const metaPath = assertPathInsideBaseDir(path.join(dir, META_FILENAME), dir);
  const pdfPath = assertPathInsideBaseDir(path.join(dir, STORED_PDF_FILENAME), dir);
  try {
    if (fs.existsSync(metaPath)) fs.unlinkSync(metaPath);
    if (fs.existsSync(pdfPath)) fs.unlinkSync(pdfPath);
  } catch {
    // ignore cleanup errors
  }
}

export interface B2BMailTransportStatus {
  ready: boolean;
  provider: 'smtp' | 'brevo' | 'resend' | 'none';
  fromLabel: string;
  hint: string;
  missingVars: string[];
}

export function getB2BMailTransportStatus(
  env: Record<string, string | undefined> = process.env,
): B2BMailTransportStatus {
  const smtp = getSmtpConfigFromEnv(env);
  if (smtp.configured) {
    return {
      ready: true,
      provider: 'smtp',
      fromLabel: smtp.from,
      hint: `Envio automático ativo via SMTP (${smtp.host}:${smtp.port}).`,
      missingVars: [],
    };
  }

  const brevoKey = (env.BREVO_API_KEY || '').trim();
  if (brevoKey) {
    const from = (
      env.BREVO_FROM ||
      env.SMTP_FROM ||
      env.GMAIL_USER ||
      'D&M Integra Chile <contato@dmintegrachile.com>'
    ).trim();
    return {
      ready: true,
      provider: 'brevo',
      fromLabel: from,
      hint: 'Envio automático ativo via Brevo API (até 300 e-mails/dia gratuitos).',
      missingVars: [],
    };
  }

  const resendKey = (env.RESEND_API_KEY || '').trim();
  if (resendKey) {
    const from = (
      env.RESEND_FROM ||
      env.SMTP_FROM ||
      'D&M Integra Chile <contato@dmintegrachile.com>'
    ).trim();
    return {
      ready: true,
      provider: 'resend',
      fromLabel: from,
      hint: 'Envio automático ativo via Resend API.',
      missingVars: [],
    };
  }

  const hasGmailPassOnly = Boolean((env.GMAIL_APP_PASSWORD || '').trim()) && smtp.missingVars.includes('GMAIL_USER');
  return {
    ready: false,
    provider: 'none',
    fromLabel: '',
    hint: hasGmailPassOnly
      ? 'GMAIL_APP_PASSWORD detectada! Falta apenas definir GMAIL_USER com seu e-mail Gmail em Settings > Secrets para ativar o envio automático com PDF.'
      : 'Envio assistido via Gmail Web pronto agora. Para envio automático direto com PDF anexado, configure GMAIL_USER + GMAIL_APP_PASSWORD (Senha de App do Gmail), BREVO_API_KEY ou RESEND_API_KEY em Settings > Secrets.',
    missingVars: smtp.missingVars,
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

function parseSenderNameAndEmail(rawFrom: string): { name: string; email: string } {
  const trimmed = rawFrom.trim();
  const match = trimmed.match(/^(.+?)\s*<([^<>@\s]+@[^<>@\s]+\.[^<>@\s]+)>$/);
  if (match) {
    return {
      name: match[1].replace(/^["']|["']$/g, '').trim() || 'D&M Integra Chile',
      email: match[2].trim().toLowerCase(),
    };
  }
  if (isValidEmailAddress(trimmed)) {
    return { name: 'D&M Integra Chile', email: trimmed.toLowerCase() };
  }
  return { name: 'D&M Integra Chile', email: 'contato@dmintegrachile.com' };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function plainTextToExecutiveHtml(body: string, trackingPixelUrl?: string | null): string {
  const escaped = escapeHtml(body);
  const linked = escaped.replace(
    /(https?:\/\/[^\s<]+?)([.,;:!?)]*(?=\s|$|<))/g,
    '<a href="$1" style="color:#0F3D91;text-decoration:underline;">$1</a>$2',
  );
  const paragraphs = linked
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px 0;line-height:1.65;">${p.replace(/\n/g, '<br/>')}</p>`)
    .join('');

  const safePixelUrl =
    typeof trackingPixelUrl === 'string' && /^https?:\/\/[^\s"'<>]+$/.test(trackingPixelUrl.trim())
      ? escapeHtml(trackingPixelUrl.trim())
      : '';
  const trackingImgHtml = safePixelUrl
    ? `<img src="${safePixelUrl}" width="1" height="1" alt="" style="display:block;width:1px;height:1px;border:0;opacity:0;" />`
    : '';

  return `<!doctype html>
<html lang="es">
  <body style="margin:0;padding:24px;background:#f8fafc;font-family:Inter,Segoe UI,Arial,sans-serif;color:#0f172a;font-size:14px;">
    <div style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">
      <div style="height:4px;background:linear-gradient(90deg,#0B1F33 0%,#C9A86A 50%,#0B1F33 100%);"></div>
      <div style="padding:28px;">
        ${paragraphs}
      </div>
    </div>
    ${trackingImgHtml}
  </body>
</html>`;
}

function formatSmtpDispatchError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  const lower = raw.toLowerCase();
  if (
    lower.includes('535') ||
    lower.includes('invalid login') ||
    lower.includes('username and password not accepted') ||
    lower.includes('eauth')
  ) {
    return 'Autenticação SMTP recusada pelo Gmail/servidor. Verifique se GMAIL_USER e GMAIL_APP_PASSWORD (Senha de App de 16 dígitos em Conta Google > Segurança > Senhas de app) estão corretos nas variáveis do servidor.';
  }
  if (lower.includes('etimedout') || lower.includes('econnrefused') || lower.includes('enotfound')) {
    return `Não foi possível conectar ao servidor SMTP (${raw}). Verifique SMTP_HOST e SMTP_PORT (para Gmail use smtp.gmail.com e porta 465).`;
  }
  return raw || 'Falha ao enviar e-mail pelo servidor SMTP.';
}

export async function sendB2BProposalEmail(params: {
  to: string;
  cc?: string;
  subject: string;
  body: string;
  uploadDir: string;
  attachPinnedPdf?: boolean;
  requirePinnedPdf?: boolean;
  trackingPixelUrl?: string | null;
  env?: Record<string, string | undefined>;
  fetchFn?: typeof fetch;
}): Promise<{
  ok: true;
  transport: 'smtp' | 'brevo' | 'resend';
  messageId: string;
  sentAt: string;
  attachedFilename: string | null;
}> {
  const env = params.env ?? process.env;
  const doFetch = params.fetchFn ?? fetch;

  const to = String(params.to || '').trim().toLowerCase();
  if (!isRealBusinessEmail(to)) {
    throw new Error('Informe um e-mail destinatário comercial válido antes de enviar.');
  }

  const subject = String(params.subject || '')
    .replace(/[\r\n]+/g, ' ')
    .trim()
    .slice(0, 240);
  const body = String(params.body || '').trim().slice(0, 12000);
  if (subject.length < 3 || body.length < 20) {
    throw new Error('Preencha assunto e corpo da proposta antes de enviar.');
  }

  const ccList = parseCcList(params.cc);
  const html = plainTextToExecutiveHtml(body, params.trackingPixelUrl);

  let attachmentBuffer: Buffer | null = null;
  let attachedFilename: string | null = null;
  if (params.attachPinnedPdf !== false) {
    const pinned = getPinnedB2BAttachment(params.uploadDir);
    if (pinned.config && pinned.buffer) {
      attachmentBuffer = pinned.buffer;
      attachedFilename = pinned.config.filename;
    } else if (params.requirePinnedPdf) {
      throw new PinnedAttachmentMissingError();
    }
  }

  // 1. SMTP (supports auto-detected Gmail App Password or any custom SMTP)
  const smtp = getSmtpConfigFromEnv(env);
  if (smtp.configured) {
    try {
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
    } catch (err) {
      throw new Error(formatSmtpDispatchError(err));
    }
  }

  // 2. Brevo Transactional Email API (300 free emails/day, supports PDF attachments)
  const brevoKey = (env.BREVO_API_KEY || '').trim();
  if (brevoKey) {
    const sender = parseSenderNameAndEmail(
      env.BREVO_FROM || env.SMTP_FROM || env.GMAIL_USER || 'D&M Integra Chile <contato@dmintegrachile.com>',
    );
    const payload: Record<string, unknown> = {
      sender,
      to: [{ email: to }],
      ...(ccList.length > 0 ? { cc: ccList.map((email) => ({ email })) } : {}),
      subject,
      htmlContent: html,
      textContent: body,
    };

    if (attachmentBuffer && attachedFilename) {
      payload.attachment = [
        {
          name: attachedFilename,
          content: attachmentBuffer.toString('base64'),
        },
      ];
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15_000);
    let resp: globalThis.Response;
    try {
      resp = await doFetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': brevoKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw new Error('Tempo limite excedido ao conectar com a Brevo API (15s). Tente novamente.');
      }
      throw err;
    } finally {
      clearTimeout(timeoutId);
    }

    const data = (await resp.json().catch(() => ({}))) as { messageId?: string; message?: string };
    if (!resp.ok) {
      throw new Error(data.message || `Falha no envio via Brevo (HTTP ${resp.status}).`);
    }

    return {
      ok: true,
      transport: 'brevo',
      messageId: String(data.messageId || `brevo_${Date.now()}`),
      sentAt: new Date().toISOString(),
      attachedFilename,
    };
  }

  // 3. Resend API (100 free emails/day, supports PDF attachments)
  const resendKey = (env.RESEND_API_KEY || '').trim();
  if (resendKey) {
    const from = (
      env.RESEND_FROM ||
      env.SMTP_FROM ||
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

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15_000);
    let resp: globalThis.Response;
    try {
      resp = await doFetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw new Error('Tempo limite excedido ao conectar com a Resend API (15s). Tente novamente.');
      }
      throw err;
    } finally {
      clearTimeout(timeoutId);
    }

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
    'Envio automático ainda não ativado neste servidor (defina GMAIL_USER + GMAIL_APP_PASSWORD, BREVO_API_KEY ou RESEND_API_KEY nas variáveis de ambiente e republique). Você também pode enviar agora clicando em "Abrir no Gmail" e depois em "Registrar Enviado".',
  );
}

export async function sendB2BTestEmail(params: {
  to: string;
  uploadDir: string;
  env?: Record<string, string | undefined>;
}): Promise<{
  ok: true;
  transport: 'smtp' | 'brevo' | 'resend';
  messageId: string;
  attachedFilename: string | null;
  message: string;
}> {
  const to = String(params.to || '').trim().toLowerCase();
  if (!isValidEmailAddress(to)) {
    throw new Error('Informe um e-mail válido para receber o teste de disparo B2B.');
  }

  const res = await sendB2BProposalEmail({
    to,
    subject: '[Teste] Prospecção B2B · D&M Integra Chile',
    body: [
      'Olá,',
      '',
      'Este é um e-mail de validação do módulo de Prospecção B2B da D&M Integra Chile.',
      'Se você recebeu esta mensagem (e o PDF institucional anexado, caso esteja fixado), o envio automático está 100% operacional.',
      '',
      'Atentamente,',
      'D&M Integra Chile',
    ].join('\n'),
    uploadDir: params.uploadDir,
    attachPinnedPdf: true,
    env: params.env,
  });

  return {
    ok: true,
    transport: res.transport,
    messageId: res.messageId,
    attachedFilename: res.attachedFilename,
    message: `E-mail de teste enviado com sucesso para ${to} via ${res.transport.toUpperCase()}${
      res.attachedFilename ? ` (anexo: ${res.attachedFilename})` : ''
    }.`,
  };
}
