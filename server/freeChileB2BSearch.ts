import dns from 'node:dns/promises';
import net from 'node:net';
import {
  deduplicateProspectBatch,
  isRealBusinessEmail,
  type RawProspectCandidate,
  type VerifiedProspectCandidate,
} from '../src/utils/b2bProspection.ts';

export interface FreeSearchSourceItem {
  title: string;
  url: string;
}

export interface FreeChileB2BSearchResult {
  leads: VerifiedProspectCandidate[];
  discardedDuplicates: number;
  discardedInvalid: number;
  groundingSources: FreeSearchSourceItem[];
  model: string;
  provider: 'free_chile_web';
  providerLabel: string;
}

const REQUEST_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const OSM_UA = 'DMIntegraChile-B2B-Prospection/1.0 (+https://dmintegrachile.vercel.app)';
const MAX_HTML_BYTES = 260_000;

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
]);

function normalizeText(value: string): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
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
    if (clean === '::1' || clean === '::' || clean.startsWith('fe80:') || clean.startsWith('fc') || clean.startsWith('fd')) {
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

interface NicheProfile {
  amarillasTerms: string[];
  relevanceKeywords: string[];
  osmOffices: string[];
  osmShops: string[];
}

export function resolveNicheProfile(nicho: string): NicheProfile {
  const norm = normalizeText(nicho);

  if (/propiedad|inmobiliari|corredor.*prop|bienes raices|real estate/.test(norm)) {
    return {
      amarillasTerms: ['propiedades', 'corredora-de-propiedades', 'inmobiliaria'],
      relevanceKeywords: [
        'propiedad',
        'inmobiliari',
        'corredor',
        'broker',
        'bienes raices',
        'arriendo',
        'gestion inmobiliaria',
        'real estate',
        'parcela',
      ],
      osmOffices: ['estate_agent', 'property_management'],
      osmShops: ['estate_agent'],
    };
  }

  if (/contab|tribut|contador|impuest|audit|finanz/.test(norm)) {
    return {
      amarillasTerms: ['contadores', 'contabilidad', 'asesoria-tributaria'],
      relevanceKeywords: ['contab', 'contador', 'tribut', 'auditor', 'impuest', 'sii', 'finanz', 'asesoria'],
      osmOffices: ['accountant', 'tax_advisor', 'financial'],
      osmShops: [],
    };
  }

  if (/relocat|movilidad|reubic|expatriad|mudanz/.test(norm)) {
    return {
      amarillasTerms: ['relocation', 'mudanzas-internacionales', 'asesoria-migratoria'],
      relevanceKeywords: ['relocation', 'movilidad', 'mobility', 'expatriad', 'reubic', 'mudanza', 'internacional'],
      osmOffices: ['consulting', 'company', 'travel_agency'],
      osmShops: [],
    };
  }

  if (/segur|isapre|salud/.test(norm)) {
    return {
      amarillasTerms: ['corredores-de-seguros', 'seguros'],
      relevanceKeywords: ['segur', 'poliza', 'corredor', 'isapre', 'salud', 'asegurad'],
      osmOffices: ['insurance'],
      osmShops: [],
    };
  }

  if (/abogad|jurid|legal|notari|estudio/.test(norm)) {
    return {
      amarillasTerms: ['abogados', 'estudio-juridico'],
      relevanceKeywords: ['abogad', 'jurid', 'legal', 'ley', 'notari', 'estudio', 'litig'],
      osmOffices: ['lawyer', 'notary'],
      osmShops: [],
    };
  }

  if (/colegio|educac|escuela|idioma|universid/.test(norm)) {
    return {
      amarillasTerms: ['colegios', 'institutos-de-idiomas'],
      relevanceKeywords: ['colegio', 'escuela', 'educac', 'instituto', 'idioma', 'academia', 'bilingue'],
      osmOffices: ['educational_institution'],
      osmShops: [],
    };
  }

  if (/cambio|divisa|remesa|banco/.test(norm)) {
    return {
      amarillasTerms: ['casas-de-cambio', 'cambio-de-moneda'],
      relevanceKeywords: ['cambio', 'divisa', 'moneda', 'remesa', 'financier'],
      osmOffices: ['financial'],
      osmShops: ['money_lender'],
    };
  }

  const baseSlug = slugifyEs(nicho).split('-').slice(0, 3).join('-') || 'servicios';
  const words = normalizeText(nicho)
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4);

  return {
    amarillasTerms: [baseSlug],
    relevanceKeywords: words.length > 0 ? words : [baseSlug],
    osmOffices: ['company', 'consulting'],
    osmShops: [],
  };
}

