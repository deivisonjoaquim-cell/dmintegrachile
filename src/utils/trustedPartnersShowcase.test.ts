import assert from 'node:assert/strict';
import test from 'node:test';
import type { PartnerPublic } from '../types/domain';
import {
  buildPartnerValidationSeals,
  CURATED_TRUSTED_PARTNER_PROFILES,
  filterRecruitmentPartners,
  PARTNER_PORTRAIT_BY_SPECIALTY,
  REFERRAL_BRIDGE_PILLARS,
  resolvePartnerDisplayPhoto,
  resolvePartnerPortrait,
} from './trustedPartnersShowcase';

test('CURATED_TRUSTED_PARTNER_PROFILES provides 5 validated editorial profiles including HR with local portraits and transparent bridge copy', () => {
  assert.equal(CURATED_TRUSTED_PARTNER_PROFILES.length, 5);
  for (const profile of CURATED_TRUSTED_PARTNER_PROFILES) {
    assert.ok(profile.portraitUrl.startsWith('/src/assets/images/'), `Expected local asset for ${profile.id}`);
    assert.ok(profile.portraitUrl.endsWith('.jpg'), `Expected jpg asset for ${profile.id}`);
    assert.ok(profile.sealCodePt.includes('Selo Curadoria D&M'));
    assert.ok(profile.validationChecksPt.length >= 3);
    assert.equal(profile.summaryPt.toLowerCase().includes('moradia garantida'), false);
    assert.equal(profile.bridgeNotePt.toLowerCase().includes('sem fiador'), false);
  }
  const realEstate = CURATED_TRUSTED_PARTNER_PROFILES[0];
  assert.equal(realEstate.category, 'Imobiliária');
  assert.equal(realEstate.bridgeNotePt.toLowerCase().includes('moradia não é um serviço garantido'), false);
  assert.ok(realEstate.bridgeNotePt.toLowerCase().includes('ponte de indicação'));

  const hrProfile = CURATED_TRUSTED_PARTNER_PROFILES.find((p) => p.category === 'Recrutamento / RH');
  assert.ok(hrProfile, 'Expected curated HR profile');
  assert.equal(hrProfile.bridgeNotePt.toLowerCase().includes('emprego garantido'), false);
});

test('REFERRAL_BRIDGE_PILLARS covers exclusive immigration scope, independent complementary services, bridge model, and direct contracting', () => {
  assert.equal(REFERRAL_BRIDGE_PILLARS.length, 4);
  const combined = REFERRAL_BRIDGE_PILLARS.map((p) => `${p.titlePt} ${p.descPt}`).join(' ').toLowerCase();
  assert.ok(combined.includes('exclusivamente'));
  assert.ok(combined.includes('visto'));
  assert.ok(combined.includes('rut'));
  assert.equal(combined.includes('pdi'), false);
  assert.equal(combined.includes('moradia não é um serviço garantido'), false);
  assert.ok(combined.includes('serviços complementares independentes'));
  assert.ok(combined.includes('ponte de'));
});

test('resolvePartnerPortrait maps all partner categories including Recrutamento / RH to valid generated editorial portraits', () => {
  assert.equal(resolvePartnerPortrait('Imobiliária'), PARTNER_PORTRAIT_BY_SPECIALTY.imobiliaria);
  assert.equal(resolvePartnerPortrait('Recrutamento / RH'), PARTNER_PORTRAIT_BY_SPECIALTY.rh);
  assert.equal(resolvePartnerPortrait('Tradutor Juramentado'), PARTNER_PORTRAIT_BY_SPECIALTY.traducao);
  assert.equal(resolvePartnerPortrait('Cartório / Apostilamento'), PARTNER_PORTRAIT_BY_SPECIALTY.traducao);
  assert.equal(resolvePartnerPortrait('Contabilidade / Abertura Empresa'), PARTNER_PORTRAIT_BY_SPECIALTY.contabilidade);
  assert.equal(resolvePartnerPortrait('Escritório de Advocacia'), PARTNER_PORTRAIT_BY_SPECIALTY.advocacia);
});

