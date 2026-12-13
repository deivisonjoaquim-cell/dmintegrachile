import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildContextualCopilotSuggestions,
  extractMentionedCities,
  parseLiveCurrencyQuery,
  resolveCopilotLocalAnswer,
  searchChileCitiesIntelligent,
} from './interactiveIntelligenceEngine';
import { DEFAULT_TOOLS_SHARED_PROFILE } from './toolsSharedProfile';

const TEST_RATES = {
  brlToClp: 185,
  ufClp: 39500,
  usdToClp: 950,
  usdToBrl: 5.15,
};

test('parseLiveCurrencyQuery converts BRL, CLP, UF, and USD accurately and surfaces affordable cities', () => {
  const brlRes = parseLiveCurrencyQuery('R$ 9.500', TEST_RATES, 'casal');
  assert.ok(brlRes);
  assert.equal(brlRes.sourceCurrency, 'BRL');
  assert.equal(brlRes.brl, 9500);
  assert.equal(brlRes.clp, 9500 * 185);
  assert.ok(brlRes.affordableCities.length >= 3);

  const ufRes = parseLiveCurrencyQuery('Quanto é 25 UF em reais?', TEST_RATES, 'solo');
  assert.ok(ufRes);
  assert.equal(ufRes.sourceCurrency, 'UF');
  assert.equal(ufRes.uf, 25);
  assert.equal(ufRes.clp, 25 * 39500);
  assert.ok(ufRes.brl > 5000);

  const clpRes = parseLiveCurrencyQuery('1.500.000 clp', TEST_RATES, 'casal');
  assert.ok(clpRes);
  assert.equal(clpRes.sourceCurrency, 'CLP');
  assert.equal(clpRes.clp, 1500000);

  const usdRes = parseLiveCurrencyQuery('US$ 3000', TEST_RATES, 'casal');
  assert.ok(usdRes);
  assert.equal(usdRes.sourceCurrency, 'USD');
  assert.equal(usdRes.usd, 3000);
});

test('searchChileCitiesIntelligent finds Osorno, Chiloé, Arica, and regional matches with live BRL estimates', () => {
  const osornoHits = searchChileCitiesIntelligent('osorno', 'casal', TEST_RATES);
  assert.ok(osornoHits.length >= 1);
  assert.equal(osornoHits[0].city.id, 'osorno');
  assert.ok(osornoHits[0].monthlyBrl > 0);
  assert.ok(osornoHits[0].rentBrl > 0);

  const chiloeHits = searchChileCitiesIntelligent('chiloé', 'solo', TEST_RATES);
  assert.ok(chiloeHits.some((h) => h.city.id === 'castro_chiloe'));

  const patagoniaHits = searchChileCitiesIntelligent('patagonia', 'casal', TEST_RATES);
  assert.ok(patagoniaHits.some((h) => h.city.id === 'punta_arenas' || h.city.id === 'coyhaique'));
});

test('resolveCopilotLocalAnswer resolves city comparisons, single city insights, and cheapest cities instantly while delegating SERMIG legal queries to AI', () => {
  const compare = resolveCopilotLocalAnswer('Compare Osorno vs Puerto Varas', {
    profile: DEFAULT_TOOLS_SHARED_PROFILE,
    rates: TEST_RATES,
  });
  assert.equal(compare.kind, 'instant_answer');
  assert.equal(compare.detectedCityId, 'osorno');
  assert.ok(compare.title?.includes('Osorno') && compare.title?.includes('Puerto Varas'));
  assert.ok(compare.actions?.some((a) => a.path.includes('city=osorno')));

  const single = resolveCopilotLocalAnswer('Quanto custa morar em Osorno?', {
    profile: DEFAULT_TOOLS_SHARED_PROFILE,
    rates: TEST_RATES,
  });
  assert.equal(single.kind, 'instant_answer');
  assert.equal(single.detectedCityId, 'osorno');
  assert.ok(single.metrics && single.metrics.length >= 2);

  const cheapest = resolveCopilotLocalAnswer('Quais são as cidades mais baratas do Chile?', {
    profile: DEFAULT_TOOLS_SHARED_PROFILE,
    rates: TEST_RATES,
  });
  assert.equal(cheapest.kind, 'instant_answer');
  assert.ok(cheapest.bullets && cheapest.bullets.length === 4);

  const legal = resolveCopilotLocalAnswer('Posso entrar no Chile como turista e pedir visto Mercosul?', {
    profile: DEFAULT_TOOLS_SHARED_PROFILE,
    rates: TEST_RATES,
  });
  assert.equal(legal.kind, 'delegate_to_legal_ai');
});

test('extractMentionedCities preserves mention order and buildContextualCopilotSuggestions adapts per route', () => {
  const cities = extractMentionedCities('Estou em dúvida entre Valdivia e Osorno');
  assert.deepEqual(
    cities.map((c) => c.id),
    ['valdivia', 'osorno'],
  );

  const toolsChips = buildContextualCopilotSuggestions(
    '/ferramentas',
    { ...DEFAULT_TOOLS_SHARED_PROFILE, cityId: 'osorno' },
    false,
  );
  assert.equal(toolsChips.length, 4);
  assert.ok(toolsChips[0].label.includes('Osorno'));
});
