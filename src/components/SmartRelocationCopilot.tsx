import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  ExternalLink,
  Loader2,
  MapPin,
  MessageCircle,
  RotateCcw,
  Send,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useLiveExchangeRate } from '../hooks/useLiveExchangeRate';
import type { ChileCityId } from '../types/domain';
import { reportAiClientOutcome } from '../utils/aiHealthMonitor';
import {
  computeAiCacheKey,
  getAiCachedResponse,
  setAiCachedResponse,
} from '../utils/aiIndexedDbCache';
import {
  CHILE_CITY_PROFILES,
  CHILE_MACRO_ZONES,
  getCityProfile,
} from '../utils/chileCostOfLiving';
import { buildWhatsAppUrl, getSafeHref } from '../utils/formatters';
import {
  buildContextualCopilotSuggestions,
  resolveCopilotLocalAnswer,
  type CopilotActionLink,
} from '../utils/interactiveIntelligenceEngine';
import type { SimpleHouseholdProfile } from '../utils/relocationToolsEngine';
import {
  TOOLS_SHARED_PROFILE_EVENT,
  normalizeToolsSharedProfile,
  readStoredToolsSharedProfile,
  saveStoredToolsSharedProfile,
  type ToolsSharedProfile,
} from '../utils/toolsSharedProfile';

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

interface CopilotMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  title?: string;
  source?: 'instant' | 'legal_ai' | 'error';
  metrics?: Array<{ label: string; value: string; sublabel?: string }>;
  bullets?: string[];
  actions?: CopilotActionLink[];
  alertaImportante?: string;
  normasCitadas?: CitedLegalSource[];
  subcategoriasRelacionadas?: string[];
  retryQuestion?: string;
}

export interface SmartRelocationCopilotProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  externalPrompt?: { id: number; text: string } | null;
  onConsumeExternalPrompt?: () => void;
  showMobileCtaBar?: boolean;
  defaultOpen?: boolean;
}

const HOUSEHOLD_OPTIONS: Array<{
  id: SimpleHouseholdProfile;
  labelPt: string;
  labelEs: string;
  labelEn: string;
}> = [
  { id: 'solo', labelPt: '1 pessoa', labelEs: '1 persona', labelEn: 'Solo' },
  { id: 'casal', labelPt: 'Casal', labelEs: 'Pareja', labelEn: 'Couple' },
  { id: 'familia', labelPt: 'Família', labelEs: 'Familia', labelEn: 'Family' },
];

