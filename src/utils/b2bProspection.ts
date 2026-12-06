import type {
  B2BProspect,
  B2BProspectStatus,
  Partner,
  PartnerCategory,
} from '../types/domain';
import {
  mapCategoryToPartnerTipo,
  normalizePartnerExternalUrl,
} from './partnerHelpers';
import { buildPartnerValidationSeals } from './trustedPartnersShowcase';

export const MANDATORY_B2B_SIGNATURE = [
  'Atentamente,',
  '',
  'Deivison Joaquim',
  'Consultor Técnico | D&M Integra Chile',
  'WhatsApp: +55 (21) 99872-3702',
  'dmintegrachile.vercel.app',
].join('\n');

export const CHILE_REGION_PRESETS: readonly string[] = [
  'Región de La Araucanía (Villarrica, Pucón, Temuco)',
  'Región de Los Lagos (Puerto Varas, Puerto Montt, Chiloé)',
  'Región Metropolitana (Santiago, Las Condes, Providencia)',
  'Región de Valparaíso (Viña del Mar, Concón, Valparaíso)',
  'Región del Biobío (Concepción, San Pedro de la Paz)',
  'Región de Coquimbo (La Serena, Coquimbo)',
  'Región de Los Ríos (Valdivia)',
] as const;

export const CHILE_NICHE_PRESETS: readonly string[] = [
  'Corredoras de Propiedades',
  'Gestión Inmobiliaria',
  'Contabilidad y Creación de Empresas (SpA)',
  'Relocation y Asesoría a Extranjeros',
  'Seguros de Salud y Viaje',
  'Reclutamiento y Selección (RR.HH.)',
  'Estudios Jurídicos',
] as const;

const BLOCKED_EMAIL_DOMAINS = new Set([
  'example.com',
  'example.cl',
  'example.org',
  'example.net',
  'test.com',
  'test.cl',
  'dominio.cl',
  'dominio.com',
  'tudominio.cl',
  'tuempresa.cl',
  'empresa.cl',
  'empresa.com',
  'correo.cl',
  'correo.com',
  'email.com',
  'email.cl',
  'mail.com',
  'placeholder.com',
  'invalid.com',
  'localhost',
  'sentry.io',
  'wixpress.com',
]);

const BLOCKED_LOCAL_PARTS = new Set([
  'noreply',
  'no-reply',
  'donotreply',
  'do-not-reply',
  'mailer-daemon',
  'postmaster',
  'example',
  'ejemplo',
  'usuario',
  'tuemail',
  'seuemail',
  'test',
  'teste',
  'xxxx',
]);

export function normalizeProspectEmail(raw?: string | null): string {
  return String(raw || '').trim().toLowerCase();
}

export function isRealBusinessEmail(raw?: string | null): boolean {
  const email = normalizeProspectEmail(raw);
  if (!email || email.length < 6 || email.length > 200) return false;
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,24}$/.test(email)) return false;

  const [localPart, domain] = email.split('@');
  if (!localPart || !domain) return false;
  if (domain.includes('..') || localPart.startsWith('.') || localPart.endsWith('.')) return false;
  if (BLOCKED_EMAIL_DOMAINS.has(domain)) return false;
  if (BLOCKED_LOCAL_PARTS.has(localPart)) return false;
  if (/(example|ejemplo|placeholder|ficticio|inventado|dominio|tuempresa)/i.test(domain)) {
    return false;
  }

  return true;
}

export interface RawProspectCandidate {
  empresa?: string;
  responsavel?: string;
  regiao?: string;
  nicho?: string;
  email?: string;
  siteOuRede?: string;
  fonteVerificada?: string;
}

export interface VerifiedProspectCandidate {
  empresa: string;
  responsavel: string;
  regiao: string;
  nicho: string;
  email: string;
  siteOuRede: string;
  fonteVerificada: string;
}

export interface DeduplicateProspectResult {
  accepted: VerifiedProspectCandidate[];
  discardedDuplicates: number;
  discardedInvalid: number;
}

