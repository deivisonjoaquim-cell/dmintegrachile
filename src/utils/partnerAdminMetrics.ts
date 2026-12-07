import type { Partner, PartnerCategory, PartnerProposal, PartnerTipo } from '../types/domain';
import {
  extractPartnerWebsiteFromMessage,
  isPartnerPublishedPublicly,
  isRecruitmentPartner,
  mapCategoryToPartnerTipo,
  matchesPartnerMacroGroup,
  normalizePartnerExternalUrl,
  PARTNER_MACRO_GROUPS,
  resolvePartnerTipo,
  type PartnerMacroGroupId,
} from './partnerHelpers';
import { buildPartnerValidationSeals } from './trustedPartnersShowcase';

export type PartnerAdminSortBy = 'avaliacao' | 'recentes' | 'nome' | 'publicados' | 'completude';
export type PartnerStatusFilter = 'Todos' | Partner['statusHomologacao'];
export type PartnerVisibilityFilter = 'Todos' | 'publicados' | 'ocultos';
export type PartnerProposalSortBy = 'prioridade' | 'sla_urgencia' | 'recentes' | 'empresa';

export type PartnerFormFocusSection = 'identidade' | 'contato' | 'comercial' | 'midia';

export interface PartnerCompletenessCheck {
  key: string;
  ok: boolean;
  label: string;
  section: PartnerFormFocusSection;
}

export interface PartnerProfileCompleteness {
  scorePct: number;
  filledCount: number;
  totalChecks: number;
  missingLabels: string[];
  checks: PartnerCompletenessCheck[];
  readyToPublish: boolean;
}

export function evaluatePartnerCompleteness(partner: Partner): PartnerProfileCompleteness {
  const hasVisual = Boolean(partner.fotoProfissionalUrl?.trim() || partner.logoUrl?.trim());
  const hasSeals = Array.isArray(partner.selosValidacao) && partner.selosValidacao.length > 0;
  const checks: PartnerCompletenessCheck[] = [
    { key: 'nome', ok: Boolean(partner.nome?.trim()), label: 'Nome', section: 'identidade' },
    {
      key: 'contato',
      ok: Boolean(partner.whatsapp?.trim() || partner.email?.trim()),
      label: 'Contato',
      section: 'contato',
    },
    {
      key: 'cidade',
      ok: Boolean(partner.cidadeRegiao?.trim()),
      label: 'Cidade/Região',
      section: 'contato',
    },
    {
      key: 'descricao',
      ok: Boolean(partner.descricaoPublica?.trim() && partner.descricaoPublica.trim().length >= 20),
      label: 'Descrição pública',
      section: 'identidade',
    },
    {
      key: 'comissao',
      ok: Boolean(partner.tabelaValoresComissao?.trim()),
      label: 'Regra de comissão',
      section: 'comercial',
    },
    { key: 'midia', ok: hasVisual, label: 'Foto/Logo', section: 'midia' },
    { key: 'selos', ok: hasSeals, label: 'Selos de validação', section: 'midia' },
  ];

  const filledCount = checks.filter((c) => c.ok).length;
  const missingLabels = checks.filter((c) => !c.ok).map((c) => c.label);
  const scorePct = Math.round((filledCount / checks.length) * 100);
  const readyToPublish = Boolean(
    partner.nome?.trim() &&
      (partner.whatsapp?.trim() || partner.email?.trim()) &&
      partner.descricaoPublica?.trim(),
  );

  return {
    scorePct,
    filledCount,
    totalChecks: checks.length,
    missingLabels,
    checks,
    readyToPublish,
  };
}

export interface PartnerHealthSummary {
  publishedCount: number;
  hiddenCount: number;
  readyToPublishHiddenCount: number;
  missingWhatsappPublishedCount: number;
  missingPhotoPublishedCount: number;
  missingCommissionCount: number;
}

export function computePartnerHealthSummary(partners: Partner[]): PartnerHealthSummary {
  let publishedCount = 0;
  let hiddenCount = 0;
  let readyToPublishHiddenCount = 0;
  let missingWhatsappPublishedCount = 0;
  let missingPhotoPublishedCount = 0;
  let missingCommissionCount = 0;

  for (const p of partners) {
    if (p.deleted || p.deletedAt) continue;
    const published = isPartnerPublishedPublicly(p);
    if (published) {
      publishedCount++;
      if (!p.whatsapp?.trim()) missingWhatsappPublishedCount++;
      if (!p.fotoProfissionalUrl?.trim() && !p.logoUrl?.trim()) missingPhotoPublishedCount++;
    } else {
      hiddenCount++;
      if (evaluatePartnerCompleteness(p).readyToPublish) {
        readyToPublishHiddenCount++;
      }
    }
    if (!p.tabelaValoresComissao?.trim()) {
      missingCommissionCount++;
    }
  }

  return {
    publishedCount,
    hiddenCount,
    readyToPublishHiddenCount,
    missingWhatsappPublishedCount,
    missingPhotoPublishedCount,
    missingCommissionCount,
  };
}

export interface AdminPartnerDirectoryFilters {
  search: string;
  pais: 'Todos' | 'Brasil' | 'Chile' | 'Ambos';
  categoria: string;
  tipoParceiro: 'Todos' | PartnerTipo;
  macroGroup: PartnerMacroGroupId;
  statusHomologacao: PartnerStatusFilter;
  visibility: PartnerVisibilityFilter;
  incompleteOnly: boolean;
  readyToPublishOnly?: boolean;
  sortBy: PartnerAdminSortBy;
}