export function extractTargetCitiesFromRegion(regiao: string): string[] {
  const raw = String(regiao || '').trim();
  if (!raw) return ['santiago'];

  const cities: string[] = [];
  const pushUnique = (val: string) => {
    const clean = val.trim();
    if (!clean) return;
    const norm = normalizeText(clean);
    if (!norm || norm === 'chile' || norm === 'region' || norm === 'metropolitana') return;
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
    const cleaned = part.replace(/^regi[oó]n\s+(?:de\s+(?:la\s+|los\s+)?)?/i, '').trim();
    pushUnique(cleaned);
  }

  // Known Chilean region -> major cities helper
  const normRaw = normalizeText(raw);
  if (normRaw.includes('araucania')) {
    pushUnique('Villarrica');
    pushUnique('Pucón');
    pushUnique('Temuco');
  } else if (normRaw.includes('los lagos')) {
    pushUnique('Puerto Varas');
    pushUnique('Puerto Montt');
    pushUnique('Osorno');
  } else if (normRaw.includes('valparaiso')) {
    pushUnique('Viña del Mar');
    pushUnique('Valparaíso');
    pushUnique('Concón');
  } else if (normRaw.includes('metropolitana') || normRaw.includes('santiago')) {
    pushUnique('Santiago');
    pushUnique('Las Condes');
    pushUnique('Providencia');
  } else if (normRaw.includes('biobio') || normRaw.includes('concepcion')) {
    pushUnique('Concepción');
  } else if (normRaw.includes('coquimbo') || normRaw.includes('serena')) {
    pushUnique('La Serena');
    pushUnique('Coquimbo');
  } else if (normRaw.includes('los rios') || normRaw.includes('valdivia')) {
    pushUnique('Valdivia');
  }

  return cities.length > 0 ? cities.slice(0, 4) : ['Santiago'];
}

function isInChileGeo(geo?: { latitude?: unknown; longitude?: unknown }): boolean | null {
  if (!geo) return null;
  const lat = Number(geo.latitude);
  const lon = Number(geo.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  // Continental Chile + Chiloé + Magallanes latitude/longitude envelope
  return lat <= -17.3 && lat >= -56.6 && lon <= -66.2 && lon >= -76.2;
}

function isAllowedPublicEmail(email: string): boolean {
  const clean = email.trim().toLowerCase();
  if (!isRealBusinessEmail(clean)) return false;
  const domain = clean.split('@')[1] || '';
  if (BLOCKED_DIRECTORY_EMAIL_DOMAINS.has(domain)) return false;
  for (const blocked of BLOCKED_DIRECTORY_EMAIL_DOMAINS) {
    if (domain.endsWith(`.${blocked}`)) return false;
  }
  if (/\.(png|jpg|jpeg|gif|svg|webp|css|js)$/i.test(clean)) return false;
  return true;
}

export function extractPublicEmailsFromHtml(html: string): string[] {
  if (!html) return [];
  const found: string[] = [];
  const seen = new Set<string>();

  const push = (raw: string) => {
    const clean = decodeHtmlEntities(raw).replace(/^mailto:/i, '').split('?')[0].trim().toLowerCase();
    if (!clean || seen.has(clean)) return;
    if (!isAllowedPublicEmail(clean)) return;
    seen.add(clean);
    found.push(clean);
  };

  // Prioritize explicit mailto: links first
  for (const m of html.matchAll(/href\s*=\s*["']mailto:([^"'?#\s]+)["']/gi)) {
    push(m[1]);
  }

  // Then scan visible text (strip script/style blocks to avoid bundler/tracker noise)
  const visible = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ');
  for (const m of visible.matchAll(/[a-zA-Z0-9._%+-]{2,}@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,10}/g)) {
    push(m[0]);
  }

  return found;
}