export function deduplicateProspectBatch(
  candidates: RawProspectCandidate[],
  existingEmails: Iterable<string>,
  defaults: { regiao: string; nicho: string },
  maxResults = 10,
): DeduplicateProspectResult {
  const seen = new Set<string>();
  for (const existing of existingEmails) {
    const norm = normalizeProspectEmail(existing);
    if (norm) seen.add(norm);
  }

  const accepted: VerifiedProspectCandidate[] = [];
  let discardedDuplicates = 0;
  let discardedInvalid = 0;

  for (const item of candidates) {
    const empresa = String(item.empresa || '').trim().slice(0, 180);
    const email = normalizeProspectEmail(item.email);
    const normalizedSource =
      normalizePartnerExternalUrl(item.fonteVerificada) ||
      normalizePartnerExternalUrl(item.siteOuRede);
    const normalizedSite =
      normalizePartnerExternalUrl(item.siteOuRede) || normalizedSource;

    if (empresa.length < 2 || !isRealBusinessEmail(email) || !normalizedSource) {
      discardedInvalid++;
      continue;
    }

    if (seen.has(email)) {
      discardedDuplicates++;
      continue;
    }

    seen.add(email);
    accepted.push({
      empresa,
      responsavel: String(item.responsavel || 'Equipo Directivo').trim().slice(0, 140) || 'Equipo Directivo',
      regiao: String(item.regiao || defaults.regiao).trim().slice(0, 140) || defaults.regiao,
      nicho: String(item.nicho || defaults.nicho).trim().slice(0, 120) || defaults.nicho,
      email,
      siteOuRede: normalizedSite || normalizedSource,
      fonteVerificada: normalizedSource,
    });

    if (accepted.length >= maxResults) break;
  }

  return { accepted, discardedDuplicates, discardedInvalid };
}

export function buildProspectDocumentId(email: string): string {
  const norm = normalizeProspectEmail(email);
  const safe = norm.replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  let hash = 5381;
  for (let i = 0; i < norm.length; i++) {
    hash = ((hash << 5) + hash + norm.charCodeAt(i)) >>> 0;
  }
  const suffix = hash.toString(36);
  const base = safe.slice(0, 88) || 'lead';
  return `b2b_${base}_${suffix}`;
}

export function buildStandardSpanishB2BEmail(input: {
  empresa: string;
  responsavel?: string;
  regiao: string;
  nicho: string;
}): { subject: string; body: string } {
  const empresa = input.empresa.trim();
  const responsavel = (input.responsavel || '').trim();
  const regiao = input.regiao.trim() || 'Chile';
  const hasNamedPerson =
    responsavel.length >= 2 &&
    !/^(equipo|equipe|contacto|contato|administraci[oó]n|gerencia|sin especificar|n\/a)/i.test(
      responsavel,
    );

  const greeting = hasNamedPerson
    ? `Estimado/a ${responsavel} y equipo de ${empresa},`
    : `Estimado equipo de ${empresa},`;

  const subject = `Propuesta de Alianza B2B · D&M Integra Chile & ${empresa} (${regiao})`;

  const body = [
    greeting,
    '',
    `Les escribo desde D&M Integra Chile – Relocation & Assessoria con el propósito de proponer una alianza estratégica de Referidos Seleccionados y Recíprocos para atender a familias, profesionales e inversionistas brasileños que están estableciéndose en ${regiao}.`,
    '',
    'Nuestra metodología de trabajo está diseñada para generar sinergia real sin fricciones comerciales:',
    '• Foco exclusivo en migración: D&M Integra Chile actúa exclusivamente en la asesoría migratoria (Visas SERMIG y obtención de RUT), sin competir en el rubro de nuestros socios.',
    '• Clientes precalificados: Derivamos a clientes que ya pasaron por nuestro diagnóstico técnico y ecosistema digital, con situación migratoria y objetivos claros en Chile.',
    '• Incorporación sin costo y 100% de autonomia: La contratación y negociación se realizan directamente entre el cliente y su empresa, preservando totalmente su independencia operativa y tarifaria.',
    '• Cumplimiento normativo: Operamos con protocolos transparentes y respeto estricto a la LGPD (Brasil) y a la Ley 19.628 sobre Protección de la Vida Privada (Chile).',
    '• Visibilidad verificada: Nuestros aliados homologados cuentan con perfil verificado en nuestra vitrina institucional: https://dmintegrachile.vercel.app/parceiros',
    '',
    'Adjunto nuestra presentación institucional con los detalles de la alianza. Si les resulta de interés sumarse a nuestra red de socios en la región, pueden responder directamente este correo o registrar sus datos en:',
    'https://dmintegrachile.vercel.app/seja-parceiro',
    '',
    'Quedo a total disposición para coordinar una breve conversación esta semana.',
    '',
    MANDATORY_B2B_SIGNATURE,
  ].join('\n');

  return { subject, body };
}