export function filterAdminPartners(
  partners: Partner[],
  filters: AdminPartnerDirectoryFilters,
): Partner[] {
  const q = filters.search.trim().toLowerCase();
  const filtered = partners.filter((p) => {
    if (p.deletedAt) return false;
    if (filters.pais !== 'Todos' && p.pais !== filters.pais) return false;
    if (filters.tipoParceiro !== 'Todos' && resolvePartnerTipo(p) !== filters.tipoParceiro) return false;
    if (filters.categoria !== 'Todas' && p.categoria !== filters.categoria) return false;
    if (filters.macroGroup !== 'Todos' && !matchesPartnerMacroGroup(p.categoria, filters.macroGroup)) return false;
    if (filters.statusHomologacao !== 'Todos' && p.statusHomologacao !== filters.statusHomologacao) return false;
    const published = isPartnerPublishedPublicly(p);
    if (filters.visibility === 'publicados' && !published) return false;
    if (filters.visibility === 'ocultos' && published) return false;
    if (filters.incompleteOnly && evaluatePartnerCompleteness(p).scorePct >= 80) return false;
    if (filters.readyToPublishOnly && (published || !evaluatePartnerCompleteness(p).readyToPublish)) return false;
    if (!q) return true;
    const sealsText = Array.isArray(p.selosValidacao) ? p.selosValidacao.join(' ') : '';
    return `${p.nome} ${p.categoria} ${resolvePartnerTipo(p)} ${p.pais} ${p.cidadeRegiao} ${p.contato} ${p.email} ${p.whatsapp} ${p.tabelaValoresComissao} ${p.descricaoPublica} ${sealsText}`
      .toLowerCase()
      .includes(q);
  });
  return sortAdminPartners(filtered, filters.sortBy);
}

function normalizeMatchText(value?: string | null): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function normalizePhoneDigits(value?: string | null): string {
  return String(value || '').replace(/\D/g, '');
}

export interface DuplicatePartnerMatch {
  partner: Partner;
  reasons: string[];
}

export function findPotentialDuplicatePartners(
  partners: Partner[],
  candidate: Partial<Partner>,
): DuplicatePartnerMatch[] {
  const candName = normalizeMatchText(candidate.nome);
  const candEmail = (candidate.email || '').trim().toLowerCase();
  const candPhone = normalizePhoneDigits(candidate.whatsapp);

  if (candName.length < 3 && !candEmail && candPhone.length < 8) {
    return [];
  }

  const matches: DuplicatePartnerMatch[] = [];
  for (const existing of partners) {
    if (candidate.id && existing.id === candidate.id) continue;
    const reasons: string[] = [];

    const existingName = normalizeMatchText(existing.nome);
    if (
      candName.length >= 4 &&
      existingName.length >= 4 &&
      (existingName === candName || existingName.includes(candName) || candName.includes(existingName))
    ) {
      reasons.push('Nome semelhante');
    }

    const existingEmail = (existing.email || '').trim().toLowerCase();
    if (candEmail && existingEmail && candEmail === existingEmail) {
      reasons.push('Mesmo e-mail');
    }

    const existingPhone = normalizePhoneDigits(existing.whatsapp);
    if (candPhone.length >= 8 && existingPhone.length >= 8) {
      const candTail = candPhone.slice(-8);
      const existingTail = existingPhone.slice(-8);
      if (candTail === existingTail) {
        reasons.push('Mesmo WhatsApp');
      }
    }

    if (reasons.length > 0) {
      matches.push({ partner: existing, reasons });
    }
  }

  return matches.slice(0, 4);
}

export interface PartnerDraftValidationResult {
  valid: boolean;
  errors: string[];
  publishWarnings: string[];
}

export function validatePartnerFormDraft(draft: Partial<Partner>): PartnerDraftValidationResult {
  const errors: string[] = [];
  const publishWarnings: string[] = [];

  const nome = (draft.nome || '').trim();
  if (nome.length < 2) {
    errors.push('Informe o nome completo da empresa ou profissional (mínimo 2 caracteres).');
  }

  const email = (draft.email || '').trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    errors.push('O e-mail informado parece inválido. Corrija ou deixe em branco.');
  }

  const site = (draft.siteInstagram || '').trim();
  if (site && !normalizePartnerExternalUrl(site)) {
    errors.push('Site/Instagram inválido. Use https://... ou @usuario.');
  }

  const willPublish =
    Boolean(draft.recomendadoAosClientes) &&
    (draft.statusHomologacao || 'Ativo/Indicado') === 'Ativo/Indicado';

  if (willPublish) {
    if (!(draft.whatsapp || '').trim() && !email) {
      publishWarnings.push('Nenhum canal de contato (WhatsApp ou e-mail) preenchido para clientes na vitrine.');
    }
    if ((draft.descricaoPublica || '').trim().length < 20) {
      publishWarnings.push('Descrição pública curta ou ausente — adicione ao menos 20 caracteres para qualificar o card em /parceiros.');
    }
    if (!(draft.fotoProfissionalUrl || '').trim() && !(draft.logoUrl || '').trim()) {
      publishWarnings.push('Sem foto profissional ou logo — a vitrine exibirá o retrato editorial padrão.');
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    publishWarnings,
  };
}

export interface PartnerPillarCoverage {
  groupId: PartnerMacroGroupId;
  label: string;
  totalCount: number;
  publishedCount: number;
  openProposalCount: number;
  hasGap: boolean;
}

