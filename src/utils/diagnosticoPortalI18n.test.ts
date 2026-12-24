import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatLocalizedCacheTimestamp,
  getDiagnosticWizardCopy,
  localizeConfidenceLabel,
  localizeDocMetaLabel,
  localizeDocSubcategoryLabel,
  localizeLocationLabel,
  localizeRouteAdvantageTag,
  localizeSermigRouteName,
  localizeSituacaoResidencia,
  localizeVerdictLabel,
  translateAxisLabel,
  translateStep1Tip,
  translateStepLegalTip,
} from './diagnosticoI18n';
import { getDiagnosticStepsCopy } from './diagnosticoStepsI18n';
import { getPortalAuthCopy, getPortalShellCopy } from './portalI18n';
import { getPortalTabsCopy, localizePortalRecordStatus } from './portalTabsI18n';
import { localizeSermigDocumentName } from './sermigDocumentI18n';
import {
  getDiagnosticPublicReportCopy,
  getPublicWhatIfCopy,
  localizePermiteDentroShort,
  localizeProtocoloDentroLabel,
} from './diagnosticReportI18n';
import {
  getPortalLegalLibraryCopy,
  localizeJurisdictionLabel,
  localizeLegalExpirationLabel,
} from './portalLegalLibraryI18n';
import type { SiteLocale } from './i18n';

const LOCALES: SiteLocale[] = ['pt-BR', 'en-US', 'es-CL', 'fr-FR', 'it-IT'];

function assertNoEmptyStringsDeep(obj: Record<string, unknown>, label: string): void {
  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'string') {
      assert.ok(value.trim().length > 0, `${label}.${key} must not be empty`);
    } else if (Array.isArray(value)) {
      assert.ok(value.length > 0, `${label}.${key} array must not be empty`);
      for (const item of value) {
        if (typeof item === 'string') {
          assert.ok(item.trim().length > 0, `${label}.${key} item must not be empty`);
        } else if (item && typeof item === 'object') {
          assertNoEmptyStringsDeep(item as Record<string, unknown>, `${label}.${key}[]`);
        }
      }
    } else if (value && typeof value === 'object') {
      assertNoEmptyStringsDeep(value as Record<string, unknown>, `${label}.${key}`);
    }
  }
}

test('getDiagnosticWizardCopy returns populated localized copy for all locales', () => {
  for (const locale of LOCALES) {
    const copy = getDiagnosticWizardCopy(locale);
    assertNoEmptyStringsDeep(copy as unknown as Record<string, unknown>, `dx.${locale}`);
  }

  const pt = getDiagnosticWizardCopy('pt-BR');
  const en = getDiagnosticWizardCopy('en-US');
  const es = getDiagnosticWizardCopy('es-CL');

  assert.notEqual(en.title, pt.title);
  assert.notEqual(es.title, pt.title);
  assert.notEqual(en.radarTitle, pt.radarTitle);
  assert.notEqual(es.radarTitle, pt.radarTitle);
  assert.ok(!/Diagnóstico Migratório/i.test(en.title));
  assert.ok(!/Radar de Viabilidade/i.test(en.radarTitle));
  assert.equal(en.stepLabels.length, pt.stepLabels.length);
  assert.equal(es.stepLabels.length, pt.stepLabels.length);
  assert.match(en.stepOf(1, 4), /Step 1 of 4/i);
  assert.match(es.stepOf(1, 4), /Etapa 1 de 4/i);
});

