import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  getB2BMailTransportStatus,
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
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
