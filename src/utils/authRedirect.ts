import type { UserRole } from '../types/domain';

const STAFF_ROLES = new Set<string>(['admin', 'consultor', 'assistente']);
const ALLOWED_PATH_PREFIXES = [
  '/portal',
  '/painel',
  '/ferramentas',
  '/diagnostico',
  '/parceiros',
  '/videos',
  '/quem-somos',
  '/',
];

function isStaffRole(role: UserRole | string | undefined): boolean {
  return Boolean(role && STAFF_ROLES.has(role));
}

/**
 * Sanitizes an internal redirect target from query parameters to prevent open redirects
 * and enforce role-based landing paths after authentication.
 */
export function sanitizeInternalRedirectPath(
  raw: string | null | undefined,
  role?: UserRole | string,
): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Reject protocol-relative, absolute URLs, backslashes, or control characters
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.includes('\\') ||
    /[\u0000-\u001f\u007f]/.test(trimmed) ||
    trimmed.includes('://')
  ) {
    return null;
  }

  const [pathnamePart] = trimmed.split('?');
  const lowerPath = pathnamePart.toLowerCase();

  if (lowerPath === '/acompanhar' || lowerPath === '/entrar-equipe') {
    return null;
  }

  if (lowerPath.startsWith('/painel') && !isStaffRole(role)) {
    return null;
  }

  if (lowerPath === '/' || ALLOWED_PATH_PREFIXES.some((p) => p !== '/' && (lowerPath === p || lowerPath.startsWith(`${p}/`)))) {
    return trimmed;
  }

  return null;
}

/**
 * Reads an optional `?redirect=` query parameter from either the hash route or window search.
 */
export function readRedirectTargetFromLocation(
  hash = typeof window !== 'undefined' ? window.location.hash : '',
  search = typeof window !== 'undefined' ? window.location.search : '',
): string | null {
  try {
    const hashQueryIdx = hash.indexOf('?');
    if (hashQueryIdx >= 0) {
      const hashParams = new URLSearchParams(hash.slice(hashQueryIdx));
      const fromHash = hashParams.get('redirect');
      if (fromHash) return fromHash;
    }
    if (search) {
      const searchParams = new URLSearchParams(search);
      const fromSearch = searchParams.get('redirect');
      if (fromSearch) return fromSearch;
    }
  } catch {
    return null;
  }
  return null;
}

export function resolvePostLoginDestination(
  role: UserRole | string | undefined,
  rawRedirect?: string | null,
): string {
  const safe = sanitizeInternalRedirectPath(rawRedirect, role);
  if (safe) return safe;
  return isStaffRole(role) ? '/painel' : '/portal';
}