test('translateAxisLabel and translateStep1Tip localize known labels without PT leaks in EN', () => {
  const enAxis = translateAxisLabel('Elegibilidade Normativa', 'en-US');
  const esAxis = translateAxisLabel('Elegibilidade Normativa', 'es-CL');
  assert.equal(enAxis, 'Eligibility');
  assert.equal(esAxis, 'Elegibilidad');
  assert.equal(translateAxisLabel('Elegibilidade Legal', 'en-US'), 'Legal Eligibility');
  assert.equal(translateAxisLabel('Capacidade Financeira', 'en-US'), 'Financial Capacity');
  assert.equal(translateAxisLabel('Capacidade Financeira', 'es-CL'), 'Capacidad Financiera');
  assert.equal(translateAxisLabel('Histórico / Riscos', 'en-US'), 'History / Risks');
  assert.equal(translateAxisLabel('Prazo', 'en-US'), 'Timeline');
  assert.equal(translateAxisLabel('Prazo', 'es-CL'), 'Plazo');
  assert.equal(translateAxisLabel('Estabilidade / Definitiva', 'en-US'), 'Stability / PR');
  assert.equal(translateAxisLabel('Viabilidade Familiar', 'en-US'), 'Family Viability');
  assert.equal(localizeLocationLabel('No Brasil', 'en-US'), 'In Brazil');
  assert.equal(localizeLocationLabel('No Brasil', 'es-CL'), 'En Brasil');
  assert.equal(localizeConfidenceLabel('Média', 'en-US'), 'Medium');
  assert.equal(localizeConfidenceLabel('Média', 'es-CL'), 'Media');
  assert.equal(localizeVerdictLabel('Viável', 'en-US'), 'Viable');
  assert.equal(localizeVerdictLabel('Viável', 'es-CL'), 'Viable');

  const ptTip = translateStep1Tip('pt-BR');
  const enTip = translateStep1Tip('en-US');
  const esTip = translateStep1Tip('es-CL');
  assert.ok(ptTip.title.length > 0 && ptTip.summary.length > 0);
  assert.ok(enTip.title.length > 0 && enTip.summary.length > 0);
  assert.ok(esTip.title.length > 0 && esTip.summary.length > 0);
  assert.notEqual(enTip.title, ptTip.title);
  assert.notEqual(esTip.title, ptTip.title);
});

test('localizeSermigRouteName covers all 20 codes and advantage tags localize cleanly', () => {
  const allCodes = [
    '01', '02', '03', '04', '05', '06', '07', '08', '09', '10',
    '11', '12', '13', '14', '15', 'DEP', 'PRORR', 'MUD', 'RAT', 'DEF',
  ];
  for (const code of allCodes) {
    const pt = localizeSermigRouteName(code, 'FALLBACK', 'pt-BR');
    const en = localizeSermigRouteName(code, 'FALLBACK', 'en-US');
    const es = localizeSermigRouteName(code, 'FALLBACK', 'es-CL');
    assert.notEqual(pt, 'FALLBACK', `PT missing code ${code}`);
    assert.notEqual(en, 'FALLBACK', `EN missing code ${code}`);
    assert.notEqual(es, 'FALLBACK', `ES missing code ${code}`);
    assert.notEqual(en, pt, `EN should differ from PT for code ${code}`);
  }
  assert.equal(
    localizeSermigRouteName('15', '', 'en-US'),
    'International Reciprocity / Mercosur',
  );

  const allTags = [
    'Dispensa oferta · Trabalho livre',
    'Exceção dentro do Chile',
    'Via contrato formal no Chile',
    'Renda passiva / Aposentadoria',
    'Matrícula reconhecida',
    'Investimento / Negócio',
    'Admite protocolo no Chile',
    'Permite atividade laboral',
    'Requer comprovação específica',
  ];
  for (const tag of allTags) {
    assert.notEqual(localizeRouteAdvantageTag(tag, 'en-US'), tag, `EN missing tag: ${tag}`);
    assert.notEqual(localizeRouteAdvantageTag(tag, 'es-CL'), tag, `ES missing tag: ${tag}`);
  }

  assert.match(
    localizeSituacaoResidencia('Elegível a análise de Residência Definitiva (Art. 79 Ley 21.325)', 'en-US'),
    /Permanent Residence/i,
  );
  assert.equal(localizeLocationLabel('No Chile como turista', 'en-US'), 'In Chile as a tourist');
  assert.equal(localizeLocationLabel('No Chile como turista', 'es-CL'), 'En Chile como turista');
});

