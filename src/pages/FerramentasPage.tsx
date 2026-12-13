import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Check,
  Compass,
  FileCheck2,
  Landmark,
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
import { buildWhatsAppUrl } from '../utils/formatters';
import { PLANNER_ROUTE_META, type SimpleHouseholdProfile } from '../utils/relocationToolsEngine';
import {
  TOOLS_ACCESS_STORAGE_KEY,
  clearToolRegisteredProfile,
  readToolRegisteredProfile,
  resolveEffectiveToolRegistrant,
  type ToolRegisteredProfile,
} from '../utils/toolsAccessGate';
import {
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
  BrazilChileTaxResidencyTool,
  ChileCityMatcherTool,
  ChileInteractiveMapExplorer,
  DocumentFeeEstimatorTool,
  LeadMagnetPdfModal,
  RelocationTimelinePlanner,
  SalaryPurchasingPowerTool,
  SermigRiskScannerTool,
  ToolsRegistrationGate,
  TotalMoveCapitalSimulator,
  VisaQuizComparatorTool,
} from '../components/tools';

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

  const handleRegistered = (profile: ToolRegisteredProfile) => {
    if (profile.authMethod === 'form') {
      setStoredRegistrant(profile);
    }
  };

  const handleSwitchRegistration = () => {
    clearToolRegisteredProfile();
    setStoredRegistrant(null);
  };

  const handleSelectTool = useCallback((toolId: ExtendedToolId) => {
    setActiveTool(toolId);
    setCopiedToolLink(false);
    if (typeof window !== 'undefined') {
      const nextUrl = window.location.hash.startsWith('#/')
        ? `${window.location.pathname}#/ferramentas?tool=${toolId}`
        : `/ferramentas?tool=${toolId}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, []);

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
              className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2 text-xs shrink-0"
            >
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
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Active Tool Workspace */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-6 lg:py-8 space-y-6">
        {/* Compact Status & Shared Profile Context Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-[#E5E7EB] dark:border-[#1E2E47]">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#4B5563] dark:text-slate-400">
            <span className="font-mono font-bold text-[#0F3D91] dark:text-[#E5C77B] tabular-nums">
              {activeEntry.num}/09
            </span>
            <span className="font-semibold text-[#0B1628] dark:text-white">
              {activeEntryText.label}
            </span>
            {isToolsUnlocked ? (
              <>
                <span aria-hidden="true">·</span>
                <span
                  data-testid="tools-shared-profile-summary"
                  className="font-mono text-[11px] text-[#334155] dark:text-slate-300 tabular-nums"
                >
                  {syncedCity.shortName} · {sharedProfile.adults} ad.
                  {sharedProfile.dependents > 0 ? ` + ${sharedProfile.dependents} dep.` : ''} ·{' '}
                  {PLANNER_ROUTE_META[sharedProfile.route].label.replace('Residência Temporária ', '')} ·{' '}
                  {formatBrl(sharedProfile.monthlyIncomeBrl)}/mês
                </span>
                {isCustomProfile && (
                  <button
                    type="button"
                    onClick={handleResetSharedProfile}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline whitespace-nowrap"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    Resetar
                  </button>
                )}
              </>
            ) : !isResolvingAccess ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-[#E5C77B]">
                  <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  {pickLocale({
                    'pt-BR': 'Cadastro gratuito obrigatório',
                    'es-CL': 'Registro gratuito obligatorio',
                    'en-US': 'Free registration required',
                    'fr-FR': 'Inscription gratuite requise',
                    'it-IT': 'Registrazione gratuita obbligatoria',
                  })}
                </span>
              </>
            ) : null}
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

        {isResolvingAccess ? (
          <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-6 sm:p-8">
            <SkeletonBlock rows={4} />
          </div>
        ) : !isToolsUnlocked ? (
          <ToolsRegistrationGate activeTool={activeEntry} onRegistered={handleRegistered} />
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
              <TotalMoveCapitalSimulator
                whatsapp={empresa.whatsapp}
                onNavigate={onNavigate}
                onRequestPdf={setPdfDossier}
                sharedProfile={sharedProfile}
                onUpdateProfile={handleUpdateSharedProfile}
                onSelectTool={handleSelectTool}
              />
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
                'pt-BR': 'Quer transformar sua simulação em um plano oficial de visto e RUT?',
                'es-CL': '¿Quieres convertir tu simulación en un plan oficial de visa y RUT?',
                'en-US': 'Ready to turn your simulation into an official visa and RUT plan?',
                'fr-FR': 'Prêt à transformer votre simulation en plan officiel de visa et RUT ?',
                'it-IT': 'Pronto a trasformare la simulazione in un piano ufficiale per visto e RUT?',
              })}
            </h2>
            <p className="text-sm text-[#4B5563] dark:text-slate-300">
              {pickLocale({
                'pt-BR':
                  'No Diagnóstico Gratuito avaliamos seu perfil completo (incluindo dependentes e documentos extras) e liberamos seu acesso ao Portal do Cliente.',
                'es-CL':
                  'En el Diagnóstico Gratuito evaluamos tu perfil completo (incluyendo dependientes y documentos extras) y liberamos tu Portal del Cliente.',
                'en-US':
                  'In our Free Diagnosis we evaluate your full profile (including dependents and extra documents) and unlock your Client Portal.',
                'fr-FR':
                  'Lors du Diagnostic Gratuit, nous évaluons votre profil complet et ouvrons votre Portail Client.',
                'it-IT':
                  'Con la Diagnosi Gratuita valutiamo il tuo profilo completo e attiviamo il Portale Cliente.',
              })}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('/diagnostico')}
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

      {/* Instant Lead-Capture + Branded Executive PDF Modal */}
      <LeadMagnetPdfModal
        open={Boolean(pdfDossier)}
        dossier={pdfDossier}
        initialRegistrant={activeRegistrant}
        onClose={() => setPdfDossier(null)}
        onNavigate={onNavigate}
      />
    </div>
  );
};
