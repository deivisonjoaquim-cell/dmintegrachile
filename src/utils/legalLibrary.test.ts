import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SEED_LEGAL_SOURCES, SEED_VISA_CATEGORIES } from '../data/seeds';
import { getJurisdictionLabel, getJurisdictionTextClass } from './legalJurisdiction';
import { buildProceduralGuideSteps, getApplicableVisaCategories } from './legalLibrary';

describe('legalLibrary & legalJurisdiction — SERMIG guide and norm linking', () => {
  it('builds 5 procedural steps citing Art. 31 (5 dias úteis), Art. 40 (menores), and Art. 43 (30 dias PDI/RUT)', () => {
    const mercosul = SEED_VISA_CATEGORIES.find((v) => v.id === 'visa_15_mercosul')!;
    const steps = buildProceduralGuideSteps(mercosul);

    assert.equal(steps.length, 5);
    assert.deepEqual(
      steps.map((s) => s.numero),
      ['01', '02', '03', '04', '05'],
    );
    assert.match(`${steps[2].resumo} ${steps[2].checklistDica}`, /19\.880|5 dias úteis/i);
    assert.match(`${steps[3].resumo} ${steps[3].checklistDica}`, /Art\. 40|menores de 18/i);
    assert.equal(steps[3].linkOficial, 'https://serviciomigraciones.cl/estampado-electronico/');
    assert.match(`${steps[4].resumo} ${steps[4].checklistDica}`, /Art\. 43|30 dias/i);
  });

  it('resolves applicable visa categories for PDI, SII, Art. 40, and complementary norms', () => {
    const pdi = SEED_LEGAL_SOURCES.find((s) => s.id === 'leg_pdi_chile')!;
    const sii = SEED_LEGAL_SOURCES.find((s) => s.id === 'leg_tributario_sii_br_cl')!;
    const taxas = SEED_LEGAL_SOURCES.find((s) => s.id === 'leg_taxas_art40_sermig')!;
    const diplomas = SEED_LEGAL_SOURCES.find((s) => s.id === 'leg_revalidacao_diplomas')!;

    assert.ok(getApplicableVisaCategories(pdi, SEED_VISA_CATEGORIES).length > 0);
    assert.ok(getApplicableVisaCategories(sii, SEED_VISA_CATEGORIES).length > 0);
    assert.ok(getApplicableVisaCategories(taxas, SEED_VISA_CATEGORIES).length > 0);
    assert.ok(getApplicableVisaCategories(diplomas, SEED_VISA_CATEGORIES).length > 0);
  });

  it('provides accessible dark-mode text classes for all jurisdictions', () => {
    for (const pais of ['Chile', 'Brasil', 'Mercosul'] as const) {
      const cls = getJurisdictionTextClass(pais);
      assert.ok(cls.includes('dark:'), `Jurisdiction ${pais} must include a dark: contrast class`);
      assert.ok(getJurisdictionLabel(pais).length > 0);
    }
  });
});
