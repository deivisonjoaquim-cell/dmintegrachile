import dns from 'node:dns/promises';
import net from 'node:net';
import {
  deduplicateProspectBatch,
  isCorporateEmailDomain,
  isRealBusinessEmail,
  type RawProspectCandidate,
  type VerifiedProspectCandidate,
} from '../src/utils/b2bProspection.ts';

export interface FreeSearchSourceItem {
  title: string;
  url: string;
}

export interface B2BSearchDiagnostics {
  scannedCount: number;
  websitesEnriched: number;
  pagesScanned: number;
  corporateCount: number;
  sourcesUsed: string[];
  nextPageOffset: number;
}

export interface FreeChileB2BSearchResult {
  leads: VerifiedProspectCandidate[];
  discardedDuplicates: number;
  discardedInvalid: number;
  groundingSources: FreeSearchSourceItem[];
  model: string;
  provider: 'free_chile_web';
  providerLabel: string;
  searchStats: B2BSearchDiagnostics;
}

const REQUEST_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const OSM_UA = 'DMIntegraChile-B2B-Prospection/1.0 (+https://dmintegrachile.vercel.app)';
const MAX_HTML_BYTES = 280_000;

const BLOCKED_DIRECTORY_EMAIL_DOMAINS = new Set([
  'gurusoluciones.com',
  'amarillas.cl',
  'paginasamarillas.cl',
  'yapo.cl',
  'mercadolibre.cl',
  'openstreetmap.org',
  'w3.org',
  'schema.org',
  'google.com',
  'gstatic.com',
  'facebook.com',
  'instagram.com',
  'whatsapp.com',
  'cloudflare.com',
  'sentry.io',
  'wixpress.com',
  'squarespace.com',
  'wordpress.org',
  'wordpress.com',
  'godaddy.com',
]);

// Clearly unrelated retail/industrial sponsored ads that sometimes appear in broad directory results
const GLOBAL_SPONSORED_NOISE_RE =
  /\b(bicielectric|outlet\b|hielos\b|ambulancia|andamios|ferreteria|pizzeria|sushi\b|hamburgues|veterinari|peluqueri|barberi|cerrajeri|vulcaniz|repuestos?\s+auto|lubricentro|lavado\s+de\s+autos|cabanas?\s+turist|hostal\b|motel\b|botilleri|panaderi|carniceri|floreri|funerari|mudanzas?\s+de\s+escombros|gruas?\s+horquilla)\b/i;

