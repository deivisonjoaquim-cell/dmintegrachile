import type { Partner, PartnerCategory, PartnerProposal, PartnerPublic, PartnerTipo } from '../types/domain.ts';
import type { SiteLocale } from './i18n.ts';

export const PARTNER_CATEGORIES: readonly PartnerCategory[] = [
  'Escritório de Advocacia',
  'Cartório / Apostilamento',
  'Tradutor Juramentado',
  'Seguradora / Saúde',
  'Imobiliária',
  'Recrutamento / RH',
  'Escola / Universidade',
  'Despachante',
  'Contabilidade / Abertura Empresa',
  'Outro',
] as const;

export const PARTNER_TIPOS: readonly PartnerTipo[] = [
  'Recrutamento/RH',
  'Imobiliário',
  'Contabilidade',
  'Jurídico',
  'Documental',
  'Saúde & Educação',
  'Operacional',
] as const;

export function mapCategoryToPartnerTipo(category: string): PartnerTipo {
  switch (category) {
    case 'Recrutamento / RH':
      return 'Recrutamento/RH';
    case 'Imobiliária':
      return 'Imobiliário';
    case 'Contabilidade / Abertura Empresa':
      return 'Contabilidade';
    case 'Escritório de Advocacia':
      return 'Jurídico';
    case 'Cartório / Apostilamento':
    case 'Tradutor Juramentado':
      return 'Documental';
    case 'Seguradora / Saúde':
    case 'Escola / Universidade':
      return 'Saúde & Educação';
    case 'Despachante':
    case 'Outro':
    default:
      return 'Operacional';
  }
}

export function resolvePartnerTipo(
  partner: Pick<Partner | PartnerPublic, 'categoria' | 'tipoParceiro'>,
): PartnerTipo {
  if (partner.tipoParceiro && (PARTNER_TIPOS as readonly string[]).includes(partner.tipoParceiro)) {
    return partner.tipoParceiro;
  }
  return mapCategoryToPartnerTipo(partner.categoria);
}

export function isRecruitmentPartner(
  partner: Pick<Partner | PartnerPublic, 'categoria' | 'tipoParceiro'>,
): boolean {
  return (
    partner.categoria === 'Recrutamento / RH' ||
    resolvePartnerTipo(partner) === 'Recrutamento/RH'
  );
}

export type PartnerMacroGroupId =
  | 'Todos'
  | 'RH'
  | 'Juridico'
  | 'Imobiliario'
  | 'Financeiro'
  | 'Documental'
  | 'SaudeEducacao'
  | 'Operacional';

export interface PartnerMacroGroup {
  id: PartnerMacroGroupId;
  labelPt: string;
  labelEs: string;
  categories: readonly PartnerCategory[];
}

export const PARTNER_MACRO_GROUPS: readonly PartnerMacroGroup[] = [
  {
    id: 'Todos',
    labelPt: 'Todas as áreas',
    labelEs: 'Todas las áreas',
    categories: PARTNER_CATEGORIES,
  },
  {
    id: 'RH',
    labelPt: 'Recrutamento / RH',
    labelEs: 'Reclutamiento / RR.HH.',
    categories: ['Recrutamento / RH'],
  },
  {
    id: 'Juridico',
    labelPt: 'Jurídico',
    labelEs: 'Jurídico',
    categories: ['Escritório de Advocacia'],
  },
  {
    id: 'Imobiliario',
    labelPt: 'Imobiliário',
    labelEs: 'Inmobiliario',
    categories: ['Imobiliária'],
  },
  {
    id: 'Financeiro',
    labelPt: 'Financeiro',
    labelEs: 'Financiero',
    categories: ['Contabilidade / Abertura Empresa'],
  },
  {
    id: 'Documental',
    labelPt: 'Documental',
    labelEs: 'Documental',
    categories: ['Tradutor Juramentado', 'Cartório / Apostilamento'],
  },
  {
    id: 'SaudeEducacao',
    labelPt: 'Saúde & Educação',
    labelEs: 'Salud y Educación',
    categories: ['Seguradora / Saúde', 'Escola / Universidade'],
  },
  {
    id: 'Operacional',
    labelPt: 'Operacional',
    labelEs: 'Operativo',
    categories: ['Despachante', 'Outro'],
  },
] as const;

