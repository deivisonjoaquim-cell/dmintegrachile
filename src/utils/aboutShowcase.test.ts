import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CLIENT_RESULTS_PHOTOS,
  CURATED_ABOUT_TESTIMONIALS,
  OFFICE_OPERATIONS_SLIDES,
  formatSlideCounter,
  getLocalizedClientResults,
  getNextSlideIndex,
  getPrevSlideIndex,
  mergeAboutTestimonials,
} from './aboutShowcase';
import type { SiteLocale } from './i18n';

test('getNextSlideIndex wraps around circularly and handles edge sizes', () => {
  assert.equal(getNextSlideIndex(0, 5), 1);
  assert.equal(getNextSlideIndex(4, 5), 0);
  assert.equal(getNextSlideIndex(-1, 5), 0);
  assert.equal(getNextSlideIndex(0, 1), 0);
  assert.equal(getNextSlideIndex(0, 0), 0);
});

test('getPrevSlideIndex wraps around circularly and handles edge sizes', () => {
  assert.equal(getPrevSlideIndex(0, 5), 4);
  assert.equal(getPrevSlideIndex(3, 5), 2);
  assert.equal(getPrevSlideIndex(0, 1), 0);
  assert.equal(getPrevSlideIndex(2, 0), 0);
});

test('formatSlideCounter formats 1-indexed zero-padded counters safely', () => {
  assert.equal(formatSlideCounter(0, 5), '01 / 05');
  assert.equal(formatSlideCounter(4, 5), '05 / 05');
  assert.equal(formatSlideCounter(99, 5), '05 / 05');
  assert.equal(formatSlideCounter(-2, 5), '01 / 05');
  assert.equal(formatSlideCounter(0, 0), '00 / 00');
});

test('OFFICE_OPERATIONS_SLIDES contains 5 complete daily office scenes', () => {
  assert.equal(OFFICE_OPERATIONS_SLIDES.length, 5);
  for (const slide of OFFICE_OPERATIONS_SLIDES) {
    assert.ok(slide.id.length > 0);
    assert.ok(slide.imageUrl.startsWith('/src/assets/images/'));
    assert.ok(slide.title.length > 10);
    assert.ok(slide.description.length > 20);
  }
});

test('CLIENT_RESULTS_PHOTOS exposes 3 differentiated client journey milestones across all 5 locales without repetitive copy', () => {
  assert.equal(CLIENT_RESULTS_PHOTOS.length, 3);
  const ids = new Set(CLIENT_RESULTS_PHOTOS.map((item) => item.id));
  assert.equal(ids.size, 3);

  const locales: SiteLocale[] = ['pt-BR', 'es-CL', 'en-US', 'fr-FR', 'it-IT'];
  for (const locale of locales) {
    const items = getLocalizedClientResults(locale);
    assert.equal(items.length, 3);
    assert.equal(items[0].indexLabel, '01.');
    assert.equal(items[1].indexLabel, '02.');
    assert.equal(items[2].indexLabel, '03.');
    for (const item of items) {
      assert.ok(item.imageUrl.startsWith('/assets/aistudio/'));
      assert.ok(item.title.length > 12);
      assert.ok(item.caption.length > 25);
      assert.ok(item.alt.length > 25);
      assert.ok(item.milestoneLabel.length > 8);
      assert.ok(item.locationLabel.length > 5);
      assert.notEqual(item.milestoneLabel, item.title);
      const combined = `${item.milestoneLabel} ${item.title} ${item.caption}`.toLowerCase();
      assert.equal(combined.includes('rut handover'), false);
      assert.equal(combined.includes('entrega do rut'), false);
    }
  }

  // Verify PT-BR cards present the 3 distinct immigration journey stages clearly
  const ptItems = getLocalizedClientResults('pt-BR');
  assert.equal(ptItems[0].title, '01. Planejamento & Dossiê Blindado');
  assert.match(ptItems[0].caption, /Ley 21\.325/i);
  assert.match(ptItems[0].caption, /60 dias/i);
  assert.equal(ptItems[1].title, '02. Protocolo SERMIG & Estampado');
  assert.match(ptItems[1].caption, /SERMIG/i);
  assert.match(ptItems[1].caption, /Estampado Electrónico/i);
  assert.equal(ptItems[2].title, '03. Chegada ao Chile & Emissão do RUT');
  assert.match(ptItems[2].caption, /Registro Civil/i);
  assert.match(ptItems[2].caption, /Cédula de Identidade/i);
});

test('mergeAboutTestimonials prioritizes authorized Firestore testimonials and supplements cleanly', () => {
  const mergedDefault = mergeAboutTestimonials(undefined, 3);
  assert.equal(mergedDefault.length, 3);
  assert.deepEqual(mergedDefault, CURATED_ABOUT_TESTIMONIALS);

  const mergedWithCustom = mergeAboutTestimonials(
    [
      {
        id: 't1',
        nome: 'Mariana Costa',
        cidadeOrigem: 'Porto Alegre → Ñuñoa, Santiago',
        subcategoria: 'Acordo Mercosul',
        depoimento: 'Atendimento claro, ágil e extremamente acolhedor do começo ao fim.',
        autorizado: true,
      },
      {
        id: 't2',
        nome: 'Nao Autorizado',
        depoimento: 'Não deve aparecer.',
        autorizado: false,
      },
    ],
    3,
  );

  assert.equal(mergedWithCustom.length, 3);
  assert.equal(mergedWithCustom[0].nome, 'Mariana Costa');
  assert.equal(mergedWithCustom[0].origemDestino, 'Porto Alegre → Ñuñoa, Santiago');
  assert.equal(mergedWithCustom.some((t) => t.nome === 'Nao Autorizado'), false);
});
