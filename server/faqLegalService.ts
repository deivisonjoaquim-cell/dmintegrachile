import { GoogleGenAI, ThinkingLevel, Type, type GenerateContentResponse } from '@google/genai';
import {
  classifyGeminiError,
  DEFAULT_GEMINI_FALLBACK_MODEL,
  DEFAULT_GEMINI_PRIMARY_MODEL,
  extractAndValidateJson,
  normalizeGeminiApiKey,
  resolveGeminiApiKeyFromEnv,
  resolveGeminiModelFromEnv,
} from './geminiWrapper.ts';
import {
  computeExponentialBackoffMs,
  createAiTraceId,
  logAiLifecycleEvent,
  recordAiCallOutcome,
  redactSensitiveAiText,
} from './aiTelemetryAndRetry.ts';

export type FaqCoverageLevel = 'coberto' | 'parcial' | 'fora_da_base';
export type FaqNextStepAction = 'diagnostico' | 'atendimento' | 'leitura';

export interface FaqLegalSourceInput {
  id: string;
  titulo: string;
  tipo: string;
  pais: string;
  numeroAno: string;
  orgaoEmissor: string;
  artigos?: string;
  resumo: string;
  versao?: string;
  statusVigencia: string;
  ultimaVerificacao?: string;
  linkOficial?: string;
}

export interface FaqVisaCategoryInput {
  codigo: string;
  nomePortugues: string;
  nomeEspanhol: string;
  permiteDentroChile: string;
  vigenciaMeses: number;
  levaDefinitiva: boolean;
  permiteTrabalhar: boolean;
  exigeRenda: boolean;
  ultimaVerificacao?: string;
}

export interface FaqCitedNorm {
  id: string;
  titulo: string;
  numeroAno: string;
  orgaoEmissor: string;
  ultimaVerificacao: string;
  statusVigencia: string;
  linkOficial?: string;
}

export interface FaqLegalAnswerResult {
  resposta: string;
  cobertura: FaqCoverageLevel;
  normasCitadas: FaqCitedNorm[];
  subcategoriasRelacionadas: string[];
  alertaImportante?: string;
  proximoPassoSugerido: FaqNextStepAction;
  dataBaseLegal: string;
  modeloUsado: string;
  respondidoEm: string;
  traceId?: string;
}

export interface SanitizedFaqInput {
  question: string;
  locale: 'pt-BR' | 'es-CL';
  legalSources: FaqLegalSourceInput[];
  visaCategories: FaqVisaCategoryInput[];
  ultimaRevisaoNormativa?: string;
}

export interface AnswerFaqOptions {
  input: SanitizedFaqInput;
  apiKey?: string;
  model?: string;
  fallbackModel?: string;
  timeoutMs?: number;
  maxAttemptsPerModel?: number;
  baseDelayMs?: number;
  sleepFn?: (ms: number) => Promise<void>;
  rngFn?: () => number;
  recordTelemetry?: boolean;
  generateFn?: (args: {
    model: string;
    contents: string;
    config: Record<string, unknown>;
  }) => Promise<GenerateContentResponse>;
}

export interface AnswerFaqOutcome {
  ok: true;
  data: FaqLegalAnswerResult;
  traceId: string;
  usedFallbackModel: boolean;
}

export interface AnswerFaqError {
  ok: false;
  statusCode: number;
  error: string;
  code: string;
  traceId: string;
}