export function computePartnerEcosystemCoverage(
  partners: Partner[],
  proposals: PartnerProposal[] = [],
): PartnerPillarCoverage[] {
  const macroPillars = PARTNER_MACRO_GROUPS.filter((g) => g.id !== 'Todos');
  const openProposals = proposals.filter((prop) => {
    const st = normalizePartnerProposalStatus(prop.status);
    return st === 'Pendente' || st === 'Em Análise';
  });

  return macroPillars.map((group) => {
    const matched = partners.filter((p) => matchesPartnerMacroGroup(p.categoria, group.id));
    const publishedCount = matched.filter((p) => isPartnerPublishedPublicly(p)).length;
    const openProposalCount = openProposals.filter((prop) =>
      matchesPartnerMacroGroup(prop.categoria, group.id),
    ).length;
    return {
      groupId: group.id,
      label: group.labelPt,
      totalCount: matched.length,
      publishedCount,
      openProposalCount,
      hasGap: publishedCount === 0,
    };
  });
}

export function sortAdminPartners(partners: Partner[], sortBy: PartnerAdminSortBy): Partner[] {
  const copy = [...partners];
  copy.sort((a, b) => {
    if (sortBy === 'nome') {
      return a.nome.localeCompare(b.nome, 'pt-BR');
    }
    if (sortBy === 'publicados') {
      const pubDiff = Number(isPartnerPublishedPublicly(b)) - Number(isPartnerPublishedPublicly(a));
      if (pubDiff !== 0) return pubDiff;
      return (b.avaliacao || 0) - (a.avaliacao || 0);
    }
    if (sortBy === 'completude') {
      const compDiff = evaluatePartnerCompleteness(b).scorePct - evaluatePartnerCompleteness(a).scorePct;
      if (compDiff !== 0) return compDiff;
      return a.nome.localeCompare(b.nome, 'pt-BR');
    }
    if (sortBy === 'recentes') {
      const tB = Date.parse(b.updatedAt || b.createdAt || '') || 0;
      const tA = Date.parse(a.updatedAt || a.createdAt || '') || 0;
      if (tB !== tA) return tB - tA;
      return a.nome.localeCompare(b.nome, 'pt-BR');
    }
    // Default: avaliacao
    const ratingDiff = (b.avaliacao || 0) - (a.avaliacao || 0);
    if (ratingDiff !== 0) return ratingDiff;
    return Number(isPartnerPublishedPublicly(b)) - Number(isPartnerPublishedPublicly(a));
  });
  return copy;
}

export type PartnerCommLang = 'pt-BR' | 'es' | 'en';

export function buildClientPartnerReferralMessage(
  partner: Partner,
  empresaName = 'D&M Integra Chile',
  lang: PartnerCommLang = 'pt-BR',
): string {
  const cityText = partner.cidadeRegiao ? ` (${partner.cidadeRegiao} · ${partner.pais})` : ` (${partner.pais})`;

  if (lang === 'en') {
    const contactLineEn = partner.whatsapp
      ? `Partner WhatsApp: ${partner.whatsapp}`
      : partner.email
        ? `Partner Email: ${partner.email}`
        : 'Contact details available in our accredited partners showcase.';

    const scopeDisclaimerEn =
      partner.categoria === 'Imobiliária'
        ? 'D&M Integra Chile focuses exclusively on immigration advisory (SERMIG Visa & RUT) and connects you directly with independent real estate specialists for direct negotiation.'
        : isRecruitmentPartner(partner)
          ? 'D&M Integra Chile focuses exclusively on immigration advisory (SERMIG Visa & RUT) and facilitates direct contact with independent HR consultancies to support your employability in Chile.'
          : 'D&M Integra Chile focuses exclusively on immigration advisory (SERMIG Visa & RUT); this is a curated referral to an independent accredited specialist.';

    return (
      `Verified Partner Referral — ${empresaName}\n\n` +
      `Professional/Company: ${partner.nome}\n` +
      `Specialty: ${partner.categoria}${cityText}\n` +
      `${contactLineEn}\n` +
      `${partner.siteInstagram ? `Website/Instagram: ${partner.siteInstagram}\n` : ''}` +
      `${partner.descricaoPublica ? `\nAbout the service: ${partner.descricaoPublica}\n` : ''}` +
      `\n${scopeDisclaimerEn}`
    );
  }

  if (lang === 'es') {
    const contactLineEs = partner.whatsapp
      ? `WhatsApp del aliado: ${partner.whatsapp}`
      : partner.email
        ? `Correo del aliado: ${partner.email}`
        : 'Contacto disponible en nuestra vitrina de aliados.';

    const scopeDisclaimerEs =
      partner.categoria === 'Imobiliária'
        ? 'D&M Integra Chile actúa exclusivamente en la asesoría migratoria (Visa SERMIG y RUT) y le conecta directamente con corredores inmobiliarios independientes de confianza, con negociación y contratación directas.'
        : isRecruitmentPartner(partner)
          ? 'D&M Integra Chile actúa exclusivamente en la asesoría migratoria (Visa SERMIG y RUT) y facilita el contacto directo con consultoras de RR.HH. independientes para apoyar su empleabilidad en Chile.'
          : 'D&M Integra Chile actúa exclusivamente en la asesoría migratoria (Visa SERMIG y RUT); esta es una derivación seleccionada hacia un profesional independiente aliado.';

    return (
      `Derivación de Aliado Verificado — ${empresaName}\n\n` +
      `Profesional/Empresa: ${partner.nome}\n` +
      `Especialidad: ${partner.categoria}${cityText}\n` +
      `${contactLineEs}\n` +
      `${partner.siteInstagram ? `Sitio/Instagram: ${partner.siteInstagram}\n` : ''}` +
      `${partner.descricaoPublica ? `\nSobre el servicio: ${partner.descricaoPublica}\n` : ''}` +
      `\n${scopeDisclaimerEs}`
    );
  }

  const contactLine = partner.whatsapp
    ? `WhatsApp do parceiro: ${partner.whatsapp}`
    : partner.email
      ? `E-mail do parceiro: ${partner.email}`
      : 'Contato disponível na vitrine de parceiros.';

  const scopeDisclaimer =
    partner.categoria === 'Imobiliária'
      ? 'A D&M Integra Chile atua na assessoria de imigração (Visto e RUT) e conecta você diretamente a parceiros imobiliários independentes de confiança, com negociação e contratação diretas.'
      : isRecruitmentPartner(partner)
        ? 'A D&M Integra Chile atua na assessoria de imigração (Visto e RUT) e faz a ponte com empresas de RH independentes para apoiar sua recolocação no Chile.'
        : 'A D&M Integra Chile atua na assessoria de imigração (Visto e RUT); esta é uma indicação curada de profissional independente parceiro.';

  return (
    `Indicação de Parceiro Verificado — ${empresaName}\n\n` +
    `Profissional/Empresa: ${partner.nome}\n` +
    `Especialidade: ${partner.categoria}${cityText}\n` +
    `${contactLine}\n` +
    `${partner.siteInstagram ? `Site/Instagram: ${partner.siteInstagram}\n` : ''}` +
    `${partner.descricaoPublica ? `\nSobre o serviço: ${partner.descricaoPublica}\n` : ''}` +
    `\n${scopeDisclaimer}`
  );
}

