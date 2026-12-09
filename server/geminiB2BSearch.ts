import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import {
  buildB2BDraftByStage,
  deduplicateProspectBatch,
  ensureMandatoryB2BSignature,
  MANDATORY_B2B_SIGNATURE,
  type B2BDraftStage,
  type B2BDraftTone,
  type RawProspectCandidate,
  type VerifiedProspectCandidate,
} from '../src/utils/b2bProspection.ts';
import {
  DEFAULT_GEMINI_FALLBACK_MODEL,
  DEFAULT_GEMINI_PRIMARY_MODEL,
  resolveAlternativeAiProvidersFromEnv,
  resolveGeminiApiKeyFromEnv,
  resolveGeminiModelFromEnv,
  type AlternativeAiProviderConfig,
} from './geminiWrapper.ts';
import { searchVerifiedChileB2BLeadsFree } from './freeChileB2BSearch.ts';

function getB2BGeminiModels(): { primary: string; fallback: string } {
  const primary = resolveGeminiModelFromEnv(process.env.GEMINI_MODEL_PRIMARY, DEFAULT_GEMINI_PRIMARY_MODEL);
  const fallback = resolveGeminiModelFromEnv(process.env.GEMINI_MODEL_FALLBACK, DEFAULT_GEMINI_FALLBACK_MODEL);
  return { primary, fallback };
}