export function matchesPartnerMacroGroup(
  category: string,
  macroGroup: PartnerMacroGroupId = 'Todos',
): boolean {
  if (macroGroup === 'Todos') return true;
  const group = PARTNER_MACRO_GROUPS.find((g) => g.id === macroGroup);
  if (!group) return true;
  return (group.categories as readonly string[]).includes(category);
}

export function getPartnerMacroGroupLabel(
  macroGroup: PartnerMacroGroupId,
  locale: SiteLocale,
): string {
  const group = PARTNER_MACRO_GROUPS.find((g) => g.id === macroGroup);
  if (!group) return macroGroup;
  if (locale === 'pt-BR') return group.labelPt;
  if (locale === 'es-CL') return group.labelEs;
  const enLabels: Record<PartnerMacroGroupId, string> = {
    Todos: 'All Areas',
    Imobiliario: 'Real Estate & Housing',
    RH: 'Recruitment & HR',
    Juridico: 'Legal & Contracts',
    Documental: 'Notaries & Translations',
    Financeiro: 'Accounting & SpA',
    SaudeEducacao: 'Health & Education',
    Operacional: 'Relocation & Operations',
  };
  const frLabels: Record<PartnerMacroGroupId, string> = {
    Todos: 'Tous les domaines',
    Imobiliario: 'Immobilier & Logement',
    RH: 'Recrutement & RH',
    Juridico: 'Juridique & Contrats',
    Documental: 'Notaires & Traductions',
    Financeiro: 'Comptabilité & SpA',
    SaudeEducacao: 'Santé & Éducation',
    Operacional: 'Relocation & Logistique',
  };
  const itLabels: Record<PartnerMacroGroupId, string> = {
    Todos: 'Tutte le aree',
    Imobiliario: 'Immobiliare & Alloggi',
    RH: 'Reclutamento & HR',
    Juridico: 'Legale & Contratti',
    Documental: 'Notai & Traduzioni',
    Financeiro: 'Contabilità & SpA',
    SaudeEducacao: 'Salute & Istruzione',
    Operacional: 'Relocation & Logistica',
  };
  if (locale === 'fr-FR') return frLabels[macroGroup] || group.labelPt;
  if (locale === 'it-IT') return itLabels[macroGroup] || group.labelPt;
  return enLabels[macroGroup] || group.labelPt;
}

const CATEGORY_ES_CL_MAP: Record<string, string> = {
  'Escritório de Advocacia': 'Estudio Jurídico',
  'Cartório / Apostilamento': 'Notaría / Apostilla',
  'Tradutor Juramentado': 'Traductor Oficial',
  'Seguradora / Saúde': 'Seguros / Salud',
  Imobiliária: 'Corretaje Inmobiliario',
  'Recrutamento / RH': 'Reclutamiento / RR.HH.',
  'Escola / Universidade': 'Colegios / Universidades',
  Despachante: 'Gestoría Documental',
  'Contabilidade / Abertura Empresa': 'Contabilidad / Creación de Empresas',
  Outro: 'Otros Servicios',
};

const CATEGORY_EN_US_MAP: Record<string, string> = {
  'Escritório de Advocacia': 'Law Firm',
  'Cartório / Apostilamento': 'Notary / Apostille',
  'Tradutor Juramentado': 'Certified Translator',
  'Seguradora / Saúde': 'Insurance / Health',
  Imobiliária: 'Real Estate Brokerage',
  'Recrutamento / RH': 'Recruitment / HR',
  'Escola / Universidade': 'Schools / Universities',
  Despachante: 'Document Filing Agent',
  'Contabilidade / Abertura Empresa': 'Accounting / Company Setup',
  Outro: 'Other Services',
};