test('getPortalAuthCopy and getPortalShellCopy populate all locales without PT leaks in EN/ES', () => {
  for (const locale of LOCALES) {
    assertNoEmptyStringsDeep(
      getPortalAuthCopy(locale) as unknown as Record<string, unknown>,
      `portalAuth.${locale}`,
    );
    assertNoEmptyStringsDeep(
      getPortalShellCopy(locale) as unknown as Record<string, unknown>,
      `portalShell.${locale}`,
    );
  }

  const enAuth = getPortalAuthCopy('en-US');
  const esAuth = getPortalAuthCopy('es-CL');
  assert.ok(!/Portal do Cliente/i.test(enAuth.clientTitle));
  assert.ok(!/Portal do Cliente/i.test(esAuth.clientTitle));
  assert.ok(!/Continuar com Google/i.test(enAuth.googleContinue));
  assert.ok(!/Criar cadastro/i.test(enAuth.tabSignup));

  const enShell = getPortalShellCopy('en-US');
  const esShell = getPortalShellCopy('es-CL');
  assert.ok(!/Meus Dados/i.test(enShell.myDataBtn));
  assert.ok(!/Meus Dados/i.test(esShell.myDataBtn));
  assert.ok(!/Financeiro/i.test(enShell.navFinance));
  assert.ok(!/Financeiro/i.test(esShell.navFinance));
});

test('getPortalTabsCopy and localizePortalRecordStatus populate all locales cleanly', () => {
  for (const locale of LOCALES) {
    assertNoEmptyStringsDeep(
      getPortalTabsCopy(locale) as unknown as Record<string, unknown>,
      `portalTabs.${locale}`,
    );
  }

  const en = getPortalTabsCopy('en-US');
  const es = getPortalTabsCopy('es-CL');
  assert.ok(!/Enviar avaliação/i.test(en.nps.submitBtn));
  assert.ok(!/Enviar avaliação/i.test(es.nps.submitBtn));
  assert.ok(!/Orçamentos Recebidos/i.test(en.financeiro.budgetsHeading));
  assert.ok(!/Notificações do Processo/i.test(en.dados.pushHeading));
  assert.ok(!/Contratos & Pareceres/i.test(en.documentos.subOficiais));
  assert.ok(!/Suporte & Agenda/i.test(en.ajuda.subSupport));

  assert.equal(localizePortalRecordStatus('Enviado ao Cliente', 'en-US'), 'Sent to client');
  assert.equal(localizePortalRecordStatus('Aprovado', 'es-CL'), 'Aprobado');
  assert.equal(localizePortalRecordStatus('Pago', 'en-US'), 'Paid');
});

test('getDiagnosticStepsCopy populates steps 2, 3, and 4 across all locales without PT leaks', () => {
  for (const locale of LOCALES) {
    assertNoEmptyStringsDeep(
      getDiagnosticStepsCopy(locale) as unknown as Record<string, unknown>,
      `diagSteps.${locale}`,
    );
  }

  const en = getDiagnosticStepsCopy('en-US');
  const es = getDiagnosticStepsCopy('es-CL');
  assert.ok(!/Situação atual/i.test(en.step2.heading));
  assert.ok(!/Situação atual/i.test(es.step2.heading));
  assert.ok(!/Família e histórico/i.test(en.step3.heading));
  assert.ok(!/Família e histórico/i.test(es.step3.heading));
  assert.ok(!/Documentos e geração/i.test(en.step4.heading));
  assert.ok(!/Documentos e geração/i.test(es.step4.heading));
  assert.equal(en.common.yes, 'Yes');
  assert.equal(es.common.yes, 'Sí');
});

