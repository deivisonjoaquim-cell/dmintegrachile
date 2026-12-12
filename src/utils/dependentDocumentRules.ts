import type {
  Case,
  CaseDocument,
  Dependent,
  DocCategory,
} from '../types/domain';
import { calculateAgeFromBirthDate, normalizeDateInputValue } from './dateUtils';

export type DependentAgeBracket =
  | 'menor_18'
  | 'jovem_18_24_estudante'
  | 'adulto_com_deficiencia'
  | 'adulto_18_mais'
  | 'maior_inelegivel_dependente'
  | 'idade_nao_informada';

export interface DependentLegalDocumentRule {
  codigo: string;
  nomeDocumento: string;
  categoriaDoc: DocCategory;
  obrigatorio: boolean;
  peso: number;
  validadeDias: number;
  exigeApostila: boolean;
  exigeTraducao: boolean;
  ordemPrioridadeEmissao: number;
  orgaoEmissor: string;
  fundamentoLegal: string;
  comoObterInstrucoes: string;
  observacao?: string;
}

export interface DependentExemptDocument {
  nomeDocumento: string;
  motivo: string;
  fundamentoLegal: string;
}

export interface DependentAgeProfile {
  idadeExata: number | null;
  dataNascimentoIso: string;
  bracket: DependentAgeBracket;
  bracketLabel: string;
  elegivelComoDependente: boolean;
  isentoAntecedentes: boolean;
  exigeAutorizacaoViagem: boolean;
  exigeComprovacaoEstudos: boolean;
  exigeSustentoEconomico: boolean;
  resumoLegal: string;
  alertaElegibilidade?: string;
  fundamentosLegais: string[];
}

export interface DependentDocumentPlan {
  profile: DependentAgeProfile;
  obrigatorios: DependentLegalDocumentRule[];
  condicionais: DependentLegalDocumentRule[];
  isentos: DependentExemptDocument[];
}

export type DependentLike = Pick<
  Dependent,
  | 'nomeCompleto'
  | 'parentesco'
  | 'dataNascimento'
  | 'idade'
  | 'estudante'
  | 'possuiDeficiencia'
  | 'nacionalidade'
  | 'viajaComAmbosOsPais'
  | 'possuiGuardaUnica'
>;

