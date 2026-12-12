import test from 'node:test';
import assert from 'node:assert/strict';
import type { DiagnosticAnswers, Lead } from '../types/domain';
import {
  addDependentMember,
  buildDiagnosticPreSubmitSummary,
  isLeadSlaBreached,
  isValidDiagnosticEmail,
  removeFamilyMemberSafe,
  summarizeLeadDiagnosticIntelligence,
  syncFamilyMembersOnCountChange,
  syncFamilyMembersOnToggle,
  validateDiagnosticStep,
} from './diagnosticWorkflowHelpers';

function makeBaseAnswers(overrides: Partial<DiagnosticAnswers> = {}): DiagnosticAnswers {
  return {
    nome: 'Lucas Almeida',
    whatsapp: '(11) 98888-7777',
    email: 'lucas@example.com',
    cidadeUf: 'São Paulo/SP',
    origem: 'Site',
    localizacao: 'No Brasil',
    nacionalidadeBrasileira: true,
    possuiSegundaNacionalidade: false,
    passaporteStatus: 'valido',
    passaporteValidadeMeses: 36,
    vinculoFamiliarChile: false,
    vinculoFormalizado: false,
    objetivo: 'explorar',
    possuiOfertaTrabalhoFormal: false,
    possuiMatriculaReconhecida: false,
    possuiRendaPassiva: false,
    possuiCapitalComprovadoOrigem: false,
    titularTemResidenciaChile: false,
    overstay: false,
    ordenAbandono: false,
    rejeicaoAnterior: false,
    antecedentesCriminais: false,
    familiaAcompanhante: false,
    quantidadeDependentes: 0,
    prazoPretendido: '1 a 3 meses',
    documentosJaPossui: [],
    lgpdAceito: true,
    lgpdVersao: '1.0',
    ...overrides,
  };
}

test('isValidDiagnosticEmail rejects malformed addresses like abc@ and accepts valid emails', () => {
  assert.equal(isValidDiagnosticEmail('abc@'), false);
  assert.equal(isValidDiagnosticEmail('abc@domain'), false);
  assert.equal(isValidDiagnosticEmail('abc @domain.com'), false);
  assert.equal(isValidDiagnosticEmail(''), false);
  assert.equal(isValidDiagnosticEmail('  cliente@empresa.com.br  '), true);
});

test('validateDiagnosticStep enforces strict email in step 1 and valid birth dates + LGPD in step 6', () => {
  const badEmail = makeBaseAnswers({ email: 'incompleto@' });
  assert.match(validateDiagnosticStep(1, badEmail) || '', /e-mail válido/i);

  const okStep1 = makeBaseAnswers();
  assert.equal(validateDiagnosticStep(1, okStep1), null);

  const futureDob = makeBaseAnswers({
    familiaAcompanhante: true,
    quantidadeDependentes: 1,
    pessoasFamilia: [
      {
        papel: 'Dependente',
        nome: 'Pedro',
        parentesco: 'Filho(a)',
        nacionalidadeBrasileira: true,
        dataNascimento: '2099-05-01',
      },
    ],
  });
  assert.match(
    validateDiagnosticStep(3, futureDob, new Date('2026-12-12T00:00:00Z')) || '',
    /inválida ou futura/i,
  );
  assert.match(
    validateDiagnosticStep(6, futureDob, new Date('2026-12-12T00:00:00Z')) || '',
    /inválida ou futura/i,
  );

  const noLgpd = makeBaseAnswers({ lgpdAceito: false });
  assert.match(validateDiagnosticStep(4, noLgpd) || '', /LGPD/i);
  assert.match(validateDiagnosticStep(6, noLgpd) || '', /LGPD/i);
});

test('family member sync helpers keep quantidadeDependentes and pessoasFamilia aligned', () => {
  const base = makeBaseAnswers();
  const toggled = syncFamilyMembersOnToggle(base, true);
  assert.equal(toggled.familiaAcompanhante, true);
  assert.equal(toggled.quantidadeDependentes, 1);
  assert.equal(toggled.pessoasFamilia?.length, 1);

  const grew = syncFamilyMembersOnCountChange({ ...base, ...toggled }, 3);
  assert.equal(grew.quantidadeDependentes, 3);
  assert.equal(grew.pessoasFamilia?.length, 3);

  const added = addDependentMember({ ...base, ...grew });
  assert.equal(added.quantidadeDependentes, 4);
  assert.equal(added.pessoasFamilia?.length, 4);

  const singleDep = makeBaseAnswers({
    familiaAcompanhante: true,
    quantidadeDependentes: 1,
    pessoasFamilia: [
      {
        papel: 'Dependente',
        nome: 'Ana',
        parentesco: 'Cônjuge',
        nacionalidadeBrasileira: true,
      },
    ],
  });
  const afterRemove = removeFamilyMemberSafe(singleDep, 0);
  assert.equal(afterRemove.quantidadeDependentes, 0);
  assert.equal(afterRemove.familiaAcompanhante, false);
  assert.deepEqual(afterRemove.pessoasFamilia, []);
});

