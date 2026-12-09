import type {
  B2BProspect,
  B2BProspectStatus,
  Partner,
  PartnerCategory,
} from '../types/domain.ts';
import {
  mapCategoryToPartnerTipo,
  normalizePartnerExternalUrl,
} from './partnerHelpers.ts';
import { buildPartnerValidationSeals } from './trustedPartnersShowcase.ts';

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
  'Región de Antofagasta (Antofagasta, Calama)',
  'Región de Tarapacá (Iquique)',
  'Región de O\'Higgins (Rancagua, Machalí)',
  'Región del Maule (Talca, Curicó)',
  'Región de Magallanes (Punta Arenas)',
  'Todo o Chile (Principais Cidades)',
] as const;

export const CHILE_NICHE_PRESETS: readonly string[] = [
  'Corredoras de Propiedades',
  'Gestión Inmobiliaria',
  'Contabilidad y Creación de Empresas (SpA)',
  'Relocation y Asesoría a Extranjeros',
  'Seguros de Salud y Viaje',
  'Reclutamiento y Selección (RR.HH.)',
  'Estudios Jurídicos',
  'Traducciones Juramentadas y Notarías',
  'Colegios Internacionales e Idiomas',
  'Agencias de Turismo y Hospitalidad',
  'Arquitectura y Construcción',
  'Salud y Clínicas Privadas',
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
  if (/(seguro|salud|sa[uú]de|isapre|fonasa|cl[ií]nic|m[eé]dic)/.test(n)) return 'Seguradora / Saúde';
  if (/(reclut|rh|rr\.?hh|talento|empleo|trabajo)/.test(n)) return 'Recrutamento / RH';
  if (/(traduc|apostil|notar|cart[oó]rio)/.test(n)) return 'Tradutor Juramentado';
  if (/(colegio|escuela|universidad|educa|idioma)/.test(n)) return 'Escola / Universidade';
  if (/(relocation|despach|gestor|extranjer)/.test(n)) return 'Despachante';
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

export function buildSpanishFollowUpB2BEmail(input: {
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
    ? `Estimado/a ${responsavel},`
    : `Estimado equipo de ${empresa},`;

  const subject = `Seguimiento · Alianza B2B sin costo en ${regiao} (D&M Integra Chile & ${empresa})`;

  const body = [
    greeting,
    '',
    `Espero que se encuentren muy bien. Retomo brevemente mi correo anterior para saber si tuvieron oportunidad de revisar nuestra propuesta de alianza de Referidos Seleccionados y Recíprocos para atender a clientes brasileños que se están trasladando a ${regiao}.`,
    '',
    'Solo para resumir en dos líneas:',
    '• Sin costo de incorporación ni exclusividad, manteniendo 100% de su autonomía comercial y tarifaria.',
    '• Nosotros nos encargamos exclusivamente de la parte migratoria (SERMIG y RUT) y derivamos clientes ya precalificados hacia su equipo.',
    '',
    'Pueden revisar nuestra vitrina de aliados en https://dmintegrachile.vercel.app/parceiros o confirmar interés directamente en https://dmintegrachile.vercel.app/seja-parceiro.',
    '',
    '¿Les acomodaría una llamada breve de 10 minutos esta semana o prefieren que les envíe algún detalle adicional por aquí?',
    '',
    MANDATORY_B2B_SIGNATURE,
  ].join('\n');

  return { subject, body };
}

export function buildGmailComposeUrl(params: {
  to: string;
  cc?: string;
  subject: string;
  body: string;
}): string {
  const qs = new URLSearchParams();
  qs.set('view', 'cm');
  qs.set('fs', '1');
  if (params.to.trim()) qs.set('to', params.to.trim());
  if (params.cc?.trim()) qs.set('cc', params.cc.trim());
  if (params.subject.trim()) qs.set('su', params.subject.trim().slice(0, 220));
  if (params.body.trim()) qs.set('body', params.body.trim().slice(0, 3200));
  return `https://mail.google.com/mail/?${qs.toString()}`;
}

export function buildMailtoUrl(params: {
  to: string;
  cc?: string;
  subject: string;
  body: string;
}): string {
  const to = encodeURIComponent(params.to.trim());
  const parts: string[] = [];
  if (params.cc?.trim()) parts.push(`cc=${encodeURIComponent(params.cc.trim())}`);
  if (params.subject.trim()) parts.push(`subject=${encodeURIComponent(params.subject.trim().slice(0, 220))}`);
  if (params.body.trim()) parts.push(`body=${encodeURIComponent(params.body.trim().slice(0, 2400))}`);
  return `mailto:${to}${parts.length > 0 ? `?${parts.join('&')}` : ''}`;
}

export function parseBulkProspectText(
  rawText: string,
  defaults: { regiao: string; nicho: string },
  existingEmails: Iterable<string>,
): DeduplicateProspectResult {
  const lines = String(rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const rawCandidates: RawProspectCandidate[] = [];
  for (const line of lines) {
    // Skip header rows
    if (/^(empresa|nombre|company)[\t,;]/i.test(line)) continue;

    const emailMatch = line.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,24}/);
    if (!emailMatch) continue;

    const email = normalizeProspectEmail(emailMatch[0]);
    const delimiter = line.includes('\t') ? '\t' : line.includes(';') ? ';' : ',';
    const cols = line.split(delimiter).map((c) => c.trim().replace(/^["']|["']$/g, ''));

    const emailIdx = cols.findIndex((c) => c.toLowerCase().includes(email));
    let empresa = '';
    if (emailIdx > 0 && cols[0]) {
      empresa = cols[0];
    } else if (cols.length > 1 && emailIdx === 0 && cols[1]) {
      empresa = cols[1];
    } else {
      // Derive readable company name from domain when only an email is pasted
      const domainBase = (email.split('@')[1] || '').split('.')[0] || 'Empresa Chile';
      empresa = domainBase
        .replace(/[-_]+/g, ' ')
        .replace(/\b\w/g, (ch) => ch.toUpperCase());
    }

    const urlMatch = line.match(/https?:\/\/[^\s,;]+/i);
    const nonEmailCols = cols.filter(
      (c, idx) => idx !== emailIdx && c && c !== empresa && !/^https?:\/\//i.test(c),
    );
    const regiao = nonEmailCols[0] || defaults.regiao || 'Chile';
    const nicho = nonEmailCols[1] || defaults.nicho || 'Corredoras de Propiedades';
    const siteOuRede = urlMatch ? urlMatch[0] : `https://${email.split('@')[1]}`;

    rawCandidates.push({
      empresa,
      responsavel: 'Equipo Directivo',
      regiao,
      nicho,
      email,
      siteOuRede,
      fonteVerificada: urlMatch ? urlMatch[0] : `https://${email.split('@')[1]}`,
    });
  }

  return deduplicateProspectBatch(rawCandidates, existingEmails, defaults, 50);
}

function escapeCsvCell(raw?: string | number | null): string {
  const str = String(raw ?? '');
  // Guard against spreadsheet formula injection
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildB2BHistoryCsv(prospects: B2BProspect[]): string {
  const header = [
    'Empresa',
    'Responsável',
    'E-mail',
    'Região',
    'Nicho',
    'Status',
    'Data de Envio',
    'Canal',
    'Parceiro Convertido',
    'Fonte Verificada',
    'Notas Internas',
  ]
    .map(escapeCsvCell)
    .join(';');

  const rows = prospects.map((p) =>
    [
      p.empresa,
      p.responsavel || 'Equipo Directivo',
      p.email,
      p.regiao,
      p.nicho,
      p.status,
      p.enviadoEm || '',
      p.transportUsado || '',
      p.partnerIdConvertido ? 'Sim' : 'Não',
      p.fonteVerificada || p.siteOuRede || '',
      p.notasInternas || '',
    ]
      .map(escapeCsvCell)
      .join(';'),
  );

  return `\uFEFF${[header, ...rows].join('\r\n')}`;
}

export function computeB2BQueueCounts(
  prospects: Array<{ status: B2BProspectStatus; partnerIdConvertido?: string }>,
): {
  total: number;
  Pendente: number;
  'Rascunho Pronto': number;
  Enviado: number;
  Respondeu: number;
  Pulado: number;
  convertidos: number;
} {
  const counts = {
    total: prospects.length,
    Pendente: 0,
    'Rascunho Pronto': 0,
    Enviado: 0,
    Respondeu: 0,
    Pulado: 0,
    convertidos: 0,
  };
  for (const p of prospects) {
    if (p.status === 'Pendente') counts.Pendente++;
    else if (p.status === 'Rascunho Pronto') counts['Rascunho Pronto']++;
    else if (p.status === 'Enviado') counts.Enviado++;
    else if (p.status === 'Respondeu') counts.Respondeu++;
    else if (p.status === 'Pulado') counts.Pulado++;
    if (p.partnerIdConvertido) counts.convertidos++;
  }
  return counts;
}

export type B2BDraftStage = 'initial' | 'followup_1' | 'followup_2';
export type B2BDraftTone = 'executivo' | 'consultivo' | 'direto';

export interface B2BCampaignPlaybook {
  id: string;
  titulo: string;
  resumo: string;
  etapas: Array<{ regiao: string; nicho: string; quantidade: number }>;
}

export const B2B_CAMPAIGN_PLAYBOOKS: readonly B2BCampaignPlaybook[] = [
  {
    id: 'sul_imobiliario',
    titulo: 'Sul do Chile · Imobiliárias & Relocation',
    resumo: 'Corredoras em Villarrica/Pucón, Puerto Varas e Valdivia + gestão imobiliária',
    etapas: [
      { regiao: CHILE_REGION_PRESETS[0], nicho: CHILE_NICHE_PRESETS[0], quantidade: 10 },
      { regiao: CHILE_REGION_PRESETS[1], nicho: CHILE_NICHE_PRESETS[0], quantidade: 10 },
      { regiao: CHILE_REGION_PRESETS[6], nicho: CHILE_NICHE_PRESETS[0], quantidade: 8 },
    ],
  },
  {
    id: 'santiago_corporativo',
    titulo: 'Santiago · Contabilidade SpA, Jurídico & Relocation',
    resumo: 'Escritórios contábeis, jurídicos e assessoria corporativa para investidores',
    etapas: [
      { regiao: CHILE_REGION_PRESETS[2], nicho: CHILE_NICHE_PRESETS[2], quantidade: 10 },
      { regiao: CHILE_REGION_PRESETS[2], nicho: CHILE_NICHE_PRESETS[6], quantidade: 10 },
      { regiao: CHILE_REGION_PRESETS[2], nicho: CHILE_NICHE_PRESETS[3], quantidade: 8 },
    ],
  },
  {
    id: 'litoral_relocation',
    titulo: 'Viña del Mar, Valparaíso & La Serena · Moradia & Saúde',
    resumo: 'Imobiliárias e corretoras de seguros no litoral central e norte chico',
    etapas: [
      { regiao: CHILE_REGION_PRESETS[3], nicho: CHILE_NICHE_PRESETS[0], quantidade: 10 },
      { regiao: CHILE_REGION_PRESETS[3], nicho: CHILE_NICHE_PRESETS[4], quantidade: 8 },
      { regiao: CHILE_REGION_PRESETS[5], nicho: CHILE_NICHE_PRESETS[0], quantidade: 10 },
    ],
  },
  {
    id: 'talento_rh',
    titulo: 'Talento & Carreira · RR.HH. & Educação no Chile',
    resumo: 'Consultorias de RR.HH. em Santiago, Concepción e Viña del Mar + idiomas',
    etapas: [
      { regiao: CHILE_REGION_PRESETS[2], nicho: CHILE_NICHE_PRESETS[5], quantidade: 10 },
      { regiao: CHILE_REGION_PRESETS[4], nicho: CHILE_NICHE_PRESETS[5], quantidade: 8 },
      { regiao: CHILE_REGION_PRESETS[2], nicho: CHILE_NICHE_PRESETS[8], quantidade: 8 },
    ],
  },
  {
    id: 'norte_mineracao_empresas',
    titulo: 'Norte Grande · Antofagasta & Iquique B2B',
    resumo: 'Corredoras, contabilidade e assessoria jurídica nos polos de mineração e comércio',
    etapas: [
      { regiao: CHILE_REGION_PRESETS[7], nicho: CHILE_NICHE_PRESETS[0], quantidade: 10 },
      { regiao: CHILE_REGION_PRESETS[7], nicho: CHILE_NICHE_PRESETS[2], quantidade: 8 },
      { regiao: CHILE_REGION_PRESETS[8], nicho: CHILE_NICHE_PRESETS[6], quantidade: 8 },
    ],
  },
  {
    id: 'chile_completo_imobiliario',
    titulo: 'Varredura Nacional · Imobiliárias em 4 Polos do Chile',
    resumo: 'Captação em escala nas 4 maiores regiões procuradas por brasileiros no Chile',
    etapas: [
      { regiao: CHILE_REGION_PRESETS[2], nicho: CHILE_NICHE_PRESETS[0], quantidade: 10 },
      { regiao: CHILE_REGION_PRESETS[3], nicho: CHILE_NICHE_PRESETS[0], quantidade: 8 },
      { regiao: CHILE_REGION_PRESETS[4], nicho: CHILE_NICHE_PRESETS[0], quantidade: 8 },
      { regiao: CHILE_REGION_PRESETS[1], nicho: CHILE_NICHE_PRESETS[0], quantidade: 8 },
    ],
  },
] as const;

export function buildCustomB2BCampaignPlaybook(input: {
  regions: string[];
  niches: string[];
  perStepQuantity: number;
  title?: string;
}): B2BCampaignPlaybook {
  const cleanRegions = Array.from(
    new Set(input.regions.map((r) => r.trim()).filter((r) => r.length >= 2)),
  );
  const cleanNiches = Array.from(
    new Set(input.niches.map((n) => n.trim()).filter((n) => n.length >= 2)),
  );
  const qty = Math.min(25, Math.max(1, Math.round(input.perStepQuantity || 10)));

  const etapas: Array<{ regiao: string; nicho: string; quantidade: number }> = [];
  for (const r of cleanRegions) {
    for (const n of cleanNiches) {
      if (etapas.length >= 12) break;
      etapas.push({ regiao: r, nicho: n, quantidade: qty });
    }
    if (etapas.length >= 12) break;
  }

  const titulo =
    (input.title || '').trim() ||
    `Campanha Personalizada (${cleanRegions.length} região(ões) × ${cleanNiches.length} nicho(s))`;

  return {
    id: `custom_${Date.now()}`,
    titulo,
    resumo: `${etapas.length} etapa(s) automática(s) · até ${etapas.length * qty} empresas verificadas`,
    etapas,
  };
}

export function buildSpanishFollowUp2B2BEmail(input: {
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
    ? `Estimado/a ${responsavel},`
    : `Estimado equipo de ${empresa},`;

  const subject = `Cierre de consulta · Red de Aliados en ${regiao} (${empresa})`;

  const body = [
    greeting,
    '',
    `Les escribo por última vez para no recargar su bandeja. Estamos cerrando el cupo de socios homologados en ${regiao} para derivar a clientes brasileños que buscan servicios de ${input.nicho.trim() || 'su especialidad'} ya con su proceso migratorio encaminado.`,
    '',
    'Si hoy no es prioridad, no hay ningún inconveniente. En caso de que les interese evaluar la alianza sin costo ni exclusividad más adelante, pueden dejar sus datos en 1 minuto aquí:',
    'https://dmintegrachile.vercel.app/seja-parceiro',
    '',
    'Muchas gracias por su tiempo y mucho éxito en sus proyectos.',
    '',
    MANDATORY_B2B_SIGNATURE,
  ].join('\n');

  return { subject, body };
}

export function buildB2BDraftByStage(input: {
  empresa: string;
  responsavel?: string;
  regiao: string;
  nicho: string;
  stage?: B2BDraftStage;
}): { subject: string; body: string } {
  if (input.stage === 'followup_1') return buildSpanishFollowUpB2BEmail(input);
  if (input.stage === 'followup_2') return buildSpanishFollowUp2B2BEmail(input);
  return buildStandardSpanishB2BEmail(input);
}

const FREE_WEBMAIL_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'hotmail.com',
  'hotmail.cl',
  'outlook.com',
  'outlook.cl',
  'live.com',
  'live.cl',
  'yahoo.com',
  'yahoo.es',
  'yahoo.com.br',
  'icloud.com',
  'me.com',
  'proton.me',
  'protonmail.com',
  'aol.com',
]);

export function getProspectEmailDomain(email?: string | null): string {
  const norm = normalizeProspectEmail(email);
  const atIdx = norm.indexOf('@');
  return atIdx > 0 ? norm.slice(atIdx + 1) : '';
}

export function isCorporateEmailDomain(email?: string | null): boolean {
  const domain = getProspectEmailDomain(email);
  if (!domain) return false;
  return !FREE_WEBMAIL_DOMAINS.has(domain);
}

export function hasNamedProspectContact(responsavel?: string | null): boolean {
  const clean = String(responsavel || '').trim();
  return (
    clean.length >= 2 &&
    !/^(equipo|equipe|contacto|contato|administraci[oó]n|gerencia|sin especificar|n\/a)/i.test(clean)
  );
}

export type B2BLeadPriority =
  | 'quente'
  | 'followup_vencido'
  | 'alta'
  | 'pronto'
  | 'aguardando'
  | 'arquivo';

export interface B2BProspectIntelligence {
  priority: B2BLeadPriority;
  priorityLabel: string;
  isCorporateDomain: boolean;
  emailDomain: string;
  hasNamedContact: boolean;
  hasVerifiedSource: boolean;
  daysSinceSent: number | null;
  followUpDue: boolean;
  suggestedStage: B2BDraftStage;
  recommendedNextAction: string;
}

export function analyzeB2BProspect(
  prospect: B2BProspect,
  nowMs: number = Date.now(),
  followUpAfterDays = 4,
): B2BProspectIntelligence {
  const emailDomain = getProspectEmailDomain(prospect.email);
  const isCorporateDomain = isCorporateEmailDomain(prospect.email);
  const hasNamedContact = hasNamedProspectContact(prospect.responsavel);
  const hasVerifiedSource = Boolean(
    normalizePartnerExternalUrl(prospect.fonteVerificada) ||
      normalizePartnerExternalUrl(prospect.siteOuRede),
  );

  let daysSinceSent: number | null = null;
  if (prospect.enviadoEm) {
    const sentMs = new Date(prospect.enviadoEm).getTime();
    if (Number.isFinite(sentMs) && sentMs <= nowMs) {
      daysSinceSent = Math.floor((nowMs - sentMs) / (24 * 60 * 60 * 1000));
    } else if (Number.isFinite(sentMs)) {
      daysSinceSent = 0;
    }
  }

  const followUpCount = prospect.followUpCount || 0;
  const followUpDue =
    prospect.status === 'Enviado' &&
    !prospect.partnerIdConvertido &&
    daysSinceSent !== null &&
    daysSinceSent >= Math.max(1, followUpAfterDays) &&
    followUpCount < 2;

  const suggestedStage: B2BDraftStage =
    prospect.status === 'Enviado' || Boolean(prospect.enviadoEm)
      ? followUpCount >= 1
        ? 'followup_2'
        : 'followup_1'
      : 'initial';

  if (prospect.partnerIdConvertido || prospect.status === 'Pulado') {
    return {
      priority: 'arquivo',
      priorityLabel: prospect.partnerIdConvertido ? 'Parceiro homologado' : 'Pulado',
      isCorporateDomain,
      emailDomain,
      hasNamedContact,
      hasVerifiedSource,
      daysSinceSent,
      followUpDue: false,
      suggestedStage,
      recommendedNextAction: prospect.partnerIdConvertido
        ? 'Gerenciar na Rede de Parceiros'
        : 'Reativar caso deseje retomar contato',
    };
  }

  if (prospect.status === 'Respondeu') {
    return {
      priority: 'quente',
      priorityLabel: 'Respondeu',
      isCorporateDomain,
      emailDomain,
      hasNamedContact,
      hasVerifiedSource,
      daysSinceSent,
      followUpDue: false,
      suggestedStage,
      recommendedNextAction: 'Converter em Parceiro Oficial e agendar alinhamento',
    };
  }

  if (followUpDue) {
    return {
      priority: 'followup_vencido',
      priorityLabel: `Follow-up (${daysSinceSent}d)`,
      isCorporateDomain,
      emailDomain,
      hasNamedContact,
      hasVerifiedSource,
      daysSinceSent,
      followUpDue: true,
      suggestedStage,
      recommendedNextAction:
        suggestedStage === 'followup_2'
          ? 'Enviar último toque executivo de fechamento'
          : 'Enviar 1º follow-up gentil em espanhol',
    };
  }

  if (prospect.status === 'Enviado') {
    return {
      priority: 'aguardando',
      priorityLabel:
        daysSinceSent !== null ? `Aguardando (${daysSinceSent}d)` : 'Aguardando retorno',
      isCorporateDomain,
      emailDomain,
      hasNamedContact,
      hasVerifiedSource,
      daysSinceSent,
      followUpDue: false,
      suggestedStage,
      recommendedNextAction:
        followUpCount >= 2
          ? 'Ciclo de 2 follow-ups concluído — aguardar retorno'
          : `Aguardar retorno ou programar follow-up em ${Math.max(1, followUpAfterDays - (daysSinceSent ?? 0))} dia(s)`,
    };
  }

  const isHighAffinity = isCorporateDomain && (hasNamedContact || hasVerifiedSource);
  return {
    priority: isHighAffinity ? 'alta' : 'pronto',
    priorityLabel: isHighAffinity ? 'Alta afinidade' : 'Pronto para envio',
    isCorporateDomain,
    emailDomain,
    hasNamedContact,
    hasVerifiedSource,
    daysSinceSent,
    followUpDue: false,
    suggestedStage: 'initial',
    recommendedNextAction:
      prospect.status === 'Pendente'
        ? 'Personalizar rascunho em espanhol e disparar 1º contato'
        : 'Revisar rascunho pronto e disparar proposta',
  };
}

export type B2BSortMode = 'inteligente' | 'recentes' | 'followup' | 'empresa_az';

const PRIORITY_RANK: Record<B2BLeadPriority, number> = {
  quente: 0,
  followup_vencido: 1,
  alta: 2,
  pronto: 3,
  aguardando: 4,
  arquivo: 5,
};

export function sortB2BProspectsIntelligently(
  prospects: B2BProspect[],
  mode: B2BSortMode = 'inteligente',
  nowMs: number = Date.now(),
  followUpAfterDays = 4,
): B2BProspect[] {
  const list = [...prospects];
  if (mode === 'empresa_az') {
    return list.sort((a, b) => a.empresa.localeCompare(b.empresa, 'es'));
  }
  if (mode === 'recentes') {
    return list.sort((a, b) =>
      (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''),
    );
  }

  const analyzed = new Map<string, B2BProspectIntelligence>();
  for (const item of list) {
    analyzed.set(item.id, analyzeB2BProspect(item, nowMs, followUpAfterDays));
  }

  if (mode === 'followup') {
    return list.sort((a, b) => {
      const ia = analyzed.get(a.id)!;
      const ib = analyzed.get(b.id)!;
      if (ia.followUpDue !== ib.followUpDue) return ia.followUpDue ? -1 : 1;
      return (ib.daysSinceSent ?? -1) - (ia.daysSinceSent ?? -1);
    });
  }

  return list.sort((a, b) => {
    const ia = analyzed.get(a.id)!;
    const ib = analyzed.get(b.id)!;
    const diff = PRIORITY_RANK[ia.priority] - PRIORITY_RANK[ib.priority];
    if (diff !== 0) return diff;
    if (ia.isCorporateDomain !== ib.isCorporateDomain) return ia.isCorporateDomain ? -1 : 1;
    if (ia.hasNamedContact !== ib.hasNamedContact) return ia.hasNamedContact ? -1 : 1;
    return (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || '');
  });
}

export type B2BEmailExportScope =
  | 'todos'
  | 'fila'
  | 'enviados'
  | 'responderam'
  | 'followup_vencido'
  | 'nao_convertidos'
  | 'selecionados';

export interface B2BEmailExportOptions {
  scope: B2BEmailExportScope;
  regiao?: string;
  nicho?: string;
  corporateOnly?: boolean;
  selectedIds?: Iterable<string>;
  followUpAfterDays?: number;
  nowMs?: number;
}

export function filterProspectsForEmailExport(
  prospects: B2BProspect[],
  options: B2BEmailExportOptions,
): B2BProspect[] {
  const selectedSet = options.selectedIds ? new Set(options.selectedIds) : null;
  const regiaoFilter = (options.regiao || '').trim();
  const nichoFilter = (options.nicho || '').trim();
  const nowMs = options.nowMs ?? Date.now();
  const followUpDays = options.followUpAfterDays ?? 4;

  const seenEmails = new Set<string>();
  const out: B2BProspect[] = [];

  for (const p of prospects) {
    const email = normalizeProspectEmail(p.email);
    if (!isRealBusinessEmail(email)) continue;
    if (seenEmails.has(email)) continue;

    if (regiaoFilter && regiaoFilter !== 'Todas' && p.regiao !== regiaoFilter) continue;
    if (nichoFilter && nichoFilter !== 'Todos' && p.nicho !== nichoFilter) continue;
    if (options.corporateOnly && !isCorporateEmailDomain(email)) continue;

    if (options.scope === 'fila' && p.status !== 'Pendente' && p.status !== 'Rascunho Pronto') {
      continue;
    }
    if (options.scope === 'enviados' && p.status !== 'Enviado' && p.status !== 'Respondeu') {
      continue;
    }
    if (options.scope === 'responderam' && p.status !== 'Respondeu') {
      continue;
    }
    if (options.scope === 'nao_convertidos' && (p.partnerIdConvertido || p.status === 'Pulado')) {
      continue;
    }
    if (options.scope === 'followup_vencido') {
      const intel = analyzeB2BProspect(p, nowMs, followUpDays);
      if (!intel.followUpDue) continue;
    }
    if (options.scope === 'selecionados') {
      if (!selectedSet || !selectedSet.has(p.id)) continue;
    }

    seenEmails.add(email);
    out.push({ ...p, email });
  }

  return out;
}

export function buildB2BEmailListTxt(prospects: B2BProspect[]): string {
  const seen = new Set<string>();
  const lines: string[] = [];
  for (const p of prospects) {
    const email = normalizeProspectEmail(p.email);
    if (!email || seen.has(email)) continue;
    seen.add(email);
    lines.push(email);
  }
  return lines.join('\n');
}

export function buildB2BEmailListDelimited(
  prospects: B2BProspect[],
  separator: ', ' | '; ' = ', ',
): string {
  const seen = new Set<string>();
  const emails: string[] = [];
  for (const p of prospects) {
    const email = normalizeProspectEmail(p.email);
    if (!email || seen.has(email)) continue;
    seen.add(email);
    emails.push(email);
  }
  return emails.join(separator);
}

export function buildB2BEmailContactsCsv(prospects: B2BProspect[]): string {
  const header = [
    'Email',
    'Responsavel',
    'Empresa',
    'Regiao',
    'Nicho',
    'Status',
    'Dominio',
    'TipoDominio',
    'Site',
    'EnviadoEm',
  ]
    .map(escapeCsvCell)
    .join(';');

  const seen = new Set<string>();
  const rows: string[] = [];
  for (const p of prospects) {
    const email = normalizeProspectEmail(p.email);
    if (!email || seen.has(email)) continue;
    seen.add(email);
    const domain = getProspectEmailDomain(email);
    rows.push(
      [
        email,
        p.responsavel || 'Equipo Directivo',
        p.empresa,
        p.regiao,
        p.nicho,
        p.status,
        domain,
        isCorporateEmailDomain(email) ? 'Corporativo' : 'Webmail',
        p.siteOuRede || p.fonteVerificada || '',
        p.enviadoEm || '',
      ]
        .map(escapeCsvCell)
        .join(';'),
    );
  }

  return `\uFEFF${[header, ...rows].join('\r\n')}`;
}

export function selectNextProspectAfterRemoval(params: {
  allProspects: readonly B2BProspect[];
  visibleQueue: readonly B2BProspect[];
  currentSelectedId: string | null;
  removedIds: readonly string[];
}): string | null {
  const removedSet = new Set(params.removedIds);
  if (
    params.currentSelectedId &&
    !removedSet.has(params.currentSelectedId) &&
    params.allProspects.some((p) => p.id === params.currentSelectedId)
  ) {
    return params.currentSelectedId;
  }

  // Prefer the next adjacent item in the currently visible queue (or previous if last was removed)
  const currentVisibleIdx = params.currentSelectedId
    ? params.visibleQueue.findIndex((p) => p.id === params.currentSelectedId)
    : -1;
  if (currentVisibleIdx >= 0) {
    for (let i = currentVisibleIdx + 1; i < params.visibleQueue.length; i += 1) {
      if (!removedSet.has(params.visibleQueue[i].id)) {
        return params.visibleQueue[i].id;
      }
    }
    for (let i = currentVisibleIdx - 1; i >= 0; i -= 1) {
      if (!removedSet.has(params.visibleQueue[i].id)) {
        return params.visibleQueue[i].id;
      }
    }
  }

  const firstRemainingInQueue = params.visibleQueue.find((p) => !removedSet.has(p.id));
  if (firstRemainingInQueue) return firstRemainingInQueue.id;

  const firstRemainingAnywhere = params.allProspects.find((p) => !removedSet.has(p.id));
  return firstRemainingAnywhere?.id || null;
}

export function partitionProspectsForDeletion(
  prospects: readonly B2BProspect[],
  targetIds: readonly string[],
): { toDelete: B2BProspect[]; remaining: B2BProspect[] } {
  const idSet = new Set(targetIds);
  const toDelete: B2BProspect[] = [];
  const remaining: B2BProspect[] = [];
  for (const item of prospects) {
    if (idSet.has(item.id)) {
      toDelete.push(item);
    } else {
      remaining.push(item);
    }
  }
  return { toDelete, remaining };
}


