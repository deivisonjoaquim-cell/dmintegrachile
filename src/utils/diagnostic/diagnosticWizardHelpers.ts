import type {
  DiagnosticAnswers,
  DiagnosticRuleItem,
  RiskFieldKey,
} from '../../types/domain';
import { isYes, type ContradictionItem } from './diagnosticTypes';

export interface AdaptiveWizardMeta {
  visiveisPorEtapa: Record<number, string[]>;
  totalVisiveis: number;
  respondidas: number;
  faltamPerguntas: number;
  tempoEstimadoMinutos: number;
  percentualProgresso: number;
}

export function getAdaptiveWizardMeta(answers: DiagnosticAnswers): AdaptiveWizardMeta {
  const step1 = ['nome', 'whatsapp', 'email', 'cidadeUf', 'origem'];

  const step2 = ['localizacao', 'faixaEtaria'];
  if (answers.localizacao === 'No Chile como turista') {
    step2.push('diasTuristaNoChile', 'jaProrrogouTurismo');
  }
  if (answers.localizacao === 'No Chile com residência') {
    step2.push('mesesResidenciaChile', 'residenteSubcategoriaAtual', 'residenteVenceEmDias');
    if ((answers.mesesResidenciaChile ?? 0) >= 12) {
      step2.push('residenteMesesForaUltimoAno');
    }
  }
  if (answers.localizacao === 'No Brasil' || answers.localizacao === 'Em outro país') {
    step2.push('entradaRecenteChileTurista');
  }
  step2.push('nacionalidadeBrasileira', 'possuiSegundaNacionalidade');
  if (isYes(answers.possuiSegundaNacionalidade)) {
    step2.push('segundaNacionalidadeQual');
  }
  step2.push('passaporteStatus');
  if (answers.passaporteStatus !== 'nao_possui') {
    step2.push('passaporteValidadeMeses');
  }

  const step3 = ['vinculoFamiliarChile'];
  if (isYes(answers.vinculoFamiliarChile)) {
    step3.push('familiarStatusChile', 'vinculoTipo', 'vinculoFormalizado');
  }

  const step4 = ['objetivo'];
  if (answers.objetivo === 'trabalho_formal' || answers.objetivo === 'servicos_90d') {
    step4.push('possuiOfertaTrabalhoFormal', 'profissaoRegulamentada');
    if (isYes(answers.possuiOfertaTrabalhoFormal)) {
      step4.push('contratoNotariadoEmpresaChilena');
    }
  } else if (answers.objetivo === 'estudar') {
    step4.push('possuiMatriculaReconhecida');
  } else if (answers.objetivo === 'aposentado_renda') {
    step4.push('possuiRendaPassiva', 'faixaRendaMensalUsd');
  } else if (answers.objetivo === 'empreender_investir') {
    step4.push('possuiCapitalComprovadoOrigem');
    if (isYes(answers.possuiCapitalComprovadoOrigem)) {
      step4.push('investimentoAcima500kUsd');
    }
  } else if (answers.objetivo === 'dependente_titular') {
    step4.push('titularTemResidenciaChile');
  } else if (answers.objetivo === 'tratamento_medico') {
    step4.push('possuiCertificadoMedicoChile');
  } else if (answers.objetivo === 'religioso') {
    step4.push('possuiRespaldoEntidadeReligiosa');
  } else if (answers.objetivo === 'temporada') {
    step4.push('possuiContratoSazonal');
  } else if (answers.objetivo === 'humanitario') {
    step4.push('motivoHumanitarioTipo');
  } else if (answers.objetivo === 'ex_titular_definitiva') {
    step4.push('jaTeveResidenciaDefinitiva');
  } else if (answers.objetivo === 'negocios_multipla_entrada') {
    step4.push('possuiCartaConviteNegocios');
  } else if (answers.objetivo === 'acordo_internacional') {
    step4.push('acordoInternacionalTipo');
  }

  const step5 = [
    'overstay',
    'ordenAbandono',
    'rejeicaoAnterior',
    'antecedentesCriminais',
    'ingressoPassoNaoHabilitado',
    'expulsaoProibicaoIngresso',
  ];

  const step6 = ['familiaAcompanhante'];
  if (isYes(answers.familiaAcompanhante)) {
    step6.push('composicaoFamiliar', 'quantidadeDependentes');
  }
  step6.push('prazoPretendido', 'documentosJaPossui', 'lgpdAceito');

  const visiveisPorEtapa: Record<number, string[]> = {
    1: step1,
    2: step2,
    3: step3,
    4: step4,
    5: step5,
    6: step6,
  };

  const allVisible = [...step1, ...step2, ...step3, ...step4, ...step5, ...step6];
  const consultaSet = new Set(answers.riscoConsultaConsultor || []);

  const isAnswered = (field: string): boolean => {
    if (
      (field === 'overstay' ||
        field === 'ordenAbandono' ||
        field === 'rejeicaoAnterior' ||
        field === 'antecedentesCriminais' ||
        field === 'ingressoPassoNaoHabilitado' ||
        field === 'expulsaoProibicaoIngresso') &&
      consultaSet.has(field as RiskFieldKey)
    ) {
      return true;
    }
    const val = (answers as unknown as Record<string, unknown>)[field];
    if (field === 'documentosJaPossui') {
      return Array.isArray(val) && val.length > 0;
    }
    if (field === 'lgpdAceito') {
      return val === true;
    }
    if (typeof val === 'boolean') return true;
    if (typeof val === 'number') return !Number.isNaN(val);
    if (typeof val === 'string') return val.trim().length > 0;
    return false;
  };

  const respondidas = allVisible.filter(isAnswered).length;
  const totalVisiveis = allVisible.length;
  const faltamPerguntas = Math.max(0, totalVisiveis - respondidas);
  const tempoEstimadoMinutos = faltamPerguntas === 0 ? 0 : Math.max(1, Math.ceil(faltamPerguntas * 0.2));
  const percentualProgresso = totalVisiveis > 0 ? Math.round((respondidas / totalVisiveis) * 100) : 0;

  return {
    visiveisPorEtapa,
    totalVisiveis,
    respondidas,
    faltamPerguntas,
    tempoEstimadoMinutos,
    percentualProgresso,
  };
}

