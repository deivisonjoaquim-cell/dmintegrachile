import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import {
  buildAiPublicRuntimeStatus,
  computeExponentialBackoffMs,
  createAiTraceId,
  getRecentAiLifecycleLogs,
  logAiLifecycleEvent,
  recordAiCallOutcome,
  redactSensitiveAiText,
  resetAiTelemetryForTests,
} from './aiTelemetryAndRetry.ts';

describe('aiTelemetryAndRetry — Exponential Backoff, Redaction & Health State Machine', () => {
  beforeEach(() => {
    resetAiTelemetryForTests();
  });

  it('computes exponential backoff with bounded jitter, max cap, and Retry-After precedence', () => {
    assert.equal(computeExponentialBackoffMs({ attempt: 1, baseDelayMs: 500, rng: () => 0 }), 500);
    assert.equal(computeExponentialBackoffMs({ attempt: 2, baseDelayMs: 500, rng: () => 0 }), 1000);
    assert.equal(computeExponentialBackoffMs({ attempt: 3, baseDelayMs: 500, rng: () => 0 }), 2000);

    // Max jitter for 500ms is 25% = 125ms
    assert.equal(computeExponentialBackoffMs({ attempt: 1, baseDelayMs: 500, rng: () => 1 }), 625);

    // Honors Retry-After when greater than computed backoff
    assert.equal(
      computeExponentialBackoffMs({ attempt: 1, baseDelayMs: 500, retryAfterMs: 4200, rng: () => 0 }),
      4200,
    );

    // Respects maxDelayMs ceiling
    assert.equal(
      computeExponentialBackoffMs({ attempt: 8, baseDelayMs: 1000, maxDelayMs: 10000, rng: () => 1 }),
      10000,
    );
  });

  it('redacts sensitive API keys and Bearer tokens from lifecycle logs and maintains rolling buffer', () => {
    const traceId = createAiTraceId();
    assert.match(traceId, /^ai_[a-z0-9]+_[a-f0-9]{6}$/);

    const redacted = redactSensitiveAiText(
      'Auth failed for AIzaSyAbCdEfGhIjKlMnOpQrStUvWxYz12345 and Bearer eyJhbGciOiJSUzI1NiJ9.payload.sig',
    );
    assert.ok(!redacted.includes('AIzaSy'));
    assert.ok(!redacted.includes('eyJhbGci'));
    assert.match(redacted, /\[REDACTED_KEY\]/);
    assert.match(redacted, /Bearer \[REDACTED\]/);

    logAiLifecycleEvent({
      traceId,
      route: '/api/ai/parecer',
      phase: 'attempt_error',
      level: 'error',
      model: 'gemini-4-hydrogen',
      statusCode: 503,
      reason: 'http_503_high_demand',
      detail: 'key=AIzaSySecret1234567890123',
      silentConsole: true,
    });

    const logs = getRecentAiLifecycleLogs(10);
    assert.equal(logs.length, 1);
    assert.equal(logs[0].traceId, traceId);
    assert.ok(!String(logs[0].detail || '').includes('AIzaSySecret'));
  });

  it('transitions health state cleanly between operational, fallback, and unavailable', () => {
    const baseCfg = {
      geminiConfigured: true,
      cloudAiConfigured: true,
      activeProvider: 'gemini' as const,
      primaryModel: 'gemini-4-hydrogen',
      fallbackModel: 'gemini-3.1-flash-lite',
      activeEngine: 'IA Gemini (gemini-4-hydrogen)',
      nowMs: 1_700_000_000_000,
    };

    // Initial healthy state
    const initial = buildAiPublicRuntimeStatus(baseCfg);
    assert.equal(initial.state, 'operational');
    assert.equal(initial.reasonCode, 'healthy');

    // Missing API key -> fallback mode (local rules)
    const missingKey = buildAiPublicRuntimeStatus({
      ...baseCfg,
      geminiConfigured: false,
      cloudAiConfigured: false,
      activeProvider: 'local_rules',
    });
    assert.equal(missingKey.state, 'fallback');
    assert.equal(missingKey.reasonCode, 'missing_api_key_local_rules');

    // Backup model activation -> fallback
    recordAiCallOutcome({
      route: '/api/ai/parecer',
      traceId: 'ai_test_1',
      outcome: 'backup_success',
      model: 'gemini-3.1-flash-lite',
      latencyMs: 920,
      attempts: 2,
      statusCode: 200,
      reason: 'ok_reserva',
      timestampMs: baseCfg.nowMs - 5_000,
    });
    const backupState = buildAiPublicRuntimeStatus(baseCfg);
    assert.equal(backupState.state, 'fallback');
    assert.equal(backupState.stats.fallbackActivations, 1);

    // Consecutive upstream errors -> unavailable
    recordAiCallOutcome({
      route: '/api/ai/faq',
      traceId: 'ai_test_2',
      outcome: 'error',
      model: 'gemini-3.1-flash-lite',
      latencyMs: 1200,
      attempts: 3,
      statusCode: 503,
      reason: 'http_503_high_demand',
      timestampMs: baseCfg.nowMs - 3_000,
    });
    recordAiCallOutcome({
      route: '/api/ai/faq',
      traceId: 'ai_test_3',
      outcome: 'error',
      model: 'gemini-3.1-flash-lite',
      latencyMs: 1400,
      attempts: 3,
      statusCode: 503,
      reason: 'http_503_high_demand',
      timestampMs: baseCfg.nowMs - 1_000,
    });
    const outageState = buildAiPublicRuntimeStatus(baseCfg);
    assert.equal(outageState.state, 'unavailable');
    assert.equal(outageState.stats.consecutiveFailures, 2);

    // Recovery on primary success -> operational
    recordAiCallOutcome({
      route: '/api/ai/parecer',
      traceId: 'ai_test_4',
      outcome: 'primary_success',
      model: 'gemini-4-hydrogen',
      latencyMs: 780,
      attempts: 1,
      statusCode: 200,
      reason: 'ok',
      timestampMs: baseCfg.nowMs,
    });
    const recovered = buildAiPublicRuntimeStatus(baseCfg);
    assert.equal(recovered.state, 'operational');
    assert.equal(recovered.stats.consecutiveFailures, 0);
  });
});
