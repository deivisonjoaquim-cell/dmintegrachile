import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Check,
  Compass,
  FileCheck2,
  Landmark,
  LayoutGrid,
  Lock,
  LogOut,
  Map,
  MessageCircle,
  RefreshCw,
  RotateCcw,
  Scale,
  Share2,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import { SkeletonBlock, useSeoMetadata } from '../components/ui/DesignSystem';
import { useApp } from '../contexts/AppContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useLiveExchangeRate } from '../hooks/useLiveExchangeRate';
import {
  formatBrlToClpLabel,
  formatExchangeRateUpdatedLabel,
} from '../services/exchangeRateService';
import type { ChileCityId } from '../types/domain';
import type { ExtendedToolId, LeadMagnetDossierPayload } from '../utils/breakthroughToolsEngine';
import { CHILE_CITY_PROFILES, formatBrl, formatClp, getCityProfile } from '../utils/chileCostOfLiving';
import { trackFunnelEvent } from '../utils/analyticsTracker';
import { buildWhatsAppUrl } from '../utils/formatters';
import { PLANNER_ROUTE_META, type SimpleHouseholdProfile } from '../utils/relocationToolsEngine';
import type { VisaQuizAnswers } from '../utils/strategicUpgradesEngine';
import {
  TOOLS_ACCESS_STORAGE_KEY,
  clearToolRegisteredProfile,
  isToolPreviewAvailable,
  readToolRegisteredProfile,
  resolveEffectiveToolRegistrant,
  type ToolRegisteredProfile,
} from '../utils/toolsAccessGate';
import {
  TOOL_GOAL_SHORTCUTS,
  TOOL_PILLARS,
  VALID_TOOL_IDS,
  getLocalizedPillarText,
  getLocalizedToolText,
  getToolEntry,
  getToolsByPillar,
  type ToolPillarId,
} from '../utils/toolsCatalog';
import {
  DEFAULT_TOOLS_SHARED_PROFILE,
  TOOLS_SHARED_PROFILE_EVENT,
  normalizeToolsSharedProfile,
  readStoredToolsSharedProfile,
  saveStoredToolsSharedProfile,
  type ToolsSharedProfile,
} from '../utils/toolsSharedProfile';
import {
  areVisaQuizAnswersDefault,
  buildDefaultVisaQuizAnswers,
  clearStoredVisaQuizDraft,
  formatShortDraftTime,
  readStoredVisaQuizDraft,
  saveStoredVisaQuizDraft,
} from '../utils/toolsDraftStorage';
import {
  BrazilChileTaxResidencyTool,
  ChileCityMatcherTool,
  ChileInteractiveMapExplorer,
  DocumentFeeEstimatorTool,
  RelocationTimelinePlanner,
  SalaryPurchasingPowerTool,
  SermigRiskScannerTool,
  ToolsRegistrationGate,
  VisaQuizComparatorTool,
} from '../components/tools';
import { lazyWithRetry } from '../utils/dynamicImportRecovery';

const BrlClpHistoryChart = lazyWithRetry(() =>
  import('../components/exchange/BrlClpHistoryChart').then((m) => ({ default: m.BrlClpHistoryChart })),
);
const LeadMagnetPdfModal = lazyWithRetry(() =>
  import('../components/tools/LeadMagnetPdfModal').then((m) => ({ default: m.LeadMagnetPdfModal })),
);
const TotalMoveCapitalSimulator = lazyWithRetry(() =>
  import('../components/tools/TotalMoveCapitalSimulator').then((m) => ({ default: m.TotalMoveCapitalSimulator })),
);

interface FerramentasPageProps {
  onNavigate: (path: string) => void;
}

const TOOL_ICON_MAP: Record<ExtendedToolId, React.ComponentType<{ className?: string }>> = {
  quiz_visto: Sparkles,
  radar_risco: ShieldAlert,
  embarque: Calendar,
  checklist: FileCheck2,
  mapa_chile: Map,
  cidades: Compass,
  capital_total: Landmark,
  renda: Scale,
  residencia_fiscal: ShieldCheck,
};

const PILLAR_ICON_MAP: Record<ToolPillarId, React.ComponentType<{ className?: string }>> = {
  visto_seguranca: ShieldAlert,
  destinos_chile: Map,
  financas_cambio: Landmark,
};

const VALID_CITY_IDS = new Set<ChileCityId>(CHILE_CITY_PROFILES.map((c) => c.id));

function readUrlSearchParams(): URLSearchParams {
  if (typeof window === 'undefined') return new URLSearchParams();
  const hashQuery = window.location.hash.includes('?')
    ? window.location.hash.slice(window.location.hash.indexOf('?'))
    : '';
  return new URLSearchParams(hashQuery || window.location.search);
}

function readInitialToolFromUrl(): ExtendedToolId {
  const raw = readUrlSearchParams().get('tool') as ExtendedToolId | null;
  if (raw && VALID_TOOL_IDS.includes(raw)) return raw;
  return 'quiz_visto';
}

function readProfilePatchFromUrl(): Partial<ToolsSharedProfile> {
  const params = readUrlSearchParams();
  const patch: Partial<ToolsSharedProfile> = {};
  const cityRaw = params.get('city') as ChileCityId | null;
  if (cityRaw && VALID_CITY_IDS.has(cityRaw)) {
    patch.cityId = cityRaw;
  }
  const householdRaw = params.get('household') as SimpleHouseholdProfile | null;
  if (householdRaw === 'solo' || householdRaw === 'casal' || householdRaw === 'familia') {
    patch.household = householdRaw;
  }
  return patch;
}

