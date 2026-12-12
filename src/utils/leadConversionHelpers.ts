import type {
  Client,
  ClientExtraDocumentPlanItem,
  Dependent,
  DiagnosticAnswers,
  Lead,
  PaidConsultancyModality,
  UserRole,
  VisaCategory,
} from '../types/domain';
import { calculateDependentAge } from './dependentDocumentRules';

function cleanDigits(value?: string): string {
  return (value || '').replace(/\D/g, '');
}

function normalizeEmail(value?: string): string {
  return (value || '').trim().toLowerCase();
}

const VALID_PARENTESCOS: Dependent['parentesco'][] = [
  'Cônjuge',
  'Companheiro(a)',
  'Filho(a)',
  'Enteado(a)',
  'Pai/Mãe',
  'Outro',
];

function normalizeParentesco(raw?: string): Dependent['parentesco'] {
  if (!raw) return 'Outro';
  const trimmed = raw.trim();
  if ((VALID_PARENTESCOS as string[]).includes(trimmed)) {
    return trimmed as Dependent['parentesco'];
  }
  const lower = trimmed.toLowerCase();
  if (lower.includes('cônjuge') || lower.includes('conjuge') || lower.includes('espos')) return 'Cônjuge';
  if (lower.includes('companheir') || lower.includes('união') || lower.includes('uniao')) return 'Companheiro(a)';
  if (lower.includes('entead')) return 'Enteado(a)';
  if (lower.includes('filh')) return 'Filho(a)';
  if (lower.includes('pai') || lower.includes('mãe') || lower.includes('mae')) return 'Pai/Mãe';
  return 'Outro';
}

const ESCOLARIDADE_MAP: Record<string, string> = {
  medio_tecnico: 'Ensino Médio / Técnico',
  superior: 'Ensino Superior Completo',
  pos_mestrado_doutorado: 'Pós-graduação / Mestrado / Doutorado',
};

/**
 * Localiza cliente existente compatível com um lead por ID convertido, e-mail ou WhatsApp.
 * Prioriza registros ativos (não arquivados), mas retorna arquivado caso seja a única correspondência
 * para que a conversão possa reativá-lo em vez de duplicar ou deixá-lo invisível.
 */
export function findMatchingClientForLead(lead: Lead, clients: Client[]): Client | undefined {
  if (lead.convertedClientId) {
    const byId = clients.find((c) => c.id === lead.convertedClientId);
    if (byId) return byId;
  }

  const leadEmail = normalizeEmail(lead.email);
  const leadPhone = cleanDigits(lead.whatsapp);

  const matches = clients.filter((c) => {
    const emailMatch = Boolean(leadEmail && normalizeEmail(c.email) === leadEmail);
    const phoneMatch = Boolean(leadPhone && leadPhone.length >= 8 && cleanDigits(c.whatsapp) === leadPhone);
    return emailMatch || phoneMatch;
  });

  if (matches.length === 0) return undefined;
  return matches.find((c) => !c.arquivado) || matches[0];
}

/**
 * Verifica se o lead já possui uma ficha de cliente ativa (não arquivada) correspondente.
 */
export function hasActiveLinkedClient(lead: Lead, clients: Client[]): boolean {
  const matched = findMatchingClientForLead(lead, clients);
  return Boolean(matched && !matched.arquivado);
}

/**
 * Identifica leads que foram marcados como Fechado (ou que carregam IDs de conversão),
 * mas ainda não possuem ficha de cliente ativa correspondente na coleção `clients`.
 */
export function findOrphanedConvertedLeads(leads: Lead[], clients: Client[]): Lead[] {
  return leads.filter((lead) => {
    const markedConverted =
      lead.statusFunil === 'Fechado' ||
      Boolean(lead.convertedCaseId) ||
      Boolean(lead.convertedClientId);
    if (!markedConverted) return false;
    return !hasActiveLinkedClient(lead, clients);
  });
}

/**
 * Determina se mover/salvar um lead com `nextStatusFunil` deve acionar conversão automática
 * em Cliente + Processo.
 */
