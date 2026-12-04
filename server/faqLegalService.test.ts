import test from 'node:test';
import assert from 'node:assert/strict';
import type { GenerateContentResponse } from '@google/genai';
import {
  answerFaqFromLegalBase,
  resolveLatestLegalBaseDate,
  sanitizeFaqLegalInput,
  validateAndGroundFaqResponse,
} from './faqLegalService.ts';

const SAMPLE_BODY = {
  question: 'Posso entrar como turista e pedir o Visto Mercosul dentro do Chile?',
  locale: 'pt-BR',
  ultimaRevisaoNormativa: '2026-10-15',
  legalSources: [
    {
      id: 'leg_mercosul',
      titulo: 'Acordo de Residência Mercosul para Brasileiros',
      tipo: 'Acordo Internacional',
      pais: 'Mercosul',
      numeroAno: 'Decreto Supremo N° 177/2022',
      orgaoEmissor: 'SERMIG / Ministerio del Interior',
      explicacaoCliente: 'O primeiro pedido deve ser protocolado fora do Chile pela plataforma do SERMIG.',
      statusVigencia: 'Vigente',
      ultimaVerificacao: '2026-11-01',
      linkOficial: 'https://serviciomigraciones.cl',
    },
    {
      id: 'leg_revogada',
      titulo: 'Norma Antiga Revogada',
      tipo: 'Lei',
      pais: 'Chile',
      numeroAno: 'DL 1094/1975',
      orgaoEmissor: 'Interior',
      resumoPortugues: 'Revogada pela Lei 21.325',
      statusVigencia: 'Revogada',
      ultimaVerificacao: '2024-01-10',
    },
  ],
  visaCategories: [
    {
      codigo: 'MERCOSUL',
      nomePortugues: 'Residência Temporal – Acordo Mercosul',
      nomeEspanhol: 'Residencia Temporal – Acuerdo Mercosur',
      permiteDentroChile: 'Não',
      vigenciaMeses: 24,
      levaDefinitiva: true,
      permiteTrabalhar: true,
      exigeRenda: false,
      ativo: true,
      ultimaVerificacao: '2026-11-05',
    },
  ],
};

test('sanitizeFaqLegalInput rejects short questions and filters out revoked legal sources', () => {
  const invalid = sanitizeFaqLegalInput({ ...SAMPLE_BODY, question: 'Oi' });
  assert.equal(invalid.ok, false);

  const valid = sanitizeFaqLegalInput(SAMPLE_BODY);
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.input.legalSources.length, 1);
    assert.equal(valid.input.legalSources[0].id, 'leg_mercosul');
    assert.equal(valid.input.visaCategories.length, 1);
    assert.equal(valid.input.visaCategories[0].codigo, 'MERCOSUL');
  }
});

test('validateAndGroundFaqResponse strips hallucinated source IDs and resolves latest verification date', () => {
  const sanitized = sanitizeFaqLegalInput(SAMPLE_BODY);
  assert.equal(sanitized.ok, true);
  if (!sanitized.ok) return;

  const grounded = validateAndGroundFaqResponse(
    {
      resposta: 'Pela norma vigente, o primeiro protocolo Mercosul é feito fora do Chile.',
      cobertura: 'coberto',
      citedSourceIds: ['leg_mercosul', 'invented_law_999'],
      citedVisaCodes: ['MERCOSUL', 'FAKE_VISA'],
      proximoPassoSugerido: 'diagnostico',
    },
    sanitized.input,
  );

  assert.ok(grounded);
  assert.equal(grounded.cobertura, 'coberto');
  assert.equal(grounded.normasCitadas.length, 1);
  assert.equal(grounded.normasCitadas[0].id, 'leg_mercosul');
  assert.equal(grounded.subcategoriasRelacionadas.length, 1);
  assert.match(grounded.subcategoriasRelacionadas[0], /^MERCOSUL —/);
  assert.equal(grounded.dataBaseLegal, '2026-11-05');
});

test('resolveLatestLegalBaseDate selects newest ISO date across norms and visas', () => {
  const latest = resolveLatestLegalBaseDate(
    [
      {
        id: 'a',
        titulo: 'A',
        tipo: 'Lei',
        pais: 'Chile',
        numeroAno: '1',
        orgaoEmissor: 'SERMIG',
        resumo: 'ok',
        statusVigencia: 'Vigente',
        ultimaVerificacao: '2026-09-01',
      },
    ],
    [],
    '2026-10-20',
  );
  assert.equal(latest, '2026-10-20');
});

test('answerFaqFromLegalBase returns structured grounded response using Gemini generateFn', async () => {
  const sanitized = sanitizeFaqLegalInput(SAMPLE_BODY);
  assert.equal(sanitized.ok, true);
  if (!sanitized.ok) return;

  const outcome = await answerFaqFromLegalBase({
    input: sanitized.input,
    model: 'gemini-4-hydrogen',
    generateFn: async ({ model }) => {
      assert.equal(model, 'gemini-4-hydrogen');
      return {
        text: JSON.stringify({
          resposta: 'Segundo o Decreto Supremo N° 177/2022, o pedido inicial deve ocorrer fora do Chile.',
          cobertura: 'coberto',
          citedSourceIds: ['leg_mercosul'],
          citedVisaCodes: ['MERCOSUL'],
          alertaImportante: 'Não embarque sem validar sua jurisdição.',
          proximoPassoSugerido: 'diagnostico',
        }),
      } as GenerateContentResponse;
    },
  });

  assert.equal(outcome.ok, true);
  if (outcome.ok) {
    assert.equal(outcome.data.modeloUsado, 'gemini-4-hydrogen');
    assert.equal(outcome.data.normasCitadas.length, 1);
    assert.equal(outcome.data.cobertura, 'coberto');
    assert.equal(outcome.data.proximoPassoSugerido, 'diagnostico');
  }
});

