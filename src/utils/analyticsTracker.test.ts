import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import {
  ANALYTICS_OPT_OUT_STORAGE_KEY,
  DEFAULT_GA4_MEASUREMENT_ID,
  GA4_STREAM_METADATA,
  __resetAnalyticsTrackerForTests,
  buildGa4PageViewPayload,
  isValidGa4MeasurementId,
  normalizeGa4MeasurementId,
  resolveGa4MeasurementId,
  sanitizeFunnelEventParams,
  sanitizePathForAnalytics,
  sanitizeReferrerForAnalytics,
  shouldRespectPrivacyOptOut,
  trackFunnelEvent,
  trackSpaPageView,
} from './analyticsTracker';

interface MockBrowserEnv {
  dataLayer: unknown[];
  appendedScripts: Array<{ id: string; src: string; async: boolean; referrerPolicy: string }>;
  restore: () => void;
}

function asDataLayerTuple(entry: unknown): unknown[] {
  return Array.from(entry as ArrayLike<unknown>);
}

function installMockBrowserEnv(options?: {
  origin?: string;
  search?: string;
  referrer?: string;
  doNotTrack?: string | null;
  globalPrivacyControl?: boolean;
  localStorageOptOut?: string | null;
}): MockBrowserEnv {
  const prevWindow = (globalThis as Record<string, unknown>).window;
  const prevDocument = (globalThis as Record<string, unknown>).document;
  const prevNavigator = (globalThis as Record<string, unknown>).navigator;

  const dataLayer: unknown[] = [];
  const appendedScripts: Array<{ id: string; src: string; async: boolean; referrerPolicy: string }> = [];
  const elementsById = new Map<string, unknown>();

  const mockStorage = new Map<string, string>();
  if (options?.localStorageOptOut != null) {
    mockStorage.set(ANALYTICS_OPT_OUT_STORAGE_KEY, options.localStorageOptOut);
  }

  const mockWindow = {
    dataLayer,
    location: {
      origin: options?.origin ?? 'https://dmintegrachile.vercel.app',
      search: options?.search ?? '',
    },
    localStorage: {
      getItem: (key: string) => mockStorage.get(key) ?? null,
    },
  };

  const mockDocument = {
    referrer: options?.referrer ?? '',
    getElementById: (id: string) => elementsById.get(id) ?? null,
    createElement: () => ({ id: '', src: '', async: false, referrerPolicy: '' }),
    head: {
      appendChild: (node: { id: string; src: string; async: boolean; referrerPolicy: string }) => {
        elementsById.set(node.id, node);
        appendedScripts.push(node);
        return node;
      },
    },
  };

  const mockNavigator = {
    doNotTrack: options?.doNotTrack ?? '0',
    globalPrivacyControl: options?.globalPrivacyControl ?? false,
  };

  Object.defineProperty(globalThis, 'window', {
    value: mockWindow,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, 'document', {
    value: mockDocument,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, 'navigator', {
    value: mockNavigator,
    configurable: true,
    writable: true,
  });

  return {
    dataLayer,
    appendedScripts,
    restore: () => {
      if (prevWindow === undefined) {
        delete (globalThis as Record<string, unknown>).window;
      } else {
        Object.defineProperty(globalThis, 'window', {
          value: prevWindow,
          configurable: true,
          writable: true,
        });
      }
      if (prevDocument === undefined) {
        delete (globalThis as Record<string, unknown>).document;
      } else {
        Object.defineProperty(globalThis, 'document', {
          value: prevDocument,
          configurable: true,
          writable: true,
        });
      }
      if (prevNavigator === undefined) {
        delete (globalThis as Record<string, unknown>).navigator;
      } else {
        Object.defineProperty(globalThis, 'navigator', {
          value: prevNavigator,
          configurable: true,
          writable: true,
        });
      }
    },
  };
}

describe('analyticsTracker', () => {
  afterEach(() => {
    __resetAnalyticsTrackerForTests();
  });

  it('configures the dmintegrachile GA4 stream default and supports env override or explicit disable', () => {
    assert.equal(DEFAULT_GA4_MEASUREMENT_ID, 'G-7BBF8CDZMS');
    assert.equal(GA4_STREAM_METADATA.streamName, 'dmintegrachile');
    assert.equal(GA4_STREAM_METADATA.streamUrl, 'https://dmintegrachile.vercel.app');
    assert.equal(GA4_STREAM_METADATA.streamId, '16477730837');

    assert.equal(resolveGa4MeasurementId(undefined, undefined), 'G-7BBF8CDZMS');
    assert.equal(resolveGa4MeasurementId(undefined, ''), 'G-7BBF8CDZMS');
    assert.equal(resolveGa4MeasurementId(undefined, 'g-custom9999'), 'G-CUSTOM9999');
    assert.equal(resolveGa4MeasurementId('G-OVERRIDE1', 'G-CUSTOM9999'), 'G-OVERRIDE1');
    assert.equal(resolveGa4MeasurementId(undefined, 'off'), null);
    assert.equal(resolveGa4MeasurementId('disabled', 'G-7BBF8CDZMS'), null);
  });

  it('normalizes and validates GA4 Measurement IDs strictly', () => {
    assert.equal(normalizeGa4MeasurementId('  g-7bbf8cdzms  '), 'G-7BBF8CDZMS');
    assert.equal(isValidGa4MeasurementId('G-7BBF8CDZMS'), true);
    assert.equal(isValidGa4MeasurementId('g-9x8y7z6w'), true);
    assert.equal(isValidGa4MeasurementId(''), false);
    assert.equal(isValidGa4MeasurementId('UA-123456-1'), false);
    assert.equal(isValidGa4MeasurementId('G-123'), false);
    assert.equal(isValidGa4MeasurementId('G-BAD!CHAR'), false);
  });

  it('honors DNT, Global Privacy Control, and localStorage opt-out signals', () => {
    assert.equal(shouldRespectPrivacyOptOut({ globalPrivacyControl: true }), true);
    assert.equal(shouldRespectPrivacyOptOut({ doNotTrack: '1' }), true);
    assert.equal(shouldRespectPrivacyOptOut({ doNotTrack: 'yes' }), true);
    assert.equal(shouldRespectPrivacyOptOut({ windowDoNotTrack: '1' }), true);
    assert.equal(shouldRespectPrivacyOptOut({ msDoNotTrack: '1' }), true);
    assert.equal(shouldRespectPrivacyOptOut({ localStorageOptOut: 'true' }), true);
    assert.equal(shouldRespectPrivacyOptOut({ localStorageOptOut: '1' }), true);
    assert.equal(
      shouldRespectPrivacyOptOut({
        doNotTrack: '0',
        globalPrivacyControl: false,
        localStorageOptOut: null,
      }),
      false,
    );
  });

  it('sanitizes paths and strips PII query parameters while keeping allowlisted navigation keys', () => {
    assert.equal(sanitizePathForAnalytics('/'), '/');
    assert.equal(sanitizePathForAnalytics('/ferramentas///'), '/ferramentas');
    assert.equal(
      sanitizePathForAnalytics(
        '/ferramentas',
        '?tool=mapa_chile&email=cliente@dominio.com&token=secret123&cpf=00011122233&macro=chegada',
      ),
      '/ferramentas?tool=mapa_chile&macro=chegada',
    );
    assert.equal(
      sanitizePathForAnalytics('/diagnostico', '?share=abc&nome=Joao&rut=12345678-9'),
      '/diagnostico',
    );
    assert.equal(
      sanitizePathForAnalytics('/parceiros', '?categoria=user@email.com'),
      '/parceiros',
    );
  });

  it('sanitizes document.referrer by stripping query strings, hashes, and unsafe protocols', () => {
    assert.equal(
      sanitizeReferrerForAnalytics('https://google.com/search?q=meu+cpf#section'),
      'https://google.com/search',
    );
    assert.equal(sanitizeReferrerForAnalytics('javascript:alert(1)'), undefined);
    assert.equal(sanitizeReferrerForAnalytics(''), undefined);
  });

  it('builds privacy-hardened GA4 page_view payloads', () => {
    const payload = buildGa4PageViewPayload({
      measurementId: 'g-7bbf8cdzms',
      path: '/ferramentas/',
      search: '?tool=custo_vida&whatsapp=5511999999999',
      title: 'Ferramentas Gratuitas | D&M Integra Chile',
      origin: 'https://dmintegrachile.vercel.app/',
      referrer: 'https://instagram.com/dmintegrachile?utm_secret=1',
    });

    assert.deepEqual(payload, {
      page_path: '/ferramentas?tool=custo_vida',
      page_title: 'Ferramentas Gratuitas | D&M Integra Chile',
      page_location: 'https://dmintegrachile.vercel.app/ferramentas?tool=custo_vida',
      page_referrer: 'https://instagram.com/dmintegrachile',
      anonymize_ip: true,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      restricted_data_processing: true,
      send_to: 'G-7BBF8CDZMS',
    });
  });

  it('loads gtag once with Arguments objects in dataLayer, deduplicates identical views, and attributes transitions', () => {
    const env = installMockBrowserEnv({
      origin: 'https://dmintegrachile.vercel.app',
      referrer: 'https://www.google.com/search?q=morar+no+chile',
    });

    try {
      const first = trackSpaPageView({
        measurementId: DEFAULT_GA4_MEASUREMENT_ID,
        path: '/',
        search: '',
        title: 'D&M Integra Chile',
      });
      assert.ok(first);
      assert.equal(first.page_path, '/');
      assert.equal(env.appendedScripts.length, 1);
      assert.equal(
        env.appendedScripts[0].src,
        'https://www.googletagmanager.com/gtag/js?id=G-7BBF8CDZMS',
      );

      // Every queued command must be a real Arguments object for gtag.js compatibility
      for (const entry of env.dataLayer) {
        assert.equal(Object.prototype.toString.call(entry), '[object Arguments]');
      }

      // Verify config disables automatic page_view and enforces privacy flags
      const configCall = env.dataLayer
        .map(asDataLayerTuple)
        .find((entry) => entry[0] === 'config');
      assert.ok(configCall);
      assert.equal(configCall[1], 'G-7BBF8CDZMS');
      assert.deepEqual(configCall[2], {
        send_page_view: false,
        anonymize_ip: true,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        restricted_data_processing: true,
        cookie_flags: 'SameSite=Lax;Secure',
      });

      // Consecutive identical route (e.g. StrictMode double-invoke) is deduplicated
      const duplicate = trackSpaPageView({
        measurementId: DEFAULT_GA4_MEASUREMENT_ID,
        path: '/',
        search: '',
        title: 'D&M Integra Chile',
      });
      assert.equal(duplicate, null);

      // Route transition with mixed safe + sensitive query params fires clean page_view
      const nextRoute = trackSpaPageView({
        measurementId: DEFAULT_GA4_MEASUREMENT_ID,
        path: '/ferramentas',
        search: '?tool=mapa_chile&email=private@test.com',
        title: 'Ferramentas Gratuitas',
      });
      assert.ok(nextRoute);
      assert.equal(nextRoute.page_path, '/ferramentas?tool=mapa_chile');
      assert.equal(env.appendedScripts.length, 1);

      const pageViewCalls = env.dataLayer
        .map(asDataLayerTuple)
        .filter((entry) => entry[0] === 'event' && entry[1] === 'page_view');
      assert.equal(pageViewCalls.length, 2);
    } finally {
      env.restore();
    }
  });

  it('skips initialization and page_view dispatch when privacy opt-out is active', () => {
    const env = installMockBrowserEnv({
      globalPrivacyControl: true,
    });

    try {
      const result = trackSpaPageView({
        measurementId: DEFAULT_GA4_MEASUREMENT_ID,
        path: '/parceiros',
        title: 'Parceiros',
      });
      assert.equal(result, null);
      assert.equal(env.appendedScripts.length, 0);
      assert.equal(env.dataLayer.length, 0);
    } finally {
      env.restore();
    }
  });

  it('sanitizes funnel event parameters strictly and strips PII or non-allowlisted fields', () => {
    const clean = sanitizeFunnelEventParams({
      tool_id: 'quiz_visto',
      source_surface: 'ferramentas_preview',
      locale: 'pt-BR',
      auth_method: 'google',
      step: 2,
      email: 'cliente@dominio.com',
      nome: 'João Silva',
      whatsapp: '+5511999998888',
    });

    assert.deepEqual(clean, {
      tool_id: 'quiz_visto',
      source_surface: 'ferramentas_preview',
      locale: 'pt-BR',
      auth_method: 'google',
      step: 2,
    });

    const piiStrings = sanitizeFunnelEventParams({
      tool_id: 'user@email.com',
      source_surface: '+55 (11) 99999-8888',
      locale: 'es-CL',
      auth_method: 'magic_link',
      step: 150,
    });

    assert.deepEqual(piiStrings, {
      locale: 'es-CL',
    });
  });

  it('dispatches non-PII funnel events as Arguments objects and respects DNT/GPC opt-out', () => {
    const env = installMockBrowserEnv({
      origin: 'https://dmintegrachile.vercel.app',
    });

    try {
      const dispatched = trackFunnelEvent(
        'tool_preview_interact',
        {
          tool_id: 'quiz_visto',
          source_surface: 'ferramentas_preview',
          locale: 'es-CL',
          step: 'main_goal',
          email: 'secret@example.com',
        },
        DEFAULT_GA4_MEASUREMENT_ID,
      );

      assert.deepEqual(dispatched, {
        tool_id: 'quiz_visto',
        source_surface: 'ferramentas_preview',
        locale: 'es-CL',
        step: 'main_goal',
        send_to: 'G-7BBF8CDZMS',
      });

      const eventCalls = env.dataLayer
        .map(asDataLayerTuple)
        .filter((entry) => entry[0] === 'event' && entry[1] === 'tool_preview_interact');
      assert.equal(eventCalls.length, 1);
      assert.deepEqual(eventCalls[0][2], dispatched);
    } finally {
      env.restore();
    }

    __resetAnalyticsTrackerForTests();
    const optOutEnv = installMockBrowserEnv({ doNotTrack: '1' });
    try {
      const skipped = trackFunnelEvent(
        'whatsapp_cta_click',
        { source_surface: 'hero', locale: 'pt-BR' },
        DEFAULT_GA4_MEASUREMENT_ID,
      );
      assert.equal(skipped, null);
      assert.equal(optOutEnv.dataLayer.length, 0);
      assert.equal(optOutEnv.appendedScripts.length, 0);
    } finally {
      optOutEnv.restore();
    }
  });
});