export function shouldAutoConvertOnStageChange(
  lead: Lead,
  nextStatusFunil: Lead['statusFunil'],
  clients: Client[],
  role: UserRole,
): boolean {
  if (nextStatusFunil !== 'Fechado') return false;
  if (role !== 'admin' && role !== 'consultor') return false;
  return !hasActiveLinkedClient(lead, clients);
}

/**
 * Resolve a categoria de visto SERMIG mais compatível para um lead a partir de
 * `subcategoriaSugerida`, `interesse` e nacionalidade da triagem.
 */
export function resolveVisaCategoryForLead(
  lead: Lead,
  visaCategories: VisaCategory[],
): VisaCategory | undefined {
  if (visaCategories.length === 0) return undefined;

  const subRaw = (lead.subcategoriaSugerida || '').trim();
  const interesseRaw = (lead.interesse || '').trim();
  const subLower = subRaw.toLowerCase();
  const interesseLower = interesseRaw.toLowerCase();

  if (subRaw) {
    // 1. Exact code prefix (e.g. "15 - Acordo Mercosul" or "15")
    const byPrefix = visaCategories.find((v) => subRaw.startsWith(v.codigo));
    if (byPrefix) return byPrefix;

    // 2. Code extracted from text like "Subcategoria 15" or "Cód. 02"
    const codeMatch = subRaw.match(/(?:c[óo]d\.?|subcategoria)?\s*\b([A-Z]{2,4}|\d{2})\b/i);
    if (codeMatch) {
      const extracted = codeMatch[1].toUpperCase();
      const byCode = visaCategories.find((v) => v.codigo.toUpperCase() === extracted);
      if (byCode) return byCode;
    }

    // 3. Name match against subcategoriaSugerida
    const bySubName = visaCategories.find(
      (v) =>
        subLower.includes(v.nomePortugues.toLowerCase()) ||
        v.nomePortugues.toLowerCase().includes(subLower) ||
        (v.nomeEspanhol && subLower.includes(v.nomeEspanhol.toLowerCase())),
    );
    if (bySubName) return bySubName;
  }

  if (interesseLower) {
    const byInterest = visaCategories.find(
      (v) =>
        interesseLower.includes(v.nomePortugues.toLowerCase()) ||
        (interesseLower.includes('mercosul') &&
          (v.codigo === '15' || v.nomePortugues.toLowerCase().includes('mercosul'))),
    );
    if (byInterest) return byInterest;
  }

  if (lead.respostasTriagem?.nacionalidadeBrasileira !== false) {
    const mercosul = visaCategories.find(
      (v) => v.codigo === '15' || v.nomePortugues.toLowerCase().includes('mercosul'),
    );
    if (mercosul) return mercosul;
  }

  return visaCategories[0];
}

export interface ExtractedDiagnosticDependent {
  nome: string;
  parentesco: Dependent['parentesco'];
  dataNascimento?: string;
  idade?: number;
  estudante?: boolean;
  possuiDeficiencia?: boolean;
  nacionalidade: string;
  viajaComAmbosOsPais?: boolean;
  possuiGuardaUnica?: boolean;
}

/**
 * Extrai dependentes detalhados das respostas do diagnóstico preservando datas de nascimento,
 * faixa etária, guarda/viagem de menores e sem descartar dependentes ainda sem nome digitado.
 */