test('answerFaqFromLegalBase propagates missing_api_key without fabricating fake AI text', async () => {
  const sanitized = sanitizeFaqLegalInput(SAMPLE_BODY);
  assert.equal(sanitized.ok, true);
  if (!sanitized.ok) return;

  const outcome = await answerFaqFromLegalBase({
    input: sanitized.input,
    apiKey: '',
  });
  // Only asserts cleanly when env GEMINI_API_KEY is absent; if present in env, skip key error assertion
  if (!process.env.GEMINI_API_KEY && !process.env.GOOGLE_API_KEY && !process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    assert.equal(outcome.ok, false);
    if (!outcome.ok) {
      assert.equal(outcome.statusCode, 503);
      assert.equal(outcome.code, 'missing_api_key');
    }
  }
});

test('validateAndGroundFaqResponse unwraps envelopes and grounds snake_case / numeroAno / case-insensitive citations', () => {
  const sanitized = sanitizeFaqLegalInput(SAMPLE_BODY);
  assert.equal(sanitized.ok, true);
  if (!sanitized.ok) return;

  const grounded = validateAndGroundFaqResponse(
    {
      data: {
        resposta: 'O pedido inicial ocorre fora do Chile conforme Decreto Supremo N° 177/2022.',
        cobertura: 'coberto',
        cited_source_ids: ['Decreto Supremo N° 177/2022', 'nonexistent_source'],
        cited_visa_codes: ['mercosul'],
        alerta_importante: 'Valide sua documentação antes da viagem.',
        proximo_passo_sugerido: 'diagnostico',
      },
    },
    sanitized.input,
  );

  assert.ok(grounded);
  assert.equal(grounded.cobertura, 'coberto');
  assert.equal(grounded.normasCitadas.length, 1);
  assert.equal(grounded.normasCitadas[0].id, 'leg_mercosul');
  assert.equal(grounded.subcategoriasRelacionadas.length, 1);
  assert.match(grounded.subcategoriasRelacionadas[0], /^MERCOSUL —/);
  assert.equal(grounded.alertaImportante, 'Valide sua documentação antes da viagem.');
});

test('answerFaqFromLegalBase retries gemini-4 without thinkingConfig when receiving HTTP 400', async () => {
  const sanitized = sanitizeFaqLegalInput(SAMPLE_BODY);
  assert.equal(sanitized.ok, true);
  if (!sanitized.ok) return;

  const thinkingFlags: boolean[] = [];
  const outcome = await answerFaqFromLegalBase({
    input: sanitized.input,
    model: 'gemini-4-hydrogen',
    fallbackModel: 'gemini-3.1-flash-lite',
    generateFn: async ({ config }) => {
      const hasThinking = Boolean(config.thinkingConfig);
      thinkingFlags.push(hasThinking);
      if (hasThinking) {
        const err = new Error('400 INVALID_ARGUMENT: thinkingConfig unsupported') as Error & { status?: number };
        err.status = 400;
        throw err;
      }
      return {
        text: JSON.stringify({
          resposta: 'Pedido inicial fora do Chile.',
          cobertura: 'coberto',
          citedSourceIds: ['leg_mercosul'],
          citedVisaCodes: ['MERCOSUL'],
          proximoPassoSugerido: 'diagnostico',
        }),
      } as GenerateContentResponse;
    },
  });

  assert.equal(outcome.ok, true);
  assert.deepEqual(thinkingFlags, [true, false]);
  if (outcome.ok) {
    assert.equal(outcome.data.modeloUsado, 'gemini-4-hydrogen');
  }
});

test('answerFaqFromLegalBase applies Exponential Backoff retry on transient 500 before succeeding', async () => {
  const sanitized = sanitizeFaqLegalInput(SAMPLE_BODY);
  assert.equal(sanitized.ok, true);
  if (!sanitized.ok) return;

  const delays: number[] = [];
  let calls = 0;
  const outcome = await answerFaqFromLegalBase({
    input: sanitized.input,
    model: 'gemini-4-hydrogen',
    fallbackModel: 'gemini-3.1-flash-lite',
    maxAttemptsPerModel: 2,
    baseDelayMs: 400,
    rngFn: () => 0,
    sleepFn: async (ms) => {
      delays.push(ms);
    },
    generateFn: async () => {
      calls += 1;
      if (calls === 1) {
        const err = new Error('500 Internal Server Error') as Error & { status?: number };
        err.status = 500;
        throw err;
      }
      return {
        text: JSON.stringify({
          resposta: 'Pedido inicial deve ser protocolado fora do Chile.',
          cobertura: 'coberto',
          citedSourceIds: ['leg_mercosul'],
          citedVisaCodes: ['MERCOSUL'],
          proximoPassoSugerido: 'diagnostico',
        }),
      } as GenerateContentResponse;
    },
  });

  assert.equal(outcome.ok, true);
  assert.equal(calls, 2);
  assert.deepEqual(delays, [400]);
  if (outcome.ok) {
    assert.match(outcome.traceId, /^ai_/);
    assert.equal(outcome.usedFallbackModel, false);
  }
});

