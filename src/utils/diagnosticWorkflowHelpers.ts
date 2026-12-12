import type {
  DiagnosticAnswers,
  DiagnosticFamilyMemberInput,
  DiagnosticObjective,
  Lead,
} from '../types/domain';
import { calculateDependentAge } from './dependentDocumentRules';
import { evaluateDocumentLegalizationPlan } from './documentLegalizationCatalog';

const STRICT_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidDiagnosticEmail(email?: string | null): boolean {
  const trimmed = (email || '').trim();
  return STRICT_EMAIL_REGEX.test(trimmed);
}

export function isValidIsoPastOrTodayDate(iso?: string | null, referenceDate = new Date()): boolean {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    return false;
  }
  const todayUtc = Date.UTC(
    referenceDate.getUTCFullYear(),
    referenceDate.getUTCMonth(),
    referenceDate.getUTCDate(),
  );
  return dt.getTime() <= todayUtc && y >= 1900;
}

export function validateDiagnosticStep(
  step: number,
  answers: DiagnosticAnswers,
  referenceDate = new Date(),
): string | null {
  if (step === 1) {
    if (!answers.nome || answers.nome.trim().length < 2) {
      return 'Informe seu nome completo.';
    }
    if (!isValidDiagnosticEmail(answers.email)) {
      return 'Informe um e-mail válido (ex.: nome@dominio.com).';
    }
    const digits = (answers.whatsapp || '').replace(/\D/g, '');
    if (digits.length < 10) {
      return 'Informe um WhatsApp válido com DDD (ex.: +55 (11) 99999-0000 ou +56 9 8888 5566).';
    }
  }

  if (step === 2) {
    if (answers.dataNascimentoTitular && !isValidIsoPastOrTodayDate(answers.dataNascimentoTitular, referenceDate)) {
      return 'A data de nascimento do titular informada é inválida ou futura.';
    }
    if (answers.passaporteStatus !== 'nao_possui') {
      if (answers.passaporteValidadeMeses < 0 || Number.isNaN(answers.passaporteValidadeMeses)) {
        return 'Informe os meses aproximados de validade do passaporte (0 se vencido).';
      }
    }
  }

  if (step === 3 || step === 4 || step === 6) {
    if (answers.familiaAcompanhante) {
      const members = (answers.pessoasFamilia || []).filter((p) => p.papel !== 'Titular');
      for (let i = 0; i < members.length; i += 1) {
        const dep = members[i];
        if (dep.dataNascimento && !isValidIsoPastOrTodayDate(dep.dataNascimento, referenceDate)) {
          const label = dep.nome?.trim() || `${dep.parentesco || 'Dependente'} ${i + 1}`;
          return `A data de nascimento informada para ${label} é inválida ou futura.`;
        }
      }
    }
  }

  if (step === 4 || step === 6) {
    if (!answers.lgpdAceito) {
      return 'É obrigatório aceitar o Termo LGPD (Lei brasileira nº 13.709/2018) para gerar o diagnóstico e registrar seu atendimento.';
    }
  }

  return null;
}

function getDependentMembers(members?: DiagnosticFamilyMemberInput[]): DiagnosticFamilyMemberInput[] {
  return (members || []).filter((p) => p.papel !== 'Titular');
}

function makeDefaultDependent(index: number): DiagnosticFamilyMemberInput {
  return {
    nome: '',
    papel: 'Dependente',
    parentesco: index === 0 ? 'Cônjuge' : 'Filho(a)',
    nacionalidadeBrasileira: true,
    nacionalidade: 'Brasileira',
    dataNascimento: '',
    viajaComAmbosOsPais: true,
  };
}

export function syncFamilyMembersOnToggle(
  answers: DiagnosticAnswers,
  enabled: boolean,
): Pick<
  DiagnosticAnswers,
  'familiaAcompanhante' | 'composicaoFamiliar' | 'quantidadeDependentes' | 'pessoasFamilia'