export function extractDependentsFromDiagnosticAnswers(
  answers?: DiagnosticAnswers,
  referenceDate = new Date(),
): ExtractedDiagnosticDependent[] {
  if (!answers?.familiaAcompanhante) return [];
  const rawDeps = (answers.pessoasFamilia || []).filter((p) => p.papel !== 'Titular');

  const mapped: ExtractedDiagnosticDependent[] = rawDeps.map((p, idx) => {
    const parentesco = normalizeParentesco(p.parentesco);
    const nome = (p.nome || '').trim() || `${parentesco} ${idx + 1}`;
    const computedAge = calculateDependentAge(
      { dataNascimento: p.dataNascimento, idade: p.idade },
      referenceDate,
    );
    const nacionalidade =
      p.nacionalidade?.trim() || (p.nacionalidadeBrasileira === false ? 'Estrangeira' : 'Brasileira');

    return {
      nome,
      parentesco,
      ...(p.dataNascimento ? { dataNascimento: p.dataNascimento } : {}),
      ...(computedAge !== null ? { idade: computedAge } : {}),
      ...(p.estudante !== undefined ? { estudante: p.estudante } : {}),
      ...(p.possuiDeficiencia !== undefined ? { possuiDeficiencia: p.possuiDeficiencia } : {}),
      nacionalidade,
      ...(p.viajaComAmbosOsPais !== undefined ? { viajaComAmbosOsPais: p.viajaComAmbosOsPais } : {}),
      ...(p.possuiGuardaUnica !== undefined ? { possuiGuardaUnica: p.possuiGuardaUnica } : {}),
    };
  });

  // Se o usuário informou quantidadeDependentes maior que os detalhados, cria espaços editáveis sem perder contagem
  const declaredCount = Math.max(0, Math.min(12, answers.quantidadeDependentes || 0));
  while (mapped.length < declaredCount) {
    const idx = mapped.length;
    const parentesco: Dependent['parentesco'] = idx === 0 ? 'Cônjuge' : 'Filho(a)';
    mapped.push({
      nome: `${parentesco} ${idx + 1}`,
      parentesco,
      nacionalidade: 'Brasileira',
    });
  }

  return mapped;
}

/**
 * Monta resumo estruturado do diagnóstico para o campo `observacoes` da ficha de Cliente.
 */
export function buildDiagnosticNotesForClient(lead: Lead): string | undefined {
  const parts: string[] = [];
  if (typeof lead.notaViabilidade === 'number') {
    parts.push(`Diagnóstico inicial: ${Math.round(lead.notaViabilidade)}/100${lead.subcategoriaSugerida ? ` · ${lead.subcategoriaSugerida}` : ''}`);
  }
  const ans = lead.respostasTriagem;
  if (ans?.localizacao) {
    parts.push(`Localização na triagem: ${ans.localizacao}`);
  }
  if (ans?.residenteDataVencimento) {
    parts.push(`Vencimento informado da residência atual (D.S. 296/2022): ${ans.residenteDataVencimento}`);
  }
  if (ans?.diasTuristaNoChile || ans?.dataEntradaChileTurista) {
    const touristLabelMap: Record<string, string> = {
      ate_74: 'Até 74 dias',
      entre_75_90: '75 a 90 dias',
      entre_91_180: '91 a 180 dias',
      mais_180: 'Mais de 180 dias',
    };
    const touristLabel = ans.diasTuristaNoChile
      ? touristLabelMap[ans.diasTuristaNoChile] || ans.diasTuristaNoChile
      : '';
    const entryInfo = ans.dataEntradaChileTurista ? ` · entrada em ${ans.dataEntradaChileTurista}` : '';
    parts.push(
      `Tempo como turista no Chile (Art. 50): ${touristLabel || 'Data informada'}${entryInfo}${ans.jaProrrogouTurismo ? ' (já prorrogou)' : ''}`,
    );
  }
  if (ans?.profissaoRegulamentada) {
    parts.push('Profissão regulamentada no Chile: Sim (planejar revalidação D.F.L. 3/2006 / EUNACOM / MINEDUC)');
  }
  if (ans?.morouOutroPaisUltimos5Anos) {
    parts.push(
      `Residência em 3º país (últimos 5 anos): ${ans.outrosPaisesResidencia?.trim() || 'Sim (confirmar país e antecedentes)'}`,
    );
  }
  if (lead.flagsRisco && lead.flagsRisco.length > 0) {
    parts.push(`Alertas da triagem: ${lead.flagsRisco.join('; ')}`);
  }
  if (ans?.riscoConsultaConsultor && ans.riscoConsultaConsultor.length > 0) {
    parts.push(`Pontos para validação com consultor: ${ans.riscoConsultaConsultor.join(', ')}`);
  }
  if (lead.notas && lead.notas.trim()) {
    parts.push(`Notas do lead: ${lead.notas.trim()}`);
  }

  if (parts.length === 0) return undefined;
  return parts.join('\n').slice(0, 4000);
}

