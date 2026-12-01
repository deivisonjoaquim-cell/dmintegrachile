import test from 'node:test';
import assert from 'node:assert/strict';
import type { Client, Dependent, VisaCategory, VisaRequirement } from '../types/domain';
import type { CaseTemplateOption } from '../data/seeds';
import {
  buildInitialCaseChecklistItems,
  buildNewCasePayloadFromWizard,
  buildWizardSuggestedTitle,
  createInitialNewCaseWizardDraft,
  resolveCasePresetDefaults,
  validateNewCaseWizardStep,
} from './newCaseWizard';

const mockClient: Client = {
  id: 'cli_01',
  nomeCompleto: 'Mariana Almeida Souza',
  cpf: '123.456.789-00',
  email: 'mariana@exemplo.com',
  whatsapp: '+55 11 98765-4321',
  portalLiberado: true,
  statusAcessoPortal: 'Liberado',
  modalidadeConsultoria: 'completa',
  createdAt: '2026-01-10T10:00:00.000Z',
};

const mockTemplates: CaseTemplateOption[] = [
  {
    id: 'tpl_mercosul',
    nome: 'Acordo Mercosul',
    tipoServico: 'Residência Temporal',
    visaCategoryId: 'visa_15_mercosul',
    etapaInicial: 2,
    prioridade: 'Média',
    descricao: 'Fluxo Mercosul',
    tarefasIniciais: ['Conferir protocolo no exterior'],
    prazoSugeridoDias: 45,
  },
  {
    id: 'tpl_definitiva',
    nome: 'Residência Definitiva',
    tipoServico: 'Residência Definitiva',
    visaCategoryId: 'fluxo_definitiva',
    etapaInicial: 3,
    prioridade: 'Alta',
    descricao: 'Fluxo Definitiva',
    tarefasIniciais: ['Conferir 24 meses'],
    prazoSugeridoDias: 30,
  },
];

const mockVisas: VisaCategory[] = [
  {
    id: 'visa_15_mercosul',
    codigo: '15',
    nomePortugues: 'Acordo Mercosul',
    nomeEspanhol: 'Acuerdo Mercosur',
    descricao: 'Acordo de Residência para cidadãos do Mercosul.',
    publicoAlvo: 'Brasileiros',
    permiteDentroChile: 'Não',
    vigenciaMeses: 24,
    levaDefinitiva: true,
    mesesDefinitiva: 24,
    permiteTrabalhar: true,
    exigeRenda: false,
    brasileirosElegiveis: true,
    ativo: true,
    fonteUrl: 'https://serviciomigraciones.cl',
    statusVerificacao: 'Verificado',
  },
  {
    id: 'fluxo_definitiva',
    codigo: 'DEF',
    nomePortugues: 'Residência Definitiva',
    nomeEspanhol: 'Residencia Definitiva',
    descricao: 'Transição após 24 meses de residência temporal.',
    publicoAlvo: 'Residentes temporais',
    permiteDentroChile: 'Sim',
    vigenciaMeses: 0,
    levaDefinitiva: true,
    mesesDefinitiva: 0,
    permiteTrabalhar: true,
    exigeRenda: true,
    brasileirosElegiveis: true,
    ativo: true,
    fonteUrl: 'https://serviciomigraciones.cl',
    statusVerificacao: 'Verificado',
  },
];

const mockReqs: VisaRequirement[] = [
  {
    id: 'req_1',
    visaCategoryId: 'visa_15_mercosul',
    nomeDocumento: 'Passaporte vigente',
    categoriaDoc: 'Identidade',
    descricao: 'Página biográfica',
    comoObterInstrucoes: 'Digitalizar',
    comoObterUrl: '',
    obrigatorio: true,
    peso: 5,
    ordemPrioridadeEmissao: 1,
    exigeApostila: false,
    exigeTraducao: false,
    validadeDias: 0,
    orgaoEmissor: 'PF',
  },
  {
    id: 'req_2',
    visaCategoryId: 'visa_15_mercosul',
    nomeDocumento: 'Antecedentes PF',
    categoriaDoc: 'Antecedentes',
    descricao: 'Emitir por último',
    comoObterInstrucoes: 'Site PF',
    comoObterUrl: '',
    obrigatorio: true,
    peso: 5,
    ordemPrioridadeEmissao: 2,
    exigeApostila: true,
    exigeTraducao: false,
    validadeDias: 60,
    orgaoEmissor: 'PF',
  },
  {
    id: 'req_dep_1',
    visaCategoryId: 'fluxo_dependente',
    nomeDocumento: 'Certidão de Nascimento Apostilada',
    categoriaDoc: 'Familiares',
    descricao: 'Para dependente',
    comoObterInstrucoes: 'Cartório',
    comoObterUrl: '',
    obrigatorio: true,
    peso: 5,
    ordemPrioridadeEmissao: 1,
    exigeApostila: true,
    exigeTraducao: false,
    validadeDias: 90,
    orgaoEmissor: 'Cartório',
  },
];

