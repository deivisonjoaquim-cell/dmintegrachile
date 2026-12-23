import test from 'node:test';
import assert from 'node:assert/strict';
import { DOCUMENT_LEGALIZATION_CATALOG } from './documentLegalizationCatalog';
import {
  getLocalizedApostilaLabel,
  getLocalizedCatalogItemCopy,
  getLocalizedLegalizationSummary,
  getLocalizedTraducaoLabel,
} from './legalizationGuideI18n';

test('legalizationGuideI18n translates all 19 catalog entries into EN and ES', () => {
  assert.equal(DOCUMENT_LEGALIZATION_CATALOG.length, 19);

  for (const item of DOCUMENT_LEGALIZATION_CATALOG) {
    const pt = getLocalizedCatalogItemCopy(
      {
        catalogId: item.id,
        nome: item.nome,
        orgaoEmissor: item.orgaoEmissor,
        validadeResumo: item.validadeResumo,
        observacaoPratica: item.observacaoPratica,
        fundamentoLegal: item.fundamentoLegal,
      },
      'pt-BR',
    );
    const en = getLocalizedCatalogItemCopy(
      {
        catalogId: item.id,
        nome: item.nome,
        orgaoEmissor: item.orgaoEmissor,
        validadeResumo: item.validadeResumo,
        observacaoPratica: item.observacaoPratica,
        fundamentoLegal: item.fundamentoLegal,
      },
      'en-US',
    );
    const es = getLocalizedCatalogItemCopy(
      {
        catalogId: item.id,
        nome: item.nome,
        orgaoEmissor: item.orgaoEmissor,
        validadeResumo: item.validadeResumo,
        observacaoPratica: item.observacaoPratica,
        fundamentoLegal: item.fundamentoLegal,
      },
      'es-CL',
    );

    assert.equal(pt.nome, item.nome);
    assert.notEqual(en.nome, item.nome, `EN nome leaked PT for ${item.id}`);
    assert.notEqual(en.observacaoPratica, item.observacaoPratica, `EN observacaoPratica leaked PT for ${item.id}`);
    assert.notEqual(es.nome, item.nome, `ES nome leaked PT for ${item.id}`);
    assert.notEqual(es.observacaoPratica, item.observacaoPratica, `ES observacaoPratica leaked PT for ${item.id}`);
  }
});

test('legalizationGuideI18n localizes Mercosur summary and requirement labels', () => {
  const ptSummary = getLocalizedLegalizationSummary(true, 'pt-BR', 'PT_FALLBACK');
  const enMercosur = getLocalizedLegalizationSummary(true, 'en-US', 'PT_FALLBACK');
  const esMercosur = getLocalizedLegalizationSummary(true, 'es-CL', 'PT_FALLBACK');
  const enOther = getLocalizedLegalizationSummary(false, 'en-US', 'PT_FALLBACK');
  const esOther = getLocalizedLegalizationSummary(false, 'es-CL', 'PT_FALLBACK');

  assert.equal(ptSummary, 'PT_FALLBACK');
  assert.match(enMercosur, /Mercosur Route/);
  assert.match(esMercosur, /Vía Mercosur/);
  assert.match(enOther, /Non-Mercosur/);
  assert.match(esOther, /fuera del Acuerdo Mercosur/);

  assert.equal(getLocalizedApostilaLabel('obrigatoria', 'en-US', 'PT'), 'Hague Apostille required');
  assert.equal(getLocalizedApostilaLabel('obrigatoria', 'es-CL', 'PT'), 'Apostilla de La Haya obligatoria');
  assert.equal(getLocalizedTraducaoLabel('dispensada_mercosul', 'en-US', 'PT'), 'Waived at SERMIG (Mercosur)');
  assert.equal(getLocalizedTraducaoLabel('dispensada_mercosul', 'es-CL', 'PT'), 'Exenta en SERMIG (Mercosur)');
});
