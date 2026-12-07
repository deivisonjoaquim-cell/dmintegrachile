import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildPartnerPublicShareUrl,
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
  assert.equal(legacyIntent.directoryView, 'lista');

  const tabIntent = resolvePartnerQueryIntent('?aba=candidatura');
  assert.equal(tabIntent.mainTab, 'candidatura');
  assert.equal(tabIntent.targetArea, null);

  const routeDefaultIntent = resolvePartnerQueryIntent('', '', 'candidatura');
  assert.equal(routeDefaultIntent.mainTab, 'candidatura');
});

test('resolvePartnerQueryIntent maps credenciados sub-views, map view, and filters cleanly', () => {
  const defaultIntent = resolvePartnerQueryIntent('');
  assert.equal(defaultIntent.mainTab, 'credenciados');
  assert.equal(defaultIntent.subTab, 'diretorio');
  assert.equal(defaultIntent.directoryView, 'lista');

  const macroIntent = resolvePartnerQueryIntent('?macro=RH');
  assert.equal(macroIntent.mainTab, 'credenciados');
  assert.equal(macroIntent.subTab, 'diretorio');
  assert.equal(macroIntent.directoryView, 'lista');
  assert.equal(macroIntent.macroGroup, 'RH');
  assert.equal(macroIntent.scrollTargetId, 'parceiros-conteudo');

  const rhIntent = resolvePartnerQueryIntent('?secao=rh');
  assert.equal(rhIntent.mainTab, 'credenciados');
  assert.equal(rhIntent.subTab, 'rh');
  assert.equal(rhIntent.directoryView, 'lista');

  const sinergyIntent = resolvePartnerQueryIntent('?secao=sinergia');
  assert.equal(sinergyIntent.mainTab, 'credenciados');
  assert.equal(sinergyIntent.subTab, 'sinergia');

  const mapHashIntent = resolvePartnerQueryIntent('', '#mapa-parceiros');
  assert.equal(mapHashIntent.mainTab, 'credenciados');
  assert.equal(mapHashIntent.directoryView, 'mapa');
  assert.equal(mapHashIntent.partnerId, null);
  assert.equal(mapHashIntent.scrollTargetId, 'mapa-parceiros');

  const mapQueryIntent = resolvePartnerQueryIntent('?secao=mapa');
  assert.equal(mapQueryIntent.mainTab, 'credenciados');
  assert.equal(mapQueryIntent.subTab, 'diretorio');
  assert.equal(mapQueryIntent.directoryView, 'mapa');
  assert.equal(mapQueryIntent.scrollTargetId, 'mapa-parceiros');

  const partnerDeepLink = resolvePartnerQueryIntent('?parceiro=%20part_andes_01%20');
  assert.equal(partnerDeepLink.mainTab, 'credenciados');
  assert.equal(partnerDeepLink.subTab, 'diretorio');
  assert.equal(partnerDeepLink.directoryView, 'lista');
  assert.equal(partnerDeepLink.partnerId, 'part_andes_01');
  assert.equal(partnerDeepLink.macroGroup, null);
  assert.equal(partnerDeepLink.scrollTargetId, 'parceiros-conteudo');

  const blankPartnerLink = resolvePartnerQueryIntent('?parceiro=%20%20');
  assert.equal(blankPartnerLink.partnerId, null);
});

test('buildPartnerPublicShareUrl normalizes trailing slashes and encodes partner ids cleanly', () => {
  assert.equal(
    buildPartnerPublicShareUrl('https://dmintegrachile.vercel.app/', 'part 1'),
    'https://dmintegrachile.vercel.app/parceiros?parceiro=part%201',
  );
  assert.equal(
    buildPartnerPublicShareUrl('https://dmintegrachile.vercel.app///', 'part_andes_01'),
    'https://dmintegrachile.vercel.app/parceiros?parceiro=part_andes_01',
  );
  assert.equal(
    buildPartnerPublicShareUrl('', 'part_01'),
    '/parceiros?parceiro=part_01',
  );
});
