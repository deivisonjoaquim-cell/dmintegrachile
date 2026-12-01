import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PROFISSOES_OPTIONS,
  CIDADES_UF_OPTIONS,
  filterCatalogOptions,
  isPresetValue,
  normalizeSelectOrOther,
  suggestCaseTitle,
  validateOnboardingWizardStep,
  addDaysToIsoDate,
  type OnboardingWizardDraft,
} from './panelFieldCatalog';

test('filterCatalogOptions matches case-insensitively and accent-insensitively across label and group', () => {
  const res = filterCatalogOptions(PROFISSOES_OPTIONS, 'medico');
  assert.ok(res.some((r) => r.value.includes('Médico')));

  const chileCities = filterCatalogOptions(CIDADES_UF_OPTIONS, 'chile');
  assert.ok(chileCities.length >= 4);
  assert.ok(chileCities.every((c) => c.group === 'Chile' || c.label.includes('Chile')));
});

test('isPresetValue detects standard options vs custom free-text entries', () => {
  assert.equal(isPresetValue(CIDADES_UF_OPTIONS, 'São Paulo/SP'), true);
  assert.equal(isPresetValue(CIDADES_UF_OPTIONS, ''), true);
  assert.equal(isPresetValue(CIDADES_UF_OPTIONS, 'Ribeirão Preto/SP'), false);
});

test('normalizeSelectOrOther returns trimmed custom text only when other token is active', () => {
  assert.equal(normalizeSelectOrOther('Pix', 'Transferência'), 'Pix');
  assert.equal(normalizeSelectOrOther('__OUTRO__', '  Boleto Bancário  '), 'Boleto Bancário');
});

test('suggestCaseTitle builds clean readable title with optional visa subcategory', () => {
  assert.equal(
    suggestCaseTitle('Mariana Costa', 'Residência Temporal', 'Acordo Mercosul'),
    'Mariana Costa — Residência Temporal (Acordo Mercosul)',
  );
  assert.equal(
    suggestCaseTitle('Mariana Costa', 'Residência Definitiva'),
    'Mariana Costa — Residência Definitiva',
  );
});

test('validateOnboardingWizardStep enforces required identity fields in step 1 and case title in step 3', () => {
  const emptyDraft: OnboardingWizardDraft = {
    nomeCompleto: '',
    email: 'invalido',
    whatsapp: '123',
    cpf: '',
    cidadeUf: '',
    nacionalidade: 'Brasileira',
    estadoCivil: '',
    profissao: '',
    escolaridade: '',
    origemRenda: '',
    objetivoChile: '',
    preferenciaContato: 'WhatsApp',
    passaporteNumero: '',
    passaporteValidade: '',
    criarProcesso: true,
    tipoServico: 'Residência Temporal',
    visaCategoryId: '',
    tituloProcesso: '',
    modalidadeConsultoria: 'completa',
    prioridade: 'Média',
    consultorId: '',
    liberarPortal: true,
    gerarChecklistInicial: true,
  };

  const step1Errors = validateOnboardingWizardStep(1, emptyDraft);
  assert.ok(step1Errors.nomeCompleto);
  assert.ok(step1Errors.email);
  assert.ok(step1Errors.whatsapp);

  const step3Errors = validateOnboardingWizardStep(3, emptyDraft);
  assert.ok(step3Errors.tituloProcesso);

  const validStep1 = validateOnboardingWizardStep(1, {
    ...emptyDraft,
    nomeCompleto: 'Carlos Eduardo',
    email: 'carlos@example.com',
    whatsapp: '+55 11 98888-7777',
  });
  assert.deepEqual(validStep1, {});
});

test('addDaysToIsoDate shifts ISO dates cleanly across month boundaries', () => {
  assert.equal(addDaysToIsoDate('2026-12-30', 3), '2027-01-02');
  assert.equal(addDaysToIsoDate('2026-06-10', 7), '2026-06-17');
  assert.equal(addDaysToIsoDate(undefined, 1, '2026-12-01'), '2026-12-02');
});