export function buildPartnerOnboardingMessage(
  partner: Partner,
  empresaName = 'D&M Integra Chile',
  lang: PartnerCommLang = 'pt-BR',
): string {
  const contactName = partner.contato?.trim() || partner.nome;
  const published = isPartnerPublishedPublicly(partner);
  if (lang === 'en') {
    return [
      `Hello ${contactName},`,
      '',
      published
        ? `We are pleased to confirm that ${partner.nome} is now accredited and live on the official partner showcase of ${empresaName}!`
        : `We are moving forward with accrediting ${partner.nome} in the independent partner network of ${empresaName}.`,
      '',
      'You can view our institutional partner showcase at: https://dmintegrachile.vercel.app/parceiros',
      'If you would like to update your professional photo, logo, service area, or public description, just reply here.',
      '',
      `Best regards,\n${empresaName} Team`,
    ].join('\n');
  }
  if (lang === 'es') {
    return [
      `Hola ${contactName},`,
      '',
      published
        ? `¡Nos complace confirmar que ${partner.nome} ya está homologado y publicado en la vitrina oficial de aliados de ${empresaName}!`
        : `Estamos avanzando con la homologación de ${partner.nome} en la red de aliados independientes de ${empresaName}.`,
      '',
      'Pueden revisar la vitrina institucional en: https://dmintegrachile.vercel.app/parceiros',
      'Si desean actualizar foto profesional, logotipo, zona de atención o descripción pública, solo respóndannos por este canal.',
      '',
      `Un cordial saludo,\nEquipo ${empresaName}`,
    ].join('\n');
  }

  return [
    `Olá ${contactName},`,
    '',
    published
      ? `Confirmamos que ${partner.nome} já está homologado(a) e publicado(a) na vitrine oficial de parceiros da ${empresaName}!`
      : `Estamos avançando com a homologação de ${partner.nome} na rede de parceiros independentes da ${empresaName}.`,
    '',
    'Você pode conferir a vitrine institucional em: https://dmintegrachile.vercel.app/parceiros',
    'Caso queira atualizar foto profissional, logo, região de atendimento ou descrição pública, basta nos responder por aqui.',
    '',
    `Abraços,\nEquipe ${empresaName}`,
  ].join('\n');
}

export type ProposalReplyTone = 'triagem' | 'aprovado' | 'arquivado';

export function buildProposalResponseMessage(
  proposal: PartnerProposal,
  tone: ProposalReplyTone,
  empresaName = 'D&M Integra Chile',
): { subject: string; body: string } {
  const contact = proposal.responsavel?.trim() || proposal.nome_empresa;
  if (tone === 'aprovado') {
    return {
      subject: `Parceria Aprovada · ${empresaName} & ${proposal.nome_empresa}`,
      body: [
        `Olá ${contact},`,
        '',
        `Temos o prazer de informar que a candidatura de ${proposal.nome_empresa} foi aprovada na curadoria de parceiros independentes da ${empresaName}.`,
        '',
        'Seu perfil já está pronto para integrar nossa vitrine oficial (https://dmintegrachile.vercel.app/parceiros) e receber indicações diretas de clientes em processo de imigração para o Chile.',
        'Caso queira enviar logotipo/foto profissional atualizada ou ajustar algum detalhe da descrição pública, basta responder esta mensagem.',
        '',
        `Atenciosamente,\nEquipe ${empresaName}`,
      ].join('\n'),
    };
  }
  if (tone === 'arquivado') {
    return {
      subject: `Retorno sobre proposta de parceria · ${empresaName}`,
      body: [
        `Olá ${contact},`,
        '',
        `Agradecemos o interesse de ${proposal.nome_empresa} em integrar a rede de parceiros da ${empresaName}.`,
        'Neste momento nossa curadoria está com a grade da sua região/especialidade atendida, mas mantivemos o seu cadastro em nosso banco para futuras rodadas de expansão.',
        '',
        `Atenciosamente,\nEquipe ${empresaName}`,
      ].join('\n'),
    };
  }
  return {
    subject: `Em análise · Proposta de parceria ${proposal.nome_empresa} (${empresaName})`,
    body: [
      `Olá ${contact},`,
      '',
      `Recebemos a proposta de parceria de ${proposal.nome_empresa} (${proposal.categoria}) e já iniciamos a análise da equipe ${empresaName}.`,
      'Para concluirmos a homologação com agilidade, poderiam confirmar o tempo médio de resposta aos clientes indicados e se possuem atendimento em português/espanhol?',
      '',
      `Atenciosamente,\nEquipe ${empresaName}`,
    ].join('\n'),
  };
}