function createGeminiClientIfConfigured(): GoogleGenAI | null {
  const apiKey = resolveGeminiApiKeyFromEnv();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export interface B2BEngineRuntimeStatus {
  geminiReady: boolean;
  groqReady: boolean;
  openRouterReady: boolean;
  activeSearchEngine: 'gemini' | 'free_chile_web';
  activeSearchLabel: string;
  activeDraftEngine: 'gemini' | 'groq' | 'openrouter' | 'template_es';
  activeDraftLabel: string;
}

export function getB2BEngineStatus(
  env: Record<string, string | undefined> = process.env,
): B2BEngineRuntimeStatus {
  const geminiReady = Boolean(resolveGeminiApiKeyFromEnv(env));
  const altProviders = resolveAlternativeAiProvidersFromEnv(env);
  const groq = altProviders.find((p) => p.id === 'groq');
  const openrouter = altProviders.find((p) => p.id === 'openrouter');

  const activeSearchEngine: 'gemini' | 'free_chile_web' = geminiReady ? 'gemini' : 'free_chile_web';
  const activeSearchLabel = geminiReady
    ? 'Gemini + Google Search Grounding (com fallback público gratuito)'
    : 'Busca Pública Gratuita (Diretórios Chile + OpenStreetMap · sem chave paga)';

  const activeDraftEngine: B2BEngineRuntimeStatus['activeDraftEngine'] = geminiReady
    ? 'gemini'
    : groq
      ? 'groq'
      : openrouter
        ? 'openrouter'
        : 'template_es';

  const activeDraftLabel = geminiReady
    ? 'Gemini IA'
    : groq
      ? `Groq Gratuito (${groq.model})`
      : openrouter
        ? `OpenRouter Gratuito (${openrouter.model})`
        : 'Motor Executivo em Espanhol (Gratuito)';

  return {
    geminiReady,
    groqReady: Boolean(groq),
    openRouterReady: Boolean(openrouter),
    activeSearchEngine,
    activeSearchLabel,
    activeDraftEngine,
    activeDraftLabel,
  };
}

export interface GroundingSourceItem {
  title: string;
  url: string;
}

export interface B2BSearchResponse {
  leads: VerifiedProspectCandidate[];
  discardedDuplicates: number;
  discardedInvalid: number;
  groundingSources: GroundingSourceItem[];
  model: string;
  provider: 'gemini' | 'free_chile_web';
  providerLabel: string;
  fallbackNotice?: string;
}

function extractJsonArrayFromText(rawText: string): RawProspectCandidate[] {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const tryParse = (candidate: string): RawProspectCandidate[] | null => {
    try {
      const parsed = JSON.parse(candidate) as unknown;
      if (Array.isArray(parsed)) return parsed as RawProspectCandidate[];
      if (
        parsed &&
        typeof parsed === 'object' &&
        Array.isArray((parsed as { leads?: unknown[] }).leads)
      ) {
        return (parsed as { leads: RawProspectCandidate[] }).leads;
      }
      return null;
    } catch {
      return null;
    }
  };

  const direct = tryParse(cleaned);
  if (direct) return direct;

  const firstBracket = cleaned.indexOf('[');
  const lastBracket = cleaned.lastIndexOf(']');
  if (firstBracket !== -1 && lastBracket > firstBracket) {
    const sliced = tryParse(cleaned.slice(firstBracket, lastBracket + 1));
    if (sliced) return sliced;
  }

  return [];
}

function extractGroundingSources(response: {
  candidates?: Array<{
    groundingMetadata?: {
      groundingChunks?: Array<{
        web?: { uri?: string; title?: string };
      }>;
    };
  }>;
}): GroundingSourceItem[] {
  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const seen = new Set<string>();
  const sources: GroundingSourceItem[] = [];
  for (const chunk of chunks) {
    const url = (chunk.web?.uri || '').trim();
    if (!url || !/^https?:\/\//i.test(url) || seen.has(url)) continue;
    seen.add(url);
    sources.push({
      title: (chunk.web?.title || url).trim().slice(0, 140),
      url,
    });
  }
  return sources.slice(0, 20);
}

async function runGeminiGroundedSearch(params: {
  ai: GoogleGenAI;
  regiao: string;
  nicho: string;
  quantidade: number;
  existingEmails: string[];
}): Promise<B2BSearchResponse> {
  const { primary, fallback } = getB2BGeminiModels();
  const modelsToTry = primary === fallback ? [primary] : [primary, fallback];
  const targetPool = Math.min(params.quantidade + 4, 15);
  const excludeSnippet =
    params.existingEmails.length > 0
      ? `NÃO inclua nenhum destes e-mails já contatados anteriormente: ${params.existingEmails
          .slice(0, 60)
          .join(', ')}.`
      : '';

  const prompt = `
Você é um analista de prospecção B2B da consultoria D&M Integra Chile.
Use a ferramenta de busca na web (Google Search) para localizar até ${targetPool} empresas REAIS, ATIVAS e VERIFICADAS no Chile que correspondam a:
- Região / Cidade alvo: ${params.regiao}
- Nicho / Rubro: ${params.nicho}

REGRAS OBRIGATÓRIAS DE VERACIDADE:
1. Retorne SOMENTE empresas reais cuja página oficial, diretório comercial chileno ou rede social pública contenha um E-MAIL COMERCIAL REAL publicado na web.
2. É STRICTAMENTE PROIBIDO inventar, adivinhar ou deduzir e-mails (nunca crie contacto@..., info@..., ventas@... se o endereço exato não apareceu publicamente na busca).
3. Se uma empresa não tiver e-mail público confirmado, descarte-a e busque outra empresa real da mesma região/nicho.
4. Inclua a URL real exata (https://...) onde o e-mail/contato foi verificado em "fonteVerificada" e o site/rede principal em "siteOuRede".
5. ${excludeSnippet}

Responda EXCLUSIVAMENTE com um array JSON válido (sem texto antes ou depois, sem markdown) neste formato exato:
[
  {
    "empresa": "Nome oficial da empresa ou corretora",
    "responsavel": "Nome do responsável/corretor público ou 'Equipo Directivo'",
    "regiao": "Cidade / Região no Chile",
    "nicho": "${params.nicho}",
    "email": "email_real_publicado@dominio.cl",
    "siteOuRede": "https://site-oficial-ou-instagram",
    "fonteVerificada": "https://url-exata-onde-o-email-apareceu"
  }
]
`.trim();

  let lastErr: unknown = null;
  for (const model of modelsToTry) {
    try {
      const isGemini4 = /^gemini-4-/i.test(model);
      const response = await params.ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
          ...(isGemini4 ? { thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM } } : {}),
        },
      });

      const text = (response.text || '').trim();
      const groundingSources = extractGroundingSources(response);
      const rawList = extractJsonArrayFromText(text);

      const deduped = deduplicateProspectBatch(
        rawList,
        params.existingEmails,
        { regiao: params.regiao, nicho: params.nicho },
        params.quantidade,
      );

      return {
        leads: deduped.accepted,
        discardedDuplicates: deduped.discardedDuplicates,
        discardedInvalid: deduped.discardedInvalid,
        groundingSources,
        model,
        provider: 'gemini',
        providerLabel: `Gemini + Google Search (${model})`,
      };
    } catch (err) {
      lastErr = err;
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error('Gemini Search indisponível no momento.');
}