function normalizeText(value: string): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function stripAccentsForChileApi(value: string): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function slugifyEs(value: string): string {
  return normalizeText(value)
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function decodeHtmlEntities(raw: string): string {
  return raw
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#64;/g, '@')
    .replace(/&#x40;/gi, '@')
    .replace(/&#46;/g, '.')
    .replace(/&#(\d+);/g, (_m, code) => String.fromCharCode(Number(code) || 32))
    .replace(/\s+/g, ' ')
    .trim();
}

export function isPrivateOrReservedIp(ip: string): boolean {
  const clean = ip.trim().toLowerCase();
  if (!clean) return true;

  if (net.isIPv4(clean)) {
    const parts = clean.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // Multicast / reserved
    return false;
  }

  if (net.isIPv6(clean)) {
    if (
      clean === '::1' ||
      clean === '::' ||
      clean.startsWith('fe80:') ||
      clean.startsWith('fc') ||
      clean.startsWith('fd')
    ) {
      return true;
    }
    if (clean.startsWith('::ffff:')) {
      return isPrivateOrReservedIp(clean.slice('::ffff:'.length));
    }
    return false;
  }

  return true;
}

export async function assertSafePublicHttpUrl(
  rawUrl: string,
  lookupFn: (hostname: string) => Promise<Array<{ address: string }>> = (h) =>
    dns.lookup(h, { all: true }),
): Promise<URL | null> {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (parsed.username || parsed.password) return null;
    if (parsed.port && parsed.port !== '80' && parsed.port !== '443') return null;

    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === 'localhost' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host.endsWith('.localhost')
    ) {
      return null;
    }

    if (net.isIP(host)) {
      return isPrivateOrReservedIp(host) ? null : parsed;
    }

    const records = await lookupFn(host);
    if (!records || records.length === 0) return null;
    for (const rec of records) {
      if (isPrivateOrReservedIp(rec.address)) return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

async function fetchTextWithLimits(
  url: string,
  options: {
    headers?: Record<string, string>;
    timeoutMs?: number;
    maxBytes?: number;
    method?: 'GET' | 'POST';
    body?: string;
    validateSsrf?: boolean;
    fetchFn?: typeof fetch;
    lookupFn?: (hostname: string) => Promise<Array<{ address: string }>>;
  } = {},
): Promise<{ ok: boolean; status: number; finalUrl: string; text: string }> {
  const doFetch = options.fetchFn || fetch;
  const timeoutMs = options.timeoutMs ?? 5500;
  const maxBytes = options.maxBytes ?? MAX_HTML_BYTES;
  let currentUrl = url;

  for (let hop = 0; hop <= 2; hop++) {
    if (options.validateSsrf) {
      const safe = await assertSafePublicHttpUrl(currentUrl, options.lookupFn);
      if (!safe) return { ok: false, status: 0, finalUrl: currentUrl, text: '' };
      currentUrl = safe.toString();
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const resp = await doFetch(currentUrl, {
        method: options.method || 'GET',
        headers: options.headers,
        body: options.body,
        redirect: options.validateSsrf ? 'manual' : 'follow',
        signal: controller.signal,
      });

      if (options.validateSsrf && resp.status >= 300 && resp.status < 400) {
        const location = resp.headers.get('location');
        if (!location) return { ok: false, status: resp.status, finalUrl: currentUrl, text: '' };
        currentUrl = new URL(location, currentUrl).toString();
        continue;
      }

      if (!resp.ok) {
        return { ok: false, status: resp.status, finalUrl: resp.url || currentUrl, text: '' };
      }

      const contentType = (resp.headers.get('content-type') || '').toLowerCase();
      if (
        contentType &&
        !contentType.includes('text/') &&
        !contentType.includes('json') &&
        !contentType.includes('xml') &&
        !contentType.includes('xhtml')
      ) {
        return { ok: false, status: resp.status, finalUrl: resp.url || currentUrl, text: '' };
      }

      const buf = await resp.arrayBuffer();
      const sliced = buf.byteLength > maxBytes ? buf.slice(0, maxBytes) : buf;
      const text = new TextDecoder('utf-8', { fatal: false }).decode(sliced);
      return { ok: true, status: resp.status, finalUrl: resp.url || currentUrl, text };
    } catch {
      return { ok: false, status: 0, finalUrl: currentUrl, text: '' };
    } finally {
      clearTimeout(timer);
    }
  }

  return { ok: false, status: 0, finalUrl: currentUrl, text: '' };
}

export interface NicheProfile {
  amarillasSearchWords: string[];
  amarillasTerms: string[];
  relevanceKeywords: string[];
  osmOffices: string[];
  osmShops: string[];
  osmAmenities: string[];
}

export function resolveNicheProfile(nicho: string): NicheProfile {
  const norm = normalizeText(nicho);

  if (/propiedad|inmobiliari|corredor.*prop|bienes raices|real estate|arriendo/.test(norm)) {
    return {
      amarillasSearchWords: [
        'corredores de propiedades',
        'gestion inmobiliaria',
        'inmobiliarias',
        'propiedades',
      ],
      amarillasTerms: ['corredores-de-propiedades', 'propiedades', 'inmobiliaria'],
      relevanceKeywords: [
        'propiedad',
        'inmobiliari',
        'corredor',
        'corretaje',
        'broker',
        'bienes raices',
        'arriendo',
        'gestion inmobiliaria',
        'real estate',
        'parcela',
        'casa',
        'hogar',
        'terreno',
      ],
      osmOffices: ['estate_agent', 'property_management'],
      osmShops: ['estate_agent'],
      osmAmenities: [],
    };
  }

  if (/contab|tribut|contador|impuest|audit|finanz|spa\b|creacion de empresas/.test(norm)) {
    return {
      amarillasSearchWords: [
        'contadores',
        'contabilidad',
        'asesoria tributaria',
        'auditoria',
        'asesoria contable',
      ],
      amarillasTerms: ['contadores', 'contabilidad', 'asesoria-tributaria'],
      relevanceKeywords: [
        'contab',
        'contador',
        'tribut',
        'auditor',
        'impuest',
        'sii',
        'finanz',
        'asesoria',
        'consultor',
        'pyme',
        'empresa',
      ],
      osmOffices: ['accountant', 'tax_advisor', 'financial'],
      osmShops: [],
      osmAmenities: [],
    };
  }

  if (/reclut|seleccion|rr\.?\s*hh|recursos humanos|talento|headhunt|empleo|outsourcing/.test(norm)) {
    return {
      amarillasSearchWords: [
        'seleccion de personal',
        'recursos humanos',
        'consultoras',
        'outsourcing',
        'asesoria laboral',
      ],
      amarillasTerms: ['seleccion-de-personal', 'recursos-humanos', 'consultoras'],
      relevanceKeywords: [
        'reclut',
        'seleccion',
        'personal',
        'recursos humanos',
        'rrhh',
        'talento',
        'consultor',
        'gestion',
        'outsourcing',
        'laboral',
        'capital humano',
        'hays',
        'manpower',
        'adecco',
        'randstad',
      ],
      osmOffices: ['employment_agency', 'consulting', 'company'],
      osmShops: [],
      osmAmenities: [],
    };
  }

  if (/relocat|movilidad|reubic|expatriad|extranjer|mudanz/.test(norm)) {
    return {
      amarillasSearchWords: [
        'mudanzas internacionales',
        'asesoria empresas',
        'asesoria legal',
        'traductores',
        'corredores de propiedades',
      ],
      amarillasTerms: ['mudanzas-internacionales', 'asesoria-empresas', 'traductores'],
      relevanceKeywords: [
        'relocation',
        'movilidad',
        'mobility',
        'expatriad',
        'extranjer',
        'reubic',
        'mudanza',
        'internacional',
        'asesoria',
        'consultor',
        'propiedad',
        'abogad',
        'traduc',
      ],
      osmOffices: ['consulting', 'company', 'travel_agency', 'estate_agent'],
      osmShops: [],
      osmAmenities: [],
    };
  }

  if (/segur|isapre|salud|poliza|viaje/.test(norm) && !/clinica|medic|dental|odont/.test(norm)) {
    return {
      amarillasSearchWords: [
        'corredores de seguros',
        'seguros',
        'isapres',
        'seguros generales',
      ],
      amarillasTerms: ['corredores-de-seguros', 'seguros', 'isapres'],
      relevanceKeywords: [
        'segur',
        'poliza',
        'corredor',
        'broker',
        'isapre',
        'salud',
        'asegurad',
        'prevision',
        'vida',
        'asistencia',
      ],
      osmOffices: ['insurance'],
      osmShops: [],
      osmAmenities: [],
    };
  }

  if (/abogad|jurid|legal|estudio|litig/.test(norm)) {
    return {
      amarillasSearchWords: ['abogados', 'estudios juridicos', 'asesoria legal', 'notarias'],
      amarillasTerms: ['abogados', 'estudios-juridicos', 'asesoria-legal'],
      relevanceKeywords: [
        'abogad',
        'jurid',
        'legal',
        'ley',
        'notari',
        'estudio',
        'litig',
        'defensa',
        'derecho',
        'asociados',
        'cia',
      ],
      osmOffices: ['lawyer', 'notary'],
      osmShops: [],
      osmAmenities: [],
    };
  }

  if (/traduc|interpre|notari|apostil/.test(norm)) {
    return {
      amarillasSearchWords: ['traductores', 'traducciones', 'notarias'],
      amarillasTerms: ['traductores', 'traducciones', 'notarias'],
      relevanceKeywords: ['traduc', 'interpre', 'idioma', 'notari', 'documento', 'oficial'],
      osmOffices: ['notary', 'consulting'],
      osmShops: [],
      osmAmenities: [],
    };
  }

  if (/colegio|educac|escuela|idioma|universid|academia/.test(norm)) {
    return {
      amarillasSearchWords: ['institutos de idiomas', 'colegios', 'escuelas de idiomas', 'educacion'],
      amarillasTerms: ['institutos-de-idiomas', 'colegios', 'escuelas-de-idiomas'],
      relevanceKeywords: [
        'colegio',
        'escuela',
        'educac',
        'instituto',
        'idioma',
        'academia',
        'bilingue',
        'ingles',
        'espanol',
      ],
      osmOffices: ['educational_institution'],
      osmShops: [],
      osmAmenities: ['language_school', 'school'],
    };
  }

  if (/turism|viaje|hotel|hospitalidad|agencia/.test(norm)) {
    return {
      amarillasSearchWords: ['agencias de viajes', 'turismo', 'operadores turisticos'],
      amarillasTerms: ['agencias-de-viajes', 'turismo'],
      relevanceKeywords: ['turism', 'viaje', 'travel', 'tour', 'agencia', 'expedic', 'hotel'],
      osmOffices: ['travel_agency'],
      osmShops: ['travel_agency'],
      osmAmenities: [],
    };
  }

  if (/arquitect|construc|ingenieri|obras/.test(norm)) {
    return {
      amarillasSearchWords: ['arquitectos', 'constructoras', 'ingenieria y construccion'],
      amarillasTerms: ['arquitectos', 'constructoras'],
      relevanceKeywords: ['arquitect', 'construc', 'ingenier', 'proyect', 'edific', 'obra'],
      osmOffices: ['architect', 'construction_company', 'engineer'],
      osmShops: [],
      osmAmenities: [],
    };
  }

  if (/clinica|medic|dental|odontolog|salud privada/.test(norm)) {
    return {
      amarillasSearchWords: ['clinicas', 'centros medicos', 'clinicas dentales'],
      amarillasTerms: ['clinicas', 'centros-medicos', 'clinicas-dentales'],
      relevanceKeywords: ['clinic', 'medic', 'dental', 'odont', 'salud', 'doctor', 'especialid'],
      osmOffices: ['therapist'],
      osmShops: [],
      osmAmenities: ['clinic', 'dentist', 'doctors'],
    };
  }

  if (/cambio|divisa|remesa|banco/.test(norm)) {
    return {
      amarillasSearchWords: ['casas de cambio', 'cambio de moneda', 'servicios financieros'],
      amarillasTerms: ['casas-de-cambio', 'cambio-de-moneda'],
      relevanceKeywords: ['cambio', 'divisa', 'moneda', 'remesa', 'financier'],
      osmOffices: ['financial'],
      osmShops: ['money_lender'],
      osmAmenities: ['bureau_de_change'],
    };
  }

  const cleanWords = stripAccentsForChileApi(nicho);
  const baseSlug = slugifyEs(nicho).split('-').slice(0, 3).join('-') || 'servicios';
  const words = normalizeText(nicho)
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4);

  return {
    amarillasSearchWords: [cleanWords || 'servicios profesionales', words[0] || 'consultoras'].filter(Boolean),
    amarillasTerms: [baseSlug],
    relevanceKeywords: words.length > 0 ? words : [baseSlug],
    osmOffices: ['company', 'consulting'],
    osmShops: [],
    osmAmenities: [],
  };
}

export function extractTargetCitiesFromRegion(regiao: string): string[] {
  const raw = String(regiao || '').trim();
  if (!raw) return ['Santiago'];

  const normRaw = normalizeText(raw);
  if (normRaw.includes('todo o chile') || normRaw.includes('todo chile') || normRaw === 'chile') {
    return ['Santiago', 'Viña del Mar', 'Concepción', 'Puerto Varas', 'Temuco', 'Antofagasta'];
  }

  const cities: string[] = [];
  const pushUnique = (val: string) => {
    const clean = val.trim();
    if (!clean) return;
    const norm = normalizeText(clean);
    if (
      !norm ||
      norm === 'chile' ||
      norm === 'region' ||
      norm === 'metropolitana' ||
      norm === 'principais cidades'
    ) {
      return;
    }
    if (!cities.some((c) => normalizeText(c) === norm)) {
      cities.push(clean);
    }
  };

  // Extract parenthesized city lists first, e.g. "Región de La Araucanía (Villarrica / Pucón / Temuco)"
  const parenMatches = Array.from(raw.matchAll(/\(([^)]+)\)/g));
  for (const match of parenMatches) {
    for (const part of match[1].split(/[\/,;]+/)) {
      pushUnique(part);
    }
  }

  // Extract segments outside parentheses
  const outside = raw.replace(/\([^)]*\)/g, ' ');
  for (const part of outside.split(/[\/,;–-]+/)) {
    const cleaned = part.replace(/^regi[oó]n\s+(?:de\s+(?:la\s+|los\s+|del\s+)?)?/i, '').trim();
    pushUnique(cleaned);
  }

  // Known Chilean region -> major cities helper
  if (normRaw.includes('araucania')) {
    pushUnique('Villarrica');
    pushUnique('Pucón');
    pushUnique('Temuco');
  } else if (normRaw.includes('los lagos')) {
    pushUnique('Puerto Varas');
    pushUnique('Puerto Montt');
    pushUnique('Osorno');
    pushUnique('Castro');
  } else if (normRaw.includes('valparaiso') || normRaw.includes('vina')) {
    pushUnique('Viña del Mar');
    pushUnique('Valparaíso');
    pushUnique('Concón');
    pushUnique('Quilpué');
  } else if (normRaw.includes('metropolitana') || normRaw.includes('santiago')) {
    pushUnique('Santiago');
    pushUnique('Las Condes');
    pushUnique('Providencia');
    pushUnique('Vitacura');
    pushUnique('Ñuñoa');
  } else if (normRaw.includes('biobio') || normRaw.includes('concepcion')) {
    pushUnique('Concepción');
    pushUnique('San Pedro de la Paz');
    pushUnique('Talcahuano');
    pushUnique('Los Ángeles');
  } else if (normRaw.includes('coquimbo') || normRaw.includes('serena')) {
    pushUnique('La Serena');
    pushUnique('Coquimbo');
    pushUnique('Ovalle');
  } else if (normRaw.includes('los rios') || normRaw.includes('valdivia')) {
    pushUnique('Valdivia');
    pushUnique('La Unión');
  } else if (normRaw.includes('antofagasta') || normRaw.includes('calama')) {
    pushUnique('Antofagasta');
    pushUnique('Calama');
  } else if (normRaw.includes('tarapaca') || normRaw.includes('iquique')) {
    pushUnique('Iquique');
    pushUnique('Alto Hospicio');
  } else if (normRaw.includes('higgins') || normRaw.includes('rancagua')) {
    pushUnique('Rancagua');
    pushUnique('Machalí');
    pushUnique('San Fernando');
  } else if (normRaw.includes('maule') || normRaw.includes('talca') || normRaw.includes('curico')) {
    pushUnique('Talca');
    pushUnique('Curicó');
    pushUnique('Linares');
  } else if (normRaw.includes('magallanes') || normRaw.includes('punta arenas')) {
    pushUnique('Punta Arenas');
    pushUnique('Puerto Natales');
  }

  return cities.length > 0 ? cities.slice(0, 6) : ['Santiago'];
}

function isInChileGeo(geo?: { latitude?: unknown; longitude?: unknown }): boolean | null {
  if (!geo) return null;
  const lat = Number(geo.latitude);
  const lon = Number(geo.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || (lat === 0 && lon === 0)) return null;
  // Continental Chile + Chiloé + Magallanes latitude/longitude envelope
  return lat <= -17.3 && lat >= -56.6 && lon <= -66.2 && lon >= -76.2;
}

export function isAllowedPublicEmail(email: string): boolean {
  const clean = email.trim().toLowerCase();
  if (!isRealBusinessEmail(clean)) return false;
  const domain = clean.split('@')[1] || '';
  if (BLOCKED_DIRECTORY_EMAIL_DOMAINS.has(domain)) return false;
  for (const blocked of BLOCKED_DIRECTORY_EMAIL_DOMAINS) {
    if (domain.endsWith(`.${blocked}`)) return false;
  }
  if (/\.(png|jpg|jpeg|gif|svg|webp|css|js|woff|woff2|ttf|pdf|ico)$/i.test(clean)) return false;
  // Catch common typos in directory data like @gamail.com, @hotmai.com, @gnail.com
  if (/^(gamail|gamil|gmial|gnail|hotmai|hotmal|outlok)\./i.test(domain)) return false;
  return true;
}

export function pickBestBusinessEmail(
  emails: string[],
  preferredHost?: string,
  corporateOnly = false,
): string | null {
  const valid = Array.from(
    new Set(
      emails
        .map((e) => String(e || '').trim().toLowerCase())
        .filter((e) => isAllowedPublicEmail(e)),
    ),
  );
  if (valid.length === 0) return null;

  const filtered = corporateOnly ? valid.filter((e) => isCorporateEmailDomain(e)) : valid;
  if (filtered.length === 0) return null;

  const hostNorm = (preferredHost || '').replace(/^www\./i, '').toLowerCase();
  const scored = filtered.map((email) => {
    const [local, domain] = email.split('@');
    let score = 0;
    if (isCorporateEmailDomain(email)) score += 30;
    if (domain.endsWith('.cl')) score += 10;
    if (hostNorm && (domain === hostNorm || domain.endsWith(`.${hostNorm}`) || hostNorm.endsWith(`.${domain}`))) {
      score += 40;
    }
    if (/^(contacto|info|ventas|hola|comercial|gerencia|alianzas|administracion|recepcion)$/i.test(local)) {
      score += 8;
    }
    return { email, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored[0]?.email || null;
}

export function extractPublicEmailsFromHtml(html: string): string[] {
  if (!html) return [];
  const found: string[] = [];
  const seen = new Set<string>();

  const push = (raw: string) => {
    const clean = decodeHtmlEntities(raw)
      .replace(/^mailto:/i, '')
      .split('?')[0]
      .replace(/[),;:.]+$/, '')
      .trim()
      .toLowerCase();
    if (!clean || seen.has(clean)) return;
    if (!isAllowedPublicEmail(clean)) return;
    seen.add(clean);
    found.push(clean);
  };

  // 1. Prioritize explicit mailto: links first
  for (const m of html.matchAll(/href\s*=\s*["']mailto:([^"'?#\s]+)["']/gi)) {
    push(m[1]);
  }

  // 2. Scan visible text (strip script/style blocks to avoid bundler/tracker noise)
  const visible = decodeHtmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' '),
  );
  for (const m of visible.matchAll(/[a-zA-Z0-9._%+-]{2,}@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,10}/g)) {
    push(m[0]);
  }

  // 3. Catch simple obfuscated contact patterns like "contacto [at] empresa.cl" or "contacto(arroba)empresa.cl"
  for (const m of visible.matchAll(
    /([a-zA-Z0-9._%+-]{2,})\s*(?:\[at\]|\(at\)|\[arroba\]|\(arroba\))\s*([a-zA-Z0-9.-]+\.[a-zA-Z]{2,10})/gi,
  )) {
    push(`${m[1]}@${m[2]}`);
  }

  return found;
}

export function discoverContactUrlsFromHtml(html: string, baseUrl: URL): string[] {
  if (!html) return [];
  const candidates: string[] = [];
  const seen = new Set<string>();

  const push = (rawHref: string) => {
    try {
      const resolved = new URL(rawHref, baseUrl);
      if (resolved.origin !== baseUrl.origin) return;
      if (resolved.pathname === baseUrl.pathname || resolved.pathname === '/') return;
      const key = `${resolved.origin}${resolved.pathname}`.replace(/\/+$/, '');
      if (seen.has(key)) return;
      seen.add(key);
      candidates.push(resolved.toString());
    } catch {
      // ignore invalid href
    }
  };

  for (const m of html.matchAll(/<a[^>]+href\s*=\s*["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const href = (m[1] || '').trim();
    const label = decodeHtmlEntities((m[2] || '').replace(/<[^>]+>/g, ' '));
    const combined = normalizeText(`${href} ${label}`);
    if (/(contact|contacten|escrib|nosotros|quienes-somos|equipo|ubicacion|sucursal)/.test(combined)) {
      push(href);
      if (candidates.length >= 3) break;
    }
  }

  // Standard Chilean contact paths fallback
  for (const path of ['/contacto', '/contact', '/contactenos', '/nosotros']) {
    if (candidates.length >= 4) break;
    push(path);
  }

  return candidates.slice(0, 3);
}

export interface ParsedAmarillasListing {
  name: string;
  address: string;
  email: string;
  fichaUrl: string;
  websiteUrl?: string;
  description: string;
  inChile: boolean | null;
}

export function parseAmarillasLocalBusinessJsonLd(html: string): ParsedAmarillasListing[] {
  const results: ParsedAmarillasListing[] = [];
  const regex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null) {
    const raw = (match[1] || '').trim();
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const items = Array.isArray(parsed) ? parsed : [parsed];
      for (const item of items) {
        if (!item || typeof item !== 'object') continue;
        const obj = item as Record<string, unknown>;
        const typeVal = String(obj['@type'] || '');
        if (!/LocalBusiness|Organization|ProfessionalService|RealEstateAgent/i.test(typeVal)) {
          continue;
        }
        const name = decodeHtmlEntities(String(obj.name || '')).slice(0, 180);
        if (name.length < 2) continue;

        let address = '';
        if (typeof obj.address === 'string') {
          address = decodeHtmlEntities(obj.address);
        } else if (obj.address && typeof obj.address === 'object') {
          const a = obj.address as Record<string, unknown>;
          address = decodeHtmlEntities(
            [a.addressLocality, a.addressRegion]
              .filter((x) => typeof x === 'string' && x.trim())
              .join(', '),
          );
        }

        const emailRaw =
          typeof obj.email === 'string'
            ? obj.email.replace(/^mailto:/i, '').trim().toLowerCase()
            : '';
        const fichaUrl =
          typeof obj.url === 'string' && /^https?:\/\//i.test(obj.url) ? obj.url.trim() : '';
        const description = decodeHtmlEntities(String(obj.description || '')).slice(0, 300);
        const geo =
          obj.geo && typeof obj.geo === 'object'
            ? (obj.geo as { latitude?: unknown; longitude?: unknown })
            : undefined;

        results.push({
          name,
          address,
          email: emailRaw,
          fichaUrl,
          description,
          inChile: isInChileGeo(geo),
        });
      }
    } catch {
      // Skip malformed JSON-LD blocks
    }
  }
  return results;
}

interface RawAmarillasApiItem {
  id?: string | number;
  name?: string;
  infoEmpresa?: string;
  slogan?: string;
  infoLine?: string;
  infoUrl?: string;
  emails?: string[];
  contactMap?: {
    WEB?: string[];
    INSTAGRAM?: string[];
    FACEBOOK?: string[];
  };
  mainAddress?: {
    localityToShow?: string;
    localityForSEO?: string;
    localidad?: string;
    addressLocality?: string;
    latitude?: string | number;
    longitude?: string | number;
    emails?: string[];
    contactMap?: {
      WEB?: string[];
      INSTAGRAM?: string[];
      FACEBOOK?: string[];
    };
  };
}

function normalizeWebsiteCandidate(raw?: string): string {
  const clean = String(raw || '').trim();
  if (!clean) return '';
  if (/^https?:\/\//i.test(clean)) return clean;
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(clean)) return `https://${clean}`;
  return '';
}

export function parseAmarillasApiResults(
  payload: unknown,
  corporateOnly = false,
): { total: number; listings: ParsedAmarillasListing[] } {
  if (!payload || typeof payload !== 'object') return { total: 0, listings: [] };
  const obj = payload as { total?: unknown; results?: unknown };
  const total = Number(obj.total) || 0;
  const rawResults = Array.isArray(obj.results) ? (obj.results as RawAmarillasApiItem[]) : [];

  const listings: ParsedAmarillasListing[] = [];
  for (const item of rawResults) {
    if (!item || typeof item !== 'object') continue;
    const name = decodeHtmlEntities(String(item.name || '')).slice(0, 180);
    if (name.length < 2) continue;

    const addr = item.mainAddress;
    const address = decodeHtmlEntities(
      String(
        addr?.localityToShow ||
          addr?.localityForSEO ||
          addr?.localidad ||
          (addr?.addressLocality || '').replace(/\|/g, ' - '),
      ),
    ).slice(0, 140);

    const webRaw =
      item.contactMap?.WEB?.[0] ||
      addr?.contactMap?.WEB?.[0] ||
      '';
    const websiteUrl = normalizeWebsiteCandidate(webRaw);
    const socialUrl = normalizeWebsiteCandidate(
      item.contactMap?.INSTAGRAM?.[0] ||
        addr?.contactMap?.INSTAGRAM?.[0] ||
        item.contactMap?.FACEBOOK?.[0] ||
        '',
    );

    let hostForPreference = '';
    if (websiteUrl) {
      try {
        hostForPreference = new URL(websiteUrl).hostname;
      } catch {
        hostForPreference = '';
      }
    }

    const emailPool = [
      ...(Array.isArray(item.emails) ? item.emails : []),
      ...(Array.isArray(addr?.emails) ? addr.emails : []),
    ];
    const bestEmail = pickBestBusinessEmail(emailPool, hostForPreference, corporateOnly) || '';

    const rawInfoUrl = String(item.infoUrl || '').trim();
    const fichaUrl = rawInfoUrl
      ? rawInfoUrl.startsWith('http')
        ? rawInfoUrl
        : `https://www.amarillas.cl${rawInfoUrl.startsWith('/') ? '' : '/'}${rawInfoUrl}`
      : websiteUrl || socialUrl || '';

    const description = decodeHtmlEntities(
      [item.infoEmpresa, item.slogan, item.infoLine].filter(Boolean).join(' · '),
    ).slice(0, 300);

    listings.push({
      name,
      address,
      email: bestEmail,
      fichaUrl,
      websiteUrl: websiteUrl || undefined,
      description,
      inChile: isInChileGeo(
        addr ? { latitude: addr.latitude, longitude: addr.longitude } : undefined,
      ),
    });
  }

  return { total, listings };
}

function scoreCandidateRelevance(
  item: { name: string; description: string; address: string; email: string; websiteUrl?: string },
  nicheProfile: NicheProfile,
  targetCities: string[],
): { nicheMatched: boolean; regionMatched: boolean; noisy: boolean; score: number } {
  const haystack = normalizeText(
    `${item.name} ${item.description} ${item.email.split('@')[1] || ''} ${item.websiteUrl || ''}`,
  );
  const addrNorm = normalizeText(item.address);

  const nicheHits = nicheProfile.relevanceKeywords.filter((kw) =>
    haystack.includes(normalizeText(kw)),
  ).length;
  const regionMatched = targetCities.some((city) => {
    const normCity = normalizeText(city);
    return normCity.length >= 3 && (addrNorm.includes(normCity) || haystack.includes(normCity));
  });

  const nicheMatched = nicheHits > 0;
  const noisy = !nicheMatched && GLOBAL_SPONSORED_NOISE_RE.test(haystack);

  const isCorp = item.email ? isCorporateEmailDomain(item.email) : Boolean(item.websiteUrl);
  const domain = item.email ? item.email.split('@')[1] || '' : '';
  let score = Math.min(32, nicheHits * 12) + (regionMatched ? 42 : 0);
  if (isCorp) score += 18;
  if (domain.endsWith('.cl')) score += 6;
  if (item.websiteUrl) score += 5;
  return { nicheMatched, regionMatched, noisy, score };
}

export async function extractEmailFromCompanyWebsite(
  websiteUrl: string,
  options: {
    corporateOnly?: boolean;
    fetchFn?: typeof fetch;
    lookupFn?: (h: string) => Promise<Array<{ address: string }>>;
  } = {},
): Promise<{ email: string; verifiedUrl: string } | null> {
  const normalizedUrl = normalizeWebsiteCandidate(websiteUrl);
  if (!normalizedUrl) return null;
  const safeBase = await assertSafePublicHttpUrl(normalizedUrl, options.lookupFn);
  if (!safeBase) return null;

  const homeRes = await fetchTextWithLimits(safeBase.toString(), {
    headers: { 'User-Agent': REQUEST_UA, 'Accept-Language': 'es-CL,es;q=0.9' },
    timeoutMs: 3600,
    validateSsrf: true,
    fetchFn: options.fetchFn,
    lookupFn: options.lookupFn,
  });

  if (!homeRes.ok || !homeRes.text) return null;

  const homeEmails = extractPublicEmailsFromHtml(homeRes.text);
  const bestHome = pickBestBusinessEmail(homeEmails, safeBase.hostname, options.corporateOnly);
  if (bestHome) {
    return { email: bestHome, verifiedUrl: homeRes.finalUrl };
  }

  // Discover real contact links from homepage HTML + standard Chilean contact routes
  const contactUrls = discoverContactUrlsFromHtml(homeRes.text, safeBase);
  for (const contactUrl of contactUrls) {
    const contactRes = await fetchTextWithLimits(contactUrl, {
      headers: { 'User-Agent': REQUEST_UA, 'Accept-Language': 'es-CL,es;q=0.9' },
      timeoutMs: 3200,
      validateSsrf: true,
      fetchFn: options.fetchFn,
      lookupFn: options.lookupFn,
    });
    if (contactRes.ok && contactRes.text) {
      const contactEmails = extractPublicEmailsFromHtml(contactRes.text);
      const bestContact = pickBestBusinessEmail(
        contactEmails,
        safeBase.hostname,
        options.corporateOnly,
      );
      if (bestContact) {
        return { email: bestContact, verifiedUrl: contactRes.finalUrl };
      }
    }
  }

  return null;
}

interface WebsiteEnrichTarget {
  name: string;
  cityLabel: string;
  websiteUrl: string;
  fichaUrl: string;
  score: number;
}

async function discoverFromAmarillasApi(params: {
  regiao: string;
  nicho: string;
  quantidade: number;
  targetCities: string[];
  nicheProfile: NicheProfile;
  existingEmailsSet: Set<string>;
  corporateOnly: boolean;
  searchMode: 'fast' | 'deep';
  pageOffset: number;
  fetchFn?: typeof fetch;
}): Promise<{
  candidates: Array<RawProspectCandidate & { _score: number }>;
  websiteTargets: WebsiteEnrichTarget[];
  sources: FreeSearchSourceItem[];
  scannedCount: number;
  pagesScanned: number;
  hadApiSuccess: boolean;
}> {
  const candidates: Array<RawProspectCandidate & { _score: number }> = [];
  const websiteTargets: WebsiteEnrichTarget[] = [];
  const sources: FreeSearchSourceItem[] = [];
  const seenEmail = new Set<string>();
  const seenWebsite = new Set<string>();
  const seenQueryKey = new Set<string>();

  let scannedCount = 0;
  let pagesScanned = 0;
  let hadApiSuccess = false;

  const pageSize = 30;
  const maxPagesPerTerm = params.searchMode === 'deep' ? 3 : 2;
  const searchWords = params.nicheProfile.amarillasSearchWords.slice(
    0,
    params.searchMode === 'deep' ? 4 : 3,
  );
  const citiesForApi = params.targetCities
    .slice(0, params.searchMode === 'deep' ? 4 : 3)
    .map((c) => ({ display: c, api: stripAccentsForChileApi(c) }))
    .filter((c) => c.api.length >= 2);

  interface ApiTask {
    searchWord: string;
    locationWord: string;
    locationDisplay: string;
    page: number;
    isBroadFallback: boolean;
  }

  const runBatch = async (tasks: ApiTask[]): Promise<Array<{ task: ApiTask; total: number }>> => {
    const dedupTasks = tasks.filter((t) => {
      const key = `${t.searchWord}|${t.locationWord}|${t.page}`;
      if (seenQueryKey.has(key)) return false;
      seenQueryKey.add(key);
      return true;
    });
    if (dedupTasks.length === 0) return [];

    const results = await Promise.all(
      dedupTasks.map(async (task) => {
        const url = `https://www.amarillas.cl/api/advertisements?searchWord=${encodeURIComponent(
          task.searchWord,
        )}&locationWord=${encodeURIComponent(task.locationWord)}&page=${task.page}&size=${pageSize}`;

        const res = await fetchTextWithLimits(url, {
          headers: {
            'User-Agent': REQUEST_UA,
            Accept: 'application/json',
            'Accept-Language': 'es-CL,es;q=0.9',
            Referer: 'https://www.amarillas.cl/',
          },
          timeoutMs: 5500,
          maxBytes: 420_000,
          fetchFn: params.fetchFn,
        });

        if (!res.ok || !res.text || !res.text.trim().startsWith('{')) {
          return { task, total: 0, listings: [] as ParsedAmarillasListing[], ok: false };
        }
        try {
          const parsed = parseAmarillasApiResults(JSON.parse(res.text), params.corporateOnly);
          return { task, total: parsed.total, listings: parsed.listings, ok: true };
        } catch {
          return { task, total: 0, listings: [] as ParsedAmarillasListing[], ok: false };
        }
      }),
    );

    const paginatable: Array<{ task: ApiTask; total: number }> = [];

    for (const entry of results) {
      if (!entry.ok) continue;
      hadApiSuccess = true;
      pagesScanned += 1;
      scannedCount += entry.listings.length;

      if (entry.listings.length > 0) {
        const slug = slugifyEs(
          entry.task.locationWord
            ? `${entry.task.searchWord} ${entry.task.locationWord}`
            : entry.task.searchWord,
        );
        sources.push({
          title: `Amarillas.cl · ${entry.task.searchWord}${
            entry.task.locationDisplay ? ` (${entry.task.locationDisplay})` : ' (Chile)'
          }${entry.task.page > 0 ? ` · p.${entry.task.page + 1}` : ''}`,
          url: `https://www.amarillas.cl/buscar/q/${slug}/`,
        });
      }

      if (entry.total > (entry.task.page + 1) * pageSize) {
        paginatable.push({ task: entry.task, total: entry.total });
      }

      for (const item of entry.listings) {
        if (item.inChile === false) continue;

        const rel = scoreCandidateRelevance(item, params.nicheProfile, params.targetCities);
        if (rel.noisy) continue;

        // Broad national searches must match niche keywords; targeted city+niche searches accept clean records too
        if (entry.task.isBroadFallback && !rel.nicheMatched) continue;
        if (!rel.nicheMatched && !rel.regionMatched && entry.task.locationWord) continue;

        const cityLabel = item.address
          ? item.address.toLowerCase().includes('chile')
            ? item.address
            : `${item.address}, Chile`
          : entry.task.locationDisplay
            ? `${entry.task.locationDisplay}, Chile`
            : params.regiao;

        if (item.email && isAllowedPublicEmail(item.email)) {
          if (params.existingEmailsSet.has(item.email) || seenEmail.has(item.email)) continue;
          if (params.corporateOnly && !isCorporateEmailDomain(item.email)) continue;

          seenEmail.add(item.email);
          candidates.push({
            empresa: item.name,
            responsavel: 'Equipo Directivo',
            regiao: cityLabel,
            nicho: params.nicho,
            email: item.email,
            siteOuRede: item.websiteUrl || item.fichaUrl || 'https://www.amarillas.cl/',
            fonteVerificada: item.fichaUrl || item.websiteUrl || 'https://www.amarillas.cl/',
            _score: rel.score + (entry.task.isBroadFallback ? 0 : 12),
          });
        } else if (item.websiteUrl) {
          const siteKey = item.websiteUrl.toLowerCase().replace(/\/+$/, '');
          if (!seenWebsite.has(siteKey) && websiteTargets.length < 18) {
            seenWebsite.add(siteKey);
            websiteTargets.push({
              name: item.name,
              cityLabel,
              websiteUrl: item.websiteUrl,
              fichaUrl: item.fichaUrl || item.websiteUrl,
              score: rel.score,
            });
          }
        }
      }
    }

    return paginatable;
  };

  // Wave 1: Primary niche synonyms across target cities starting at pageOffset
  const wave1: ApiTask[] = [];
  for (const city of citiesForApi.slice(0, 3)) {
    for (const sw of searchWords.slice(0, 2)) {
      wave1.push({
        searchWord: sw,
        locationWord: city.api,
        locationDisplay: city.display,
        page: params.pageOffset,
        isBroadFallback: false,
      });
    }
  }
  const moreFromWave1 = await runBatch(wave1.slice(0, 6));

  // Wave 2: Auto-paginate deeper pages + secondary synonyms + extra cities when still below target
  if (candidates.length < params.quantidade) {
    const wave2: ApiTask[] = [];
    for (let step = 1; step < maxPagesPerTerm; step++) {
      for (const p of moreFromWave1) {
        if (p.total > (p.task.page + step) * pageSize) {
          wave2.push({ ...p.task, page: p.task.page + step });
        }
      }
    }
    // Add remaining niche synonyms & cities
    for (const sw of searchWords.slice(2)) {
      for (const city of citiesForApi.slice(0, 2)) {
        wave2.push({
          searchWord: sw,
          locationWord: city.api,
          locationDisplay: city.display,
          page: params.pageOffset,
          isBroadFallback: false,
        });
      }
    }
    if (citiesForApi[3]) {
      wave2.push({
        searchWord: searchWords[0],
        locationWord: citiesForApi[3].api,
        locationDisplay: citiesForApi[3].display,
        page: params.pageOffset,
        isBroadFallback: false,
      });
    }
    await runBatch(wave2.slice(0, 6));
  }

  // Wave 3: Broad Chile-wide niche fallback (paginated) if regional city pool is still small
  if (candidates.length < params.quantidade) {
    const wave3: ApiTask[] = [];
    for (const sw of searchWords.slice(0, 2)) {
      wave3.push({
        searchWord: sw,
        locationWord: '',
        locationDisplay: '',
        page: params.pageOffset,
        isBroadFallback: true,
      });
      wave3.push({
        searchWord: sw,
        locationWord: '',
        locationDisplay: '',
        page: params.pageOffset + 1,
        isBroadFallback: true,
      });
    }
    await runBatch(wave3.slice(0, 4));
  }

  return { candidates, websiteTargets, sources, scannedCount, pagesScanned, hadApiSuccess };
}

async function discoverFromAmarillasHtmlFallback(params: {
  regiao: string;
  nicho: string;
  targetCities: string[];
  nicheProfile: NicheProfile;
  existingEmailsSet: Set<string>;
  corporateOnly: boolean;
  fetchFn?: typeof fetch;
}): Promise<{
  candidates: Array<RawProspectCandidate & { _score: number }>;
  sources: FreeSearchSourceItem[];
  scannedCount: number;
}> {
  const slugs: string[] = [];
  const pushSlug = (s: string) => {
    const clean = slugifyEs(s);
    if (clean && !slugs.includes(clean)) slugs.push(clean);
  };

  for (const city of params.targetCities.slice(0, 3)) {
    for (const term of params.nicheProfile.amarillasTerms.slice(0, 2)) {
      pushSlug(`${term}-${city}`);
    }
  }
  pushSlug(`${params.nicheProfile.amarillasTerms[0]}-chile`);
  pushSlug(params.nicheProfile.amarillasTerms[0]);

  const urls = slugs.slice(0, 6).map((s) => `https://www.amarillas.cl/buscar/q/${s}/`);
  const sources: FreeSearchSourceItem[] = [];
  const seenKey = new Set<string>();
  const candidates: Array<RawProspectCandidate & { _score: number }> = [];
  let scannedCount = 0;

  const responses = await Promise.all(
    urls.map(async (url) => {
      const res = await fetchTextWithLimits(url, {
        headers: {
          'User-Agent': REQUEST_UA,
          'Accept-Language': 'es-CL,es;q=0.9',
        },
        timeoutMs: 5500,
        fetchFn: params.fetchFn,
      });
      return { url, res };
    }),
  );

  for (const { url, res } of responses) {
    if (!res.ok || !res.text) continue;
    const listings = parseAmarillasLocalBusinessJsonLd(res.text);
    scannedCount += listings.length;
    if (listings.length > 0) {
      sources.push({
        title: `Amarillas.cl · ${
          url.split('/q/')[1]?.replace(/\/$/, '').replace(/-/g, ' ') || params.nicho
        }`,
        url,
      });
    }

    for (const item of listings) {
      if (item.inChile === false) continue;
      if (!item.email || !isAllowedPublicEmail(item.email)) continue;
      if (params.existingEmailsSet.has(item.email)) continue;
      if (params.corporateOnly && !isCorporateEmailDomain(item.email)) continue;

      const rel = scoreCandidateRelevance(item, params.nicheProfile, params.targetCities);
      if (!rel.nicheMatched || rel.noisy) continue;

      if (seenKey.has(item.email)) continue;
      seenKey.add(item.email);

      const cityLabel = item.address ? `${item.address}, Chile` : params.regiao;
      candidates.push({
        empresa: item.name,
        responsavel: 'Equipo Directivo',
        regiao: cityLabel,
        nicho: params.nicho,
        email: item.email,
        siteOuRede: item.fichaUrl || url,
        fonteVerificada: item.fichaUrl || url,
        _score: rel.score,
      });
    }
  }

  return { candidates, sources, scannedCount };
}

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

async function discoverFromOpenStreetMap(params: {
  regiao: string;
  nicho: string;
  targetCities: string[];
  nicheProfile: NicheProfile;
  existingEmailsSet: Set<string>;
  needed: number;
  corporateOnly: boolean;
  fetchFn?: typeof fetch;
  lookupFn?: (h: string) => Promise<Array<{ address: string }>>;
}): Promise<{
  candidates: Array<RawProspectCandidate & { _score: number }>;
  sources: FreeSearchSourceItem[];
  scannedCount: number;
  websitesEnriched: number;
}> {
  const candidates: Array<RawProspectCandidate & { _score: number }> = [];
  const sources: FreeSearchSourceItem[] = [];
  let scannedCount = 0;
  let websitesEnriched = 0;
  if (params.needed <= 0) return { candidates, sources, scannedCount, websitesEnriched };

  const primaryCity = params.targetCities[0] || 'Santiago';
  const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=cl&limit=1&q=${encodeURIComponent(
    `${primaryCity}, Chile`,
  )}`;
  const nomRes = await fetchTextWithLimits(nomUrl, {
    headers: { 'User-Agent': OSM_UA, 'Accept-Language': 'es-CL,es;q=0.9' },
    timeoutMs: 4200,
    fetchFn: params.fetchFn,
  });

  let bbox: [number, number, number, number] | null = null;
  if (nomRes.ok && nomRes.text) {
    try {
      const parsed = JSON.parse(nomRes.text) as Array<{ boundingbox?: string[] }>;
      const bb = parsed[0]?.boundingbox;
      if (Array.isArray(bb) && bb.length === 4) {
        const [south, north, west, east] = bb.map(Number);
        if ([south, north, west, east].every(Number.isFinite)) {
          const latMid = (south + north) / 2;
          const lonMid = (west + east) / 2;
          const halfLat = Math.min(0.35, Math.max(0.08, (north - south) / 2));
          const halfLon = Math.min(0.35, Math.max(0.08, (east - west) / 2));
          bbox = [latMid - halfLat, lonMid - halfLon, latMid + halfLat, lonMid + halfLon];
        }
      }
    } catch {
      bbox = null;
    }
  }

  if (!bbox) return { candidates, sources, scannedCount, websitesEnriched };

  const bbStr = bbox.map((n) => n.toFixed(4)).join(',');
  const clauses: string[] = [];
  if (params.nicheProfile.osmOffices.length > 0) {
    const officePat = params.nicheProfile.osmOffices.join('|');
    clauses.push(`node["office"~"${officePat}"]["name"](${bbStr});`);
    clauses.push(`way["office"~"${officePat}"]["name"](${bbStr});`);
  }
  if (params.nicheProfile.osmShops.length > 0) {
    const shopPat = params.nicheProfile.osmShops.join('|');
    clauses.push(`node["shop"~"${shopPat}"]["name"](${bbStr});`);
    clauses.push(`way["shop"~"${shopPat}"]["name"](${bbStr});`);
  }
  if (params.nicheProfile.osmAmenities.length > 0) {
    const amPat = params.nicheProfile.osmAmenities.join('|');
    clauses.push(`node["amenity"~"${amPat}"]["name"](${bbStr});`);
    clauses.push(`way["amenity"~"${amPat}"]["name"](${bbStr});`);
  }
  if (clauses.length === 0) {
    clauses.push(`node["office"="company"]["name"](${bbStr});`);
  }

  const overpassQuery = `[out:json][timeout:7];(${clauses.join('')});out center tags 40;`;

  let elements: Array<{ id?: number; tags?: Record<string, string> }> = [];
  for (const endpoint of OVERPASS_ENDPOINTS) {
    const res = await fetchTextWithLimits(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': OSM_UA,
      },
      body: `data=${encodeURIComponent(overpassQuery)}`,
      timeoutMs: 6000,
      fetchFn: params.fetchFn,
    });
    if (!res.ok || !res.text || !res.text.trim().startsWith('{')) continue;
    try {
      const json = JSON.parse(res.text) as {
        elements?: Array<{ id?: number; tags?: Record<string, string> }>;
      };
      if (Array.isArray(json.elements) && json.elements.length > 0) {
        elements = json.elements;
        sources.push({
          title: `OpenStreetMap · ${primaryCity}, Chile`,
          url: `https://www.openstreetmap.org/search?query=${encodeURIComponent(`${primaryCity}, Chile`)}`,
        });
        break;
      }
    } catch {
      // Try next mirror
    }
  }

  if (elements.length === 0) return { candidates, sources, scannedCount, websitesEnriched };
  scannedCount += elements.length;

  const withWebsiteOnly: Array<{ name: string; city: string; website: string }> = [];

  for (const el of elements) {
    const tags = el.tags || {};
    const name = String(tags.name || '').trim().slice(0, 180);
    if (name.length < 2) continue;

    const city = String(tags['addr:city'] || primaryCity).trim();
    const website = normalizeWebsiteCandidate(tags.website || tags['contact:website'] || '');
    const directEmail = String(tags.email || tags['contact:email'] || '').trim().toLowerCase();

    if (
      directEmail &&
      isAllowedPublicEmail(directEmail) &&
      !params.existingEmailsSet.has(directEmail) &&
      (!params.corporateOnly || isCorporateEmailDomain(directEmail))
    ) {
      candidates.push({
        empresa: name,
        responsavel: 'Equipo Directivo',
        regiao: `${city}, Chile`,
        nicho: params.nicho,
        email: directEmail,
        siteOuRede: website || `https://www.openstreetmap.org/node/${el.id || ''}`,
        fonteVerificada: website || `https://www.openstreetmap.org/node/${el.id || ''}`,
        _score: isCorporateEmailDomain(directEmail) ? 46 : 28,
      });
    } else if (website && withWebsiteOnly.length < 10) {
      withWebsiteOnly.push({ name, city, website });
    }
  }

  if (candidates.length < params.needed && withWebsiteOnly.length > 0) {
    const scraped = await Promise.all(
      withWebsiteOnly.slice(0, 8).map(async (entry) => {
        const found = await extractEmailFromCompanyWebsite(entry.website, {
          corporateOnly: params.corporateOnly,
          fetchFn: params.fetchFn,
          lookupFn: params.lookupFn,
        });
        return found ? { ...entry, ...found } : null;
      }),
    );

    for (const item of scraped) {
      if (!item || params.existingEmailsSet.has(item.email)) continue;
      websitesEnriched += 1;
      candidates.push({
        empresa: item.name,
        responsavel: 'Equipo Directivo',
        regiao: `${item.city}, Chile`,
        nicho: params.nicho,
        email: item.email,
        siteOuRede: item.website,
        fonteVerificada: item.verifiedUrl,
        _score: isCorporateEmailDomain(item.email) ? 50 : 32,
      });
      sources.push({
        title: item.name,
        url: item.verifiedUrl,
      });
    }
  }

  return { candidates, sources, scannedCount, websitesEnriched };
}

