import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { plainTextToExecutiveHtml } from './b2bProspectionService.ts';
import {
  buildSafePublicTrackingPixelUrl,
  classifyMailClientFamily,
  generateTrackingToken,
  getB2BTrackingSummary,
  isValidTrackingToken,
  recordB2BOpenEvent,
  registerB2BTrackedDelivery,
  TRANSPARENT_1X1_GIF_BUFFER,
} from './b2bTrackingStore.ts';

test('tracking tokens, pixel URL validation, and executive HTML embedding enforce strict safety', () => {
  const token = generateTrackingToken();
  assert.equal(isValidTrackingToken(token), true);
  assert.equal(isValidTrackingToken('../etc/passwd'), false);
  assert.equal(isValidTrackingToken('short'), false);
  assert.equal(isValidTrackingToken('bad<script>token'), false);

  const safeUrl = buildSafePublicTrackingPixelUrl({
    token,
    env: { APP_PUBLIC_URL: 'https://dmintegrachile.vercel.app/' },
  });
  assert.equal(safeUrl, `https://dmintegrachile.vercel.app/api/b2b/track/open/${token}.gif`);

  const badHostUrl = buildSafePublicTrackingPixelUrl({
    token,
    env: {},
    requestHost: 'evil.com"><script>alert(1)</script>',
  });
  assert.equal(badHostUrl, null);

  const htmlWithPixel = plainTextToExecutiveHtml('Hola <script>alert(1)</script>', safeUrl);
  assert.doesNotMatch(htmlWithPixel, /<script>/i);
  assert.match(htmlWithPixel, new RegExp(`<img src="${safeUrl}" width="1" height="1"`));

  const htmlBlockedJavascriptPixel = plainTextToExecutiveHtml(
    'Hola equipo',
    'javascript:alert(1)',
  );
  assert.doesNotMatch(htmlBlockedJavascriptPixel, /<img/i);

  assert.equal(TRANSPARENT_1X1_GIF_BUFFER.subarray(0, 6).toString('ascii'), 'GIF89a');
  assert.equal(classifyMailClientFamily('Mozilla/5.0 GoogleImageProxy'), 'Gmail');
  assert.equal(classifyMailClientFamily('Microsoft Outlook 16.0'), 'Outlook');
});

test('b2bTrackingStore persists deliveries, counts unique vs total opens, and computes per-step open rates', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dm-b2b-track-'));
  try {
    const rec1 = registerB2BTrackedDelivery(tempDir, {
      campaignId: 'camp_sul',
      campaignName: 'Sul do Chile',
      prospectId: 'p1',
      prospectName: 'Camila Soto',
      prospectEmpresa: 'Villarrica Home',
      to: 'camila@villarricahome.cl',
      subject: 'Alianza Villarrica Home',
      stepOrder: 1,
      stepTitle: '1º Contato',
      transport: 'smtp',
    });

    const rec2 = registerB2BTrackedDelivery(tempDir, {
      campaignId: 'camp_sul',
      campaignName: 'Sul do Chile',
      prospectId: 'p2',
      prospectName: 'Diego Rojas',
      prospectEmpresa: 'Lagos Real Estate',
      to: 'diego@lagosrealestate.cl',
      subject: 'Alianza Lagos Real Estate',
      stepOrder: 1,
      stepTitle: '1º Contato',
      transport: 'smtp',
    });

    const rec3 = registerB2BTrackedDelivery(tempDir, {
      campaignId: 'camp_sul',
      campaignName: 'Sul do Chile',
      prospectId: 'p2',
      prospectName: 'Diego Rojas',
      prospectEmpresa: 'Lagos Real Estate',
      to: 'diego@lagosrealestate.cl',
      subject: 'Follow-up #1',
      stepOrder: 2,
      stepTitle: 'Follow-up #1',
      transport: 'brevo',
    });

    // Open rec1 twice (should count as 1 unique open, 2 total opens)
    const open1 = recordB2BOpenEvent(tempDir, rec1.token, 'GoogleImageProxy');
    assert.equal(open1.found, true);
    assert.equal(open1.record?.openCount, 1);
    assert.equal(open1.record?.lastClientFamily, 'Gmail');

    const open2 = recordB2BOpenEvent(tempDir, rec1.token, 'GoogleImageProxy');
    assert.equal(open2.record?.openCount, 2);

    // Open rec3 once
    recordB2BOpenEvent(tempDir, rec3.token, 'Microsoft Outlook');

    // Unknown token returns found: false cleanly
    const unknown = recordB2BOpenEvent(tempDir, 'nonexistent_valid_token_1234', 'Mozilla');
    assert.equal(unknown.found, false);

    // Keep rec2 unopened -> 2 unique opens out of 3 sent (66.7%)
    assert.equal(rec2.openCount, 0);

    const summary = getB2BTrackingSummary(tempDir);
    assert.equal(summary.totals.sentCount, 3);
    assert.equal(summary.totals.uniqueOpens, 2);
    assert.equal(summary.totals.totalOpens, 3);
    assert.equal(summary.totals.openRatePct, 66.7);

    const campStats = summary.campaigns.camp_sul;
    assert.ok(campStats);
    assert.equal(campStats.byStep.length, 2);
    assert.equal(campStats.byStep[0].stepOrder, 1);
    assert.equal(campStats.byStep[0].sentCount, 2);
    assert.equal(campStats.byStep[0].uniqueOpens, 1);
    assert.equal(campStats.byStep[0].openRatePct, 50);
    assert.equal(campStats.byStep[1].stepOrder, 2);
    assert.equal(campStats.byStep[1].sentCount, 1);
    assert.equal(campStats.byStep[1].uniqueOpens, 1);
    assert.equal(campStats.byStep[1].openRatePct, 100);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