export function findRule(
  rules: DiagnosticRuleItem[],
  condicao: DiagnosticRuleItem['condicao'],
): DiagnosticRuleItem | undefined {
  return rules.find((r) => r.condicao === condicao && r.ativa);
}

export function detectDiagnosticContradictions(answers: DiagnosticAnswers): ContradictionItem[] {
  const list: ContradictionItem[] = [];

  if (answers.localizacao === 'No Brasil' && isYes(answers.entradaRecenteChileTurista)) {
    list.push({
      codigo: 'CONT-LOC-TUR',
      titulo: 'Localização no Brasil e pendência de saída recente como turista',
      descricao:
        'Você informou estar no Brasil neste momento, mas também sinalizou entrada recente no Chile como turista com saída ou pendência em aberto.',
      perguntaEsclarecimento: 'Você já retornou fisicamente ao Brasil com saída migratória regular registrada ou ainda está no Chile?',
      fixLabel: 'Marcar que não há pendência de saída',
      fixPatch: { entradaRecenteChileTurista: false },
    });
  }

  if (
    (answers.faixaEtaria === 'menor_18_com_pais' || answers.faixaEtaria === 'menor_18_desacompanhado') &&
    (answers.objetivo === 'aposentado_renda' || answers.objetivo === 'trabalho_formal')
  ) {
    list.push({
      codigo: 'CONT-IDADE-OBJ',
      titulo: 'Menor de idade com objetivo laboral ou aposentadoria',
      descricao:
        'Perfis menores de 18 anos normalmente solicitam residência vinculada aos pais/responsáveis ou por estudos, não por aposentadoria ou contrato formal.',
      perguntaEsclarecimento: 'O solicitante é o menor de idade acompanhando os pais ou você está preenchendo para um adulto?',
      fixLabel: 'Ajustar faixa etária para maior de 18 anos',
      fixPatch: { faixaEtaria: 'maior_18' },
    });
  }

  if (answers.localizacao === 'No Chile com residência' && answers.passaporteStatus === 'nao_possui') {
    list.push({
      codigo: 'CONT-RES-PAS',
      titulo: 'Residente no Chile sem passaporte',
      descricao: 'Para tramitar prorrogação ou Residência Definitiva no SERMIG é indispensável documento de viagem vigente.',
      perguntaEsclarecimento: 'Seu passaporte venceu recentemente ou você ingressou apenas com RG e precisa emitir passaporte?',
      fixLabel: 'Marcar passaporte como vencido',
      fixPatch: { passaporteStatus: 'vencido', passaporteValidadeMeses: 0 },
    });
  }

  if (isYes(answers.vinculoFormalizado) && answers.vinculoFamiliarChile === false) {
    list.push({
      codigo: 'CONT-VINC-INC',
      titulo: 'Vínculo marcado como formalizado, porém sem vínculo familiar no Chile',
      descricao: 'Você assinalou vínculo formalizado, mas indicou não possuir familiar chileno ou residente definitivo.',
      perguntaEsclarecimento: 'O familiar com quem possui vínculo reside no Chile com Cédula ou Residência Definitiva?',
      fixLabel: 'Limpar vínculo formalizado',
      fixPatch: { vinculoFormalizado: false },
    });
  }

  if (answers.passaporteStatus === 'vencido' && (answers.passaporteValidadeMeses ?? 0) >= 12) {
    list.push({
      codigo: 'CONT-PAS-VAL',
      titulo: 'Passaporte vencido com validade informada igual ou superior a 12 meses',
      descricao: 'O status do passaporte está marcado como vencido, mas os meses de validade estão preenchidos acima de 12.',
      perguntaEsclarecimento: 'O passaporte já foi renovado ou encontra-se vencido no momento?',
      fixLabel: 'Ajustar status para passaporte válido',
      fixPatch: { passaporteStatus: 'valido' },
    });
  }

  if (answers.passaporteStatus === 'valido' && (answers.passaporteValidadeMeses ?? 0) <= 0) {
    list.push({
      codigo: 'CONT-PAS-ZERO',
      titulo: 'Passaporte marcado como válido, porém com 0 meses de validade',
      descricao: 'Você indicou que o passaporte está válido, mas preencheu validade igual a 0 meses.',
      perguntaEsclarecimento: 'Seu passaporte está vencido ou possui meses restantes de vigência?',
      fixLabel: 'Marcar passaporte como vencido',
      fixPatch: { passaporteStatus: 'vencido', passaporteValidadeMeses: 0 },
    });
  }

  if (
    answers.localizacao === 'No Chile como turista' &&
    answers.overstay === false &&
    (answers.diasTuristaNoChile === 'mais_180' ||
      (answers.diasTuristaNoChile === 'entre_91_180' && answers.jaProrrogouTurismo === false))
  ) {
    list.push({
      codigo: 'CONT-TUR-OVERSTAY',
      titulo: 'Tempo de permanência como turista excede o limite de 90 dias (Art. 50 Ley 21.325)',
      descricao:
        'A Permanência Transitória (turismo) no Chile dura até 90 dias, prorrogável uma única vez por mais 90 dias mediante taxa (USD 100). Acima desse limite há irregularidade migratória sujeita a multa (Art. 107).',
      perguntaEsclarecimento: 'Você protocolou a Prórroga de Permanencia Transitoria no SERMIG antes do 90º dia ou há dias em excesso?',
      fixLabel: 'Sinalizar excesso de prazo (overstay) para regularização',
      fixPatch: { overstay: true },
    });
  }

  return list;
}