> {
  if (!enabled) {
    return {
      familiaAcompanhante: false,
      composicaoFamiliar: 'individual',
      quantidadeDependentes: 0,
      pessoasFamilia: [],
    };
  }

  const existing = answers.pessoasFamilia || [];
  const existingDeps = getDependentMembers(existing);
  const nextComp =
    answers.composicaoFamiliar === 'individual' || !answers.composicaoFamiliar
      ? 'casal'
      : answers.composicaoFamiliar;

  if (existingDeps.length > 0) {
    return {
      familiaAcompanhante: true,
      composicaoFamiliar: nextComp,
      quantidadeDependentes: Math.max(answers.quantidadeDependentes || 0, existingDeps.length),
      pessoasFamilia: existing,
    };
  }

  const targetCount = Math.max(1, answers.quantidadeDependentes || 1);
  const seededDeps: DiagnosticFamilyMemberInput[] = Array.from({ length: targetCount }, (_, i) =>
    makeDefaultDependent(i),
  );

  return {
    familiaAcompanhante: true,
    composicaoFamiliar: nextComp,
    quantidadeDependentes: targetCount,
    pessoasFamilia: seededDeps,
  };
}

export function syncFamilyMembersOnCountChange(
  answers: DiagnosticAnswers,
  rawCount: number,
): Pick<DiagnosticAnswers, 'quantidadeDependentes' | 'pessoasFamilia'> {
  const nextCount = Math.max(1, Math.min(12, Number.isFinite(rawCount) ? Math.floor(rawCount) : 1));
  const existing = answers.pessoasFamilia || [];
  const titulares = existing.filter((p) => p.papel === 'Titular');
  const deps = getDependentMembers(existing);

  if (nextCount === deps.length) {
    return {
      quantidadeDependentes: nextCount,
      pessoasFamilia: existing,
    };
  }

  if (nextCount > deps.length) {
    const toAdd = nextCount - deps.length;
    const added: DiagnosticFamilyMemberInput[] = Array.from({ length: toAdd }, (_, i) =>
      makeDefaultDependent(deps.length + i),
    );
    return {
      quantidadeDependentes: nextCount,
      pessoasFamilia: [...titulares, ...deps, ...added],
    };
  }

  // Only trim trailing completely empty placeholder cards so filled dependents are never silently wiped.
  const trimmedDeps = [...deps];
  while (trimmedDeps.length > nextCount) {
    const last = trimmedDeps[trimmedDeps.length - 1];
    const isEmptyPlaceholder = !last.nome?.trim() && !last.dataNascimento && last.idade === undefined;
    if (!isEmptyPlaceholder) break;
    trimmedDeps.pop();
  }

  return {
    quantidadeDependentes: Math.max(nextCount, trimmedDeps.length),
    pessoasFamilia: [...titulares, ...trimmedDeps],
  };
}

export function addDependentMember(
  answers: DiagnosticAnswers,
): Pick<DiagnosticAnswers, 'familiaAcompanhante' | 'quantidadeDependentes' | 'pessoasFamilia'> {
  const existing = answers.pessoasFamilia || [];
  const existingDeps = getDependentMembers(existing);
  const nextDepsCount = existingDeps.length + 1;
  return {
    familiaAcompanhante: true,
    quantidadeDependentes: Math.max(nextDepsCount, answers.quantidadeDependentes || 0),
    pessoasFamilia: [...existing, makeDefaultDependent(existingDeps.length)],
  };
}

export function removeFamilyMemberSafe(
  answers: DiagnosticAnswers,
  idx: number,
): Pick<
  DiagnosticAnswers,
  'familiaAcompanhante' | 'composicaoFamiliar' | 'quantidadeDependentes' | 'pessoasFamilia'
> {
  const next = (answers.pessoasFamilia || []).filter((_, i) => i !== idx);
  const nextDeps = getDependentMembers(next);
  if (nextDeps.length === 0) {
    return {
      familiaAcompanhante: false,
      composicaoFamiliar: 'individual',
      quantidadeDependentes: 0,
      pessoasFamilia: [],
    };
  }
  return {
    familiaAcompanhante: true,
    composicaoFamiliar: answers.composicaoFamiliar || 'casal',
    quantidadeDependentes: nextDeps.length,
    pessoasFamilia: next,
  };
}

