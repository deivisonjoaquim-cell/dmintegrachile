import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  ExternalLink,
  Loader2,
  MessageCircle,
  RotateCcw,
  Send,
  Sparkles,
} from 'lucide-react';
import { AiServiceHealthMonitor } from '../AiServiceHealthMonitor';
import { useApp } from '../../contexts/AppContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { reportAiClientOutcome } from '../../utils/aiHealthMonitor';
import {
  computeAiCacheKey,
  getAiCachedResponse,
  setAiCachedResponse,
} from '../../utils/aiIndexedDbCache';
import { buildWhatsAppUrl, formatDateBR, getSafeHref } from '../../utils/formatters';

interface CitedLegalSource {
  id: string;
  titulo: string;
  numeroAno: string;
  orgaoEmissor: string;
  linkOficial?: string;
  ultimaVerificacao?: string;
}

interface FaqLegalAiResponse {
  resposta: string;
  cobertura: 'coberto' | 'parcial' | 'fora_da_base';
  normasCitadas: CitedLegalSource[];
  subcategoriasRelacionadas: string[];
  alertaImportante?: string;
  proximoPassoSugerido: 'diagnostico' | 'atendimento' | 'leitura';
  dataBaseLegal: string;
  modeloUsado: string;
  respondidoEm: string;
}

interface FaqLegalAiAssistantProps {
  onNavigateAction: (dest: string) => void;
}

const SUGGESTIONS_PT = [
  'Posso pedir o Visto Mercosul já estando no Chile como turista?',
  'Quanto tempo dura a Residência Temporal e quando posso pedir a Definitiva?',
  'Quais documentos brasileiros precisam de Apostila de Haia?',
  'Posso trabalhar no Chile com o Visto Mercosul ou Nômade Digital?',
];

const SUGGESTIONS_ES = [
  '¿Puedo solicitar la Visa Mercosur estando ya en Chile como turista?',
  '¿Cuánto dura la Residencia Temporal y cuándo puedo pedir la Definitiva?',
  '¿Qué documentos brasileños requieren Apostilla de La Haya?',
  '¿Puedo trabajar en Chile con la Visa Mercosur o Nómada Digital?',
];