export interface ParsedAmarillasListing {
  name: string;
  address: string;
  email: string;
  fichaUrl: string;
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
            [a.addressLocality, a.addressRegion].filter((x) => typeof x === 'string' && x.trim()).join(', '),
          );
        }

        const emailRaw = typeof obj.email === 'string' ? obj.email.replace(/^mailto:/i, '').trim().toLowerCase() : '';
        const fichaUrl = typeof obj.url === 'string' && /^https?:\/\//i.test(obj.url) ? obj.url.trim() : '';
        const description = decodeHtmlEntities(String(obj.description || '')).slice(0, 300);
        const geo = obj.geo && typeof obj.geo === 'object' ? (obj.geo as { latitude?: unknown; longitude?: unknown }) : undefined;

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

function scoreCandidateRelevance(
  item: { name: string; description: string; address: string; email: string },
  nicheProfile: NicheProfile,
  targetCities: string[],
): { nicheMatched: boolean; regionMatched: boolean; score: number } {
  const haystack = normalizeText(`${item.name} ${item.description} ${item.email.split('@')[1] || ''}`);
  const addrNorm = normalizeText(item.address);

  const nicheHits = nicheProfile.relevanceKeywords.filter((kw) => haystack.includes(normalizeText(kw))).length;
  const regionMatched = targetCities.some((city) => {
    const normCity = normalizeText(city);
    return normCity.length >= 3 && (addrNorm.includes(normCity) || haystack.includes(normCity));
  });

  const nicheMatched = nicheHits > 0;
  const domain = item.email.split('@')[1] || '';
  const isWebmail = /^(gmail|hotmail|outlook|live|yahoo)\./i.test(domain);
  let score = Math.min(20, nicheHits * 8) + (regionMatched ? 40 : 0);
  if (!isWebmail) score += 8;
  if (domain.endsWith('.cl')) score += 4;
  return { nicheMatched, regionMatched, score };
}

