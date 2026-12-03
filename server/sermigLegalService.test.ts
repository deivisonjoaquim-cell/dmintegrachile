import assert from 'node:assert/strict';
import test from 'node:test';
import {
  checkOfficialLegalSourceUrl,
  MAX_SERMIG_BATCH_SOURCES,
  runBatchOfficialLegalCheck,
  validateOfficialLegalUrl,
} from './sermigLegalService.ts';

test('validateOfficialLegalUrl aceita URLs HTTPS oficiais e bloqueia hosts internos/privados e http', () => {
  assert.equal(validateOfficialLegalUrl('https://serviciomigraciones.cl/residencia-temporal/').ok, true);
  assert.equal(validateOfficialLegalUrl('https://www.bcn.cl/leychile/navegar?idNorma=1158549').ok, true);

  assert.equal(validateOfficialLegalUrl('http://serviciomigraciones.cl/').ok, false);
  assert.equal(validateOfficialLegalUrl('https://127.0.0.1/admin').ok, false);
  assert.equal(validateOfficialLegalUrl('https://169.254.169.254/latest/meta-data/').ok, false);
  assert.equal(validateOfficialLegalUrl('https://10.0.0.5/internal').ok, false);
  assert.equal(validateOfficialLegalUrl('https://localhost/api/health').ok, false);
  assert.equal(validateOfficialLegalUrl('https://metadata.google.internal/computeMetadata/v1/').ok, false);
  assert.equal(validateOfficialLegalUrl('https://[::1]/secret').ok, false);
  assert.equal(validateOfficialLegalUrl('https://user:pass@serviciomigraciones.cl/').ok, false);
  assert.equal(validateOfficialLegalUrl('https://serviciomigraciones.cl:8443/').ok, false);
});

test('checkOfficialLegalSourceUrl segue redirecionamento HTTPS público válido e bloqueia redirecionamento interno', async () => {
  const safeRedirectResult = await checkOfficialLegalSourceUrl(
    { id: 's1', titulo: 'SERMIG', url: 'https://serviciomigraciones.cl/old' },
    {
      fetchFn: async (input) => {
        const u = String(input);
        if (u.endsWith('/old')) {
          return new Response(null, {
            status: 301,
            headers: { location: 'https://serviciomigraciones.cl/novo' },
          });
        }
        return new Response('<html><head><title>Portal SERMIG Oficial</title></head></html>', {
          status: 200,
          headers: { 'content-type': 'text/html; charset=utf-8' },
        });
      },
    },
  );
  assert.equal(safeRedirectResult.status, 'redirect');
  assert.equal(safeRedirectResult.pageTitle, 'Portal SERMIG Oficial');

  const blockedRedirectResult = await checkOfficialLegalSourceUrl(
    { id: 's2', titulo: 'Redirect Malicioso', url: 'https://serviciomigraciones.cl/bounce' },
    {
      fetchFn: async () =>
        new Response(null, {
          status: 302,
          headers: { location: 'http://169.254.169.254/latest/meta-data/' },
        }),
    },
  );
  assert.equal(blockedRedirectResult.status, 'invalid_url');
});

test('runBatchOfficialLegalCheck limita a quantidade máxima de fontes por lote', async () => {
  const many = Array.from({ length: MAX_SERMIG_BATCH_SOURCES + 10 }, (_, idx) => ({
    id: `src_${idx}`,
    titulo: `Fonte ${idx}`,
    url: 'https://serviciomigraciones.cl/',
  }));
  const report = await runBatchOfficialLegalCheck(many, {
    fetchFn: async () =>
      new Response('<html><head><title>OK</title></head></html>', {
        status: 200,
        headers: { 'content-type': 'text/html' },
      }),
  });
  assert.equal(report.summary.total, MAX_SERMIG_BATCH_SOURCES);
  assert.equal(report.summary.online, MAX_SERMIG_BATCH_SOURCES);
});
