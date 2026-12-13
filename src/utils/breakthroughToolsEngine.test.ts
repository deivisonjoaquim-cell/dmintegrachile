import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildChileMapCityNodes,
  calculateTotalMoveCapital,
  evaluateSermigRejectionRisk,
} from './breakthroughToolsEngine';

test('evaluateSermigRejectionRisk detects critical tourist-inside-Chile blocker and computes delay risk', () => {
  const clean = evaluateSermigRejectionRisk([]);
  assert.equal(clean.riskLevel, 'baixo');
  assert.equal(clean.safetyScore, 98);
  assert.equal(clean.criticalCount, 0);

  const critical = evaluateSermigRejectionRisk(['turista_no_chile', 'sem_apostila_haia']);
  assert.equal(critical.riskLevel, 'critico');
  assert.equal(critical.criticalCount, 1);
  assert.equal(critical.highCount, 1);
  assert.equal(critical.leadTemperature, 'Quente');
  assert.ok(critical.estimatedDaysDelayRisk >= 180);
  assert.ok(critical.safetyScore < 55);
});

test('calculateTotalMoveCapital sums all 5 relocation pillars and computes readiness timeline', () => {
  const res = calculateTotalMoveCapital({
    cityId: 'santiago_providencia',
    household: 'casal',
    lifestyleTier: 'equilibrado',
    reserveMonths: 3,
    airfarePerPersonBrl: 1800,
    currentSavingsBrl: 25000,
    monthlySavingsCapacityBrl: 4000,
    exchangeRateBrlClp: 185,
    ufRateClp: 39500,
  });

  const lineSum = res.lines.reduce((acc, l) => acc + l.amountBrl, 0);
  assert.equal(res.totalCapitalBrl, lineSum);
  assert.equal(res.peopleCount, 2);
  assert.equal(res.lines.length, 5);
  assert.ok(res.totalCapitalBrl > 30000);
  assert.equal(res.gapBrl, Math.max(0, res.totalCapitalBrl - 25000));
  assert.ok(res.monthsToReachGoal >= 1);
});

test('calculateTotalMoveCapital marks user readyNow when savings exceed required capital', () => {
  const ready = calculateTotalMoveCapital({
    cityId: 'la_serena',
    household: 'solo',
    lifestyleTier: 'economico',
    reserveMonths: 2,
    airfarePerPersonBrl: 1500,
    currentSavingsBrl: 120000,
    monthlySavingsCapacityBrl: 2000,
    exchangeRateBrlClp: 185,
    ufRateClp: 39500,
  });

  assert.equal(ready.readyNow, true);
  assert.equal(ready.readinessPercent, 100);
  assert.equal(ready.monthsToReachGoal, 0);
  assert.equal(ready.leadTemperature, 'Quente');
});

test('buildChileMapCityNodes maps all 27 Chilean cities from North to South with real costs and non-overlapping labels', () => {
  const nodes = buildChileMapCityNodes({
    household: 'casal',
    exchangeRateBrlClp: 185,
    ufRateClp: 39500,
  });

  assert.equal(nodes.length, 27);
  const arica = nodes.find((n) => n.city.id === 'arica')!;
  const osorno = nodes.find((n) => n.city.id === 'osorno')!;
  const coyhaique = nodes.find((n) => n.city.id === 'coyhaique')!;
  const puntaArenas = nodes.find((n) => n.city.id === 'punta_arenas')!;

  assert.ok(arica && osorno && coyhaique && puntaArenas, 'Must include Arica, Osorno, Coyhaique, and Punta Arenas');
  assert.ok(arica.svgY < osorno.svgY, 'Arica must appear north of Osorno');
  assert.ok(osorno.svgY < coyhaique.svgY, 'Osorno must appear north of Coyhaique');
  assert.ok(coyhaique.svgY < puntaArenas.svgY, 'Coyhaique must appear north of Punta Arenas');
  assert.ok(nodes.every((n) => n.monthlyBrl > 0 && n.rentBrl > 0));

  // Verify labels on the same side never collide vertically (minimum 22px separation)
  for (const side of ['left', 'right'] as const) {
    const sideNodes = nodes.filter((n) => n.labelAlign === side).sort((a, b) => a.svgY - b.svgY);
    for (let i = 1; i < sideNodes.length; i++) {
      const gap = sideNodes[i].svgY - sideNodes[i - 1].svgY;
      assert.ok(
        gap >= 22,
        `Label vertical collision on ${side} side between ${sideNodes[i - 1].city.id} (${sideNodes[i - 1].svgY}) and ${sideNodes[i].city.id} (${sideNodes[i].svgY})`,
      );
    }
  }
});

test('calculateTotalMoveCapital supports unified family health/education options without double-counting', () => {
  const fonasa = calculateTotalMoveCapital({
    cityId: 'santiago_providencia',
    household: 'familia',
    adults: 2,
    dependents: 2,
    lifestyleTier: 'equilibrado',
    healthPlan: 'fonasa',
    educationTier: 'publica_gratuita',
    reserveMonths: 3,
    airfarePerPersonBrl: 1800,
    currentSavingsBrl: 40000,
    monthlySavingsCapacityBrl: 5000,
    exchangeRateBrlClp: 185,
    ufRateClp: 39500,
    usdToClpRate: 960,
  });

  const isaprePrivate = calculateTotalMoveCapital({
    cityId: 'santiago_providencia',
    household: 'familia',
    adults: 2,
    dependents: 2,
    lifestyleTier: 'equilibrado',
    healthPlan: 'isapre',
    educationTier: 'particular_pagada',
    reserveMonths: 3,
    airfarePerPersonBrl: 1800,
    currentSavingsBrl: 40000,
    monthlySavingsCapacityBrl: 5000,
    exchangeRateBrlClp: 185,
    ufRateClp: 39500,
    usdToClpRate: 960,
  });

  assert.equal(fonasa.peopleCount, 4);
  assert.equal(isaprePrivate.peopleCount, 4);
  assert.ok(isaprePrivate.monthlyHealthBrl > fonasa.monthlyHealthBrl);
  assert.ok(isaprePrivate.monthlySchoolBrl > fonasa.monthlySchoolBrl);
  assert.ok(isaprePrivate.totalCapitalBrl > fonasa.totalCapitalBrl);
});

