import test from 'node:test';
import assert from 'node:assert/strict';
import {
  brlToClp,
  buildAnnualSeasonalProjection,
  calculateCityCostEstimate,
  CHILE_CITY_PROFILES,
  clpToBrl,
  clpToUf,
  compareChileCityCosts,
  DEFAULT_BRL_TO_CLP_RATE,
  DEFAULT_UF_CLP_RATE,
  deriveSimulatorDefaultsFromDiagnostic,
  rankAllChileCitiesForProfile,
  sanitizePositiveRate,
} from './chileCostOfLiving';

test('exposes 27 distinct Chilean localities across all 16 official regions with realistic rent tiers', () => {
  assert.equal(CHILE_CITY_PROFILES.length, 27);
  const uniqueIds = new Set(CHILE_CITY_PROFILES.map((c) => c.id));
  assert.equal(uniqueIds.size, 27);

  const uniqueRegions = new Set(CHILE_CITY_PROFILES.map((c) => c.region));
  assert.equal(uniqueRegions.size, 16, 'Must cover all 16 official administrative regions of Chile');

  for (const requiredId of ['osorno', 'arica', 'copiapo', 'chillan', 'los_angeles', 'puerto_montt', 'castro_chiloe', 'coyhaique', 'puerto_natales'] as const) {
    assert.ok(uniqueIds.has(requiredId), `Missing expected Chilean city: ${requiredId}`);
  }

  for (const city of CHILE_CITY_PROFILES) {
    assert.ok(city.rentByHousingClp.coliving_quarto < city.rentByHousingClp.studio_compacto);
    assert.ok(city.rentByHousingClp.studio_compacto < city.rentByHousingClp.depto_1_2q);
    assert.ok(city.rentByHousingClp.depto_1_2q < city.rentByHousingClp.casa_familia);
    assert.ok(city.localInsights.length >= 2);
  }
});

test('clpToBrl, brlToClp and clpToUf convert consistently and reject invalid rates', () => {
  assert.equal(sanitizePositiveRate(-10), DEFAULT_BRL_TO_CLP_RATE);
  assert.equal(sanitizePositiveRate(185), 185);
  assert.equal(clpToBrl(185000, 185), 1000);
  assert.equal(brlToClp(1000, 185), 185000);
  assert.equal(clpToUf(DEFAULT_UF_CLP_RATE, DEFAULT_UF_CLP_RATE), 1);
});

test('models Chilean reality: Las Condes > Providencia > Ñuñoa > Santiago Centro, and winter heating peaks in Southern Chile', () => {
  const base = {
    housingProfile: 'depto_1_2q' as const,
    lifestyleTier: 'equilibrado' as const,
    healthPlan: 'isapre' as const,
    mobilityMode: 'transporte_publico' as const,
    seasonMode: 'media_anual' as const,
    adults: 2,
    dependentsCount: 0,
    exchangeRateBrlClp: 185,
  };

  const centro = calculateCityCostEstimate('santiago_centro', base);
  const nunoa = calculateCityCostEstimate('santiago_nunoa', base);
  const providencia = calculateCityCostEstimate('santiago_providencia', base);
  const lasCondes = calculateCityCostEstimate('santiago_providencia_las_condes', base);

  assert.ok(centro.monthlyClpTotal < nunoa.monthlyClpTotal);
  assert.ok(nunoa.monthlyClpTotal < providencia.monthlyClpTotal);
  assert.ok(providencia.monthlyClpTotal < lasCondes.monthlyClpTotal);

  // Winter heating should add significantly more in Puerto Varas than in Iquique
  const pvSummer = calculateCityCostEstimate('puerto_varas', { ...base, seasonMode: 'verao' });
  const pvWinter = calculateCityCostEstimate('puerto_varas', { ...base, seasonMode: 'inverno' });
  const iqqWinter = calculateCityCostEstimate('iquique', { ...base, seasonMode: 'inverno' });

  assert.ok(pvWinter.heatingIncludedClp - pvSummer.heatingIncludedClp >= 120000);
  assert.ok(pvWinter.heatingIncludedClp > iqqWinter.heatingIncludedClp * 5);

  // Punta Arenas subsidized gas keeps heating well below Puerto Varas despite being further south
  const paWinter = calculateCityCostEstimate('punta_arenas', { ...base, seasonMode: 'inverno' });
  assert.ok(paWinter.heatingIncludedClp < pvWinter.heatingIncludedClp);

  // Osorno should be meaningfully more affordable than neighboring Puerto Varas
  const osornoEst = calculateCityCostEstimate('osorno', base);
  const puertoVarasEst = calculateCityCostEstimate('puerto_varas', base);
  assert.ok(osornoEst.monthlyClpTotal < puertoVarasEst.monthlyClpTotal);
});

