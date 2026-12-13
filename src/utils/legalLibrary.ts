import type { LegalSource, LegalSourceType, VisaCategory } from '../types/domain';

export type VisaLibraryGroupId =
  | 'all'
  | 'meu_visto'
  | 'mercosul'
  | 'temporal'
  | 'familiar'
  | 'prorrogacao_definitiva'
  | 'turismo';

export type LegalDocKindFilter =
  | 'all'
  | 'circulares_sermig'
  | 'guias_portais'
  | 'leis_decretos'
  | 'acordos';

export type LegalFileFormatFilter =
  | 'all'
  | 'pdf'
  | 'portal_oficial'
  | 'texto_integral'
  | 'circular_resolucao';

export type LegalExpirationFilter =
  | 'all'
  | 'vigente'
  | 'expirando_90d'
  | 'expirada_revogada'
  | 'revisao_pendente';

export interface VisaLibraryGroup {
  id: VisaLibraryGroupId;
  label: string;
}

export const VISA_LIBRARY_GROUPS: VisaLibraryGroup[] = [
  { id: 'all', label: 'Todos os Vistos' },
  { id: 'mercosul', label: 'Acordo Mercosul' },
  { id: 'temporal', label: 'Residência Temporal' },
  { id: 'familiar', label: 'Reunificação Familiar' },
  { id: 'prorrogacao_definitiva', label: 'Prorrogação & Definitiva' },
  { id: 'turismo', label: 'Permanência Transitória' },
];

export const LEGAL_DOC_KIND_FILTERS: { id: LegalDocKindFilter; label: string }[] = [
  { id: 'all', label: 'Todos os Tipos' },
  { id: 'circulares_sermig', label: 'Circulares & Resoluções SERMIG' },
  { id: 'guias_portais', label: 'Guias & Portais Oficiais' },
  { id: 'leis_decretos', label: 'Leis & Decretos' },
  { id: 'acordos', label: 'Acordos & Apostila' },
];

export const LEGAL_FILE_FORMAT_FILTERS: { id: LegalFileFormatFilter; label: string }[] = [
  { id: 'all', label: 'Todos os Formatos' },
  { id: 'pdf', label: 'PDF / Anexo Normativo' },
  { id: 'portal_oficial', label: 'Link / Portal Oficial' },
  { id: 'texto_integral', label: 'Texto Integral / Artigos' },
  { id: 'circular_resolucao', label: 'Circular / Resolução' },
];

export const LEGAL_EXPIRATION_FILTERS: { id: LegalExpirationFilter; label: string }[] = [
  { id: 'all', label: 'Qualquer vigência' },
  { id: 'vigente', label: 'Vigentes' },
  { id: 'expirando_90d', label: 'Expirando / Revisão em até 90d' },
  { id: 'revisao_pendente', label: 'A verificar / Revisão pendente' },
  { id: 'expirada_revogada', label: 'Expiradas, Alteradas ou Revogadas' },
];

export interface LegalSourceFileInfo {
  format: Exclude<LegalFileFormatFilter, 'all'>;
  badgeLabel: string;
  hasPdf: boolean;
}

export interface LegalSourceExpirationInfo {
  effectiveExpirationIso: string | null;
  daysUntilExpiration: number | null;
  statusBucket: Exclude<LegalExpirationFilter, 'all'>;
  label: string;
  isUrgent: boolean;
}

export interface ProceduralGuideStep {
  numero: string;
  titulo: string;
  prazoReferencia: string;
  resumo: string;
  checklistDica: string;
  linkOficial: string;
  linkLabel: string;
}

