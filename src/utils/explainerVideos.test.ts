import test from 'node:test';
import assert from 'node:assert/strict';
import type { SiteContent } from '../types/domain';
import {
  buildExplainerVideosSiteContent,
  DEFAULT_EXPLAINER_VIDEOS,
  estimateTeleprompterSeconds,
  EXPLAINER_VIDEOS_SITE_CONTENT_ID,
  filterExplainerVideos,
  findEpisodeBySlugOrDefault,
  formatDurationLabel,
  hasPlayableVideo,
  isSafeExplainerMediaUrl,
  MASTER_REFERENCE_POSTER_URL,
  MASTER_REFERENCE_VIDEO_URL,
  resolveExplainerVideos,
} from './explainerVideos';

test('default catalog ships Episode 01 published with reference video and Episodes 02-05 as roteiro_pronto', () => {
  assert.equal(DEFAULT_EXPLAINER_VIDEOS.length, 5);
  const ep1 = DEFAULT_EXPLAINER_VIDEOS[0];
  assert.equal(ep1.videoUrl, MASTER_REFERENCE_VIDEO_URL);
  assert.equal(ep1.posterUrl, MASTER_REFERENCE_POSTER_URL);
  assert.equal(hasPlayableVideo(ep1), true);
  assert.equal(ep1.status, 'publicado');

  for (const ep of DEFAULT_EXPLAINER_VIDEOS.slice(1)) {
    assert.equal(ep.status, 'roteiro_pronto');
    assert.equal(ep.videoUrl, '');
    assert.equal(hasPlayableVideo(ep), false);
    assert.equal(isSafeExplainerMediaUrl(ep.posterUrl), true);
  }
});

test('media URL validator blocks unsafe protocols and path traversal', () => {
  assert.equal(isSafeExplainerMediaUrl('/assets/aistudio/gemini_generated_video_4d7f79a9_de794672.mp4'), true);
  assert.equal(isSafeExplainerMediaUrl('/uploads/explainers/guia_123.mp4'), true);
  assert.equal(isSafeExplainerMediaUrl('https://cdn.example.com/video.mp4'), true);

  assert.equal(isSafeExplainerMediaUrl('javascript:alert(1)'), false);
  assert.equal(isSafeExplainerMediaUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeExplainerMediaUrl('http://insecure.example.com/video.mp4'), false);
  assert.equal(isSafeExplainerMediaUrl('/uploads/../secret.mp4'), false);
  assert.equal(isSafeExplainerMediaUrl(''), false);
});

test('resolveExplainerVideos merges stored Firestore siteContent and downgrades invalid video URLs', () => {
  const customRecord = buildExplainerVideosSiteContent([
    ...DEFAULT_EXPLAINER_VIDEOS,
    {
      ...DEFAULT_EXPLAINER_VIDEOS[1],
      id: 'ep-06-unsafe',
      slug: 'unsafe-ep',
      ordem: 6,
      status: 'publicado',
      videoUrl: 'javascript:alert(1)',
    },
    {
      ...DEFAULT_EXPLAINER_VIDEOS[2],
      id: 'ep-07-draft',
      slug: 'draft-ep',
      ordem: 7,
      status: 'rascunho',
      videoUrl: '',
    },
  ]);

  const publicList = resolveExplainerVideos([customRecord], { includeDrafts: false });
  assert.equal(publicList.some((ep) => ep.id === 'ep-07-draft'), false);

  const unsafeEp = publicList.find((ep) => ep.id === 'ep-06-unsafe');
  assert.ok(unsafeEp);
  assert.equal(unsafeEp.videoUrl, '');
  assert.equal(unsafeEp.status, 'roteiro_pronto');
  assert.equal(hasPlayableVideo(unsafeEp), false);

  const staffList = resolveExplainerVideos([customRecord], { includeDrafts: true });
  assert.equal(staffList.some((ep) => ep.id === 'ep-07-draft'), true);
});

test('filterExplainerVideos filters by category, keyword, and playable flag', () => {
  const onlyPlayable = filterExplainerVideos(DEFAULT_EXPLAINER_VIDEOS, { onlyPlayable: true });
  assert.equal(onlyPlayable.length, 1);
  assert.equal(onlyPlayable[0].id, 'ep-01-vistos-comuns');

  const docsCategory = filterExplainerVideos(DEFAULT_EXPLAINER_VIDEOS, { category: 'documentacao' });
  assert.equal(docsCategory.length, 1);
  assert.equal(docsCategory[0].slug, 'regra-60-dias-documentos-apostila');

  const searchRUT = filterExplainerVideos(DEFAULT_EXPLAINER_VIDEOS, { query: 'rut', locale: 'pt-BR' });
  assert.equal(searchRUT.some((ep) => ep.slug === 'chegada-chile-emissao-rut-parceiros'), true);

  const searchEs = filterExplainerVideos(DEFAULT_EXPLAINER_VIDEOS, { query: 'Mercosur', locale: 'es-CL' });
  assert.equal(searchEs.some((ep) => ep.id === 'ep-01-vistos-comuns'), true);
});

test('findEpisodeBySlugOrDefault resolves explicit slug and falls back to featured playable episode', () => {
  const bySlug = findEpisodeBySlugOrDefault(DEFAULT_EXPLAINER_VIDEOS, 'protocolo-sermig-antes-de-viajar-estampado');
  assert.equal(bySlug?.id, 'ep-03-protocolo-sermig');

  const fallback = findEpisodeBySlugOrDefault(DEFAULT_EXPLAINER_VIDEOS, 'slug-inexistente');
  assert.equal(fallback?.id, 'ep-01-vistos-comuns');
});

test('teleprompter duration estimation and formatting behave predictably', () => {
  assert.equal(estimateTeleprompterSeconds(''), 0);
  assert.equal(estimateTeleprompterSeconds('Para o Chile existem alguns vistos bem comuns.'), 5);
  assert.equal(formatDurationLabel(10), '0:10');
  assert.equal(formatDurationLabel(75), '1:15');
});

test('buildExplainerVideosSiteContent produces a valid Firestore siteContent document', () => {
  const doc: SiteContent = buildExplainerVideosSiteContent(DEFAULT_EXPLAINER_VIDEOS);
  assert.equal(doc.id, EXPLAINER_VIDEOS_SITE_CONTENT_ID);
  assert.equal(doc.secao, 'videos');
  assert.equal(doc.ativo, true);
  assert.ok(Array.isArray((doc.metadados as { episodes?: unknown[] }).episodes));
});
