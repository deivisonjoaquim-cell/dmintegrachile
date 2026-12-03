import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildVipMultiPartnerIntroMessage,
  calculatePartnerPartnershipRoi,
  recommendConsultancyModality,
} from './attractionUpgradesEngine';

test('calculatePartnerPartnershipRoi computes BRL/CLP monthly and annual revenue with zero fixed fee', () => {
  const res = calculatePartnerPartnershipRoi({
    category: 'Contabilidade / Abertura Empresa',
    averageTicketBrl: 2000,
    monthlyReferralsCapacity: 10,
    brlToClp: 190,
  });

  assert.equal(res.fixedMonthlyFeeBrl, 0);
  assert.ok(res.estimatedMonthlyClients > 0);
  assert.equal(res.estimatedAnnualRevenueBrl, res.estimatedMonthlyRevenueBrl * 12);
  assert.equal(res.estimatedMonthlyRevenueClp, Math.round(res.estimatedMonthlyRevenueBrl * 190));
  assert.ok(res.estimatedSavedAdsBudgetAnnualBrl > 0);
});

test('recommendConsultancyModality returns completa for family + tight deadline + delegation', () => {
  const res = recommendConsultancyModality({
    hasFamilyOrDependents: true,
    tightDeadlineUnder90Days: true,
    prefersDelegationOverDiy: true,
    hasComplexIncomeOrPriorRefusal: false,
  });

  assert.equal(res.recommendedTier, 'completa');
  assert.ok(res.estimatedHoursSaved >= 40);
});

test('recommendConsultancyModality returns orientativa for moderate complexity and diagnostico_gratuito for simple profile', () => {
  const mid = recommendConsultancyModality({
    hasFamilyOrDependents: true,
    tightDeadlineUnder90Days: false,
    prefersDelegationOverDiy: false,
    hasComplexIncomeOrPriorRefusal: false,
  });
  assert.equal(mid.recommendedTier, 'orientativa');

  const simple = recommendConsultancyModality({
    hasFamilyOrDependents: false,
    tightDeadlineUnder90Days: false,
    prefersDelegationOverDiy: false,
    hasComplexIncomeOrPriorRefusal: false,
  });
  assert.equal(simple.recommendedTier, 'diagnostico_gratuito');
});

test('buildVipMultiPartnerIntroMessage formats selected partners cleanly in PT-BR and ES-CL', () => {
  const msgPt = buildVipMultiPartnerIntroMessage(
    [
      { nome: 'Andes Realty', categoria: 'Imobiliária', cidadeRegiao: 'Santiago', pais: 'Chile' },
      { nome: 'Fiscal CL', categoria: 'Contabilidade / Abertura Empresa', cidadeRegiao: 'Providencia', pais: 'Chile' },
    ],
    'pt-BR',
  );
  assert.ok(msgPt.includes('1. Andes Realty (Imobiliária · Santiago)'));
  assert.ok(msgPt.includes('2. Fiscal CL (Contabilidade / Abertura Empresa · Providencia)'));

  const msgEs = buildVipMultiPartnerIntroMessage(
    [{ nome: 'Andes Realty', categoria: 'Imobiliária', cidadeRegiao: 'Santiago', pais: 'Chile' }],
    'es-CL',
  );
  assert.ok(msgEs.includes('presentación directa (VIP)'));
});
