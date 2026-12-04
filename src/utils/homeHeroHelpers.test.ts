import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeScrollProgress,
  shouldRenderHeroSecondaryCopy,
  shouldShowMobileStickyBar,
} from './homeHeroHelpers';

test('shouldRenderHeroSecondaryCopy hides redundant default hero HTML that repeats subtitle claims', () => {
  const subtitle =
    'Atuamos exclusivamente na regularização migratória — do protocolo no SERMIG à emissão do RUT, conectando você a parceiros imobiliários e especialistas de confiança.';
  const redundantHtml =
    '<p>Evitamos erros no SERMIG, documentos vencidos e exigências inesperadas — conduzindo exclusivamente sua assessoria de imigração (Visto e RUT) e servindo como ponte transparente para parceiros de confiança.</p>';

  assert.equal(shouldRenderHeroSecondaryCopy(subtitle, redundantHtml), false);
});

test('shouldRenderHeroSecondaryCopy preserves distinct CMS announcements or notices', () => {
  const subtitle =
    'Atuamos exclusivamente na regularização migratória — do protocolo no SERMIG à emissão do RUT.';
  const distinctNotice =
    '<p>Agenda aberta para famílias planejando embarque no segundo semestre de 2026.</p>';

  assert.equal(shouldRenderHeroSecondaryCopy(subtitle, distinctNotice), true);
  assert.equal(shouldRenderHeroSecondaryCopy(subtitle, ''), false);
  assert.equal(shouldRenderHeroSecondaryCopy('', '<p>Comunicado especial</p>'), true);
});

test('computeScrollProgress clamps cleanly between 0 and 1 and stays 0 on short pages', () => {
  assert.equal(computeScrollProgress(0, 3000, 900), 0);
  assert.equal(computeScrollProgress(1050, 3000, 900), 0.5);
  assert.equal(computeScrollProgress(2500, 3000, 900), 1);
  assert.equal(computeScrollProgress(-40, 3000, 900), 0);
  assert.equal(computeScrollProgress(50, 950, 900), 0);
});

test('shouldShowMobileStickyBar hides on first fold of Home and on auth/diagnostic routes', () => {
  assert.equal(
    shouldShowMobileStickyBar({ enabledByConfig: true, currentPath: '/', scrollY: 0 }),
    false,
  );
  assert.equal(
    shouldShowMobileStickyBar({ enabledByConfig: true, currentPath: '/', scrollY: 320 }),
    false,
  );
  assert.equal(
    shouldShowMobileStickyBar({ enabledByConfig: true, currentPath: '/', scrollY: 480 }),
    true,
  );
  assert.equal(
    shouldShowMobileStickyBar({ enabledByConfig: true, currentPath: '/ferramentas', scrollY: 220 }),
    true,
  );
  assert.equal(
    shouldShowMobileStickyBar({ enabledByConfig: true, currentPath: '/diagnostico', scrollY: 800 }),
    false,
  );
  assert.equal(
    shouldShowMobileStickyBar({ enabledByConfig: false, currentPath: '/', scrollY: 900 }),
    false,
  );
});