export const FerramentasPage: React.FC<FerramentasPageProps> = ({ onNavigate }) => {
  const { empresa, firebaseUser, userProfile, authLoading } = useApp();
  const { locale, pickLocale } = useLanguage();
  const { rate, loading, refresh } = useLiveExchangeRate({ autoRefreshMs: 5 * 60 * 1000 });
  const [activeTool, setActiveTool] = useState<ExtendedToolId>(readInitialToolFromUrl);
  const [showAllToolsMap, setShowAllToolsMap] = useState(false);
  const [pdfDossier, setPdfDossier] = useState<LeadMagnetDossierPayload | null>(null);
  const [copiedToolLink, setCopiedToolLink] = useState(false);
  const copiedTimerRef = useRef<number | null>(null);
  const [storedRegistrant, setStoredRegistrant] = useState<ToolRegisteredProfile | null>(() =>
    readToolRegisteredProfile(),
  );
  const [sharedProfile, setSharedProfile] = useState<ToolsSharedProfile>(() => {
    const stored = readStoredToolsSharedProfile();
    const urlPatch = readProfilePatchFromUrl();
    return Object.keys(urlPatch).length > 0
      ? normalizeToolsSharedProfile(urlPatch, stored)
      : stored;
  });
  const [initialQuizDraft] = useState(() =>
    readStoredVisaQuizDraft(buildDefaultVisaQuizAnswers(sharedProfile)),
  );
  const [quizAnswers, setQuizAnswers] = useState<VisaQuizAnswers>(
    () => initialQuizDraft?.answers ?? buildDefaultVisaQuizAnswers(sharedProfile),
  );
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(
    () => initialQuizDraft?.updatedAt ?? null,
  );
  const quizDraftSaveTimerRef = useRef<number | null>(null);
  const [gateOpenForPreview, setGateOpenForPreview] = useState(false);
  const [gateReason, setGateReason] = useState<'tool' | 'pdf' | 'unlock_all'>('tool');
  const [pendingPdfAfterAuth, setPendingPdfAfterAuth] =
    useState<LeadMagnetDossierPayload | null>(null);
  const [pendingToolAfterAuth, setPendingToolAfterAuth] = useState<ExtendedToolId | null>(null);
  const interactedPreviewStepsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const urlPatch = readProfilePatchFromUrl();
    if (Object.keys(urlPatch).length > 0) {
      const merged = normalizeToolsSharedProfile(urlPatch, readStoredToolsSharedProfile());
      saveStoredToolsSharedProfile(merged);
    }
  }, []);

  const handleUpdateSharedProfile = useCallback((patch: Partial<ToolsSharedProfile>) => {
    setSharedProfile((prev) => {
      const next = normalizeToolsSharedProfile(patch, prev);
      saveStoredToolsSharedProfile(next);
      return next;
    });
  }, []);

  const handleResetSharedProfile = useCallback(() => {
    const fresh = { ...DEFAULT_TOOLS_SHARED_PROFILE };
    setSharedProfile(fresh);
    saveStoredToolsSharedProfile(fresh);
  }, []);

  const handleClearSavedDraft = useCallback(() => {
    clearStoredVisaQuizDraft();
    const freshProfile = { ...DEFAULT_TOOLS_SHARED_PROFILE };
    setSharedProfile(freshProfile);
    saveStoredToolsSharedProfile(freshProfile);
    setQuizAnswers(buildDefaultVisaQuizAnswers(freshProfile));
    setDraftSavedAt(null);
  }, []);

  useEffect(() => {
    const baseline = buildDefaultVisaQuizAnswers(sharedProfile);
    if (areVisaQuizAnswersDefault(quizAnswers, baseline) && !draftSavedAt) {
      return;
    }
    if (quizDraftSaveTimerRef.current !== null) {
      window.clearTimeout(quizDraftSaveTimerRef.current);
    }
    quizDraftSaveTimerRef.current = window.setTimeout(() => {
      if (areVisaQuizAnswersDefault(quizAnswers, buildDefaultVisaQuizAnswers(DEFAULT_TOOLS_SHARED_PROFILE))) {
        clearStoredVisaQuizDraft();
        setDraftSavedAt(null);
      } else {
        const saved = saveStoredVisaQuizDraft(quizAnswers);
        if (saved?.updatedAt) {
          setDraftSavedAt(saved.updatedAt);
        }
      }
      quizDraftSaveTimerRef.current = null;
    }, 250);
    return () => {
      if (quizDraftSaveTimerRef.current !== null) {
        window.clearTimeout(quizDraftSaveTimerRef.current);
        quizDraftSaveTimerRef.current = null;
      }
    };
  }, [quizAnswers, sharedProfile, draftSavedAt]);

  useEffect(() => {
    const syncFromUrl = () => {
      setActiveTool(readInitialToolFromUrl());
      const urlPatch = readProfilePatchFromUrl();
      if (Object.keys(urlPatch).length > 0) {
        setSharedProfile((prev) => {
          const next = normalizeToolsSharedProfile(urlPatch, prev);
          if (next.cityId !== prev.cityId || next.household !== prev.household) {
            saveStoredToolsSharedProfile(next);
          }
          return next;
        });
      }
    };
    const syncSharedProfileEvent = () => {
      setSharedProfile(readStoredToolsSharedProfile());
    };
    const syncStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === TOOLS_ACCESS_STORAGE_KEY) {
        setStoredRegistrant(readToolRegisteredProfile());
      }
      setSharedProfile(readStoredToolsSharedProfile());
    };
    window.addEventListener('popstate', syncFromUrl);
    window.addEventListener('hashchange', syncFromUrl);
    window.addEventListener(TOOLS_SHARED_PROFILE_EVENT, syncSharedProfileEvent);
    window.addEventListener('storage', syncStorage);
    return () => {
      window.removeEventListener('popstate', syncFromUrl);
      window.removeEventListener('hashchange', syncFromUrl);
      window.removeEventListener(TOOLS_SHARED_PROFILE_EVENT, syncSharedProfileEvent);
      window.removeEventListener('storage', syncStorage);
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, []);

  const activeRegistrant = useMemo(
    () =>
      resolveEffectiveToolRegistrant({
        userProfile,
        firebaseUser,
        storedProfile: storedRegistrant,
      }),
    [userProfile, firebaseUser, storedRegistrant],
  );
  const isToolsUnlocked = Boolean(activeRegistrant);
  const isResolvingAccess = authLoading && !storedRegistrant;
  const isPreviewToolActive = isToolPreviewAvailable(activeTool);
  const shouldShowGate = !isToolsUnlocked && (!isPreviewToolActive || gateOpenForPreview);

  const handlePreviewInteract = useCallback(
    (step: string) => {
      if (isToolsUnlocked) return;
      if (interactedPreviewStepsRef.current.has(step)) return;
      interactedPreviewStepsRef.current.add(step);
      trackFunnelEvent('tool_preview_interact', {
        tool_id: 'quiz_visto',
        source_surface: 'ferramentas_preview',
        locale,
        step,
      });
    },
    [isToolsUnlocked, locale],
  );

  const handleRequestUnlock = useCallback(
    (
      reason: 'pdf' | 'tool' | 'unlock_all',
      targetTool?: ExtendedToolId,
      pdfPayload?: LeadMagnetDossierPayload,
    ) => {
      setGateReason(reason);
      setPendingToolAfterAuth(targetTool ?? null);
      setPendingPdfAfterAuth(pdfPayload ?? null);
      setGateOpenForPreview(true);
      trackFunnelEvent('tool_gate_open', {
        tool_id: targetTool || activeTool,
        source_surface:
          reason === 'pdf'
            ? 'preview_pdf_btn'
            : reason === 'unlock_all'
              ? 'preview_unlock_strip'
              : 'preview_tool_cta',
        locale,
      });
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [activeTool, locale],
  );

  const handleRegistered = (profile: ToolRegisteredProfile) => {
    if (profile.authMethod === 'form') {
      setStoredRegistrant(profile);
    }
    setGateOpenForPreview(false);
    const targetTool = pendingToolAfterAuth;
    const targetPdf = pendingPdfAfterAuth;
    setPendingToolAfterAuth(null);
    setPendingPdfAfterAuth(null);

    if (targetTool && targetTool !== activeTool) {
      setActiveTool(targetTool);
      if (typeof window !== 'undefined') {
        const nextUrl = window.location.hash.startsWith('#/')
          ? `${window.location.pathname}#/ferramentas?tool=${targetTool}`
          : `/ferramentas?tool=${targetTool}`;
        window.history.replaceState({}, '', nextUrl);
      }
    }
    if (targetPdf) {
      setPdfDossier(targetPdf);
    }
  };

  const handleSwitchRegistration = () => {
    clearToolRegisteredProfile();
    setStoredRegistrant(null);
    setGateOpenForPreview(false);
    setPendingPdfAfterAuth(null);
    setPendingToolAfterAuth(null);
  };

  const handleSelectTool = useCallback(
    (toolId: ExtendedToolId) => {
      setActiveTool(toolId);
      setCopiedToolLink(false);
      if (!isToolsUnlocked && !isToolPreviewAvailable(toolId)) {
        setGateReason('tool');
        setPendingToolAfterAuth(toolId);
        setPendingPdfAfterAuth(null);
        setGateOpenForPreview(true);
        trackFunnelEvent('tool_gate_open', {
          tool_id: toolId,
          source_surface: 'ferramentas_tab',
          locale,
        });
      } else {
        setGateOpenForPreview(false);
      }
      if (typeof window !== 'undefined') {
        const nextUrl = window.location.hash.startsWith('#/')
          ? `${window.location.pathname}#/ferramentas?tool=${toolId}`
          : `/ferramentas?tool=${toolId}`;
        window.history.replaceState({}, '', nextUrl);
      }
    },
    [isToolsUnlocked, locale],
  );

  const activeEntry = getToolEntry(activeTool);
  const activeEntryText = getLocalizedToolText(activeEntry, locale);
  const activePillarId = activeEntry.pillarId;
  const activePillarTools = getToolsByPillar(activePillarId);
  const nextSuggestedEntry = getToolEntry(activeEntry.nextSuggestedToolId);
  const nextSuggestedText = getLocalizedToolText(nextSuggestedEntry, locale);
  const NextToolIcon = TOOL_ICON_MAP[nextSuggestedEntry.id];
  const syncedCity = getCityProfile(sharedProfile.cityId);

  useSeoMetadata({
    title: `${activeEntryText.label} | ${empresa.nome_empresa}`,
    description: activeEntryText.shortDesc,
    orgName: empresa.nome_empresa,
    email: empresa.email,
    whatsapp: empresa.whatsapp,
    url:
      typeof window !== 'undefined'
        ? `${window.location.origin}/ferramentas?tool=${activeEntry.id}`
        : undefined,
  });

  const handleCopyToolShareLink = () => {
    try {
      const cityQuery = `&city=${encodeURIComponent(sharedProfile.cityId)}`;
      const url = `${window.location.origin}/#/ferramentas?tool=${encodeURIComponent(activeEntry.id)}${cityQuery}`;
      void navigator.clipboard?.writeText(url);
      setCopiedToolLink(true);
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
      copiedTimerRef.current = window.setTimeout(() => {
        setCopiedToolLink(false);
        copiedTimerRef.current = null;
      }, 2400);
    } catch {
      // Ignore clipboard restriction
    }
  };

  const handleSelectPillar = (pillarId: ToolPillarId) => {
    if (pillarId === activePillarId) return;
    const pillarTools = getToolsByPillar(pillarId);
    if (pillarTools.length > 0) {
      handleSelectTool(pillarTools[0].id);
    }
  };

  const waGeneral = buildWhatsAppUrl(
    empresa.whatsapp,
    pickLocale({
      'pt-BR':
        'Olá! Usei a central de ferramentas interativas no site da D&M Integra Chile e gostaria de validar minha rota de visto e mudança.',
      'es-CL':
        'Hola, utilicé la central de herramientas interactivas de D&M Integra Chile y quiero validar mi ruta de visa y mudanza.',
      'en-US':
        'Hello! I used the interactive planning tools on D&M Integra Chile and would like to validate my visa and relocation route.',
      'fr-FR':
        'Bonjour ! J’ai utilisé les outils interactifs de D&M Integra Chile et je souhaite valider mon parcours visa et expatriation.',
      'it-IT':
        'Ciao! Ho utilizzato gli strumenti interattivi di D&M Integra Chile e vorrei validare il mio percorso visto e trasferimento.',
    }),
  );

  const isCustomProfile =
    sharedProfile.cityId !== DEFAULT_TOOLS_SHARED_PROFILE.cityId ||
    sharedProfile.adults !== DEFAULT_TOOLS_SHARED_PROFILE.adults ||
    sharedProfile.dependents !== DEFAULT_TOOLS_SHARED_PROFILE.dependents ||
    sharedProfile.route !== DEFAULT_TOOLS_SHARED_PROFILE.route ||
    sharedProfile.monthlyIncomeBrl !== DEFAULT_TOOLS_SHARED_PROFILE.monthlyIncomeBrl;

  return (
    <div className="min-h-screen bg-[#F7F8FA] dark:bg-[#070B12] text-[#0B1628] dark:text-white">
      {/* Compact Executive Header — keeps active tool workspace cleanly above the fold */}
      <section className="relative bg-[#070E1C] text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 pt-6 pb-5 space-y-4">
          {/* Top Row: Title + Compact Live Exchange Ticker */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <p className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[#E5C77B]">
                {pickLocale({
                  'pt-BR': 'Central de Planejamento · Ley Nº 21.325 · 9 Ferramentas Integradas',
                  'es-CL': 'Central de Planificación · Ley Nº 21.325 · 9 Herramientas Integradas',
                  'en-US': 'Planning Hub · Law 21.325 · 9 Connected Simulators',
                  'fr-FR': 'Centre de Planification · Loi 21.325 · 9 Outils Intégrés',
                  'it-IT': 'Centro Pianificazione · Legge 21.325 · 9 Strumenti Integrati',
                })}
              </p>
              <h1 className="font-display text-xl sm:text-2xl lg:text-[26px] font-bold tracking-tight text-white leading-tight">
                {pickLocale({
                  'pt-BR': 'Ferramentas de Visto, Cidades e Finanças no Chile',
                  'es-CL': 'Herramientas de Visa, Ciudades y Finanzas en Chile',
                  'en-US': 'Chile Visa, City & Finance Planning Tools',
                  'fr-FR': 'Outils Visa, Villes et Finances au Chili',
                  'it-IT': 'Strumenti Visto, Città e Finanza in Cile',
                })}
              </h1>
            </div>

            {/* Compact Live Indicators Strip */}
            <div
              data-testid="tools-live-indicators-strip"
              className="rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2 text-xs shrink-0 space-y-1"
            >
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="inline-flex items-center gap-1.5 text-slate-300 font-medium whitespace-nowrap">
                  <TrendingUp className="w-3.5 h-3.5 text-[#E5C77B]" aria-hidden="true" />
                  <span className="font-mono font-bold text-white tabular-nums">
                    {formatBrlToClpLabel(rate.brlToClp)}
                  </span>
                </span>
                <span className="text-white/20" aria-hidden="true">
                  |
                </span>
                <span className="font-mono text-[#E5C77B] tabular-nums whitespace-nowrap">
                  1 UF = {formatClp(rate.ufClp)}
                </span>
                <span className="hidden md:inline text-white/20" aria-hidden="true">
                  |
                </span>
                <span className="hidden md:inline font-mono text-slate-200 tabular-nums whitespace-nowrap">
                  1 UTM = {formatClp(rate.utmClp)}
                </span>
                <span className="hidden xl:inline text-white/20" aria-hidden="true">
                  |
                </span>
                <span className="hidden xl:inline font-mono text-slate-300 tabular-nums whitespace-nowrap">
                  US$ 1 = {formatClp(rate.usdClp)}
                </span>
                <span className="hidden sm:inline text-white/20" aria-hidden="true">
                  |
                </span>
                <span className="hidden sm:inline font-mono text-[11px] text-slate-400 tabular-nums whitespace-nowrap">
                  {formatExchangeRateUpdatedLabel(rate.updatedAt)}
                </span>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void refresh()}
                  aria-label="Atualizar câmbio"
                  className="inline-flex items-center gap-1 text-[#E5C77B] hover:text-white font-semibold disabled:opacity-50 whitespace-nowrap"
                >
                  <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
                  <span className="sr-only sm:not-sr-only">
                    {pickLocale({
                      'pt-BR': 'Atualizar',
                      'es-CL': 'Actualizar',
                      'en-US': 'Refresh',
                      'fr-FR': 'Actualiser',
                      'it-IT': 'Aggiorna',
                    })}
                  </span>
                </button>
              </div>
              <p className="text-[11px] text-slate-400 leading-snug">
                {pickLocale({
                  'pt-BR': 'UF (Unidade de Fomento) · Índice de aluguéis e imóveis · UTM · Referência de taxas oficiais',
                  'es-CL': 'UF (Unidad de Fomento) · Índice de arriendos e inmuebles · UTM · Referencia de tasas',
                  'en-US': 'UF (Unidad de Fomento) · Chilean rent & property index · UTM · Official fee index',
                  'fr-FR': 'UF (Unidad de Fomento) · Indice loyers et immobilier · UTM · Indice taxes',
                  'it-IT': 'UF (Unidad de Fomento) · Indice affitti e immobili · UTM · Indice tariffe',
                })}
              </p>
            </div>
          </div>

          {/* Unified Compact Navigation: 3 Pillars + Active Pillar Tools */}
          <div className="space-y-2.5 pt-1">
            {/* Row 1: 3 Pillar Segmented Tabs */}
            <div
              role="navigation"
              aria-label={pickLocale({
                'pt-BR': 'Pilares de ferramentas',
                'es-CL': 'Pilares de herramientas',
                'en-US': 'Planning tool pillars',
                'fr-FR': 'Piliers des outils',
                'it-IT': 'Pilastri degli strumenti',
              })}
              className="grid grid-cols-1 sm:grid-cols-3 gap-2"
            >
              {TOOL_PILLARS.map((pillar) => {
                const PillarIcon = PILLAR_ICON_MAP[pillar.id];
                const isActivePillar = pillar.id === activePillarId;
                const count = getToolsByPillar(pillar.id).length;
                const pillarText = getLocalizedPillarText(pillar, locale);
                return (
                  <button
                    key={pillar.id}
                    type="button"
                    data-testid={`pillar-tab-${pillar.id}`}
                    aria-pressed={isActivePillar}
                    onClick={() => handleSelectPillar(pillar.id)}
                    className={`px-3.5 py-2.5 rounded-lg border transition-all flex items-center justify-between gap-2.5 text-left ${
                      isActivePillar
                        ? 'bg-white/[0.12] border-[#E5C77B] text-white'
                        : 'bg-white/[0.03] border-white/10 text-slate-300 hover:bg-white/[0.07] hover:text-white'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5 min-w-0">
                      <PillarIcon
                        className={`w-4 h-4 shrink-0 ${
                          isActivePillar ? 'text-[#E5C77B]' : 'text-slate-400'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="text-xs sm:text-[13px] font-bold truncate">
                        {pillar.order}. {pillarText.label}
                      </span>
                    </span>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Row 2: Active Pillar Tool Selector Bar */}
            <div
              role="tablist"
              aria-label={pickLocale({
                'pt-BR': 'Ferramentas do pilar ativo',
                'es-CL': 'Herramientas del pilar activo',
                'en-US': 'Active pillar tools',
                'fr-FR': 'Outils du pilier actif',
                'it-IT': 'Strumenti del pilastro attivo',
              })}
              className="flex items-center gap-2 overflow-x-auto pb-0.5"
            >
              {activePillarTools.map((tool) => {
                const Icon = TOOL_ICON_MAP[tool.id];
                const active = activeTool === tool.id;
                const toolText = getLocalizedToolText(tool, locale);
                return (
                  <button
                    key={tool.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-testid={`tool-tab-${tool.id}`}
                    onClick={() => handleSelectTool(tool.id)}
                    className={`px-3.5 py-2 rounded-lg border text-xs font-semibold transition-all inline-flex items-center gap-2 whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white text-[#070E1C] border-[#E5C77B] shadow-sm'
                        : 'bg-white/[0.04] text-slate-200 border-white/12 hover:bg-white/[0.09] hover:border-white/25'
                    }`}
                  >
                    <Icon
                      className={`w-3.5 h-3.5 shrink-0 ${
                        active ? 'text-[#0F3D91]' : 'text-[#E5C77B]'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="font-mono text-[11px] opacity-75 tabular-nums">{tool.num}.</span>
                    <span>{toolText.label}</span>
                    {!isToolsUnlocked && !isToolPreviewAvailable(tool.id) && (
                      <Lock
                        className={`w-3 h-3 shrink-0 ${
                          active ? 'text-[#0B1628]/60' : 'text-slate-400'
                        }`}
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Row 3: Quick Goal Shortcuts + "Ver todas as 9 ferramentas" toggle */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-white/10">
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-[11px] font-medium text-slate-400 mr-1">
                  {pickLocale({
                    'pt-BR': 'Comece pela sua dúvida:',
                    'es-CL': 'Empieza por tu duda:',
                    'en-US': 'Start with your question:',
                    'fr-FR': 'Commencez par votre question :',
                    'it-IT': 'Inizia dalla tua domanda:',
                  })}
                </span>
                {TOOL_GOAL_SHORTCUTS.map((goal) => {
                  const isActiveGoal = activeTool === goal.toolId;
                  return (
                    <button
                      key={goal.id}
                      type="button"
                      data-testid={`goal-shortcut-${goal.id}`}
                      onClick={() => {
                        handleSelectTool(goal.toolId);
                        setShowAllToolsMap(false);
                      }}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        isActiveGoal
                          ? 'bg-[#E5C77B] text-[#070E1C]'
                          : 'bg-white/[0.06] text-slate-200 hover:bg-white/[0.12] hover:text-white'
                      }`}
                    >
                      {locale === 'es-CL'
                        ? goal.labelEs
                        : locale === 'en-US'
                          ? goal.labelEn
                          : goal.labelPt}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                data-testid="toggle-all-tools-map-btn"
                aria-expanded={showAllToolsMap}
                onClick={() => setShowAllToolsMap((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md border border-white/15 bg-white/[0.05] hover:bg-white/[0.12] text-[11px] font-semibold text-slate-100 whitespace-nowrap shrink-0 transition-colors"
              >
                <LayoutGrid className="w-3.5 h-3.5 text-[#E5C77B]" aria-hidden="true" />
                {showAllToolsMap
                  ? pickLocale({
                      'pt-BR': 'Fechar mapa das 9 ferramentas',
                      'es-CL': 'Cerrar mapa de 9 herramientas',
                      'en-US': 'Hide all 9 tools map',
                      'fr-FR': 'Fermer le plan des 9 outils',
                      'it-IT': 'Chiudi mappa 9 strumenti',
                    })
                  : pickLocale({
                      'pt-BR': 'Ver mapa das 9 ferramentas',
                      'es-CL': 'Ver mapa de 9 herramientas',
                      'en-US': 'View all 9 tools map',
                      'fr-FR': 'Voir les 9 outils',
                      'it-IT': 'Vedi mappa 9 strumenti',
                    })}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Active Tool Workspace */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-6 lg:py-8 space-y-5">
        {/* Toggleable 9-Tool Guided Map grouped cleanly into 3 Journey Pillars */}
        {showAllToolsMap && (
          <div
            data-testid="all-tools-guided-map"
            className="rounded-2xl border border-[#CBD5E1] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-5 sm:p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5E7EB] dark:border-[#1E2E47]">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#0F3D91] dark:text-[#E5C77B]">
                  {pickLocale({
                    'pt-BR': 'Mapa Completo · Ordem Sugerida',
                    'es-CL': 'Mapa Completo · Orden Sugerido',
                    'en-US': 'Complete Map · Suggested Order',
                    'fr-FR': 'Plan Complet · Ordre Suggéré',
                    'it-IT': 'Mappa Completa · Ordine Suggerito',
                  })}
                </p>
                <h2 className="font-display text-lg font-bold text-[#0B1628] dark:text-white">
                  {pickLocale({
                    'pt-BR': 'Escolha em 1 clique a ferramenta que responde sua dúvida',
                    'es-CL': 'Elige en 1 clic la herramienta que responde tu duda',
                    'en-US': 'Pick the tool that answers your question in 1 click',
                    'fr-FR': 'Choisissez en 1 clic l’outil adapté à votre question',
                    'it-IT': 'Scegli in 1 clic lo strumento che risponde alla tua domanda',
                  })}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAllToolsMap(false)}
                className="text-xs font-semibold text-[#475569] dark:text-slate-400 hover:text-[#0B1628] dark:hover:text-white"
              >
                {pickLocale({
                  'pt-BR': 'Fechar guia',
                  'es-CL': 'Cerrar guía',
                  'en-US': 'Close map',
                  'fr-FR': 'Fermer',
                  'it-IT': 'Chiudi',
                })}
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {TOOL_PILLARS.map((pillar) => {
                const pillarText = getLocalizedPillarText(pillar, locale);
                const pillarTools = getToolsByPillar(pillar.id);
                return (
                  <div
                    key={pillar.id}
                    className="rounded-xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-[#F8FAFC] dark:bg-[#10192A] p-4 space-y-3"
                  >
                    <div className="space-y-0.5">
                      <p className="text-[11px] font-mono font-bold text-[#0F3D91] dark:text-[#E5C77B]">
                        ETAPA {pillar.order}
                      </p>
                      <h3 className="text-sm font-bold text-[#0B1628] dark:text-white">
                        {pillarText.label}
                      </h3>
                      <p className="text-xs text-[#475569] dark:text-slate-400 leading-relaxed">
                        {pillarText.summary}
                      </p>
                    </div>
                    <div className="space-y-2">
                      {pillarTools.map((tool) => {
                        const Icon = TOOL_ICON_MAP[tool.id];
                        const isSelected = activeTool === tool.id;
                        const toolText = getLocalizedToolText(tool, locale);
                        return (
                          <button
                            key={tool.id}
                            type="button"
                            onClick={() => {
                              handleSelectTool(tool.id);
                              setShowAllToolsMap(false);
                            }}
                            className={`w-full text-left p-3 rounded-lg border transition-colors ${
                              isSelected
                                ? 'bg-[#070E1C] dark:bg-[#1A2942] text-white border-[#0F3D91] dark:border-[#E5C77B]'
                                : 'bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-slate-100 border-[#E5E7EB] dark:border-[#1E2E47] hover:border-[#0F3D91] dark:hover:border-[#60A5FA]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-2 text-xs font-bold min-w-0">
                                <Icon
                                  className={`w-3.5 h-3.5 shrink-0 ${
                                    isSelected ? 'text-[#E5C77B]' : 'text-[#0F3D91] dark:text-[#60A5FA]'
                                  }`}
                                  aria-hidden="true"
                                />
                                <span className="truncate">
                                  {tool.num}. {toolText.label}
                                </span>
                              </span>
                              <span
                                className={`font-mono text-[10px] shrink-0 tabular-nums ${
                                  isSelected ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                {tool.durationLabel}
                              </span>
                            </div>
                            <p
                              className={`text-[11px] mt-1 leading-snug ${
                                isSelected ? 'text-slate-300' : 'text-[#475569] dark:text-slate-400'
                              }`}
                            >
                              {tool.questionPt}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Plain-Language Tool Orientation Strip + Inline Shared Profile Controls */}
        <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-4 sm:p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                <span className="font-mono font-bold text-[#0F3D91] dark:text-[#E5C77B] tabular-nums">
                  {pickLocale({
                    'pt-BR': `Ferramenta ${activeEntry.num} de 09`,
                    'es-CL': `Herramienta ${activeEntry.num} de 09`,
                    'en-US': `Tool ${activeEntry.num} of 09`,
                    'fr-FR': `Outil ${activeEntry.num} sur 09`,
                    'it-IT': `Strumento ${activeEntry.num} di 09`,
                  })}
                </span>
                <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {activeEntry.durationLabel}
                </span>
                {!isToolsUnlocked && !isResolvingAccess && (
                  <>
                    <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                    <span
                      data-testid={
                        isPreviewToolActive ? 'tools-preview-mode-label' : 'tools-locked-mode-label'
                      }
                      className={`inline-flex items-center gap-1 font-medium ${
                        isPreviewToolActive
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-[#E5C77B]'
                      }`}
                    >
                      {!isPreviewToolActive && (
                        <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      )}
                      {isPreviewToolActive
                        ? pickLocale({
                            'pt-BR': 'Preview interativo liberado',
                            'es-CL': 'Vista previa interactiva abierta',
                            'en-US': 'Interactive preview open',
                            'fr-FR': 'Aperçu interactif ouvert',
                            'it-IT': 'Anteprima interattiva aperta',
                          })
                        : pickLocale({
                            'pt-BR': 'Cadastro gratuito para liberar',
                            'es-CL': 'Registro gratuito para habilitar',
                            'en-US': 'Free registration required',
                            'fr-FR': 'Inscription gratuite requise',
                            'it-IT': 'Registrazione gratuita obbligatoria',
                          })}
                    </span>
                  </>
                )}
              </div>
              <h2 className="font-display text-base sm:text-lg font-bold text-[#0B1628] dark:text-white leading-snug">
                {activeEntryText.label}
              </h2>
              <p className="text-xs sm:text-sm text-[#475569] dark:text-slate-300 leading-relaxed">
                {locale === 'pt-BR' ? activeEntry.outcomePt : activeEntryText.shortDesc}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {activeRegistrant && (
                <span
                  data-testid="tools-registrant-status"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 mr-1"
                >
                  <UserCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  {activeRegistrant.nome.split(' ')[0]}
                </span>
              )}
              {activeRegistrant && activeRegistrant.authMethod === 'form' && (
                <button
                  type="button"
                  data-testid="tools-switch-registration-btn"
                  onClick={handleSwitchRegistration}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D1D5DB] dark:border-[#263652] bg-white dark:bg-[#0D1422] hover:border-rose-400 dark:hover:border-rose-500/60 text-xs font-semibold text-[#4B5563] dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-300 transition-colors whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  {pickLocale({
                    'pt-BR': 'Trocar cadastro',
                    'es-CL': 'Cambiar registro',
                    'en-US': 'Switch registration',
                    'fr-FR': 'Changer de compte',
                    'it-IT': 'Cambia registrazione',
                  })}
                </button>
              )}
              <button
                type="button"
                onClick={handleCopyToolShareLink}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D1D5DB] dark:border-[#263652] bg-white dark:bg-[#0D1422] hover:border-[#0F3D91] dark:hover:border-[#60A5FA] text-xs font-semibold text-[#0B1628] dark:text-slate-200 transition-colors whitespace-nowrap shrink-0"
              >
                {copiedToolLink ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    {pickLocale({
                      'pt-BR': 'Link copiado',
                      'es-CL': 'Enlace copiado',
                      'en-US': 'Link copied',
                      'fr-FR': 'Lien copié',
                      'it-IT': 'Link copiato',
                    })}
                  </>
                ) : (
                  <>
                    <Share2 className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" aria-hidden="true" />
                    {pickLocale({
                      'pt-BR': 'Copiar link',
                      'es-CL': 'Compartir',
                      'en-US': 'Copy link',
                      'fr-FR': 'Copier lien',
                      'it-IT': 'Copia link',
                    })}
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Inline Editable Quick Profile Bar — synchronizes all 9 tools automatically */}
          {isToolsUnlocked && (
            <div
              data-testid="tools-quick-profile-bar"
              className="pt-3 border-t border-[#E5E7EB] dark:border-[#1E2E47] flex flex-col lg:flex-row lg:items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2 text-xs text-[#475569] dark:text-slate-400 shrink-0">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#E5C77B]" aria-hidden="true" />
                <span className="font-semibold text-[#0B1628] dark:text-slate-200">
                  {pickLocale({
                    'pt-BR': 'Seu perfil nas 9 ferramentas:',
                    'es-CL': 'Tu perfil en las 9 herramientas:',
                    'en-US': 'Your profile across all 9 tools:',
                    'fr-FR': 'Votre profil sur les 9 outils :',
                    'it-IT': 'Il tuo profilo sui 9 strumenti:',
                  })}
                </span>
                <span
                  data-testid="tools-shared-profile-summary"
                  className="hidden xl:inline font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums"
                >
                  {syncedCity.shortName} · {sharedProfile.adults} ad.
                  {sharedProfile.dependents > 0 ? ` + ${sharedProfile.dependents} dep.` : ''} ·{' '}
                  {PLANNER_ROUTE_META[sharedProfile.route].label.replace('Residência Temporária ', '')} ·{' '}
                  {formatBrl(sharedProfile.monthlyIncomeBrl)}/mês
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                  <span className="text-[11px] font-medium">Cidade:</span>
                  <select
                    aria-label="Cidade padrão nas ferramentas"
                    data-testid="quick-profile-city-select"
                    value={sharedProfile.cityId}
                    onChange={(e) =>
                      handleUpdateSharedProfile({ cityId: e.target.value as ChileCityId })
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-[#D1D5DB] dark:border-[#263652] bg-[#F8FAFC] dark:bg-[#111A2C] text-xs font-semibold text-[#0B1628] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F3D91]/30"
                  >
                    {CHILE_CITY_PROFILES.map((city) => (
                      <option key={city.id} value={city.id}>
                        {city.name} ({city.region})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                  <span className="text-[11px] font-medium">Grupo:</span>
                  <select
                    aria-label="Perfil familiar nas ferramentas"
                    data-testid="quick-profile-household-select"
                    value={sharedProfile.household}
                    onChange={(e) => {
                      const hh = e.target.value as SimpleHouseholdProfile;
                      handleUpdateSharedProfile({
                        household: hh,
                        adults: hh === 'solo' ? 1 : 2,
                        dependents: hh === 'familia' ? Math.max(1, sharedProfile.dependents || 1) : 0,
                      });
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-[#D1D5DB] dark:border-[#263652] bg-[#F8FAFC] dark:bg-[#111A2C] text-xs font-semibold text-[#0B1628] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F3D91]/30"
                  >
                    <option value="solo">Sozinho(a)</option>
                    <option value="casal">Casal (2 adultos)</option>
                    <option value="familia">Família com filhos</option>
                  </select>
                </label>

                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                  <span className="text-[11px] font-medium">Renda/mês:</span>
                  <select
                    aria-label="Faixa de renda mensal nas ferramentas"
                    data-testid="quick-profile-income-select"
                    value={
                      [6000, 9000, 12000, 18000, 25000, 35000].includes(sharedProfile.monthlyIncomeBrl)
                        ? sharedProfile.monthlyIncomeBrl
                        : 12000
                    }
                    onChange={(e) =>
                      handleUpdateSharedProfile({ monthlyIncomeBrl: Number(e.target.value) })
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-[#D1D5DB] dark:border-[#263652] bg-[#F8FAFC] dark:bg-[#111A2C] text-xs font-semibold font-mono tabular-nums text-[#0B1628] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F3D91]/30"
                  >
                    <option value={6000}>R$ 6.000</option>
                    <option value={9000}>R$ 9.000</option>
                    <option value={12000}>R$ 12.000</option>
                    <option value={18000}>R$ 18.000</option>
                    <option value={25000}>R$ 25.000</option>
                    <option value={35000}>R$ 35.000</option>
                  </select>
                </label>

                {isCustomProfile && (
                  <button
                    type="button"
                    onClick={handleResetSharedProfile}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:bg-slate-100 dark:hover:bg-[#162238] whitespace-nowrap transition-colors"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    Padrão
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Compact local draft indicator & 1-click Diagnostic handoff (works in preview & unlocked modes) */}
          {(draftSavedAt || isCustomProfile) && (
            <div
              data-testid="tools-draft-strip"
              className="pt-2.5 border-t border-[#E5E7EB] dark:border-[#1E2E47] flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <span className="inline-flex items-center gap-1.5 text-[#334155] dark:text-slate-300">
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                {draftSavedAt
                  ? pickLocale({
                      'pt-BR': `Rascunho salvo localmente às ${formatShortDraftTime(draftSavedAt, locale)}`,
                      'es-CL': `Borrador guardado localmente (${formatShortDraftTime(draftSavedAt, locale)})`,
                      'en-US': `Draft saved locally at ${formatShortDraftTime(draftSavedAt, locale)}`,
                      'fr-FR': `Brouillon enregistré à ${formatShortDraftTime(draftSavedAt, locale)}`,
                      'it-IT': `Bozza salvata alle ${formatShortDraftTime(draftSavedAt, locale)}`,
                    })
                  : pickLocale({
                      'pt-BR': 'Perfil sincronizado localmente entre as 9 ferramentas',
                      'es-CL': 'Perfil sincronizado localmente entre las 9 herramientas',
                      'en-US': 'Profile synced locally across all 9 tools',
                      'fr-FR': 'Profil synchronisé localement sur les 9 outils',
                      'it-IT': 'Profilo sincronizzato localmente sui 9 strumenti',
                    })}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="tools-draft-handoff-diagnostic-btn"
                  onClick={() => onNavigate('/diagnostico')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#CBD5E1] dark:border-[#2B3D5B] bg-[#F8FAFC] dark:bg-[#131D30] text-[11px] font-semibold text-[#0B1628] dark:text-slate-100 hover:border-[#0F3D91] dark:hover:border-[#E5C77B] transition-colors whitespace-nowrap"
                >
                  {pickLocale({
                    'pt-BR': 'Levar ao Diagnóstico',
                    'es-CL': 'Ir al Diagnóstico',
                    'en-US': 'Continue in Diagnosis',
                    'fr-FR': 'Ouvrir le Diagnostic',
                    'it-IT': 'Apri Diagnosi',
                  })}
                  <ArrowRight className="w-3 h-3" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  data-testid="tools-draft-clear-btn"
                  onClick={handleClearSavedDraft}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold text-[#475569] dark:text-slate-400 hover:text-rose-700 dark:hover:text-rose-300 transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  {pickLocale({
                    'pt-BR': 'Limpar rascunho',
                    'es-CL': 'Limpiar borrador',
                    'en-US': 'Clear draft',
                    'fr-FR': 'Effacer',
                    'it-IT': 'Cancella',
                  })}
                </button>
              </div>
            </div>
          )}
        </div>

        {isResolvingAccess ? (
          <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-6 sm:p-8">
            <SkeletonBlock rows={4} />
          </div>
        ) : shouldShowGate ? (
          <ToolsRegistrationGate
            activeTool={activeEntry}
            gateReason={gateReason}
            onBackToPreview={
              !isToolsUnlocked
                ? () => {
                    setGateOpenForPreview(false);
                    setPendingPdfAfterAuth(null);
                    setPendingToolAfterAuth(null);
                    if (!isToolPreviewAvailable(activeTool)) {
                      setActiveTool('quiz_visto');
                    }
                  }
                : undefined
            }
            onRegistered={handleRegistered}
          />
        ) : !isToolsUnlocked && isPreviewToolActive ? (
          <div className="space-y-6" data-testid="tools-live-preview-shell">
            <VisaQuizComparatorTool
              whatsapp={empresa.whatsapp}
              onNavigate={onNavigate}
              onRequestPdf={setPdfDossier}
              sharedProfile={sharedProfile}
              onUpdateProfile={handleUpdateSharedProfile}
              onSelectTool={handleSelectTool}
              isPreviewMode
              answersOverride={quizAnswers}
              onAnswersChange={setQuizAnswers}
              onPreviewInteract={handlePreviewInteract}
              onRequestUnlock={handleRequestUnlock}
            />

            {/* Quiet inline unlock strip — single clear gold primary action */}
            <div
              data-testid="tools-preview-unlock-strip"
              className="rounded-2xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-[#070E1C] text-white p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <p className="text-xs font-semibold text-[#E5C77B] inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  {pickLocale({
                    'pt-BR': 'Mais 8 simuladores · Perfil sincronizado · Dossiês PDF',
                    'es-CL': '8 simuladores más · Perfil sincronizado · Dossiers PDF',
                    'en-US': '8 more simulators · Synced profile · PDF dossiers',
                    'fr-FR': '8 simulateurs de plus · Profil synchronisé · PDF',
                    'it-IT': 'Altri 8 simulatori · Profilo sincronizzato · PDF',
                  })}
                </p>
                <p className="font-display text-lg font-bold text-white leading-snug text-balance">
                  {pickLocale({
                    'pt-BR': 'Salve suas respostas e libere gratuitamente as 9 ferramentas',
                    'es-CL': 'Guarda tus respuestas y desbloquea gratis las 9 herramientas',
                    'en-US': 'Save your answers and unlock all 9 tools for free',
                    'fr-FR': 'Enregistrez vos réponses et débloquez gratuitement les 9 outils',
                    'it-IT': 'Salva le tue risposte e sblocca gratis tutti i 9 strumenti',
                  })}
                </p>
                <p className="text-xs text-slate-300 leading-relaxed max-w-2xl">
                  {pickLocale({
                    'pt-BR':
                      'Seu cadastro rápido destrava o Radar Anti-Rejeição, Checklist e Taxas, Mapa do Chile, Capital Total de Mudança, Comparador Salarial, Residência Fiscal e exportação de PDFs com sua simulação.',
                    'es-CL':
                      'Tu registro rápido habilita el Radar Anti-Rechazo, Checklist y Tasas, Mapa de Chile, Capital Total, Poder Adquisitivo, Residencia Fiscal y exportación de dossiers PDF.',
                    'en-US':
                      'Quick signup unlocks Risk Scanner, Checklist & Fees, Chile Map, Total Move Capital, Salary Power, Tax Residency, and branded PDF downloads.',
                    'fr-FR':
                      'L’inscription rapide débloque le Radar Anti-Rejet, la Checklist, la Carte du Chili, le Capital Total, le Pouvoir d’Achat, la Résidence Fiscale et les PDF.',
                    'it-IT':
                      'La registrazione rapida sblocca Radar Anti-Rifiuto, Checklist, Mappa del Cile, Capitale Totale, Potere d’Acquisto, Residenza Fiscale e PDF.',
                  })}
                </p>
              </div>
              <button
                type="button"
                data-testid="tools-preview-unlock-btn"
                onClick={() => handleRequestUnlock('unlock_all', 'quiz_visto')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg text-sm font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] transition-colors whitespace-nowrap shrink-0"
              >
                {pickLocale({
                  'pt-BR': 'Liberar as 9 ferramentas',
                  'es-CL': 'Desbloquear las 9 herramientas',
                  'en-US': 'Unlock all 9 tools',
                  'fr-FR': 'Débloquer les 9 outils',
                  'it-IT': 'Sblocca i 9 strumenti',
                })}
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            </div>

            <React.Suspense
              fallback={<div className="h-[240px] w-full animate-pulse rounded-xl bg-slate-100/70 dark:bg-white/[0.03]" aria-hidden="true" />}
            >
              <BrlClpHistoryChart currentBrlToClp={rate.brlToClp} compact />
            </React.Suspense>
          </div>
        ) : (
          <>
            {activeTool === 'quiz_visto' && (
              <VisaQuizComparatorTool
                whatsapp={empresa.whatsapp}
                onNavigate={onNavigate}
                onRequestPdf={setPdfDossier}
                sharedProfile={sharedProfile}
                onUpdateProfile={handleUpdateSharedProfile}
                onSelectTool={handleSelectTool}
                answersOverride={quizAnswers}
                onAnswersChange={setQuizAnswers}
              />
            )}
            {activeTool === 'residencia_fiscal' && (
              <BrazilChileTaxResidencyTool
                whatsapp={empresa.whatsapp}
                onNavigate={onNavigate}
                onRequestPdf={setPdfDossier}
                sharedProfile={sharedProfile}
                onUpdateProfile={handleUpdateSharedProfile}
                onSelectTool={handleSelectTool}
              />
            )}
            {activeTool === 'radar_risco' && (
              <SermigRiskScannerTool
                whatsapp={empresa.whatsapp}
                onNavigate={onNavigate}
                onRequestPdf={setPdfDossier}
                onSelectTool={handleSelectTool}
              />
            )}
            {activeTool === 'mapa_chile' && (
              <ChileInteractiveMapExplorer
                whatsapp={empresa.whatsapp}
                onNavigate={onNavigate}
                onRequestPdf={setPdfDossier}
                sharedProfile={sharedProfile}
                onUpdateProfile={handleUpdateSharedProfile}
                onSelectTool={handleSelectTool}
              />
            )}
            {activeTool === 'capital_total' && (
              <React.Suspense
                fallback={<div className="h-[360px] w-full animate-pulse rounded-2xl bg-slate-100/70 dark:bg-white/[0.03]" aria-hidden="true" />}
              >
                <TotalMoveCapitalSimulator
                  whatsapp={empresa.whatsapp}
                  onNavigate={onNavigate}
                  onRequestPdf={setPdfDossier}
                  sharedProfile={sharedProfile}
                  onUpdateProfile={handleUpdateSharedProfile}
                  onSelectTool={handleSelectTool}
                />
              </React.Suspense>
            )}
            {activeTool === 'embarque' && (
              <RelocationTimelinePlanner
                whatsapp={empresa.whatsapp}
                onNavigate={onNavigate}
                onRequestPdf={setPdfDossier}
                sharedProfile={sharedProfile}
                onUpdateProfile={handleUpdateSharedProfile}
                onSelectTool={handleSelectTool}
              />
            )}
            {activeTool === 'cidades' && (
              <ChileCityMatcherTool
                whatsapp={empresa.whatsapp}
                onNavigate={onNavigate}
                onRequestPdf={setPdfDossier}
                sharedProfile={sharedProfile}
                onUpdateProfile={handleUpdateSharedProfile}
                onSelectTool={handleSelectTool}
              />
            )}
            {activeTool === 'renda' && (
              <SalaryPurchasingPowerTool
                whatsapp={empresa.whatsapp}
                onNavigate={onNavigate}
                onRequestPdf={setPdfDossier}
                sharedProfile={sharedProfile}
                onUpdateProfile={handleUpdateSharedProfile}
                onSelectTool={handleSelectTool}
              />
            )}
            {activeTool === 'checklist' && (
              <DocumentFeeEstimatorTool
                whatsapp={empresa.whatsapp}
                onNavigate={onNavigate}
                onRequestPdf={setPdfDossier}
                sharedProfile={sharedProfile}
                onUpdateProfile={handleUpdateSharedProfile}
                onSelectTool={handleSelectTool}
              />
            )}
            {activePillarId === 'financas_cambio' && (
              <React.Suspense
                fallback={<div className="h-[240px] w-full animate-pulse rounded-xl bg-slate-100/70 dark:bg-white/[0.03]" aria-hidden="true" />}
              >
                <BrlClpHistoryChart currentBrlToClp={rate.brlToClp} compact />
              </React.Suspense>
            )}
          </>
        )}

        {/* Guided Next-Tool Progression Strip */}
        <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#070E1C] dark:bg-[#132038] text-[#E5C77B] flex items-center justify-center shrink-0">
              <NextToolIcon className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold tracking-[0.06em] uppercase text-[#0F3D91] dark:text-[#C9A86A]">
                {pickLocale({
                  'pt-BR': `Próxima ferramenta recomendada · Passo ${nextSuggestedEntry.num}`,
                  'es-CL': `Siguiente herramienta sugerida · Paso ${nextSuggestedEntry.num}`,
                  'en-US': `Recommended next tool · Step ${nextSuggestedEntry.num}`,
                  'fr-FR': `Prochain outil recommandé · Étape ${nextSuggestedEntry.num}`,
                  'it-IT': `Prossimo strumento consigliato · Passo ${nextSuggestedEntry.num}`,
                })}
              </p>
              <p className="font-display text-base font-bold text-[#0B1628] dark:text-white truncate">
                {nextSuggestedText.label}
              </p>
              <p className="text-xs text-[#4B5563] dark:text-slate-300">
                {nextSuggestedText.shortDesc}
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="next-suggested-tool-btn"
            onClick={() => {
              handleSelectTool(nextSuggestedEntry.id);
              if (typeof window !== 'undefined') {
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold text-white dark:text-[#070E1C] bg-[#0B1628] dark:bg-[#E5C77B] hover:bg-[#152544] dark:hover:bg-[#F0D692] transition-colors whitespace-nowrap shrink-0"
          >
            {pickLocale({
              'pt-BR': 'Continuar planejamento',
              'es-CL': 'Continuar simulación',
              'en-US': 'Continue planning',
              'fr-FR': 'Poursuivre la simulation',
              'it-IT': 'Continua pianificazione',
            })}
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Bottom Executive Conversion Strip */}
      <section className="border-t border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
              {pickLocale({
                'pt-BR': 'Próximo passo · Segurança Jurídica Ley Nº 21.325',
                'es-CL': 'Siguiente paso · Seguridad Jurídica Ley Nº 21.325',
                'en-US': 'Next step · Law 21.325 Legal Security',
                'fr-FR': 'Prochaine étape · Sécurité Juridique Loi 21.325',
                'it-IT': 'Prossimo passo · Sicurezza Giuridica Legge 21.325',
              })}
            </p>
            <h2 className="font-display text-2xl font-bold text-[#0B1628] dark:text-white leading-snug">
              {pickLocale({
                'pt-BR': 'Quer transformar a sua simulação num plano de visto e RUT?',
                'es-CL': '¿Quieres convertir tu simulación en un plan de visa y RUT?',
                'en-US': 'Ready to turn your simulation into a visa and RUT plan?',
                'fr-FR': 'Prêt à transformer votre simulation en plan de visa et RUT ?',
                'it-IT': 'Pronto a trasformare la simulazione in un piano per visto e RUT?',
              })}
            </h2>
            <p className="text-sm text-[#4B5563] dark:text-slate-300">
              {pickLocale({
                'pt-BR':
                  'No Diagnóstico Gratuito analisamos o seu perfil (incluindo dependentes e documentos) e indicamos o caminho mais seguro antes de avançar.',
                'es-CL':
                  'En el Diagnóstico Gratuito analizamos tu perfil (incluyendo dependientes y documentos) e indicamos el camino más seguro antes de avanzar.',
                'en-US':
                  'In our Free Diagnosis we review your profile (including dependents and documents) and recommend the safest route before you proceed.',
                'fr-FR':
                  'Lors du Diagnostic Gratuit, nous analysons votre profil (y compris personnes à charge et documents) et indiquons la voie la plus sûre avant d’avancer.',
                'it-IT':
                  'Con la Diagnosi Gratuita analizziamo il tuo profilo (inclusi familiari e documenti) e indichiamo il percorso più sicuro prima di procedere.',
              })}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                trackFunnelEvent('diagnostic_start', {
                  tool_id: activeEntry.id,
                  source_surface: 'ferramentas_bottom_cta',
                  locale,
                });
                onNavigate('/diagnostico');
              }}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg text-sm font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] transition-colors whitespace-nowrap"
            >
              {pickLocale({
                'pt-BR': 'Iniciar Diagnóstico Gratuito',
                'es-CL': 'Iniciar Diagnóstico Gratuito',
                'en-US': 'Start Free Diagnosis',
                'fr-FR': 'Démarrer le Diagnostic Gratuit',
                'it-IT': 'Avvia Diagnosi Gratuita',
              })}
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <a
              href={waGeneral}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                trackFunnelEvent('whatsapp_cta_click', {
                  tool_id: activeEntry.id,
                  source_surface: 'ferramentas_bottom_cta',
                  locale,
                });
              }}
              className="inline-flex items-center gap-2 px-5 py-3.5 rounded-lg text-sm font-semibold border border-[#D1D5DB] dark:border-[#2B3D5B] bg-[#F8FAFC] dark:bg-[#131D30] text-[#0B1628] dark:text-slate-100 hover:bg-[#F1F5F9] dark:hover:bg-[#1B2A44] transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA]" aria-hidden="true" />
              {pickLocale({
                'pt-BR': 'Falar no WhatsApp',
                'es-CL': 'Hablar por WhatsApp',
                'en-US': 'Chat on WhatsApp',
                'fr-FR': 'Parler sur WhatsApp',
                'it-IT': 'Parla su WhatsApp',
              })}
            </a>
          </div>
        </div>
      </section>

      {/* Instant Lead-Capture + Branded Executive PDF Modal (lazy-loaded on demand) */}
      {Boolean(pdfDossier) && (
        <React.Suspense fallback={null}>
          <LeadMagnetPdfModal
            open={Boolean(pdfDossier)}
            dossier={pdfDossier}
            initialRegistrant={activeRegistrant}
            onClose={() => setPdfDossier(null)}
            onNavigate={onNavigate}
          />
        </React.Suspense>
      )}
    </div>
  );
};