test('buildDiagnosticPreSubmitSummary flags missing birth dates, minors, and third-country residency', () => {
  const answers = makeBaseAnswers({
    familiaAcompanhante: true,
    quantidadeDependentes: 2,
    pessoasFamilia: [
      {
        papel: 'Dependente',
        nome: 'Sofia',
        parentesco: 'Filho(a)',
        nacionalidadeBrasileira: true,
        dataNascimento: '2018-04-10',
      },
      {
        papel: 'Dependente',
        nome: 'Carla',
        parentesco: 'Cônjuge',
        nacionalidadeBrasileira: true,
      },
    ],
    morouOutroPaisUltimos5Anos: true,
    outrosPaisesResidencia: 'Portugal',
    documentosComplementares: ['diploma_graduacao', 'cnh_brasil'],
    outrosDocumentosDescricao: 'Certificado de curso técnico',
  });

  const summary = buildDiagnosticPreSubmitSummary(answers, new Date('2026-12-12T00:00:00Z'));
  assert.equal(summary.dependentsCount, 2);
  assert.equal(summary.minorsCount, 1);
  assert.equal(summary.missingBirthDatesCount, 1);
  assert.equal(summary.extraDocsCount, 2);
  assert.equal(summary.customDocsCount, 1);
  assert.equal(summary.thirdCountryResidency, true);
  assert.ok(summary.alertas.some((a) => a.step === 6 && a.tone === 'warning'));
  assert.ok(summary.alertas.some((a) => a.step === 5 && a.message.includes('Portugal')));
});

test('summarizeLeadDiagnosticIntelligence and isLeadSlaBreached surface triage signals accurately', () => {
  const lead: Lead = {
    id: 'lead_diag',
    nome: 'Fernanda Costa',
    whatsapp: '11999998888',
    email: 'fernanda@example.com',
    cidadeUf: 'Curitiba/PR',
    origem: 'Site',
    interesse: 'Residência Temporal Mercosul',
    statusFunil: 'Novo',
    prioridade: 'Alta',
    notaViabilidade: 82,
    subcategoriaSugerida: '15 - Acordo Mercosul',
    flagsRisco: ['Passaporte com validade curta'],
    lgpdAceito: true,
    lgpdVersao: '1.0',
    lgpdData: '2026-12-12T00:00:00.000Z',
    createdAt: '2026-12-12T00:00:00.000Z',
    respostasTriagem: makeBaseAnswers({
      familiaAcompanhante: true,
      quantidadeDependentes: 2,
      pessoasFamilia: [
        {
          papel: 'Dependente',
          nome: 'Enzo',
          parentesco: 'Filho(a)',
          nacionalidadeBrasileira: true,
          dataNascimento: '2016-06-01',
        },
        {
          papel: 'Dependente',
          nome: 'Mateus',
          parentesco: 'Filho(a)',
          nacionalidadeBrasileira: true,
          dataNascimento: '2006-05-01',
        },
      ],
      documentosComplementares: ['doc_diploma_universitario'],
      morouOutroPaisUltimos5Anos: true,
      outrosPaisesResidencia: 'Argentina',
      riscoConsultaConsultor: ['antecedentesCriminais'],
    }),
  };

  assert.equal(isLeadSlaBreached(lead, 2, Date.parse('2026-12-12T03:00:00.000Z')), true);
  assert.equal(isLeadSlaBreached(lead, 2, Date.parse('2026-12-12T01:00:00.000Z')), false);

  const intel = summarizeLeadDiagnosticIntelligence(lead, new Date('2026-12-12T00:00:00Z'));
  assert.equal(intel.hasDiagnostic, true);
  assert.equal(intel.dependentsCount, 2);
  assert.equal(intel.minorsCount, 1);
  assert.equal(intel.youngAdults18to24Count, 1);
  assert.equal(intel.extraDocsCount, 1);
  assert.equal(intel.thirdCountryResidency, true);
  assert.ok(intel.compactSignals.includes('2 dep. (1 menor)'));
  assert.ok(intel.compactSignals.includes('1 doc extra'));
  assert.ok(intel.compactSignals.includes('3º país (5a)'));
  assert.ok(intel.compactSignals.includes('2 alertas'));
  assert.deepEqual(intel.consultantReviewItems, ['Antecedentes criminais']);
});

test('validateDiagnosticStep rejects future titular birth date and pre-submit / lead intel surface tourist >90d, regulated profession & Ley 21.655 risks', () => {
  const futureTitular = makeBaseAnswers({ dataNascimentoTitular: '2099-01-01' });
  assert.match(validateDiagnosticStep(2, futureTitular, new Date('2026-12-12T00:00:00Z')) || '', /data de nascimento/i);

  const enriched = makeBaseAnswers({
    localizacao: 'No Chile como turista',
    diasTuristaNoChile: 'entre_91_180',
    jaProrrogouTurismo: false,
    profissaoRegulamentada: true,
    riscoConsultaConsultor: ['ingressoPassoNaoHabilitado', 'expulsaoProibicaoIngresso'],
  });
  const preSubmit = buildDiagnosticPreSubmitSummary(enriched, new Date('2026-12-12T00:00:00Z'));
  assert.ok(preSubmit.alertas.some((a) => a.step === 2 && a.message.includes('acima de 90 dias')));
  assert.ok(preSubmit.alertas.some((a) => a.step === 4 && a.message.includes('regulamentada')));

  const lead: Lead = {
    id: 'lead_leg',
    nome: 'Dr. Bruno',
    whatsapp: '11988887777',
    email: 'bruno@example.com',
    cidadeUf: 'SP',
    origem: 'Site',
    interesse: 'Mercosul',
    statusFunil: 'Novo',
    prioridade: 'Alta',
    lgpdAceito: true,
    lgpdVersao: '1.0',
    lgpdData: '2026-12-12T00:00:00.000Z',
    createdAt: '2026-12-12T00:00:00.000Z',
    respostasTriagem: enriched,
  };
  const intel = summarizeLeadDiagnosticIntelligence(lead, new Date('2026-12-12T00:00:00Z'));
  assert.ok(intel.compactSignals.includes('Prof. regulamentada'));
  assert.ok(intel.consultantReviewItems.some((i) => /passo fronteiriço não habilitado/i.test(i)));
  assert.ok(intel.consultantReviewItems.some((i) => /expulsão/i.test(i)));
});