test('resolvePartnerDisplayPhoto prioritizes professional photo over logo and studio fallback', () => {
  const pro = resolvePartnerDisplayPhoto({
    categoria: 'Recrutamento / RH',
    fotoProfissionalUrl: 'https://cdn.example.com/team-rh.jpg',
    logoUrl: 'https://cdn.example.com/logo.png',
  });
  assert.equal(pro.source, 'professional');
  assert.equal(pro.url, 'https://cdn.example.com/team-rh.jpg');

  const logoOnly = resolvePartnerDisplayPhoto({
    categoria: 'Recrutamento / RH',
    fotoProfissionalUrl: '',
    logoUrl: 'https://cdn.example.com/logo.png',
  });
  assert.equal(logoOnly.source, 'logo');

  const fallback = resolvePartnerDisplayPhoto({
    categoria: 'Recrutamento / RH',
  });
  assert.equal(fallback.source, 'fallback');
  assert.equal(fallback.url, PARTNER_PORTRAIT_BY_SPECIALTY.rh);
});

test('buildPartnerValidationSeals prioritizes team-managed selosValidacao and falls back to localized seals', () => {
  const customSeals = buildPartnerValidationSeals(
    {
      categoria: 'Recrutamento / RH',
      pais: 'Chile',
      avaliacao: 4.9,
      selosValidacao: ['Recrutamento & RH Validado', 'Atendimento em Português'],
    },
    'pt-BR',
  );
  assert.deepEqual(customSeals, ['Recrutamento & RH Validado', 'Atendimento em Português']);

  const ptSeals = buildPartnerValidationSeals(
    { categoria: 'Imobiliária', pais: 'Chile', avaliacao: 4.9 },
    'pt-BR',
  );
  assert.deepEqual(ptSeals, [
    'Selo Curadoria D&M',
    'Ponte de Indicação Direta',
    'Atuação Local no Chile',
  ]);

  const esSeals = buildPartnerValidationSeals(
    { categoria: 'Escritório de Advocacia', pais: 'Ambos', avaliacao: 5 },
    'es-CL',
  );
  assert.deepEqual(esSeals, [
    'Sello Curaduría D&M',
    'Puente de Indicación Directa',
    'Cobertura Brasil–Chile',
  ]);
});

test('filterRecruitmentPartners filters HR partners by search query and focus specialty', () => {
  const sample: PartnerPublic[] = [
    {
      id: 'hr1',
      nome: 'Andes Tech Talent',
      categoria: 'Recrutamento / RH',
      tipoParceiro: 'Recrutamento/RH',
      pais: 'Chile',
      cidadeRegiao: 'Las Condes, Santiago',
      whatsapp: '+56911112222',
      siteInstagram: 'https://andestechtalent.cl',
      descricaoPublica: 'Headhunting para tecnologia, engenharia e vagas remotas em espanhol e português.',
      selosValidacao: ['Recrutamento & RH Validado'],
      recomendadoAosClientes: true,
      avaliacao: 4.9,
      statusHomologacao: 'Ativo/Indicado',
    },
    {
      id: 'hr2',
      nome: 'Conecta CV Brasil-Chile',
      categoria: 'Recrutamento / RH',
      tipoParceiro: 'Recrutamento/RH',
      pais: 'Ambos',
      cidadeRegiao: 'São Paulo & Santiago',
      whatsapp: '+5511999998888',
      siteInstagram: '@conectacvchile',
      descricaoPublica: 'Revisão de currículo chileno, LinkedIn e preparo para entrevistas executivas.',
      recomendadoAosClientes: true,
      avaliacao: 5.0,
      statusHomologacao: 'Ativo/Indicado',
    },
    {
      id: 'im1',
      nome: 'Providencia Imóveis',
      categoria: 'Imobiliária',
      tipoParceiro: 'Imobiliário',
      pais: 'Chile',
      cidadeRegiao: 'Providencia',
      whatsapp: '+56922223333',
      siteInstagram: 'https://providenciaimoveis.cl',
      descricaoPublica: 'Locação residencial.',
      recomendadoAosClientes: true,
      avaliacao: 4.8,
      statusHomologacao: 'Ativo/Indicado',
    },
  ];

  assert.equal(filterRecruitmentPartners(sample, { search: '', focus: 'todos' }).length, 2);
  assert.deepEqual(
    filterRecruitmentPartners(sample, { search: '', focus: 'ti_remoto' }).map((p) => p.id),
    ['hr1'],
  );
  assert.deepEqual(
    filterRecruitmentPartners(sample, { search: 'linkedin', focus: 'curriculo' }).map((p) => p.id),
    ['hr2'],
  );
  assert.deepEqual(
    filterRecruitmentPartners(sample, { search: '', focus: 'binacional' }).map((p) => p.id),
    ['hr2'],
  );
});