const CATEGORY_FR_FR_MAP: Record<string, string> = {
  'Escritório de Advocacia': 'Cabinet Juridique',
  'Cartório / Apostilamento': 'Notaire / Apostille',
  'Tradutor Juramentado': 'Traducteur Assermenté',
  'Seguradora / Saúde': 'Assurances / Santé',
  Imobiliária: 'Agence Immobilière',
  'Recrutamento / RH': 'Recrutement / RH',
  'Escola / Universidade': 'Écoles / Universités',
  Despachante: 'Gestion Documentaire',
  'Contabilidade / Abertura Empresa': 'Comptabilité / Création SpA',
  Outro: 'Autres Services',
};

const CATEGORY_IT_IT_MAP: Record<string, string> = {
  'Escritório de Advocacia': 'Studio Legale',
  'Cartório / Apostilamento': 'Notaio / Apostilla',
  'Tradutor Juramentado': 'Traduttore Giurato',
  'Seguradora / Saúde': 'Assicurazioni / Salute',
  Imobiliária: 'Agenzia Immobiliare',
  'Recrutamento / RH': 'Reclutamento / HR',
  'Escola / Universidade': 'Scuole / Università',
  Despachante: 'Pratiche Documentali',
  'Contabilidade / Abertura Empresa': 'Contabilità / Apertura SpA',
  Outro: 'Altri Servizi',
};

const COUNTRY_ES_CL_MAP: Record<string, string> = {
  Brasil: 'Brasil',
  Chile: 'Chile',
  Ambos: 'Brasil y Chile',
};

const COUNTRY_EN_US_MAP: Record<string, string> = {
  Brasil: 'Brazil',
  Chile: 'Chile',
  Ambos: 'Brazil & Chile',
};

const COUNTRY_FR_FR_MAP: Record<string, string> = {
  Brasil: 'Brésil',
  Chile: 'Chili',
  Ambos: 'Brésil & Chili',
};

const COUNTRY_IT_IT_MAP: Record<string, string> = {
  Brasil: 'Brasile',
  Chile: 'Cile',
  Ambos: 'Brasile & Cile',
};

export function translatePartnerCategory(category: string, locale: SiteLocale): string {
  if (locale === 'es-CL') return CATEGORY_ES_CL_MAP[category] || category;
  if (locale === 'en-US') return CATEGORY_EN_US_MAP[category] || category;
  if (locale === 'fr-FR') return CATEGORY_FR_FR_MAP[category] || category;
  if (locale === 'it-IT') return CATEGORY_IT_IT_MAP[category] || category;
  return category;
}

export function translatePartnerCountry(country: string, locale: SiteLocale): string {
  if (locale === 'es-CL') return COUNTRY_ES_CL_MAP[country] || country;
  if (locale === 'en-US') return COUNTRY_EN_US_MAP[country] || country;
  if (locale === 'fr-FR') return COUNTRY_FR_FR_MAP[country] || country;
  if (locale === 'it-IT') return COUNTRY_IT_IT_MAP[country] || country;
  return country === 'Ambos' ? 'Brasil & Chile' : country;
}

/**
 * Normalizes partner website or Instagram handles into safe https:// URLs.
 * Strictly blocks javascript:, data:, vbscript:, or malformed schemes.
 */
export function normalizePartnerExternalUrl(raw?: string | null): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;

  // Reject dangerous or non-web schemes explicitly
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return null;
  }

  let candidate = trimmed;
  if (candidate.startsWith('@')) {
    const handle = candidate.slice(1).replace(/[^a-zA-Z0-9._]/g, '');
    if (!handle) return null;
    candidate = `https://instagram.com/${handle}`;
  } else if (!/^https?:\/\//i.test(candidate)) {
    if (candidate.includes(' ') || !candidate.includes('.')) {
      return null;
    }
    candidate = `https://${candidate}`;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Validates partner logo / representative image URLs.
 * Allows https/http URLs, local app asset paths (/uploads/, /assets/, /src/assets/, /images/),
 * and inline base64 image data URLs (webp, png, jpeg, svg+xml, x-icon).
 */
export function sanitizePartnerImageUrl(raw?: string | null): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed || trimmed.length > 800000) return null;

  if (/^data:image\/(?:webp|png|jpeg|jpg|svg\+xml|x-icon|vnd\.microsoft\.icon);base64,[a-zA-Z0-9+/=\s]+$/i.test(trimmed)) {
    return trimmed;
  }

  if (/^\/(?:uploads|assets|src\/assets|images)\/[a-zA-Z0-9._\-/]+$/i.test(trimmed) && !trimmed.includes('..')) {
    return trimmed;
  }

  if (/^(javascript|vbscript|file|data):/i.test(trimmed)) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export type PublicPartnerSort = 'avaliacao' | 'nome' | 'pais';

