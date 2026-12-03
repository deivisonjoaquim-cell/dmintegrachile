export type FetchLike = (
  input: string | URL,
  init?: RequestInit,
) => Promise<Response>;

export interface SermigSourceCheckInput {
  id: string;
  titulo: string;
  url: string;
}

export type SermigSourceCheckStatus =
  | 'online'
  | 'redirect'
  | 'degraded'
  | 'unreachable'
  | 'invalid_url';

export interface SermigSourceCheckResult {
  id: string;
  titulo: string;
  url: string;
  status: SermigSourceCheckStatus;
  httpStatus?: number;
  resolvedUrl?: string;
  pageTitle?: string;
  lastModified?: string;
  latencyMs: number;
  detail: string;
  checkedAt: string;
}

export interface SermigBatchCheckSummary {
  total: number;
  online: number;
  redirect: number;
  degraded: number;
  unreachable: number;
  invalidUrl: number;
}

export interface SermigBatchCheckResponse {
  checkedAt: string;
  verificationMode: 'server_http' | 'browser_fallback';
  summary: SermigBatchCheckSummary;
  results: SermigSourceCheckResult[];
}

export const MAX_SERMIG_BATCH_SOURCES = 25;
const MAX_REDIRECT_HOPS = 3;

function isPrivateOrDisallowedHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;

  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.lan') ||
    host === 'metadata.google.internal' ||
    host === 'metadata'
  ) {
    return true;
  }

  // Block raw IPv6 addresses (loopback ::1, link-local fe80::, ULA fc00::/fd00::, IPv4-mapped)
  if (host.includes(':')) {
    return true;
  }

  // Block raw IPv4 literals (loopback 127/8, RFC1918, link-local 169.254/16, CGNAT 100.64/10, 0/8)
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || /^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) {
    return true;
  }

  // Require at least a public domain with a dot (e.g., serviciomigraciones.cl, bcn.cl)
  if (!host.includes('.')) {
    return true;
  }

  return false;
}

export function validateOfficialLegalUrl(rawUrl: string): { ok: true; url: URL } | { ok: false; reason: string } {
  const clean = (rawUrl || '').trim();
  if (!clean) {
    return { ok: false, reason: 'URL oficial ausente.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(clean);
  } catch {
    return { ok: false, reason: 'URL oficial malformada.' };
  }

  if (parsed.protocol !== 'https:') {
    return { ok: false, reason: 'Somente URLs oficiais com protocolo https:// são permitidas.' };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, reason: 'Credenciais incorporadas na URL não são permitidas.' };
  }

  if (parsed.port && parsed.port !== '443') {
    return { ok: false, reason: 'Somente a porta HTTPS padrão (443) é permitida.' };
  }

  if (isPrivateOrDisallowedHost(parsed.hostname)) {
    return { ok: false, reason: 'Destino bloqueado: apenas domínios públicos externos são permitidos.' };
  }

  return { ok: true, url: parsed };
}

function extractHtmlTitle(html: string): string | undefined {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!match?.[1]) return undefined;
  return match[1].replace(/\s+/g, ' ').trim().slice(0, 140) || undefined;
}

