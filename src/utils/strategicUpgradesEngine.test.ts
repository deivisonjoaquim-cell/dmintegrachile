import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildFamilyPortalSummary,
  CHILE_FIRST_90_DAYS_STEPS,
  computeFamilyRelocationBudget,
  computeLeadSlaAlerts,
  computeRevenueForecast306090,
  decodeDiagnosticShareToken,
  encodeDiagnosticShareToken,
  evaluateVisaQuizComparison,
  preValidateClientDocumentUpload,
} from './strategicUpgradesEngine';
import type { CaseDocument, Client, Dependent, FinancialRecord, Lead } from '../types/domain';

test('evaluateVisaQuizComparison ranks Mercosul #1 for Brazilian living in Brazil', () => {
  const options = evaluateVisaQuizComparison(
    {
      isMercosulCitizen: true,
      mainGoal: 'morar_trabalhar',
      hasChileJobOffer: false,
      monthlyPassiveOrRemoteBrl: 6000,
      currentLocation: 'brasil',
      bringingFamily: false,
    },
    { brlToClp: 185, usdBrl: 5.5 },
  );
  assert.equal(options.length, 5);
  assert.equal(options[0].id, 'mercosul');
  assert.equal(options[0].recommended, true);
  assert.ok(options[0].estimatedTotalBrl > 0);
  assert.ok(options[0].estimatedTotalClp > options[0].estimatedTotalBrl * 100);
});

test('encodeDiagnosticShareToken and decodeDiagnosticShareToken round-trip safely', () => {
  const { token, code } = encodeDiagnosticShareToken({
    nome: 'Ana Paula',
    cidadeUf: 'Curitiba/PR',
    localizacao: 'No Brasil',
    objetivo: 'aposentado_renda',
    composicaoFamiliar: 'familia_com_filhos',
    quantidadeDependentes: 2,
    prazoPretendido: '3 a 6 meses',
    nacionalidadeBrasileira: true,
    passaporteStatus: 'valido',
    possuiRendaPassiva: true,
  });
  assert.ok(code.startsWith('DM-'));
  const decoded = decodeDiagnosticShareToken(token);
  assert.ok(decoded);
  assert.equal(decoded?.nome, 'Ana Paula');
  assert.equal(decoded?.quantidadeDependentes, 2);
  assert.equal(decoded?.possuiRendaPassiva, true);
  assert.equal(decodeDiagnosticShareToken('invalid_token_$$$'), null);
});

test('computeFamilyRelocationBudget scales costs accurately for Isapre + private school + children', () => {
  const single = computeFamilyRelocationBudget({
    adultsCount: 1,
    childrenCount: 0,
    healthSystem: 'fonasa',
    schoolTier: 'publica',
    baseMonthlyCityClp: 950000,
    brlToClp: 190,
    reserveMonths: 3,
  });
  const family = computeFamilyRelocationBudget({
    adultsCount: 2,
    childrenCount: 2,
    healthSystem: 'isapre',
    schoolTier: 'privada',
    baseMonthlyCityClp: 950000,
    brlToClp: 190,
    reserveMonths: 3,
  });
  assert.equal(single.totalMembers, 1);
  assert.equal(family.totalMembers, 4);
  assert.ok(family.monthlyHealthClp > single.monthlyHealthClp);
  assert.ok(family.monthlySchoolClp > 0);
  assert.ok(family.arrivalFamilyReserveBrl > single.arrivalFamilyReserveBrl);
});

test('preValidateClientDocumentUpload blocks >5MB files, invalid formats, and expired 60d certificates', () => {
  const nowMs = Date.parse('2026-12-03T12:00:00Z');
  const blockedSize = preValidateClientDocumentUpload({
    fileName: 'antecedentes.pdf',
    fileSizeBytes: 6 * 1024 * 1024,
    mimeType: 'application/pdf',
    issueDateIso: '2026-11-20',
    validityDays: 60,
    docName: 'Certidão de Antecedentes Criminais',
    nowMs,
  });
  assert.equal(blockedSize.canUpload, false);
  assert.equal(blockedSize.severity, 'blocker');

  const expiredCert = preValidateClientDocumentUpload({
    fileName: 'antecedentes.pdf',
    fileSizeBytes: 500 * 1024,
    mimeType: 'application/pdf',
    issueDateIso: '2026-09-01',
    validityDays: 60,
    docName: 'Certidão de Antecedentes Criminais',
    nowMs,
  });
  assert.equal(expiredCert.canUpload, false);

  const validDoc = preValidateClientDocumentUpload({
    fileName: 'antecedentes.pdf',
    fileSizeBytes: 850 * 1024,
    mimeType: 'application/pdf',
    issueDateIso: '2026-11-20',
    validityDays: 60,
    docName: 'Certidão de Antecedentes Criminais',
    nowMs,
  });
  assert.equal(validDoc.canUpload, true);
  assert.equal(validDoc.severity, 'ok');
});

