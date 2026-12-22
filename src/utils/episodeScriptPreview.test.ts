import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_EXPLAINER_VIDEOS } from './explainerVideos.ts';
import {
  buildEpisodeScriptChapters,
  estimateScriptReadingMinutes,
  getLocalizedScriptPreviewData,
} from './episodeScriptPreview.ts';

test('buildEpisodeScriptChapters splits EP 02 into Overview, Script, and key-point chapters', () => {
  const ep02 = DEFAULT_EXPLAINER_VIDEOS.find((e) => e.id === 'ep-02-regra-60-dias');
  assert.ok(ep02, 'EP 02 must exist');

  const ptData = getLocalizedScriptPreviewData(ep02, 'pt-BR');
  const chapters = buildEpisodeScriptChapters(ptData, 'pt-BR');

  assert.equal(chapters.length, 2 + ptData.pontosChave.length);
  assert.equal(chapters[0].id, 'overview');
  assert.equal(chapters[0].label, 'Resumo');
  assert.equal(chapters[1].id, 'script');
  assert.equal(chapters[1].label, 'Roteiro');
  assert.equal(chapters[2].id, 'point-1');
  assert.equal(chapters[2].index, 3);
});

test('getLocalizedScriptPreviewData returns English copy without Portuguese fallback for EP 02-05', () => {
  const scriptReady = DEFAULT_EXPLAINER_VIDEOS.filter((e) => e.status === 'roteiro_pronto');
  assert.equal(scriptReady.length, 4);

  for (const ep of scriptReady) {
    const enData = getLocalizedScriptPreviewData(ep, 'en-US');
    const ptData = getLocalizedScriptPreviewData(ep, 'pt-BR');
    assert.notEqual(enData.titulo, ptData.titulo, `${ep.id} should have distinct English title`);
    assert.notEqual(enData.ctaTexto, ptData.ctaTexto, `${ep.id} should have distinct English CTA`);
    assert.ok(enData.pontosChave.length >= 3);
  }
});

test('estimateScriptReadingMinutes enforces minimum of 1 minute and scales cleanly', () => {
  assert.equal(estimateScriptReadingMinutes(''), 1);
  assert.equal(estimateScriptReadingMinutes('short text here'), 1);
  const longText = Array.from({ length: 361 }, () => 'palavra').join(' ');
  assert.equal(estimateScriptReadingMinutes(longText), 3);
});