export async function searchVerifiedChileB2BLeads(params: {
  regiao: string;
  nicho: string;
  quantidade: number;
  existingEmails: string[];
}): Promise<B2BSearchResponse> {
  const regiao = params.regiao.trim().slice(0, 140);
  const nicho = params.nicho.trim().slice(0, 120);
  const quantidade = Math.min(12, Math.max(1, Math.round(params.quantidade || 5)));

  if (regiao.length < 2 || nicho.length < 2) {
    throw new Error('Informe uma região/cidade no Chile e um nicho válidos para a busca.');
  }

  const ai = createGeminiClientIfConfigured();
  let geminiFallbackReason = '';

  if (ai) {
    try {
      const geminiResult = await runGeminiGroundedSearch({
        ai,
        regiao,
        nicho,
        quantidade,
        existingEmails: params.existingEmails,
      });
      if (geminiResult.leads.length > 0) {
        return geminiResult;
      }
      geminiFallbackReason =
        'Gemini não retornou empresas inéditas com e-mail público neste lote; complementado pela Busca Pública Gratuita no Chile.';
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn('[B2B Search] Gemini indisponível, ativando Busca Pública Gratuita do Chile:', msg.slice(0, 180));
      geminiFallbackReason =
        'API Gemini indisponível ou sem cota no momento — lote obtido automaticamente pela Busca Pública Gratuita (Diretórios Chile + OpenStreetMap).';
    }
  } else {
    geminiFallbackReason =
      'Busca realizada no modo gratuito (Diretórios Públicos do Chile + OpenStreetMap), sem necessidade de GEMINI_API_KEY.';
  }

  // Free live fallback: Amarillas.cl + OpenStreetMap + SSRF-safe public website email verification
  const freeResult = await searchVerifiedChileB2BLeadsFree({
    regiao,
    nicho,
    quantidade,
    existingEmails: params.existingEmails,
  });

  return {
    ...freeResult,
    fallbackNotice: geminiFallbackReason,
  };
}

async function generateDraftViaAlternativeProvider(
  provider: AlternativeAiProviderConfig,
  prompt: string,
  fallback: { subject: string; body: string },
  fetchFn: typeof fetch = fetch,
): Promise<{ subject: string; body: string; model: string; provider: 'groq' | 'openrouter' } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 14_000);
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${provider.apiKey}`,
    };
    if (provider.id === 'openrouter') {
      headers['X-Title'] = 'DM Integra Chile';
    }
    const resp = await fetchFn(provider.endpoint, {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        model: provider.model,
        temperature: 0.25,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'Eres un consultor B2B senior de D&M Integra Chile. Responde EXCLUSIVAMENTE con un objeto JSON válido {"subject": "...", "body": "..."} en español profesional.',
          },
          { role: 'user', content: prompt },
        ],
      }),
    });

    if (!resp.ok) return null;
    const data = (await resp.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const rawText = (data?.choices?.[0]?.message?.content || '').trim();
    if (!rawText) return null;

    const cleaned = rawText
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    const parsed = JSON.parse(cleaned) as { subject?: string; body?: string };
    const subject = String(parsed.subject || fallback.subject).trim().slice(0, 220);
    const body = ensureMandatoryB2BSignature(String(parsed.body || fallback.body));
    return {
      subject,
      body,
      model: `${provider.id}/${provider.model}`,
      provider: provider.id,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function generateSpanishB2BDraft(params: {
  empresa: string;
  responsavel?: string;
  regiao: string;
  nicho: string;
  siteOuRede?: string;
  stage?: B2BDraftStage;
  tone?: B2BDraftTone;
}): Promise<{
  subject: string;
  body: string;
  model: string;
  provider: 'gemini' | 'groq' | 'openrouter' | 'template_es';
}> {
  const empresa = params.empresa.trim().slice(0, 180);
  const responsavel = (params.responsavel || '').trim().slice(0, 140);
  const regiao = params.regiao.trim().slice(0, 140) || 'Chile';
  const nicho = params.nicho.trim().slice(0, 120) || 'Servicios Profesionales';
  const stage: B2BDraftStage =
    params.stage === 'followup_1' || params.stage === 'followup_2' ? params.stage : 'initial';
  const tone: B2BDraftTone =
    params.tone === 'consultivo' || params.tone === 'direto' ? params.tone : 'executivo';

  if (empresa.length < 2) {
    throw new Error('Nome da empresa obrigatório para gerar o rascunho em espanhol.');
  }

  const baseTemplate = buildB2BDraftByStage({
    empresa,
    responsavel,
    regiao,
    nicho,
    stage,
  });

  const stageInstruction =
    stage === 'followup_1'
      ? 'ETAPA DA CADÊNCIA: 1º FOLLOW-UP GENTIL (4–7 dias após o primeiro envio). Retome brevemente a proposta anterior em 2–3 parágrafos curtos, reforce ausência de custo/exclusividade e convide para uma conversa rápida de 10 minutos.'
      : stage === 'followup_2'
        ? 'ETAPA DA CADÊNCIA: 2º FOLLOW-UP / ENCERRAMENTO ELEGANTE DE CICLO. Seja muito breve e respeitoso, avisando que este é o último contato para não lotar a caixa de entrada e deixando o link de cadastro (https://dmintegrachile.vercel.app/seja-parceiro) aberto caso tenham interesse futuro.'
        : 'ETAPA DA CADÊNCIA: 1º CONTATO DE PROSPECÇÃO B2B. Apresente a proposta de aliança de Referidos Seleccionados y Recíprocos de forma clara e estruturada.';

  const toneInstruction =
    tone === 'consultivo'
      ? 'TOM: Consultivo e próximo, valorizando sinergia bilateral e experiência das famílias brasileiras chegando ao Chile.'
      : tone === 'direto'
        ? 'TOM: Direto, ultra-objetivo e conciso (máximo ~140 palavras antes da assinatura), ideal para executivos ocupados.'
        : 'TOM: Executivo institucional, sóbrio, cordial e persuasivo em espanhol chileno/neutro corporativo.';

  const prompt = `
