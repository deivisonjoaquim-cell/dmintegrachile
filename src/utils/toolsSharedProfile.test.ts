import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_TOOLS_SHARED_PROFILE,
  deriveCountsFromHousehold,
  deriveHouseholdFromCounts,
  mapQuizRouteToPlannerRoute,
  normalizeToolsSharedProfile,
} from './toolsSharedProfile';

test('normalizeToolsSharedProfile keeps household synced with explicit adults and dependents', () => {
  const family = normalizeToolsSharedProfile({ adults: 2, dependents: 2 });
  assert.equal(family.household, 'familia');
  assert.equal(family.adults, 2);
  assert.equal(family.dependents, 2);

  const solo = normalizeToolsSharedProfile({ household: 'solo' });
  assert.equal(solo.household, 'solo');
  assert.equal(solo.adults, 1);
  assert.equal(solo.dependents, 0);
});

test('normalizeToolsSharedProfile rejects invalid cities, routes, and extreme values safely', () => {
  const sanitized = normalizeToolsSharedProfile({
    cityId: 'invalid_city' as never,
    route: 'invalid_route' as never,
    adults: 99,
    dependents: -3,
    monthlyIncomeBrl: 500,
  });

  assert.equal(sanitized.cityId, DEFAULT_TOOLS_SHARED_PROFILE.cityId);
  assert.equal(sanitized.route, DEFAULT_TOOLS_SHARED_PROFILE.route);
  assert.equal(sanitized.adults, 2);
  assert.equal(sanitized.dependents, 0);
  assert.equal(sanitized.monthlyIncomeBrl, DEFAULT_TOOLS_SHARED_PROFILE.monthlyIncomeBrl);
});

test('helper conversions map quiz routes and household counts cleanly', () => {
  assert.equal(mapQuizRouteToPlannerRoute('rentista'), 'renda');
  assert.equal(mapQuizRouteToPlannerRoute('nomade_servicos'), 'mercosul');
  assert.equal(mapQuizRouteToPlannerRoute('trabalho'), 'trabalho');
  assert.equal(deriveHouseholdFromCounts(1, 1), 'familia');
  assert.deepEqual(deriveCountsFromHousehold('casal'), { adults: 2, dependents: 0 });
});