export const FaqLegalAiAssistant: React.FC<FaqLegalAiAssistantProps> = ({ onNavigateAction }) => {
  const { empresa, legalSources, visaCategories } = useApp();
  const { locale } = useLanguage();
  const isEs = locale === 'es-CL';

  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<FaqLegalAiResponse | null>(null);
  const [lastAsked, setLastAsked] = useState('');

  const suggestions = isEs ? SUGGESTIONS_ES : SUGGESTIONS_PT;

  const runQuestion = async (rawText: string) => {
    const clean = rawText.trim();
    if (clean.length < 4 || loading) return;

    setLoading(true);
    setErrorMsg(null);
    setLastAsked(clean);

    try {
      const payload = {
        question: clean,
        locale,
        ultimaRevisaoNormativa: empresa.ultimaRevisaoNormativa || '',
        legalSources: legalSources.slice(0, 28).map((src) => ({
          id: src.id,
          titulo: src.titulo,
          tipo: src.tipo,
          pais: src.pais,
          numeroAno: src.numeroAno,
          orgaoEmissor: src.orgaoEmissor,
          resumoPortugues: src.resumoPortugues,
          explicacaoCliente: src.explicacaoCliente,
          linkOficial: src.linkOficial,
          statusVigencia: src.statusVigencia,
          ultimaVerificacao: src.ultimaVerificacao,
        })),
        visaCategories: visaCategories.slice(0, 24).map((v) => ({
          codigo: v.codigo,
          nomePortugues: v.nomePortugues,
          nomeEspanhol: v.nomeEspanhol,
          permiteDentroChile: v.permiteDentroChile,
          vigenciaMeses: v.vigenciaMeses,
          levaDefinitiva: v.levaDefinitiva,
          permiteTrabalhar: v.permiteTrabalhar,
          exigeRenda: v.exigeRenda,
          ativo: v.ativo,
          ultimaVerificacao: v.ultimaVerificacao,
        })),
      };

      const cacheKey = await computeAiCacheKey('/api/ai/faq', payload, 'public_faq');
      const cached = await getAiCachedResponse<FaqLegalAiResponse>(cacheKey);
      if (cached) {
        setResult(cached.data);
        return;
      }

      const serializedPayload = JSON.stringify(payload);
      let resp: Response | null = null;
      let lastFetchErr: unknown = null;

      for (let attempt = 1; attempt <= 2; attempt += 1) {
        const controller = new AbortController();
        const timeoutId = window.setTimeout(() => controller.abort(), 45000);
        try {
          resp = await fetch('/api/ai/faq', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: serializedPayload,
            signal: controller.signal,
          });
          if (
            attempt < 2 &&
            (resp.status === 429 || resp.status === 502 || resp.status === 503 || resp.status === 504)
          ) {
            await new Promise((r) => window.setTimeout(r, 900));
            continue;
          }
          break;
        } catch (fetchErr) {
          lastFetchErr = fetchErr;
          const isAbort = fetchErr instanceof DOMException && fetchErr.name === 'AbortError';
          if (attempt < 2 && !isAbort) {
            await new Promise((r) => window.setTimeout(r, 900));
            continue;
          }
          throw fetchErr;
        } finally {
          window.clearTimeout(timeoutId);
        }
      }

      if (!resp) {
        throw lastFetchErr instanceof Error
          ? lastFetchErr
          : new Error(isEs ? 'Error de conexión con el asistente legal.' : 'Erro de conexão com o assistente da Base Legal.');
      }

      const rawText = await resp.text().catch(() => '');
      let json: (Partial<FaqLegalAiResponse> & { error?: string }) | null = null;
      if (rawText) {
        try {
          json = JSON.parse(rawText) as Partial<FaqLegalAiResponse> & { error?: string };
        } catch {
          json = null;
        }
      }

      const aiModeHeader = (resp.headers.get('x-ai-mode') || '').toLowerCase();
      const traceIdHeader = resp.headers.get('x-ai-trace-id') || undefined;

      if (!resp.ok || !json || typeof json.resposta !== 'string' || !json.resposta.trim()) {
        const fallbackMsg =
          resp.status === 404
            ? isEs
              ? 'El servicio de IA no está disponible en este servidor. Intenta nuevamente en instantes.'
              : 'O serviço de IA não respondeu neste endereço. Tente novamente em instantes.'
            : isEs
              ? 'No fue posible consultar la Base Legal en este momento.'
              : 'Não foi possível consultar a Base Legal no momento.';
        const errText = json?.error || fallbackMsg;
        if (resp.status === 429 || resp.status >= 500 || resp.status === 404) {
          reportAiClientOutcome({
            route: '/api/ai/faq',
            state: 'unavailable',
            reason: errText,
            statusCode: resp.status,
            traceId: traceIdHeader,
          });
        }
        throw new Error(errText);
      }

      const validResult = json as FaqLegalAiResponse;
      const isLocalEngine =
        aiModeHeader === 'fallback_rules' || validResult.modeloUsado === 'motor-local-gratuito';
      reportAiClientOutcome({
        route: '/api/ai/faq',
        state: isLocalEngine || aiModeHeader === 'reserva' ? 'fallback' : 'operational',
        reason: isLocalEngine
          ? 'local_free_engine'
          : aiModeHeader === 'reserva'
            ? 'backup_model_active'
            : 'primary_ok',
        model: validResult.modeloUsado,
        statusCode: 200,
        traceId: traceIdHeader,
      });
      void setAiCachedResponse({
        key: cacheKey,
        endpoint: '/api/ai/faq',
        userScope: 'public_faq',
        data: validResult,
      });
      setResult(validResult);
    } catch (err) {
      const isTimeout = err instanceof DOMException && err.name === 'AbortError';
      const displayMsg = isTimeout
        ? isEs
          ? 'La consulta tardó más de lo esperado. Intenta nuevamente en unos segundos.'
          : 'A consulta demorou mais que o esperado. Tente novamente em alguns segundos.'
        : err instanceof Error
          ? err.message
          : isEs
            ? 'Error de conexión con el asistente legal.'
            : 'Erro de conexão com o assistente da Base Legal.';
      if (isTimeout || err instanceof TypeError) {
        reportAiClientOutcome({
          route: '/api/ai/faq',
          state: 'unavailable',
          reason: displayMsg,
          statusCode: isTimeout ? 504 : 0,
        });
      }
      setErrorMsg(displayMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runQuestion(question);
  };

  const coverageLabel = (c: FaqLegalAiResponse['cobertura']): string => {
    if (c === 'coberto') {
      return isEs ? 'Respuesta fundamentada en Base Legal interna' : 'Respondido pela Base Legal oficial';
    }
    if (c === 'parcial') {
      return isEs
        ? 'Base general encontrada · requiere validación de tu caso'
        : 'Base geral encontrada · requer validação do seu caso';
    }
    return isEs
      ? 'Tema fuera de la base normativa resumida'
      : 'Tema fora da base normativa resumida';
  };

  const coverageTone = (c: FaqLegalAiResponse['cobertura']): string => {
    if (c === 'coberto') return 'text-emerald-700 dark:text-emerald-400';
    if (c === 'parcial') return 'text-amber-700 dark:text-amber-400';
    return 'text-slate-600 dark:text-slate-400';
  };

  const waUrl = buildWhatsAppUrl(
    empresa.whatsapp,
    isEs
      ? `Hola, hice esta pregunta en el asistente legal del sitio y quiero validar mi caso: "${lastAsked}"`
      : `Olá, fiz esta pergunta no assistente da Base Legal do site e gostaria de validar meu caso: "${lastAsked}"`,
  );

  return (
    <div className="mt-10 rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1324] p-5 sm:p-7 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="space-y-1">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0F3D91] dark:text-[#E5C77B]">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            {isEs ? 'Asistente de Base Legal · IA' : 'Assistente da Base Legal · IA'}
          </p>
          <h3 className="font-display text-lg sm:text-xl font-bold text-[#0B1628] dark:text-white">
            {isEs
              ? '¿No encontraste tu duda? Pregunta a nuestra Base Legal Chile–Brasil'
              : 'Não encontrou sua dúvida? Pergunte à nossa Base Legal Chile–Brasil'}
          </h3>
        </div>
        {result && (
          <button
            type="button"
            onClick={() => {
              setResult(null);
              setErrorMsg(null);
              setQuestion('');
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-[#0B1628] dark:text-slate-400 dark:hover:text-white self-start sm:self-auto"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            {isEs ? 'Nueva pregunta' : 'Nova pergunta'}
          </button>
        )}
      </div>

      <AiServiceHealthMonitor variant="inline" />

      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
        <label htmlFor="faq-legal-ai-input" className="sr-only">
          {isEs ? 'Escribe tu pregunta sobre visas o residencia en Chile' : 'Digite sua dúvida sobre vistos ou residência no Chile'}
        </label>
        <input
          id="faq-legal-ai-input"
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={400}
          placeholder={
            isEs
              ? 'Ej.: ¿Cuánto tiempo tarda el RUT o puedo tramitar Mercosur en Chile?'
              : 'Ex.: Posso pedir Mercosul dentro do Chile ou trabalhar como autônomo?'
          }
          className="flex-1 px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1628] text-sm text-[#0B1628] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F3D91]/30 dark:focus:ring-[#E5C77B]/35"
        />
        <button
          type="submit"
          disabled={loading || question.trim().length < 4}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0B1628] hover:bg-[#142544] disabled:opacity-50 text-white dark:bg-[#E5C77B] dark:hover:bg-[#d8b865] dark:text-[#070E1C] text-sm font-semibold transition-colors shrink-0 cursor-pointer"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              {isEs ? 'Consultando…' : 'Consultando…'}
            </>
          ) : (
            <>
              <Send className="w-4 h-4" aria-hidden="true" />
              {isEs ? 'Consultar norma' : 'Consultar norma'}
            </>
          )}
        </button>
      </form>

      {!result && !loading && (
        <div className="space-y-2">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {isEs ? 'Preguntas frecuentes sugeridas:' : 'Sugestões rápidas para testar:'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {suggestions.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => {
                  setQuestion(item);
                  void runQuestion(item);
                }}
                className="text-left px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1628] hover:border-[#0F3D91]/50 dark:hover:border-[#E5C77B]/50 text-xs text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <p className="text-xs sm:text-sm text-rose-700 dark:text-rose-300">{errorMsg}</p>
          {lastAsked && (
            <button
              type="button"
              onClick={() => void runQuestion(lastAsked)}
              className="text-xs font-semibold text-rose-800 dark:text-rose-200 underline underline-offset-4 shrink-0"
            >
              {isEs ? 'Reintentar' : 'Tentar novamente'}
            </button>
          )}
        </div>
      )}

      {result && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1628] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <span className={`text-xs font-semibold ${coverageTone(result.cobertura)}`}>
              {coverageLabel(result.cobertura)}
            </span>
            {result.dataBaseLegal && (
              <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {isEs ? 'Base verificada:' : 'Base verificada:'} {formatDateBR(result.dataBaseLegal)}
              </span>
            )}
          </div>

          <p className="text-sm sm:text-[15px] text-[#0B1628] dark:text-slate-100 leading-relaxed whitespace-pre-line">
            {result.resposta}
          </p>

          {result.alertaImportante && (
            <div className="rounded-lg bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/40 p-3.5 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                {result.alertaImportante}
              </p>
            </div>
          )}

          {result.normasCitadas.length > 0 && (
            <div className="space-y-2 pt-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                {isEs ? 'Normas citadas en esta respuesta' : 'Normas citadas nesta resposta'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {result.normasCitadas.map((norma) => (
                  <div
                    key={norma.id}
                    className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0A111F] p-3 text-xs space-y-1"
                  >
                    <p className="font-semibold text-[#0B1628] dark:text-white leading-snug">
                      {norma.titulo}
                    </p>
                    <p className="text-slate-500 dark:text-slate-400">
                      {norma.numeroAno} · {norma.orgaoEmissor}
                    </p>
                    {(() => {
                      const safeLink = getSafeHref(norma.linkOficial);
                      if (!safeLink) return null;
                      return (
                        <a
                          href={safeLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#0F3D91] dark:text-[#60A5FA] font-medium hover:underline pt-0.5"
                        >
                          {isEs ? 'Ver fuente oficial' : 'Ver fonte oficial'}
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      );
                    })()}
                  </div>
                ))}
              </div>
            </div>
          )}

          {result.subcategoriasRelacionadas.length > 0 && (
            <p className="text-xs text-slate-600 dark:text-slate-400">
              <strong className="text-[#0B1628] dark:text-slate-200">
                {isEs ? 'Subcategorías relacionadas: ' : 'Subcategorias relacionadas: '}
              </strong>
              {result.subcategoriasRelacionadas.join(' · ')}
            </p>
          )}

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigateAction('/diagnostico')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B1628] dark:bg-[#E5C77B] text-white dark:text-[#070E1C] text-xs font-semibold hover:opacity-95 transition-opacity cursor-pointer"
            >
              {isEs ? 'Hacer Diagnóstico Gratuito' : 'Fazer Diagnóstico Gratuito'}
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-[#0B1628] dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-white/[0.05] transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              {isEs ? 'Validar mi caso por WhatsApp' : 'Validar meu caso no WhatsApp'}
            </a>
          </div>
        </div>
      )}
    </div>
  );
};
