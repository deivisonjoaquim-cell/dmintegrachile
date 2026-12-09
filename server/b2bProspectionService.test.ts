import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  clearPinnedB2BAttachment,
  getB2BMailTransportStatus,
  getPinnedB2BAttachment,
  PinnedAttachmentMissingError,
  plainTextToExecutiveHtml,
  savePinnedB2BAttachment,
  sendB2BProposalEmail,
} from './b2bProspectionService.ts';
import { getSmtpConfigFromEnv } from './emailReminderService.ts';

test('getSmtpConfigFromEnv auto-detects Gmail SMTP host/port and strips spaces from App Password', () => {
  const cfg = getSmtpConfigFromEnv({
    GMAIL_USER: 'deivisonjoaquim@gmail.com',
    GMAIL_APP_PASSWORD: 'abcd efgh ijkl mnop',
  });

  assert.equal(cfg.configured, true);
  assert.equal(cfg.host, 'smtp.gmail.com');
  assert.equal(cfg.port, 465);
  assert.equal(cfg.secure, true);
  assert.equal(cfg.pass, 'abcdefghijklmnop');
  assert.equal(cfg.missingVars.length, 0);

  const inferredCfg = getSmtpConfigFromEnv({
    ADMIN_EMAILS: 'equipe@dmintegrachile.com, deivisonjoaquim@gmail.com',
    GMAIL_APP_PASSWORD: 'abcd efgh ijkl mnop',
  });
  assert.equal(inferredCfg.configured, true);
  assert.equal(inferredCfg.user, 'deivisonjoaquim@gmail.com');
  assert.equal(inferredCfg.host, 'smtp.gmail.com');
  assert.equal(inferredCfg.pass, 'abcdefghijklmnop');

  const missingUserStatus = getB2BMailTransportStatus({
    GMAIL_APP_PASSWORD: 'abcd efgh ijkl mnop',
  });
  assert.equal(missingUserStatus.ready, false);
  assert.ok(missingUserStatus.missingVars.includes('GMAIL_USER'));
  assert.match(missingUserStatus.hint, /GMAIL_USER/);

  const precedenceCfg = getSmtpConfigFromEnv({
    SMTP_HOST: 'smtp.gmail.com',
    SMTP_PORT: '587',
    SMTP_SECURE: 'false',
    SMTP_USER: 'antigo@gmail.com',
    SMTP_PASS: 'senha-velha',
    GMAIL_USER: 'deivisonjoaquim@gmail.com',
    GMAIL_APP_PASSWORD: 'abcd efgh ijkl mnop',
  });
  assert.equal(precedenceCfg.configured, true);
  assert.equal(precedenceCfg.user, 'deivisonjoaquim@gmail.com');
  assert.equal(precedenceCfg.pass, 'abcdefghijklmnop');
  assert.equal(precedenceCfg.port, 465);
  assert.equal(precedenceCfg.secure, true);
});

test('getB2BMailTransportStatus detects SMTP, Brevo, Resend, and unconfigured fallback cleanly', () => {
  assert.equal(getB2BMailTransportStatus({}).provider, 'none');
  assert.equal(getB2BMailTransportStatus({}).ready, false);

  const smtpStatus = getB2BMailTransportStatus({
    GMAIL_USER: 'consultor@gmail.com',
    GMAIL_APP_PASSWORD: 'xxxx yyyy zzzz wwww',
  });
  assert.equal(smtpStatus.ready, true);
  assert.equal(smtpStatus.provider, 'smtp');

  const brevoStatus = getB2BMailTransportStatus({
    BREVO_API_KEY: 'xkeysib-test-123',
    BREVO_FROM: 'D&M Integra Chile <contato@dmintegrachile.com>',
  });
  assert.equal(brevoStatus.ready, true);
  assert.equal(brevoStatus.provider, 'brevo');

  const resendStatus = getB2BMailTransportStatus({
    RESEND_API_KEY: 're_test_123',
  });
  assert.equal(resendStatus.ready, true);
  assert.equal(resendStatus.provider, 'resend');
});

