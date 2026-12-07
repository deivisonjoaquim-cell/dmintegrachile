import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  formatClp1000ToBrlLabel,
  formatExchangeRateUpdatedLabel,
} from '../services/exchangeRateService';
import type { ExtendedToolId, LeadMagnetDossierPayload } from '../utils/breakthroughToolsEngine';
import { formatClp } from '../utils/chileCostOfLiving';
import { buildWhatsAppUrl } from '../utils/formatters';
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

function readInitialToolFromUrl(): ExtendedToolId {
  if (typeof window === 'undefined') return 'radar_risco';
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('tool') as ExtendedToolId | null;
  if (raw && VALID_TOOL_IDS.includes(raw)) return raw;
  return 'radar_risco';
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

  useEffect(() => {
    const syncTool = () => {
      setActiveTool(readInitialToolFromUrl());
    };
    const syncStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === TOOLS_ACCESS_STORAGE_KEY) {
        setStoredRegistrant(readToolRegisteredProfile());
      }
    };
    window.addEventListener('popstate', syncTool);
    window.addEventListener('storage', syncStorage);
    return () => {
      window.removeEventListener('popstate', syncTool);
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

  const handleSelectTool = (toolId: ExtendedToolId) => {
    setActiveTool(toolId);
    setCopiedToolLink(false);
    if (typeof window !== 'undefined') {
      window.history.replaceState({}, '', `/ferramentas?tool=${toolId}`);
    }
  };

  const activeEntry = getToolEntry(activeTool);
  const activeEntryText = getLocalizedToolText(activeEntry, locale);
  const activePillarId = activeEntry.pillarId;
  const activePillarTools = getToolsByPillar(activePillarId);
  const nextSuggestedEntry = getToolEntry(activeEntry.nextSuggestedToolId);
  const nextSuggestedText = getLocalizedToolText(nextSuggestedEntry, locale);
  const NextToolIcon = TOOL_ICON_MAP[nextSuggestedEntry.id];

  useSeoMetadata({
    title: `${activeEntryText.label} | ${empresa.nome_empresa}`,
    description: activeEntryText.shortDesc,
    orgName: empresa.nome_empresa,
    email: empresa.email,
    whatsapp: empresa.whatsapp,
    url: typeof window !== 'undefined' ? `${window.location.origin}/ferramentas?tool=${activeEntry.id}` : undefined,
  });

  const handleCopyToolShareLink = () => {
    try {
      const url = `${window.location.origin}/ferramentas?tool=${encodeURIComponent(activeEntry.id)}`;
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
      'pt-BR': 'Olá! Usei a central de ferramentas interativas no site da D&M Integra Chile e gostaria de validar minha rota de visto e mudança.',
      'es-CL': 'Hola, utilicé la central de herramientas interactivas de D&M Integra Chile y quiero validar mi ruta de visa y mudanza.',
      'en-US': 'Hello! I used the interactive planning tools on D&M Integra Chile and would like to validate my visa and relocation route.',
      'fr-FR': 'Bonjour ! J’ai utilisé les outils interactifs de D&M Integra Chile et je souhaite valider mon parcours visa et expatriation.',
      'it-IT': 'Ciao! Ho utilizzato gli strumenti interattivi di D&M Integra Chile e vorrei validare il mio percorso visto e trasferimento.',
    }),
  );

  return (
    <div className="min-h-screen bg-[#F7F8FA] dark:bg-[#070B12] text-[#0B1628] dark:text-white">
      {/* Executive Dark Hero Header */}
      <section className="relative bg-[#070E1C] text-white border-b border-white/10 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-1/4 w-[520px] h-[320px] rounded-full opacity-20 blur-3xl"
          style={{
            background: 'radial-gradient(circle, rgba(201,168,106,0.45) 0%, rgba(7,14,28,0) 70%)',
          }}
        />
        <div className="relative max-w-7xl mx-auto px-5 sm:px-8 py-12 lg:py-14 space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-8 space-y-3">
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className="h-px w-8 bg-[#C9A86A]" />
                <p className="text-xs font-semibold tracking-[0.08em] uppercase text-[#E5C77B]">
                  {pickLocale({
                    'pt-BR': 'Suíte Exclusiva · 3 Pilares · 9 Ferramentas · Cadastro Gratuito',
                    'es-CL': 'Suite Exclusiva · 3 Pilares · 9 Simuladores · Registro Gratuito',
                    'en-US': 'Exclusive Suite · 3 Pillars · 9 Simulators · Free Registration',
                    'fr-FR': 'Suite Exclusive · 3 Piliers · 9 Simulateurs · Inscription Gratuite',
                    'it-IT': 'Suite Esclusiva · 3 Pilastri · 9 Simulatori · Registrazione Gratuita',
                  })}
                </p>
              </div>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-white leading-[1.08] text-balance">
                {pickLocale({
                  'pt-BR': 'Audite riscos no SERMIG, explore 16 cidades no mapa e calcule sua mudança com dossiê PDF',
                  'es-CL': 'Audita riesgos SERMIG, explora 16 ciudades y calcula tu mudanza con dossier PDF',
                  'en-US': 'Audit SERMIG risks, explore 16 cities on the map, and calculate your move with a PDF dossier',
                  'fr-FR': 'Auditez les risques SERMIG, explorez 16 villes et calculez votre départ avec un dossier PDF',
                  'it-IT': 'Verifica i rischi SERMIG, esplora 16 città sulla mappa e calcola il trasferimento con dossier PDF',
                })}
              </h1>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                {pickLocale({
                  'pt-BR': 'Inteligência jurídica da Ley Nº 21.325 combinada com câmbio CLP/BRL e UF em tempo real. Escolha um pilar abaixo, simule seu cenário e baixe seu dossiê executivo em PDF.',
                  'es-CL': 'Inteligencia aplicada a la Ley Nº 21.325 y al cambio CLP/BRL en vivo. Elige un pilar abajo, simula tu escenario y descarga tu dossier ejecutivo en PDF.',
                  'en-US': 'Chilean Law 21.325 intelligence combined with live CLP/BRL and UF exchange rates. Pick a pillar below, run your simulation, and export an executive PDF dossier.',
                  'fr-FR': 'Intelligence juridique de la Loi 21.325 combinée au taux CLP/BRL et UF en direct. Choisissez un pilier, simulez votre scénario et téléchargez votre dossier PDF.',
                  'it-IT': 'Intelligenza normativa sulla Legge 21.325 combinata con cambio CLP/BRL e UF in tempo reale. Scegli un pilastro, simula il tuo scenario e scarica il dossier PDF.',
                })}
              </p>
            </div>

            {/* Live Exchange Rate Panel */}
            <div className="lg:col-span-4 rounded-xl border border-white/12 bg-white/[0.04] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-200">
                  <TrendingUp className="w-3.5 h-3.5 text-[#E5C77B]" aria-hidden="true" />
                  {rate.isLive
                    ? pickLocale({
                        'pt-BR': 'Câmbio CLP/BRL ao vivo',
                        'es-CL': 'Cambio CLP/BRL en vivo',
                        'en-US': 'Live CLP/BRL rate',
                        'fr-FR': 'Taux CLP/BRL en direct',
                        'it-IT': 'Cambio CLP/BRL in diretta',
                      })
                    : pickLocale({
                        'pt-BR': 'Referência cambial',
                        'es-CL': 'Referencia cambiaria',
                        'en-US': 'Exchange reference',
                        'fr-FR': 'Référence de change',
                        'it-IT': 'Riferimento di cambio',
                      })}
                </span>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void refresh()}
                  className="inline-flex items-center gap-1 text-[#E5C77B] hover:text-white font-semibold disabled:opacity-50 whitespace-nowrap"
                >
                  <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
                  {pickLocale({
                    'pt-BR': 'Atualizar',
                    'es-CL': 'Actualizar',
                    'en-US': 'Refresh',
                    'fr-FR': 'Actualiser',
                    'it-IT': 'Aggiorna',
                  })}
                </button>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-2 font-mono text-xs tabular-nums">
                <span className="text-white font-bold">{formatBrlToClpLabel(rate.brlToClp)}</span>
                <span className="text-[#E5C77B]">{formatClp1000ToBrlLabel(rate.clp1000ToBrl)}</span>
              </div>
              <p className="font-mono text-[11px] tabular-nums text-slate-400">
                1 UF = {formatClp(rate.ufClp)} · {formatExchangeRateUpdatedLabel(rate.updatedAt)}
              </p>
            </div>
          </div>

          {/* 3 Symmetrical Thematic Pillars */}
          <div className="space-y-4">
            <div
              role="navigation"
              aria-label={pickLocale({
                'pt-BR': 'Pilares de ferramentas',
                'es-CL': 'Pilares de herramientas',
                'en-US': 'Planning tool pillars',
                'fr-FR': 'Piliers des outils',
                'it-IT': 'Pilastri degli strumenti',
              })}
              className="grid grid-cols-1 md:grid-cols-3 gap-3"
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
                    className={`text-left rounded-xl p-4 border transition-all flex items-start gap-3.5 ${
                      isActivePillar
                        ? 'bg-white/[0.11] border-[#E5C77B] text-white shadow-[0_12px_30px_rgba(0,0,0,0.28)]'
                        : 'bg-white/[0.03] border-white/10 text-slate-200 hover:bg-white/[0.07] hover:border-white/25'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                        isActivePillar
                          ? 'bg-[#E5C77B] text-[#070E1C]'
                          : 'bg-white/[0.06] text-[#E5C77B]'
                      }`}
                    >
                      <PillarIcon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] font-bold text-[#E5C77B]">
                          {pickLocale({
                            'pt-BR': `PILAR ${pillar.order}`,
                            'es-CL': `PILAR ${pillar.order}`,
                            'en-US': `PILLAR ${pillar.order}`,
                            'fr-FR': `PILIER ${pillar.order}`,
                            'it-IT': `PILASTRO ${pillar.order}`,
                          })}
                        </span>
                        <span className="font-mono text-[10px] text-slate-400">
                          {count}{' '}
                          {pickLocale({
                            'pt-BR': 'ferramentas',
                            'es-CL': 'herramientas',
                            'en-US': 'tools',
                            'fr-FR': 'outils',
                            'it-IT': 'strumenti',
                          })}
                        </span>
                      </div>
                      <p className="font-display text-sm font-bold text-white leading-snug">
                        {pillarText.label}
                      </p>
                      <p className="text-[11px] text-slate-300 leading-relaxed line-clamp-2">
                        {pillarText.summary}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Pillar Tool Tabs (Symmetrical 2-col or 3-col bar, zero orphan slots) */}
            <div
              role="tablist"
              aria-label={pickLocale({
                'pt-BR': 'Ferramentas do pilar ativo',
                'es-CL': 'Herramientas del pilar activo',
                'en-US': 'Active pillar tools',
                'fr-FR': 'Outils du pilier actif',
                'it-IT': 'Strumenti del pilastro attivo',
              })}
              className={`grid grid-cols-1 gap-2.5 pt-1 ${
                activePillarTools.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
              }`}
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
                    className={`text-left rounded-xl p-3.5 border transition-all flex items-start gap-3 ${
                      active
                        ? 'bg-white text-[#070E1C] border-[#E5C77B] shadow-[0_12px_30px_rgba(0,0,0,0.28)]'
                        : 'bg-white/[0.04] text-white border-white/12 hover:bg-white/[0.08] hover:border-white/25'
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        active ? 'bg-[#070E1C] text-[#E5C77B]' : 'bg-white/[0.06] text-[#E5C77B]'
                      }`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p
                        className={`font-mono text-[10px] font-bold ${
                          active ? 'text-[#0F3D91]' : 'text-[#C9A86A]'
                        }`}
                      >
                        {tool.num}.
                      </p>
                      <p className="text-xs sm:text-[13px] font-bold leading-snug truncate">
                        {toolText.label}
                      </p>
                      <p
                        className={`text-[11px] mt-0.5 leading-snug truncate ${
                          active ? 'text-[#475569]' : 'text-slate-300'
                        }`}
                      >
                        {toolText.shortDesc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Active Tool Workspace */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-10 lg:py-14 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E5E7EB] dark:border-[#1E2E47]">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#4B5563] dark:text-slate-400">
            <span className="font-mono font-semibold text-[#0F3D91] dark:text-[#E5C77B] tabular-nums">
              {activeEntry.num}.
            </span>
            <span className="font-semibold text-[#0B1628] dark:text-white">
              {activeEntryText.label}
            </span>
            <span aria-hidden="true">·</span>
            <span>{activeEntryText.shortDesc}</span>
            {activeRegistrant ? (
              <>
                <span aria-hidden="true">·</span>
                <span
                  data-testid="tools-registrant-status"
                  className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400"
                >
                  <UserCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  {pickLocale({
                    'pt-BR': `Liberado para ${activeRegistrant.nome}`,
                    'es-CL': `Habilitado para ${activeRegistrant.nome}`,
                    'en-US': `Unlocked for ${activeRegistrant.nome}`,
                    'fr-FR': `Débloqué pour ${activeRegistrant.nome}`,
                    'it-IT': `Sbloccato per ${activeRegistrant.nome}`,
                  })}
                </span>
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
                    'pt-BR': 'Copiar link da ferramenta',
                    'es-CL': 'Compartir esta herramienta',
                    'en-US': 'Copy tool link',
                    'fr-FR': 'Copier le lien',
                    'it-IT': 'Copia link strumento',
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
          <ToolsRegistrationGate
            activeTool={activeEntry}
            onRegistered={handleRegistered}
          />
        ) : (
          <>
            {activeTool === 'quiz_visto' && (
              <VisaQuizComparatorTool
                whatsapp={empresa.whatsapp}
                onNavigate={onNavigate}
                onRequestPdf={setPdfDossier}
              />
            )}
            {activeTool === 'residencia_fiscal' && (
              <BrazilChileTaxResidencyTool
                whatsapp={empresa.whatsapp}
                onNavigate={onNavigate}
                onRequestPdf={setPdfDossier}
              />
            )}
            {activeTool === 'radar_risco' && (
              <SermigRiskScannerTool
                whatsapp={empresa.whatsapp}
                onNavigate={onNavigate}
                onRequestPdf={setPdfDossier}
              />
            )}
            {activeTool === 'mapa_chile' && (
              <ChileInteractiveMapExplorer
                whatsapp={empresa.whatsapp}
                onNavigate={onNavigate}
                onRequestPdf={setPdfDossier}
              />
            )}
            {activeTool === 'capital_total' && (
              <TotalMoveCapitalSimulator
                whatsapp={empresa.whatsapp}
                onNavigate={onNavigate}
                onRequestPdf={setPdfDossier}
              />
            )}
            {activeTool === 'embarque' && (
              <RelocationTimelinePlanner
                whatsapp={empresa.whatsapp}
                onNavigate={onNavigate}
                onRequestPdf={setPdfDossier}
              />
            )}
            {activeTool === 'cidades' && (
              <ChileCityMatcherTool
                whatsapp={empresa.whatsapp}
                onNavigate={onNavigate}
                onRequestPdf={setPdfDossier}
              />
            )}
            {activeTool === 'renda' && (
              <SalaryPurchasingPowerTool
                whatsapp={empresa.whatsapp}
                onNavigate={onNavigate}
                onRequestPdf={setPdfDossier}
              />
            )}
            {activeTool === 'checklist' && (
              <DocumentFeeEstimatorTool
                whatsapp={empresa.whatsapp}
                onNavigate={onNavigate}
                onRequestPdf={setPdfDossier}
              />
            )}
          </>
        )}

        {/* Guided Next-Tool Progression Strip */}
        <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-12 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
              {pickLocale({
                'pt-BR': 'Próximo passo · Segurança Jurídica Ley 21.325',
                'es-CL': 'Siguiente paso · Seguridad Jurídica Ley 21.325',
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
                'pt-BR': 'No Diagnóstico Gratuito avaliamos seu perfil completo e liberamos seu acesso ao Portal do Cliente com simulador completo e dossiê consolidado em PDF.',
                'es-CL': 'En el Diagnóstico Gratuito evaluamos tu perfil completo y liberamos tu Portal del Cliente con simulador de 16 ciudades y resumen exportable en PDF.',
                'en-US': 'In our Free Diagnosis we evaluate your full profile and unlock your Client Portal with our 16-city simulator and consolidated PDF dossier.',
                'fr-FR': 'Lors du Diagnostic Gratuit, nous évaluons votre profil complet et ouvrons votre Portail Client avec le simulateur complet et le dossier PDF.',
                'it-IT': 'Con la Diagnosi Gratuita valutiamo il tuo profilo completo e attiviamo il Portale Cliente con il simulatore e il dossier consolidato in PDF.',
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
