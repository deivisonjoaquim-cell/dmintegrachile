import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  deriveEffectiveAiHealth,
  type AiServerStatusPayload,
} from './aiHealthMonitor';

const NOW = 1_750_000_000_000;

const HEALTHY_SERVER: AiServerStatusPayload = {
  ok: true,
  state: 'operational',
  geminiConfigured: true,
  cloudAiConfigured: true,
  activeProvider: 'gemini',
  primaryModel: 'gemini-4-hydrogen',
  fallbackModel: 'gemini-3.1-flash-lite',
  activeEngine: 'IA Gemini (gemini-4-hydrogen)',
  inCooldown: false,
  cooldownRemainingSec: 0,
  lastCheckedAt: new Date(NOW - 10_000).toISOString(),
  reasonCode: 'healthy',
  messagePt: 'Serviço de IA operacional (gemini-4-hydrogen).',
  messageEs: 'Servicio de IA operativo (gemini-4-hydrogen).',
};

describe('aiHealthMonitor — Effective Client + Server AI Health Derivation', () => {
  it('stays quietly operational while initializing and once server confirms operational', () => {
    const init = deriveEffectiveAiHealth({
      serverStatus: null,
      clientSignal: null,
      isOnline: true,
      nowMs: NOW,
    });
    assert.equal(init.state, 'operational');
    assert.equal(init.initialized, false);

    const healthy = deriveEffectiveAiHealth({
      serverStatus: HEALTHY_SERVER,
      clientSignal: null,
      isOnline: true,
      nowMs: NOW,
    });
    assert.equal(healthy.state, 'operational');
    assert.equal(healthy.initialized, true);
    assert.equal(healthy.source, 'server');
  });

  it('marks service unavailable immediately when browser goes offline', () => {
    const offline = deriveEffectiveAiHealth({
      serverStatus: HEALTHY_SERVER,
      clientSignal: null,
      isOnline: false,
      nowMs: NOW,
    });
    assert.equal(offline.state, 'unavailable');
    assert.equal(offline.source, 'browser_offline');
    assert.equal(offline.reasonCode, 'browser_offline');
  });

  it('elevates fresh client fallback/unavailable signals immediately and expires them after TTL', () => {
    const clientFallback = deriveEffectiveAiHealth({
      serverStatus: HEALTHY_SERVER,
      clientSignal: {
        route: '/api/ai/parecer',
        state: 'fallback',
        reason: 'fallback_rules',
        model: 'regras',
        traceId: 'ai_abc_123456',
        timestampMs: NOW - 2_000,
      },
      isOnline: true,
      nowMs: NOW,
    });
    assert.equal(clientFallback.state, 'fallback');
    assert.equal(clientFallback.source, 'client_signal');
    assert.equal(clientFallback.lastTraceId, 'ai_abc_123456');

    // After 90s TTL expires, falls back to authoritative server status
    const expiredFallback = deriveEffectiveAiHealth({
      serverStatus: HEALTHY_SERVER,
      clientSignal: {
        route: '/api/ai/parecer',
        state: 'fallback',
        reason: 'fallback_rules',
        model: 'regras',
        timestampMs: NOW - 120_000,
      },
      isOnline: true,
      nowMs: NOW,
    });
    assert.equal(expiredFallback.state, 'operational');
    assert.equal(expiredFallback.source, 'server');
  });

  it('recovers immediately to operational when a fresher client call succeeds on primary model', () => {
    const degradedServer: AiServerStatusPayload = {
      ...HEALTHY_SERVER,
      state: 'fallback',
      reasonCode: 'primary_cooldown_backup_active',
      inCooldown: true,
      cooldownRemainingSec: 15,
      lastCheckedAt: new Date(NOW - 20_000).toISOString(),
    };
    const recovered = deriveEffectiveAiHealth({
      serverStatus: degradedServer,
      clientSignal: {
        route: '/api/ai/faq',
        state: 'operational',
        model: 'gemini-4-hydrogen',
        timestampMs: NOW - 1_000,
      },
      isOnline: true,
      nowMs: NOW,
    });
    assert.equal(recovered.state, 'operational');
    assert.equal(recovered.source, 'client_signal');
  });

  it('preserves calm missing_api_key_local_rules mode when local free engine runs without cloud key', () => {
    const keylessServer: AiServerStatusPayload = {
      ...HEALTHY_SERVER,
      state: 'fallback',
      geminiConfigured: false,
      cloudAiConfigured: false,
      activeProvider: 'local_rules',
      primaryModel: 'motor_local',
      activeEngine: 'Motor Local Gratuito (SERMIG/BCN)',
      reasonCode: 'missing_api_key_local_rules',
      messagePt: 'Modo gratuito ativo pelo Motor Local (SERMIG/BCN) — todas as análises funcionam sem precisar de API key.',
      messageEs: 'Modo gratuito activo mediante el Motor Local (SERMIG/BCN) — todos los análisis funcionan sin necesitar API key.',
    };
    const derived = deriveEffectiveAiHealth({
      serverStatus: keylessServer,
      clientSignal: {
        route: '/api/ai/faq',
        state: 'fallback',
        reason: 'local_free_engine',
        model: 'motor-local-gratuito',
        timestampMs: NOW - 1_000,
      },
      isOnline: true,
      nowMs: NOW,
    });
    assert.equal(derived.state, 'fallback');
    assert.equal(derived.reasonCode, 'missing_api_key_local_rules');
    assert.equal(derived.activeEngine, 'Motor Local Gratuito (SERMIG/BCN)');
  });
});