Redija um e-mail B2B em ESPANHOL CHILENO / NEUTRO corporativo para apresentar a D&M Integra Chile – Relocation & Assessoria a uma potencial empresa parceira no Chile.

${stageInstruction}
${toneInstruction}

Dados do destinatário:
- Empresa: ${empresa}
- Responsável/Contato: ${responsavel || 'Equipo Directivo'}
- Região/Cidade no Chile: ${regiao}
- Nicho/Rubro: ${nicho}
${params.siteOuRede ? `- Site/Rede: ${params.siteOuRede}` : ''}

PONTOS OBRIGATÓRIOS QUE DEVEM CONSTAR NO CORPO:
1. Saudação personalizada para ${responsavel || `el equipo de ${empresa}`} mencionando brevemente a atuação em ${regiao} (${nicho}).
2. Apresentação da "D&M Integra Chile – Relocation & Assessoria" e do modelo de "Referidos Seleccionados y Recíprocos":
   - Foco exclusivo de D&M Integra Chile em assessoria migratória (SERMIG e RUT), sem competir com o serviço do parceiro.
   - Clientes brasileiros precalificados pelo nosso ecossistema digital.
   - Incorporação sem custo e 100% de autonomia comercial e tarifária.
   - Conformidade com LGPD (Brasil) e Ley 19.628 (Chile).
   - Links institucionais: https://dmintegrachile.vercel.app/parceiros e https://dmintegrachile.vercel.app/seja-parceiro
3. Finalizar EXATAMENTE com a assinatura fixa abaixo (sem alterar nenhuma linha):
${MANDATORY_B2B_SIGNATURE}

Retorne EXCLUSIVAMENTE um objeto JSON válido (sem markdown) no formato:
{
  "subject": "Assunto executivo em espanhol",
  "body": "Corpo completo em texto puro com quebras de linha \\n"
}
`.trim();

  // Tier 1: Gemini (primary -> fallback model)
  const ai = createGeminiClientIfConfigured();
  if (ai) {
    const { primary, fallback } = getB2BGeminiModels();
    const modelsToTry = primary === fallback ? [primary] : [primary, fallback];
    for (const model of modelsToTry) {
      try {
        const isGemini4 = /^gemini-4-/i.test(model);
        const response = await ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            ...(isGemini4 ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
          },
        });

        const rawText = (response.text || '').trim();
        const cleaned = rawText
          .replace(/^```(?:json)?\s*/i, '')
          .replace(/\s*```$/i, '')
          .trim();
        const parsed = JSON.parse(cleaned) as { subject?: string; body?: string };
        const subject = String(parsed.subject || baseTemplate.subject).trim().slice(0, 220);
        const body = ensureMandatoryB2BSignature(String(parsed.body || baseTemplate.body));
        return { subject, body, model, provider: 'gemini' };
      } catch {
        // Continue to next model / free provider
      }
    }
  }

  // Tier 2: Free Cloud AI providers (Groq / OpenRouter)
  const altProviders = resolveAlternativeAiProvidersFromEnv();
  for (const provider of altProviders) {
    const altRes = await generateDraftViaAlternativeProvider(provider, prompt, baseTemplate);
    if (altRes) return altRes;
  }

  // Tier 3: Instant, 100% Free Executive Spanish Template Engine (zero API key required)
  return {
    subject: baseTemplate.subject,
    body: baseTemplate.body,
    model: 'template-es-executivo',
    provider: 'template_es',
  };
}