/**
 * Constrói payload de `Client` derivado de um `Lead` rigorosamente dentro dos limites
 * exigidos por `firestore.rules` (`isValidClient`), evitando falhas silenciosas de permissão.
 */
export function buildClientPayloadFromLead(params: {
  clientId: string;
  lead: Lead;
  modality: PaidConsultancyModality;
  extraDocuments?: ClientExtraDocumentPlanItem[];
  nowIso?: string;
}): Client {
  const { clientId, lead, modality, extraDocuments, nowIso = new Date().toISOString() } = params;

  const rawNome = (lead.nome || '').trim();
  const safeNome = (rawNome.length >= 2 ? rawNome : `${rawNome || 'Cliente'} Lead`).slice(0, 200);

  const rawEmail = normalizeEmail(lead.email);
  const safeEmail = (rawEmail.length >= 3 ? rawEmail : `lead-${clientId}@pendente.local`).slice(0, 200);

  const safeWhatsapp = (lead.whatsapp || '').trim().slice(0, 40);
  const safeEndereco = (lead.cidadeUf || '').trim().slice(0, 300);
  const safeObjetivo = (lead.interesse || lead.subcategoriaSugerida || '').trim().slice(0, 200);
  const safeLgpdVersao = (lead.lgpdVersao || '').trim().slice(0, 30);
  const safeLgpdEm = (lead.lgpdData || '').trim().slice(0, 64);

  const ans = lead.respostasTriagem;
  const safeNacionalidade = (
    ans?.nacionalidadeBrasileira === false
      ? ans.segundaNacionalidadeQual?.trim() || 'Estrangeira'
      : 'Brasileira'
  ).slice(0, 80);

  const safeEscolaridade =
    ans?.escolaridadeNivel && ESCOLARIDADE_MAP[ans.escolaridadeNivel]
      ? ESCOLARIDADE_MAP[ans.escolaridadeNivel].slice(0, 120)
      : undefined;

  const safeObservacoes = buildDiagnosticNotesForClient(lead);
  const safeDataNascimento = ans?.dataNascimentoTitular?.trim().slice(0, 30) || undefined;
  const safeEstadoCivil = ans?.estadoCivilTitular?.trim().slice(0, 60) || undefined;

  const payload: Client = {
    id: clientId,
    nomeCompleto: safeNome,
    cpf: '',
    email: safeEmail,
    whatsapp: safeWhatsapp,
    ...(safeDataNascimento ? { dataNascimento: safeDataNascimento } : {}),
    ...(safeEstadoCivil ? { estadoCivil: safeEstadoCivil } : {}),
    nacionalidade: safeNacionalidade,
    ...(safeEscolaridade ? { escolaridade: safeEscolaridade } : {}),
    ...(safeEndereco ? { enderecoCompleto: safeEndereco } : {}),
    ...(safeObjetivo ? { objetivoChile: safeObjetivo } : {}),
    ...(safeObservacoes ? { observacoes: safeObservacoes } : {}),
    portalLiberado: false,
    statusAcessoPortal: 'Pendente liberação',
    modalidadeConsultoria: modality,
    arquivado: false,
    lgpdAceito: Boolean(lead.lgpdAceito),
    ...(safeLgpdEm ? { lgpdAceitoEm: safeLgpdEm } : {}),
    ...(safeLgpdVersao ? { lgpdVersao: safeLgpdVersao } : {}),
    ...(extraDocuments && extraDocuments.length > 0
      ? { documentosExtrasPlanejados: extraDocuments.slice(0, 40) }
      : {}),
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return payload;
}
