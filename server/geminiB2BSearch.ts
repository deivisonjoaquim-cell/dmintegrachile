import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import {
  buildStandardSpanishB2BEmail,
  deduplicateProspectBatch,
  ensureMandatoryB2BSignature,
  MANDATORY_B2B_SIGNATURE,
  type RawProspectCandidate,
  type VerifiedProspectCandidate,
} from '../src/utils/b2bProspection.ts';

const B2B_SEARCH_MODEL = 'gemini-4-hydrogen';

function createGeminiClient(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY não configurada no servidor. Configure a chave da API Gemini nas variáveis de ambiente para buscar empresas reais.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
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

  const ai = createGeminiClient();
  const targetPool = Math.min(quantidade + 4, 15);
  const excludeSnippet =
    params.existingEmails.length > 0
      ? `NÃO inclua nenhum destes e-mails já contatados anteriormente: ${params.existingEmails
          .slice(0, 60)
          .join(', ')}.`
      : '';

  const prompt = `
Você é um analista de prospecção B2B da consultoria D&M Integra Chile.
Use a ferramenta de busca na web (Google Search) para localizar até ${targetPool} empresas REAIS, ATIVAS e VERIFICADAS no Chile que correspondam a:
- Região / Cidade alvo: ${regiao}
- Nicho / Rubro: ${nicho}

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
    "nicho": "${nicho}",
    "email": "email_real_publicado@dominio.cl",
    "siteOuRede": "https://site-oficial-ou-instagram",
    "fonteVerificada": "https://url-exata-onde-o-email-apareceu"
  }
]
`.trim();

  const response = await ai.models.generateContent({
    model: B2B_SEARCH_MODEL,
    contents: prompt,
    config: {
      tools: [{ googleSearch: {} }],
      thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
    },
  });

  const text = (response.text || '').trim();
  const groundingSources = extractGroundingSources(response);
  const rawList = extractJsonArrayFromText(text);

  const deduped = deduplicateProspectBatch(
    rawList,
    params.existingEmails,
    { regiao, nicho },
    quantidade,
  );

  return {
    leads: deduped.accepted,
    discardedDuplicates: deduped.discardedDuplicates,
    discardedInvalid: deduped.discardedInvalid,
    groundingSources,
    model: B2B_SEARCH_MODEL,
  };
}

export async function generateSpanishB2BDraft(params: {
  empresa: string;
  responsavel?: string;
  regiao: string;
  nicho: string;
  siteOuRede?: string;
}): Promise<{ subject: string; body: string; model: string }> {
  const empresa = params.empresa.trim().slice(0, 180);
  const responsavel = (params.responsavel || '').trim().slice(0, 140);
  const regiao = params.regiao.trim().slice(0, 140) || 'Chile';
  const nicho = params.nicho.trim().slice(0, 120) || 'Servicios Profesionales';

  if (empresa.length < 2) {
    throw new Error('Nome da empresa obrigatório para gerar o rascunho em espanhol.');
  }

  const ai = createGeminiClient();
  const baseTemplate = buildStandardSpanishB2BEmail({
    empresa,
    responsavel,
    regiao,
    nicho,
  });

  const prompt = `
Redija um e-mail B2B formal, cordial, conciso e persuasivo em ESPANHOL CHILENO / NEUTRO corporativo para apresentar a D&M Integra Chile – Relocation & Assessoria a uma potencial empresa parceira no Chile.

Dados do destinatário:
- Empresa: ${empresa}
- Responsável/Contato: ${responsavel || 'Equipo Directivo'}
- Região/Cidade no Chile: ${regiao}
- Nicho/Rubro: ${nicho}
${params.siteOuRede ? `- Site/Rede: ${params.siteOuRede}` : ''}

PONTOS OBRIGATÓRIOS QUE DEVEM CONSTAR NO CORPO:
1. Saudação personalizada para ${responsavel || `el equipo de ${empresa}`} mencionando brevemente a atuação em ${regiao} (${nicho}).
2. Apresentação da "D&M Integra Chile – Relocation & Assessoria".
3. Modelo de "Referidos Seleccionados y Recíprocos":
   - Foco exclusivo de D&M Integra Chile em assessoria migratória (SERMIG e RUT), sem competir com o serviço do parceiro.
   - Clientes brasileiros precalificados pelo nosso ecossistema digital.
   - Incorporação sem custo e 100% de autonomia comercial e tarifária.
   - Conformidade rigorosa com LGPD (Brasil) e Ley 19.628 (Chile).
   - Perfil verificado na vitrine: https://dmintegrachile.vercel.app/parceiros
   - Chamada à ação (CTA) com menção ao PDF institucional anexado e link de cadastro: https://dmintegrachile.vercel.app/seja-parceiro
4. Finalizar EXATAMENTE com a assinatura fixa abaixo (sem alterar nenhuma linha):
${MANDATORY_B2B_SIGNATURE}

Retorne EXCLUSIVAMENTE um objeto JSON válido (sem markdown) no formato:
{
  "subject": "Assunto executivo em espanhol",
  "body": "Corpo completo em texto puro com quebras de linha \\n"
}
`.trim();

  const response = await ai.models.generateContent({
    model: B2B_SEARCH_MODEL,
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  const rawText = (response.text || '').trim();
  try {
    const parsed = JSON.parse(rawText) as { subject?: string; body?: string };
    const subject = String(parsed.subject || baseTemplate.subject).trim().slice(0, 220);
    const body = ensureMandatoryB2BSignature(String(parsed.body || baseTemplate.body));
    return { subject, body, model: B2B_SEARCH_MODEL };
  } catch {
    return {
      subject: baseTemplate.subject,
      body: baseTemplate.body,
      model: B2B_SEARCH_MODEL,
    };
  }
}
