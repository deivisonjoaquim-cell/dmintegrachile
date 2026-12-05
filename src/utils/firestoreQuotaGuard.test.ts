import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import {
  clearQuotaCooldown,
  compactForLocalCache,
  getQuotaCooldownRemainingMs,
  getQuotaGuardState,
  hasCompletedSeedVersion,
  isCacheFresh,
  isQuotaCooldownActive,
  isQuotaExceededError,
  markCompletedSeedVersion,
  markQuotaExceeded,
  PUBLIC_CATALOG_CACHE_TTL_MS,
  QUOTA_COOLDOWN_MS,
  resetCompletedSeedVersion,
  SEED_SCHEMA_VERSION,
  subscribeQuotaGuard,
} from './firestoreQuotaGuard';

describe('firestoreQuotaGuard — Quota Protection, Circuit Breaker & Cache TTL', () => {
  beforeEach(() => {
    clearQuotaCooldown();
    resetCompletedSeedVersion();
  });

  it('detects raw, coded, and JSON-wrapped Firestore quota errors accurately', () => {
    assert.equal(isQuotaExceededError({ code: 'resource-exhausted', message: 'Quota exceeded.' }), true);
    assert.equal(isQuotaExceededError(new Error('RESOURCE_EXHAUSTED: daily read limit reached')), true);
    assert.equal(
      isQuotaExceededError(
        new Error(
          JSON.stringify({
            error: 'Quota exceeded for firestore database.',
            operationType: 'list',
            path: 'clients',
          }),
        ),
      ),
      true,
    );
    assert.equal(isQuotaExceededError(new Error('Missing or insufficient permissions.')), false);
    assert.equal(isQuotaExceededError(new Error('Document not found')), false);
    assert.equal(isQuotaExceededError(null), false);
  });

  it('activates, tracks, notifies, and expires quota cooldown circuit breaker', () => {
    const states: boolean[] = [];
    const unsub = subscribeQuotaGuard((s) => states.push(s.active));

    assert.equal(isQuotaCooldownActive(10_000), false);
    assert.equal(getQuotaCooldownRemainingMs(10_000), 0);

    markQuotaExceeded('Quota exceeded', 10_000, QUOTA_COOLDOWN_MS);
    assert.equal(isQuotaCooldownActive(10_001), true);
    assert.equal(getQuotaCooldownRemainingMs(10_000), QUOTA_COOLDOWN_MS);
    assert.equal(getQuotaGuardState(10_001).lastReason, 'Quota exceeded');

    // Automatically expires after cooldown duration
    assert.equal(isQuotaCooldownActive(10_000 + QUOTA_COOLDOWN_MS + 1), false);
    assert.equal(getQuotaCooldownRemainingMs(10_000 + QUOTA_COOLDOWN_MS + 1), 0);

    clearQuotaCooldown();
    assert.equal(isQuotaCooldownActive(10_001), false);
    unsub();
    assert.deepEqual(states, [false, true, false]);
  });

  it('evaluates cache freshness against TTL cleanly', () => {
    const baseMs = Date.parse('2026-12-05T12:00:00.000Z');
    assert.equal(isCacheFresh('2026-12-05T05:00:00.000Z', PUBLIC_CATALOG_CACHE_TTL_MS, baseMs), true);
    assert.equal(isCacheFresh('2026-12-04T11:00:00.000Z', PUBLIC_CATALOG_CACHE_TTL_MS, baseMs), false);
    assert.equal(isCacheFresh(undefined, PUBLIC_CATALOG_CACHE_TTL_MS, baseMs), false);
    assert.equal(isCacheFresh('invalid-date', PUBLIC_CATALOG_CACHE_TTL_MS, baseMs), false);
    // Future timestamps (clock skew) are treated as stale
    assert.equal(isCacheFresh('2026-12-05T13:00:00.000Z', PUBLIC_CATALOG_CACHE_TTL_MS, baseMs), false);
  });

  it('tracks completed seed schema sentinel so admin seeding only runs once per schema version', () => {
    assert.equal(hasCompletedSeedVersion(SEED_SCHEMA_VERSION), false);
    markCompletedSeedVersion(SEED_SCHEMA_VERSION);
    assert.equal(hasCompletedSeedVersion(SEED_SCHEMA_VERSION), true);
    assert.equal(hasCompletedSeedVersion('2027-01-v2'), false);
    resetCompletedSeedVersion();
    assert.equal(hasCompletedSeedVersion(SEED_SCHEMA_VERSION), false);
  });

  it('strips oversized inline data URLs while keeping normal records intact for local workspace cache', () => {
    const bigDataUrl = `data:image/png;base64,${'A'.repeat(25_000)}`;
    const sample = {
      clients: [{ id: 'c1', nomeCompleto: 'Ana Silva', foto: 'https://example.com/a.jpg' }],
      generatedDocuments: [{ id: 'd1', assinaturaDataUrl: bigDataUrl, titulo: 'Contrato' }],
    };
    const compacted = compactForLocalCache(sample);
    assert.equal(compacted.clients[0].nomeCompleto, 'Ana Silva');
    assert.equal(compacted.clients[0].foto, 'https://example.com/a.jpg');
    assert.equal(compacted.generatedDocuments[0].titulo, 'Contrato');
    assert.equal(compacted.generatedDocuments[0].assinaturaDataUrl, '');
  });
});