const OBJETIVO_LABELS: Record<DiagnosticObjective, string> = {
  explorar: 'Morar no Chile (Acordo Mercosul)',
  trabalho_formal: 'Trabalhar com contrato no Chile',
  servicos_90d: 'Serviços / projeto profissional (+90 dias)',
  nomade_digital: 'Trabalho remoto / Nômade Digital',
  empreender_investir: 'Empreender / Investir no Chile',
  estudar: 'Estudar no Chile',
  aposentado_renda: 'Aposentado / Renda passiva',
  tratamento_medico: 'Tratamento de saúde no Chile',
  religioso: 'Atividade ou missão religiosa',
  humanitario: 'Acolhimento humanitário / Refúgio',
  temporada: 'Trabalho sazonal / Temporada',
  dependente_titular: 'Acompanhar familiar titular',
  ex_titular_definitiva: 'Ex-titular de Residência Definitiva (Cód. 12)',
  negocios_multipla_entrada: 'Negócios de Múltipla Entrada (Cód. 14)',
  acordo_internacional: 'Acordo Internacional / Working Holiday (Cód. 08)',
};

export interface DiagnosticPreSubmitAlert {
  step: number;
  tone: 'warning' | 'info';
  message: string;
}

export interface DiagnosticPreSubmitSummary {
  localizacaoLabel: string;
  objetivoLabel: string;
  dependentsCount: number;
  minorsCount: number;
  youngAdults18to24Count: number;
  missingBirthDatesCount: number;
  extraDocsCount: number;
  customDocsCount: number;
  thirdCountryResidency: boolean;
  thirdCountryNames: string;
  alertas: DiagnosticPreSubmitAlert[];
}

export function buildDiagnosticPreSubmitSummary(
  answers: DiagnosticAnswers,
  referenceDate = new Date(),
): DiagnosticPreSubmitSummary {
  const deps = answers.familiaAcompanhante ? getDependentMembers(answers.pessoasFamilia) : [];
  const dependentsCount = answers.familiaAcompanhante
    ? Math.max(answers.quantidadeDependentes || 0, deps.length)
    : 0;

  let minorsCount = 0;
  let youngAdults18to24Count = 0;
  let missingBirthDatesCount = 0;

  for (const dep of deps) {
    const computedAge = calculateDependentAge(
      { dataNascimento: dep.dataNascimento, idade: dep.idade },
      referenceDate,
    );
    if (computedAge === null) {
      missingBirthDatesCount += 1;
    } else if (computedAge < 18) {
      minorsCount += 1;
    } else if (computedAge <= 24) {
      youngAdults18to24Count += 1;
    }
  }

  if (dependentsCount > deps.length) {
    missingBirthDatesCount += dependentsCount - deps.length;
  }

  const selectedExtraIds = answers.documentosComplementares || [];
  const customDocs = (answers.outrosDocumentosDescricao || '')
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);

  const thirdCountryResidency = Boolean(answers.morouOutroPaisUltimos5Anos);
  const thirdCountryNames = (answers.outrosPaisesResidencia || '').trim();

  const alertas: DiagnosticPreSubmitAlert[] = [];
  if (dependentsCount > 0 && missingBirthDatesCount > 0) {
    alertas.push({
      step: 6,
      tone: 'warning',
      message: `${missingBirthDatesCount} dependente(s) sem data de nascimento — informe acima para gerar o checklist exato por faixa etária (Art. 74 Ley 21.325).`,
    });
  }
  if (minorsCount > 0) {
    alertas.push({
      step: 6,
      tone: 'info',
      message: `${minorsCount} dependente(s) menor(es) de 18 anos: será incluída orientação de certidão + autorização de viagem/residência apostilada.`,
    });
  }
  if (thirdCountryResidency) {
    alertas.push({
      step: 5,
      tone: 'warning',
      message: `Residência em 3º país nos últimos 5 anos${thirdCountryNames ? ` (${thirdCountryNames})` : ''}: pode exigir antecedentes criminais apostilados desse país.`,
    });
  }
  if (answers.profissaoRegulamentada === true) {
    alertas.push({
      step: 4,
      tone: 'info',
      message: 'Profissão regulamentada sinalizada: incluiremos orientação de revalidação de diploma (D.F.L. 3/2006 / Universidad de Chile / EUNACOM).',
    });
  }
  if (
    answers.localizacao === 'No Chile como turista' &&
    (answers.diasTuristaNoChile === 'mais_180' ||
      (answers.diasTuristaNoChile === 'entre_91_180' && answers.jaProrrogouTurismo !== true))
  ) {
    alertas.push({
      step: 2,
      tone: 'warning',
      message: 'Tempo de turista acima de 90 dias (Art. 50 Ley 21.325): revisar prorrogação única ou eventual regularização de multa (Art. 107).',
    });
  }
  if (
    answers.passaporteStatus === 'vencido' ||
    answers.passaporteStatus === 'nao_possui' ||
    answers.passaporteValidadeMeses < 12
  ) {
    alertas.push({
      step: 2,
      tone: 'warning',
      message:
        answers.passaporteStatus === 'nao_possui'
          ? 'Sem passaporte emitido ainda: providencie a emissão na Polícia Federal antes do protocolo SERMIG.'
          : 'Passaporte vencido ou com validade curta (< 12 meses): priorize renovação antes do protocolo SERMIG.',
    });
  }

  return {
    localizacaoLabel: answers.localizacao || 'Não informada',
    objetivoLabel:
      (answers.objetivo && OBJETIVO_LABELS[answers.objetivo as DiagnosticObjective]) ||
      'Não informado',
    dependentsCount,
    minorsCount,
    youngAdults18to24Count,
    missingBirthDatesCount,
    extraDocsCount: selectedExtraIds.length,
    customDocsCount: customDocs.length,
    thirdCountryResidency,
    thirdCountryNames,
    alertas,
  };
}

