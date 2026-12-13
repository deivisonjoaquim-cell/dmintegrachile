import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BRASIL_SALARIO_MINIMO_2026_BRL,
  CHILE_IMM_2026_CLP,
  FALLBACK_CHILE_INDICATORS,
  loadLiveChileEconomicIndicators,
  resetEconomicIndicatorsCacheForTests,
  resolveChileEconomicIndicators,
} from './economicIndicatorsService.ts';

test('prioritizes Mindicador.cl official UF, UTM, EUR, IPC, TPM and combines with DolarAPI + Open ER', async () => {
  resetEconomicIndicatorsCacheForTests();

  const mockFetch = (async (input: string | URL | Request) => {
    const url = String(input);
    if (url.includes('mindicador.cl/api')) {
      return new Response(
        JSON.stringify({
          fecha: '2026-12-13T10:00:00.000Z',
          uf: { valor: 41533.99, fecha: '2026-12-13T03:00:00.000Z' },
          utm: { valor: 72802, fecha: '2026-12-01T03:00:00.000Z' },
          dolar: { valor: 1029.09, fecha: '2026-12-12T03:00:00.000Z' },
          euro: { valor: 1110.85, fecha: '2026-12-12T03:00:00.000Z' },
          ipc: { valor: -0.2, fecha: '2026-11-01T03:00:00.000Z' },
          tpm: { valor: 4.5, fecha: '2026-12-13T03:00:00.000Z' },
        }),
        { status: 200 },
      );
    }
    if (url.includes('cl.dolarapi.com/v1/cotizaciones')) {
      return new Response(
        JSON.stringify([
          {
            moneda: 'BRL',
            compra: 178.0,
            venta: 179.0,
            ultimoCierre: 180.0,
            fechaActualizacion: '2026-12-13T12:00:00.000Z',
          },
          {
            moneda: 'USD',
            compra: 1021.5,
            venta: 1024.5,
            ultimoCierre: 1022.0,
            fechaActualizacion: '2026-12-13T12:00:00.000Z',
          },
          {
            moneda: 'EUR',
            compra: 1090.0,
            venta: 1130.0,
          },
        ]),
        { status: 200 },
      );
    }
    if (url.includes('economia.awesomeapi.com.br')) {
      return new Response('Rate limited', { status: 429 });
    }
    if (url.includes('open.er-api.com/v6/latest/BRL')) {
      return new Response(
        JSON.stringify({
          result: 'success',
          time_last_update_utc: 'Sun, 13 Dec 2026 00:00:01 +0000',
          rates: { CLP: 180.05, USD: 0.1736, EUR: 0.1613 },
        }),
        { status: 200 },
      );
    }
    return new Response('{}', { status: 404 });
  }) as typeof fetch;

  const data = await loadLiveChileEconomicIndicators(mockFetch);

  assert.equal(data.isLive, true);
  assert.equal(data.ufClp, 41534);
  assert.equal(data.utmClp, 72802);
  assert.equal(data.brlToClp, 178.5);
  assert.equal(data.changePct, Number((((178.5 - 180) / 180) * 100).toFixed(2)));
  assert.equal(data.usdClp, 1023);
  assert.equal(data.eurClp, 1111);
  assert.equal(data.usdBrl, Number((1 / 0.1736).toFixed(2)));
  assert.equal(data.eurBrl, Number((1 / 0.1613).toFixed(2)));
  assert.equal(data.ipcPct, -0.2);
  assert.equal(data.tpmPct, 4.5);
  assert.equal(data.immClp, CHILE_IMM_2026_CLP);
  assert.equal(data.salarioMinimoBrl, BRASIL_SALARIO_MINIMO_2026_BRL);
  assert.equal(data.provider, 'DolarAPI Chile (Mercado CLP)');
  assert.ok(data.sources.includes('Banco Central de Chile (Mindicador.cl)'));
  assert.equal(data.ufDate, '2026-12-13T03:00:00.000Z');
  assert.equal(data.utmDate, '2026-12-01T03:00:00.000Z');
});

test('prefers AwesomeAPI for commercial BRL/CLP, USD/BRL, and EUR/BRL when available', async () => {
  resetEconomicIndicatorsCacheForTests();

  const mockFetch = (async (input: string | URL | Request) => {
    const url = String(input);
    if (url.includes('mindicador.cl/api')) {
      return new Response(
        JSON.stringify({
          uf: { valor: 41600.2 },
          utm: { valor: 72802 },
          euro: { valor: 1120.4 },
          ipc: { valor: 0.3 },
          tpm: { valor: 4.5 },
        }),
        { status: 200 },
      );
    }
    if (url.includes('economia.awesomeapi.com.br')) {
      return new Response(
        JSON.stringify({
          BRLCLP: { bid: '179.40', ask: '179.80', pctChange: '0.62', create_date: '2026-12-13 14:00:00' },
          USDBRL: { bid: '5.71' },
          EURBRL: { bid: '6.18' },
        }),
        { status: 200 },
      );
    }
    return new Response('{}', { status: 503 });
  }) as typeof fetch;

  const data = await loadLiveChileEconomicIndicators(mockFetch);

  assert.equal(data.brlToClp, 179.6);
  assert.equal(data.changePct, 0.62);
  assert.equal(data.usdBrl, 5.71);
  assert.equal(data.eurBrl, 6.18);
  assert.equal(data.ufClp, 41600);
  assert.equal(data.utmClp, 72802);
  // USD/CLP derived via cross-rate when DolarAPI & Mindicador dolar missing
  assert.equal(data.usdClp, Math.round(5.71 * 179.6));
  assert.equal(data.provider, 'AwesomeAPI (Mercado Comercial)');
});

test('falls back cleanly when all upstream providers fail and caches responses across calls', async () => {
  resetEconomicIndicatorsCacheForTests();
  let calls = 0;

  const failingFetch = (async () => {
    calls += 1;
    return new Response('down', { status: 503 });
  }) as typeof fetch;

  const first = await resolveChileEconomicIndicators(false, failingFetch);
  assert.equal(first.isLive, false);
  assert.equal(first.ufClp, FALLBACK_CHILE_INDICATORS.ufClp);
  assert.equal(first.utmClp, FALLBACK_CHILE_INDICATORS.utmClp);
  assert.equal(first.immClp, CHILE_IMM_2026_CLP);
  const callsAfterFirst = calls;

  // Second non-forced call uses cache
  const second = await resolveChileEconomicIndicators(false, failingFetch);
  assert.equal(calls, callsAfterFirst);
  assert.equal(second.ufClp, first.ufClp);
});
