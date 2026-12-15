import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildAnchoredFallbackHistory,
  computeExchangeHistoryStats,
  getDaysForHistoryRange,
  normalizeExchangeHistoryRange,
  parseAwesomeApiDailyHistory,
} from './exchangeRateHistory';

test('normalizeExchangeHistoryRange and getDaysForHistoryRange enforce valid periods', () => {
  assert.equal(normalizeExchangeHistoryRange('7d'), '7d');
  assert.equal(normalizeExchangeHistoryRange('90D'), '90d');
  assert.equal(normalizeExchangeHistoryRange('1y'), '1y');
  assert.equal(normalizeExchangeHistoryRange('invalid'), '30d');
  assert.equal(getDaysForHistoryRange('7d'), 7);
  assert.equal(getDaysForHistoryRange('30d'), 30);
  assert.equal(getDaysForHistoryRange('90d'), 90);
  assert.equal(getDaysForHistoryRange('1y'), 365);
});

test('parseAwesomeApiDailyHistory parses, validates, deduplicates, and sorts chronologically', () => {
  const sample = [
    { bid: '182.40', ask: '182.60', timestamp: '1765670400' }, // newer
    { bid: '178.10', ask: '178.30', timestamp: '1765497600' }, // older
    { bid: '180.00', ask: '180.20', timestamp: '1765584000' }, // middle
    { bid: '180.50', ask: '180.50', timestamp: '1765584000' }, // duplicate date
    { bid: '9999', ask: '9999', timestamp: '1765411200' }, // out of valid range
  ];

  const points = parseAwesomeApiDailyHistory(sample, '30d');
  assert.equal(points.length, 3);
  assert.ok(points[0].date < points[1].date);
  assert.ok(points[1].date < points[2].date);
  assert.equal(points[0].brlToClp, 178.2);
  assert.equal(points[2].brlToClp, 182.5);
  assert.equal(points[2].clp1000ToBrl, Number((1000 / 182.5).toFixed(2)));
});

test('buildAnchoredFallbackHistory anchors the final point strictly to live BRL/CLP rate', () => {
  const fixedNow = Date.parse('2026-12-15T12:00:00Z');
  const payload = buildAnchoredFallbackHistory(178.78, '30d', fixedNow);

  assert.equal(payload.isLive, false);
  assert.equal(payload.range, '30d');
  assert.equal(payload.points.length, 30);
  assert.equal(payload.points[payload.points.length - 1].brlToClp, 178.78);
  assert.equal(payload.points[payload.points.length - 1].date, '2026-12-15');
  for (let i = 1; i < payload.points.length; i++) {
    assert.ok(payload.points[i].date >= payload.points[i - 1].date);
  }
});

test('computeExchangeHistoryStats computes min, max, avg, variation, and best day for both modes', () => {
  const points = [
    { date: '2026-12-01', label: '01/12', fullDate: '01/12/2026', brlToClp: 175.0, clp1000ToBrl: 5.71 },
    { date: '2026-12-05', label: '05/12', fullDate: '05/12/2026', brlToClp: 185.0, clp1000ToBrl: 5.41 },
    { date: '2026-12-10', label: '10/12', fullDate: '10/12/2026', brlToClp: 180.0, clp1000ToBrl: 5.56 },
  ];

  const brlClpStats = computeExchangeHistoryStats(points, 'brl_to_clp');
  assert.equal(brlClpStats.start, 175);
  assert.equal(brlClpStats.current, 180);
  assert.equal(brlClpStats.min, 175);
  assert.equal(brlClpStats.max, 185);
  assert.equal(brlClpStats.avg, 180);
  assert.equal(brlClpStats.changeAbs, 5);
  assert.equal(brlClpStats.changePct, 2.86);
  assert.equal(brlClpStats.bestDateLabel, '05/12/2026');

  const clpBrlStats = computeExchangeHistoryStats(points, 'clp1000_to_brl');
  assert.equal(clpBrlStats.min, 5.41);
  assert.equal(clpBrlStats.max, 5.71);
  assert.equal(clpBrlStats.bestDateLabel, '05/12/2026');
});