test('health plan, mobility mode, education tier, and 3x rental income rule respond accurately', () => {
  const base = {
    housingProfile: 'casa_familia' as const,
    lifestyleTier: 'equilibrado' as const,
    adults: 2,
    dependentsCount: 2,
    exchangeRateBrlClp: 185,
    monthlyIncomeBrl: 18000,
  };

  const fonasaPublic = calculateCityCostEstimate('santiago_nunoa', {
    ...base,
    healthPlan: 'fonasa',
    mobilityMode: 'transporte_publico',
    educationTier: 'publica_gratuita',
  });

  const isapreCarPrivate = calculateCityCostEstimate('santiago_nunoa', {
    ...base,
    healthPlan: 'isapre',
    mobilityMode: 'carro_proprio',
    educationTier: 'particular_pagada',
  });

  assert.ok(isapreCarPrivate.monthlyClpTotal > fonasaPublic.monthlyClpTotal + 800000);
  assert.equal(isapreCarPrivate.requiredMonthlyIncomeRentRuleClp, isapreCarPrivate.rentClp * 3);
  assert.equal(
    isapreCarPrivate.arrivalReserveClp,
    isapreCarPrivate.depositAndSetupClp + isapreCarPrivate.monthlyClpTotal * 3,
  );
  assert.equal(typeof isapreCarPrivate.meetsRentIncomeRule, 'boolean');

  // Without local guarantor doubles guarantee deposit from 1 to 2 months
  const withGuarantor = calculateCityCostEstimate('santiago_nunoa', {
    ...base,
    withoutLocalGuarantor: false,
  });
  const withoutGuarantor = calculateCityCostEstimate('santiago_nunoa', {
    ...base,
    withoutLocalGuarantor: true,
  });
  assert.equal(withoutGuarantor.arrival.guaranteeMonths, 2);
  assert.equal(
    withoutGuarantor.arrival.guaranteeDepositClp - withGuarantor.arrival.guaranteeDepositClp,
    withGuarantor.rentClp,
  );
});

test('compareChileCityCosts honors categoryOverridesClp only for primary city and computes annual diff', () => {
  const comparison = compareChileCityCosts({
    cityId: 'santiago_providencia',
    compareCityId: 'concepcion',
    housingProfile: 'depto_1_2q',
    lifestyleTier: 'equilibrado',
    adults: 1,
    dependentsCount: 0,
    exchangeRateBrlClp: 185,
    categoryOverridesClp: { moradia: 950000 },
  });

  const primaryRent = comparison.primary.breakdown.find((b) => b.key === 'moradia');
  const compareRent = comparison.compare?.breakdown.find((b) => b.key === 'moradia');

  assert.equal(primaryRent?.clp, 950000);
  assert.equal(primaryRent?.overridden, true);
  assert.equal(compareRent?.overridden, false);
  assert.ok(comparison.compare !== null);
  assert.ok(comparison.monthlyDiffClp < 0);
  assert.equal(comparison.annualDiffClp, comparison.monthlyDiffClp * 12);
});

test('buildAnnualSeasonalProjection returns 12 months with winter peak and rankAllChileCitiesForProfile sorts ascending', () => {
  const projection = buildAnnualSeasonalProjection({
    cityId: 'valdivia',
    compareCityId: 'la_serena',
    housingProfile: 'depto_1_2q',
    lifestyleTier: 'equilibrado',
    adults: 2,
    dependentsCount: 0,
    exchangeRateBrlClp: 185,
  });

  assert.equal(projection.length, 12);
  const jan = projection[0];
  const jul = projection[6];
  assert.ok(jul.primaryClp > jan.primaryClp + 100000);
  assert.ok(typeof jul.compareClp === 'number');

  const ranking = rankAllChileCitiesForProfile({
    cityId: 'santiago_nunoa',
    housingProfile: 'depto_1_2q',
    lifestyleTier: 'equilibrado',
    adults: 2,
    dependentsCount: 0,
    exchangeRateBrlClp: 185,
  });

  assert.equal(ranking.length, 27);
  for (let i = 1; i < ranking.length; i++) {
    assert.ok(ranking[i].monthlyClpTotal >= ranking[i - 1].monthlyClpTotal);
  }
  assert.equal(ranking[0].rank, 1);
  assert.equal(ranking[ranking.length - 1].city.id, 'santiago_providencia_las_condes');
});

test('deriveSimulatorDefaultsFromDiagnostic derives family, realistic drivers and goal from lead answers', () => {
  const derived = deriveSimulatorDefaultsFromDiagnostic({
    lead: {
      id: 'lead_1',
      nome: 'Mariana',
      whatsapp: '+5511999999999',
      email: 'mariana@example.com',
      cidadeUf: 'São Paulo/SP',
      origem: 'Site',
      interesse: 'Residência',
      statusFunil: 'Novo',
      prioridade: 'Alta',
      lgpdAceito: true,
      lgpdVersao: '2025.1',
      lgpdData: '2026-01-10T10:00:00Z',
      createdAt: '2026-01-10T10:00:00Z',
      respostasTriagem: {
        nome: 'Mariana',
        whatsapp: '+5511999999999',
        email: 'mariana@example.com',
        cidadeUf: 'São Paulo/SP',
        origem: 'Site',
        localizacao: 'No Brasil',
        nacionalidadeBrasileira: true,
        possuiSegundaNacionalidade: false,
        passaporteValidadeMeses: 24,
        vinculoFamiliarChile: false,
        vinculoFormalizado: null,
        composicaoFamiliar: 'familia_com_filhos',
        objetivo: 'trabalho_formal',
        possuiOfertaTrabalhoFormal: true,
        possuiMatriculaReconhecida: null,
        possuiRendaPassiva: null,
        possuiCapitalComprovadoOrigem: null,
        titularTemResidenciaChile: null,
        overstay: false,
        ordenAbandono: false,
        rejeicaoAnterior: false,
        antecedentesCriminais: false,
        familiaAcompanhante: true,
        quantidadeDependentes: 2,
        prazoPretendido: '1 a 3 meses',
        documentosJaPossui: [],
        lgpdAceito: true,
        lgpdVersao: '2025.1',
      },
    },
    empresa: { taxaCambioBrlClp: 185 },
  });

  assert.equal(derived.diagnosticBased, true);
  assert.equal(derived.cityId, 'santiago_providencia_las_condes');
  assert.equal(derived.housingProfile, 'casa_familia');
  assert.equal(derived.adults, 2);
  assert.equal(derived.dependentsCount, 1);
  assert.equal(derived.exchangeRateBrlClp, 185);
  assert.equal(derived.healthPlan, 'isapre');
});