export function sanitizeFaqLegalInput(body: Record<string, unknown>): {
  ok: true;
  input: SanitizedFaqInput;
} | {
  ok: false;
  error: string;
} {
  const locale: 'pt-BR' | 'es-CL' = body.locale === 'es-CL' ? 'es-CL' : 'pt-BR';
  const rawQuestion = typeof body.question === 'string' ? body.question.trim().replace(/\s+/g, ' ') : '';
  if (rawQuestion.length < 4) {
    return {
      ok: false,
      error:
        locale === 'es-CL'
          ? 'Escribe una pregunta de al menos 4 caracteres para consultar la Base Legal.'
          : 'Digite uma dúvida com pelo menos 4 caracteres para consultar a Base Legal.',
    };
  }
  const question = rawQuestion.slice(0, 420);

  const rawSources = Array.isArray(body.legalSources) ? body.legalSources : [];
  const seenSourceIds = new Set<string>();
  const legalSources: FaqLegalSourceInput[] = [];

  for (const item of rawSources.slice(0, 32)) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const id = typeof rec.id === 'string' ? rec.id.trim().slice(0, 128) : '';
    const titulo = typeof rec.titulo === 'string' ? rec.titulo.trim().slice(0, 260) : '';
    if (!id || !titulo || seenSourceIds.has(id)) continue;
    seenSourceIds.add(id);

    const statusVigencia = typeof rec.statusVigencia === 'string' ? rec.statusVigencia.trim().slice(0, 40) : 'Vigente';
    // Skip revoked rules unless explicitly needed, keeping active/verified legal sources
    if (statusVigencia === 'Revogada') continue;

    const resumoRaw =
      (typeof rec.explicacaoCliente === 'string' && rec.explicacaoCliente.trim()) ||
      (typeof rec.resumoPortugues === 'string' && rec.resumoPortugues.trim()) ||
      (typeof rec.resumo === 'string' && rec.resumo.trim()) ||
      '';

    legalSources.push({
      id,
      titulo,
      tipo: typeof rec.tipo === 'string' ? rec.tipo.trim().slice(0, 60) : 'Norma',
      pais: typeof rec.pais === 'string' ? rec.pais.trim().slice(0, 40) : 'Chile',
      numeroAno: typeof rec.numeroAno === 'string' ? rec.numeroAno.trim().slice(0, 100) : '',
      orgaoEmissor: typeof rec.orgaoEmissor === 'string' ? rec.orgaoEmissor.trim().slice(0, 160) : 'SERMIG',
      artigos: typeof rec.artigos === 'string' ? rec.artigos.trim().slice(0, 260) : undefined,
      resumo: resumoRaw.slice(0, 900),
      versao: typeof rec.versao === 'string' ? rec.versao.trim().slice(0, 40) : undefined,
      statusVigencia,
      ultimaVerificacao:
        typeof rec.ultimaVerificacao === 'string' ? rec.ultimaVerificacao.trim().slice(0, 40) : undefined,
      linkOficial: typeof rec.linkOficial === 'string' ? rec.linkOficial.trim().slice(0, 400) : undefined,
    });
  }

  const rawVisas = Array.isArray(body.visaCategories) ? body.visaCategories : [];
  const seenVisaCodes = new Set<string>();
  const visaCategories: FaqVisaCategoryInput[] = [];

  for (const item of rawVisas.slice(0, 24)) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    if (rec.ativo === false) continue;
    const codigo = typeof rec.codigo === 'string' ? rec.codigo.trim().slice(0, 24) : '';
    const nomePortugues = typeof rec.nomePortugues === 'string' ? rec.nomePortugues.trim().slice(0, 180) : '';
    if (!codigo || !nomePortugues || seenVisaCodes.has(codigo)) continue;
    seenVisaCodes.add(codigo);

    visaCategories.push({
      codigo,
      nomePortugues,
      nomeEspanhol: typeof rec.nomeEspanhol === 'string' ? rec.nomeEspanhol.trim().slice(0, 180) : nomePortugues,
      permiteDentroChile:
        typeof rec.permiteDentroChile === 'string' ? rec.permiteDentroChile.trim().slice(0, 30) : 'Condicional',
      vigenciaMeses:
        typeof rec.vigenciaMeses === 'number' && Number.isFinite(rec.vigenciaMeses) ? rec.vigenciaMeses : 24,
      levaDefinitiva: Boolean(rec.levaDefinitiva),
      permiteTrabalhar: Boolean(rec.permiteTrabalhar),
      exigeRenda: Boolean(rec.exigeRenda),
      ultimaVerificacao:
        typeof rec.ultimaVerificacao === 'string' ? rec.ultimaVerificacao.trim().slice(0, 40) : undefined,
    });
  }

  if (legalSources.length === 0 && visaCategories.length === 0) {
    return {
      ok: false,
      error:
        locale === 'es-CL'
          ? 'La Base Legal interna aún no está cargada para responder consultas.'
          : 'A Base Legal interna ainda não está carregada para responder dúvidas.',
    };
  }

  const ultimaRevisaoNormativa =
    typeof body.ultimaRevisaoNormativa === 'string'
      ? body.ultimaRevisaoNormativa.trim().slice(0, 40)
      : undefined;

  return {
    ok: true,
    input: {
      question,
      locale,
      legalSources,
      visaCategories,
      ultimaRevisaoNormativa,
    },
  };
}