async function discoverFromAmarillas(params: {
  regiao: string;
  nicho: string;
  targetCities: string[];
  nicheProfile: NicheProfile;
  existingEmailsSet: Set<string>;
  fetchFn?: typeof fetch;
}): Promise<{ candidates: Array<RawProspectCandidate & { _score: number }>; sources: FreeSearchSourceItem[] }> {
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
  // Broad Chile niche query as backup if small city has few indexed listings
  pushSlug(`${params.nicheProfile.amarillasTerms[0]}-chile`);
  pushSlug(params.nicheProfile.amarillasTerms[0]);

  const urls = slugs.slice(0, 6).map((s) => `https://www.amarillas.cl/buscar/q/${s}/`);
  const sources: FreeSearchSourceItem[] = [];
  const seenKey = new Set<string>();
  const candidates: Array<RawProspectCandidate & { _score: number }> = [];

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
    if (listings.length > 0) {
      sources.push({
        title: `Amarillas.cl · ${url.split('/q/')[1]?.replace(/\/$/, '').replace(/-/g, ' ') || params.nicho}`,
        url,
      });
    }

    for (const item of listings) {
      // Strictly reject non-Chilean coordinates
      if (item.inChile === false) continue;
      if (!item.email || !isAllowedPublicEmail(item.email)) continue;
      if (params.existingEmailsSet.has(item.email)) continue;

      const rel = scoreCandidateRelevance(item, params.nicheProfile, params.targetCities);
      // Require niche match to avoid unrelated sponsored listings
      if (!rel.nicheMatched) continue;

      const dedupeKey = `${item.email}`;
      if (seenKey.has(dedupeKey)) continue;
      seenKey.add(dedupeKey);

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

  return { candidates, sources };
}

async function extractEmailFromCompanyWebsite(
  websiteUrl: string,
  options: { fetchFn?: typeof fetch; lookupFn?: (h: string) => Promise<Array<{ address: string }>> } = {},
): Promise<{ email: string; verifiedUrl: string } | null> {
  const normalizedUrl = /^https?:\/\//i.test(websiteUrl) ? websiteUrl.trim() : `https://${websiteUrl.trim()}`;
  const safeBase = await assertSafePublicHttpUrl(normalizedUrl, options.lookupFn);
  if (!safeBase) return null;

  const homeRes = await fetchTextWithLimits(safeBase.toString(), {
    headers: { 'User-Agent': REQUEST_UA, 'Accept-Language': 'es-CL,es;q=0.9' },
    timeoutMs: 3800,
    validateSsrf: true,
    fetchFn: options.fetchFn,
    lookupFn: options.lookupFn,
  });

  if (homeRes.ok && homeRes.text) {
    const homeEmails = extractPublicEmailsFromHtml(homeRes.text);
    if (homeEmails.length > 0) {
      return { email: homeEmails[0], verifiedUrl: homeRes.finalUrl };
    }

    // Try /contacto if homepage had no email
    try {
      const contactUrl = new URL('/contacto', safeBase.origin).toString();
      const contactRes = await fetchTextWithLimits(contactUrl, {
        headers: { 'User-Agent': REQUEST_UA, 'Accept-Language': 'es-CL,es;q=0.9' },
        timeoutMs: 3500,
        validateSsrf: true,
        fetchFn: options.fetchFn,
        lookupFn: options.lookupFn,
      });
      if (contactRes.ok && contactRes.text) {
        const contactEmails = extractPublicEmailsFromHtml(contactRes.text);
        if (contactEmails.length > 0) {
          return { email: contactEmails[0], verifiedUrl: contactRes.finalUrl };
        }
      }
    } catch {
      // Ignore invalid contact URL
    }
  }

  return null;
}

const OVERPASS_ENDPOINTS = [
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass-api.de/api/interpreter',
];

async function discoverFromOpenStreetMap(params: {
  regiao: string;
  nicho: string;
  targetCities: string[];
  nicheProfile: NicheProfile;
  existingEmailsSet: Set<string>;
  needed: number;
  fetchFn?: typeof fetch;
  lookupFn?: (h: string) => Promise<Array<{ address: string }>>;
}): Promise<{ candidates: Array<RawProspectCandidate & { _score: number }>; sources: FreeSearchSourceItem[] }> {
  const candidates: Array<RawProspectCandidate & { _score: number }> = [];
  const sources: FreeSearchSourceItem[] = [];
  if (params.needed <= 0) return { candidates, sources };

  const primaryCity = params.targetCities[0] || 'Santiago';
  const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=cl&limit=1&q=${encodeURIComponent(
    `${primaryCity}, Chile`,
  )}`;
  const nomRes = await fetchTextWithLimits(nomUrl, {
    headers: { 'User-Agent': OSM_UA, 'Accept-Language': 'es-CL,es;q=0.9' },
    timeoutMs: 4500,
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
          // Clamp bbox size to avoid huge slow Overpass queries
          const latMid = (south + north) / 2;
          const lonMid = (west + east) / 2;
          const halfLat = Math.min(0.45, Math.max(0.08, (north - south) / 2));
          const halfLon = Math.min(0.45, Math.max(0.08, (east - west) / 2));
          bbox = [latMid - halfLat, lonMid - halfLon, latMid + halfLat, lonMid + halfLon];
        }
      }
    } catch {
      bbox = null;
    }
  }

  if (!bbox) return { candidates, sources };

  const officePattern = params.nicheProfile.osmOffices.join('|') || 'company';
  const bbStr = bbox.map((n) => n.toFixed(4)).join(',');
  const overpassQuery = `[out:json][timeout:8];(node["office"~"${officePattern}"]["name"](${bbStr});way["office"~"${officePattern}"]["name"](${bbStr}););out center tags 24;`;

  let elements: Array<{ id?: number; tags?: Record<string, string> }> = [];
  for (const endpoint of OVERPASS_ENDPOINTS) {
    const res = await fetchTextWithLimits(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': OSM_UA,
      },
      body: `data=${encodeURIComponent(overpassQuery)}`,
      timeoutMs: 6500,
      fetchFn: params.fetchFn,
    });
    if (!res.ok || !res.text || !res.text.trim().startsWith('{')) continue;
    try {
      const json = JSON.parse(res.text) as { elements?: Array<{ id?: number; tags?: Record<string, string> }> };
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

  if (elements.length === 0) return { candidates, sources };

  const withWebsiteOnly: Array<{ name: string; city: string; website: string }> = [];

  for (const el of elements) {
    const tags = el.tags || {};
    const name = String(tags.name || '').trim().slice(0, 180);
    if (name.length < 2) continue;

    const city = String(tags['addr:city'] || primaryCity).trim();
    const website = String(tags.website || tags['contact:website'] || '').trim();
    const directEmail = String(tags.email || tags['contact:email'] || '').trim().toLowerCase();

    if (directEmail && isAllowedPublicEmail(directEmail) && !params.existingEmailsSet.has(directEmail)) {
      candidates.push({
        empresa: name,
        responsavel: 'Equipo Directivo',
        regiao: `${city}, Chile`,
        nicho: params.nicho,
        email: directEmail,
        siteOuRede: website || `https://www.openstreetmap.org/node/${el.id || ''}`,
        fonteVerificada: website || `https://www.openstreetmap.org/node/${el.id || ''}`,
        _score: 28,
      });
    } else if (website && withWebsiteOnly.length < 6) {
      withWebsiteOnly.push({ name, city, website });
    }
  }

  // Safely check up to 5 real company websites in parallel for published public emails
  if (candidates.length < params.needed && withWebsiteOnly.length > 0) {
    const scraped = await Promise.all(
      withWebsiteOnly.slice(0, 5).map(async (entry) => {
        const found = await extractEmailFromCompanyWebsite(entry.website, {
          fetchFn: params.fetchFn,
          lookupFn: params.lookupFn,
        });
        return found ? { ...entry, ...found } : null;
      }),
    );

    for (const item of scraped) {
      if (!item || params.existingEmailsSet.has(item.email)) continue;
      candidates.push({
        empresa: item.name,
        responsavel: 'Equipo Directivo',
        regiao: `${item.city}, Chile`,
        nicho: params.nicho,
        email: item.email,
        siteOuRede: item.website,
        fonteVerificada: item.verifiedUrl,
        _score: 30,
      });
      sources.push({
        title: item.name,
        url: item.verifiedUrl,
      });
    }
  }

  return { candidates, sources };
}

