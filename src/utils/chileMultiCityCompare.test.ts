import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInitialComparisonTrio,
  buildMultiCityChartData,
  buildMultiCityComparison,
  normalizeComparisonCityIds,
  pickNextAvailableCityId,
  replaceComparisonSlot,
  toggleComparisonCity,
} from './chileMultiCityCompare';
import { DEFAULT_BRL_TO_CLP_RATE, DEFAULT_UF_CLP_RATE } from './chileCostOfLiving';

const BASE_SHARED_INPUT = {
  housingProfile: 'depto_1_2q' as const,
  lifestyleTier: 'equilibrado' as const,
  healthPlan: 'fonasa' as const,
  mobilityMode: 'transporte_publico' as const,
  educationTier: 'publica_gratuita' as const,
  seasonMode: 'media_anual' as const,
  withoutLocalGuarantor: true,
  adults: 2,
  dependentsCount: 0,
  exchangeRateBrlClp: DEFAULT_BRL_TO_CLP_RATE,
  ufRateClp: DEFAULT_UF_CLP_RATE,
};

test('normalizeComparisonCityIds deduplicates, filters invalid ids, and caps at 3', () => {
  const result = normalizeComparisonCityIds([
    'santiago_centro',
    'invalid_city',
    'santiago_centro',
    'vina_valparaiso',
    'concepcion',
    'valdivia',
  ]);
  assert.deepEqual(result, ['santiago_centro', 'vina_valparaiso', 'concepcion']);
  assert.deepEqual(normalizeComparisonCityIds([], 'valdivia'), ['valdivia']);
});

test('replaceComparisonSlot swaps slots when picking an already-selected city', () => {
  const initial = ['santiago_centro', 'vina_valparaiso', 'concepcion'] as const;
  const swapped = replaceComparisonSlot(initial, 0, 'concepcion');
  assert.deepEqual(swapped, ['concepcion', 'vina_valparaiso', 'santiago_centro']);

  const replaced = replaceComparisonSlot(initial, 2, 'valdivia');
  assert.deepEqual(replaced, ['santiago_centro', 'vina_valparaiso', 'valdivia']);
});

test('toggleComparisonCity adds up to 3 and never removes the final remaining city', () => {
  let list = buildInitialComparisonTrio('santiago_centro', 'santiago_nunoa');
  assert.equal(list.length, 3);
  // Cannot add a 4th when full
  list = toggleComparisonCity(list, 'puerto_varas');
  assert.equal(list.length, 3);
  // Remove two cities
  list = toggleComparisonCity(list, list[2]);
  list = toggleComparisonCity(list, list[1]);
  assert.equal(list.length, 1);
  // Cannot remove the last one
  list = toggleComparisonCity(list, list[0]);
  assert.equal(list.length, 1);
  // Next available city skips already selected
  const next = pickNextAvailableCityId(list);
  assert.ok(next && !list.includes(next));
});

test('buildMultiCityComparison ranks cheapest vs priciest accurately across 3 cities', () => {
  const result = buildMultiCityComparison(
    ['santiago_centro', 'vina_valparaiso', 'santiago_providencia_las_condes'],
    BASE_SHARED_INPUT,
  );

  assert.equal(result.columns.length, 3);
  assert.equal(result.hasMultipleCities, true);
  assert.equal(result.priciestMonthlyCityId, 'santiago_providencia_las_condes');
  assert.ok(result.maxMonthlySavingsClp > 0);
  assert.ok(result.maxMonthlySavingsPercent > 0);

  const priciestCol = result.columns.find((c) => c.isPriciestMonthly);
  const cheapestCol = result.columns.find((c) => c.isCheapestMonthly);
  assert.ok(priciestCol && cheapestCol);
  assert.equal(cheapestCol.diffVsCheapestMonthlyClp, 0);
  assert.ok(priciestCol.diffVsCheapestMonthlyClp === result.maxMonthlySavingsClp);

  const rentRow = result.categoryRows.find((r) => r.key === 'moradia');
  assert.ok(rentRow);
  assert.ok(rentRow.values.some((v) => v.isLowest));
  assert.ok(rentRow.values.some((v) => v.isHighest));

  const chartData = buildMultiCityChartData(result, 'BRL');
  assert.ok(chartData.length >= 5);
  assert.equal(typeof chartData[0].santiago_centro, 'number');
  assert.equal(typeof chartData[0].santiago_providencia_las_condes, 'number');
});