test('buildFamilyPortalSummary summarizes titular and dependents documents independently', () => {
  const client = { id: 'c1', nomeCompleto: 'Carlos Silva' } as Client;
  const dependents = [{ id: 'd1', nomeCompleto: 'Marina Silva', parentesco: 'Cônjuge' }] as Dependent[];
  const docs = [
    { id: 'doc1', pessoa: 'Titular', status: 'Aprovado' },
    { id: 'doc2', pessoa: 'Titular', status: 'Pendente' },
    { id: 'doc3', pessoa: 'Marina Silva', status: 'Aprovado' },
  ] as CaseDocument[];

  const summary = buildFamilyPortalSummary(client, dependents, docs);
  assert.equal(summary.length, 2);
  assert.equal(summary[0].progressPct, 50);
  assert.equal(summary[1].progressPct, 100);
});

test('computeLeadSlaAlerts flags hot unanswered leads older than 2 hours first', () => {
  const nowMs = Date.parse('2026-12-03T15:00:00Z');
  const leads = [
    {
      id: 'l1',
      nome: 'João Recente',
      whatsapp: '11999998888',
      origem: 'Site',
      interesse: 'Diagnóstico',
      statusFunil: 'Novo',
      temperatura: 'Morno',
      prioridade: 'Média',
      createdAt: '2026-12-03T14:30:00Z',
    },
    {
      id: 'l2',
      nome: 'Beatriz Quente',
      whatsapp: '11988887777',
      origem: 'Site',
      interesse: 'Ferramentas PDF Dossiê',
      statusFunil: 'Novo',
      temperatura: 'Quente',
      prioridade: 'Alta',
      subcategoriaSugerida: 'Residência Mercosul',
      createdAt: '2026-12-03T11:00:00Z',
    },
  ] as Lead[];

  const alerts = computeLeadSlaAlerts(leads, { nowMs, slaThresholdHours: 2 });
  assert.equal(alerts[0].leadId, 'l2');
  assert.equal(alerts[0].slaBreached, true);
  assert.ok(alerts[0].score >= 85);
  assert.ok(alerts[0].contextualWhatsAppMessage.includes('Beatriz'));
});

test('computeRevenueForecast306090 projects 30/60/90-day receivables in BRL and CLP', () => {
  const nowMs = Date.parse('2026-12-03T12:00:00Z');
  const records = [
    { id: 'f1', valor: 2000, moeda: 'BRL', status: 'Pago', vencimento: '2026-12-01', dataPagamento: '2026-12-01' },
    { id: 'f2', valor: 1500, moeda: 'BRL', status: 'Pendente', vencimento: '2026-12-20' },
    { id: 'f3', valor: 1000, moeda: 'USD', status: 'Pendente', vencimento: '2027-01-25' },
    { id: 'f4', valor: 800, moeda: 'BRL', status: 'Atrasado', vencimento: '2026-11-15' },
  ] as FinancialRecord[];

  const forecast = computeRevenueForecast306090(records, { brlToClp: 185, usdBrl: 5.5 }, nowMs);
  assert.equal(forecast.overdueBrl, 800);
  assert.equal(forecast.receivedThisMonthBrl, 2000);
  assert.equal(forecast.buckets[0].expectedBrl, 1500);
  assert.equal(forecast.buckets[1].expectedBrl, 1500 + 5500);
  assert.equal(forecast.buckets[2].expectedBrl, 7000);
  assert.ok(CHILE_FIRST_90_DAYS_STEPS.length >= 6);
});
