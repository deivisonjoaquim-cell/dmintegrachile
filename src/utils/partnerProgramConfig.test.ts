import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HIGH_DEMAND_AREAS,
  resolveDemandAreaFromParam,
  resolvePartnerQueryIntent,
} from './partnerProgramConfig';

test('HIGH_DEMAND_AREAS defines 9 distinct partner verticals across 3 journey phases', () => {
  assert.equal(HIGH_DEMAND_AREAS.length, 9);
  const categories = new Set(HIGH_DEMAND_AREAS.map((a) => a.category));
  assert.equal(categories.size, 9);
  const phases = new Set(HIGH_DEMAND_AREAS.map((a) => a.journeyPhase));
  assert.deepEqual([...phases].sort(), [1, 2, 3]);
});

test('resolveDemandAreaFromParam matches exact and partial specialty names safely', () => {
  const hr = resolveDemandAreaFromParam('Recrutamento / RH');
  assert.equal(hr?.category, 'Recrutamento / RH');
  assert.equal(hr?.defaultPais, 'Chile');

  const realtor = resolveDemandAreaFromParam('imobiliária');
  assert.equal(realtor?.category, 'Imobiliária');

  assert.equal(resolveDemandAreaFromParam(''), null);
  assert.equal(resolveDemandAreaFromParam('inexistente'), null);
});

test('resolvePartnerQueryIntent redirects legacy seja-parceiro query to dedicated B2B route', () => {
  const intent = resolvePartnerQueryIntent('?secao=seja-parceiro&area=Imobili%C3%A1ria');
  assert.equal(intent.redirectToB2B, true);
  assert.equal(intent.targetArea, 'Imobiliária');
});

test('resolvePartnerQueryIntent maps client directory deep links cleanly', () => {
  const macroIntent = resolvePartnerQueryIntent('?macro=RH');
  assert.equal(macroIntent.redirectToB2B, false);
  assert.equal(macroIntent.initialTab, 'diretorio');
  assert.equal(macroIntent.macroGroup, 'RH');
  assert.equal(macroIntent.scrollTargetId, 'ecossistema-parceiros');

  const rhIntent = resolvePartnerQueryIntent('?secao=rh');
  assert.equal(rhIntent.redirectToB2B, false);
  assert.equal(rhIntent.initialTab, 'rh');

  const sinergyIntent = resolvePartnerQueryIntent('?secao=sinergia');
  assert.equal(sinergyIntent.redirectToB2B, false);
  assert.equal(sinergyIntent.initialTab, 'sinergia');

  const mapIntent = resolvePartnerQueryIntent('', '#mapa-parceiros');
  assert.equal(mapIntent.redirectToB2B, false);
  assert.equal(mapIntent.scrollTargetId, 'mapa-parceiros');
});