export interface PublicPartnerFilters {
  search: string;
  pais: 'Todos' | 'Brasil' | 'Chile' | 'Ambos';
  categoria: string;
  macroGroup?: PartnerMacroGroupId;
  sortBy: PublicPartnerSort;
}

export function filterAndSortPublicPartners(
  partners: PartnerPublic[],
  filters: PublicPartnerFilters,
): PartnerPublic[] {
  const q = filters.search.trim().toLowerCase();

  const filtered = partners.filter((p) => {
    if (filters.pais === 'Ambos') {
      if (p.pais !== 'Ambos') return false;
    } else if (filters.pais !== 'Todos') {
      if (p.pais !== filters.pais && p.pais !== 'Ambos') return false;
    }

    if (filters.macroGroup && filters.macroGroup !== 'Todos') {
      if (!matchesPartnerMacroGroup(p.categoria, filters.macroGroup)) {
        return false;
      }
    }

    if (filters.categoria !== 'Todas' && p.categoria !== filters.categoria) {
      return false;
    }

    if (q) {
      const sealsText = Array.isArray(p.selosValidacao) ? p.selosValidacao.join(' ') : '';
      const haystack = `${p.nome} ${p.categoria} ${resolvePartnerTipo(p)} ${p.cidadeRegiao} ${p.descricaoPublica} ${p.pais} ${sealsText}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    if (filters.sortBy === 'nome') {
      return a.nome.localeCompare(b.nome, 'pt-BR');
    }
    if (filters.sortBy === 'pais') {
      const countryDiff = a.pais.localeCompare(b.pais, 'pt-BR');
      if (countryDiff !== 0) return countryDiff;
      return b.avaliacao - a.avaliacao;
    }
    // Default: rating desc, then alphabetical
    const ratingDiff = (b.avaliacao || 0) - (a.avaliacao || 0);
    if (ratingDiff !== 0) return ratingDiff;
    return a.nome.localeCompare(b.nome, 'pt-BR');
  });
}

export interface PartnerNetworkMetrics {
  totalPartners: number;
  publishedCount: number;
  hiddenCount: number;
  brazilCount: number;
  chileCount: number;
  binationalCount: number;
  uniqueCategories: number;
  averageRating: number;
  pendingProposals: number;
  approvedProposals: number;
  rejectedProposals: number;
}

export function computePartnerNetworkMetrics(
  partners: Array<{
    pais: string;
    categoria: string;
    avaliacao: number;
    recomendadoAosClientes: boolean;
    statusHomologacao: string;
    deleted?: boolean;
    deletedAt?: string;
  }>,
  proposals: Array<{ status?: string | null }> = [],
): PartnerNetworkMetrics {
  const activePartners = partners.filter((p) => !p.deleted && !p.deletedAt);
  const totalPartners = activePartners.length;
  let publishedCount = 0;
  let brazilCount = 0;
  let chileCount = 0;
  let binationalCount = 0;
  let ratingSum = 0;
  const categories = new Set<string>();

  for (const p of activePartners) {
    if (p.recomendadoAosClientes && p.statusHomologacao === 'Ativo/Indicado') {
      publishedCount++;
    }
    if (p.pais === 'Brasil') brazilCount++;
    else if (p.pais === 'Chile') chileCount++;
    else if (p.pais === 'Ambos') binationalCount++;

    if (p.categoria) categories.add(p.categoria);
    ratingSum += Number(p.avaliacao || 0);
  }

  let pendingProposals = 0;
  let approvedProposals = 0;
  let rejectedProposals = 0;
  for (const prop of proposals) {
    const st = String(prop.status || '').trim();
    if (st === 'Pendente' || st === 'Nova' || st === 'Em Análise') pendingProposals++;
    else if (st === 'Aprovado' || st === 'Aprovada') approvedProposals++;
    else if (st === 'Arquivado' || st === 'Recusada') rejectedProposals++;
  }

  return {
    totalPartners,
    publishedCount,
    hiddenCount: Math.max(0, totalPartners - publishedCount),
    brazilCount,
    chileCount,
    binationalCount,
    uniqueCategories: categories.size,
    averageRating: totalPartners > 0 ? Number((ratingSum / totalPartners).toFixed(1)) : 0,
    pendingProposals,
    approvedProposals,
    rejectedProposals,
  };
}

export function isPartnerPublishedPublicly(
  partner: Pick<Partner, 'recomendadoAosClientes' | 'statusHomologacao' | 'deleted' | 'deletedAt'>,
): boolean {
  return Boolean(
    !partner.deleted &&
      !partner.deletedAt &&
      partner.recomendadoAosClientes &&
      partner.statusHomologacao === 'Ativo/Indicado',
  );
}

export function formatPhoneByCountry(raw: string, country: 'Brasil' | 'Chile' | 'Ambos'): string {
  const cleaned = raw.replace(/[^\d+()\-\s]/g, '').slice(0, 24);
  if (country === 'Chile') {
    const digits = cleaned.replace(/\D/g, '');
    if (digits.startsWith('56') && digits.length >= 11) {
      return `+56 ${digits.slice(2, 3)} ${digits.slice(3, 7)} ${digits.slice(7, 11)}`;
    }
    return cleaned;
  }
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length === 11 && !cleaned.startsWith('+')) {
    return `+55 (${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }
  if (digits.startsWith('55') && digits.length === 13) {
    return `+55 (${digits.slice(2, 4)}) ${digits.slice(4, 9)}-${digits.slice(9, 13)}`;
  }
  return cleaned;
}

/**
 * Extracts a normalized external URL stored inside a proposal message
 * (e.g., "Site/Instagram: https://...") and returns both the URL and cleaned message.
 */
export function extractPartnerWebsiteFromMessage(rawMessage?: string | null): {
  siteInstagram: string;
  cleanedMessage: string;
} {
  const text = (rawMessage || '').trim();
  if (!text) return { siteInstagram: '', cleanedMessage: '' };

  const lines = text.split(/\r?\n/);
  let extractedUrl = '';
  const remaining: string[] = [];

  for (const line of lines) {
    const match = line.match(/^\s*Site\/Instagram\s*:\s*(.+)$/i);
    if (match && !extractedUrl) {
      const normalized = normalizePartnerExternalUrl(match[1]);
      if (normalized) {
        extractedUrl = normalized;
        continue;
      }
    }
    remaining.push(line);
  }

  return {
    siteInstagram: extractedUrl,
    cleanedMessage: remaining.join('\n').trim(),
  };
}

export interface PartnerProposalValidationInput {
  nomeEmpresa: string;
  responsavel: string;
  whatsapp: string;
  email: string;
  siteOuInstagram?: string;
  logoUrl?: string;
  honeypot?: string;
  locale: SiteLocale;
}

export function validatePartnerProposalInput(
  input: PartnerProposalValidationInput,
): { ok: true; normalizedSite: string | null; sanitizedLogo: string | null } | { ok: false; error: string } {
  const isEs = input.locale === 'es-CL';

  if ((input.honeypot || '').trim() !== '') {
    return {
      ok: false,
      error: isEs ? 'Envío bloqueado por validación anti-spam.' : 'Envio bloqueado por validação anti-spam.',
    };
  }

  if (input.nomeEmpresa.trim().length < 2) {
    return {
      ok: false,
      error: isEs
        ? 'Ingresa el nombre completo de tu empresa o consulta profesional.'
        : 'Informe o nome completo da empresa ou profissional.',
    };
  }

  if (input.responsavel.trim().length < 2) {
    return {
      ok: false,
      error: isEs
        ? 'Ingresa el nombre de la persona responsable.'
        : 'Informe o nome completo do responsável.',
    };
  }

  const phoneDigits = input.whatsapp.replace(/\D/g, '');
  if (phoneDigits.length < 8 || input.whatsapp.trim().length > 40) {
    return {
      ok: false,
      error: isEs
        ? 'Ingresa un número de WhatsApp válido con código de país y área (mínimo 8 dígitos).'
        : 'Informe um WhatsApp válido com DDD/DDI (mínimo de 8 dígitos).',
    };
  }

  const emailTrimmed = input.email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailTrimmed) || emailTrimmed.length > 200) {
    return {
      ok: false,
      error: isEs
        ? 'Ingresa un correo electrónico corporativo válido.'
        : 'Informe um e-mail corporativo válido.',
    };
  }

  const siteTrimmed = (input.siteOuInstagram || '').trim();
  const normalizedSite = siteTrimmed ? normalizePartnerExternalUrl(siteTrimmed) : null;
  if (siteTrimmed && !normalizedSite) {
    return {
      ok: false,
      error: isEs
        ? 'Ingresa un sitio web válido (https://...) o un usuario de Instagram (@perfil).'
        : 'Informe um site válido (https://...) ou um perfil de Instagram (@usuario).',
    };
  }

  const logoTrimmed = (input.logoUrl || '').trim();
  const sanitizedLogo = logoTrimmed ? sanitizePartnerImageUrl(logoTrimmed) : null;
  if (logoTrimmed && !sanitizedLogo) {
    return {
      ok: false,
      error: isEs
        ? 'Ingresa una URL de imagen válida (https://...) o sube un archivo de imagen.'
        : 'Informe uma URL de imagem válida (https://...) ou envie um arquivo de imagem.',
    };
  }
  if (sanitizedLogo && sanitizedLogo.length > 300000) {
    return {
      ok: false,
      error: isEs
        ? 'La imagen supera el tamaño máximo permitido (300 KB). Intenta con un archivo más ligero.'
        : 'A imagem excede o limite permitido (300 KB). Envie um arquivo mais leve.',
    };
  }

  return { ok: true, normalizedSite, sanitizedLogo };
}

/**
 * Normalizes public partner descriptions coming from Firestore or admin imports:
 * - Removes stray unmatched leading/trailing brackets (e.g. "[Traducciones Padilla — ...").
 * - Unifies mismatched leading brand prefixes ("Other Brand — ...") with the card's
 *   canonical partnerName (e.g. "Nicotrad Limitada") so the partner card stays consistent.
 */
export function sanitizePartnerPublicDescription(
  descricaoPublica: string | undefined | null,
  partnerName?: string | null,
): string {
  const raw = (descricaoPublica || '').trim();
  if (!raw) return '';

  let cleaned = raw;

  // Strip stray unmatched leading '[' (and trailing ']' if it only closed the leading bracket)
  if (cleaned.startsWith('[')) {
    const closeIdx = cleaned.indexOf(']');
    if (closeIdx === -1) {
      cleaned = cleaned.slice(1).trim();
    } else if (closeIdx === cleaned.length - 1) {
      cleaned = cleaned.slice(1, -1).trim();
    } else {
      // Example: "[Traducciones Padilla] — ..." -> "Traducciones Padilla — ..."
      const inside = cleaned.slice(1, closeIdx).trim();
      const after = cleaned.slice(closeIdx + 1).trim();
      cleaned = after ? `${inside} ${after}`.trim() : inside;
    }
  }

  // Strip stray trailing unmatched ']'
  if (cleaned.endsWith(']') && !cleaned.includes('[')) {
    cleaned = cleaned.slice(0, -1).trim();
  }

  const canonicalName = (partnerName || '').trim();
  if (canonicalName) {
    // Detect leading "<Some Brand Name> — <rest>" or "<Some Brand Name> - <rest>" (including multiline descriptions)
    const prefixMatch = cleaned.match(/^([^—–\-:|]{3,70}?)\s*(?:—|–|\s-\s)\s*([\s\S]+)$/);
    if (prefixMatch) {
      const leadingLabel = prefixMatch[1].trim();
      const rest = prefixMatch[2].trim();
      const norm = (v: string) =>
        v
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, ' ')
          .trim();

      const normLead = norm(leadingLabel);
      const normCanonical = norm(canonicalName);

      // If the leading prefix looks like a proper brand/company name (capitalized words)
      // that conflicts with the card's canonical partnerName, unify it to canonicalName.
      const leadWords = leadingLabel.split(/\s+/).filter(Boolean);
      const looksLikeProperName =
        leadWords.length >= 1 &&
        leadWords.length <= 5 &&
        /^[A-ZÁÉÍÓÚÀÂÊÔÃÕÇ]/.test(leadingLabel) &&
        !/^(atendimento|assessoria|servi[cç]o|suporte|consultoria|escrit[oó]rio|orienta[cç][aã]o|profissionais|especialista|especialistas|solu[cç][oõ]es)/i.test(
          leadingLabel,
        );

      const sharesCoreToken =
        normCanonical.length > 0 &&
        normLead
          .split(' ')
          .filter((tok) => tok.length >= 4 && !/^(limitada|ltda|spa|chile|brasil|traducciones|traducoes)$/.test(tok))
          .some((tok) => normCanonical.includes(tok));

      if (looksLikeProperName && !sharesCoreToken && rest.length >= 12) {
        cleaned = `${canonicalName} — ${rest}`;
      }
    }
  }

  return cleaned.replace(/\s{2,}/g, ' ').trim();
}

/**
 * Sanitizes and localizes public partner descriptions so Brazilian visitors (`pt-BR`)
 * read accredited Chilean partner descriptions cleanly in Portuguese, while keeping
 * sanitized Spanish for `es-CL` and preserving custom edits intact.
 */
export function localizePartnerPublicDescription(
  descricaoPublica: string | undefined | null,
  partnerName?: string | null,
  locale: SiteLocale = 'pt-BR',
): string {
  const sanitized = sanitizePartnerPublicDescription(descricaoPublica, partnerName);
  if (!sanitized) return '';

  if (locale !== 'pt-BR') {
    return sanitized;
  }

  const normalized = sanitized
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  // Chile Investments (Imobiliária)
  if (
    normalized.includes('consultor inmobiliario ingles') ||
    (normalized.includes('chile investments') && normalized.includes('inversionistas'))
  ) {
    return 'Consultoria imobiliária atuando no Chile desde 2007, especializada em assessorar investidores internacionais na compra de imóveis residenciais e comerciais, vinícolas e propriedades rurais no Vale Central e na Patagônia. Uma das empresas mais tradicionais do Chile no atendimento a compradores estrangeiros.';
  }

  // Transportes y Mudanzas Movicorp
  if (
    normalized.includes('mudanzas movicorp') ||
    (normalized.includes('nivel premium') && normalized.includes('embalaje'))
  ) {
    return 'Empresa de mudanças de nível premium em Santiago e Região Metropolitana. Cuida de todas as etapas da sua mudança — da embalagem profissional à organização completa do seu novo imóvel.';
  }

  // Nicotrad Limitada (Tradutor Juramentado — formerly containing "[Traducciones Padilla — ...")
  if (
    normalized.includes('traduccion certificada y tramites documentales') ||
    (normalized.includes('perito judicial de las cortes de chile') && normalized.includes('apostillable'))
  ) {
    const label = (partnerName || 'Nicotrad Limitada').trim();
    return `${label} — Traduções certificadas e trâmites documentais há mais de 15 anos para documentos pessoais, acadêmicos, trabalhistas e jurídicos. Atendimento online e presencial em todo o Chile, com tradutores de português registrados em tribunais do Brasil e perito judicial nas Cortes do Chile. Entrega em PDF com Assinatura Eletrônica Avançada e QR Code ou em papel apostilável, além de suporte para apostilas, legalizações e cartório. Idiomas: português, inglês, francês, alemão, italiano e japonês. Atendimento 24/7.`;
  }

  return sanitized;
}

