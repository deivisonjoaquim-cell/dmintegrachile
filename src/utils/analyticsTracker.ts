/**
 * Privacy-first navigation metrics helper (Google Analytics 4 / gtag.js).
 *
 * Privacy safeguards:
 * - Opt-out by default when Do Not Track (DNT), Global Privacy Control (GPC),
 *   or local opt-out preference is active.
 * - Never injects external scripts unless a valid GA4 Measurement ID (G-XXXX)
 *   is configured via VITE_GA4_MEASUREMENT_ID.
 * - Strips all non-whitelisted query parameters (prevents leaking emails,
 *   tokens, RUT/CPF, share codes, names, or phone numbers in page_path/location).
 * - Disables Google Signals, ad personalization, and automatic initial page_view
 *   so the SPA RouterView controls every pageview attribution accurately.
 */

export const ANALYTICS_OPT_OUT_STORAGE_KEY = 'dm_integra_analytics_opt_out';

/**
 * Public Google Analytics 4 web data stream configuration for dmintegrachile.
 * Can be overridden at build time via VITE_GA4_MEASUREMENT_ID (or set to "off" to disable).
 */
export const DEFAULT_GA4_MEASUREMENT_ID = 'G-7BBF8CDZMS';

export const GA4_STREAM_METADATA = {
  streamName: 'dmintegrachile',
  streamUrl: 'https://dmintegrachile.vercel.app',
  streamId: '16477730837',
  measurementId: DEFAULT_GA4_MEASUREMENT_ID,
} as const;

const GA4_ID_PATTERN = /^G-[A-Z0-9]{6,16}$/;
const DISABLED_VALUES = new Set(['OFF', 'FALSE', 'DISABLED', 'NONE', '0']);

/**
 * Only non-identifying navigation query keys are preserved for SPA attribution.
 * Any sensitive key (token, share, email, nome, cpf, rut, phone, etc.) is dropped.
 */
const SAFE_QUERY_PARAM_ALLOWLIST = new Set(['tool', 'macro', 'secao', 'tab', 'categoria']);

export interface PrivacySignalSource {
  doNotTrack?: string | null;
  globalPrivacyControl?: boolean;
  msDoNotTrack?: string | null;
  windowDoNotTrack?: string | null;
  localStorageOptOut?: string | null;
}

export interface Ga4PageViewPayload {
  page_path: string;
  page_title: string;
  page_location: string;
  page_referrer?: string;
  anonymize_ip: true;
  allow_google_signals: false;
  allow_ad_personalization_signals: false;
  restricted_data_processing: true;
  send_to: string;
}

export interface BuildPageViewParams {
  measurementId: string;
  path: string;
  search?: string;
  title: string;
  origin: string;
  referrer?: string;
}

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    doNotTrack?: string;
  }
}

let initializedMeasurementId: string | null = null;
let lastTrackedKey: string | null = null;

export function normalizeGa4MeasurementId(raw?: string | null): string {
  return String(raw || '').trim().toUpperCase();
}

export function isValidGa4MeasurementId(raw?: string | null): boolean {
  const normalized = normalizeGa4MeasurementId(raw);
  return GA4_ID_PATTERN.test(normalized);
}

/**
 * Resolves the active GA4 Measurement ID from explicit prop, Vite env var,
 * or the configured public stream default (G-7BBF8CDZMS).
 * Passing "off" / "false" / "disabled" explicitly disables tracking.
 */
export function resolveGa4MeasurementId(
  explicitId?: string | null,
  envId?: string | null,
): string | null {
  const candidate =
    explicitId !== undefined && explicitId !== null && String(explicitId).trim() !== ''
      ? explicitId
      : envId !== undefined && envId !== null && String(envId).trim() !== ''
        ? envId
        : DEFAULT_GA4_MEASUREMENT_ID;

  const normalized = normalizeGa4MeasurementId(candidate);
  if (!normalized || DISABLED_VALUES.has(normalized)) {
    return null;
  }

  return isValidGa4MeasurementId(normalized) ? normalized : null;
}

export function shouldRespectPrivacyOptOut(source?: PrivacySignalSource): boolean {
  if (source) {
    if (source.globalPrivacyControl === true) return true;
    const dnt = source.doNotTrack ?? source.windowDoNotTrack ?? source.msDoNotTrack;
    if (dnt === '1' || dnt === 'yes') return true;
    if (source.localStorageOptOut === 'true' || source.localStorageOptOut === '1') return true;
    return false;
  }

  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return true;
  }

  const nav = navigator as Navigator & {
    globalPrivacyControl?: boolean;
    msDoNotTrack?: string;
  };

  let storedOptOut: string | null = null;
  try {
    storedOptOut = window.localStorage.getItem(ANALYTICS_OPT_OUT_STORAGE_KEY);
  } catch {
    storedOptOut = null;
  }

  return shouldRespectPrivacyOptOut({
    doNotTrack: nav.doNotTrack,
    globalPrivacyControl: nav.globalPrivacyControl,
    msDoNotTrack: nav.msDoNotTrack,
    windowDoNotTrack: window.doNotTrack,
    localStorageOptOut: storedOptOut,
  });
}