export function buildPartnerWhatsappDirectUrl(whatsapp?: string | null, prefillText?: string): string | null {
  const digits = String(whatsapp || '').replace(/\D/g, '');
  if (digits.length < 8) return null;
  if (prefillText && prefillText.trim()) {
    return `https://wa.me/${digits}?text=${encodeURIComponent(prefillText.trim().slice(0, 1800))}`;
  }
  return `https://wa.me/${digits}`;
}

export function buildPartnerGmailDirectUrl(params: {
  to?: string | null;
  subject: string;
  body: string;
}): string | null {
  const email = String(params.to || '').trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return null;
  const qs = new URLSearchParams({
    view: 'cm',
    fs: '1',
    to: email,
    su: params.subject.trim().slice(0, 220),
    body: params.body.trim().slice(0, 2800),
  });
  return `https://mail.google.com/mail/?${qs.toString()}`;
}

export function resolveFirstMissingPartnerSection(partner: Partner): PartnerFormFocusSection {
  if (!partner.nome?.trim() || !partner.descricaoPublica?.trim() || partner.descricaoPublica.trim().length < 20) {
    return 'identidade';
  }
  if ((!partner.whatsapp?.trim() && !partner.email?.trim()) || !partner.cidadeRegiao?.trim()) {
    return 'contato';
  }
  if (!partner.tabelaValoresComissao?.trim()) {
    return 'comercial';
  }
  return 'midia';
}

export function getPublishedPartnersWithWarnings(partners: Partner[]): Array<{
  partner: Partner;
  warnings: string[];
}> {
  const flagged: Array<{ partner: Partner; warnings: string[] }> = [];
  for (const partner of partners) {
    if (!isPartnerPublishedPublicly(partner)) continue;
    const { publishWarnings } = validatePartnerFormDraft(partner);
    if (publishWarnings.length > 0) {
      flagged.push({ partner, warnings: publishWarnings });
    }
  }
  return flagged;
}

export interface PartnerCurrencyBreakdownRow {
  moeda: 'CLP' | 'BRL' | 'USD';
  count: number;
  publishedCount: number;
  pct: number;
}

export function computePartnerCurrencyBreakdown(partners: Partner[]): PartnerCurrencyBreakdownRow[] {
  const total = partners.length;
  return (['CLP', 'BRL', 'USD'] as const).map((moeda) => {
    const matched = partners.filter((p) => p.moedaNegociacao === moeda);
    const publishedCount = matched.filter((p) => isPartnerPublishedPublicly(p)).length;
    return {
      moeda,
      count: matched.length,
      publishedCount,
      pct: total > 0 ? Math.round((matched.length / total) * 100) : 0,
    };
  });
}

export interface PartnerQuickTemplate {
  id: string;
  label: string;
  categoria: PartnerCategory;
  tipoParceiro: PartnerTipo;
  pais: 'Brasil' | 'Chile' | 'Ambos';
  cidadeRegiao: string;
  moedaNegociacao: 'BRL' | 'CLP' | 'USD';
  descricaoPublica: string;
  condicoesParceria: string;
  selosValidacao: string[];
}

