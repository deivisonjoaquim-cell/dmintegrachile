import test from 'node:test';
import assert from 'node:assert/strict';
import {
  areVisaQuizAnswersDefault,
  buildDefaultVisaQuizAnswers,
  formatShortDraftTime,
  normalizeVisaQuizAnswers,
} from './toolsDraftStorage';

test('normalizeVisaQuizAnswers sanitizes invalid values and preserves valid overrides', () => {
  const fallback = buildDefaultVisaQuizAnswers({ adults: 2, dependents: 0, monthlyIncomeBrl: 12000 });
  const normalized = normalizeVisaQuizAnswers(
    {
      mainGoal: 'trabalho_remoto',
      hasChileJobOffer: true,
      monthlyPassiveOrRemoteBrl: 999999,
      currentLocation: 'chile_turista',
      isMercosulCitizen: false,
      bringingFamily: true,
      hasChileanFamilyTie: true,
    },
    fallback,
  );

  assert.equal(normalized.mainGoal, 'trabalho_remoto');
  assert.equal(normalized.hasChileJobOffer, true);
  assert.equal(normalized.monthlyPassiveOrRemoteBrl, 200000);
  assert.equal(normalized.currentLocation, 'chile_turista');
  assert.equal(normalized.isMercosulCitizen, false);
  assert.equal(normalized.bringingFamily, true);
  assert.equal(normalized.hasChileanFamilyTie, true);

  const sanitizedInvalid = normalizeVisaQuizAnswers(
    {
      mainGoal: 'invalid_goal' as never,
      currentLocation: 'mars' as never,
      monthlyPassiveOrRemoteBrl: -500,
    },
    fallback,
  );
  assert.equal(sanitizedInvalid.mainGoal, fallback.mainGoal);
  assert.equal(sanitizedInvalid.currentLocation, fallback.currentLocation);
  assert.equal(sanitizedInvalid.monthlyPassiveOrRemoteBrl, fallback.monthlyPassiveOrRemoteBrl);
});

test('areVisaQuizAnswersDefault detects when user has customized quiz draft', () => {
  const base = buildDefaultVisaQuizAnswers({ adults: 1, dependents: 0, monthlyIncomeBrl: 12000 });
  assert.equal(areVisaQuizAnswersDefault({ ...base }, base), true);
  assert.equal(areVisaQuizAnswersDefault({ ...base, mainGoal: 'estudar' }, base), false);
});

test('formatShortDraftTime formats valid ISO timestamps and ignores invalid ones', () => {
  const formatted = formatShortDraftTime('2026-06-15T14:35:00.000Z', 'pt-BR');
  assert.match(formatted, /\d{2}:\d{2}/);
  assert.equal(formatShortDraftTime('not-a-date'), '');
  assert.equal(formatShortDraftTime(null), '');
});