/**
 * Normalizes a route path and retains only whitelisted non-PII query params.
 */
export function sanitizePathForAnalytics(rawPath: string, rawSearch = ''): string {
  const cleanPath = (rawPath || '/').split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
  const normalizedPath = cleanPath.startsWith('/') ? cleanPath : `/${cleanPath}`;

  if (!rawSearch) {
    return normalizedPath;
  }

  const params = new URLSearchParams(rawSearch.startsWith('?') ? rawSearch.slice(1) : rawSearch);
  const safeParams = new URLSearchParams();

  params.forEach((value, key) => {
    const normalizedKey = key.trim().toLowerCase();
    const trimmedVal = value.trim();
    if (
      SAFE_QUERY_PARAM_ALLOWLIST.has(normalizedKey) &&
      trimmedVal.length > 0 &&
      trimmedVal.length <= 64 &&
      !trimmedVal.includes('@')
    ) {
      safeParams.set(normalizedKey, trimmedVal);
    }
  });

  const queryString = safeParams.toString();
  return queryString ? `${normalizedPath}?${queryString}` : normalizedPath;
}

/**
 * Strips query strings and hashes from document.referrer so external PII
 * or auth tokens in referrers are never forwarded to analytics.
 */
export function sanitizeReferrerForAnalytics(rawReferrer?: string): string | undefined {
  const value = String(rawReferrer || '').trim();
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return undefined;
    }
    return `${url.origin}${url.pathname}`;
  } catch {
    return undefined;
  }
}

export function buildGa4PageViewPayload(params: BuildPageViewParams): Ga4PageViewPayload {
  const measurementId = normalizeGa4MeasurementId(params.measurementId);
  const sanitizedPath = sanitizePathForAnalytics(params.path, params.search);
  const cleanOrigin = (params.origin || '').replace(/\/+$/, '');
  const safeReferrer = sanitizeReferrerForAnalytics(params.referrer);

  const payload: Ga4PageViewPayload = {
    page_path: sanitizedPath,
    page_title: params.title.trim() || 'D&M Integra Chile',
    page_location: `${cleanOrigin}${sanitizedPath}`,
    anonymize_ip: true,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    restricted_data_processing: true,
    send_to: measurementId,
  };

  if (safeReferrer) {
    payload.page_referrer = safeReferrer;
  }

  return payload;
}

/**
 * Idempotently loads GA4 gtag.js with privacy-hardened defaults and manual SPA pageviews.
 */
export function initGa4(rawMeasurementId?: string | null): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }

  const measurementId = normalizeGa4MeasurementId(rawMeasurementId);
  if (!isValidGa4MeasurementId(measurementId) || shouldRespectPrivacyOptOut()) {
    return false;
  }

  if (initializedMeasurementId === measurementId) {
    return true;
  }

  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    window.gtag = function gtag() {
      // gtag.js expects real Arguments objects in dataLayer, not plain Arrays
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer?.push(arguments);
    };
  }

  const scriptId = 'dm-ga4-gtag-script';
  if (!document.getElementById(scriptId)) {
    const script = document.createElement('script');
    script.id = scriptId;
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
    script.referrerPolicy = 'strict-origin-when-cross-origin';
    document.head.appendChild(script);
  }

  window.gtag('js', new Date());
  window.gtag('config', measurementId, {
    send_page_view: false,
    anonymize_ip: true,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    restricted_data_processing: true,
    cookie_flags: 'SameSite=Lax;Secure',
  });

  initializedMeasurementId = measurementId;
  return true;
}

/**
 * Emits a deduplicated GA4 SPA page_view event for the current route.
 * Returns the dispatched payload when sent, or null when skipped/deduplicated.
 */
export function trackSpaPageView(params: {
  measurementId?: string | null;
  path: string;
  search?: string;
  title: string;
  origin?: string;
  referrer?: string;
}): Ga4PageViewPayload | null {
  if (typeof window === 'undefined') return null;

  const measurementId = normalizeGa4MeasurementId(params.measurementId);
  if (!isValidGa4MeasurementId(measurementId) || shouldRespectPrivacyOptOut()) {
    return null;
  }

  if (!initGa4(measurementId) || typeof window.gtag !== 'function') {
    return null;
  }

  const payload = buildGa4PageViewPayload({
    measurementId,
    path: params.path,
    search: params.search ?? window.location.search,
    title: params.title,
    origin: params.origin ?? window.location.origin,
    referrer: params.referrer ?? (typeof document !== 'undefined' ? document.referrer : ''),
  });

  const dedupeKey = `${measurementId}::${payload.page_path}`;
  if (lastTrackedKey === dedupeKey) {
    return null;
  }

  lastTrackedKey = dedupeKey;
  window.gtag('event', 'page_view', payload);
  return payload;
}

/** Exposed strictly for unit test isolation. */
export function __resetAnalyticsTrackerForTests(): void {
  initializedMeasurementId = null;
  lastTrackedKey = null;
}
