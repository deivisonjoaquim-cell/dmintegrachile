import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeBidirectionalClpBrl,
  FALLBACK_BRL_TO_CLP,
  fetchLiveClpBrlRate,
  parseAwesomeApiClpBrl,
  parseFawazCurrencyClpBrl,
  parseOpenErApiClpBrl,
  resetExchangeRateCacheForTests,
  revalueSimulationWithLiveRate,
  sanitizeLiveClpBrlRate,
} from './exchangeRateService';

test('computeBidirectionalClpBrl calculates accurate BRL->CLP, CLP->BRL, and CLP 1.000->BRL', () => {
  const res = computeBidirectionalClpBrl(175.44);
  assert.equal(res.brlToClp, 175.44);
  assert.equal(res.clpToBrl, Number((1 / 175.44).toFixed(6)));
  assert.equal(res.clp1000ToBrl, 5.7);

  // Out-of-range values gracefully fall back
  const fallback = computeBidirectionalClpBrl(99999);
  assert.equal(fallback.brlToClp, FALLBACK_BRL_TO_CLP);
});

test('parseAwesomeApiClpBrl parses bid/ask midpoint, pctChange, and USD/BRL', () => {
  const parsed = parseAwesomeApiClpBrl({
    BRLCLP: {
      bid: '176.00',
      ask: '176.40',
      pctChange: '0.45',
      create_date: '2026-04-10 14:22:00',
    },
    USDBRL: { bid: '5.42' },
  });

  assert.ok(parsed);
  assert.equal(parsed.brlToClp, 176.2);
  assert.equal(parsed.clp1000ToBrl, 5.68);
  assert.equal(parsed.usdBrl, 5.42);
  assert.equal(parsed.changePct, 0.45);
  assert.equal(parsed.isLive, true);
  assert.equal(parsed.provider, 'AwesomeAPI (Mercado Comercial)');
});

test('parseOpenErApiClpBrl parses valid Open ER responses and rejects invalid ones', () => {
  const valid = parseOpenErApiClpBrl({
    result: 'success',
    time_last_update_utc: 'Fri, 10 Apr 2026 00:00:01 +0000',
    rates: { CLP: 181.5, USD: 0.185 },
  });
  assert.ok(valid);
  assert.equal(valid.brlToClp, 181.5);
  assert.equal(valid.usdBrl, 5.41);
  assert.equal(valid.isLive, true);

  const invalid = parseOpenErApiClpBrl({
    result: 'error',
    rates: { CLP: 181.5 },
  });
  assert.equal(invalid, null);
});

test('parseFawazCurrencyClpBrl parses CDN currency feed accurately', () => {
  const parsed = parseFawazCurrencyClpBrl({
    date: '2026-04-10',
    brl: { clp: 179.25 },
  });
  assert.ok(parsed);
  assert.equal(parsed.brlToClp, 179.25);
  assert.equal(parsed.clp1000ToBrl, 5.58);
  assert.equal(parsed.marketDate, '2026-04-10');
});

test('revalueSimulationWithLiveRate automatically updates BRL cost when live CLP/BRL changes', () => {
  const revalued = revalueSimulationWithLiveRate(
    {
      monthlyClpTotal: 1_800_000,
      monthlyBrlTotal: 9000, // saved when rate was 200 CLP/BRL
      arrivalReserveClp: 5_400_000,
      exchangeRateBrlClp: 200,
    },
    180, // live rate strengthened CLP -> costs more in BRL
  );

  assert.equal(revalued.monthlyBrlLive, 10000);
  assert.equal(revalued.arrivalReserveBrlLive, 30000);
  assert.equal(revalued.monthlyDeltaBrl, 1000);
  assert.equal(revalued.rateChanged, true);
});

test('fetchLiveClpBrlRate uses backend proxy only, preserves cached live rate on failure, and never calls external CORS hosts directly', async () => {
  resetExchangeRateCacheForTests();
  const calledUrls: string[] = [];

  const mockFetchSuccess = (async (input: string | URL | Request) => {
    const url = String(input);
    calledUrls.push(url);
    if (url.startsWith('/api/exchange-rate/clp-brl')) {
      return new Response(
        JSON.stringify({
          pair: 'CLP/BRL',
          brlToClp: 177.8,
          ufClp: 39200,
          usdClp: 960,
          usdBrl: 5.4,
          changePct: -0.18,
          provider: 'AwesomeAPI (Mercado Comercial)',
          sources: ['AwesomeAPI (BRL/CLP)'],
          isLive: true,
          updatedAt: '2026-04-10T15:00:00.000Z',
          marketDate: '2026-04-10 15:00:00',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    return new Response('{}', { status: 404 });
  }) as typeof fetch;

  const first = await fetchLiveClpBrlRate({ fetchImpl: mockFetchSuccess });
  assert.equal(first.brlToClp, 177.8);
  assert.equal(first.isLive, true);
  assert.equal(calledUrls.length, 1);

  // Subsequent non-forced call hits cache without extra network call
  const second = await fetchLiveClpBrlRate({ fetchImpl: mockFetchSuccess });
  assert.equal(second.brlToClp, 177.8);
  assert.equal(calledUrls.length, 1);

  // Force refresh when backend returns 503 preserves previously cached live rate without calling external hosts
  const mockFetchOutage = (async (input: string | URL | Request) => {
    calledUrls.push(String(input));
    return new Response('Service Unavailable', { status: 503 });
  }) as typeof fetch;

  const preserved = await fetchLiveClpBrlRate({
    forceRefresh: true,
    fetchImpl: mockFetchOutage,
  });
  assert.equal(preserved.brlToClp, 177.8);
  assert.equal(preserved.isLive, true);
  assert.equal(
    calledUrls.some((u) => u.includes('awesomeapi.com.br') || u.includes('open.er-api.com')),
    false,
  );

  // With cold cache and backend outage, gracefully returns anchored fallback with zero external calls
  resetExchangeRateCacheForTests();
  const coldCalledUrls: string[] = [];
  const coldFallback = await fetchLiveClpBrlRate({
    forceRefresh: true,
    fetchImpl: (async (input: string | URL | Request) => {
      coldCalledUrls.push(String(input));
      return new Response('Service Unavailable', { status: 503 });
    }) as typeof fetch,
  });
  assert.equal(coldFallback.brlToClp, FALLBACK_BRL_TO_CLP);
  assert.equal(coldFallback.isLive, false);
  assert.deepEqual(coldCalledUrls, ['/api/exchange-rate/clp-brl?refresh=1']);
});

test('sanitizeLiveClpBrlRate guards corrupted payloads gracefully', () => {
  const sanitized = sanitizeLiveClpBrlRate({
    brlToClp: -50,
    ufClp: 100,
    utmClp: 10,
    usdClp: 999999,
    usdBrl: 0,
    eurClp: -10,
    eurBrl: 999,
    isLive: false,
  });
  assert.equal(sanitized.brlToClp, FALLBACK_BRL_TO_CLP);
  assert.equal(sanitized.ufClp, 41534);
  assert.equal(sanitized.utmClp, 72802);
  assert.equal(sanitized.usdClp, 1023);
  assert.equal(sanitized.usdBrl, 5.76);
  assert.equal(sanitized.eurClp, 1111);
  assert.equal(sanitized.eurBrl, 6.2);
  assert.equal(sanitized.immClp, 539000);
  assert.equal(sanitized.salarioMinimoBrl, 1621);
});
