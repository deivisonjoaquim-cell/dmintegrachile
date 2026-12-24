import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildHeaderDynamicCssVars,
  computeHeaderScrollMetrics,
  easeOutCubic,
} from './headerScrollHelpers';

test('easeOutCubic stays clamped to [0, 1] and eases smoothly', () => {
  assert.equal(easeOutCubic(-0.5), 0);
  assert.equal(easeOutCubic(0), 0);
  assert.ok(easeOutCubic(0.5) > 0.8);
  assert.equal(easeOutCubic(1), 1);
  assert.equal(easeOutCubic(2), 1);
});

test('computeHeaderScrollMetrics smoothly interpolates transparency, blur, border, and shadow', () => {
  const atTop = computeHeaderScrollMetrics(0);
  const atNegative = computeHeaderScrollMetrics(-30);
  const atMid = computeHeaderScrollMetrics(72);
  const atDeep = computeHeaderScrollMetrics(420);

  assert.deepEqual(atNegative, atTop);
  assert.equal(atTop.tier, 'top');
  assert.equal(atTop.isScrolled, false);
  assert.equal(atTop.isCompact, false);
  assert.equal(atTop.elevationRatio, 0);
  assert.equal(atTop.shadowAlphaLight, 0);

  assert.equal(atMid.tier, 'mid');
  assert.equal(atMid.isScrolled, true);
  assert.equal(atMid.isCompact, true);
  assert.ok(atMid.elevationRatio > 0 && atMid.elevationRatio < 1);
  assert.ok(atMid.bgAlphaLight > atTop.bgAlphaLight && atMid.bgAlphaLight < atDeep.bgAlphaLight);
  assert.ok(atMid.bgAlphaDark > atTop.bgAlphaDark && atMid.bgAlphaDark < atDeep.bgAlphaDark);
  assert.ok(atMid.blurPx > atTop.blurPx && atMid.blurPx < atDeep.blurPx);
  assert.ok(atMid.saturatePct > atTop.saturatePct && atMid.saturatePct < atDeep.saturatePct);
  assert.ok(atMid.borderAlphaLight > atTop.borderAlphaLight && atMid.borderAlphaLight < atDeep.borderAlphaLight);
  assert.ok(atMid.shadowAlphaLight > atTop.shadowAlphaLight && atMid.shadowAlphaLight < atDeep.shadowAlphaLight);

  assert.equal(atDeep.tier, 'scrolled');
  assert.equal(atDeep.elevationRatio, 1);
  assert.ok(atDeep.bgAlphaLight < 1, 'glass header keeps subtle translucency when scrolled');
  assert.ok(atDeep.bgAlphaDark < 1, 'dark glass header keeps subtle translucency when scrolled');
});

test('buildHeaderDynamicCssVars supports forceSolid and solidMode overrides', () => {
  const metrics = computeHeaderScrollMetrics(0);

  const glassVars = buildHeaderDynamicCssVars(metrics);
  assert.equal(glassVars['--hdr-bg-alpha-light'], String(metrics.bgAlphaLight));
  assert.equal(glassVars['--hdr-blur'], `${metrics.blurPx}px`);

  const menuOpenVars = buildHeaderDynamicCssVars(metrics, { forceSolid: true });
  assert.equal(menuOpenVars['--hdr-bg-alpha-light'], '0.97');
  assert.equal(menuOpenVars['--hdr-bg-alpha-dark'], '0.97');

  const solidVars = buildHeaderDynamicCssVars(metrics, { solidMode: true });
  assert.equal(solidVars['--hdr-bg-alpha-light'], '1');
  assert.equal(solidVars['--hdr-bg-alpha-dark'], '1');
  assert.equal(solidVars['--hdr-blur'], '0px');
});