export function buildFaqLegalSchema(): Record<string, unknown> {
  return {
    type: Type.OBJECT,
    properties: {
      resposta: { type: Type.STRING },
      cobertura: { type: Type.STRING },
      citedSourceIds: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
      },
      citedVisaCodes: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
      },
      alertaImportante: { type: Type.STRING },
      proximoPassoSugerido: { type: Type.STRING },
    },
    required: ['resposta', 'cobertura', 'citedSourceIds', 'citedVisaCodes', 'proximoPassoSugerido'],
  };
}

function normalizeCoverage(raw: unknown): FaqCoverageLevel {
  if (typeof raw === 'string') {
    const clean = raw.trim().toLowerCase();
    if (clean === 'coberto' || clean === 'covered') return 'coberto';
    if (clean === 'parcial' || clean === 'partial') return 'parcial';
    if (clean === 'fora_da_base' || clean.includes('fora') || clean.includes('fuera')) return 'fora_da_base';
  }
  return 'parcial';
}

function normalizeNextStep(raw: unknown): FaqNextStepAction {
  if (typeof raw === 'string') {
    const clean = raw.trim().toLowerCase();
    if (clean === 'diagnostico') return 'diagnostico';
    if (clean === 'atendimento') return 'atendimento';
    if (clean === 'leitura') return 'leitura';
  }
  return 'diagnostico';
}

export function resolveLatestLegalBaseDate(
  sources: FaqLegalSourceInput[],
  visas: FaqVisaCategoryInput[],
  fallbackDate?: string,
): string {
  const candidates: string[] = [];
  if (fallbackDate && /^\d{4}-\d{2}-\d{2}/.test(fallbackDate)) {
    candidates.push(fallbackDate.slice(0, 10));
  }
  for (const src of sources) {
    if (src.ultimaVerificacao && /^\d{4}-\d{2}-\d{2}/.test(src.ultimaVerificacao)) {
      candidates.push(src.ultimaVerificacao.slice(0, 10));
    }
  }
  for (const visa of visas) {
    if (visa.ultimaVerificacao && /^\d{4}-\d{2}-\d{2}/.test(visa.ultimaVerificacao)) {
      candidates.push(visa.ultimaVerificacao.slice(0, 10));
    }
  }
  if (candidates.length === 0) {
    return new Date().toISOString().slice(0, 10);
  }
  candidates.sort((a, b) => b.localeCompare(a));
  return candidates[0];
}

function normalizeMatchKey(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function unwrapFaqEnvelope(raw: Record<string, unknown>): Record<string, unknown> {
  if (typeof raw.resposta === 'string') return raw;
  for (const key of ['data', 'resultado', 'faq', 'result']) {
    const nested = raw[key];
    if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
      return nested as Record<string, unknown>;
    }
  }
  return raw;
}