export async function searchVerifiedChileB2BLeadsFree(params: {
  regiao: string;
  nicho: string;
  quantidade: number;
  existingEmails: string[];
  fetchFn?: typeof fetch;
  lookupFn?: (hostname: string) => Promise<Array<{ address: string }>>;
}): Promise<FreeChileB2BSearchResult> {
  const regiao = params.regiao.trim().slice(0, 140);
  const nicho = params.nicho.trim().slice(0, 120);
  const quantidade = Math.min(12, Math.max(1, Math.round(params.quantidade || 5)));

  if (regiao.length < 2 || nicho.length < 2) {
    throw new Error('Informe uma região/cidade no Chile e um nicho válidos para a busca.');
  }

  const existingEmailsSet = new Set(params.existingEmails.map((e) => e.trim().toLowerCase()).filter(Boolean));
  const targetCities = extractTargetCitiesFromRegion(regiao);
  const nicheProfile = resolveNicheProfile(nicho);

  const amarillasRes = await discoverFromAmarillas({
    regiao,
    nicho,
    targetCities,
    nicheProfile,
    existingEmailsSet,
    fetchFn: params.fetchFn,
  });

  const combined: Array<RawProspectCandidate & { _score: number }> = [...amarillasRes.candidates];
  const sources: FreeSearchSourceItem[] = [...amarillasRes.sources];

  if (combined.length < quantidade) {
    const osmRes = await discoverFromOpenStreetMap({
      regiao,
      nicho,
      targetCities,
      nicheProfile,
      existingEmailsSet,
      needed: quantidade - combined.length,
      fetchFn: params.fetchFn,
      lookupFn: params.lookupFn,
    });
    combined.push(...osmRes.candidates);
    sources.push(...osmRes.sources);
  }

  // Sort by highest region + niche relevance score first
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
    if (uniqueSources.length >= 12) break;
  }

  return {
    leads: deduped.accepted,
    discardedDuplicates: deduped.discardedDuplicates,
    discardedInvalid: deduped.discardedInvalid,
    groundingSources: uniqueSources,
    model: 'free-chile-web-v1',
    provider: 'free_chile_web',
    providerLabel: 'Busca Pública Gratuita (Diretórios Chile + OpenStreetMap)',
  };
}
