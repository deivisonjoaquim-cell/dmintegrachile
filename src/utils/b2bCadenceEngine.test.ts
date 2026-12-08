import assert from 'node:assert/strict';
import test from 'node:test';
import type { B2BProspect, B2BTrackingSummaryResponse } from '../types/domain';
import {
  B2B_CADENCE_PRESETS,
  buildCampaignFromPreset,
  computeOpenRatePercentage,
  evaluateCampaignQueue,
  renderB2BCadenceTemplate,
  resolveCampaignLiveStats,
} from './b2bCadenceEngine';
import { MANDATORY_B2B_SIGNATURE } from './b2bProspection';

test('renderB2BCadenceTemplate interpolates named prospect and generic fallback with mandatory signature', () => {
  const named = renderB2BCadenceTemplate(
    {
      assuntoTemplate: 'Hola {{primeiro_nome}} · Alianza {{empresa}} en {{regiao}}',
      corpoTemplate: '{{saudacao}},\n\nContacto para {{nome}} sobre {{nicho}}.',
    },
    {
      empresa: 'Propiedades Villarrica SpA',
      responsavel: 'Camila Soto',
      regiao: 'Villarrica, La Araucanía',
      nicho: 'Corredoras de Propiedades',
      siteOuRede: 'https://propiedadesvillarrica.cl',
    },
  );

  assert.equal(
    named.subject,
    'Hola Camila · Alianza Propiedades Villarrica SpA en Villarrica, La Araucanía',
  );
  assert.match(named.body, /^Estimado\/a Camila Soto,/);
  assert.match(named.body, /Contacto para Camila Soto sobre Corredoras de Propiedades\./);
  assert.ok(named.body.endsWith(MANDATORY_B2B_SIGNATURE));

  const generic = renderB2BCadenceTemplate(
    {
      assuntoTemplate: 'Hola {{primeiro_nome}} · {{empresa}}',
      corpoTemplate: '{{saudacao}},\n\nAlianza para {{nome}}.',
    },
    {
      empresa: 'Andes Home Ltda',
      responsavel: 'Equipo Directivo',
      regiao: 'Puerto Varas',
      nicho: 'Imobiliária',
      siteOuRede: '',
    },
  );

  assert.equal(generic.subject, 'Hola equipo · Andes Home Ltda');
  assert.match(generic.body, /^Estimado equipo de Andes Home Ltda,/);
  assert.match(generic.body, /Alianza para equipo de Andes Home Ltda\./);
});

test('evaluateCampaignQueue classifies readyNow, scheduled, completed, and pausedByReply accurately', () => {
  const nowMs = Date.parse('2026-12-10T12:00:00Z');
  const campaign = buildCampaignFromPreset(
    B2B_CADENCE_PRESETS[0], // 3 steps: D+0, D+3, D+4
    'camp_test_1',
    'admin@dmintegrachile.com',
    '2026-12-01T10:00:00Z',
  );
  campaign.regiaoAlvo = 'Villarrica';

  const makeProspect = (overrides: Partial<B2BProspect>): B2BProspect => ({
    id: overrides.id || 'p1',
    empresa: overrides.empresa || 'Corredora Villarrica',
    responsavel: overrides.responsavel || 'Laura Gómez',
    regiao: overrides.regiao || 'Villarrica, La Araucanía',
    nicho: overrides.nicho || 'Corredoras de Propiedades',
    email: overrides.email || 'laura@villarrica.cl',
    siteOuRede: 'https://villarrica.cl',
    fonteVerificada: 'https://villarrica.cl',
    status: overrides.status || 'Pendente',
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
    ...overrides,
  });

  const prospects: B2BProspect[] = [
    // New prospect -> ready now for step 1 (D+0)
    makeProspect({ id: 'p_step1_ready', status: 'Pendente' }),
    // Step 1 sent 5 days ago -> ready now for step 2 (D+3)
    makeProspect({
      id: 'p_step2_ready',
      status: 'Enviado',
      campaignId: 'camp_test_1',
      cadenceStep: 1,
      enviadoEm: '2026-12-05T10:00:00Z',
    }),
    // Step 1 sent 1 day ago -> scheduled in 2 days for step 2 (D+3)
    makeProspect({
      id: 'p_step2_scheduled',
      status: 'Enviado',
      campaignId: 'camp_test_1',
      cadenceStep: 1,
      enviadoEm: '2026-12-09T12:00:00Z',
    }),
    // Completed all 3 steps
    makeProspect({
      id: 'p_completed',
      status: 'Enviado',
      campaignId: 'camp_test_1',
      cadenceStep: 3,
      enviadoEm: '2026-12-08T10:00:00Z',
    }),
    // Replied -> auto-paused
    makeProspect({
      id: 'p_replied',
      status: 'Respondeu',
      campaignId: 'camp_test_1',
      cadenceStep: 1,
      enviadoEm: '2026-12-05T10:00:00Z',
    }),
    // Different region -> excluded from campaign
    makeProspect({
      id: 'p_other_region',
      regiao: 'Santiago, Región Metropolitana',
      status: 'Pendente',
    }),
  ];

  const evaluation = evaluateCampaignQueue(campaign, prospects, nowMs);
  assert.equal(evaluation.matchedTotal, 5);
  assert.deepEqual(
    evaluation.readyNow.map((e) => [e.prospect.id, e.nextStep?.ordem]),
    [
      ['p_step1_ready', 1],
      ['p_step2_ready', 2],
    ],
  );
  assert.equal(evaluation.scheduled.length, 1);
  assert.equal(evaluation.scheduled[0].prospect.id, 'p_step2_scheduled');
  assert.equal(evaluation.scheduled[0].daysRemaining, 2);
  assert.equal(evaluation.completed.length, 1);
  assert.equal(evaluation.completed[0].prospect.id, 'p_completed');
  assert.equal(evaluation.pausedByReply.length, 1);
  assert.equal(evaluation.pausedByReply[0].prospect.id, 'p_replied');
});

test('computeOpenRatePercentage and resolveCampaignLiveStats calculate live campaign open rates safely', () => {
  assert.equal(computeOpenRatePercentage(0, 0), 0);
  assert.equal(computeOpenRatePercentage(3, 8), 37.5);
  assert.equal(computeOpenRatePercentage(12, 10), 100);

  const campaign = buildCampaignFromPreset(
    B2B_CADENCE_PRESETS[0],
    'camp_live',
    'admin@dmintegrachile.com',
  );
  const trackingSummary: B2BTrackingSummaryResponse = {
    ok: true,
    totals: { sentCount: 4, uniqueOpens: 3, totalOpens: 5, openRatePct: 75 },
    campaigns: {
      camp_live: {
        campaignId: 'camp_live',
        campaignName: campaign.nome,
        sentCount: 4,
        uniqueOpens: 3,
        totalOpens: 5,
        openRatePct: 75,
        byStep: [
          { stepOrder: 1, stepTitle: 'Etapa 1', sentCount: 4, uniqueOpens: 3, totalOpens: 5, openRatePct: 75 },
        ],
      },
    },
    recentDeliveries: [],
  };

  const live = resolveCampaignLiveStats(campaign, trackingSummary);
  assert.equal(live.sentCount, 4);
  assert.equal(live.uniqueOpens, 3);
  assert.equal(live.totalOpens, 5);
  assert.equal(live.openRatePct, 75);
});