export function validateAndGroundFaqResponse(
  rawParsed: Record<string, unknown>,
  input: SanitizedFaqInput,
): Omit<FaqLegalAnswerResult, 'modeloUsado' | 'respondidoEm'> | null {
  const parsed = unwrapFaqEnvelope(rawParsed);
  const resposta = typeof parsed.resposta === 'string' ? parsed.resposta.trim().slice(0, 1800) : '';
  if (!resposta) {
    return null;
  }

  const sourceMap = new Map(input.legalSources.map((s) => [s.id, s]));
  const sourceByLowerId = new Map(input.legalSources.map((s) => [s.id.toLowerCase(), s]));
  const sourceByNumeroOrTitle = new Map<string, FaqLegalSourceInput>();
  for (const s of input.legalSources) {
    if (s.numeroAno) {
      sourceByNumeroOrTitle.set(normalizeMatchKey(s.numeroAno), s);
    }
    sourceByNumeroOrTitle.set(normalizeMatchKey(s.titulo), s);
  }

  const visaMap = new Map(input.visaCategories.map((v) => [v.codigo, v]));
  const visaByLowerCode = new Map(input.visaCategories.map((v) => [v.codigo.toLowerCase(), v]));
  const visaByName = new Map<string, FaqVisaCategoryInput>();
  for (const v of input.visaCategories) {
    visaByName.set(normalizeMatchKey(v.nomePortugues), v);
    if (v.nomeEspanhol) {
      visaByName.set(normalizeMatchKey(v.nomeEspanhol), v);
    }
  }

  const rawCitedIds = Array.isArray(parsed.citedSourceIds)
    ? parsed.citedSourceIds
    : Array.isArray(parsed.cited_source_ids)
      ? parsed.cited_source_ids
      : [];
  const seenIds = new Set<string>();
  const normasCitadas: FaqCitedNorm[] = [];

  for (const rawId of rawCitedIds) {
    if (typeof rawId !== 'string') continue;
    const cleanId = rawId.trim();
    if (!cleanId) continue;
    const src =
      sourceMap.get(cleanId) ??
      sourceByLowerId.get(cleanId.toLowerCase()) ??
      sourceByNumeroOrTitle.get(normalizeMatchKey(cleanId));
    if (!src || seenIds.has(src.id)) continue;
    seenIds.add(src.id);
    normasCitadas.push({
      id: src.id,
      titulo: src.titulo,
      numeroAno: src.numeroAno || src.tipo,
      orgaoEmissor: src.orgaoEmissor,
      ultimaVerificacao: src.ultimaVerificacao || input.ultimaRevisaoNormativa || 'Vigente',
      statusVigencia: src.statusVigencia,
      linkOficial: src.linkOficial,
    });
    if (normasCitadas.length >= 4) break;
  }

  const rawVisaCodes = Array.isArray(parsed.citedVisaCodes)
    ? parsed.citedVisaCodes
    : Array.isArray(parsed.cited_visa_codes)
      ? parsed.cited_visa_codes
      : [];
  const seenVisaCodes = new Set<string>();
  const subcategoriasRelacionadas: string[] = [];
  for (const rawCode of rawVisaCodes) {
    if (typeof rawCode !== 'string') continue;
    const cleanCode = rawCode.trim();
    if (!cleanCode) continue;
    const visa =
      visaMap.get(cleanCode) ??
      visaByLowerCode.get(cleanCode.toLowerCase()) ??
      visaByName.get(normalizeMatchKey(cleanCode));
    if (!visa || seenVisaCodes.has(visa.codigo)) continue;
    seenVisaCodes.add(visa.codigo);
    const label = input.locale === 'es-CL' ? visa.nomeEspanhol : visa.nomePortugues;
    subcategoriasRelacionadas.push(`${visa.codigo} — ${label}`);
    if (subcategoriasRelacionadas.length >= 4) break;
  }

  let cobertura = normalizeCoverage(parsed.cobertura);
  // If model returned coberto without citing any real internal norm/visa, downgrade to parcial unless fora_da_base
  if (cobertura === 'coberto' && normasCitadas.length === 0 && subcategoriasRelacionadas.length === 0) {
    cobertura = 'parcial';
  }

  const rawAlert = parsed.alertaImportante ?? parsed.alerta_importante;
  const alertaImportante =
    typeof rawAlert === 'string' && rawAlert.trim()
      ? rawAlert.trim().slice(0, 320)
      : undefined;

  return {
    resposta,
    cobertura,
    normasCitadas,
    subcategoriasRelacionadas,
    alertaImportante,
    proximoPassoSugerido: normalizeNextStep(
      parsed.proximoPassoSugerido ?? parsed.proximo_passo_sugerido,
    ),
    dataBaseLegal: resolveLatestLegalBaseDate(
      input.legalSources,
      input.visaCategories,
      input.ultimaRevisaoNormativa,
    ),
  };
}