export const PARTNER_QUICK_TEMPLATES: PartnerQuickTemplate[] = [
  {
    id: 'tpl_rh_cl',
    label: 'Empresa de RH / Recrutamento (Chile)',
    categoria: 'Recrutamento / RH',
    tipoParceiro: 'Recrutamento/RH',
    pais: 'Chile',
    cidadeRegiao: 'Las Condes / Providencia, Santiago · Remoto',
    moedaNegociacao: 'CLP',
    descricaoPublica:
      'Consultoria independente de recrutamento, headhunting e empregabilidade especializada na recolocação de brasileiros com Visto e RUT no mercado chileno (adaptação de CV, LinkedIn e entrevistas).',
    condicoesParceria:
      'Atuação independente voltada a empregabilidade e seleção; sem garantia automática de vaga.',
    selosValidacao: [
      'Selo Curadoria D&M',
      'Especialista em Recolocação CL',
      'Atendimento em Português',
    ],
  },
  {
    id: 'tpl_imobiliaria_cl',
    label: 'Imobiliária / Corretor (Santiago)',
    categoria: 'Imobiliária',
    tipoParceiro: 'Imobiliário',
    pais: 'Chile',
    cidadeRegiao: 'Providencia / Las Condes, Santiago',
    moedaNegociacao: 'CLP',
    descricaoPublica:
      'Corretor independente indicado para apoiar brasileiros na busca de imóveis, visitas e conferência de contrato de locação em Santiago.',
    condicoesParceria: 'Atuação 100% independente da assessoria migratória (apenas ponte de indicação).',
    selosValidacao: ['Selo Curadoria D&M', 'Ponte de Indicação Direta', 'Atuação Local no Chile'],
  },
  {
    id: 'tpl_juridico_cl',
    label: 'Advogado / Jurídico Binacional',
    categoria: 'Escritório de Advocacia',
    tipoParceiro: 'Jurídico',
    pais: 'Ambos',
    cidadeRegiao: 'Las Condes, Santiago · São Paulo',
    moedaNegociacao: 'USD',
    descricaoPublica:
      'Assessoria jurídica independente para contratos internacionais, estrutura societária e planejamento patrimonial Brasil–Chile.',
    condicoesParceria: 'Primeira triagem com condição diferenciada para clientes indicados pela D&M.',
    selosValidacao: ['Selo Curadoria D&M', 'Atuação Brasil–Chile', 'Registro Profissional Ativo'],
  },
  {
    id: 'tpl_tradutor_br',
    label: 'Tradutor Juramentado (BR)',
    categoria: 'Tradutor Juramentado',
    tipoParceiro: 'Documental',
    pais: 'Brasil',
    cidadeRegiao: 'Atendimento Nacional (Online)',
    moedaNegociacao: 'BRL',
    descricaoPublica:
      'Traduções juramentadas de certidões civis, diplomas e antecedentes no padrão exigido para protocolos migratórios no Chile.',
    condicoesParceria: 'Prazo expresso e envio digital assinado com certificado ICP-Brasil.',
    selosValidacao: ['Selo Curadoria D&M', 'Registro Profissional Ativo', 'Contratação 100% Direta'],
  },
  {
    id: 'tpl_contabil_cl',
    label: 'Contabilidade & Câmbio / SpA',
    categoria: 'Contabilidade / Abertura Empresa',
    tipoParceiro: 'Contabilidade',
    pais: 'Chile',
    cidadeRegiao: 'Santiago Centro / Providencia',
    moedaNegociacao: 'CLP',
    descricaoPublica:
      'Apoio independente para abertura de SpA, RUT empresarial, início de atividades no SII e orientação tributária para brasileiros no Chile.',
    condicoesParceria: 'Atendimento em português e espanhol para clientes indicados.',
    selosValidacao: ['Selo Curadoria D&M', 'Atuação Local no Chile', 'Atendimento em Português'],
  },
];

