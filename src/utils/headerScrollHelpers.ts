/**
 * Pure scroll-driven visual metrics for dynamic sticky navigation headers.
 * Keeps glass opacity, backdrop blur, saturation, hairline border, and elevation
 * smooth and strictly clamped across scroll depths.
 */

export type HeaderScrollTier = 'top' | 'mid' | 'scrolled';

export interface HeaderScrollMetrics {
  scrollY: number;
  isScrolled: boolean;
  isCompact: boolean;
  /** Smoothly eased progress [0..1] across the header transition band (0..180px). */
  elevationRatio: number;
  tier: HeaderScrollTier;
  bgAlphaLight: number;
  bgAlphaDark: number;
  blurPx: number;
  saturatePct: number;
  borderAlphaLight: number;
  borderAlphaDark: number;
  shadowAlphaLight: number;
  shadowAlphaDark: number;
}

export interface HeaderCssVarsOptions {
  /** Keeps header crisp and nearly opaque when a mobile drawer/menu is open directly below it. */
  forceSolid?: boolean;
  /** Switches surface to opaque background for `solido` header preference while keeping dynamic shadow/border. */
  solidMode?: boolean;
}

const TRANSITION_DISTANCE_PX = 180;
const SCROLLED_THRESHOLD_PX = 12;
const COMPACT_THRESHOLD_PX = 40;

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function lerp(start: number, end: number, t: number): number {
  return start + (end - start) * t;
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/**
 * Cubic ease-out so the header begins reacting gracefully right as scrolling starts,
 * then settles effortlessly into its frosted floating state.
 */
export function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

/**
 * Computes smoothly interpolated transparency, blur, border, and shadow metrics
 * for any sticky top navigation bar given the current scroll offset.
 */
export function computeHeaderScrollMetrics(rawScrollY: number): HeaderScrollMetrics {
  const scrollY = Math.max(0, Number.isFinite(rawScrollY) ? rawScrollY : 0);
  const linear = clamp01(scrollY / TRANSITION_DISTANCE_PX);
  const elevationRatio = round3(easeOutCubic(linear));

  const tier: HeaderScrollTier =
    scrollY <= 8 ? 'top' : scrollY <= 80 ? 'mid' : 'scrolled';

  return {
    scrollY,
    isScrolled: scrollY > SCROLLED_THRESHOLD_PX,
    isCompact: scrollY > COMPACT_THRESHOLD_PX,
    elevationRatio,
    tier,
    bgAlphaLight: round3(lerp(0.62, 0.84, elevationRatio)),
    bgAlphaDark: round3(lerp(0.56, 0.8, elevationRatio)),
    blurPx: Math.round(lerp(8, 22, elevationRatio) * 10) / 10,
    saturatePct: Math.round(lerp(125, 185, elevationRatio)),
    borderAlphaLight: round3(lerp(0.28, 0.86, elevationRatio)),
    borderAlphaDark: round3(lerp(0.26, 0.82, elevationRatio)),
    shadowAlphaLight: round3(lerp(0, 0.14, elevationRatio)),
    shadowAlphaDark: round3(lerp(0, 0.58, elevationRatio)),
  };
}

/**
 * Produces CSS custom properties consumed by `.header-glass-dynamic` and
 * `.header-solid-dynamic` in `src/index.css`.
 */
export function buildHeaderDynamicCssVars(
  metrics: HeaderScrollMetrics,
  options?: HeaderCssVarsOptions,
): Record<string, string> {
  const forceSolid = Boolean(options?.forceSolid);
  const solidMode = Boolean(options?.solidMode);

  const bgAlphaLight = forceSolid ? 0.97 : solidMode ? 1 : metrics.bgAlphaLight;
  const bgAlphaDark = forceSolid ? 0.97 : solidMode ? 1 : metrics.bgAlphaDark;
  const blurPx = forceSolid ? 18 : solidMode ? 0 : metrics.blurPx;
  const saturatePct = forceSolid ? 160 : solidMode ? 100 : metrics.saturatePct;
  const borderAlphaLight = forceSolid ? 0.85 : metrics.borderAlphaLight;
  const borderAlphaDark = forceSolid ? 0.85 : metrics.borderAlphaDark;

  return {
    '--hdr-bg-alpha-light': String(bgAlphaLight),
    '--hdr-bg-alpha-dark': String(bgAlphaDark),
    '--hdr-blur': `${blurPx}px`,
    '--hdr-saturate': `${saturatePct}%`,
    '--hdr-border-alpha-light': String(borderAlphaLight),
    '--hdr-border-alpha-dark': String(borderAlphaDark),
    '--hdr-shadow-alpha-light': String(metrics.shadowAlphaLight),
    '--hdr-shadow-alpha-dark': String(metrics.shadowAlphaDark),
    '--hdr-elevation': String(metrics.elevationRatio),
  };
}