export async function searchVerifiedChileB2BLeadsFree(params: {
  regiao: string;
  nicho: string;
  quantidade: number;
  existingEmails: string[];
  corporateOnly?: boolean;
  searchMode?: 'fast' | 'deep';
  pageOffset?: number;
  fetchFn?: typeof fetch;
  lookupFn?: (hostname: string) => Promise<Array<{ address: string }>>;
}): Promise<FreeChileB2BSearchResult> {
  const regiao = params.regiao.trim().slice(0, 140);
  const nicho = params.nicho.trim().slice(0, 120);
  const quantidade = Math.min(25, Math.max(1, Math.round(params.quantidade || 8)));
  const corporateOnly = Boolean(params.corporateOnly);
  const searchMode: 'fast' | 'deep' = params.searchMode === 'deep' ? 'deep' : 'fast';
  const pageOffset = Math.max(0, Math.min(15, Math.floor(Number(params.pageOffset) || 0)));

  if (regiao.length < 2 || nicho.length < 2) {
    throw new Error('Informe uma região/cidade no Chile e um nicho válidos para a busca.');
  }

  const existingEmailsSet = new Set(
    params.existingEmails.map((e) => e.trim().toLowerCase()).filter(Boolean),
  );
  const targetCities = extractTargetCitiesFromRegion(regiao);
  const nicheProfile = resolveNicheProfile(nicho);

  const combined: Array<RawProspectCandidate & { _score: number }> = [];
  const sources: FreeSearchSourceItem[] = [];
  const sourcesUsed = new Set<string>();
  let scannedCount = 0;
  let pagesScanned = 0;
  let websitesEnriched = 0;

  // Stage 1: Paginated Amarillas.cl JSON API (fast, structured, accent-safe, multi-page)
  const apiRes = await discoverFromAmarillasApi({
    regiao,
    nicho,
    quantidade,
    targetCities,
    nicheProfile,
    existingEmailsSet,
    corporateOnly,
    searchMode,
    pageOffset,
    fetchFn: params.fetchFn,
  });

  combined.push(...apiRes.candidates);
  sources.push(...apiRes.sources);
  scannedCount += apiRes.scannedCount;
  pagesScanned += apiRes.pagesScanned;
  if (apiRes.candidates.length > 0 || apiRes.hadApiSuccess) {
    sourcesUsed.add('Amarillas.cl API');
  }

  // Stage 2: Enrich official company websites from Amarillas listings that didn't expose email directly
  if (combined.length < quantidade && apiRes.websiteTargets.length > 0) {
    const enrichLimit = searchMode === 'deep' ? 12 : 6;
    const targets = [...apiRes.websiteTargets]
      .sort((a, b) => b.score - a.score)
      .slice(0, enrichLimit);

    const enriched = await Promise.all(
      targets.map(async (target) => {
        const found = await extractEmailFromCompanyWebsite(target.websiteUrl, {
          corporateOnly,
          fetchFn: params.fetchFn,
          lookupFn: params.lookupFn,
        });
        return found ? { ...target, ...found } : null;
      }),
    );

    const seenNow = new Set(combined.map((c) => String(c.email || '').toLowerCase()));
    for (const item of enriched) {
      if (!item || existingEmailsSet.has(item.email) || seenNow.has(item.email)) continue;
      seenNow.add(item.email);
      websitesEnriched += 1;
      sourcesUsed.add('Sites Oficiais (.cl)');
      combined.push({
        empresa: item.name,
        responsavel: 'Equipo Directivo',
        regiao: item.cityLabel,
        nicho,
        email: item.email,
        siteOuRede: item.websiteUrl,
        fonteVerificada: item.verifiedUrl,
        _score: item.score + (isCorporateEmailDomain(item.email) ? 24 : 8),
      });
      sources.push({
        title: `${item.name} (Site Oficial)`,
        url: item.verifiedUrl,
      });
    }
  }

  // Stage 3: Amarillas SSR HTML fallback (if API returned no results or is blocked)
  if (combined.length < quantidade && (!apiRes.hadApiSuccess || combined.length === 0)) {
    const htmlRes = await discoverFromAmarillasHtmlFallback({
      regiao,
      nicho,
      targetCities,
      nicheProfile,
      existingEmailsSet,
      corporateOnly,
      fetchFn: params.fetchFn,
    });
    if (htmlRes.candidates.length > 0) {
      sourcesUsed.add('Amarillas.cl Web');
    }
    combined.push(...htmlRes.candidates);
    sources.push(...htmlRes.sources);
    scannedCount += htmlRes.scannedCount;
  }

  // Stage 4: OpenStreetMap Overpass (office + shop + amenity tags + website email extraction)
  if (combined.length < quantidade) {
    const osmRes = await discoverFromOpenStreetMap({
      regiao,
      nicho,
      targetCities,
      nicheProfile,
      existingEmailsSet,
      needed: quantidade - combined.length,
      corporateOnly,
      fetchFn: params.fetchFn,
      lookupFn: params.lookupFn,
    });
    if (osmRes.candidates.length > 0) {
      sourcesUsed.add('OpenStreetMap');
    }
    combined.push(...osmRes.candidates);
    sources.push(...osmRes.sources);
    scannedCount += osmRes.scannedCount;
    websitesEnriched += osmRes.websitesEnriched;
  }

  // Sort by highest region + niche + corporate domain relevance score first
  combined.sort((a, b) => b._score - a._score);

  const deduped = deduplicateProspectBatch(
    combined,
    params.existingEmails,
    { regiao, nicho },
    quantidade,
  );

  // Deduplicate source links
  const uniqueSources: FreeSearchSourceItem[] = [];
  const seenUrls = new Set<string>();
  for (const s of sources) {
    if (!s.url || seenUrls.has(s.url)) continue;
    seenUrls.add(s.url);
    uniqueSources.push(s);
    if (uniqueSources.length >= 16) break;
  }

  const corporateCount = deduped.accepted.filter((l) => isCorporateEmailDomain(l.email)).length;
  const usedList = Array.from(sourcesUsed);

  return {
    leads: deduped.accepted,
    discardedDuplicates: deduped.discardedDuplicates,
    discardedInvalid: deduped.discardedInvalid,
    groundingSources: uniqueSources,
    model: 'free-chile-web-v2',
    provider: 'free_chile_web',
    providerLabel:
      usedList.length > 0
        ? `Motor Chile Multi-Fonte (${usedList.join(' + ')})`
        : 'Motor Chile Multi-Fonte (Amarillas.cl + Sites Oficiais + OpenStreetMap)',
    searchStats: {
      scannedCount,
      websitesEnriched,
      pagesScanned,
      corporateCount,
      sourcesUsed: usedList,
      nextPageOffset: pageOffset + Math.max(1, searchMode === 'deep' ? 2 : 1),
    },
  };
}