export function normalizeTextForSearch(value: string | undefined | null): string {
  return (value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function parseIsoDayUtc(iso?: string | null): number | null {
  if (!iso || typeof iso !== 'string') return null;
  const trimmed = iso.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  const [y, m, d] = trimmed.split('-').map(Number);
  const utc = Date.UTC(y, m - 1, d);
  return Number.isFinite(utc) ? utc : null;
}

function addDaysIso(iso: string, days: number): string | null {
  const base = parseIsoDayUtc(iso);
  if (base === null) return null;
  const dt = new Date(base + days * 86_400_000);
  return dt.toISOString().slice(0, 10);
}

/**
 * Classifica o formato/tipo de arquivo predominante de uma norma da Biblioteca Legal.
 */
export function resolveLegalSourceFileFormat(source: LegalSource): LegalSourceFileInfo {
  const hasPdf = Boolean(
    source.arquivoPdfUrl?.trim() ||
      (source.linkOficial && /\.pdf(\?|$)/i.test(source.linkOficial.trim())),
  );
  if (hasPdf) {
    return { format: 'pdf', badgeLabel: 'PDF Normativo', hasPdf: true };
  }
  if (source.tipo === 'Circular' || source.tipo === 'Resolução') {
    return { format: 'circular_resolucao', badgeLabel: source.tipo, hasPdf: false };
  }
  if (
    Boolean(source.textoIntegral?.trim()) ||
    (source.artigosEstruturados && source.artigosEstruturados.length > 0)
  ) {
    return { format: 'texto_integral', badgeLabel: 'Texto / Artigos', hasPdf: false };
  }
  return { format: 'portal_oficial', badgeLabel: 'Portal Web Oficial', hasPdf: false };
}

/**
 * Calcula a data de expiração/revisão normativa efetiva e o status de vigência
 * para filtragem em tempo real por data de expiração na Biblioteca Legal.
 */
export function resolveLegalSourceExpirationMeta(
  source: LegalSource,
  referenceDateIso?: string,
): LegalSourceExpirationInfo {
  const refIso = referenceDateIso || new Date().toISOString().slice(0, 10);
  const refUtc = parseIsoDayUtc(refIso) ?? Date.now();

  // Prioriza dataExpiracao explícita; se ausente, usa dataVigencia apenas se for uma data futura/limite ou calcula ciclo de revisão de 180d a partir de ultimaVerificacao
  const explicitExp = parseIsoDayUtc(source.dataExpiracao) !== null ? source.dataExpiracao!.slice(0, 10) : null;
  const reviewCycleExp =
    !explicitExp && source.ultimaVerificacao
      ? addDaysIso(source.ultimaVerificacao, 180)
      : null;
  const effectiveExpirationIso = explicitExp || reviewCycleExp || null;

  let daysUntilExpiration: number | null = null;
  if (effectiveExpirationIso) {
    const expUtc = parseIsoDayUtc(effectiveExpirationIso);
    if (expUtc !== null) {
      daysUntilExpiration = Math.floor((expUtc - refUtc) / 86_400_000);
    }
  }

  if (source.statusVigencia === 'Revogada' || source.statusVigencia === 'Alterada') {
    return {
      effectiveExpirationIso,
      daysUntilExpiration,
      statusBucket: 'expirada_revogada',
      label: source.statusVigencia,
      isUrgent: true,
    };
  }

  if (explicitExp && daysUntilExpiration !== null && daysUntilExpiration < 0) {
    return {
      effectiveExpirationIso,
      daysUntilExpiration,
      statusBucket: 'expirada_revogada',
      label: `Expirada há ${Math.abs(daysUntilExpiration)}d`,
      isUrgent: true,
    };
  }

  if (source.statusVigencia === 'A verificar' || (reviewCycleExp && daysUntilExpiration !== null && daysUntilExpiration < 0)) {
    return {
      effectiveExpirationIso,
      daysUntilExpiration,
      statusBucket: 'revisao_pendente',
      label: 'Revisão pendente',
      isUrgent: true,
    };
  }

  if (daysUntilExpiration !== null && daysUntilExpiration <= 90) {
    return {
      effectiveExpirationIso,
      daysUntilExpiration,
      statusBucket: 'expirando_90d',
      label: explicitExp
        ? `Expira em ${daysUntilExpiration}d`
        : `Revisão em ${daysUntilExpiration}d`,
      isUrgent: daysUntilExpiration <= 30,
    };
  }

  return {
    effectiveExpirationIso,
    daysUntilExpiration,
    statusBucket: 'vigente',
    label: explicitExp ? `Vigente até ${explicitExp.split('-').reverse().join('/')}` : 'Vigente',
    isUrgent: false,
  };
}

export function resolveActiveCaseVisaCategory(
  visaCategories: VisaCategory[],
  visaCategoryId?: string,
  tipoServico?: string,
): VisaCategory | null {
  if (visaCategoryId) {
    const byId = visaCategories.find((v) => v.id === visaCategoryId);
    if (byId) return byId;
  }
  if (!tipoServico) return null;
  const q = normalizeTextForSearch(tipoServico);
  const exact = visaCategories.find(
    (v) =>
      normalizeTextForSearch(v.nomePortugues) === q ||
      normalizeTextForSearch(v.codigo) === q ||
      q.includes(normalizeTextForSearch(v.nomePortugues)),
  );
  if (exact) return exact;
  if (q.includes('mercosul') || q.includes('reciproc')) {
    return visaCategories.find((v) => v.codigo === '15') || null;
  }
  if (q.includes('reunific')) {
    return visaCategories.find((v) => v.codigo === '01') || null;
  }
  if (q.includes('definitiv')) {
    return visaCategories.find((v) => v.codigo === 'DEF') || null;
  }
  if (q.includes('prorrog')) {
    return visaCategories.find((v) => v.codigo === 'PRORR') || null;
  }
  if (q.includes('trabalh') || q.includes('licit')) {
    return visaCategories.find((v) => v.codigo === '02') || null;
  }
  if (q.includes('estud')) {
    return visaCategories.find((v) => v.codigo === '03') || null;
  }
  if (q.includes('aposent') || q.includes('rentist')) {
    return visaCategories.find((v) => v.codigo === '11') || null;
  }
  if (q.includes('invest')) {
    return visaCategories.find((v) => v.codigo === '13') || null;
  }
  return null;
}

export function getVisaCategoryIdsForGroup(groupId: VisaLibraryGroupId, visaCategories: VisaCategory[]): Set<string> {
  const ids = new Set<string>();
  for (const v of visaCategories) {
    if (groupId === 'all') {
      ids.add(v.id);
    } else if (groupId === 'mercosul') {
      if (v.codigo === '15' || normalizeTextForSearch(v.nomePortugues).includes('mercosul')) ids.add(v.id);
    } else if (groupId === 'familiar') {
      if (v.codigo === '01' || v.codigo === 'DEP') ids.add(v.id);
    } else if (groupId === 'prorrogacao_definitiva') {
      if (['PRORR', 'MUD', 'RAT', 'DEF'].includes(v.codigo)) ids.add(v.id);
    } else if (groupId === 'turismo') {
      if (v.codigo === 'TUR') ids.add(v.id);
    } else if (groupId === 'temporal') {
      if (!['PRORR', 'MUD', 'RAT', 'DEF', 'TUR'].includes(v.codigo)) ids.add(v.id);
    }
  }
  return ids;
}

export function getApplicableVisaCategories(source: LegalSource, visaCategories: VisaCategory[]): VisaCategory[] {
  const linked = visaCategories.filter((v) => (v.legalSourceIds || []).includes(source.id));
  if (linked.length > 0) return linked;

  // Fallback semântico para normas gerais (Apostila, PF, PDI, SII, Ley 21.325, etc.)
  const text = normalizeTextForSearch(`${source.titulo} ${(source.tags || []).join(' ')}`);
  if (text.includes('mercosul') || text.includes('5.852') || text.includes('6.975')) {
    return visaCategories.filter((v) => v.codigo === '15');
  }
  if (text.includes('previden') || text.includes('inss') || text.includes('aposent')) {
    return visaCategories.filter((v) => ['11', '15', 'DEF'].includes(v.codigo));
  }
  if (text.includes('prorrog') || text.includes('definitiv')) {
    return visaCategories.filter((v) => ['PRORR', 'DEF', 'MUD'].includes(v.codigo));
  }
  if (
    text.includes('apostil') ||
    text.includes('policia federal') ||
    text.includes('antecedent') ||
    text.includes('registro civil') ||
    text.includes('pdi') ||
    text.includes('19.880') ||
    text.includes('bitribut') ||
    text.includes('sii') ||
    text.includes('art. 40') ||
    text.includes('taxa')
  ) {
    return visaCategories.filter((v) => ['15', '01', '02', '03', '11', '13', 'DEP', 'DEF'].includes(v.codigo));
  }
  if (text.includes('diploma') || text.includes('revalidac') || text.includes('cnh') || text.includes('canje')) {
    return visaCategories.filter((v) => ['15', '02', '03', 'DEF'].includes(v.codigo));
  }
  return [];
}

export function matchesDocKindFilter(tipo: LegalSourceType, filter: LegalDocKindFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'circulares_sermig') return tipo === 'Circular' || tipo === 'Resolução';
  if (filter === 'guias_portais') return tipo === 'Portal Oficial';
  if (filter === 'leis_decretos') return tipo === 'Lei' || tipo === 'Decreto';
  if (filter === 'acordos') return tipo === 'Acordo Internacional' || tipo === 'Jurisprudência';
  return true;
}

export function matchesFileFormatFilter(source: LegalSource, filter: LegalFileFormatFilter): boolean {
  if (filter === 'all') return true;
  const info = resolveLegalSourceFileFormat(source);
  if (filter === 'pdf') return info.hasPdf;
  if (filter === 'portal_oficial') return Boolean(source.linkOficial?.trim()) && !info.hasPdf;
  if (filter === 'texto_integral') {
    return Boolean(source.textoIntegral?.trim()) || (source.artigosEstruturados?.length ?? 0) > 0;
  }
  if (filter === 'circular_resolucao') return source.tipo === 'Circular' || source.tipo === 'Resolução';
  return true;
}

export function filterLegalLibrarySources(params: {
  sources: LegalSource[];
  visaCategories: VisaCategory[];
  query: string;
  visaGroup: VisaLibraryGroupId;
  selectedVisaId: string;
  docKind: LegalDocKindFilter;
  activeCaseVisaId?: string;
  fileFormat?: LegalFileFormatFilter;
  expirationFilter?: LegalExpirationFilter;
  expirationBeforeDate?: string;
  referenceDateIso?: string;
}): LegalSource[] {
  const {
    sources,
    visaCategories,
    query,
    visaGroup,
    selectedVisaId,
    docKind,
    activeCaseVisaId,
    fileFormat = 'all',
    expirationFilter = 'all',
    expirationBeforeDate = '',
    referenceDateIso,
  } = params;
  const q = normalizeTextForSearch(query.trim());
  const limitUtc = parseIsoDayUtc(expirationBeforeDate);

  const targetVisaIds = new Set<string>();
  if (selectedVisaId && selectedVisaId !== 'all') {
    targetVisaIds.add(selectedVisaId);
  } else if (visaGroup === 'meu_visto' && activeCaseVisaId) {
    targetVisaIds.add(activeCaseVisaId);
  } else if (visaGroup !== 'all') {
    for (const id of getVisaCategoryIdsForGroup(visaGroup, visaCategories)) {
      targetVisaIds.add(id);
    }
  }

  const matched = sources.filter((src) => {
    if (!matchesDocKindFilter(src.tipo, docKind)) return false;
    if (!matchesFileFormatFilter(src, fileFormat)) return false;

    if (expirationFilter !== 'all' || limitUtc !== null) {
      const expMeta = resolveLegalSourceExpirationMeta(src, referenceDateIso);
      if (expirationFilter === 'vigente') {
        if (expMeta.statusBucket !== 'vigente' && expMeta.statusBucket !== 'expirando_90d') {
          return false;
        }
      } else if (expirationFilter !== 'all' && expMeta.statusBucket !== expirationFilter) {
        return false;
      }

      if (limitUtc !== null) {
        const expUtc = parseIsoDayUtc(expMeta.effectiveExpirationIso);
        if (expUtc === null || expUtc > limitUtc) {
          return false;
        }
      }
    }

    if (targetVisaIds.size > 0) {
      const applicableVisas = getApplicableVisaCategories(src, visaCategories);
      const isDirectMatch = applicableVisas.some((v) => targetVisaIds.has(v.id));
      const isUniversalBase = ['leg_ley_21325', 'leg_dec_296', 'leg_sermig_portal', 'leg_guia_procedimental_sermig'].includes(src.id);
      if (!isDirectMatch && !(visaGroup === 'temporal' && isUniversalBase)) {
        return false;
      }
    }

    if (q) {
      const applicableNames = getApplicableVisaCategories(src, visaCategories)
        .map((v) => `${v.codigo} ${v.nomePortugues} ${v.nomeEspanhol}`)
        .join(' ');
      const artigosTxt = (src.artigosEstruturados || []).map((a) => `${a.numero} ${a.titulo} ${a.resumo}`).join(' ');
      const formatInfo = resolveLegalSourceFileFormat(src);
      const haystack = normalizeTextForSearch(
        `${src.titulo} ${src.tipo} ${formatInfo.badgeLabel} ${src.pais} ${src.numeroAno} ${src.orgaoEmissor} ${src.artigos} ${src.explicacaoCliente} ${src.resumoPortugues} ${src.dataExpiracao || ''} ${src.dataVigencia || ''} ${(src.tags || []).join(' ')} ${applicableNames} ${artigosTxt}`,
      );
      const tokens = q.split(/\s+/).filter(Boolean);
      if (!tokens.every((tok) => haystack.includes(tok))) {
        return false;
      }
    }

    return true;
  });

  // Prioriza circulares/guias SERMIG e normas vigentes na ordenação da biblioteca
  const priorityScore = (s: LegalSource): number => {
    let score = 0;
    if (s.statusVigencia === 'Vigente') score += 40;
    else if (s.statusVigencia === 'A verificar') score += 10;
    if (s.tipo === 'Circular' || s.tipo === 'Resolução') score += 20;
    if (s.id === 'leg_guia_procedimental_sermig') score += 25;
    if (s.pais === 'Chile' || s.pais === 'Mercosul') score += 10;
    return score;
  };

  return [...matched].sort((a, b) => {
    const diff = priorityScore(b) - priorityScore(a);
    if (diff !== 0) return diff;
    return a.titulo.localeCompare(b.titulo, 'pt-BR');
  });
}

export function buildProceduralGuideSteps(selectedVisa?: VisaCategory | null): ProceduralGuideStep[] {
  const insideRule = selectedVisa
    ? selectedVisa.permiteDentroChile === 'Sim'
      ? `A subcategoria "${selectedVisa.nomePortugues}" permite solicitação de dentro do Chile conforme enquadramento legal.`
      : selectedVisa.permiteDentroChile === 'Condicional'
        ? `A subcategoria "${selectedVisa.nomePortugues}" possui regra condicional para pedido dentro do Chile — validar com a consultoria antes de viajar.`
        : `A subcategoria "${selectedVisa.nomePortugues}" exige solicitação inicial feita do exterior (fora do Chile).`
    : 'Primeiras residências temporais (ex.: Mercosul, Trabalho, Estudantes) são protocoladas do exterior, salvo exceções legais como Reunificação Familiar.';

  const postApprovalRule = selectedVisa
    ? selectedVisa.levaDefinitiva
      ? `Após ${selectedVisa.mesesDefinitiva || 24} meses de residência regular, torna-se elegível à Residência Definitiva (janela entre 90 e 10 dias antes do vencimento).`
      : 'Acompanhe os prazos de vigência e eventual renovação ou mudança de subcategoria dentro da janela de 90 a 10 dias antes do vencimento.'
    : 'Acompanhe a janela legal de 90 a 10 dias antes do vencimento para prorrogação ou pedido de Residência Definitiva.';

  return [
    {
      numero: '01',
      titulo: 'Preparação Documental & Apostila da Haia (Brasil)',
      prazoReferencia: 'Antecedentes: validade máx. 60 dias',
      resumo:
        'Reúna passaporte vigente e certidões civis antes de emitir os Antecedentes Criminais da Polícia Federal. O apostilamento CNJ garante validade no Chile sem legalização consular (CPC Arts. 345 e 345 bis).',
      checklistDica:
        'Para documentos de Mercosul/Brasil em português, observe o Decreto 5.852/2006 e as orientações do seu checklist no portal.',
      linkOficial: 'https://www.cnj.jus.br/poder-judiciario/relacoes-internacionais/apostila-da-haia/',
      linkLabel: 'Cartórios Apostila CNJ',
    },
    {
      numero: '02',
      titulo: 'Protocolo Eletrônico no Portal SERMIG',
      prazoReferencia: insideRule.includes('exterior') ? 'Protocolo do exterior' : 'Protocolo digital SERMIG',
      resumo: insideRule,
      checklistDica: 'Anexe PDFs nítidos, coloridos e sem cortes; guarde o comprovante oficial gerado ao final do envio.',
      linkOficial: selectedVisa?.fonteUrl || 'https://serviciomigraciones.cl/residencia-temporal/',
      linkLabel: 'Portal SERMIG Subcategorias',
    },
    {
      numero: '03',
      titulo: 'Análise Administrativa & Subsanación',
      prazoReferencia: 'Ley 19.880: 6 meses · Subsanación: 5 dias úteis (Art. 31)',
      resumo:
        'Durante a tramitação no SERMIG, todas as notificações e eventuais pedidos de complementação documental (subsanación) chegam por meio eletrônico. Pelo Art. 31 da Ley Nº 19.880, o prazo padrão de resposta a uma subsanación é de 5 dias úteis, sob pena de desistência tácita.',
      checklistDica: 'Monitore o e-mail cadastrado e o portal semanalmente para responder qualquer exigência dentro dos 5 dias úteis.',
      linkOficial: 'https://tramites.extranjeria.gob.cl',
      linkLabel: 'Trámites Digitales SERMIG',
    },
    {
      numero: '04',
      titulo: 'Aprovação, Taxas e Estampado Electrónico',
      prazoReferencia: 'Taxas US$ 90/100 · Menores de 18 isentos (Art. 40)',
      resumo:
        'Com a residência aprovada, efetua-se o pagamento dos direitos migratórios no portal oficial (menores de 18 anos são isentos pelo Art. 40 da Ley Nº 21.325) para liberar o download do Estampado Electrónico em PDF.',
      checklistDica: 'Confira seus dados pessoais, número do passaporte e data de vigência assim que baixar o Estampado.',
      linkOficial: 'https://serviciomigraciones.cl/estampado-electronico/',
      linkLabel: 'Estampado Electrónico SERMIG',
    },
    {
      numero: '05',
      titulo: 'Ingresso no Chile, Registro PDI e Cédula/RUT (30 dias)',
      prazoReferencia: 'Entrada: até 90d · Cédula/RUT: 30 dias após ingresso (Art. 43)',
      resumo: `Realize a entrada regular por passo habilitado (PDI) dentro do prazo do Estampado e solicite sua Cédula de Identidade para Estrangeiros (RUT) no Registro Civil dentro de 30 dias corridos após a entrada ou concessão no país (Art. 43 Ley Nº 21.325). ${postApprovalRule}`,
      checklistDica: 'Guarde a Tarjeta Única Migratoria (PDI), o Estampado Electrónico e o comprovante de agendamento no Registro Civil.',
      linkOficial: 'https://www.registrocivil.cl',
      linkLabel: 'Registro Civil Chile',
    },
  ];
}