export function isLeadSlaBreached(
  lead: Lead,
  thresholdHours = 2,
  nowMs = Date.now(),
): boolean {
  if (lead.statusFunil !== 'Novo') return false;
  if (lead.primeiroContatoEm) return false;
  if (!lead.createdAt) return false;
  const createdMs = Date.parse(lead.createdAt);
  if (Number.isNaN(createdMs)) return false;
  return nowMs - createdMs > thresholdHours * 60 * 60 * 1000;
}

export interface LeadDiagnosticIntelligence {
  hasDiagnostic: boolean;
  localizacaoLabel: string;
  objetivoLabel: string;
  dependentsCount: number;
  minorsCount: number;
  youngAdults18to24Count: number;
  missingDependentBirthDatesCount: number;
  dependentsDetail: Array<{
    nome: string;
    parentesco: string;
    dataNascimento?: string;
    idade: number | null;
    faixa: 'menor_18' | 'adulto_18_24' | 'adulto_25_mais' | 'sem_data';
  }>;
  extraDocsCount: number;
  extraDocsApostilaCount: number;
  extraDocsNames: string[];
  thirdCountryResidency: boolean;
  thirdCountryNames: string;
  riskFlags: string[];
  consultantReviewItems: string[];
  compactSignals: string[];
}

export function summarizeLeadDiagnosticIntelligence(
  lead: Lead,
  referenceDate = new Date(),
): LeadDiagnosticIntelligence {
  const answers = lead.respostasTriagem;
  const hasDiagnostic = Boolean(
    answers ||
      typeof lead.notaViabilidade === 'number' ||
      lead.subcategoriaSugerida ||
      (lead.flagsRisco && lead.flagsRisco.length > 0),
  );

  const rawDeps = answers?.familiaAcompanhante
    ? getDependentMembers(answers.pessoasFamilia)
    : [];
  const dependentsCount = answers?.familiaAcompanhante
    ? Math.max(answers.quantidadeDependentes || 0, rawDeps.length)
    : 0;

  let minorsCount = 0;
  let youngAdults18to24Count = 0;
  let missingDependentBirthDatesCount = 0;

  const dependentsDetail = rawDeps.map((dep, idx) => {
    const idade = calculateDependentAge(
      { dataNascimento: dep.dataNascimento, idade: dep.idade },
      referenceDate,
    );
    let faixa: 'menor_18' | 'adulto_18_24' | 'adulto_25_mais' | 'sem_data' = 'sem_data';
    if (idade === null) {
      missingDependentBirthDatesCount += 1;
    } else if (idade < 18) {
      minorsCount += 1;
      faixa = 'menor_18';
    } else if (idade <= 24) {
      youngAdults18to24Count += 1;
      faixa = 'adulto_18_24';
    } else {
      faixa = 'adulto_25_mais';
    }

    return {
      nome: dep.nome?.trim() || `${dep.parentesco || 'Dependente'} ${idx + 1}`,
      parentesco: dep.parentesco || 'Dependente',
      dataNascimento: dep.dataNascimento,
      idade,
      faixa,
    };
  });

  if (dependentsCount > rawDeps.length) {
    missingDependentBirthDatesCount += dependentsCount - rawDeps.length;
  }

  let extraDocsCount = 0;
  let extraDocsApostilaCount = 0;
  let extraDocsNames: string[] = [];

  if (
    answers &&
    ((answers.documentosComplementares && answers.documentosComplementares.length > 0) ||
      (answers.outrosDocumentosDescricao && answers.outrosDocumentosDescricao.trim().length > 0))
  ) {
    const isMercosul =
      answers.nacionalidadeBrasileira !== false ||
      (lead.subcategoriaSugerida || '').toLowerCase().includes('mercosul');
    const plan = evaluateDocumentLegalizationPlan({
      selectedDocIds: answers.documentosComplementares || [],
      customDocumentsText: answers.outrosDocumentosDescricao || '',
      isMercosulRoute: isMercosul,
      answers,
    });
    extraDocsCount = plan.totalDocumentos;
    extraDocsApostilaCount = plan.totalApostilaObrigatoria;
    extraDocsNames = plan.itens.map((item) => item.nome);
  }

  const CONSULTANT_RISK_LABELS: Record<string, string> = {
    overstay: 'Excesso de prazo / estadia irregular (Overstay)',
    ordenAbandono: 'Notificação ou Orden de Abandono',
    rejeicaoAnterior: 'Rejeição anterior de visto no SERMIG',
    antecedentesCriminais: 'Antecedentes criminais',
    ingressoPassoNaoHabilitado: 'Ingresso por passo fronteiriço não habilitado (Art. 32/127)',
    expulsaoProibicaoIngresso: 'Ordem de expulsão ou proibição de ingresso',
    estadiaIrregular: 'Estadia irregular / multa PDI',
    entradaNaoHabilitada: 'Entrada fora de passo habilitado',
    ordemExpulsao: 'Ordem de expulsão / restrição',
    recusaVistoAnterior: 'Recusa de visto anterior',
    faltaDocumentacao: 'Pendência documental crítica',
    morouOutroPais: 'Residência em 3º país (últimos 5 anos)',
    menorSemAutorizacao: 'Menor sem autorização de ambos os pais',
  };
  const thirdCountryResidency = Boolean(answers?.morouOutroPaisUltimos5Anos);
  const thirdCountryNames = (answers?.outrosPaisesResidencia || '').trim();
  const riskFlags = lead.flagsRisco || [];
  const consultantReviewItems = (answers?.riscoConsultaConsultor || []).map(
    (item) => CONSULTANT_RISK_LABELS[item] || item,
  );

  const compactSignals: string[] = [];
  if (dependentsCount > 0) {
    compactSignals.push(
      minorsCount > 0
        ? `${dependentsCount} dep. (${minorsCount} menor)`
        : `${dependentsCount} dep.`,
    );
  }
  if (answers?.profissaoRegulamentada) {
    compactSignals.push('Prof. regulamentada');
  }
  if (extraDocsCount > 0) {
    compactSignals.push(`${extraDocsCount} ${extraDocsCount > 1 ? 'docs extras' : 'doc extra'}`);
  }
  if (thirdCountryResidency) {
    compactSignals.push('3º país (5a)');
  }
  if (riskFlags.length > 0 || consultantReviewItems.length > 0) {
    const totalAlerts = riskFlags.length + consultantReviewItems.length;
    compactSignals.push(`${totalAlerts} alerta${totalAlerts > 1 ? 's' : ''}`);
  }

  return {
    hasDiagnostic,
    localizacaoLabel: answers?.localizacao || 'Não informada',
    objetivoLabel:
      (answers?.objetivo && OBJETIVO_LABELS[answers.objetivo as DiagnosticObjective]) ||
      lead.interesse ||
      'Não informado',
    dependentsCount,
    minorsCount,
    youngAdults18to24Count,
    missingDependentBirthDatesCount,
    dependentsDetail,
    extraDocsCount,
    extraDocsApostilaCount,
    extraDocsNames,
    thirdCountryResidency,
    thirdCountryNames,
    riskFlags,
    consultantReviewItems,
    compactSignals,
  };
}
