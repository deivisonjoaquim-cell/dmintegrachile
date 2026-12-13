import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculatePurchasingPower,
  calculateReverseRelocationPlan,
  estimateDocumentChecklistAndFees,
  matchIdealChileCities,
} from './relocationToolsEngine';

test('calculateReverseRelocationPlan classifies distant target dates as ideal and builds 5 milestones', () => {
  const ref = new Date(2026, 2, 10); // March 10, 2026
  const plan = calculateReverseRelocationPlan({
    targetYear: 2027,
    targetMonth: 3, // 12 months ahead
    route: 'mercosul',
    readiness: 'passaporte_ok',
    hasFamily: false,
    referenceDate: ref,
  });

  assert.equal(plan.urgencyStatus, 'ideal');
  assert.equal(plan.milestones.length, 5);
  assert.ok(plan.totalEstimatedMonthsMin >= 4);
  assert.ok(plan.totalEstimatedMonthsMax >= plan.totalEstimatedMonthsMin);
  assert.match(plan.whatsappSummary, /Mercosul/);
});

test('calculateReverseRelocationPlan flags near-term target dates as urgente', () => {
  const ref = new Date(2026, 2, 10);
  const plan = calculateReverseRelocationPlan({
    targetYear: 2026,
    targetMonth: 5, // only 2 months ahead
    route: 'trabalho',
    readiness: 'zero',
    hasFamily: true,
    referenceDate: ref,
  });

  assert.equal(plan.urgencyStatus, 'urgente');
  assert.equal(plan.recommendedStartLabel, 'Imediatamente (este mês)');
});

test('matchIdealChileCities ranks all 27 cities and prioritizes coastal/southern preferences accurately', () => {
  const coastalMatches = matchIdealChileCities({
    monthlyBudgetBrl: 9000,
    household: 'casal',
    lifestyle: 'litoral',
    priority: 'seguranca',
    exchangeRateBrlClp: 185,
    ufRateClp: 39500,
  });

  assert.equal(coastalMatches.length, 27);
  const top3CoastalIds = coastalMatches.slice(0, 3).map((m) => m.city.id);
  assert.ok(
    top3CoastalIds.includes('vina_valparaiso') ||
      top3CoastalIds.includes('la_serena') ||
      top3CoastalIds.includes('arica'),
    `Expected coastal cities in top 3, got ${top3CoastalIds.join(', ')}`,
  );

  const southMatches = matchIdealChileCities({
    monthlyBudgetBrl: 11000,
    household: 'familia',
    lifestyle: 'natureza_sul',
    priority: 'familia_escolas',
    exchangeRateBrlClp: 185,
    ufRateClp: 39500,
  });

  const top5SouthIds = southMatches.slice(0, 5).map((m) => m.city.id);
  assert.ok(
    top5SouthIds.includes('osorno') ||
      top5SouthIds.includes('puerto_varas') ||
      top5SouthIds.includes('valdivia') ||
      top5SouthIds.includes('temuco_pucon') ||
      top5SouthIds.includes('pucon_villarrica'),
    `Expected southern cities in top 5, got ${top5SouthIds.join(', ')}`,
  );
  assert.ok(southMatches.some((m) => m.city.id === 'osorno'), 'Osorno must appear in matcher results');
});

test('calculatePurchasingPower computes live BRL/CLP/UF conversions and tier surpluses', () => {
  const res = calculatePurchasingPower({
    mode: 'brl',
    amount: 14000,
    cityId: 'santiago_providencia',
    household: 'solo',
    exchangeRateBrlClp: 180,
    ufRateClp: 39000,
  });

  assert.equal(res.incomeBrl, 14000);
  assert.equal(res.incomeClp, 14000 * 180);
  assert.equal(res.tiers.length, 3);
  assert.ok(res.recommendedTier === 'confortavel' || res.recommendedTier === 'equilibrado');
  assert.ok(res.monthsToSaveArrivalReserve !== null && res.monthsToSaveArrivalReserve >= 1);
});

test('estimateDocumentChecklistAndFees adjusts docs, passport fee, and minor SERMIG exemption', () => {
  const familyResult = estimateDocumentChecklistAndFees({
    route: 'mercosul',
    adults: 2,
    dependents: 2,
    maritalStatus: 'casado',
    hasValidPassport: false,
    checkedIds: ['passaporte', 'foto_digital'],
    exchangeRateBrlClp: 185,
  });

  assert.equal(familyResult.completedCount, 2);
  assert.ok(familyResult.readinessPercent > 0 && familyResult.readinessPercent < 100);
  assert.ok(familyResult.documents.some((d) => d.id === 'certidao_filhos'));
  assert.ok(familyResult.feeLines.some((f) => f.id === 'passaporte_pf'));
  assert.equal(familyResult.totalBrl, familyResult.totalChileGovBrl + familyResult.totalBrazilDocsBrl);
});

test('calculatePurchasingPower supports USD income and evaluates the 3x Chilean rent rule', () => {
  const usdRes = calculatePurchasingPower({
    mode: 'usd',
    amount: 3200,
    cityId: 'santiago_providencia',
    household: 'solo',
    exchangeRateBrlClp: 185,
    ufRateClp: 39500,
    usdToBrlRate: 5.5,
  });

  assert.equal(usdRes.incomeBrl, 3200 * 5.5);
  assert.equal(usdRes.incomeUsd, 3200);
  assert.equal(usdRes.meets3xRentRule, usdRes.incomeBrl >= usdRes.required3xRentBrl);
});

test('estimateDocumentChecklistAndFees includes extra catalog documents and official translation fees', () => {
  const base = estimateDocumentChecklistAndFees({
    route: 'mercosul',
    adults: 1,
    dependents: 0,
    maritalStatus: 'solteiro',
    hasValidPassport: true,
    checkedIds: [],
    exchangeRateBrlClp: 185,
  });

  const withDiploma = estimateDocumentChecklistAndFees({
    route: 'mercosul',
    adults: 1,
    dependents: 0,
    maritalStatus: 'solteiro',
    hasValidPassport: true,
    checkedIds: [],
    extraDocumentIds: ['doc_diploma_universitario', 'doc_cnh_canje'],
    exchangeRateBrlClp: 185,
  });

  assert.equal(withDiploma.documents.length, base.documents.length + 2);
  assert.ok(withDiploma.feeLines.some((f) => f.id === 'traducoes_oficiais'));
  assert.ok(withDiploma.totalBrl > base.totalBrl);
  assert.equal(withDiploma.extraDocsPlan.totalDocumentos, 2);
});