test('getPinnedB2BAttachment recovers from in-memory cache if ephemeral disk files disappear and sendB2BProposalEmail enforces requirePinnedPdf', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'b2b-pdf-persist-'));
  try {
    savePinnedB2BAttachment({
      uploadDir: tmpDir,
      buffer: Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF', 'ascii'),
      originalFilename: 'Apresentacao B2B.pdf',
      uploadedBy: 'admin@dmintegrachile.com',
    });

    // Simulate ephemeral disk cleanup
    fs.rmSync(path.join(tmpDir, 'b2b-attachments'), { recursive: true, force: true });

    const recovered = getPinnedB2BAttachment(tmpDir);
    assert.equal(recovered.config?.filename, 'Apresentacao B2B.pdf');
    assert.ok(recovered.buffer && recovered.buffer.byteLength > 10);

    // Explicit clear removes both disk and memory cache, triggering PinnedAttachmentMissingError when required
    clearPinnedB2BAttachment(tmpDir);
    await assert.rejects(
      () =>
        sendB2BProposalEmail({
          to: 'contacto@araucaniapropiedades.cl',
          subject: 'Propuesta B2B',
          body: 'Estimado equipo, adjuntamos nuestra presentación oficial de alianza estratégica.',
          uploadDir: tmpDir,
          attachPinnedPdf: true,
          requirePinnedPdf: true,
          env: {
            BREVO_API_KEY: 'xkeysib-test-key',
          },
        }),
      (err: unknown) => err instanceof PinnedAttachmentMissingError && err.code === 'PINNED_PDF_MISSING',
    );
  } finally {
    clearPinnedB2BAttachment(tmpDir);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sendB2BProposalEmail dispatches via Brevo with pinned PDF attachment and escapes HTML safely', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'b2b-mail-test-'));
  try {
    savePinnedB2BAttachment({
      uploadDir: tmpDir,
      buffer: Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF', 'ascii'),
      originalFilename: 'DM Integra Chile - Alianza B2B (ES).pdf',
      uploadedBy: 'admin@dmintegrachile.com',
    });

    let capturedUrl = '';
    let capturedBody: Record<string, unknown> = {};

    const mockFetch: typeof fetch = (async (input, init) => {
      capturedUrl = String(input);
      capturedBody = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
      return new Response(JSON.stringify({ messageId: 'brevo_msg_001' }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch;

    const result = await sendB2BProposalEmail({
      to: 'contacto@araucaniapropiedades.cl',
      cc: 'copia@dmintegrachile.com',
      subject: 'Propuesta de Alianza B2B',
      body: 'Estimado equipo <script>alert(1)</script>,\n\nRevisen https://dmintegrachile.vercel.app/parceiros para conocer nuestra red.',
      uploadDir: tmpDir,
      env: {
        BREVO_API_KEY: 'xkeysib-test-key',
        BREVO_FROM: 'D&M Integra Chile <contato@dmintegrachile.com>',
      },
      fetchFn: mockFetch,
    });

    assert.equal(result.ok, true);
    assert.equal(result.transport, 'brevo');
    assert.equal(result.messageId, 'brevo_msg_001');
    assert.equal(result.attachedFilename, 'DM Integra Chile - Alianza B2B (ES).pdf');
    assert.equal(capturedUrl, 'https://api.brevo.com/v3/smtp/email');
    assert.ok(Array.isArray(capturedBody.attachment));
    assert.equal(
      (capturedBody.attachment as Array<{ name: string }>)[0].name,
      'DM Integra Chile - Alianza B2B (ES).pdf',
    );
    assert.ok(!String(capturedBody.htmlContent || '').includes('<script>'));

    const html = plainTextToExecutiveHtml('Visite https://dmintegrachile.vercel.app/parceiros');
    assert.match(html, /href="https:\/\/dmintegrachile\.vercel\.app\/parceiros"/);
  } finally {
    clearPinnedB2BAttachment(tmpDir);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