test('validateNewCaseWizardStep enforces required fields across steps 1, 2, and 3', () => {
  const draft = createInitialNewCaseWizardDraft({ todayIso: '2026-03-01' });

  // Step 1 requires clientId
  const s1Errors = validateNewCaseWizardStep(1, draft);
  assert.ok(s1Errors.clientId);
  assert.deepEqual(validateNewCaseWizardStep(1, { ...draft, clientId: 'cli_01' }), {});

  // Step 2 requires title >= 4 chars
  const s2Errors = validateNewCaseWizardStep(2, { ...draft, titulo: 'abc' });
  assert.ok(s2Errors.titulo);
  assert.deepEqual(
    validateNewCaseWizardStep(2, { ...draft, titulo: 'Mariana — Residência Temporal' }),
    {},
  );

  // Step 3 checks pipeline bounds and date format
  const s3Errors = validateNewCaseWizardStep(3, {
    ...draft,
    etapaPipeline: 99,
    dataAlvoProtocolo: 'invalid-date',
  });
  assert.ok(s3Errors.etapaPipeline);
  assert.ok(s3Errors.dataAlvoProtocolo);
});

test('resolveCasePresetDefaults maps immigration route chip to matching template, visa, and priority', () => {
  const def = resolveCasePresetDefaults('definitiva', mockTemplates, mockVisas);
  assert.equal(def.templateId, 'tpl_definitiva');
  assert.equal(def.tipoServico, 'Residência Definitiva');
  assert.equal(def.visaCategoryId, 'fluxo_definitiva');
  assert.equal(def.prioridade, 'Alta');
  assert.equal(def.etapaPipeline, 3);
  assert.equal(def.prazoSugeridoDias, 30);
});

test('buildNewCasePayloadFromWizard builds complete Case with clamped stage, context notes, and initial history', () => {
  const draft = {
    ...createInitialNewCaseWizardDraft({ defaultClientId: 'cli_01', todayIso: '2026-03-01' }),
    titulo: buildWizardSuggestedTitle(mockClient.nomeCompleto, 'Residência Temporal', mockVisas[0]),
    situacaoAtual: 'No Brasil / Exterior' as const,
    composicaoFamiliar: 'Casal' as const,
    prioridade: 'Urgente' as const,
    etapaPipeline: 20,
    consultorId: 'uid_admin',
    observacoesInternas: 'Cliente deseja protocolar em abril.',
  };

  const created = buildNewCasePayloadFromWizard({
    caseId: 'case_99',
    draft,
    client: mockClient,
    authorName: 'Deivison Joaquim',
    nowIso: '2026-03-01T12:00:00.000Z',
  });

  assert.equal(created.id, 'case_99');
  assert.equal(created.etapaPipeline, 15);
  assert.equal(created.portalLiberado, true);
  assert.equal(created.prioridade, 'Urgente');
  assert.equal(created.modalidadeConsultoria, 'completa');
  assert.match(created.observacoesInternas || '', /No Brasil \/ Exterior/);
  assert.match(created.observacoesInternas || '', /Casal/);
  assert.equal(created.historicoStatusSermig?.length, 1);
  assert.equal(created.historicoStatusSermig?.[0].autor, 'Deivison Joaquim');
});

test('buildInitialCaseChecklistItems generates titular and dependent documents with reverse schedule', () => {
  let seq = 0;
  const deps: Dependent[] = [
    {
      id: 'dep_1',
      clientId: 'cli_01',
      nomeCompleto: 'Lucas Souza',
      parentesco: 'Cônjuge',
    },
  ];

  const withDeps = buildInitialCaseChecklistItems({
    caseId: 'case_99',
    clientId: 'cli_01',
    visaCategoryId: 'visa_15_mercosul',
    visaRequirements: mockReqs,
    dependents: deps,
    targetProtocolDate: '2026-05-01',
    includeDependents: true,
    makeDocId: () => `doc_${++seq}`,
  });

  assert.equal(withDeps.length, 3);
  assert.equal(withDeps.filter((d) => d.pessoa === 'Titular').length, 2);
  assert.equal(withDeps.filter((d) => d.pessoa === 'Lucas Souza').length, 1);
  assert.ok(withDeps.every((d) => Boolean(d.prazoSugeridoEmissao)));
});
