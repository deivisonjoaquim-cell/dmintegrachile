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

test('resolvePartnerQueryIntent opens candidatura tab for seja-parceiro query, aba=candidatura, or defaultMainTab', () => {
  const legacyIntent = resolvePartnerQueryIntent('?secao=seja-parceiro&area=Imobili%C3%A1ria');
  assert.equal(legacyIntent.mainTab, 'candidatura');
  assert.equal(legacyIntent.targetArea, 'Imobiliária');
  assert.equal(legacyIntent.scrollTargetId, 'seja-parceiro-form');

  const tabIntent = resolvePartnerQueryIntent('?aba=candidatura');
  assert.equal(tabIntent.mainTab, 'candidatura');
  assert.equal(tabIntent.targetArea, null);

  const routeDefaultIntent = resolvePartnerQueryIntent('', '', 'candidatura');
  assert.equal(routeDefaultIntent.mainTab, 'candidatura');
});

test('resolvePartnerQueryIntent maps credenciados sub-views and filters cleanly', () => {
  const defaultIntent = resolvePartnerQueryIntent('');
  assert.equal(defaultIntent.mainTab, 'credenciados');
  assert.equal(defaultIntent.subTab, 'diretorio');

  const macroIntent = resolvePartnerQueryIntent('?macro=RH');
  assert.equal(macroIntent.mainTab, 'credenciados');
  assert.equal(macroIntent.subTab, 'diretorio');
  assert.equal(macroIntent.macroGroup, 'RH');
  assert.equal(macroIntent.scrollTargetId, 'parceiros-conteudo');

  const rhIntent = resolvePartnerQueryIntent('?secao=rh');
  assert.equal(rhIntent.mainTab, 'credenciados');
  assert.equal(rhIntent.subTab, 'rh');

  const sinergyIntent = resolvePartnerQueryIntent('?secao=sinergia');
  assert.equal(sinergyIntent.mainTab, 'credenciados');
  assert.equal(sinergyIntent.subTab, 'sinergia');

  const mapIntent = resolvePartnerQueryIntent('', '#mapa-parceiros');
  assert.equal(mapIntent.mainTab, 'credenciados');
  assert.equal(mapIntent.partnerId, null);
  assert.equal(mapIntent.scrollTargetId, 'mapa-parceiros');

  const partnerDeepLink = resolvePartnerQueryIntent('?parceiro=%20part_andes_01%20');
  assert.equal(partnerDeepLink.mainTab, 'credenciados');
  assert.equal(partnerDeepLink.subTab, 'diretorio');
  assert.equal(partnerDeepLink.partnerId, 'part_andes_01');
  assert.equal(partnerDeepLink.macroGroup, null);
  assert.equal(partnerDeepLink.scrollTargetId, 'parceiros-conteudo');

  const blankPartnerLink = resolvePartnerQueryIntent('?parceiro=%20%20');
  assert.equal(blankPartnerLink.partnerId, null);
});