export async function answerFaqFromLegalBase(
  options: AnswerFaqOptions,
): Promise<AnswerFaqOutcome | AnswerFaqError> {
  const { input } = options;
  const isEs = input.locale === 'es-CL';
  const isLiveExecution = !options.generateFn;
  const shouldRecordTelemetry = options.recordTelemetry ?? isLiveExecution;
  const silentConsole = !isLiveExecution;
  const traceId = createAiTraceId();
  const startedAtMs = Date.now();
  const sleep = options.sleepFn ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const rng = options.rngFn ?? Math.random;
  const maxAttemptsPerModel = Math.max(1, Math.min(4, options.maxAttemptsPerModel ?? 2));
  const baseDelayMs = options.baseDelayMs ?? (isLiveExecution ? 600 : 0);

  const model = resolveGeminiModelFromEnv(
    options.model ?? process.env.GEMINI_MODEL_PRIMARY,
    DEFAULT_GEMINI_PRIMARY_MODEL,
  );
  const timeoutMs = Math.max(2000, Math.min(50000, options.timeoutMs ?? 30000));
  const fallbackModel = resolveGeminiModelFromEnv(
    options.fallbackModel ?? process.env.GEMINI_MODEL_FALLBACK,
    DEFAULT_GEMINI_FALLBACK_MODEL,
  );

  logAiLifecycleEvent({
    traceId,
    route: '/api/ai/faq',
    phase: 'request_start',
    level: 'info',
    model,
    detail: `backup=${fallbackModel} timeoutMs=${timeoutMs} maxAttemptsPerModel=${maxAttemptsPerModel}`,
    silentConsole,
  });

  const recordOutcome = (
    outcome: 'primary_success' | 'backup_success' | 'error',
    usedModel: string,
    attempts: number,
    statusCode?: number,
    reason?: string,
  ) => {
    if (!shouldRecordTelemetry) return;
    recordAiCallOutcome({
      route: '/api/ai/faq',
      traceId,
      outcome,
      model: usedModel,
      latencyMs: Date.now() - startedAtMs,
      attempts,
      statusCode,
      reason,
    });
  };

  let generateFn = options.generateFn;
  if (!generateFn) {
    const apiKey = normalizeGeminiApiKey(options.apiKey ?? resolveGeminiApiKeyFromEnv());
    if (!apiKey) {
      logAiLifecycleEvent({
        traceId,
        route: '/api/ai/faq',
        phase: 'request_failed',
        level: 'warn',
        model,
        statusCode: 503,
        reason: 'missing_api_key',
        silentConsole,
      });
      recordOutcome('error', model, 0, 503, 'missing_api_key');
      return {
        ok: false,
        statusCode: 503,
        code: 'missing_api_key',
        traceId,
        error: isEs
          ? 'El asistente de Base Legal aún no tiene clave configurada en el servidor.'
          : 'O assistente da Base Legal ainda não possui chave configurada no servidor.',
      };
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    generateFn = (args) =>
      ai.models.generateContent({
        model: args.model,
        contents: args.contents,
        config: args.config as never,
      });
  }

  const languageDirective = isEs
    ? 'Responde EXCLUSIVAMENTE en español de Chile (es-CL), de forma clara, ejecutiva y directa.'
    : 'Responda EXCLUSIVAMENTE em português do Brasil (pt-BR), em linguagem clara, executiva e direta.';

  const systemInstruction = [
    'Você é o Assistente Jurídico-Informativo da D&M Integra Chile responsável pelo FAQ Inteligente da página inicial.',
    languageDirective,
    'MODO ESTRITO — BASE LEGAL INTERNA EXCLUSIVA:',
    '1. Responda APENAS utilizando as normas em "legalSources" e subcategorias em "visaCategories" enviadas no JSON de entrada. É PROIBIDO usar conhecimento externo, suposições ou citar leis/valores que não constem no JSON recebido.',
    '2. Cite no array "citedSourceIds" somente os IDs exatos presentes em "legalSources" usados na resposta.',
    '3. Cite no array "citedVisaCodes" somente os códigos exatos presentes em "visaCategories" relevantes à pergunta.',
    '4. Defina "cobertura" como:',
    '   - "coberto": a dúvida é respondida diretamente pelas normas/subcategorias internas fornecidas.',
    '   - "parcial": há base geral nas normas internas, mas depende de análise individual do caso.',
    '   - "fora_da_base": o tema perguntado não está coberto nas normas internas fornecidas (explique com transparência que o tema não consta na Base Legal interna atual e recomende validação com a equipe ou Diagnóstico).',
    '5. Defina "proximoPassoSugerido" como "diagnostico", "atendimento" ou "leitura".',
    '6. Seja objetivo (entre 2 e 5 frases na resposta) e nunca garanta aprovação de visto pelo SERMIG.',
  ].join('\n');

  const contents = JSON.stringify({
    question: input.question,
    ultimaRevisaoNormativa: input.ultimaRevisaoNormativa || '',
    legalSources: input.legalSources,
    visaCategories: input.visaCategories,
  });

  const candidateModels =
    fallbackModel && fallbackModel !== model ? [model, fallbackModel] : [model];

  const invokeModelOnce = async (
    activeModel: string,
    attemptTimeoutMs: number,
    includeThinkingConfig: boolean,
  ): Promise<GenerateContentResponse> => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let settled = false;
    try {
      const timeoutPromise = new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error(`Timeout after ${attemptTimeoutMs}ms`));
        }, attemptTimeoutMs);
      });

      const callPromise = generateFn!({
        model: activeModel,
        contents,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: buildFaqLegalSchema(),
          ...(includeThinkingConfig ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
          abortSignal: controller.signal,
        },
      });
      callPromise.catch((lateErr) => {
        if (settled) {
          logAiLifecycleEvent({
            traceId,
            route: '/api/ai/faq',
            phase: 'late_promise_rejection',
            level: 'warn',
            model: activeModel,
            reason: 'late_rejection_after_timeout',
            detail: lateErr,
            silentConsole,
          });
        }
      });
      const res = await Promise.race([callPromise, timeoutPromise]);
      settled = true;
      return res;
    } catch (err) {
      settled = true;
      throw err;
    } finally {
      if (timer) clearTimeout(timer);
    }
  };

  let lastClassified: ReturnType<typeof classifyGeminiError> | null = null;
  let lastMalformed = false;
  let totalAttempts = 0;

  for (let idx = 0; idx < candidateModels.length; idx += 1) {
    const activeModel = candidateModels[idx];
    const tier: 'principal' | 'reserva' = idx === 0 ? 'principal' : 'reserva';
    const hasMoreCandidates = idx + 1 < candidateModels.length;
    const isGemini4 = /^gemini-4-/i.test(activeModel);
    const attemptTimeoutMs =
      hasMoreCandidates && isLiveExecution ? Math.min(timeoutMs, 20000) : timeoutMs;

    let includeThinkingConfig = isGemini4;
    let retriedWithoutThinking = false;
    let retriedMalformedJson = false;
    let transientAttempt = 0;

    while (true) {
      totalAttempts += 1;
      const attemptStartedAt = Date.now();
      logAiLifecycleEvent({
        traceId,
        route: '/api/ai/faq',
        phase: 'attempt_start',
        level: 'info',
        model: activeModel,
        tier,
        attempt: transientAttempt + 1,
        maxAttempts: maxAttemptsPerModel,
        silentConsole,
      });

      try {
        const response = await invokeModelOnce(activeModel, attemptTimeoutMs, includeThinkingConfig);
        const extracted = extractAndValidateJson(response, (parsed) =>
          validateAndGroundFaqResponse(parsed, input),
        );

        if (!extracted.ok) {
          if (extracted.blocked) {
            logAiLifecycleEvent({
              traceId,
              route: '/api/ai/faq',
              phase: 'request_failed',
              level: 'warn',
              model: activeModel,
              tier,
              latencyMs: Date.now() - attemptStartedAt,
              statusCode: 400,
              reason: 'response_blocked',
              silentConsole,
            });
            recordOutcome('error', activeModel, totalAttempts, 400, 'response_blocked');
            return {
              ok: false,
              statusCode: 400,
              code: 'response_blocked',
              traceId,
              error: isEs
                ? 'La consulta fue bloqueada por filtros de seguridad. Reformula tu pregunta.'
                : 'A consulta foi bloqueada pelos filtros de segurança. Reformule sua pergunta.',
            };
          }
          lastMalformed = true;
          if (!retriedMalformedJson && isLiveExecution) {
            retriedMalformedJson = true;
            logAiLifecycleEvent({
              traceId,
              route: '/api/ai/faq',
              phase: 'malformed_json_retry',
              level: 'warn',
              model: activeModel,
              tier,
              latencyMs: Date.now() - attemptStartedAt,
              reason: 'malformed_json',
              silentConsole,
            });
            continue;
          }
          if (hasMoreCandidates) {
            logAiLifecycleEvent({
              traceId,
              route: '/api/ai/faq',
              phase: 'model_failover',
              level: 'warn',
              model: activeModel,
              tier,
              latencyMs: Date.now() - attemptStartedAt,
              reason: 'malformed_json',
              detail: `failover_to=${candidateModels[idx + 1]}`,
              silentConsole,
            });
            break;
          }
          recordOutcome('error', activeModel, totalAttempts, 502, 'invalid_ai_response');
          return {
            ok: false,
            statusCode: 502,
            code: 'invalid_ai_response',
            traceId,
            error: isEs
              ? 'No fue posible estructurar la respuesta de la Base Legal. Intenta nuevamente.'
              : 'Não foi possível estruturar a resposta da Base Legal. Tente novamente.',
          };
        }

        logAiLifecycleEvent({
          traceId,
          route: '/api/ai/faq',
          phase: 'attempt_success',
          level: 'info',
          model: activeModel,
          tier,
          attempt: transientAttempt + 1,
          maxAttempts: maxAttemptsPerModel,
          latencyMs: Date.now() - attemptStartedAt,
          reason: tier === 'principal' ? 'ok' : 'ok_reserva',
          silentConsole,
        });
        recordOutcome(
          tier === 'principal' ? 'primary_success' : 'backup_success',
          activeModel,
          totalAttempts,
          200,
          tier === 'principal' ? 'ok' : 'ok_reserva',
        );

        return {
          ok: true,
          traceId,
          usedFallbackModel: tier === 'reserva',
          data: {
            ...extracted.data,
            modeloUsado: activeModel,
            respondidoEm: new Date().toISOString(),
            traceId,
          },
        };
      } catch (err) {
        const classified = classifyGeminiError(err);
        lastClassified = classified;

        logAiLifecycleEvent({
          traceId,
          route: '/api/ai/faq',
          phase: 'attempt_error',
          level: 'error',
          model: activeModel,
          tier,
          attempt: transientAttempt + 1,
          maxAttempts: maxAttemptsPerModel,
          latencyMs: Date.now() - attemptStartedAt,
          statusCode: classified.statusCode,
          reason: classified.safeReason,
          detail: redactSensitiveAiText(err, 180),
          silentConsole,
        });

        if (classified.statusCode === 400 && includeThinkingConfig && !retriedWithoutThinking) {
          retriedWithoutThinking = true;
          includeThinkingConfig = false;
          logAiLifecycleEvent({
            traceId,
            route: '/api/ai/faq',
            phase: 'thinking_config_retry',
            level: 'warn',
            model: activeModel,
            tier,
            statusCode: 400,
            reason: 'retry_without_thinking_config',
            silentConsole,
          });
          continue;
        }

        // Exponential Backoff retry on retryable non-timeout errors (or on final model)
        const shouldBackoffSameModel =
          classified.retryable &&
          classified.kind !== 'timeout' &&
          transientAttempt + 1 < maxAttemptsPerModel &&
          (!hasMoreCandidates || !classified.isHighDemand);

        if (shouldBackoffSameModel) {
          transientAttempt += 1;
          const delayMs = computeExponentialBackoffMs({
            attempt: transientAttempt,
            baseDelayMs,
            maxDelayMs: 6000,
            retryAfterMs: classified.retryAfterMs,
            rng,
          });
          logAiLifecycleEvent({
            traceId,
            route: '/api/ai/faq',
            phase: 'retry_backoff',
            level: 'warn',
            model: activeModel,
            tier,
            attempt: transientAttempt + 1,
            maxAttempts: maxAttemptsPerModel,
            delayMs,
            statusCode: classified.statusCode,
            reason: classified.safeReason,
            silentConsole,
          });
          if (delayMs > 0) {
            await sleep(delayMs);
          }
          continue;
        }

        if (
          (classified.retryable ||
            classified.statusCode === 404 ||
            classified.statusCode === 400 ||
            (isGemini4 && classified.statusCode === 403)) &&
          hasMoreCandidates
        ) {
          logAiLifecycleEvent({
            traceId,
            route: '/api/ai/faq',
            phase: 'model_failover',
            level: 'warn',
            model: activeModel,
            tier,
            statusCode: classified.statusCode,
            reason: classified.safeReason,
            detail: `failover_to=${candidateModels[idx + 1]}`,
            silentConsole,
          });
          break;
        }

        idx = candidateModels.length;
        break;
      }
    }
  }

  if (lastMalformed && !lastClassified) {
    logAiLifecycleEvent({
      traceId,
      route: '/api/ai/faq',
      phase: 'request_failed',
      level: 'error',
      model: candidateModels[candidateModels.length - 1],
      latencyMs: Date.now() - startedAtMs,
      statusCode: 502,
      reason: 'invalid_ai_response',
      silentConsole,
    });
    recordOutcome('error', candidateModels[candidateModels.length - 1], totalAttempts, 502, 'invalid_ai_response');
    return {
      ok: false,
      statusCode: 502,
      code: 'invalid_ai_response',
      traceId,
      error: isEs
        ? 'No fue posible estructurar la respuesta de la Base Legal. Intenta nuevamente.'
        : 'Não foi possível estruturar a resposta da Base Legal. Tente novamente.',
    };
  }

  const classified = lastClassified || {
    kind: 'temporary' as const,
    isHighDemand: false,
    retryable: true,
    safeReason: 'transient_unknown',
  };
  const statusCode =
    classified.kind === 'timeout'
      ? 504
      : classified.statusCode === 429
        ? 429
        : classified.statusCode === 401 || classified.statusCode === 403
          ? 502
          : classified.statusCode === 400
            ? 400
            : 502;

  const errorMessage =
    classified.statusCode === 401 || classified.statusCode === 403
      ? isEs
        ? 'Error de autenticación en el servicio de IA en el servidor. Verifica la clave configurada.'
        : 'Falha de autenticação no serviço de IA do servidor. Verifique a chave configurada.'
      : classified.isHighDemand || statusCode === 429 || statusCode === 504
        ? isEs
          ? 'El asistente de Base Legal está con alta demanda. Intenta nuevamente en unos segundos.'
          : 'O assistente da Base Legal está com alta demanda no momento. Tente novamente em alguns segundos.'
        : isEs
          ? 'No fue posible consultar la Base Legal en este momento.'
          : 'Não foi possível consultar a Base Legal neste momento.';

  logAiLifecycleEvent({
    traceId,
    route: '/api/ai/faq',
    phase: 'request_failed',
    level: 'error',
    model: candidateModels[candidateModels.length - 1],
    latencyMs: Date.now() - startedAtMs,
    statusCode: classified.statusCode ?? statusCode,
    reason: classified.safeReason,
    silentConsole,
  });
  recordOutcome(
    'error',
    candidateModels[candidateModels.length - 1],
    totalAttempts,
    classified.statusCode ?? statusCode,
    classified.safeReason,
  );

  return {
    ok: false,
    statusCode,
    code: classified.safeReason,
    traceId,
    error: errorMessage,
  };
}