function normalizeParentesco(parentesco?: string): string {
  return (parentesco || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

export function isChildRelationship(parentesco?: string): boolean {
  const norm = normalizeParentesco(parentesco);
  return (
    norm.includes('filh') ||
    norm.includes('entead') ||
    norm.includes('menor')
  );
}

export function isSpouseRelationship(parentesco?: string): boolean {
  const norm = normalizeParentesco(parentesco);
  return (
    norm.includes('conjuge') ||
    norm.includes('espos') ||
    norm.includes('marid') ||
    norm.includes('companheir') ||
    norm.includes('uniao')
  );
}

export function isParentRelationship(parentesco?: string): boolean {
  const norm = normalizeParentesco(parentesco);
  return norm.includes('pai') || norm.includes('mae') || norm.includes('ascendente');
}

export function isMercosulNationality(nacionalidade?: string): boolean {
  const norm = (nacionalidade || 'Brasileira')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
  if (!norm) return true;
  return (
    norm.includes('brasil') ||
    norm.includes('argentin') ||
    norm.includes('uruguai') ||
    norm.includes('paraguai') ||
    norm.includes('boliv') ||
    norm.includes('peruan') ||
    norm.includes('colomb') ||
    norm.includes('equator')
  );
}

/**
 * Calcula a idade exata priorizando `dataNascimento` e usando `idade` como fallback legado.
 */
export function calculateDependentAge(
  dep: Pick<DependentLike, 'dataNascimento' | 'idade'>,
  referenceDate: Date = new Date(),
): number | null {
  const fromBirthDate = calculateAgeFromBirthDate(dep.dataNascimento, referenceDate);
  if (fromBirthDate !== null) return fromBirthDate;
  if (typeof dep.idade === 'number' && Number.isFinite(dep.idade) && dep.idade >= 0 && dep.idade <= 130) {
    return Math.floor(dep.idade);
  }
  return null;
}

/**
 * Classifica o dependente segundo a Ley Nº 21.325 (Art. 70 e Art. 74),
 * Decreto Supremo Nº 177/2022 e Decreto Nº 5.852/2006 (dispensa de tradução Mercosul).
 */
export function classifyDependentAgeProfile(
  dep: DependentLike,
  referenceDate: Date = new Date(),
): DependentAgeProfile {
  const dataNascimentoIso = normalizeDateInputValue(dep.dataNascimento);
  const idadeExata = calculateDependentAge(dep, referenceDate);
  const isChild = isChildRelationship(dep.parentesco);
  const isSpouse = isSpouseRelationship(dep.parentesco);
  const isParent = isParentRelationship(dep.parentesco);
  const mercosul = isMercosulNationality(dep.nacionalidade);

  if (idadeExata === null) {
    return {
      idadeExata: null,
      dataNascimentoIso,
      bracket: 'idade_nao_informada',
      bracketLabel: 'Data de nascimento pendente',
      elegivelComoDependente: true,
      isentoAntecedentes: false,
      exigeAutorizacaoViagem: isChild,
      exigeComprovacaoEstudos: false,
      exigeSustentoEconomico: true,
      resumoLegal:
        'Informe a data de nascimento para definir automaticamente se há isenção de antecedentes criminais (< 18 anos), exigência de autorização parental ou comprovação estudantil (18 a 24 anos — Art. 74, Ley Nº 21.325).',
      fundamentosLegais: ['Ley Nº 21.325 (Art. 70 e Art. 74)', 'Decreto Supremo Nº 177/2022'],
    };
  }

  // 1. Menor de 18 anos
  if (idadeExata < 18) {
    const precisaAutorizacao =
      dep.possuiGuardaUnica === true ? false : dep.viajaComAmbosOsPais !== true;
    return {
      idadeExata,
      dataNascimentoIso,
      bracket: 'menor_18',
      bracketLabel: `Menor de 18 anos (${idadeExata} ${idadeExata === 1 ? 'ano' : 'anos'})`,
      elegivelComoDependente: true,
      isentoAntecedentes: true,
      exigeAutorizacaoViagem: precisaAutorizacao,
      exigeComprovacaoEstudos: false,
      exigeSustentoEconomico: true,
      resumoLegal:
        'Menor de 18 anos é isento de Certificado de Antecedentes Criminais da Polícia Federal no SERMIG. Exige certidão de nascimento apostilada (60 dias) e documentação de poder familiar / autorização de viagem e residência quando aplicável.',
      fundamentosLegais: [
        'Ley Nº 21.325 (Art. 74 — Dependência de filhos menores)',
        'Decreto Supremo Nº 177/2022 (isenção de antecedentes para menores de 18 anos)',
        'Convenção da Haia / Resolução CNJ Nº 228',
      ],
    };
  }

  // 2. Filho(a) ou Enteado(a) com 18+ anos -> Art. 74 Ley 21.325
  if (isChild) {
    if (dep.possuiDeficiencia === true) {
      return {
        idadeExata,
        dataNascimentoIso,
        bracket: 'adulto_com_deficiencia',
        bracketLabel: `Filho(a) com deficiência — elegível sem limite etário (${idadeExata} anos)`,
        elegivelComoDependente: true,
        isentoAntecedentes: false,
        exigeAutorizacaoViagem: false,
        exigeComprovacaoEstudos: false,
        exigeSustentoEconomico: true,
        resumoLegal:
          'Pelo Art. 74 da Ley Nº 21.325, filhos com deficiência devidamente certificada podem ser enquadrados como dependentes sem limite de idade. Exige laudo/certificado oficial de deficiência apostilado, certidão de nascimento apostilada e Antecedentes Criminais PF (60 dias).',
        fundamentosLegais: [
          'Ley Nº 21.325 (Art. 74 — Dependentes com deficiência sem limite etário)',
          'Decreto Supremo Nº 177/2022 (Antecedentes válidos 60 dias)',
          'Convenção da Haia / Resolução CNJ Nº 228',
        ],
      };
    }

    if (idadeExata <= 24 && dep.estudante === true) {
      return {
        idadeExata,
        dataNascimentoIso,
        bracket: 'jovem_18_24_estudante',
        bracketLabel: `Filho(a) estudante 18–24 anos (${idadeExata} anos)`,
        elegivelComoDependente: true,
        isentoAntecedentes: false,
        exigeAutorizacaoViagem: false,
        exigeComprovacaoEstudos: true,
        exigeSustentoEconomico: true,
        resumoLegal:
          'Pelo Art. 74 da Ley Nº 21.325, filhos solteiros entre 18 e 24 anos podem ser enquadrados como dependentes desde que comprovem vínculo estudantil em instituição reconhecida e dependência econômica (habilitados a trabalhar conforme Art. 74). Exige Antecedentes Criminais PF apostilados (validade 60 dias).',
        fundamentosLegais: [
          'Ley Nº 21.325 (Art. 74 — Filhos estudantes até 24 anos)',
          'Decreto Supremo Nº 177/2022 (Antecedentes válidos 60 dias)',
          'Convenção da Haia / Resolução CNJ Nº 228',
        ],
      };
    }

    const alertaMotivo =
      idadeExata >= 25
        ? `Com ${idadeExata} anos, pela Ley Nº 21.325 (Art. 74), filhos maiores de 24 anos só se enquadram como dependentes no SERMIG em caso de deficiência certificada.${mercosul ? ' Caso contrário, recomenda-se protocolo próprio como Titular na Subcategoria 15 (Acordo Mercosul).' : ' Recomenda-se protocolo próprio em subcategoria autônoma.'}`
        : `Filho(a) com ${idadeExata} anos (18–24) marcado como não estudante: o Art. 74 da Ley Nº 21.325 só autoriza dependência nessa faixa para filhos solteiros estudantes (ou com deficiência certificada).${mercosul ? ' Se não estiver matriculado, indique protocolo próprio como Titular na Subcategoria 15 (Acordo Mercosul).' : ' Avalie protocolo autônomo.'}`;

    return {
      idadeExata,
      dataNascimentoIso,
      bracket: 'maior_inelegivel_dependente',
      bracketLabel:
        idadeExata >= 25
          ? `Filho(a) 25+ anos — Rota Titular (${idadeExata} anos)`
          : `Filho(a) 18–24 não estudante (${idadeExata} anos)`,
      elegivelComoDependente: false,
      isentoAntecedentes: false,
      exigeAutorizacaoViagem: false,
      exigeComprovacaoEstudos: false,
      exigeSustentoEconomico: false,
      resumoLegal: alertaMotivo,
      alertaElegibilidade: alertaMotivo,
      fundamentosLegais: [
        'Ley Nº 21.325 (Art. 74 — Limite etário, estudantil e deficiência para dependentes)',
        ...(mercosul ? ['Acordo de Residência Mercosul (Subcategoria 15)'] : []),
        'Decreto Supremo Nº 177/2022',
      ],
    };
  }

  // 3. Adulto >= 18 anos (Cônjuge, Companheiro(a), Pai/Mãe ou Outro)
  const labelVinculo = isSpouse
    ? `Cônjuge / Companheiro(a) (${idadeExata} anos)`
    : isParent
      ? `Pai / Mãe dependente (${idadeExata} anos)`
      : `Adulto dependente (${idadeExata} anos)`;

  const resumoAdulto = isSpouse
    ? 'Dependente adulto (≥ 18 anos): exige Antecedentes Criminais da Polícia Federal apostilados (validade 60 dias), certidão de casamento ou união civil formalizada apostilada e declaração juramentada de expensas pelo titular.'
    : isParent
      ? 'Ascendente (Pai/Mãe ≥ 18 anos): exige Antecedentes Criminais da PF apostilados (60 dias), certidão de nascimento do titular comprovando filiação apostilada e comprovação de dependência econômica / declaração de expensas (Art. 74, Ley Nº 21.325).'
      : 'Adulto (≥ 18 anos): exige Antecedentes Criminais da PF apostilados (validade 60 dias) e comprovação documental do vínculo e dependência perante o SERMIG.';

  return {
    idadeExata,
    dataNascimentoIso,
    bracket: 'adulto_18_mais',
    bracketLabel: labelVinculo,
    elegivelComoDependente: true,
    isentoAntecedentes: false,
    exigeAutorizacaoViagem: false,
    exigeComprovacaoEstudos: false,
    exigeSustentoEconomico: true,
    resumoLegal: resumoAdulto,
    fundamentosLegais: [
      'Ley Nº 21.325 (Art. 74 — Dependentes legais)',
      'Decreto Supremo Nº 177/2022 (Antecedentes 60 dias)',
      'Convenção da Haia / Resolução CNJ Nº 228',
    ],
  };
}

/**
 * Gera a matriz documental exata exigida pelo SERMIG conforme idade e parentesco.
 * Respeita o Decreto Nº 5.852/2006 (dispensa de tradução para documentos em português
 * em processos Mercosul, mantendo opção configurável para demais subcategorias).
 */
export function buildDependentDocumentPlan(
  dep: DependentLike,
  options?: {
    referenceDate?: Date;
    dispensaTraducaoMercosul?: boolean;
  },
): DependentDocumentPlan {
  const referenceDate = options?.referenceDate ?? new Date();
  const mercosul = isMercosulNationality(dep.nacionalidade);
  const exigeTraducaoCertidoes =
    options?.dispensaTraducaoMercosul === true
      ? false
      : !mercosul;

  const profile = classifyDependentAgeProfile(dep, referenceDate);
  const obrigatorios: DependentLegalDocumentRule[] = [];
  const condicionais: DependentLegalDocumentRule[] = [];
  const isentos: DependentExemptDocument[] = [];

  // 1. Passaporte vigente (universal para todas as idades)
  obrigatorios.push({
    codigo: 'DEP_PASSAPORTE',
    nomeDocumento: 'Passaporte válido (página de dados pessoais)',
    categoriaDoc: 'Identidade',
    obrigatorio: true,
    peso: 5,
    validadeDias: 0,
    exigeApostila: false,
    exigeTraducao: false,
    ordemPrioridadeEmissao: 1,
    orgaoEmissor: 'Polícia Federal / Órgão Emissor',
    fundamentoLegal: 'Ley Nº 21.325 · Guia Procedimental SERMIG',
    comoObterInstrucoes:
      'Digitalização colorida nítida da folha de identificação do passaporte (validade mínima recomendada de 12 meses).',
  });

  // 2. Foto digital padrão SERMIG (universal)
  obrigatorios.push({
    codigo: 'DEP_FOTO_SERMIG',
    nomeDocumento: 'Fotografia digital colorida (fundo branco padrão SERMIG)',
    categoriaDoc: 'Identidade',
    obrigatorio: true,
    peso: 3,
    validadeDias: 0,
    exigeApostila: false,
    exigeTraducao: false,
    ordemPrioridadeEmissao: 2,
    orgaoEmissor: 'Foto digital (Portal do Cliente)',
    fundamentoLegal: 'Manual de Protocolo Eletrônico SERMIG',
    comoObterInstrucoes:
      'Foto frontal recente, fundo branco uniforme, sem óculos escuros ou acessórios.',
  });

  // 3. Certidão de Vínculo conforme parentesco
  if (isChildRelationship(dep.parentesco)) {
    obrigatorios.push({
      codigo: 'DEP_CERTIDAO_NASCIMENTO',
      nomeDocumento: 'Certidão de Nascimento em 2ª via atualizada (Apostilada)',
      categoriaDoc: 'Familiares',
      obrigatorio: true,
      peso: 5,
      validadeDias: 60,
      exigeApostila: true,
      exigeTraducao: exigeTraducaoCertidoes,
      ordemPrioridadeEmissao: 4,
      orgaoEmissor: 'Cartório de Registro Civil + Apostila CNJ',
      fundamentoLegal: 'Ley Nº 21.325 Art. 74 · Convenção da Haia (CNJ 228)',
      comoObterInstrucoes:
        'Emitir 2ª via recente (com filiação completa) e apostilar em cartório autorizado pelo CNJ antes do protocolo (validade recomendada 60 dias).',
    });
  } else if (isSpouseRelationship(dep.parentesco)) {
    obrigatorios.push({
      codigo: 'DEP_CERTIDAO_CASAMENTO',
      nomeDocumento: 'Certidão de Casamento ou União Civil formalizada (Apostilada)',
      categoriaDoc: 'Familiares',
      obrigatorio: true,
      peso: 5,
      validadeDias: 60,
      exigeApostila: true,
      exigeTraducao: exigeTraducaoCertidoes,
      ordemPrioridadeEmissao: 4,
      orgaoEmissor: 'Cartório de Registro Civil + Apostila CNJ',
      fundamentoLegal: 'Ley Nº 21.325 Art. 74 · Decreto Supremo Nº 177/2022',
      comoObterInstrucoes:
        'Certidão de casamento em 2ª via atualizada ou escritura pública de união estável/Acuerdo de Unión Civil apostilada.',
    });
  } else if (isParentRelationship(dep.parentesco)) {
    obrigatorios.push({
      codigo: 'DEP_CERTIDAO_FILIACAO_TITULAR',
      nomeDocumento: 'Certidão de Nascimento do Titular comprovando filiação (Apostilada)',
      categoriaDoc: 'Familiares',
      obrigatorio: true,
      peso: 5,
      validadeDias: 60,
      exigeApostila: true,
      exigeTraducao: exigeTraducaoCertidoes,
      ordemPrioridadeEmissao: 4,
      orgaoEmissor: 'Cartório de Registro Civil + Apostila CNJ',
      fundamentoLegal: 'Ley Nº 21.325 Art. 74 · Decreto Supremo Nº 177/2022',
      comoObterInstrucoes:
        'Certidão de nascimento do titular constando o nome do pai/mãe dependente, em 2ª via atualizada e apostilada.',
    });
  } else {
    obrigatorios.push({
      codigo: 'DEP_CERTIDAO_VINCULO',
      nomeDocumento: 'Certidão comprobatória de vínculo familiar (Apostilada)',
      categoriaDoc: 'Familiares',
      obrigatorio: true,
      peso: 5,
      validadeDias: 60,
      exigeApostila: true,
      exigeTraducao: exigeTraducaoCertidoes,
      ordemPrioridadeEmissao: 4,
      orgaoEmissor: 'Cartório de Registro Civil + Apostila CNJ',
      fundamentoLegal: 'Ley Nº 21.325 Art. 74 · Convenção da Haia',
      comoObterInstrucoes: 'Emitir certidão atualizada comprovando o grau de parentesco com Apostila de Haia.',
    });
  }

  // 4. Regras específicas por faixa etária
  if (profile.bracket === 'menor_18') {
    isentos.push({
      nomeDocumento: 'Certificado de Antecedentes Criminais (Polícia Federal)',
      motivo: `Isento automaticamente porque o dependente tem ${profile.idadeExata} anos (menor de 18 anos).`,
      fundamentoLegal: 'Ley Nº 21.325 · Decreto Supremo Nº 177/2022',
    });

    if (dep.possuiGuardaUnica === true) {
      obrigatorios.push({
        codigo: 'DEP_SENTENCA_GUARDA',
        nomeDocumento: 'Sentença de Guarda Exclusiva ou Certidão de Óbito do outro genitor (Apostilada)',
        categoriaDoc: 'Familiares',
        obrigatorio: true,
        peso: 5,
        validadeDias: 0,
        exigeApostila: true,
        exigeTraducao: exigeTraducaoCertidoes,
        ordemPrioridadeEmissao: 5,
        orgaoEmissor: 'Poder Judiciário / Cartório + Apostila CNJ',
        fundamentoLegal: 'Ley Nº 21.325 · Diretrizes SERMIG para menores',
        comoObterInstrucoes:
          'Apresentar decisão judicial definitiva com autorização de residência no exterior (ou certidão de óbito), apostilada.',
      });
    } else if (dep.viajaComAmbosOsPais === true) {
      condicionais.push({
        codigo: 'DEP_AUTORIZACAO_VIAGEM_PAIS',
        nomeDocumento: 'Autorização de Viagem e Residência assinada por ambos os pais (Apostilada)',
        categoriaDoc: 'Familiares',
        obrigatorio: false,
        peso: 4,
        validadeDias: 0,
        exigeApostila: true,
        exigeTraducao: exigeTraducaoCertidoes,
        ordemPrioridadeEmissao: 5,
        orgaoEmissor: 'Tabelionato de Notas + Apostila CNJ',
        fundamentoLegal: 'Ley Nº 21.325 · Controle Migratório PDI / SERMIG',
        comoObterInstrucoes:
          'Recomendada quando ambos os pais solicitam juntos caso um dos genitores não esteja presente no embarque ou trâmite.',
      });
    } else {
      obrigatorios.push({
        codigo: 'DEP_AUTORIZACAO_VIAGEM_PAIS',
        nomeDocumento: 'Autorização de Viagem e Residência para Menor com firma reconhecida (Apostilada)',
        categoriaDoc: 'Familiares',
        obrigatorio: true,
        peso: 5,
        validadeDias: 0,
        exigeApostila: true,
        exigeTraducao: exigeTraducaoCertidoes,
        ordemPrioridadeEmissao: 5,
        orgaoEmissor: 'Tabelionato de Notas + Apostila CNJ',
        fundamentoLegal: 'Ley Nº 21.325 · Normativa SERMIG / PDI para menores',
        comoObterInstrucoes:
          'Autorização expressa de viagem e fixação de residência no Chile assinada pelo genitor ausente (ou por ambos) em cartório e apostilada.',
      });
    }
  } else {
    // >= 18 anos ou idade não informada -> exige Antecedentes Criminais PF (60 dias)
    obrigatorios.push({
      codigo: 'DEP_ANTECEDENTES_PF',
      nomeDocumento: 'Certificado de Antecedentes Criminais (Polícia Federal) Apostilado',
      categoriaDoc: 'Antecedentes',
      obrigatorio: true,
      peso: 5,
      validadeDias: 60,
      exigeApostila: true,
      exigeTraducao: false,
      ordemPrioridadeEmissao: 18,
      orgaoEmissor: 'Polícia Federal + Apostila CNJ',
      fundamentoLegal: 'Decreto Supremo Nº 177/2022 (validade máxima 60 dias no SERMIG)',
      comoObterInstrucoes:
        'Emitir somente na reta final antes do protocolo (validade de 60 dias no SERMIG) e apostilar eletronicamente (e-Apostila CNJ).',
      observacao:
        profile.bracket === 'idade_nao_informada'
          ? 'Obrigatório para maiores de 18 anos. Informe a data de nascimento caso seja menor de 18 anos para aplicar isenção.'
          : undefined,
    });
  }

  // 5. Filho(a) estudante 18-24 anos (Art. 74 Ley 21.325)
  if (profile.exigeComprovacaoEstudos) {
    obrigatorios.push({
      codigo: 'DEP_COMPROVANTE_ESTUDOS',
      nomeDocumento: 'Certificado de Matrícula / Estudos em Instituição Reconhecida + Declaração de Solteiro(a)',
      categoriaDoc: 'Profissional/Financeiro',
      obrigatorio: true,
      peso: 5,
      validadeDias: 60,
      exigeApostila: true,
      exigeTraducao: exigeTraducaoCertidoes,
      ordemPrioridadeEmissao: 7,
      orgaoEmissor: 'Instituição de Ensino + Cartório',
      fundamentoLegal: 'Ley Nº 21.325 Art. 74 (filhos solteiros estudantes até 24 anos)',
      comoObterInstrucoes:
        'Comprovante de matrícula vigente em instituição educacional reconhecida pelo Estado, acompanhado de declaração de estado civil solteiro e dependência econômica.',
    });
  }

  // 5b. Dependente com deficiência certificada (Art. 74 Ley 21.325)
  if (dep.possuiDeficiencia === true) {
    obrigatorios.push({
      codigo: 'DEP_LAUDO_DEFICIENCIA',
      nomeDocumento: 'Laudo / Certificado Oficial de Deficiência (Apostilado)',
      categoriaDoc: 'Familiares',
      obrigatorio: true,
      peso: 5,
      validadeDias: 0,
      exigeApostila: true,
      exigeTraducao: exigeTraducaoCertidoes,
      ordemPrioridadeEmissao: 6,
      orgaoEmissor: 'Órgão Médico Oficial / Cartório + Apostila CNJ',
      fundamentoLegal: 'Ley Nº 21.325 Art. 74 (enquadramento de dependente com deficiência sem limite etário)',
      comoObterInstrucoes:
        'Apresentar laudo médico oficial ou certificado de deficiência reconhecido, devidamente apostilado (e traduzido se fora da dispensa Mercosul).',
    });
  }

  // 6. Declaração de Expensas / Sustento Econômico (quando elegível como dependente)
  if (profile.elegivelComoDependente && profile.exigeSustentoEconomico) {
    obrigatorios.push({
      codigo: 'DEP_DECLARACAO_EXPENSAS',
      nomeDocumento: 'Declaração Juramentada de Expensas / Sustento Econômico pelo Titular',
      categoriaDoc: 'Profissional/Financeiro',
      obrigatorio: true,
      peso: 4,
      validadeDias: 60,
      exigeApostila: false,
      exigeTraducao: false,
      ordemPrioridadeEmissao: 10,
      orgaoEmissor: 'Titular (Notaría / Modelo SERMIG)',
      fundamentoLegal: 'Ley Nº 21.325 Art. 74 · Decreto Supremo Nº 177/2022',
      comoObterInstrucoes:
        'Declaração formal do titular comprometendo-se com o sustento econômico do dependente durante a residência no Chile.',
    });
  }

  return {
    profile,
    obrigatorios: obrigatorios.sort((a, b) => a.ordemPrioridadeEmissao - b.ordemPrioridadeEmissao),
    condicionais,
    isentos,
  };
}

/**
 * Gera os `CaseDocument` faltantes no checklist de um caso para um dependente específico,
 * respeitando estritamente a faixa etária (evitando duplicatas por nome normalizado).
 */
export function buildMissingDependentCaseDocuments(params: {
  dependent: Dependent;
  activeCase: Pick<Case, 'id' | 'clientId'>;
  existingDocs: CaseDocument[];
  makeIdFn: (prefix: string) => string;
  dispensaTraducaoMercosul?: boolean;
  referenceDate?: Date;
  nowIso?: string;
}): CaseDocument[] {
  const {
    dependent,
    activeCase,
    existingDocs,
    makeIdFn,
    dispensaTraducaoMercosul = true,
    referenceDate = new Date(),
    nowIso = new Date().toISOString(),
  } = params;

  const plan = buildDependentDocumentPlan(dependent, {
    referenceDate,
    dispensaTraducaoMercosul,
  });

  const personKey = dependent.nomeCompleto.trim().toLowerCase();
  const existingForPerson = existingDocs.filter(
    (d) =>
      d.caseId === activeCase.id &&
      (d.pessoa || '').trim().toLowerCase() === personKey,
  );

  const normalizeName = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toLowerCase();

  const existingNames = new Set(existingForPerson.map((d) => normalizeName(d.nomeDocumento)));
  const existingCodes = new Set(
    existingForPerson.map((d) => (d.visaRequirementId || '').trim().toLowerCase()).filter(Boolean),
  );

  const missing: CaseDocument[] = [];
  for (const rule of plan.obrigatorios) {
    const reqKey = `dep_rule_${rule.codigo.toLowerCase()}`;
    const normRuleName = normalizeName(rule.nomeDocumento);
    const alreadyExists =
      existingCodes.has(reqKey) ||
      existingNames.has(normRuleName) ||
      (rule.codigo === 'DEP_PASSAPORTE' &&
        Array.from(existingNames).some((n) => n.includes('passaporte'))) ||
      (rule.codigo === 'DEP_ANTECEDENTES_PF' &&
        Array.from(existingNames).some((n) => n.includes('antecedentes'))) ||
      (rule.codigo === 'DEP_FOTO_SERMIG' &&
        Array.from(existingNames).some((n) => n.includes('foto')));

    if (alreadyExists) continue;

    missing.push({
      id: makeIdFn('doc'),
      caseId: activeCase.id,
      clientId: activeCase.clientId,
      pessoa: dependent.nomeCompleto.trim(),
      visaRequirementId: reqKey,
      nomeDocumento: rule.nomeDocumento,
      categoriaDoc: rule.categoriaDoc,
      etapaEsteira: '1 Aguardando Envio',
      ordemEmissao: rule.ordemPrioridadeEmissao,
      status: 'Pendente',
      validadeDias: rule.validadeDias,
      orgaoEmissor: rule.orgaoEmissor,
      apostilado: false,
      traduzido: false,
      exigeApostila: rule.exigeApostila,
      exigeTraducao: rule.exigeTraducao,
      obrigatorio: rule.obrigatorio,
      peso: rule.peso,
      versao: 1,
      observacoes: `${rule.fundamentoLegal} — ${rule.comoObterInstrucoes}`,
      updatedAt: nowIso,
    });
  }

  return missing;
}