export const SmartRelocationCopilot: React.FC<SmartRelocationCopilotProps> = ({
  currentPath,
  onNavigate,
  externalPrompt,
  onConsumeExternalPrompt,
  showMobileCtaBar = false,
  defaultOpen = false,
}) => {
  const { empresa, legalSources, visaCategories, hasDiagnosticDraft } = useApp();
  const { locale, isEsCL, pickLocale } = useLanguage();
  const { rate } = useLiveExchangeRate({ autoRefreshMs: 5 * 60 * 1000 });

  const [open, setOpen] = useState(defaultOpen);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<CopilotMessage[]>([]);
  const [sharedProfile, setSharedProfile] = useState<ToolsSharedProfile>(() =>
    readStoredToolsSharedProfile(),
  );

  const inputRef = useRef<HTMLInputElement | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const lastConsumedPromptIdRef = useRef<number | null>(null);

  const liveRatesSnapshot = useMemo(
    () => ({
      brlToClp: rate.brlToClp,
      ufClp: rate.ufClp,
      usdToClp: rate.usdClp,
      usdToBrl: rate.usdBrl,
    }),
    [rate.brlToClp, rate.ufClp, rate.usdClp, rate.usdBrl],
  );

  const activeCity = useMemo(
    () => getCityProfile(sharedProfile.cityId),
    [sharedProfile.cityId],
  );

  const suggestions = useMemo(
    () => buildContextualCopilotSuggestions(currentPath, sharedProfile, hasDiagnosticDraft),
    [currentPath, sharedProfile, hasDiagnosticDraft],
  );

  // Sync shared profile whenever updated from tools, Home, or Quick Search
  useEffect(() => {
    const syncProfile = () => {
      setSharedProfile(readStoredToolsSharedProfile());
    };
    window.addEventListener(TOOLS_SHARED_PROFILE_EVENT, syncProfile);
    window.addEventListener('storage', syncProfile);
    return () => {
      window.removeEventListener(TOOLS_SHARED_PROFILE_EVENT, syncProfile);
      window.removeEventListener('storage', syncProfile);
    };
  }, []);

  // Lock Escape to close drawer & focus input when opened
  useEffect(() => {
    if (!open) return;
    setSharedProfile(readStoredToolsSharedProfile());
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    const id = window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(id);
    };
  }, [open]);

  // Auto-scroll conversation thread when messages update
  useEffect(() => {
    if (!open) return;
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [open, messages, loading]);

  const updateProfilePatch = useCallback((patch: Partial<ToolsSharedProfile>) => {
    setSharedProfile((prev) => {
      const next = normalizeToolsSharedProfile(patch, prev);
      saveStoredToolsSharedProfile(next);
      return next;
    });
  }, []);

  const handleActionClick = useCallback(
    (action: CopilotActionLink) => {
      if (action.cityId) {
        updateProfilePatch({ cityId: action.cityId });
      }
      setOpen(false);
      onNavigate(action.path);
    },
    [onNavigate, updateProfilePatch],
  );

  const askQuestion = useCallback(
    async (rawText: string) => {
      const clean = rawText.trim();
      if (clean.length < 3 || loading) return;

      const userMsgId = `u_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setMessages((prev) => [...prev, { id: userMsgId, role: 'user', text: clean }]);
      setInput('');

      const currentProfile = readStoredToolsSharedProfile();
      const localResult = resolveCopilotLocalAnswer(clean, {
        profile: currentProfile,
        rates: liveRatesSnapshot,
      });

      if (localResult.kind === 'instant_answer') {
        if (localResult.detectedCityId) {
          updateProfilePatch({ cityId: localResult.detectedCityId });
        }
        setMessages((prev) => [
          ...prev,
          {
            id: `a_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            role: 'assistant',
            source: 'instant',
            title: localResult.title,
            text: localResult.body || '',
            metrics: localResult.metrics,
            bullets: localResult.bullets,
            actions: localResult.actions,
          },
        ]);
        return;
      }

      // Delegate SERMIG / Ley 21.325 / legal questions to the real server-side Gemini endpoint
      setLoading(true);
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
        let validResult: FaqLegalAiResponse | null = cached ? cached.data : null;

        if (!validResult) {
          const controller = new AbortController();
          const timeoutId = window.setTimeout(() => controller.abort(), 45000);
          try {
            const resp = await fetch('/api/ai/faq', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
              },
              body: JSON.stringify(payload),
              signal: controller.signal,
            });
            const bodyText = await resp.text().catch(() => '');
            let json: (Partial<FaqLegalAiResponse> & { error?: string }) | null = null;
            if (bodyText) {
              try {
                json = JSON.parse(bodyText) as Partial<FaqLegalAiResponse> & { error?: string };
              } catch {
                json = null;
              }
            }
            const aiModeHeader = (resp.headers.get('x-ai-mode') || '').toLowerCase();
            const traceIdHeader = resp.headers.get('x-ai-trace-id') || undefined;

            if (!resp.ok || !json || typeof json.resposta !== 'string' || !json.resposta.trim()) {
              const errMsg =
                json?.error ||
                (isEsCL
                  ? 'No fue posible consultar la Base Legal en este momento.'
                  : 'Não foi possível consultar a Base Legal no momento.');
              if (resp.status === 429 || resp.status >= 500 || resp.status === 404) {
                reportAiClientOutcome({
                  route: '/api/ai/faq',
                  state: 'unavailable',
                  reason: errMsg,
                  statusCode: resp.status,
                  traceId: traceIdHeader,
                });
              }
              throw new Error(errMsg);
            }

            validResult = json as FaqLegalAiResponse;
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
          } finally {
            window.clearTimeout(timeoutId);
          }
        }

        setMessages((prev) => [
          ...prev,
          {
            id: `ai_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            role: 'assistant',
            source: 'legal_ai',
            title: isEsCL
              ? 'Base Legal Oficial · Ley 21.325 & SERMIG'
              : 'Base Legal Oficial · Ley 21.325 & SERMIG',
            text: validResult!.resposta,
            alertaImportante: validResult!.alertaImportante,
            normasCitadas: validResult!.normasCitadas || [],
            subcategoriasRelacionadas: validResult!.subcategoriasRelacionadas || [],
            actions: [
              {
                label: isEsCL ? 'Hacer Diagnóstico Gratuito' : 'Fazer Diagnóstico Gratuito',
                path: '/diagnostico',
                emphasis: 'primary',
              },
              {
                label: isEsCL ? 'Abrir Radar SERMIG' : 'Abrir Radar SERMIG',
                path: '/ferramentas?tool=radar_risco',
                emphasis: 'secondary',
              },
            ],
          },
        ]);
      } catch (err) {
        const isTimeout = err instanceof DOMException && err.name === 'AbortError';
        const displayMsg = isTimeout
          ? isEsCL
            ? 'La consulta tardó más de lo esperado. Intenta nuevamente.'
            : 'A consulta demorou mais que o esperado. Tente novamente.'
          : err instanceof Error
            ? err.message
            : isEsCL
              ? 'Error de conexión con la Base Legal.'
              : 'Erro de conexão ao consultar a Base Legal.';
        setMessages((prev) => [
          ...prev,
          {
            id: `err_${Date.now()}`,
            role: 'assistant',
            source: 'error',
            text: displayMsg,
            retryQuestion: clean,
          },
        ]);
      } finally {
        setLoading(false);
      }
    },
    [
      loading,
      liveRatesSnapshot,
      updateProfilePatch,
      locale,
      empresa.ultimaRevisaoNormativa,
      legalSources,
      visaCategories,
      isEsCL,
    ],
  );

  // Accept handoff questions from Ctrl+K Quick Search
  useEffect(() => {
    if (!externalPrompt || externalPrompt.id === lastConsumedPromptIdRef.current) return;
    lastConsumedPromptIdRef.current = externalPrompt.id;
    setOpen(true);
    onConsumeExternalPrompt?.();
    void askQuestion(externalPrompt.text);
  }, [externalPrompt, onConsumeExternalPrompt, askQuestion]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void askQuestion(input);
  };

  const waUrl = buildWhatsAppUrl(
    empresa.whatsapp,
    isEsCL
      ? `Hola, estoy usando el Asistente Inteligente de D&M Integra Chile (ciudad objetivo: ${activeCity.shortName}) y quiero validar mi proceso.`
      : `Olá, estou usando o Assistente Inteligente da D&M Integra Chile (cidade de interesse: ${activeCity.shortName}) e gostaria de validar meu plano.`,
  );

  return (
    <>
      {/* Botão flutuante discreto e claro no canto inferior direito */}
      {!open && (
        <button
          type="button"
          data-testid="smart-copilot-trigger"
          onClick={() => setOpen(true)}
          aria-label={pickLocale({
            'pt-BR': 'Abrir Assistente Inteligente D&M',
            'es-CL': 'Abrir Asistente Inteligente D&M',
            'en-US': 'Open D&M Smart Assistant',
            'fr-FR': 'Ouvrir l’Assistant Intelligent D&M',
            'it-IT': 'Apri Assistente Intelligente D&M',
          })}
          className={`fixed right-3.5 md:right-4 z-40 inline-flex items-center justify-center md:gap-2 w-11 h-11 md:w-auto md:h-auto md:px-4 md:py-2.5 rounded-full md:rounded-xl bg-[#0B1628] hover:bg-[#132440] text-white dark:bg-[#E5C77B] dark:hover:bg-[#F0D692] dark:text-[#070E1C] border border-white/15 dark:border-[#C9A86A] shadow-[0_12px_30px_-10px_rgba(7,14,28,0.45)] transition-colors no-print cursor-pointer whitespace-nowrap shrink-0 ${
            showMobileCtaBar ? 'bottom-20 md:bottom-6' : 'bottom-5 md:bottom-6'
          }`}
        >
          <Sparkles className="w-4 h-4 text-[#E5C77B] dark:text-[#070E1C] shrink-0" aria-hidden="true" />
          <span className="hidden md:inline text-xs font-semibold tracking-tight">
            {pickLocale({
              'pt-BR': 'Assistente D&M',
              'es-CL': 'Asistente D&M',
              'en-US': 'D&M Assistant',
              'fr-FR': 'Assistant D&M',
              'it-IT': 'Assistente D&M',
            })}
          </span>
        </button>
      )}

      {/* Drawer lateral do Assistente Inteligente */}
      {open && (
        <div
          className="fixed inset-0 z-50 bg-[#071422]/60 backdrop-blur-[2px] flex justify-end no-print"
          role="dialog"
          aria-modal="true"
          aria-label={pickLocale({
            'pt-BR': 'Assistente Inteligente D&M Integra Chile',
            'es-CL': 'Asistente Inteligente D&M Integra Chile',
            'en-US': 'D&M Integra Chile Smart Assistant',
            'fr-FR': 'Assistant Intelligent D&M Integra Chile',
            'it-IT': 'Assistente Intelligente D&M Integra Chile',
          })}
          onClick={() => setOpen(false)}
        >
          <div
            data-testid="smart-copilot-drawer"
            className="w-full max-w-md h-full bg-white dark:bg-[#0B1220] border-l border-[#E5DFD2] dark:border-[#1E2E47] shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Cabeçalho */}
            <div className="px-5 py-4 bg-[#070E1C] text-white border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#E5C77B]">
                  <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                  {pickLocale({
                    'pt-BR': 'Inteligência de Mudança · 27 Cidades & SERMIG',
                    'es-CL': 'Inteligencia Migratoria · 27 Ciudades & SERMIG',
                    'en-US': 'Relocation Intelligence · 27 Cities & SERMIG',
                    'fr-FR': 'Intelligence Installation · 27 Villes & SERMIG',
                    'it-IT': 'Intelligenza Trasferimento · 27 Città & SERMIG',
                  })}
                </p>
                <h2 className="font-display text-base font-bold text-white truncate mt-0.5">
                  {pickLocale({
                    'pt-BR': 'Assistente Inteligente D&M',
                    'es-CL': 'Asistente Inteligente D&M',
                    'en-US': 'D&M Smart Assistant',
                    'fr-FR': 'Assistant Intelligent D&M',
                    'it-IT': 'Assistente Intelligente D&M',
                  })}
                </h2>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setMessages([])}
                    aria-label={pickLocale({
                      'pt-BR': 'Limpar conversa',
                      'es-CL': 'Limpiar conversación',
                      'en-US': 'Clear conversation',
                      'fr-FR': 'Effacer la conversation',
                      'it-IT': 'Cancella conversazione',
                    })}
                    className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label={pickLocale({
                    'pt-BR': 'Fechar assistente',
                    'es-CL': 'Cerrar asistente',
                    'en-US': 'Close assistant',
                    'fr-FR': 'Fermer l’assistant',
                    'it-IT': 'Chiudi assistente',
                  })}
                  className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Barra de contexto sincronizada ao vivo (Cidade + Perfil Familiar) */}
            <div className="px-4 py-3 bg-[#F8FAFC] dark:bg-[#0D1628] border-b border-[#E5E7EB] dark:border-[#1E2E47] space-y-2.5 shrink-0">
              <div className="flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#E5C77B] shrink-0" aria-hidden="true" />
                <label htmlFor="copilot-city-select" className="sr-only">
                  {pickLocale({
                    'pt-BR': 'Cidade alvo sincronizada',
                    'es-CL': 'Ciudad objetivo sincronizada',
                    'en-US': 'Synced target city',
                    'fr-FR': 'Ville cible synchronisée',
                    'it-IT': 'Città target sincronizzata',
                  })}
                </label>
                <select
                  id="copilot-city-select"
                  value={sharedProfile.cityId}
                  onChange={(e) => updateProfilePatch({ cityId: e.target.value as ChileCityId })}
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#070E1C] text-xs font-semibold text-[#0B1628] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F3D91]/30"
                >
                  {CHILE_MACRO_ZONES.map((zone) => {
                    const zoneCities = CHILE_CITY_PROFILES.filter((c) => c.macroZone === zone.id);
                    if (zoneCities.length === 0) return null;
                    return (
                      <optgroup key={zone.id} label={zone.label}>
                        {zoneCities.map((city) => (
                          <option key={city.id} value={city.id}>
                            {city.shortName} · {city.region}
                          </option>
                        ))}
                      </optgroup>
                    );
                  })}
                </select>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <Users className="w-3 h-3 shrink-0" aria-hidden="true" />
                  {pickLocale({
                    'pt-BR': 'Perfil sincronizado:',
                    'es-CL': 'Perfil sincronizado:',
                    'en-US': 'Synced profile:',
                    'fr-FR': 'Profil synchronisé :',
                    'it-IT': 'Profilo sincronizzato:',
                  })}
                </span>
                <div
                  role="group"
                  aria-label="Perfil familiar do assistente"
                  className="inline-flex rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#070E1C] p-0.5"
                >
                  {HOUSEHOLD_OPTIONS.map((opt) => {
                    const active = sharedProfile.household === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateProfilePatch({ household: opt.id })}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-[#0B1628] dark:bg-[#E5C77B] text-white dark:text-[#070E1C]'
                            : 'text-slate-600 dark:text-slate-300 hover:text-[#0B1628] dark:hover:text-white'
                        }`}
                      >
                        {isEsCL ? opt.labelEs : locale === 'en-US' ? opt.labelEn : opt.labelPt}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Thread de conversa */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
              {messages.length === 0 ? (
                <div className="space-y-4">
                  <div className="rounded-xl border border-[#E5DFD2] dark:border-[#1E2E47] bg-[#FAF9F6] dark:bg-[#0E172A] p-4 space-y-2">
                    <p className="text-xs font-semibold text-[#0B1628] dark:text-white">
                      {pickLocale({
                        'pt-BR': `Tudo conectado ao câmbio de hoje (R$ 1 = CLP ${rate.brlToClp.toFixed(1).replace('.', ',')})`,
                        'es-CL': `Todo conectado al cambio de hoy (R$ 1 = CLP ${rate.brlToClp.toFixed(1).replace('.', ',')})`,
                        'en-US': `Live rates synced (R$ 1 = CLP ${rate.brlToClp.toFixed(1)})`,
                        'fr-FR': `Taux en direct synchronisé (R$ 1 = CLP ${rate.brlToClp.toFixed(1)})`,
                        'it-IT': `Cambio in diretta sincronizzato (R$ 1 = CLP ${rate.brlToClp.toFixed(1)})`,
                      })}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {pickLocale({
                        'pt-BR':
                          'Compare qualquer uma das 27 cidades do Chile, converta valores em BRL/CLP/UF/USD ou tire dúvidas sobre vistos SERMIG e Ley 21.325. Mudar a cidade acima atualiza as ferramentas automaticamente.',
                        'es-CL':
                          'Compara cualquiera de las 27 ciudades de Chile, convierte montos BRL/CLP/UF/USD o consulta sobre visas SERMIG y Ley 21.325. Cambiar la ciudad actualiza las herramientas al instante.',
                        'en-US':
                          'Compare any of the 27 Chilean cities, convert BRL/CLP/UF/USD live, or ask about SERMIG visas and Law 21.325. Changing the city above syncs all tools instantly.',
                        'fr-FR':
                          'Comparez les 27 villes du Chili, convertissez BRL/CLP/UF/USD en direct ou posez vos questions SERMIG et Loi 21.325.',
                        'it-IT':
                          'Confronta le 27 città del Cile, converti BRL/CLP/UF/USD in tempo reale o chiedi informazioni su visti SERMIG e Legge 21.325.',
                      })}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400">
                      {pickLocale({
                        'pt-BR': 'Sugestões inteligentes para agora',
                        'es-CL': 'Sugerencias inteligentes para ahora',
                        'en-US': 'Smart suggestions for this page',
                        'fr-FR': 'Suggestions intelligentes',
                        'it-IT': 'Suggerimenti intelligenti',
                      })}
                    </p>
                    <div className="space-y-2">
                      {suggestions.map((chip) => (
                        <button
                          key={chip.prompt}
                          type="button"
                          onClick={() => void askQuestion(chip.prompt)}
                          className="w-full text-left px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0E172A] hover:border-[#0F3D91]/50 dark:hover:border-[#E5C77B]/50 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                        >
                          <span className="text-xs font-medium text-[#0B1628] dark:text-slate-200 leading-snug">
                            {chip.label}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                messages.map((msg) => {
                  if (msg.role === 'user') {
                    return (
                      <div key={msg.id} className="flex justify-end">
                        <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-[#0B1628] dark:bg-[#1B3156] text-white px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed">
                          {msg.text}
                        </div>
                      </div>
                    );
                  }

                  if (msg.source === 'error') {
                    return (
                      <div
                        key={msg.id}
                        role="alert"
                        className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-3.5 space-y-2"
                      >
                        <p className="text-xs text-rose-700 dark:text-rose-300 leading-relaxed">
                          {msg.text}
                        </p>
                        {msg.retryQuestion && (
                          <button
                            type="button"
                            onClick={() => void askQuestion(msg.retryQuestion!)}
                            className="text-xs font-semibold text-rose-800 dark:text-rose-200 underline underline-offset-4 cursor-pointer"
                          >
                            {isEsCL ? 'Reintentar' : 'Tentar novamente'}
                          </button>
                        )}
                      </div>
                    );
                  }

                  return (
                    <div
                      key={msg.id}
                      data-testid={`copilot-msg-${msg.source || 'instant'}`}
                      className="rounded-xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-[#F8FAFC] dark:bg-[#0D1628] p-4 space-y-3"
                    >
                      {msg.title && (
                        <p className="text-xs font-bold text-[#0F3D91] dark:text-[#E5C77B] leading-snug">
                          {msg.title}
                        </p>
                      )}

                      {msg.metrics && msg.metrics.length > 0 && (
                        <div className="grid grid-cols-2 gap-2">
                          {msg.metrics.map((metric) => (
                            <div
                              key={`${msg.id}_${metric.label}`}
                              className="rounded-lg border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#070E1C] p-2.5 min-w-0"
                            >
                              <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                                {metric.label}
                              </p>
                              <p className="font-mono text-xs sm:text-sm font-bold text-[#0B1628] dark:text-white tabular-nums mt-0.5 truncate">
                                {metric.value}
                              </p>
                              {metric.sublabel && (
                                <p className="font-mono text-[10px] text-slate-500 dark:text-slate-400 tabular-nums truncate">
                                  {metric.sublabel}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      <p className="text-xs sm:text-[13px] text-[#0B1628] dark:text-slate-100 leading-relaxed whitespace-pre-line">
                        {msg.text}
                      </p>

                      {msg.bullets && msg.bullets.length > 0 && (
                        <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                          {msg.bullets.map((bullet, bIdx) => (
                            <li key={`${msg.id}_b_${bIdx}`} className="flex items-start gap-2 leading-snug">
                              <span
                                aria-hidden="true"
                                className="mt-1.5 w-1 h-1 rounded-full bg-[#0F3D91] dark:bg-[#E5C77B] shrink-0"
                              />
                              <span>{bullet}</span>
                            </li>
                          ))}
                        </ul>
                      )}

                      {msg.alertaImportante && (
                        <div className="rounded-lg bg-amber-50/90 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/45 p-2.5 flex items-start gap-2">
                          <AlertTriangle
                            className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <p className="text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed">
                            {msg.alertaImportante}
                          </p>
                        </div>
                      )}

                      {msg.normasCitadas && msg.normasCitadas.length > 0 && (
                        <div className="space-y-1.5 pt-1">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                            <BookOpen className="w-3 h-3" aria-hidden="true" />
                            {isEsCL ? 'Normas citadas' : 'Normas citadas'}
                          </p>
                          <div className="space-y-1.5">
                            {msg.normasCitadas.slice(0, 3).map((norma) => {
                              const safeLink = getSafeHref(norma.linkOficial);
                              return (
                                <div
                                  key={norma.id}
                                  className="rounded-lg border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#070E1C] px-2.5 py-2 text-[11px]"
                                >
                                  <p className="font-semibold text-[#0B1628] dark:text-white leading-snug">
                                    {norma.titulo}
                                  </p>
                                  <p className="text-slate-500 dark:text-slate-400">
                                    {norma.numeroAno} · {norma.orgaoEmissor}
                                  </p>
                                  {safeLink && (
                                    <a
                                      href={safeLink}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-[#0F3D91] dark:text-[#60A5FA] font-medium hover:underline mt-0.5"
                                    >
                                      {isEsCL ? 'Fuente oficial' : 'Fonte oficial'}
                                      <ExternalLink className="w-2.5 h-2.5" aria-hidden="true" />
                                    </a>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {msg.actions && msg.actions.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1.5">
                          {msg.actions.map((act) => (
                            <button
                              key={`${msg.id}_${act.path}_${act.label}`}
                              type="button"
                              onClick={() => handleActionClick(act)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                act.emphasis === 'primary'
                                  ? 'bg-[#0B1628] dark:bg-[#E5C77B] text-white dark:text-[#070E1C] hover:opacity-95'
                                  : 'border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#070E1C] text-[#0B1628] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#132036]'
                              }`}
                            >
                              {act.label}
                              <ArrowRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}

              {loading && (
                <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-[#F8FAFC] dark:bg-[#0D1628] px-4 py-3 flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300">
                  <Loader2 className="w-4 h-4 animate-spin text-[#0F3D91] dark:text-[#E5C77B] shrink-0" />
                  <span>
                    {isEsCL
                      ? 'Consultando Base Legal SERMIG / Ley 21.325…'
                      : 'Consultando Base Legal SERMIG / Ley 21.325…'}
                  </span>
                </div>
              )}

              <div ref={scrollEndRef} />
            </div>

            {/* Formulário de entrada + atalho WhatsApp */}
            <div className="p-4 border-t border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0B1220] space-y-2.5 shrink-0">
              <form onSubmit={handleSubmit} className="flex items-center gap-2">
                <label htmlFor="smart-copilot-input" className="sr-only">
                  {pickLocale({
                    'pt-BR': 'Pergunte sobre cidades, câmbio ou vistos do Chile',
                    'es-CL': 'Pregunta sobre ciudades, cambio o visas de Chile',
                    'en-US': 'Ask about Chilean cities, currency, or visas',
                    'fr-FR': 'Posez une question sur les villes, devises ou visas du Chili',
                    'it-IT': 'Chiedi informazioni su città, cambio o visti in Cile',
                  })}
                </label>
                <input
                  ref={inputRef}
                  id="smart-copilot-input"
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  maxLength={400}
                  placeholder={pickLocale({
                    'pt-BR': 'Ex: Compare Osorno vs Puerto Varas, R$ 10.000 ou Visto Mercosul...',
                    'es-CL': 'Ej: Compara Osorno vs Puerto Varas, 25 UF o Visa Mercosur...',
                    'en-US': 'Ex: Compare Osorno vs Puerto Varas, US$ 2500, or Mercosur visa...',
                    'fr-FR': 'Ex. Comparez Osorno vs Puerto Varas, 25 UF ou visa Mercosur...',
                    'it-IT': 'Es. Confronta Osorno vs Puerto Varas, 25 UF o visto Mercosur...',
                  })}
                  className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border border-[#D1D5DB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#070E1C] text-xs sm:text-sm text-[#0B1628] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F3D91]/30 dark:focus:ring-[#E5C77B]/35"
                />
                <button
                  type="submit"
                  disabled={loading || input.trim().length < 3}
                  aria-label={isEsCL ? 'Enviar pregunta' : 'Enviar pergunta'}
                  className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#0B1628] hover:bg-[#142544] disabled:opacity-45 text-white dark:bg-[#E5C77B] dark:hover:bg-[#F0D692] dark:text-[#070E1C] transition-colors shrink-0 cursor-pointer"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>

              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="truncate">
                  {pickLocale({
                    'pt-BR': 'Atalho global: Ctrl+K para busca instantânea',
                    'es-CL': 'Atajo global: Ctrl+K para búsqueda rápida',
                    'en-US': 'Global shortcut: Ctrl+K for instant search',
                    'fr-FR': 'Raccourci : Ctrl+K pour la recherche rapide',
                    'it-IT': 'Scorciatoia: Ctrl+K per la ricerca rapida',
                  })}
                </span>
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0"
                >
                  <MessageCircle className="w-3 h-3" aria-hidden="true" />
                  WhatsApp
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