function csvEscape(val: string | number | boolean | undefined | null): string {
  const raw = String(val ?? '');
  // Guard against spreadsheet formula injection without altering normal phone numbers starting with '+' if followed by digits/spaces? Actually prefixing leading =, +, -, @, \t, \r is standard safe CSV protection
  const str = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildPartnersCsv(partners: Partner[]): string {
  const headers = [
    'Nome',
    'Tipo',
    'Categoria',
    'Pais',
    'Cidade/Regiao',
    'Status Homologacao',
    'Vitrine Publica',
    'Avaliacao',
    'Selos de Validacao',
    'Contato',
    'WhatsApp',
    'Email',
    'Moeda',
    'Comissao Interna',
    'Condicoes Parceria',
  ];
  const rows = partners.map((p) => [
    p.nome,
    resolvePartnerTipo(p),
    p.categoria,
    p.pais,
    p.cidadeRegiao || '',
    p.statusHomologacao,
    isPartnerPublishedPublicly(p) ? 'Publicado' : 'Oculto',
    Number(p.avaliacao || 5).toFixed(1),
    Array.isArray(p.selosValidacao) ? p.selosValidacao.join(' | ') : '',
    p.contato || '',
    p.whatsapp || '',
    p.email || '',
    p.moedaNegociacao,
    p.tabelaValoresComissao || '',
    p.condicoesParceria || '',
  ]);

  return [headers, ...rows].map((row) => row.map(csvEscape).join(',')).join('\n');
}

export function buildPartnerProposalsCsv(proposals: PartnerProposal[]): string {
  const headers = [
    'Empresa',
    'Responsavel',
    'Categoria',
    'Pais',
    'Cidade',
    'Status',
    'WhatsApp',
    'Email',
    'Moeda',
    'Proposta',
    'Decisao Consultor',
    'Criado Em',
  ];
  const rows = proposals.map((p) => [
    p.nome_empresa,
    p.responsavel || '',
    p.categoria,
    p.pais,
    p.cidade || '',
    normalizePartnerProposalStatus(p.status),
    p.whatsapp || '',
    p.email || '',
    p.moeda,
    p.proposta || '',
    p.decisaoConsultor || '',
    p.createdAt || '',
  ]);

  return [headers, ...rows].map((row) => row.map(csvEscape).join(',')).join('\n');
}

export interface ProposalPipelineCounts {
  total: number;
  Pendente: number;
  'Em Análise': number;
  Aprovado: number;
  Arquivado: number;
  openCount: number;
  conversionRatePct: number;
}

export const PARTNER_PROPOSAL_STATUSES: readonly PartnerProposal['status'][] = [
  'Pendente',
  'Em Análise',
  'Aprovado',
  'Arquivado',
] as const;

export const PROPOSAL_PIPELINE_ORDER: readonly PartnerProposal['status'][] = PARTNER_PROPOSAL_STATUSES;

export interface PartnerProposalStatusMeta {
  status: PartnerProposal['status'];
  label: string;
  shortLabel: string;
  description: string;
  isOpen: boolean;
  stepNumber: number;
  nextRecommended?: PartnerProposal['status'];
}

export const PARTNER_PROPOSAL_STATUS_META: Record<PartnerProposal['status'], PartnerProposalStatusMeta> = {
  Pendente: {
    status: 'Pendente',
    label: 'Pendente',
    shortLabel: 'Pendente',
    description: 'Nova candidatura aguardando primeira triagem da equipe.',
    isOpen: true,
    stepNumber: 1,
    nextRecommended: 'Em Análise',
  },
  'Em Análise': {
    status: 'Em Análise',
    label: 'Em Análise',
    shortLabel: 'Em Análise',
    description: 'Em validação documental, referências e condições comerciais.',
    isOpen: true,
    stepNumber: 2,
    nextRecommended: 'Aprovado',
  },
  Aprovado: {
    status: 'Aprovado',
    label: 'Aprovado',
    shortLabel: 'Aprovado',
    description: 'Parceiro homologado e pronto/publicado na rede de indicações.',
    isOpen: false,
    stepNumber: 3,
  },
  Arquivado: {
    status: 'Arquivado',
    label: 'Arquivado',
    shortLabel: 'Arquivado',
    description: 'Candidatura arquivada no histórico (pode ser reaberta a qualquer momento).',
    isOpen: false,
    stepNumber: 4,
  },
};

/**
 * Normaliza status atuais e legados ('Nova' -> 'Pendente', 'Aprovada' -> 'Aprovado',
 * 'Recusada' -> 'Arquivado') para o fluxo canônico de 4 etapas.
 */
export function normalizePartnerProposalStatus(raw?: string | null): PartnerProposal['status'] {
  const value = String(raw || '').trim();
  if (value === 'Em Análise' || value === 'Em analise' || value === 'Em análise') {
    return 'Em Análise';
  }
  if (value === 'Aprovado' || value === 'Aprovada') {
    return 'Aprovado';
  }
  if (value === 'Arquivado' || value === 'Arquivada' || value === 'Recusada' || value === 'Recusado') {
    return 'Arquivado';
  }
  return 'Pendente';
}

export function normalizePartnerProposalRecord(
  proposal: Omit<PartnerProposal, 'status'> & { status?: string | null },
): PartnerProposal {
  return {
    ...proposal,
    status: normalizePartnerProposalStatus(proposal.status),
  };
}

export function getAvailableStatusTransitions(
  current: PartnerProposal['status'],
): PartnerProposal['status'][] {
  const normalized = normalizePartnerProposalStatus(current);
  return PARTNER_PROPOSAL_STATUSES.filter((st) => st !== normalized);
}

export function getProposalWaitingDays(
  proposal: Pick<PartnerProposal, 'status' | 'createdAt'>,
  nowMs: number = Date.now(),
): number | null {
  const st = normalizePartnerProposalStatus(proposal.status);
  if (st !== 'Pendente' && st !== 'Em Análise') return null;
  const createdMs = Date.parse(proposal.createdAt || '');
  if (!Number.isFinite(createdMs)) return null;
  const diffDays = Math.floor((nowMs - createdMs) / 86400000);
  return Math.max(0, diffDays);
}

export function computeProposalPipelineCounts(
  proposals: Array<{ status?: string | null }>,
): ProposalPipelineCounts {
  const counts: ProposalPipelineCounts = {
    total: proposals.length,
    Pendente: 0,
    'Em Análise': 0,
    Aprovado: 0,
    Arquivado: 0,
    openCount: 0,
    conversionRatePct: 0,
  };

  for (const prop of proposals) {
    const status = normalizePartnerProposalStatus(prop.status);
    counts[status]++;
  }

  counts.openCount = counts.Pendente + counts['Em Análise'];
  const decided = counts.Aprovado + counts.Arquivado;
  counts.conversionRatePct = decided > 0 ? Math.round((counts.Aprovado / decided) * 100) : 0;

  return counts;
}

export interface AdminProposalFilters {
  search: string;
  status: 'Todas' | PartnerProposal['status'];
  pais?: 'Todos' | 'Brasil' | 'Chile' | 'Ambos';
  macroGroup?: PartnerMacroGroupId;
  urgentSlaOnly?: boolean;
  sortBy?: PartnerProposalSortBy;
}

export function countUrgentSlaProposals(
  proposals: Array<Pick<PartnerProposal, 'status' | 'createdAt'>>,
  thresholdDays = 3,
  nowMs: number = Date.now(),
): number {
  let count = 0;
  for (const prop of proposals) {
    const days = getProposalWaitingDays(prop, nowMs);
    if (days !== null && days >= thresholdDays) count++;
  }
  return count;
}

export function filterAdminProposals(
  proposals: PartnerProposal[],
  filters: AdminProposalFilters,
  nowMs: number = Date.now(),
): PartnerProposal[] {
  const q = filters.search.trim().toLowerCase();
  const sortBy = filters.sortBy || 'prioridade';
  const normalizedList = proposals.map((p) => normalizePartnerProposalRecord(p));
  const filtered = normalizedList.filter((p) => {
    if (filters.status !== 'Todas' && p.status !== filters.status) return false;
    if (filters.pais && filters.pais !== 'Todos' && p.pais !== filters.pais) return false;
    if (filters.macroGroup && filters.macroGroup !== 'Todos' && !matchesPartnerMacroGroup(p.categoria, filters.macroGroup)) {
      return false;
    }
    if (filters.urgentSlaOnly) {
      const waitDays = getProposalWaitingDays(p, nowMs);
      if (waitDays === null || waitDays < 3) return false;
    }
    if (!q) return true;
    const haystack = `${p.nome_empresa} ${p.responsavel} ${p.categoria} ${p.pais} ${p.cidade} ${p.email} ${p.proposta} ${p.mensagem}`.toLowerCase();
    return haystack.includes(q);
  });

  const rank = (st: PartnerProposal['status']) =>
    st === 'Pendente' ? 0 : st === 'Em Análise' ? 1 : st === 'Aprovado' ? 2 : 3;

  return [...filtered].sort((a, b) => {
    if (sortBy === 'empresa') {
      return a.nome_empresa.localeCompare(b.nome_empresa, 'pt-BR');
    }
    if (sortBy === 'recentes') {
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    }
    if (sortBy === 'sla_urgencia') {
      const rankDiff = rank(a.status) - rank(b.status);
      if (rankDiff !== 0) return rankDiff;
      const isOpen = a.status === 'Pendente' || a.status === 'Em Análise';
      // Mais antigas primeiro para filas abertas (prioridade de SLA)
      return isOpen
        ? (a.createdAt || '').localeCompare(b.createdAt || '')
        : (b.createdAt || '').localeCompare(a.createdAt || '');
    }
    // Default: prioridade (Pendente -> Em Análise -> Aprovado -> Arquivado, mais recentes primeiro)
    const rankDiff = rank(a.status) - rank(b.status);
    if (rankDiff !== 0) return rankDiff;
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });
}

export function buildPartnerDraftFromProposal(
  prop: PartnerProposal,
  partnerId: string,
): Partner {
  const { siteInstagram: extractedSite, cleanedMessage } = extractPartnerWebsiteFromMessage(prop.mensagem);
  return {
    id: partnerId,
    nome: String(prop.nome_empresa || '').slice(0, 200),
    tipoPessoa: 'Pessoa Jurídica',
    categoria: prop.categoria,
    tipoParceiro: mapCategoryToPartnerTipo(prop.categoria),
    pais: prop.pais,
    cidadeRegiao: prop.cidade || '',
    contato: prop.responsavel || '',
    whatsapp: String(prop.whatsapp || '').slice(0, 40),
    email: prop.email || '',
    siteInstagram: extractedSite.slice(0, 300),
    logoUrl: (prop.logoUrl || '').trim().slice(0, 800000),
    fotoProfissionalUrl: '',
    selosValidacao: buildPartnerValidationSeals(
      { categoria: prop.categoria, pais: prop.pais, avaliacao: 5 },
      'pt-BR',
    ),
    moedaNegociacao: prop.moeda,
    tabelaValoresComissao: String(prop.proposta || '').slice(0, 2000),
    condicoesParceria: String(cleanedMessage || prop.proposta || '').slice(0, 2000),
    recomendadoAosClientes: true,
    avaliacao: 5,
    statusHomologacao: 'Ativo/Indicado',
    descricaoPublica: String(prop.textoIndicacao || cleanedMessage || prop.proposta || '').slice(0, 1000),
    observacoes: String(prop.observacoesInternas || prop.parecerIa || 'Convertido a partir de proposta recebida no site.').slice(0, 3000),
  };
}

export function buildEcosystemGapDraft(
  groupId: Exclude<PartnerMacroGroupId, 'Todos'>,
  partnerId: string,
): Partial<Partner> {
  const tplMatch = PARTNER_QUICK_TEMPLATES.find((tpl) => {
    if (groupId === 'RH') return tpl.id === 'tpl_rh_cl';
    if (groupId === 'Imobiliario') return tpl.id === 'tpl_imobiliaria_cl';
    if (groupId === 'Juridico') return tpl.id === 'tpl_juridico_cl';
    if (groupId === 'Documental') return tpl.id === 'tpl_tradutor_br';
    if (groupId === 'Financeiro') return tpl.id === 'tpl_contabil_cl';
    return false;
  });

  if (tplMatch) {
    return {
      id: partnerId,
      nome: '',
      tipoPessoa: 'Pessoa Jurídica',
      categoria: tplMatch.categoria,
      tipoParceiro: tplMatch.tipoParceiro,
      pais: tplMatch.pais,
      cidadeRegiao: tplMatch.cidadeRegiao,
      moedaNegociacao: tplMatch.moedaNegociacao,
      descricaoPublica: tplMatch.descricaoPublica,
      condicoesParceria: tplMatch.condicoesParceria,
      selosValidacao: tplMatch.selosValidacao,
      recomendadoAosClientes: true,
      avaliacao: 5,
      statusHomologacao: 'Ativo/Indicado',
    };
  }

  const group = PARTNER_MACRO_GROUPS.find((g) => g.id === groupId);
  const categoria: PartnerCategory = group?.categories[0] || 'Outro';
  return {
    id: partnerId,
    nome: '',
    tipoPessoa: 'Pessoa Jurídica',
    categoria,
    tipoParceiro: mapCategoryToPartnerTipo(categoria),
    pais: 'Chile',
    cidadeRegiao: 'Santiago, Chile',
    moedaNegociacao: 'CLP',
    recomendadoAosClientes: true,
    avaliacao: 5,
    statusHomologacao: 'Ativo/Indicado',
  };
}
