import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_EMPRESA_CONFIG, SEED_VISA_CATEGORIES, SEED_VISA_REQUIREMENTS } from '../data/seeds';
import {
  addBusinessDaysIso,
  buildSermigDocumentSlots,
  buildSermigFeeBreakdown,
  buildSermigSimulatedReceipt,
  buildSermigTimelineProjection,
  buildSermigTrainingScenarioState,
  CHILE_REGIONS,
  createInitialSermigPortalState,
  evaluateResidenciaRenewalWindow,
  formatSermigMrzNamePreview,
  SERMIG_GLOSSARY_TERMS,
  SERMIG_MAX_FILE_BYTES,
  SERMIG_SUBSANACION_CASES,
  validateSermigAttachmentFile,
  validateSermigPortalStep,
} from './sermigSimulator';

describe('sermigSimulator — SERMIG Portal de Trámites Digitales state machine & validator', () => {
  const fixedNow = new Date('2026-11-26T12:00:00Z');

  it('exposes all 16 official Chilean regions, subsanación scenarios, and bilingual glossary', () => {
    assert.equal(CHILE_REGIONS.length, 16);
    assert.ok(SERMIG_SUBSANACION_CASES.length >= 3);
    assert.ok(SERMIG_GLOSSARY_TERMS.length >= 10);
  });

  it('validates login screen (Cuenta SERMIG vs ClaveÚnica) and rejects empty credentials', () => {
    const state = createInitialSermigPortalState({
      visaCategories: SEED_VISA_CATEGORIES,
      now: fixedNow,
    });
    const emptyCheck = validateSermigPortalStep('acceso', state, SEED_VISA_CATEGORIES, SEED_VISA_REQUIREMENTS, fixedNow);
    assert.equal(emptyCheck.valid, false);
    assert.ok(emptyCheck.errors.some((e) => e.field === 'loginEmail'));
    assert.ok(emptyCheck.errors.some((e) => e.field === 'loginPassword'));

    const validState = { ...state, loginEmail: 'cliente@exemplo.com', loginPassword: 'treino123' };
    const okCheck = validateSermigPortalStep('acceso', validState, SEED_VISA_CATEGORIES, SEED_VISA_REQUIREMENTS, fixedNow);
    assert.equal(okCheck.valid, true);
    assert.equal(okCheck.errors.length, 0);
  });

  it('blocks Mercosur inside-Chile first-time application under Ley 21.325 Art. 69', () => {
    const mercosur = SEED_VISA_CATEGORIES.find((v) => v.codigo === '15')!;
    const state = createInitialSermigPortalState({
      visaCategories: SEED_VISA_CATEGORIES,
      initialVisaId: mercosur.id,
      now: fixedNow,
    });
    state.tramiteType = 'rt_chile';
    state.possuiResidenciaVigenteChile = false;

    const check = validateSermigPortalStep('tramite', state, SEED_VISA_CATEGORIES, SEED_VISA_REQUIREMENTS, fixedNow);
    assert.equal(check.valid, false);
    assert.ok(check.errors.some((e) => e.legalRef?.includes('21.325')));

    state.tramiteType = 'rt_exterior';
    const fixedCheck = validateSermigPortalStep('tramite', state, SEED_VISA_CATEGORIES, SEED_VISA_REQUIREMENTS, fixedNow);
    assert.equal(fixedCheck.valid, true);
  });

  it('evaluates 90-to-10 day legal window for Prórroga and Residencia Definitiva accurately', () => {
    // 130 days out -> too early (> 90 days)
    const tooEarly = evaluateResidenciaRenewalWindow('2027-04-05', fixedNow);
    assert.equal(tooEarly.status, 'cedo_demais');

    // 45 days out -> legal window open
    const ideal = evaluateResidenciaRenewalWindow('2027-01-10', fixedNow);
    assert.equal(ideal.status, 'janela_aberta');

    // 5 days out -> urgent (< 10 days)
    const urgent = evaluateResidenciaRenewalWindow('2026-12-01', fixedNow);
    assert.equal(urgent.status, 'urgente');

    // Expired 10 days ago
    const expired = evaluateResidenciaRenewalWindow('2026-11-16', fixedNow);
    assert.equal(expired.status, 'vencida');

    // Validation blocks Prórroga if >90d too early
    const state = createInitialSermigPortalState({ visaCategories: SEED_VISA_CATEGORIES, now: fixedNow });
    state.tramiteType = 'rt_prorroga';
    state.possuiResidenciaVigenteChile = true;
    state.fechaVencimientoResidenciaAtual = '2027-04-05';
    const checkEarly = validateSermigPortalStep('tramite', state, SEED_VISA_CATEGORIES, SEED_VISA_REQUIREMENTS, fixedNow);
    assert.equal(checkEarly.valid, false);
    assert.ok(checkEarly.errors.some((e) => e.field === 'fechaVencimientoResidenciaAtual'));
  });

  it('validates personal data, MRZ preview, passport expiration, and RG Mercosur 10-year rule', () => {
    const state = createInitialSermigPortalState({
      visaCategories: SEED_VISA_CATEGORIES,
      now: fixedNow,
    });
    state.nombres = 'Ana Carolina';
    state.primerApellido = 'Ferreira';
    state.segundoApellido = 'Lima';
    state.fechaNacimiento = '1992-05-14';
    state.correoNotificacion = 'ana@exemplo.com';
    state.confirmarCorreo = 'ana.errado@exemplo.com';

    const mismatch = validateSermigPortalStep('datos_personales', state, SEED_VISA_CATEGORIES, SEED_VISA_REQUIREMENTS, fixedNow);
    assert.equal(mismatch.valid, false);
    assert.ok(mismatch.errors.some((e) => e.field === 'confirmarCorreo'));

    state.confirmarCorreo = 'ana@exemplo.com';
    const matched = validateSermigPortalStep('datos_personales', state, SEED_VISA_CATEGORIES, SEED_VISA_REQUIREMENTS, fixedNow);
    assert.equal(matched.valid, true);

    const mrz = formatSermigMrzNamePreview('João Pedro', 'da Silva', 'Junior');
    assert.equal(mrz.estampadoLine, 'JOAO PEDRO DA SILVA JUNIOR');
    assert.equal(mrz.mrzLine.length, 44);
    assert.ok(mrz.tip);

    // Expired passport must block step 3
    state.numeroDocumento = 'FY123456';
    state.fechaVencimientoDoc = '2026-10-01';
    state.direccionResidencia = 'Av. Paulista 1000';
    const expiredCheck = validateSermigPortalStep(
      'identificacion_domicilio',
      state,
      SEED_VISA_CATEGORIES,
      SEED_VISA_REQUIREMENTS,
      fixedNow,
    );
    assert.equal(expiredCheck.valid, false);
    assert.ok(expiredCheck.errors.some((e) => e.field === 'fechaVencimientoDoc'));

    // RG older than 10 years must block step 3
    state.tipoDocumento = 'Cédula de Identidad / RG (Mercosur)';
    state.fechaEmisionDoc = '2014-01-10';
    state.fechaVencimientoDoc = '2030-01-10';
    const oldRgCheck = validateSermigPortalStep(
      'identificacion_domicilio',
      state,
      SEED_VISA_CATEGORIES,
      SEED_VISA_REQUIREMENTS,
      fixedNow,
    );
    assert.equal(oldRgCheck.valid, false);
    assert.ok(oldRgCheck.errors.some((e) => e.field === 'fechaEmisionDoc'));
  });

  it('enforces SERMIG 5MB limit, PDF format, and strict 60-day Polícia Federal validity window', () => {
    const mercosur = SEED_VISA_CATEGORIES.find((v) => v.codigo === '15')!;
    const slots = buildSermigDocumentSlots(mercosur, SEED_VISA_REQUIREMENTS, 0);
    const pfSlot = slots.find((s) => s.isAntecedentesPf)!;
    assert.ok(pfSlot);

    const oversized = validateSermigAttachmentFile(
      { name: 'antecedentes.pdf', size: SERMIG_MAX_FILE_BYTES + 1024, type: 'application/pdf' },
      pfSlot,
    );
    assert.equal(oversized.ok, false);

    const wrongExt = validateSermigAttachmentFile(
      { name: 'antecedentes.jpg', size: 200_000, type: 'image/jpeg' },
      pfSlot,
    );
    assert.equal(wrongExt.ok, false);

    const state = createInitialSermigPortalState({
      visaCategories: SEED_VISA_CATEGORIES,
      initialVisaId: mercosur.id,
      now: fixedNow,
    });
    for (const s of slots) {
      state.attachments[s.id] = {
        slotId: s.id,
        fileName: s.accepts === 'image' ? 'foto_3x4.jpg' : `${s.id}.pdf`,
        fileSizeBytes: 350_000,
        mimeType: s.accepts === 'image' ? 'image/jpeg' : 'application/pdf',
        dataEmissao: s.isAntecedentesPf ? '2026-09-01' : undefined,
        apostilaConfirmada: true,
        attachedAtIso: fixedNow.toISOString(),
      };
    }

    const expiredPf = validateSermigPortalStep('documentos', state, SEED_VISA_CATEGORIES, SEED_VISA_REQUIREMENTS, fixedNow);
    assert.equal(expiredPf.valid, false);
    assert.ok(expiredPf.errors.some((e) => e.field.includes('emissao')));

    state.attachments[pfSlot.id].dataEmissao = '2026-11-16';
    const freshPf = validateSermigPortalStep('documentos', state, SEED_VISA_CATEGORIES, SEED_VISA_REQUIREMENTS, fixedNow);
    assert.equal(freshPf.valid, true);
  });

  it('builds valid presets for all 4 training scenarios, fee breakdown, and timeline projection', () => {
    const scenarios = [
      'mercosul_individual',
      'trabalho_contrato',
      'familia_mercosul',
      'definitiva_renovacao',
    ] as const;

    for (const id of scenarios) {
      const preset = buildSermigTrainingScenarioState(id, SEED_VISA_CATEGORIES, SEED_VISA_REQUIREMENTS, fixedNow);
      const acceso = validateSermigPortalStep('acceso', preset, SEED_VISA_CATEGORIES, SEED_VISA_REQUIREMENTS, fixedNow);
      const tramite = validateSermigPortalStep('tramite', preset, SEED_VISA_CATEGORIES, SEED_VISA_REQUIREMENTS, fixedNow);
      const pessoais = validateSermigPortalStep('datos_personales', preset, SEED_VISA_CATEGORIES, SEED_VISA_REQUIREMENTS, fixedNow);
      const idDom = validateSermigPortalStep('identificacion_domicilio', preset, SEED_VISA_CATEGORIES, SEED_VISA_REQUIREMENTS, fixedNow);
      const docs = validateSermigPortalStep('documentos', preset, SEED_VISA_CATEGORIES, SEED_VISA_REQUIREMENTS, fixedNow);
      assert.equal(acceso.valid, true, `Scenario ${id} failed acceso`);
      assert.equal(tramite.valid, true, `Scenario ${id} failed tramite`);
      assert.equal(pessoais.valid, true, `Scenario ${id} failed datos_personales`);
      assert.equal(idDom.valid, true, `Scenario ${id} failed identificacion_domicilio`);
      assert.equal(docs.valid, true, `Scenario ${id} failed documentos`);
    }

    const mercosur = SEED_VISA_CATEGORIES.find((v) => v.codigo === '15')!;
    const fees = buildSermigFeeBreakdown(mercosur, 2, DEFAULT_EMPRESA_CONFIG);
    assert.equal(fees.totalPessoas, 3);
    assert.equal(fees.taxaSermigTotalUsd, fees.taxaSermigUnitUsd * 3);
    assert.ok(fees.totalEstimadoBrl > fees.taxaSermigTotalBrl);

    const timeline = buildSermigTimelineProjection({
      filingDateIso: '2026-12-01',
      visa: mercosur,
      tramiteType: 'rt_exterior',
      dependentsCount: 1,
    });
    assert.equal(timeline.length, 6);
    assert.equal(timeline[1].dataInicioIso, '2026-12-01');

    // Business days helper skips weekends (Thu 2026-11-26 + 5 business days = Thu 2026-12-03)
    assert.equal(addBusinessDaysIso(fixedNow, 5), '2026-12-03');
  });

  it('requires sworn declaration & captcha and generates a realistic SERMIG simulated receipt', () => {
    const mercosur = SEED_VISA_CATEGORIES.find((v) => v.codigo === '15')!;
    const state = createInitialSermigPortalState({
      visaCategories: SEED_VISA_CATEGORIES,
      initialVisaId: mercosur.id,
      now: fixedNow,
    });
    state.nombres = 'Lucas';
    state.primerApellido = 'Mendes';
    state.segundoApellido = 'Rocha';
    state.numeroDocumento = 'GL998877';
    state.correoNotificacion = 'lucas@exemplo.com';
    state.confirmarCorreo = 'lucas@exemplo.com';
    state.dependientes = [
      {
        id: 'dep_1',
        nombreCompleto: 'Sofia Mendes',
        parentesco: 'Cónyuge / Conviviente',
        fechaNacimiento: '1994-03-10',
        numeroDocumento: 'GL554433',
      },
    ];

    const unconfirmed = validateSermigPortalStep('revision_declaracion', state, SEED_VISA_CATEGORIES, SEED_VISA_REQUIREMENTS, fixedNow);
    assert.equal(unconfirmed.valid, false);

    state.declaraVeracidad = true;
    state.aceptaNotificacionElectronica = true;
    state.captchaVerificado = true;
    const confirmed = validateSermigPortalStep('revision_declaracion', state, SEED_VISA_CATEGORIES, SEED_VISA_REQUIREMENTS, fixedNow);
    assert.equal(confirmed.valid, true);

    const slots = buildSermigDocumentSlots(mercosur, SEED_VISA_REQUIREMENTS, 1);
    for (const s of slots) {
      state.attachments[s.id] = {
        slotId: s.id,
        fileName: s.accepts === 'image' ? 'foto.jpg' : `${s.id}.pdf`,
        fileSizeBytes: 240_000,
        mimeType: s.accepts === 'image' ? 'image/jpeg' : 'application/pdf',
        dataEmissao: s.isAntecedentesPf ? '2026-11-20' : undefined,
        apostilaConfirmada: true,
        attachedAtIso: fixedNow.toISOString(),
      };
    }

    const receipt = buildSermigSimulatedReceipt(
      state,
      SEED_VISA_CATEGORIES,
      SEED_VISA_REQUIREMENTS,
      DEFAULT_EMPRESA_CONFIG,
      fixedNow,
    );

    assert.match(receipt.folioSolicitud, /^SOL-2026-\d{8}$/);
    assert.match(receipt.codigoVerificacion, /^SERMIG-SIM-\d{6}$/);
    assert.equal(receipt.titularCompleto, 'Lucas Mendes Rocha');
    assert.equal(receipt.totalDependientes, 1);
    assert.equal(receipt.totalDocumentosAnexados, slots.length);
    assert.equal(receipt.readinessScore, 100);
    assert.equal(receipt.proximasEtapasReais.length, 4);
  });
});