test('translateStepLegalTip, formatLocalizedCacheTimestamp, and doc label helpers localize without PT leaks', () => {
  for (const step of [1, 2, 3, 4] as const) {
    const enTip = translateStepLegalTip(step, 'Fora do Chile', 'en-US');
    const esTip = translateStepLegalTip(step, 'No Chile como turista', 'es-CL');
    assert.ok(enTip.title.length > 0 && enTip.summary.length > 0);
    assert.ok(esTip.title.length > 0 && esTip.summary.length > 0);
    assert.ok(!/Onde você está|Ordem certa de certidões|Família, menores/i.test(enTip.title));
    assert.ok(!/Onde você está|Ordem certa de certidões|Família, menores/i.test(esTip.title));
  }

  const iso = '2026-12-24T00:08:00.000Z';
  assert.match(formatLocalizedCacheTimestamp(iso, 'pt-BR'), /^\d{2}\/\d{2} às \d{2}:\d{2}$/);
  assert.match(formatLocalizedCacheTimestamp(iso, 'en-US'), /^\d{2}\/\d{2} at \d{2}:\d{2}$/);
  assert.match(formatLocalizedCacheTimestamp(iso, 'es-CL'), /^\d{2}\/\d{2} a las \d{2}:\d{2}$/);

  assert.equal(
    localizeDocSubcategoryLabel('15 — Reciprocidade Internacional / Mercosul', 'en-US'),
    '15 — International Reciprocity / Mercosur',
  );
  assert.equal(
    localizeDocSubcategoryLabel('15 — Reciprocidade Internacional / Mercosul', 'es-CL'),
    '15 — Residencia Temporal por Reciprocidad Internacional (Mercosur)',
  );
  assert.equal(
    localizeDocMetaLabel('Obrigatório · Apostila de Haia · Validade 60 dias', 'en-US'),
    'Required · Hague Apostille · Valid 60 days',
  );
  assert.equal(
    localizeDocMetaLabel('Complementar · Tradução juramentada · Validade 90 dias', 'es-CL'),
    'Complementario · Traducción jurada · Vigencia 90 días',
  );
});

test('localizeSermigDocumentName translates known SERMIG documents and passes through custom names', () => {
  const sampleDocs = [
    'Passaporte válido',
    'Certificado de Antecedentes Criminais (PF) apostilado',
    'Passaporte válido (vigência mínima de 1 ano para pedido do exterior)',
    'Fotografia digital recente (fundo branco, padrão SERMIG)',
    'Certidão de Casamento ou Nascimento do dependente apostilada',
  ];

  for (const raw of sampleDocs) {
    assert.equal(localizeSermigDocumentName(raw, 'pt-BR'), raw);
    const en = localizeSermigDocumentName(raw, 'en-US');
    const es = localizeSermigDocumentName(raw, 'es-CL');
    assert.notEqual(en, raw, `EN missing translation for: ${raw}`);
    assert.notEqual(es, raw, `ES missing translation for: ${raw}`);
    assert.ok(!/Passaporte válido|Certidão de|Antecedentes Criminais/i.test(en), `EN leaked PT for: ${raw}`);
  }

  assert.equal(
    localizeSermigDocumentName('passaporte válido', 'en-US'),
    'Valid passport',
  );
  assert.equal(
    localizeSermigDocumentName('Certificado de Antecedentes Criminais (PF) apostilado', 'en-US'),
    'Federal Police criminal background certificate (Apostilled)',
  );
  assert.equal(
    localizeSermigDocumentName('Documento personalizado do cliente', 'en-US'),
    'Documento personalizado do cliente',
  );
});