export async function checkOfficialLegalSourceUrl(
  source: SermigSourceCheckInput,
  options?: { timeoutMs?: number; fetchFn?: FetchLike },
): Promise<SermigSourceCheckResult> {
  const started = Date.now();
  const checkedAt = new Date().toISOString();
  const cleanUrl = (source.url || '').trim();

  const initialValidation = validateOfficialLegalUrl(cleanUrl);
  if (!initialValidation.ok) {
    return {
      id: source.id,
      titulo: source.titulo,
      url: cleanUrl,
      status: 'invalid_url',
      latencyMs: Date.now() - started,
      detail: initialValidation.reason,
      checkedAt,
    };
  }

  const fetchImpl: FetchLike = options?.fetchFn || globalThis.fetch;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options?.timeoutMs ?? 6000);

  try {
    let currentUrl = initialValidation.url.toString();
    let redirected = false;
    let resp: Response | null = null;

    for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop++) {
      resp = await fetchImpl(currentUrl, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'DM-Integra-Chile-LegalMonitor/1.0 (+https://serviciomigraciones.cl)',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
      });

      const isRedirectStatus =
        resp.status === 301 ||
        resp.status === 302 ||
        resp.status === 303 ||
        resp.status === 307 ||
        resp.status === 308;

      if (!isRedirectStatus) {
        break;
      }

      const locationHeader = resp.headers.get('location');
      if (!locationHeader || hop === MAX_REDIRECT_HOPS) {
        break;
      }

      let nextUrlStr: string;
      try {
        nextUrlStr = new URL(locationHeader, currentUrl).toString();
      } catch {
        return {
          id: source.id,
          titulo: source.titulo,
          url: cleanUrl,
          status: 'invalid_url',
          latencyMs: Date.now() - started,
          detail: 'Redirecionamento com endereço inválido bloqueado.',
          checkedAt,
        };
      }

      const hopValidation = validateOfficialLegalUrl(nextUrlStr);
      if (!hopValidation.ok) {
        return {
          id: source.id,
          titulo: source.titulo,
          url: cleanUrl,
          status: 'invalid_url',
          latencyMs: Date.now() - started,
          detail: `Redirecionamento bloqueado por segurança: ${hopValidation.reason}`,
          checkedAt,
        };
      }

      currentUrl = hopValidation.url.toString();
      redirected = true;
    }

    if (!resp) {
      throw new Error('Sem resposta HTTP do portal oficial.');
    }

    const latencyMs = Date.now() - started;
    const resolvedUrl = resp.url || currentUrl;
    const lastModified = resp.headers.get('last-modified') || undefined;
    const contentType = resp.headers.get('content-type') || '';

    let pageTitle: string | undefined;
    if (resp.ok && contentType.includes('text/html')) {
      try {
        const text = (await resp.text()).slice(0, 16000);
        pageTitle = extractHtmlTitle(text);
      } catch {
        // ignore body read error
      }
    }

    if (resp.status >= 200 && resp.status < 300) {
      const hasRedirected = redirected || (resolvedUrl !== cleanUrl && resp.redirected);
      return {
        id: source.id,
        titulo: source.titulo,
        url: cleanUrl,
        status: hasRedirected ? 'redirect' : 'online',
        httpStatus: resp.status,
        resolvedUrl,
        pageTitle,
        lastModified,
        latencyMs,
        detail: hasRedirected
          ? `Respondendo com redirecionamento para ${resolvedUrl}.`
          : `Portal oficial acessível (HTTP ${resp.status}).`,
        checkedAt,
      };
    }

    if (resp.status === 403 || resp.status === 429 || resp.status === 503) {
      return {
        id: source.id,
        titulo: source.titulo,
        url: cleanUrl,
        status: 'degraded',
        httpStatus: resp.status,
        resolvedUrl,
        lastModified,
        latencyMs,
        detail: `HTTP ${resp.status} (firewall/WAF governamental — abra o link manualmente no navegador).`,
        checkedAt,
      };
    }

    return {
      id: source.id,
      titulo: source.titulo,
      url: cleanUrl,
      status: 'unreachable',
      httpStatus: resp.status,
      resolvedUrl,
      latencyMs,
      detail: `Portal respondeu com HTTP ${resp.status}.`,
      checkedAt,
    };
  } catch (err) {
    const latencyMs = Date.now() - started;
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      id: source.id,
      titulo: source.titulo,
      url: cleanUrl,
      status: isAbort ? 'degraded' : 'unreachable',
      latencyMs,
      detail: isAbort
        ? 'Tempo limite excedido ao consultar o portal oficial (possível firewall/latência).'
        : err instanceof Error
          ? `Falha de conexão com o portal oficial (${err.message.slice(0, 120)}).`
          : 'Falha de conexão com o portal oficial.',
      checkedAt,
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function runBatchOfficialLegalCheck(
  sources: SermigSourceCheckInput[],
  options?: { timeoutMs?: number; fetchFn?: FetchLike },
): Promise<SermigBatchCheckResponse> {
  const checkedAt = new Date().toISOString();
  const boundedSources = sources.slice(0, MAX_SERMIG_BATCH_SOURCES);
  const results = await Promise.all(
    boundedSources.map((src) => checkOfficialLegalSourceUrl(src, options)),
  );

  const summary: SermigBatchCheckSummary = {
    total: results.length,
    online: results.filter((r) => r.status === 'online').length,
    redirect: results.filter((r) => r.status === 'redirect').length,
    degraded: results.filter((r) => r.status === 'degraded').length,
    unreachable: results.filter((r) => r.status === 'unreachable').length,
    invalidUrl: results.filter((r) => r.status === 'invalid_url').length,
  };

  return {
    checkedAt,
    verificationMode: 'server_http',
    summary,
    results,
  };
}
