import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SEED_LEGAL_SOURCES, SEED_VISA_CATEGORIES, SEED_VISA_REQUIREMENTS } from '../data/seeds';
import type { LegalSource, VisaCategory } from '../types/domain';
import {
  buildOfficialLegalCatalogDiff,
  canSafelyUpgradeSeedSource,
  countLegalReviewPending,
  isLegalSourceOutdated,
  mergeWithOfficialSeedCatalog,
} from './legalSync';

const NOW_MS = Date.parse('2026-11-18T12:00:00Z');

function makeSource(overrides: Partial<LegalSource> = {}): LegalSource {
  return {
    id: 'leg_teste',
    titulo: 'Norma Teste',
    tipo: 'Lei',
    pais: 'Chile',
    numeroAno: '1/2025',
    orgaoEmissor: 'SERMIG',
    artigos: 'Art. 1',
    resumoPortugues: 'Resumo',
    explicacaoCliente: 'Explicação',
    textoIntegral: '',
    tags: [],
    linkOficial: 'https://serviciomigraciones.cl',
    versao: '1.0',
    statusVigencia: 'Vigente',
    ultimaVerificacao: '2026-11-18',
    ...overrides,
  };
}

describe('legalSync — Base Legal SERMIG/BCN governance helpers', () => {
  it('maintains 100% unique IDs and referential integrity across seed legal catalog', () => {
    const sourceIds = SEED_LEGAL_SOURCES.map((s) => s.id);
    assert.equal(new Set(sourceIds).size, sourceIds.length, 'SEED_LEGAL_SOURCES must not contain duplicate IDs');

    const visaIds = SEED_VISA_CATEGORIES.map((v) => v.id);
    assert.equal(new Set(visaIds).size, visaIds.length, 'SEED_VISA_CATEGORIES must not contain duplicate IDs');

    const reqIds = SEED_VISA_REQUIREMENTS.map((r) => r.id);
    assert.equal(new Set(reqIds).size, reqIds.length, 'SEED_VISA_REQUIREMENTS must not contain duplicate IDs');

    const sourceIdSet = new Set(sourceIds);
    const visaIdSet = new Set(visaIds);

    assert.ok(sourceIdSet.has('leg_pdi_chile'), 'PDI Chile norm must exist in seed catalog');
    assert.ok(sourceIdSet.has('leg_tributario_sii_br_cl'), 'SII/Bitributação norm must exist in seed catalog');
    assert.ok(sourceIdSet.has('leg_taxas_art40_sermig'), 'Art. 40 SERMIG fees norm must exist in seed catalog');

    const ley21325 = SEED_LEGAL_SOURCES.find((s) => s.id === 'leg_ley_21325')!;
    assert.ok((ley21325.artigosEstruturados?.length || 0) >= 5, 'Ley 21.325 must include structured articles');

    for (const visa of SEED_VISA_CATEGORIES) {
      assert.ok((visa.legalSourceIds?.length || 0) >= 1, `Visa ${visa.id} must link at least one legal source`);
      for (const lid of visa.legalSourceIds || []) {
        assert.ok(sourceIdSet.has(lid), `Visa ${visa.id} references unknown legalSourceId: ${lid}`);
      }
      const reqsForVisa = SEED_VISA_REQUIREMENTS.filter((r) => r.visaCategoryId === visa.id);
      assert.ok(reqsForVisa.length >= 1, `Visa ${visa.id} must have at least one documentary requirement`);
    }

    for (const req of SEED_VISA_REQUIREMENTS) {
      assert.ok(visaIdSet.has(req.visaCategoryId), `Requirement ${req.id} references unknown visaCategoryId: ${req.visaCategoryId}`);
    }
  });

  it('flags missing or expired ultimaVerificacao unless Revogada', () => {
    assert.equal(isLegalSourceOutdated(makeSource({ ultimaVerificacao: '2026-11-01' }), 90, NOW_MS), false);
    assert.equal(isLegalSourceOutdated(makeSource({ ultimaVerificacao: '2026-06-01' }), 90, NOW_MS), true);
    assert.equal(isLegalSourceOutdated(makeSource({ ultimaVerificacao: undefined }), 90, NOW_MS), true);
    assert.equal(
      isLegalSourceOutdated(makeSource({ statusVigencia: 'Revogada', ultimaVerificacao: '2020-01-01' }), 90, NOW_MS),
      false,
    );
  });

  it('counts pending verification and outdated norms accurately', () => {
    const counts = countLegalReviewPending(
      [
        makeSource({ id: '1', statusVigencia: 'Vigente', ultimaVerificacao: '2026-11-10' }),
        makeSource({ id: '2', statusVigencia: 'A verificar', ultimaVerificacao: '2026-11-10' }),
        makeSource({ id: '3', statusVigencia: 'Vigente', ultimaVerificacao: '2025-01-01' }),
        makeSource({ id: '4', statusVigencia: 'A verificar', ultimaVerificacao: undefined }),
      ],
      90,
      NOW_MS,
    );
    assert.equal(counts.aVerificar, 2);
    assert.equal(counts.outdated, 2);
    assert.equal(counts.totalAttention, 3);
  });

  it('preserves customized norms (version != 1.0 or consultant notes) and upgrades unmodified v1.0 seed norms', () => {
    const seedDec177 = SEED_LEGAL_SOURCES.find((s) => s.id === 'leg_dec_177_2022')!;
    const customized: LegalSource = {
      ...seedDec177,
      versao: '1.2',
      notasInternasConsultor: 'Parecer interno mantido',
      linkOficial: 'https://www.bcn.cl/leychile',
    };
    assert.equal(canSafelyUpgradeSeedSource(customized, seedDec177), false);

    const legacyDefault: LegalSource = {
      ...seedDec177,
      versao: '1.0',
      linkOficial: 'https://www.bcn.cl/leychile',
      statusVigencia: 'A verificar',
      ultimaVerificacao: undefined,
      artigosEstruturados: [],
    };
    assert.equal(canSafelyUpgradeSeedSource(legacyDefault, seedDec177), true);
  });

  it('computes missing official norms, generic SERMIG URL upgrades, and missing requirements safely', () => {
    const legacySources: LegalSource[] = [
      {
        ...SEED_LEGAL_SOURCES.find((s) => s.id === 'leg_dec_296')!,
        linkOficial: 'https://www.bcn.cl/leychile',
        statusVigencia: 'A verificar',
        ultimaVerificacao: undefined,
        artigosEstruturados: [],
      },
    ];
    const legacyVisas: VisaCategory[] = [
      {
        ...SEED_VISA_CATEGORIES.find((v) => v.id === 'visa_01_reunificacao')!,
        statusVerificacao: 'A verificar',
        fonteUrl: 'https://serviciomigraciones.cl',
        legalSourceIds: ['leg_ley_21325'],
      },
    ];

    const diff = buildOfficialLegalCatalogDiff(
      legacySources,
      legacyVisas,
      SEED_LEGAL_SOURCES,
      SEED_VISA_CATEGORIES,
      [],
      SEED_VISA_REQUIREMENTS,
    );
    const upsertedIds = new Set(diff.sourcesToUpsert.map((s) => s.id));
    assert.ok(upsertedIds.has('leg_dec_181_2023'));
    assert.ok(upsertedIds.has('leg_dec_6975'));
    assert.ok(upsertedIds.has('leg_sermig_estampado'));
    assert.ok(upsertedIds.has('leg_pdi_chile'));
    assert.ok(upsertedIds.has('leg_tributario_sii_br_cl'));
    assert.ok(upsertedIds.has('leg_taxas_art40_sermig'));
    assert.ok(upsertedIds.has('leg_dec_296'));

    const upgradedDec296 = diff.sourcesToUpsert.find((s) => s.id === 'leg_dec_296')!;
    assert.equal(upgradedDec296.linkOficial, 'https://www.bcn.cl/leychile/navegar?idNorma=1172573');
    assert.equal(upgradedDec296.statusVigencia, 'Vigente');
    assert.ok((upgradedDec296.artigosEstruturados?.length || 0) >= 1);

    const upgradedReunif = diff.visasToUpsert.find((v) => v.id === 'visa_01_reunificacao')!;
    assert.equal(upgradedReunif.statusVerificacao, 'Verificado');
    assert.notEqual(upgradedReunif.fonteUrl, 'https://serviciomigraciones.cl');
    assert.ok((upgradedReunif.legalSourceIds || []).includes('leg_dec_181_2023'));

    assert.equal(diff.requirementsToUpsert.length, SEED_VISA_REQUIREMENTS.length);
  });

  it('merges missing official seeds into Firestore reads while keeping customized consultant entries', () => {
    const customNorm = makeSource({
      id: 'leg_custom_interno',
      titulo: 'Circular Interna Customizada',
      versao: '2.0',
      notasInternasConsultor: 'Mantida',
    });
    const merged = mergeWithOfficialSeedCatalog(
      [customNorm],
      [],
      [],
      SEED_LEGAL_SOURCES,
      SEED_VISA_CATEGORIES,
      SEED_VISA_REQUIREMENTS,
    );
    assert.ok(merged.legalSources.some((s) => s.id === 'leg_custom_interno'));
    assert.ok(merged.legalSources.some((s) => s.id === 'leg_pdi_chile'));
    assert.ok(merged.legalSources.some((s) => s.id === 'leg_tributario_sii_br_cl'));
    assert.ok(merged.legalSources.some((s) => s.id === 'leg_taxas_art40_sermig'));
    assert.equal(merged.legalSources.length, SEED_LEGAL_SOURCES.length + 1);
    assert.equal(merged.categories.length, SEED_VISA_CATEGORIES.length);
    assert.equal(merged.requirements.length, SEED_VISA_REQUIREMENTS.length);
  });
});
