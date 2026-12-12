import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCartorioPreparationGuide,
  buildLeadFollowUpCadence,
  evaluateBrazilChileTaxResidency,
  evaluateDefinitivaEligibility,
} from './nextLevelUpgradesEngine';
import type { CaseDocument, Lead } from '../types/domain';

test('evaluateBrazilChileTaxResidency identifies 3-year Art. 3 DL 824 exemption and double-tax risk', () => {
  const res = evaluateBrazilChileTaxResidency({
    daysInChilePerYear: 260,
    yearsLivingInChile: 1,
    monthlyIncomeBrl: 18000,
    incomeSource: 'remoto_brasil',
    filedSaidaDefinitivaBr: false,
    hasAssetsInBrazil: true,
    brlToClp: 185,
  });

  assert.equal(res.isChileTaxResident, true);
  assert.equal(res.qualifiesFor3YearForeignExemption, true);
  assert.equal(res.doubleTaxRiskLevel, 'moderado');
  assert.equal(res.monthlyIncomeClp, 18000 * 185);
  assert.ok(res.keyLegalBasis.some((b) => b.includes('DL 824')));
  assert.ok(res.recommendedActions.length >= 3);
});

test('evaluateBrazilChileTaxResidency flags high double-tax risk when working in Chile without Saída Definitiva', () => {
  const res = evaluateBrazilChileTaxResidency({
    daysInChilePerYear: 320,
    yearsLivingInChile: 3.5,
    monthlyIncomeBrl: 22000,
    incomeSource: 'emprego_chile',
    filedSaidaDefinitivaBr: false,
    hasAssetsInBrazil: false,
    brlToClp: 190,
  });

  assert.equal(res.isChileTaxResident, true);
  assert.equal(res.residencyTriggerReason, 'dias_183');
  assert.equal(res.qualifiesFor3YearForeignExemption, false);
  assert.equal(res.doubleTaxRiskLevel, 'alto');

  const domicileOnly = evaluateBrazilChileTaxResidency({
    daysInChilePerYear: 90,
    yearsLivingInChile: 1,
    monthlyIncomeBrl: 15000,
    incomeSource: 'remoto_brasil',
    filedSaidaDefinitivaBr: true,
    hasAssetsInBrazil: false,
    brlToClp: 185,
  });
  assert.equal(domicileOnly.isChileTaxResident, true);
  assert.equal(domicileOnly.residencyTriggerReason, 'domicilio_chile');
  assert.ok(domicileOnly.residencyTriggerLabel.includes('Domicílio'));
  assert.ok(!domicileOnly.residencyTriggerLabel.includes('>183d'));
});

test('evaluateDefinitivaEligibility computes 12m vs 24m window and flags excessive absences', () => {
  const nowMs = Date.parse('2026-12-03T12:00:00Z');

  // Estampado 22 months ago (inside 90-to-10 day window for 24-month Mercosul)
  const openWindow = evaluateDefinitivaEligibility({
    category: 'mercosul',
    estampadoDateIso: '2025-02-01',
    daysOutsideChile: 35,
    hasContinuousIncomeProof: true,
    nowMs,
  });
  assert.equal(openWindow.requiredMonths, 24);
  assert.equal(openWindow.status, 'elegivel_agora');
  assert.equal(openWindow.absenceWarning, null);

  // Excessive absence (>180 days)
  const absenceRisk = evaluateDefinitivaEligibility({
    category: 'trabalho_contrato',
    estampadoDateIso: '2025-06-01',
    daysOutsideChile: 210,
    hasContinuousIncomeProof: true,
    nowMs,
  });
  assert.equal(absenceRisk.status, 'atencao_ausencias');
  assert.ok(absenceRisk.absenceWarning !== null);

  // Estudante must switch subcategory first
  const studentCase = evaluateDefinitivaEligibility({
    category: 'estudante',
    estampadoDateIso: '2025-01-01',
    daysOutsideChile: 10,
    hasContinuousIncomeProof: false,
    nowMs,
  });
  assert.equal(studentCase.qualifiesDirectly, false);
  assert.equal(studentCase.status, 'trocar_subcategoria');
});

test('buildLeadFollowUpCadence returns 5 personalized WhatsApp scripts from D+0 to D+14', () => {
  const lead = {
    nome: 'Mariana Costa',
    subcategoriaSugerida: 'Acordo Mercosul',
    interesse: 'Mudança com família',
    statusFunil: 'Novo',
    origem: 'Site',
  } as Pick<Lead, 'nome' | 'subcategoriaSugerida' | 'interesse' | 'statusFunil' | 'origem'>;

  const scripts = buildLeadFollowUpCadence(lead, 'D&M Integra Chile');
  assert.equal(scripts.length, 5);
  assert.ok(scripts.every((s) => s.message.includes('Mariana')));
  assert.ok(scripts[0].message.includes('Acordo Mercosul'));
});

test('buildCartorioPreparationGuide filters out approved docs and highlights apostille, translation, and 60d rules', () => {
  const docs = [
    {
      id: 'd1',
      ordemEmissao: 1,
      nomeDocumento: 'Passaporte',
      pessoa: 'Titular',
      exigeApostila: false,
      exigeTraducao: false,
      validadeDias: 365,
      status: 'Aprovado',
    },
    {
      id: 'd2',
      ordemEmissao: 3,
      nomeDocumento: 'Antecedentes Polícia Federal',
      pessoa: 'Titular',
      exigeApostila: true,
      exigeTraducao: false,
      validadeDias: 60,
      status: 'Pendente',
    },
    {
      id: 'd3',
      ordemEmissao: 2,
      nomeDocumento: 'Certidão de Casamento',
      pessoa: 'Cônjuge',
      exigeApostila: true,
      exigeTraducao: true,
      validadeDias: 90,
      status: 'Reprovado',
    },
  ] as CaseDocument[];

  const guide = buildCartorioPreparationGuide(docs);
  assert.equal(guide.items.length, 2);
  assert.equal(guide.items[0].id, 'd3'); // sorted by ordemEmissao (2 before 3)
  assert.equal(guide.apostilaCount, 2);
  assert.equal(guide.traducaoCount, 1);
  assert.equal(guide.shortValidityCount, 1);
  assert.ok(guide.items[1].instruction.includes('REGRA CRÍTICA 60 DIAS'));
});