export function ensureMandatoryB2BSignature(rawBody: string): string {
  const trimmed = String(rawBody || '').trim();
  if (!trimmed) return MANDATORY_B2B_SIGNATURE;

  // Strip any partial/duplicate sign-off starting with "Atentamente," near the end so the fixed signature is exact
  const stripped = trimmed
    .replace(/\n*Atentamente,[\s\S]*$/i, '')
    .replace(/\n*Saludos cordiales,[\s\S]*$/i, '')
    .trim();

  return `${stripped}\n\n${MANDATORY_B2B_SIGNATURE}`;
}

export function mapNicheToPartnerCategory(nicho?: string | null): PartnerCategory {
  const n = String(nicho || '').toLowerCase();
  if (/(corredor|inmobil|propiedad|imobil|aluguel|arriendo)/.test(n)) return 'Imobiliária';
  if (/(contab|tribut|spa|empresa|financ|impuesto)/.test(n)) return 'Contabilidade / Abertura Empresa';
  if (/(abogad|jur[ií]dic|legal|estudio)/.test(n)) return 'Escritório de Advocacia';
  if (/(seguro|salud|sa[uú]de|isapre|fonasa)/.test(n)) return 'Seguradora / Saúde';
  if (/(reclut|rh|rr\.?hh|talento|empleo|trabajo)/.test(n)) return 'Recrutamento / RH';
  if (/(traduc|apostil|notar|cart[oó]rio)/.test(n)) return 'Tradutor Juramentado';
  if (/(colegio|escuela|universidad|educa)/.test(n)) return 'Escola / Universidade';
  if (/(relocation|despach|gestor)/.test(n)) return 'Despachante';
  return 'Outro';
}

export function buildPartnerFromB2BProspect(prospect: B2BProspect, partnerId: string): Partner {
  const categoria = mapNicheToPartnerCategory(prospect.nicho);
  const tipoParceiro = mapCategoryToPartnerTipo(categoria);
  const nowIso = new Date().toISOString();

  return {
    id: partnerId,
    nome: prospect.empresa.trim().slice(0, 200),
    tipoPessoa: 'Pessoa Jurídica',
    categoria,
    tipoParceiro,
    pais: 'Chile',
    cidadeRegiao: prospect.regiao.trim().slice(0, 150),
    contato: prospect.responsavel.trim().slice(0, 140),
    whatsapp: '',
    email: normalizeProspectEmail(prospect.email),
    siteInstagram: normalizePartnerExternalUrl(prospect.siteOuRede) || '',
    logoUrl: '',
    fotoProfissionalUrl: '',
    selosValidacao: buildPartnerValidationSeals(
      { categoria, pais: 'Chile', avaliacao: 5 },
      'pt-BR',
    ),
    moedaNegociacao: 'CLP',
    tabelaValoresComissao: 'Aliança de indicação recíproca (a confirmar na homologação).',
    condicoesParceria:
      'Atuação independente e contratação direta com o cliente. Origem: Prospecção B2B Ativa.',
    descricaoPublica: `Empresa especializada em ${prospect.nicho} atuando em ${prospect.regiao}, homologada pela rede de parceiros independentes da D&M Integra Chile.`,
    recomendadoAosClientes: false,
    avaliacao: 5,
    statusHomologacao: 'Em Análise',
    observacoes: `Convertido a partir da Prospecção B2B (${prospect.enviadoEm ? `enviado em ${prospect.enviadoEm}` : 'contato registrado'}). Fonte verificada: ${prospect.fonteVerificada}`,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function computeB2BQueueCounts(prospects: Array<{ status: B2BProspectStatus }>): {
  total: number;
  Pendente: number;
  'Rascunho Pronto': number;
  Enviado: number;
  Pulado: number;
} {
  const counts = {
    total: prospects.length,
    Pendente: 0,
    'Rascunho Pronto': 0,
    Enviado: 0,
    Pulado: 0,
  };
  for (const p of prospects) {
    if (p.status in counts) {
      counts[p.status]++;
    }
  }
  return counts;
}