test('getPublicWhatIfCopy and getDiagnosticPublicReportCopy localize all locales without PT leaks', () => {
  for (const locale of LOCALES) {
    assertNoEmptyStringsDeep(
      getPublicWhatIfCopy(locale) as unknown as Record<string, unknown>,
      `whatIf.${locale}`,
    );
    assertNoEmptyStringsDeep(
      getDiagnosticPublicReportCopy(locale) as unknown as Record<string, unknown>,
      `publicReport.${locale}`,
    );
  }

  const enWhatIf = getPublicWhatIfCopy('en-US');
  const esWhatIf = getPublicWhatIfCopy('es-CL');
  assert.ok(!/Simulador Interativo/i.test(enWhatIf.kicker));
  assert.ok(!/Restaurar perfil original/i.test(enWhatIf.resetBtn));
  assert.ok(!/Possuir contrato/i.test(esWhatIf.levers.oferta_trabalho.label));

  const enReport = getDiagnosticPublicReportCopy('en-US');
  const esReport = getDiagnosticPublicReportCopy('es-CL');
  assert.ok(!/Dossiê de Elegibilidade/i.test(enReport.dossierTitle));
  assert.ok(!/Consultoria Orientativa/i.test(enReport.guidedName));
  assert.ok(!/Consultoria Completa/i.test(esReport.fullName));
  assert.ok(!/Índice de Viabilidade/i.test(enReport.viabilityIndex));
  assert.match(enReport.pdfDownloaded('report.pdf'), /downloaded.*report\.pdf/i);
  assert.match(esReport.pdfDownloaded('report.pdf'), /descargado.*report\.pdf/i);
  assert.match(enReport.legalMatrixHeading(4), /4 document/i);
  assert.match(esReport.openLegalBaseBtn(8), /8 fuentes/i);
  assert.match(enReport.waPlanText('D&M', 'DM-1', 'Mercosur', 88, 'Guided'), /Protocol #DM-1/i);
  assert.match(esReport.waPlanText('D&M', 'DM-1', 'Mercosur', 88, 'Orientativa'), /Protocolo #DM-1/i);

  assert.equal(localizeProtocoloDentroLabel('Sim', 'en-US'), 'Allowed inside Chile');
  assert.equal(localizeProtocoloDentroLabel('Não', 'es-CL'), 'Postulación desde el exterior (fuera de Chile)');
  assert.equal(localizeProtocoloDentroLabel('Condicional', 'en-US'), 'Conditional — depends on immigration status');
  assert.equal(localizePermiteDentroShort('Sim', 'en-US'), 'Yes');
  assert.equal(localizePermiteDentroShort('Sim', 'es-CL'), 'Sí');
  assert.equal(localizePermiteDentroShort('Condicional', 'en-US'), 'Conditional');
});

test('getPortalLegalLibraryCopy and status helpers localize all locales without PT leaks', () => {
  for (const locale of LOCALES) {
    assertNoEmptyStringsDeep(
      getPortalLegalLibraryCopy(locale) as unknown as Record<string, unknown>,
      `portalLegalLib.${locale}`,
    );
  }

  const en = getPortalLegalLibraryCopy('en-US');
  const es = getPortalLegalLibraryCopy('es-CL');
  assert.ok(!/Biblioteca Legal & Guia Procedimental/i.test(en.heading));
  assert.ok(!/Normas & Circulares/i.test(en.tabNorms(12)));
  assert.ok(!/Normas & Circulares/i.test(es.tabNorms(12)));
  assert.ok(!/Todos os Vistos/i.test(en.visaGroups.all));
  assert.ok(!/Legislação Chilena/i.test(es.jurisdictionChile));
  assert.equal(en.portals.length, 8);
  assert.equal(es.portals.length, 8);
  assert.match(en.guideHeading('Mercosur'), /SERMIG Procedural Guide — Mercosur/i);
  assert.match(es.checklistHeading('Mercosur'), /Documentos de Referencia — Mercosur/i);
  assert.match(en.modalReviewedOn('2026-12-01'), /Reviewed on 2026-12-01/i);

  assert.equal(localizeJurisdictionLabel('Brasil', 'en-US'), 'Brazilian Law');
  assert.equal(localizeJurisdictionLabel('Mercosul', 'es-CL'), 'Acuerdo Internacional / Mercosur');
  assert.equal(localizeJurisdictionLabel('Chile', 'en-US'), 'Chilean Law');
  assert.equal(localizeLegalExpirationLabel('Vigente', 'en-US'), 'In force');
  assert.equal(localizeLegalExpirationLabel('Revogada', 'es-CL'), 'Vencida / Derogada');
  assert.equal(localizeLegalExpirationLabel('Revisão em 30d', 'en-US'), 'Review in 30d');
});
