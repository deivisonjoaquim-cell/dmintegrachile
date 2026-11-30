import type { Partner, PartnerCategory, PartnerProposal, PartnerTipo } from '../types/domain';
import {
  extractPartnerWebsiteFromMessage,
  isPartnerPublishedPublicly,
  isRecruitmentPartner,
  mapCategoryToPartnerTipo,
  matchesPartnerMacroGroup,
  PARTNER_MACRO_GROUPS,
  resolvePartnerTipo,
  type PartnerMacroGroupId,
} from './partnerHelpers';
import { buildPartnerValidationSeals } from './trustedPartnersShowcase';

export type PartnerAdminSortBy = 'avaliacao' | 'recentes' | 'nome' | 'publicados' | 'completude';

export interface PartnerProfileCompleteness {
  scorePct: number;
  filledCount: number;
  totalChecks: number;
  missingLabels: string[];
  readyToPublish: boolean;
}

export function evaluatePartnerCompleteness(partner: Partner): PartnerProfileCompleteness {
  const hasVisual = Boolean(partner.fotoProfissionalUrl?.trim() || partner.logoUrl?.trim());
  const hasSeals = Array.isArray(partner.selosValidacao) && partner.selosValidacao.length > 0;
  const checks: Array<{ ok: boolean; label: string }> = [
    { ok: Boolean(partner.nome?.trim()), label: 'Nome' },
    { ok: Boolean(partner.whatsapp?.trim() || partner.email?.trim()), label: 'Contato' },
    { ok: Boolean(partner.cidadeRegiao?.trim()), label: 'Cidade/Região' },
    { ok: Boolean(partner.descricaoPublica?.trim() && partner.descricaoPublica.trim().length >= 20), label: 'Descrição pública' },
    { ok: Boolean(partner.tabelaValoresComissao?.trim()), label: 'Regra de comissão' },
    { ok: hasVisual, label: 'Foto/Logo' },
    { ok: hasSeals, label: 'Selos de validação' },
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
    readyToPublish,
  };
}

export interface PartnerPillarCoverage {
  groupId: PartnerMacroGroupId;
  label: string;
  totalCount: number;
  publishedCount: number;
  hasGap: boolean;
}

export function computePartnerEcosystemCoverage(partners: Partner[]): PartnerPillarCoverage[] {
  const macroPillars = PARTNER_MACRO_GROUPS.filter((g) => g.id !== 'Todos');
  return macroPillars.map((group) => {
    const matched = partners.filter((p) => matchesPartnerMacroGroup(p.categoria, group.id));
    const publishedCount = matched.filter((p) => isPartnerPublishedPublicly(p)).length;
    return {
      groupId: group.id,
      label: group.labelPt,
      totalCount: matched.length,
      publishedCount,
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

export function buildClientPartnerReferralMessage(partner: Partner, empresaName = 'D&M Integra Chile'): string {
  const cityText = partner.cidadeRegiao ? ` (${partner.cidadeRegiao} · ${partner.pais})` : ` (${partner.pais})`;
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
  const str = String(val ?? '');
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

export interface ProposalPipelineCounts {
  total: number;
  Nova: number;
  'Em Análise': number;
  Aprovada: number;
  Recusada: number;
  openCount: number;
  conversionRatePct: number;
}

export const PROPOSAL_PIPELINE_ORDER: readonly PartnerProposal['status'][] = [
  'Nova',
  'Em Análise',
  'Aprovada',
  'Recusada',
] as const;

export function computeProposalPipelineCounts(
  proposals: Array<Pick<PartnerProposal, 'status'>>,
): ProposalPipelineCounts {
  const counts: ProposalPipelineCounts = {
    total: proposals.length,
    Nova: 0,
    'Em Análise': 0,
    Aprovada: 0,
    Recusada: 0,
    openCount: 0,
    conversionRatePct: 0,
  };

  for (const prop of proposals) {
    if (prop.status === 'Nova') counts.Nova++;
    else if (prop.status === 'Em Análise') counts['Em Análise']++;
    else if (prop.status === 'Aprovada') counts.Aprovada++;
    else if (prop.status === 'Recusada') counts.Recusada++;
  }

  counts.openCount = counts.Nova + counts['Em Análise'];
  const decided = counts.Aprovada + counts.Recusada;
  counts.conversionRatePct = decided > 0 ? Math.round((counts.Aprovada / decided) * 100) : 0;

  return counts;
}

export interface AdminProposalFilters {
  search: string;
  status: 'Todas' | PartnerProposal['status'];
  pais?: 'Todos' | 'Brasil' | 'Chile' | 'Ambos';
}

export function filterAdminProposals(
  proposals: PartnerProposal[],
  filters: AdminProposalFilters,
): PartnerProposal[] {
  const q = filters.search.trim().toLowerCase();
  const filtered = proposals.filter((p) => {
    if (filters.status !== 'Todas' && p.status !== filters.status) return false;
    if (filters.pais && filters.pais !== 'Todos' && p.pais !== filters.pais) return false;
    if (!q) return true;
    const haystack = `${p.nome_empresa} ${p.responsavel} ${p.categoria} ${p.pais} ${p.cidade} ${p.email} ${p.proposta} ${p.mensagem}`.toLowerCase();
    return haystack.includes(q);
  });

  return [...filtered].sort((a, b) => {
    const rank = (st: PartnerProposal['status']) =>
      st === 'Nova' ? 0 : st === 'Em Análise' ? 1 : st === 'Aprovada' ? 2 : 3;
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

