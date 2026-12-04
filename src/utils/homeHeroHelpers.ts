/**
 * Pure UX helpers for the public Hero showcase, scroll progress indicator,
 * and mobile sticky CTA governance (ensuring <= 15% sticky viewport budget
 * and zero duplicate CTAs on the mobile hero fold).
 */

const STOPWORDS = new Set([
  'para', 'como', 'mais', 'pelo', 'pela', 'seus', 'suas', 'voce', 'esta', 'este',
  'isso', 'aqui', 'tudo', 'sobre', 'entre', 'cada', 'onde', 'todo', 'toda', 'nossa',
  'nosso', 'nossos', 'nossas', 'com', 'sem', 'que', 'uma', 'uns', 'umas',
  'desde', 'hasta', 'como', 'para', 'todo', 'toda', 'nuestra', 'nuestro', 'sobre',
]);

const SHORT_DOMAIN_TERMS = new Set(['rut', 'pdi', 'sii', 'spa', 'cpf', 'rg']);

function normalizeForOverlap(raw: string): string[] {
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((tok) => (tok.length >= 4 || SHORT_DOMAIN_TERMS.has(tok)) && !STOPWORDS.has(tok));
}

/**
 * Prevents displaying a redundant second hero paragraph when CMS `conteudoHtml`
 * repeats the core phrasing already stated in `heroSubtitle`, while preserving
 * genuinely distinct announcements or custom editorial notes.
 */
export function shouldRenderHeroSecondaryCopy(
  heroSubtitle?: string | null,
  heroHtml?: string | null,
): boolean {
  const plainHtml = (heroHtml || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .trim();
  if (!plainHtml) return false;

  const subTokens = new Set(normalizeForOverlap(heroSubtitle || ''));
  const htmlTokens = normalizeForOverlap(plainHtml);
  if (htmlTokens.length === 0) return false;
  if (subTokens.size === 0) return true;

  const uniqueHtmlTokens = Array.from(new Set(htmlTokens));
  let overlapCount = 0;
  for (const tok of uniqueHtmlTokens) {
    if (subTokens.has(tok)) overlapCount += 1;
  }

  const overlapRatio = overlapCount / uniqueHtmlTokens.length;
  // Suppress when secondary paragraph repeats >= 4 distinct domain terms or >= 25% of its content
  return overlapCount < 4 && overlapRatio < 0.25;
}

/**
 * Returns a clamped [0, 1] reading progress ratio for the slim top header indicator.
 */
export function computeScrollProgress(
  scrollY: number,
  scrollHeight: number,
  viewportHeight: number,
): number {
  const scrollable = Math.max(0, scrollHeight - viewportHeight);
  if (scrollable <= 120) return 0;
  const ratio = scrollY / scrollable;
  return Math.max(0, Math.min(1, ratio));
}

export interface MobileStickyBarParams {
  enabledByConfig: boolean;
  currentPath: string;
  scrollY: number;
}

const HIDDEN_MOBILE_CTA_ROUTES = new Set([
  '/diagnostico',
  '/acompanhar',
  '/entrar-equipe',
  '/portal',
  '/painel',
]);

/**
 * Reveals the compact mobile sticky CTA bar only after scrolling past the hero
 * on Home (preventing duplicate CTAs on the first mobile fold) and after a
 * brief scroll on secondary public pages.
 */
export function shouldShowMobileStickyBar(params: MobileStickyBarParams): boolean {
  if (!params.enabledByConfig) return false;
  if (HIDDEN_MOBILE_CTA_ROUTES.has(params.currentPath)) return false;
  const threshold = params.currentPath === '/' ? 420 : 180;
  return params.scrollY > threshold;
}
