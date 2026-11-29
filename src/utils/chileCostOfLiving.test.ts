import test from 'node:test';
import assert from 'node:assert/strict';
import {
  brlToClp,
  calculateCityCostEstimate,
  clpToBrl,
  compareChileCityCosts,
  DEFAULT_BRL_TO_CLP_RATE,
  deriveSimulatorDefaultsFromDiagnostic,
  sanitizePositiveRate,
} from './chileCostOfLiving';

test('clpToBrl and brlToClp convert consistently and reject invalid rates', () => {
  assert.equal(sanitizePositiveRate(-10), DEFAULT_BRL_TO_CLP_RATE);
  assert.equal(sanitizePositiveRate(180), 180);
  assert.equal(clpToBrl(180000, 180), 1000);
  assert.equal(brlToClp(1000, 180), 180000);
});

test('calculateCityCostEstimate reflects family size, housing profile, and arrival reserve', () => {
  const singleStudio = calculateCityCostEstimate('santiago_centro', {
    housingProfile: 'studio_compacto',
    lifestyleTier: 'equilibrado',
    adults: 1,
    dependentsCount: 0,
    exchangeRateBrlClp: 170,
  });

  const familyHouse = calculateCityCostEstimate('santiago_providencia_las_condes', {
    housingProfile: 'casa_familia',
    lifestyleTier: 'equilibrado',
    adults: 2,
    dependentsCount: 2,
    exchangeRateBrlClp: 170,
    monthlyIncomeBrl: 18000,
  });

  assert.ok(familyHouse.monthlyClpTotal > singleStudio.monthlyClpTotal);
  assert.equal(familyHouse.breakdown.find((b) => b.key === 'educacao')?.clp ? true : false, true);
  assert.equal(singleStudio.breakdown.find((b) => b.key === 'educacao')?.clp, 0);
  assert.equal(
    familyHouse.arrivalReserveClp,
    familyHouse.depositAndSetupClp + familyHouse.monthlyClpTotal * 3,
  );
  assert.ok(typeof familyHouse.incomeCoveragePercent === 'number' && familyHouse.incomeCoveragePercent > 0);
});

test('calculateCityCostEstimate honors categoryOverridesClp only for primary city', () => {
  const comparison = compareChileCityCosts({
    cityId: 'santiago_centro',
    compareCityId: 'concepcion',
    housingProfile: 'depto_1_2q',
    lifestyleTier: 'equilibrado',
    adults: 1,
    dependentsCount: 0,
    exchangeRateBrlClp: 175,
    categoryOverridesClp: { moradia: 700000 },
  });

  const primaryRent = comparison.primary.breakdown.find((b) => b.key === 'moradia');
  const compareRent = comparison.compare?.breakdown.find((b) => b.key === 'moradia');

  assert.equal(primaryRent?.clp, 700000);
  assert.equal(primaryRent?.overridden, true);
  assert.equal(compareRent?.overridden, false);
  assert.ok(comparison.compare !== null);
  assert.ok(comparison.monthlyDiffClp < 0);
});

test('deriveSimulatorDefaultsFromDiagnostic derives family and goal from lead answers and dependents', () => {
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
});
