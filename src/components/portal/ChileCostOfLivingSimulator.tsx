import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  BookmarkCheck,
  Calculator,
  CalendarRange,
  Car,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Columns3,
  Compass,
  FileDown,
  FolderCheck,
  GraduationCap,
  HeartPulse,
  Info,
  MapPin,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
  Trash2,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useLiveExchangeRate } from '../../hooks/useLiveExchangeRate';
import {
  formatBrlToClpLabel,
  formatClp1000ToBrlLabel,
  formatExchangeRateUpdatedLabel,
  revalueSimulationWithLiveRate,
} from '../../services/exchangeRateService';
import {
  deleteUserCostSimulation,
  saveUserCostSimulation,
  subscribeUserCostSimulations,
} from '../../services/costSimulationService';
import { translateAppError } from '../../services/errorService';
import type {
  ChileCityId,
  Client,
  ClientCostSimulation,
  CostCategoryKey,
  CostDisplayCurrency,
  Dependent,
  EducationTierId,
  EmpresaConfig,
  HealthPlanId,
  HousingProfileId,
  Lead,
  LifestyleTierId,
  MobilityModeId,
  SeasonModeId,
  UserProfile,
} from '../../types/domain';
import {
  CHILE_CITY_PROFILES,
  clpToBrl,
  clpToUf,
  compareChileCityCosts,
  deriveSimulatorDefaultsFromDiagnostic,
  EDUCATION_TIER_OPTIONS,
  formatBrl,
  formatClp,
  formatClpCompact,
  formatDisplayCurrency,
  formatUf,
  HEALTH_PLAN_OPTIONS,
  HOUSING_PROFILE_OPTIONS,
  LIFESTYLE_TIER_OPTIONS,
  MOBILITY_MODE_OPTIONS,
  SEASON_MODE_OPTIONS,
  SIMULATOR_PERSONA_PRESETS,
  type SimulatorPersonaPreset,
} from '../../utils/chileCostOfLiving';
import type { LiveCostSimulationSnapshot } from '../../utils/clientConsolidatedPdfModel';
import { formatDateBR } from '../../utils/formatters';
import { ChileArrivalProjectionPanel } from './ChileArrivalProjectionPanel';
import { ChileCostRankingPanel } from './ChileCostRankingPanel';
import { ChileLocalitySelector } from './ChileLocalitySelector';
import { ChileMultiCityComparePanel } from './ChileMultiCityComparePanel';
import {
  buildInitialComparisonTrio,
  MAX_COMPARISON_CITIES,
  readStoredComparisonCityIds,
  saveStoredComparisonCityIds,
  toggleComparisonCity,
} from '../../utils/chileMultiCityCompare';

interface ChileCostOfLivingSimulatorProps {
  userProfile: UserProfile;
  client?: Client | null;
  dependents?: Dependent[];
  leads?: Lead[];
  empresa: EmpresaConfig;
  onExportConsolidatedPdf?: (liveSnapshot: LiveCostSimulationSnapshot) => void | Promise<void>;
  exportConsolidatedBusy?: boolean;
}

type SimulatorAnalysisTab = 'distribuicao' | 'lado_a_lado' | 'ranking' | 'chegada';

const SHORT_CATEGORY_LABELS: Record<CostCategoryKey, string> = {
  moradia: 'Aluguel',
  gastosComunesServicos: 'Contas/Cond.',
  alimentacao: 'Mercado',
  transporte: 'Transporte',
  saude: 'Saúde',
  educacao: 'Educação',
  lazerReserva: 'Lazer/Extra',
};

const CATEGORY_BAR_COLORS: Record<CostCategoryKey, string> = {
  moradia: '#0F3D91',
  gastosComunesServicos: '#3B82F6',
  alimentacao: '#10B981',
  transporte: '#F59E0B',
  saude: '#8B5CF6',
  educacao: '#EC4899',
  lazerReserva: '#64748B',
};

export const ChileCostOfLivingSimulator: React.FC<ChileCostOfLivingSimulatorProps> = ({
  userProfile,
  client,
  dependents = [],
  leads = [],
  empresa,
  onExportConsolidatedPdf,
  exportConsolidatedBusy = false,
}) => {
  const primaryLead = leads[0] || null;

  const diagnosticDefaults = useMemo(
    () =>
      deriveSimulatorDefaultsFromDiagnostic({
        lead: primaryLead,
        client: client || null,
        dependents,
        empresa,
      }),
    [primaryLead, client, dependents, empresa],
  );

  // Real-time CLP/BRL exchange rate & Chilean economic indicators (auto-refreshed every 5 min)
  const { rate: indicators, loading: loadingRates, refresh: refreshLiveRates } = useLiveExchangeRate({
    autoRefreshMs: 5 * 60 * 1000,
  });
  const [manualRateActive, setManualRateActive] = useState<boolean>(false);

  // Core user selections — default to BRL for instant clarity to Brazilian clients
  const [cityId, setCityId] = useState<ChileCityId>(diagnosticDefaults.cityId);
  const [compareEnabled, setCompareEnabled] = useState<boolean>(false);
  const [compareCityId, setCompareCityId] = useState<ChileCityId>(diagnosticDefaults.compareCityId);
  const [housingProfile, setHousingProfile] = useState<HousingProfileId>(diagnosticDefaults.housingProfile);
  const [lifestyleTier, setLifestyleTier] = useState<LifestyleTierId>(diagnosticDefaults.lifestyleTier);
  const [healthPlan, setHealthPlan] = useState<HealthPlanId>(diagnosticDefaults.healthPlan);
  const [mobilityMode, setMobilityMode] = useState<MobilityModeId>(diagnosticDefaults.mobilityMode);
  const [educationTier, setEducationTier] = useState<EducationTierId>(diagnosticDefaults.educationTier);
  const [seasonMode, setSeasonMode] = useState<SeasonModeId>(diagnosticDefaults.seasonMode);
  const [withoutLocalGuarantor, setWithoutLocalGuarantor] = useState<boolean>(true);
  const [adults, setAdults] = useState<number>(diagnosticDefaults.adults);
  const [dependentsCount, setDependentsCount] = useState<number>(diagnosticDefaults.dependentsCount);
  const [exchangeRateBrlClp, setExchangeRateBrlClp] = useState<number>(indicators.brlToClp);
  const [ufRateClp, setUfRateClp] = useState<number>(indicators.ufClp);
  const [monthlyIncomeBrlInput, setMonthlyIncomeBrlInput] = useState<string>(
    diagnosticDefaults.monthlyIncomeBrl ? String(diagnosticDefaults.monthlyIncomeBrl) : '',
  );
  const [displayCurrency, setDisplayCurrency] = useState<CostDisplayCurrency>('BRL');
  const [analysisTab, setAnalysisTab] = useState<SimulatorAnalysisTab>('distribuicao');
  const [trioCityIds, setTrioCityIds] = useState<ChileCityId[]>(() =>
    readStoredComparisonCityIds(
      buildInitialComparisonTrio(diagnosticDefaults.cityId, diagnosticDefaults.compareCityId),
    ),
  );
  const [detailsOpen, setDetailsOpen] = useState<boolean>(false);
  const [glossaryOpen, setGlossaryOpen] = useState<boolean>(false);
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [categoryOverridesClp, setCategoryOverridesClp] = useState<Partial<Record<CostCategoryKey, number>>>({});
  const [hasSyncedInitial, setHasSyncedInitial] = useState(false);

  // Saved simulations in Firestore
  const [savedSimulations, setSavedSimulations] = useState<ClientCostSimulation[]>([]);
  const [scenarioTitle, setScenarioTitle] = useState('');
  const [scenarioNotes, setScenarioNotes] = useState('');
  const [activeSimulationId, setActiveSimulationId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Automatically apply live CLP/BRL and UF rates whenever real-time market feed updates
  useEffect(() => {
    setUfRateClp(indicators.ufClp);
    if (!manualRateActive) {
      setExchangeRateBrlClp(indicators.brlToClp);
    }
  }, [indicators.brlToClp, indicators.ufClp, manualRateActive]);

  const handleRefreshLiveRates = async () => {
    if (loadingRates) return;
    const live = await refreshLiveRates();
    setUfRateClp(live.ufClp);
    setExchangeRateBrlClp(live.brlToClp);
    setManualRateActive(false);
    setStatusFeedback({
      type: 'ok',
      text: live.isLive
        ? `Câmbio CLP/BRL atualizado em tempo real (${formatBrlToClpLabel(live.brlToClp)} · ${formatClp1000ToBrlLabel(live.clp1000ToBrl)} · ${live.provider}).`
        : 'Não foi possível consultar o mercado agora — mantida a base de referência 2026.',
    });
  };

  useEffect(() => {
    if (!hasSyncedInitial) {
      setCityId(diagnosticDefaults.cityId);
      setCompareCityId(diagnosticDefaults.compareCityId);
      setHousingProfile(diagnosticDefaults.housingProfile);
      setLifestyleTier(diagnosticDefaults.lifestyleTier);
      setHealthPlan(diagnosticDefaults.healthPlan);
      setMobilityMode(diagnosticDefaults.mobilityMode);
      setEducationTier(diagnosticDefaults.educationTier);
      setSeasonMode(diagnosticDefaults.seasonMode);
      setAdults(diagnosticDefaults.adults);
      setDependentsCount(diagnosticDefaults.dependentsCount);
      setMonthlyIncomeBrlInput(
        diagnosticDefaults.monthlyIncomeBrl ? String(diagnosticDefaults.monthlyIncomeBrl) : '',
      );
      setHasSyncedInitial(true);
    }
  }, [diagnosticDefaults, hasSyncedInitial]);

  useEffect(() => {
    saveStoredComparisonCityIds(trioCityIds);
  }, [trioCityIds]);

  useEffect(() => {
    if (!userProfile?.uid) return;
    const unsub = subscribeUserCostSimulations(
      userProfile.uid,
      (list) => setSavedSimulations(list),
      () => undefined,
    );
    return () => unsub();
  }, [userProfile?.uid]);

  const parsedMonthlyIncomeBrl = useMemo(() => {
    const cleaned = Number(monthlyIncomeBrlInput.replace(',', '.').trim());
    return Number.isFinite(cleaned) && cleaned > 0 ? cleaned : undefined;
  }, [monthlyIncomeBrlInput]);

  const simulatorInput = useMemo(
    () => ({
      cityId,
      compareCityId: compareEnabled ? compareCityId : undefined,
      housingProfile,
      lifestyleTier,
      healthPlan,
      mobilityMode,
      educationTier,
      seasonMode,
      withoutLocalGuarantor,
      adults,
      dependentsCount,
      exchangeRateBrlClp,
      ufRateClp,
      monthlyIncomeBrl: parsedMonthlyIncomeBrl,
      categoryOverridesClp,
    }),
    [
      cityId,
      compareEnabled,
      compareCityId,
      housingProfile,
      lifestyleTier,
      healthPlan,
      mobilityMode,
      educationTier,
      seasonMode,
      withoutLocalGuarantor,
      adults,
      dependentsCount,
      exchangeRateBrlClp,
      ufRateClp,
      parsedMonthlyIncomeBrl,
      categoryOverridesClp,
    ],
  );

  const sharedMultiCityInput = useMemo(
    () => ({
      housingProfile,
      lifestyleTier,
      healthPlan,
      mobilityMode,
      educationTier,
      seasonMode,
      withoutLocalGuarantor,
      adults,
      dependentsCount,
      exchangeRateBrlClp,
      ufRateClp,
      monthlyIncomeBrl: parsedMonthlyIncomeBrl,
    }),
    [
      housingProfile,
      lifestyleTier,
      healthPlan,
      mobilityMode,
      educationTier,
      seasonMode,
      withoutLocalGuarantor,
      adults,
      dependentsCount,
      exchangeRateBrlClp,
      ufRateClp,
      parsedMonthlyIncomeBrl,
    ],
  );

  const comparison = useMemo(() => compareChileCityCosts(simulatorInput), [simulatorInput]);
  const primarySeriesName = comparison.primary.city.shortName;
  const compareSeriesName = comparison.compare?.city.shortName || '';

  const chartData = useMemo(
    () =>
      comparison.rows.map((row) => {
        const convert = (clp: number) =>
          displayCurrency === 'BRL'
            ? clpToBrl(clp, exchangeRateBrlClp)
            : displayCurrency === 'UF'
              ? clpToUf(clp, ufRateClp)
              : clp;
        return {
          name: SHORT_CATEGORY_LABELS[row.key],
          fullLabel: row.label,
          [primarySeriesName]: convert(row.primaryClp),
          ...(comparison.compare ? { [compareSeriesName]: convert(row.compareClp) } : {}),
        };
      }),
    [comparison, displayCurrency, exchangeRateBrlClp, ufRateClp, primarySeriesName, compareSeriesName],
  );

  const hasCustomOverrides = Object.keys(categoryOverridesClp).length > 0;
  const housingShare =
    comparison.primary.breakdown.find((b) => b.key === 'moradia')?.sharePercent ?? 0;

  const activeLifestyleLabel =
    LIFESTYLE_TIER_OPTIONS.find((l) => l.id === lifestyleTier)?.shortLabel || 'Equilibrado';
  const activeHealthLabel =
    HEALTH_PLAN_OPTIONS.find((h) => h.id === healthPlan)?.shortLabel || 'Isapre';
  const activeMobilityLabel =
    MOBILITY_MODE_OPTIONS.find((m) => m.id === mobilityMode)?.shortLabel || 'Misto';
  const activeSeasonLabel =
    SEASON_MODE_OPTIONS.find((s) => s.id === seasonMode)?.shortLabel || 'Média Anual';

  const applyPersonaPreset = (preset: SimulatorPersonaPreset) => {
    setCityId(preset.cityId);
    setCompareCityId(preset.compareCityId);
    setHousingProfile(preset.housingProfile);
    setLifestyleTier(preset.lifestyleTier);
    setHealthPlan(preset.healthPlan);
    setMobilityMode(preset.mobilityMode);
    setEducationTier(preset.educationTier);
    setSeasonMode(preset.seasonMode);
    setAdults(preset.adults);
    setDependentsCount(preset.dependentsCount);
    setWithoutLocalGuarantor(preset.withoutLocalGuarantor);
    setCategoryOverridesClp({});
    setActivePresetId(preset.id);
    setActiveSimulationId(null);
    setStatusFeedback({
      type: 'ok',
      text: `Perfil "${preset.label}" aplicado (${preset.subtitle}).`,
    });
  };

  const applyDiagnosticDefaults = () => {
    setCityId(diagnosticDefaults.cityId);
    setCompareCityId(diagnosticDefaults.compareCityId);
    setHousingProfile(diagnosticDefaults.housingProfile);
    setLifestyleTier(diagnosticDefaults.lifestyleTier);
    setHealthPlan(diagnosticDefaults.healthPlan);
    setMobilityMode(diagnosticDefaults.mobilityMode);
    setEducationTier(diagnosticDefaults.educationTier);
    setSeasonMode(diagnosticDefaults.seasonMode);
    setAdults(diagnosticDefaults.adults);
    setDependentsCount(diagnosticDefaults.dependentsCount);
    setExchangeRateBrlClp(indicators.brlToClp);
    setManualRateActive(false);
    setMonthlyIncomeBrlInput(
      diagnosticDefaults.monthlyIncomeBrl ? String(diagnosticDefaults.monthlyIncomeBrl) : '',
    );
    setCategoryOverridesClp({});
    setActivePresetId(null);
    setActiveSimulationId(null);
    setStatusFeedback({
      type: 'ok',
      text: 'Simulação restaurada para o seu perfil inicial com o câmbio atualizado.',
    });
  };

  const handleSwapCities = () => {
    if (!compareEnabled || compareCityId === cityId) return;
    const prevPrimary = cityId;
    setCityId(compareCityId);
    setCompareCityId(prevPrimary);
    setCategoryOverridesClp({});
  };

  const handleSaveSimulation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || !userProfile?.uid) return;
    const housingLabel =
      HOUSING_PROFILE_OPTIONS.find((h) => h.id === housingProfile)?.shortLabel || 'Simulação';
    const defaultName = `${primarySeriesName} · ${housingLabel}`;
    const finalTitle = (scenarioTitle.trim() || defaultName).slice(0, 140);

    setSaving(true);
    setStatusFeedback(null);
    try {
      const existing = activeSimulationId
        ? savedSimulations.find((s) => s.id === activeSimulationId)
        : undefined;
      const saved = await saveUserCostSimulation(
        userProfile.uid,
        {
          id: existing?.id,
          createdAt: existing?.createdAt,
          clientId: client?.id,
          title: finalTitle,
          cityId,
          compareCityId: compareEnabled && compareCityId !== cityId ? compareCityId : undefined,
          housingProfile,
          lifestyleTier,
          healthPlan,
          mobilityMode,
          educationTier,
          seasonMode,
          adults,
          dependentsCount,
          exchangeRateBrlClp,
          monthlyIncomeBrl: parsedMonthlyIncomeBrl,
          monthlyClpTotal: comparison.primary.monthlyClpTotal,
          monthlyBrlTotal: comparison.primary.monthlyBrlTotal,
          compareMonthlyClpTotal: comparison.compare?.monthlyClpTotal,
          arrivalReserveClp: comparison.primary.arrivalReserveClp,
          arrivalReserveBrl: comparison.primary.arrivalReserveBrl,
          diagnosticBased: diagnosticDefaults.diagnosticBased,
          diagnosticGoal: diagnosticDefaults.diagnosticGoal,
          notes: scenarioNotes,
        },
        userProfile.role,
      );
      setActiveSimulationId(saved.id);
      setScenarioTitle(saved.title);
      setStatusFeedback({
        type: 'ok',
        text: `Cenário "${saved.title}" salvo no seu perfil.`,
      });
    } catch (err) {
      const friendly = translateAppError(err, { source: 'portal-cost-simulator-save' });
      setStatusFeedback({ type: 'err', text: `${friendly.title}: ${friendly.message}` });
    } finally {
      setSaving(false);
    }
  };

  const handleLoadSimulation = (sim: ClientCostSimulation) => {
    setActiveSimulationId(sim.id);
    setActivePresetId(null);
    setScenarioTitle(sim.title);
    setScenarioNotes(sim.notes || '');
    setCityId(sim.cityId);
    if (sim.compareCityId && sim.compareCityId !== sim.cityId) {
      setCompareEnabled(true);
      setCompareCityId(sim.compareCityId);
    } else {
      setCompareEnabled(false);
    }
    setHousingProfile(sim.housingProfile);
    setLifestyleTier(sim.lifestyleTier);
    if (sim.healthPlan) setHealthPlan(sim.healthPlan);
    if (sim.mobilityMode) setMobilityMode(sim.mobilityMode);
    if (sim.educationTier) setEducationTier(sim.educationTier);
    if (sim.seasonMode) setSeasonMode(sim.seasonMode);
    setAdults(sim.adults);
    setDependentsCount(sim.dependentsCount);
    // Keep applying today's live CLP/BRL exchange rate automatically so BRL values are always current
    setExchangeRateBrlClp(indicators.brlToClp);
    setManualRateActive(false);
    setMonthlyIncomeBrlInput(sim.monthlyIncomeBrl ? String(sim.monthlyIncomeBrl) : '');
    setCategoryOverridesClp({});
    const rateDiff = Math.abs(indicators.brlToClp - sim.exchangeRateBrlClp) >= 0.5;
    setStatusFeedback({
      type: 'ok',
      text: rateDiff
        ? `Cenário "${sim.title}" carregado com o câmbio em tempo real de hoje (${formatBrlToClpLabel(indicators.brlToClp)}).`
        : `Cenário "${sim.title}" carregado.`,
    });
  };

  const handleDeleteSimulation = async (sim: ClientCostSimulation) => {
    if (deletingId || !userProfile?.uid) return;
    setDeletingId(sim.id);
    setStatusFeedback(null);
    try {
      await deleteUserCostSimulation(userProfile.uid, sim.id, sim.title, userProfile.role);
      if (activeSimulationId === sim.id) {
        setActiveSimulationId(null);
      }
      setStatusFeedback({ type: 'ok', text: `Cenário "${sim.title}" removido.` });
    } catch (err) {
      const friendly = translateAppError(err, { source: 'portal-cost-simulator-delete' });
      setStatusFeedback({ type: 'err', text: `${friendly.title}: ${friendly.message}` });
    } finally {
      setDeletingId(null);
    }
  };

  const handleExportConsolidatedPdfClick = () => {
    if (!onExportConsolidatedPdf || exportConsolidatedBusy) return;
    const liveSnapshot: LiveCostSimulationSnapshot = {
      title: scenarioTitle.trim() || undefined,
      cityId,
      compareCityId: compareEnabled ? compareCityId : undefined,
      housingProfile,
      lifestyleTier,
      healthPlan,
      mobilityMode,
      educationTier,
      seasonMode,
      adults,
      dependentsCount,
      exchangeRateBrlClp,
      monthlyClpTotal: comparison.primary.monthlyClpTotal,
      monthlyBrlTotal: comparison.primary.monthlyBrlTotal,
      compareMonthlyClpTotal: comparison.compare?.monthlyClpTotal,
      arrivalReserveClp: comparison.primary.arrivalReserveClp,
      arrivalReserveBrl: comparison.primary.arrivalReserveBrl,
      notes: scenarioNotes.trim() || undefined,
    };
    void onExportConsolidatedPdf(liveSnapshot);
  };

  const formatSecondaryAmount = (clp: number): string => {
    if (displayCurrency === 'BRL') {
      return `${formatClpCompact(clp)} · ${formatUf(clpToUf(clp, ufRateClp))}`;
    }
    if (displayCurrency === 'CLP') {
      return `${formatBrl(clpToBrl(clp, exchangeRateBrlClp))} · ${formatUf(clpToUf(clp, ufRateClp))}`;
    }
    return `${formatBrl(clpToBrl(clp, exchangeRateBrlClp))} · ${formatClpCompact(clp)}`;
  };

  return (
    <div className="space-y-5" data-testid="chile-cost-simulator">
      {/* 1. Cabeçalho Limpo + Barra de Cotação Automática em Tempo Real */}
      <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl overflow-hidden">
        <div className="bg-[#070E1C] text-white px-5 sm:px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3.5">
          <div className="min-w-0">
            <h2 className="font-display text-lg sm:text-xl font-bold text-white flex items-center gap-2 leading-tight">
              <Calculator className="w-5 h-5 text-[#C9A86A] shrink-0" />
              <span>Quanto custa viver no Chile</span>
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              Simulação em linguagem simples com valores em Real e Peso Chileno para {CHILE_CITY_PROFILES.length} cidades nas 16 regiões.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div
              className="inline-flex rounded-lg border border-white/20 bg-white/10 dark:bg-[#0D1422]/10 p-0.5 text-xs"
              role="group"
              aria-label="Moeda principal de exibição"
            >
              {(
                [
                  { id: 'BRL', label: 'Real (R$)' },
                  { id: 'CLP', label: 'Peso (CLP)' },
                  { id: 'UF', label: 'UF' },
                ] as const
              ).map((cur) => (
                <button
                  key={cur.id}
                  type="button"
                  onClick={() => setDisplayCurrency(cur.id)}
                  className={`px-3 py-1.5 rounded-md font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    displayCurrency === cur.id
                      ? 'bg-white dark:bg-[#0D1422] text-[#070E1C] dark:text-slate-100'
                      : 'text-slate-200 hover:text-white'
                  }`}
                >
                  {cur.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Barra de Câmbio CLP/BRL em Tempo Real */}
        <div
          className="px-5 sm:px-6 py-2.5 bg-[#F8FAFC] dark:bg-[#0B1220] border-b border-[#E5E7EB] dark:border-[#1E293B] flex flex-wrap lg:flex-nowrap items-center justify-between gap-x-3 gap-y-2 text-xs"
          data-testid="chile-live-rates-bar"
        >
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0 text-[#334155] dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#0B1628] dark:text-white whitespace-nowrap">
              <TrendingUp
                className={`w-3.5 h-3.5 shrink-0 ${
                  manualRateActive
                    ? 'text-amber-600 dark:text-amber-400'
                    : indicators.isLive
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-[#64748B] dark:text-slate-400'
                }`}
                aria-hidden="true"
              />
              {manualRateActive
                ? 'Câmbio manual'
                : indicators.isLive
                  ? 'Câmbio CLP/BRL ao vivo'
                  : 'Cotação base 2026'}
            </span>
            <span className="font-mono tabular-nums text-[11px] text-[#475569] dark:text-slate-300">
              {formatBrlToClpLabel(exchangeRateBrlClp)} ·{' '}
              {formatClp1000ToBrlLabel(Number((1000 / exchangeRateBrlClp).toFixed(2)))} · 1 UF ={' '}
              {formatClp(ufRateClp)} ({formatBrl(clpToBrl(ufRateClp, exchangeRateBrlClp))}) · 1 UTM ={' '}
              {formatClp(indicators.utmClp)} · US$ 1 = {formatClp(indicators.usdClp)} · IMM ={' '}
              {formatClp(indicators.immClp)}
            </span>
            {indicators.isLive && !manualRateActive && (
              <span className="text-[11px] text-[#64748B] dark:text-slate-400 whitespace-nowrap">
                · {indicators.provider} · {formatExchangeRateUpdatedLabel(indicators.updatedAt)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {manualRateActive && (
              <button
                type="button"
                onClick={() => {
                  setExchangeRateBrlClp(indicators.brlToClp);
                  setUfRateClp(indicators.ufClp);
                  setManualRateActive(false);
                }}
                className="text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline whitespace-nowrap shrink-0"
              >
                Voltar ao câmbio ao vivo
              </button>
            )}
            <button
              type="button"
              disabled={loadingRates}
              onClick={() => void handleRefreshLiveRates()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-xs font-semibold text-[#0B1628] dark:text-slate-200 hover:bg-[#F1F5F9] dark:hover:bg-[#192842] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingRates ? 'animate-spin' : ''}`} />
              {loadingRates ? 'Atualizando...' : 'Atualizar câmbio'}
            </button>
          </div>
        </div>

        {/* 2. RESULTADO IMEDIATO EM DESTAQUE (Acima da Dobra) */}
        <div className="p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4" data-testid="chile-cost-summary-cards">
            {/* Card 1: Custo Mensal */}
            <div className="rounded-xl border border-[#CBD5E1] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#111C30] p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#475569] dark:text-slate-300">
                  Custo mensal em {primarySeriesName}
                </span>
                <span className="text-[11px] font-medium text-[#0F3D91] dark:text-[#60A5FA] whitespace-nowrap">
                  {activeSeasonLabel}
                </span>
              </div>
              <div>
                <p
                  className="font-mono text-2xl sm:text-[26px] font-bold tabular-nums text-[#070E1C] dark:text-white leading-tight"
                  data-testid="sim-primary-monthly-total"
                >
                  {formatDisplayCurrency(
                    comparison.primary.monthlyClpTotal,
                    displayCurrency,
                    exchangeRateBrlClp,
                    ufRateClp,
                  )}
                  <span className="text-xs font-sans font-normal text-[#64748B] dark:text-slate-400">
                    /mês
                  </span>
                </p>
                <p className="text-xs font-mono tabular-nums text-[#475569] dark:text-slate-300 mt-1">
                  {formatSecondaryAmount(comparison.primary.monthlyClpTotal)}
                </p>
              </div>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400 pt-1.5 border-t border-[#E5E7EB] dark:border-[#1E293B]">
                Aluguel representa <strong className="text-[#0B1628] dark:text-slate-200">{housingShare}%</strong> do orçamento ({adults}{' '}
                {adults === 1 ? 'adulto' : 'adultos'}
                {dependentsCount > 0
                  ? ` + ${dependentsCount} ${dependentsCount === 1 ? 'filho' : 'filhos'}`
                  : ''}
                ).
              </p>
            </div>

            {/* Card 2: Quanto levar na chegada */}
            <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0B1220] p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#475569] dark:text-slate-300">
                  Reserva ideal para a chegada
                </span>
                <button
                  type="button"
                  onClick={() => setAnalysisTab('chegada')}
                  className="text-[11px] font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline whitespace-nowrap shrink-0"
                >
                  Ver detalhe
                </button>
              </div>
              <div>
                <p
                  className="font-mono text-2xl sm:text-[26px] font-bold tabular-nums text-[#070E1C] dark:text-white leading-tight"
                  data-testid="sim-arrival-reserve"
                >
                  {formatDisplayCurrency(
                    comparison.primary.arrivalReserveClp,
                    displayCurrency,
                    exchangeRateBrlClp,
                    ufRateClp,
                  )}
                </p>
                <p className="text-xs font-mono tabular-nums text-[#475569] dark:text-slate-300 mt-1">
                  {formatSecondaryAmount(comparison.primary.arrivalReserveClp)}
                </p>
              </div>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400 pt-1.5 border-t border-[#E5E7EB] dark:border-[#1E293B]">
                Inclui caução ({comparison.primary.arrival.guaranteeMonths}m) + corretor + 3 meses de segurança.
              </p>
            </div>

            {/* Card 3: Renda recomendada (Regra 3x) ou Saldo da Renda */}
            <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0B1220] p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#475569] dark:text-slate-300">
                  {parsedMonthlyIncomeBrl
                    ? 'Situação da sua renda mensal'
                    : 'Renda mínima para alugar'}
                </span>
                {comparison.primary.meetsRentIncomeRule === true ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : comparison.primary.meetsRentIncomeRule === false ? (
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                ) : null}
              </div>

              {parsedMonthlyIncomeBrl && comparison.primary.monthlyBalanceBrl !== null ? (
                <>
                  <div>
                    <p
                      className={`font-mono text-2xl sm:text-[26px] font-bold tabular-nums leading-tight ${
                        comparison.primary.monthlyBalanceBrl >= 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {comparison.primary.monthlyBalanceBrl >= 0 ? '+' : ''}
                      {formatBrl(comparison.primary.monthlyBalanceBrl)}
                      <span className="text-xs font-sans font-normal text-[#64748B] dark:text-slate-400">
                        /mês
                      </span>
                    </p>
                    <p className="text-xs text-[#475569] dark:text-slate-300 mt-1">
                      Sua renda cobre{' '}
                      <strong className="font-mono tabular-nums">
                        {comparison.primary.incomeCoveragePercent}%
                      </strong>{' '}
                      do custo mensal.
                    </p>
                  </div>
                  <p className="text-[11px] text-[#64748B] dark:text-slate-400 pt-1.5 border-t border-[#E5E7EB] dark:border-[#1E293B]">
                    {comparison.primary.meetsRentIncomeRule
                      ? 'Atende a regra 3× aluguel exigida por imobiliárias.'
                      : `Imobiliárias pedem ${formatBrl(comparison.primary.requiredMonthlyIncomeRentRuleBrl)}/mês (3× o aluguel).`}
                  </p>
                </>
              ) : (
                <>
                  <div>
                    <p className="font-mono text-2xl sm:text-[26px] font-bold tabular-nums text-[#070E1C] dark:text-white leading-tight">
                      {formatDisplayCurrency(
                        comparison.primary.requiredMonthlyIncomeRentRuleClp,
                        displayCurrency,
                        exchangeRateBrlClp,
                        ufRateClp,
                      )}
                      <span className="text-xs font-sans font-normal text-[#64748B] dark:text-slate-400">
                        /mês
                      </span>
                    </p>
                    <p className="text-xs font-mono tabular-nums text-[#475569] dark:text-slate-300 mt-1">
                      {formatSecondaryAmount(comparison.primary.requiredMonthlyIncomeRentRuleClp)}
                    </p>
                  </div>
                  <p className="text-[11px] text-[#64748B] dark:text-slate-400 pt-1.5 border-t border-[#E5E7EB] dark:border-[#1E293B]">
                    Imobiliárias chilenas exigem renda comprovada de 3× o valor do aluguel.
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Faixa de comparativo quando 2ª cidade está ativa */}
          {comparison.compare && (
            <div className="px-4 py-3 rounded-lg bg-[#EFF6FF] dark:bg-[#13223D] border border-[#BFDBFE] dark:border-[#1E3A5F] flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[#0B1628] dark:text-slate-100">
                <strong>Comparando {primarySeriesName} × {compareSeriesName}:</strong>{' '}
                {comparison.monthlyDiffClp === 0 ? (
                  'Custo mensal praticamente igual entre as duas cidades.'
                ) : (
                  <>
                    <strong>{compareSeriesName}</strong> fica{' '}
                    <span
                      className={`font-mono font-bold tabular-nums ${
                        comparison.monthlyDiffClp < 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {formatBrl(Math.abs(comparison.monthlyDiffBrl))}/mês (
                      {comparison.monthlyDiffPercent > 0 ? '+' : ''}
                      {comparison.monthlyDiffPercent}%)
                    </span>{' '}
                    {comparison.monthlyDiffClp < 0 ? 'mais barata' : 'mais cara'} — diferença de{' '}
                    <strong className="font-mono tabular-nums">
                      {formatBrl(Math.abs(comparison.annualDiffBrl))}/ano
                    </strong>
                    .
                  </>
                )}
              </span>
              <button
                type="button"
                onClick={handleSwapCities}
                className="text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline whitespace-nowrap shrink-0"
              >
                Trocar principal
              </button>
            </div>
          )}

          {/* 3. PASSO 1 — CONFIGURAÇÃO RÁPIDA E INTUITIVA */}
          <div className="pt-2 border-t border-[#E5E7EB] dark:border-[#1E293B] space-y-4">
            {/* Perfis prontos em 1 clique */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold text-[#475569] dark:text-slate-400 mr-1 inline-flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-[#C9A86A]" />
                  Comece por um perfil:
                </span>
                {SIMULATOR_PERSONA_PRESETS.map((preset) => {
                  const active = activePresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPersonaPreset(preset)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'border-[#0F3D91] bg-[#0F3D91] text-white'
                          : 'border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-[#0B1628] dark:text-slate-200 hover:border-[#0F3D91]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
              {diagnosticDefaults.diagnosticBased && (
                <button
                  type="button"
                  onClick={applyDiagnosticDefaults}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline whitespace-nowrap shrink-0 self-start sm:self-auto"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Usar meu diagnóstico
                </button>
              )}
            </div>

            {/* Seletor de Cidade + Comparador + Explorador das 16 cidades */}
            <ChileLocalitySelector
              cityId={cityId}
              compareEnabled={compareEnabled}
              compareCityId={compareCityId}
              housingProfile={housingProfile}
              ufRateClp={ufRateClp}
              onChangeCity={(id) => {
                setCityId(id);
                setCategoryOverridesClp({});
                setActivePresetId(null);
              }}
              onToggleCompare={(enabled) => setCompareEnabled(enabled)}
              onChangeCompareCity={(id) => setCompareCityId(id)}
              onSwapCities={handleSwapCities}
            />

            {/* Tipo de Moradia com valor já em R$ e CLP */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#0B1628] dark:text-white">
                  Onde você pretende morar em {primarySeriesName}?
                </span>
                <span className="text-[11px] text-[#64748B] dark:text-slate-400">
                  Valores médios reais de aluguel mensal
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {HOUSING_PROFILE_OPTIONS.map((opt) => {
                  const active = housingProfile === opt.id;
                  const cityRentClp = comparison.primary.city.rentByHousingClp[opt.id];
                  const cityRentBrl = clpToBrl(cityRentClp, exchangeRateBrlClp);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setHousingProfile(opt.id);
                        setCategoryOverridesClp({});
                        setActivePresetId(null);
                      }}
                      className={`text-left p-3.5 rounded-xl border transition-colors ${
                        active
                          ? 'border-[#0F3D91] bg-[#EFF6FF] dark:bg-[#13223D] dark:border-[#60A5FA]'
                          : 'border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0B1220] hover:border-[#94A3B8]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#0B1628] dark:text-white">
                          {opt.label}
                        </span>
                        {active && (
                          <Check className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA] shrink-0" />
                        )}
                      </div>
                      <p className="text-sm font-mono font-bold tabular-nums text-[#0F3D91] dark:text-[#60A5FA] mt-1">
                        {formatBrl(cityRentBrl)}
                        <span className="text-[11px] font-normal text-[#64748B] dark:text-slate-400">
                          /mês
                        </span>
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-[#64748B] dark:text-slate-400">
                        ≈ {formatClpCompact(cityRentClp)} ({formatUf(clpToUf(cityRentClp, ufRateClp))})
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Pessoas na Casa + Renda Mensal + Botão Personalizar Detalhes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 pt-1 items-end">
              {/* Adultos */}
              <div className="lg:col-span-3 p-3 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1220] flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-[#0B1628] dark:text-white flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
                    Adultos
                  </p>
                  <p className="text-[11px] text-[#64748B] dark:text-slate-400">1 a 6 pessoas</p>
                </div>
                <div className="inline-flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Diminuir adultos"
                    disabled={adults <= 1}
                    onClick={() => setAdults((v) => Math.max(1, v - 1))}
                    className="w-8 h-8 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] flex items-center justify-center text-[#0B1628] dark:text-white disabled:opacity-40"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono text-sm font-bold tabular-nums w-5 text-center text-[#0B1628] dark:text-white">
                    {adults}
                  </span>
                  <button
                    type="button"
                    aria-label="Aumentar adultos"
                    disabled={adults >= 6}
                    onClick={() => setAdults((v) => Math.min(6, v + 1))}
                    className="w-8 h-8 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] flex items-center justify-center text-[#0B1628] dark:text-white disabled:opacity-40"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Filhos / Dependentes */}
              <div className="lg:col-span-3 p-3 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1220] flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-[#0B1628] dark:text-white flex items-center gap-1.5">
                    <GraduationCap className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
                    Filhos
                  </p>
                  <p className="text-[11px] text-[#64748B] dark:text-slate-400">Em idade escolar</p>
                </div>
                <div className="inline-flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Diminuir filhos"
                    disabled={dependentsCount <= 0}
                    onClick={() => setDependentsCount((v) => Math.max(0, v - 1))}
                    className="w-8 h-8 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] flex items-center justify-center text-[#0B1628] dark:text-white disabled:opacity-40"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono text-sm font-bold tabular-nums w-5 text-center text-[#0B1628] dark:text-white">
                    {dependentsCount}
                  </span>
                  <button
                    type="button"
                    aria-label="Aumentar filhos"
                    disabled={dependentsCount >= 8}
                    onClick={() => setDependentsCount((v) => Math.min(8, v + 1))}
                    className="w-8 h-8 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] flex items-center justify-center text-[#0B1628] dark:text-white disabled:opacity-40"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Renda Mensal (R$) */}
              <div className="lg:col-span-3 space-y-1">
                <label
                  htmlFor="sim-monthly-income"
                  className="text-xs font-bold text-[#0B1628] dark:text-white flex items-center gap-1.5"
                >
                  <Wallet className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
                  Sua renda mensal em R$ (opcional)
                </label>
                <input
                  id="sim-monthly-income"
                  type="number"
                  min={0}
                  step={500}
                  placeholder="Ex.: 12000"
                  value={monthlyIncomeBrlInput}
                  onChange={(e) => setMonthlyIncomeBrlInput(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-sm font-mono tabular-nums text-[#0B1628] dark:text-white"
                />
              </div>

              {/* Botão Expandir Personalização Avançada */}
              <div className="lg:col-span-3">
                <button
                  type="button"
                  onClick={() => setDetailsOpen((prev) => !prev)}
                  aria-expanded={detailsOpen}
                  data-testid="sim-toggle-details-btn"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D1D5DB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#111C30] hover:bg-[#EFF6FF] dark:hover:bg-[#192842] text-xs font-semibold text-[#0B1628] dark:text-white flex items-center justify-between gap-2 transition-colors"
                >
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA] shrink-0" />
                    <span>Personalizar detalhes</span>
                  </span>
                  {detailsOpen ? (
                    <ChevronUp className="w-4 h-4 shrink-0 text-[#64748B] dark:text-slate-400" />
                  ) : (
                    <ChevronDown className="w-4 h-4 shrink-0 text-[#64748B] dark:text-slate-400" />
                  )}
                </button>
              </div>
            </div>

            {/* Resumo discreto dos detalhes quando recolhido */}
            {!detailsOpen && (
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Configuração atual: <strong className="text-[#0B1628] dark:text-slate-200">{activeLifestyleLabel}</strong> ·{' '}
                Saúde <strong className="text-[#0B1628] dark:text-slate-200">{activeHealthLabel}</strong> ·{' '}
                Transporte <strong className="text-[#0B1628] dark:text-slate-200">{activeMobilityLabel}</strong> ·{' '}
                Clima <strong className="text-[#0B1628] dark:text-slate-200">{activeSeasonLabel}</strong>
              </p>
            )}

            {/* PASSO 2 — PERSONALIZAÇÃO AVANÇADA (Expansível) */}
            {detailsOpen && (
              <div
                className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1220] border border-[#E5E7EB] dark:border-[#1E293B] space-y-4"
                data-testid="sim-advanced-details"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {/* Estilo de Vida */}
                  <div className="space-y-1.5">
                    <span className="text-xs font-bold text-[#0B1628] dark:text-white block">
                      Padrão de consumo
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {LIFESTYLE_TIER_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setLifestyleTier(opt.id);
                            setCategoryOverridesClp({});
                            setActivePresetId(null);
                          }}
                          className={`px-2 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                            lifestyleTier === opt.id
                              ? 'border-[#0F3D91] bg-[#0F3D91] text-white'
                              : 'border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-[#0B1628] dark:text-slate-200'
                          }`}
                        >
                          {opt.shortLabel}
                        </button>
                      ))}
                    </div>
                    <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                      {LIFESTYLE_TIER_OPTIONS.find((o) => o.id === lifestyleTier)?.description}
                    </p>
                  </div>

                  {/* Saúde */}
                  <div className="space-y-1.5">
                    <span className="text-xs font-bold text-[#0B1628] dark:text-white flex items-center gap-1.5">
                      <HeartPulse className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
                      Plano de Saúde no Chile
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {HEALTH_PLAN_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setHealthPlan(opt.id);
                            setCategoryOverridesClp({});
                            setActivePresetId(null);
                          }}
                          className={`px-2 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                            healthPlan === opt.id
                              ? 'border-[#0F3D91] bg-[#0F3D91] text-white'
                              : 'border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-[#0B1628] dark:text-slate-200'
                          }`}
                        >
                          {opt.shortLabel}
                        </button>
                      ))}
                    </div>
                    <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                      {HEALTH_PLAN_OPTIONS.find((o) => o.id === healthPlan)?.description}
                    </p>
                  </div>

                  {/* Transporte */}
                  <div className="space-y-1.5">
                    <span className="text-xs font-bold text-[#0B1628] dark:text-white flex items-center gap-1.5">
                      <Car className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
                      Mobilidade diária
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {MOBILITY_MODE_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setMobilityMode(opt.id);
                            setCategoryOverridesClp({});
                            setActivePresetId(null);
                          }}
                          className={`px-2 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                            mobilityMode === opt.id
                              ? 'border-[#0F3D91] bg-[#0F3D91] text-white'
                              : 'border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-[#0B1628] dark:text-slate-200'
                          }`}
                        >
                          {opt.shortLabel}
                        </button>
                      ))}
                    </div>
                    <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                      {MOBILITY_MODE_OPTIONS.find((o) => o.id === mobilityMode)?.description}
                    </p>
                  </div>

                  {/* Época do Ano */}
                  <div className="space-y-1.5">
                    <span className="text-xs font-bold text-[#0B1628] dark:text-white flex items-center gap-1.5">
                      <Snowflake className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
                      Época do ano (Aquecimento)
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {SEASON_MODE_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setSeasonMode(opt.id);
                            setCategoryOverridesClp({});
                          }}
                          className={`px-2 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                            seasonMode === opt.id
                              ? 'border-[#0F3D91] bg-[#0F3D91] text-white'
                              : 'border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-[#0B1628] dark:text-slate-200'
                          }`}
                        >
                          {opt.shortLabel}
                        </button>
                      ))}
                    </div>
                    <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                      {SEASON_MODE_OPTIONS.find((o) => o.id === seasonMode)?.description}
                    </p>
                  </div>

                  {/* Escola dos Filhos */}
                  <div className="space-y-1.5">
                    <span className="text-xs font-bold text-[#0B1628] dark:text-white flex items-center gap-1.5">
                      <GraduationCap className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
                      Colégio ({dependentsCount > 0 ? `${dependentsCount} filho(s)` : 'sem filhos'})
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {EDUCATION_TIER_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={dependentsCount === 0}
                          onClick={() => {
                            setEducationTier(opt.id);
                            setCategoryOverridesClp({});
                          }}
                          className={`px-2 py-2 rounded-lg border text-xs font-semibold transition-colors disabled:opacity-45 ${
                            educationTier === opt.id && dependentsCount > 0
                              ? 'border-[#0F3D91] bg-[#0F3D91] text-white'
                              : 'border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-[#0B1628] dark:text-slate-200'
                          }`}
                        >
                          {opt.shortLabel}
                        </button>
                      ))}
                    </div>
                    <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                      {dependentsCount === 0
                        ? 'Aumente o número de filhos acima para simular escola.'
                        : EDUCATION_TIER_OPTIONS.find((o) => o.id === educationTier)?.description}
                    </p>
                  </div>

                  {/* Câmbio Manual & Sem Fiador */}
                  <div className="space-y-2.5">
                    <div>
                      <label
                        htmlFor="sim-exchange-rate"
                        className="text-xs font-bold text-[#0B1628] dark:text-white block mb-1"
                      >
                        Câmbio personalizado (1 R$ em CLP)
                      </label>
                      <input
                        id="sim-exchange-rate"
                        type="number"
                        min={50}
                        max={500}
                        step={0.5}
                        value={exchangeRateBrlClp}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (Number.isFinite(v) && v >= 50 && v <= 500) {
                            setExchangeRateBrlClp(v);
                            setManualRateActive(true);
                          }
                        }}
                        className="w-full px-3 py-1.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-xs font-mono tabular-nums text-[#0B1628] dark:text-white"
                      />
                    </div>
                    <label className="flex items-start gap-2 cursor-pointer text-xs text-[#334155] dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={withoutLocalGuarantor}
                        onChange={(e) => setWithoutLocalGuarantor(e.target.checked)}
                        className="mt-0.5 rounded border-[#D1D5DB] dark:border-[#2C3F5E]"
                      />
                      <span>Sem fiador chileno (calcular 2 meses de caução na chegada)</span>
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 4. ABAS DE ANÁLISE CLARA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] overflow-x-auto max-w-full"
          role="tablist"
          aria-label="Visões do simulador de custos"
        >
          {(
            [
              {
                id: 'distribuicao',
                label: 'Para onde vai o dinheiro',
                icon: <BarChart3 className="w-3.5 h-3.5 shrink-0" />,
              },
              {
                id: 'lado_a_lado',
                label: `Lado a lado (${trioCityIds.length}/${MAX_COMPARISON_CITIES})`,
                icon: <Columns3 className="w-3.5 h-3.5 shrink-0" />,
              },
              {
                id: 'ranking',
                label: `Comparar ${CHILE_CITY_PROFILES.length} cidades`,
                icon: <Compass className="w-3.5 h-3.5 shrink-0" />,
              },
              {
                id: 'chegada',
                label: 'Chegada & 12 meses',
                icon: <CalendarRange className="w-3.5 h-3.5 shrink-0" />,
              },
            ] as const
          ).map((tabItem) => (
            <button
              key={tabItem.id}
              type="button"
              role="tab"
              aria-selected={analysisTab === tabItem.id}
              onClick={() => setAnalysisTab(tabItem.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                analysisTab === tabItem.id
                  ? 'bg-[#070E1C] dark:bg-[#0F3D91] text-white'
                  : 'text-[#475569] dark:text-slate-300 hover:text-[#0B1628] dark:hover:text-white'
              }`}
            >
              {tabItem.icon}
              {tabItem.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setGlossaryOpen((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline self-start sm:self-auto whitespace-nowrap shrink-0"
        >
          <BookOpen className="w-3.5 h-3.5" />
          {glossaryOpen ? 'Ocultar guia de termos do Chile' : 'Entenda UF, Gastos Comunes e Fonasa'}
        </button>
      </div>

      {/* Mini-Glossário Didático (Termos do Chile em Português Simples) */}
      {glossaryOpen && (
        <div
          className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs"
          data-testid="chile-cost-glossary"
        >
          <div className="space-y-1">
            <p className="font-bold text-[#0B1628] dark:text-white">O que é UF (Unidad de Fomento)?</p>
            <p className="text-[#475569] dark:text-slate-400 leading-relaxed">
              É uma unidade financeira chilena reajustada pela inflação. Hoje vale{' '}
              <strong className="font-mono">{formatClp(ufRateClp)}</strong> (
              <strong className="font-mono">{formatBrl(clpToBrl(ufRateClp, exchangeRateBrlClp))}</strong>).
              Muitos aluguéis e planos de saúde são cobrados em UF.
            </p>
          </div>
          <div className="space-y-1">
            <p className="font-bold text-[#0B1628] dark:text-white">O que são Gastos Comunes?</p>
            <p className="text-[#475569] dark:text-slate-400 leading-relaxed">
              É o condomínio mensal do edifício. Em muitos prédios no Chile, a água quente central e o aquecimento vêm somados nesse boleto — sempre confirme antes de alugar.
            </p>
          </div>
          <div className="space-y-1">
            <p className="font-bold text-[#0B1628] dark:text-white">Fonasa vs. Isapre (Saúde)</p>
            <p className="text-[#475569] dark:text-slate-400 leading-relaxed">
              <strong>Fonasa</strong> é o sistema público (7% da renda, com filhos e cônjuge inclusos).{' '}
              <strong>Isapre</strong> são planos privados pagos em UF por pessoa, com acesso a clínicas particulares.
            </p>
          </div>
          <div className="space-y-1">
            <p className="font-bold text-[#0B1628] dark:text-white">Caução e Regra 3× Aluguel</p>
            <p className="text-[#475569] dark:text-slate-400 leading-relaxed">
              Para assinar contrato, imobiliárias costumam exigir renda comprovada de 3× o aluguel, 1 a 2 meses de garantia e 50% + IVA de comissão de corretagem.
            </p>
          </div>
        </div>
      )}

      {/* ABA 1: PARA ONDE VAI O DINHEIRO */}
      {analysisTab === 'distribuicao' && (
        <div className="space-y-5">
          {/* Barra visual de proporção mensal */}
          <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-[#0B1628] dark:text-white">
                Divisão do orçamento mensal — {primarySeriesName}
              </h3>
              <span className="text-xs font-mono font-bold tabular-nums text-[#0B1628] dark:text-white">
                Total: {formatDisplayCurrency(comparison.primary.monthlyClpTotal, displayCurrency, exchangeRateBrlClp, ufRateClp)}
              </span>
            </div>

            <div className="w-full h-3.5 rounded-full overflow-hidden flex bg-[#F1F5F9] dark:bg-[#1E293B]">
              {comparison.primary.breakdown
                .filter((item) => item.sharePercent > 0)
                .map((item) => (
                  <div
                    key={item.key}
                    style={{
                      width: `${item.sharePercent}%`,
                      backgroundColor: CATEGORY_BAR_COLORS[item.key],
                    }}
                    title={`${item.label}: ${item.sharePercent}%`}
                    className="h-full transition-all"
                  />
                ))}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-[#475569] dark:text-slate-300">
              {comparison.primary.breakdown
                .filter((item) => item.clp > 0)
                .map((item) => (
                  <span key={item.key} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: CATEGORY_BAR_COLORS[item.key] }}
                      aria-hidden="true"
                    />
                    <span>{SHORT_CATEGORY_LABELS[item.key]}</span>
                    <strong className="font-mono tabular-nums text-[#0B1628] dark:text-white">
                      {item.sharePercent}%
                    </strong>
                  </span>
                ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Lista Limpa de Categorias com Ajuste Fino */}
            <div className="lg:col-span-7 bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#E5E7EB] dark:border-[#1E293B] flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#0B1628] dark:text-white">
                    Detalhamento item por item
                  </h3>
                  <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                    Você pode alterar qualquer valor em CLP se já tiver um orçamento real.
                  </p>
                </div>
                {hasCustomOverrides && (
                  <button
                    type="button"
                    onClick={() => setCategoryOverridesClp({})}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Limpar ajustes
                  </button>
                )}
              </div>

              <div className="divide-y divide-[#E5E7EB] dark:divide-[#1E293B]">
                {comparison.primary.breakdown.map((item) => (
                  <div
                    key={item.key}
                    className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-[#F8FAFC] dark:hover:bg-[#111C30]/50 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: CATEGORY_BAR_COLORS[item.key] }}
                          aria-hidden="true"
                        />
                        <p className="text-xs font-bold text-[#0B1628] dark:text-white truncate">
                          {item.label}
                        </p>
                        <span className="text-[11px] font-mono tabular-nums text-[#64748B] dark:text-slate-400 shrink-0">
                          {item.sharePercent}%
                        </span>
                      </div>
                      <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5 pl-4">
                        {item.detailHint}
                      </p>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 pl-4 sm:pl-0 shrink-0">
                      <div className="text-left sm:text-right font-mono tabular-nums">
                        <p className="text-xs font-bold text-[#0B1628] dark:text-white">
                          {formatDisplayCurrency(item.clp, displayCurrency, exchangeRateBrlClp, ufRateClp)}
                        </p>
                        <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                          {displayCurrency === 'BRL'
                            ? formatClpCompact(item.clp)
                            : formatBrl(item.brl)}
                        </p>
                      </div>
                      <input
                        type="number"
                        min={0}
                        step={10000}
                        aria-label={`Ajustar ${item.label} em CLP`}
                        value={categoryOverridesClp[item.key] ?? item.clp}
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (raw === '') {
                            setCategoryOverridesClp((prev) => {
                              const next = { ...prev };
                              delete next[item.key];
                              return next;
                            });
                            return;
                          }
                          const num = Number(raw);
                          if (Number.isFinite(num) && num >= 0 && num <= 20000000) {
                            setCategoryOverridesClp((prev) => ({
                              ...prev,
                              [item.key]: Math.round(num),
                            }));
                          }
                        }}
                        className="w-24 px-2 py-1 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#111C30] text-right font-mono text-xs tabular-nums text-[#0B1628] dark:text-white"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Gráfico + Dicas Práticas da Cidade */}
            <div className="lg:col-span-5 space-y-5 min-w-0">
              <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 space-y-3 min-w-0">
                <h3 className="font-display text-sm font-bold text-[#0B1628] dark:text-white flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA]" />
                  {comparison.compare
                    ? `${primarySeriesName} vs. ${compareSeriesName}`
                    : `Gráfico de custos (${displayCurrency})`}
                </h3>
                <div className="w-full h-56 min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                      <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} />
                      <YAxis
                        tick={{ fontSize: 10 }}
                        width={62}
                        tickFormatter={(val: number) =>
                          displayCurrency === 'CLP'
                            ? formatClpCompact(val)
                            : displayCurrency === 'BRL'
                              ? `R$ ${Math.round(val).toLocaleString('pt-BR')}`
                              : `${val} UF`
                        }
                      />
                      <Tooltip
                        formatter={(val) => {
                          const num = Number(val ?? 0);
                          return displayCurrency === 'CLP'
                            ? formatClp(num)
                            : displayCurrency === 'BRL'
                              ? formatBrl(num)
                              : formatUf(num);
                        }}
                      />
                      {comparison.compare && <Legend wrapperStyle={{ fontSize: '11px' }} />}
                      <Bar dataKey={primarySeriesName} fill="#2563EB" radius={[4, 4, 0, 0]} />
                      {comparison.compare && compareSeriesName && (
                        <Bar dataKey={compareSeriesName} fill="#D4B475" radius={[4, 4, 0, 0]} />
                      )}
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Dicas reais da cidade selecionada */}
              <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 space-y-2.5">
                <h3 className="font-display text-sm font-bold text-[#0B1628] dark:text-white flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA]" />
                  Na prática em {primarySeriesName}
                </h3>
                <ul className="space-y-2 text-xs text-[#475569] dark:text-slate-300">
                  {comparison.primary.city.localInsights.map((tip) => (
                    <li key={tip} className="flex items-start gap-2 leading-relaxed">
                      <Info className="w-3.5 h-3.5 text-[#C9A86A] shrink-0 mt-0.5" />
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ABA 2: COMPARATIVO LADO A LADO (ATÉ 3 CIDADES) */}
      {analysisTab === 'lado_a_lado' && (
        <ChileMultiCityComparePanel
          selectedCityIds={trioCityIds}
          simulatorInput={sharedMultiCityInput}
          primaryCityId={cityId}
          displayCurrency={displayCurrency}
          onChangeSelectedCityIds={setTrioCityIds}
          onSetPrimaryCity={(id) => {
            setCityId(id);
            setCategoryOverridesClp({});
            setActivePresetId(null);
            setAnalysisTab('distribuicao');
          }}
        />
      )}

      {/* ABA 3: RANKING DAS CIDADES */}
      {analysisTab === 'ranking' && (
        <ChileCostRankingPanel
          simulatorInput={{
            cityId,
            ...sharedMultiCityInput,
          }}
          compareCityId={compareEnabled ? compareCityId : undefined}
          trioCityIds={trioCityIds}
          displayCurrency={displayCurrency}
          onSelectPrimary={(id) => {
            setCityId(id);
            setCategoryOverridesClp({});
            setActivePresetId(null);
            setAnalysisTab('distribuicao');
          }}
          onSelectCompare={(id) => {
            setCompareEnabled(true);
            setCompareCityId(id);
            setAnalysisTab('distribuicao');
          }}
          onToggleTrioCity={(id) => {
            setTrioCityIds((prev) => toggleComparisonCity(prev, id));
          }}
        />
      )}

      {/* ABA 3: CHEGADA & 12 MESES */}
      {analysisTab === 'chegada' && (
        <ChileArrivalProjectionPanel
          simulatorInput={simulatorInput}
          comparison={comparison}
          displayCurrency={displayCurrency}
          withoutLocalGuarantor={withoutLocalGuarantor}
          onToggleWithoutLocalGuarantor={setWithoutLocalGuarantor}
        />
      )}

      {/* 5. SALVAR CENÁRIO & EXPORTAR PDF */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form
          onSubmit={handleSaveSimulation}
          className="lg:col-span-6 bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 space-y-3.5"
        >
          <div>
            <h3 className="font-display text-sm font-bold text-[#0B1628] dark:text-white flex items-center gap-2">
              <BookmarkCheck className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA]" />
              Salvar simulação no seu perfil
            </h3>
            <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
              Guarde cenários para comparar cidades ou incluir no seu relatório PDF.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="sim-scenario-title"
                className="block text-xs font-semibold text-[#334155] dark:text-slate-300 mb-1"
              >
                Nome do cenário
              </label>
              <input
                id="sim-scenario-title"
                type="text"
                maxLength={140}
                value={scenarioTitle}
                onChange={(e) => setScenarioTitle(e.target.value)}
                placeholder={`${primarySeriesName} · ${HOUSING_PROFILE_OPTIONS.find((h) => h.id === housingProfile)?.shortLabel || '2D'}`}
                className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#111C30] text-xs text-[#0B1628] dark:text-white"
              />
            </div>
            <div>
              <label
                htmlFor="sim-scenario-notes"
                className="block text-xs font-semibold text-[#334155] dark:text-slate-300 mb-1"
              >
                Observação (opcional)
              </label>
              <input
                id="sim-scenario-notes"
                type="text"
                maxLength={300}
                value={scenarioNotes}
                onChange={(e) => setScenarioNotes(e.target.value)}
                placeholder="Ex.: Perto do metrô, início em março..."
                className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F8FAFC] dark:bg-[#111C30] text-xs text-[#0B1628] dark:text-white"
              />
            </div>
          </div>

          {statusFeedback && (
            <p
              className={`text-xs font-medium ${
                statusFeedback.type === 'ok'
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-rose-700 dark:text-rose-400'
              }`}
            >
              {statusFeedback.text}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F3D91] hover:bg-[#0B2D6E] text-white text-xs font-semibold disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Save className="w-3.5 h-3.5" />
              {saving
                ? 'Salvando...'
                : activeSimulationId
                  ? 'Atualizar cenário'
                  : 'Salvar no meu perfil'}
            </button>

            {onExportConsolidatedPdf && (
              <button
                type="button"
                disabled={exportConsolidatedBusy}
                onClick={handleExportConsolidatedPdfClick}
                data-testid="simulator-consolidated-pdf-btn"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] hover:bg-[#F1F5F9] dark:hover:bg-[#192842] text-xs font-semibold text-[#0B1628] dark:text-white disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <FileDown className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
                {exportConsolidatedBusy ? 'Gerando PDF...' : 'Exportar PDF Consolidado'}
              </button>
            )}
          </div>
        </form>

        {/* Cenários Salvos */}
        <div className="lg:col-span-6 bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold text-[#0B1628] dark:text-white flex items-center gap-2">
              <FolderCheck className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA]" />
              Cenários salvos ({savedSimulations.length})
            </h3>
          </div>

          {savedSimulations.length === 0 ? (
            <p className="text-xs text-[#64748B] dark:text-slate-400 py-5 text-center border border-dashed border-[#D1D5DB] dark:border-[#24324A] rounded-lg">
              Você ainda não salvou nenhuma simulação. Salve ao lado para consultar depois.
            </p>
          ) : (
            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {savedSimulations.map((sim) => {
                const isSelected = activeSimulationId === sim.id;
                const revalued = revalueSimulationWithLiveRate(sim, indicators.brlToClp);
                return (
                  <div
                    key={sim.id}
                    className={`p-3 rounded-lg border flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'border-[#0F3D91] bg-[#EFF6FF]/60 dark:bg-[#13223D]'
                        : 'border-[#E5E7EB] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1220]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#0B1628] dark:text-white truncate">
                        {sim.title}
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-[#0B1628] dark:text-slate-200">
                        {formatBrl(revalued.monthlyBrlLive)}/mês · {formatClpCompact(sim.monthlyClpTotal)} ·{' '}
                        <span className="text-[#64748B] dark:text-slate-400">
                          {formatDateBR(sim.updatedAt || sim.createdAt)}
                        </span>
                      </p>
                      {revalued.rateChanged && (
                        <p className="text-[10px] font-mono tabular-nums text-[#0F3D91] dark:text-[#60A5FA] mt-0.5">
                          Reavaliado ao câmbio atual (salvo em {formatBrl(revalued.savedMonthlyBrl)} ·{' '}
                          {revalued.monthlyDeltaBrl >= 0 ? '+' : ''}
                          {formatBrl(revalued.monthlyDeltaBrl)})
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleLoadSimulation(sim)}
                        className="px-2.5 py-1 rounded-md border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-[11px] font-semibold text-[#0B1628] dark:text-white hover:bg-[#F1F5F9] dark:hover:bg-[#1E2E47]"
                      >
                        Abrir
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === sim.id}
                        aria-label={`Remover cenário ${sim.title}`}
                        onClick={() => void handleDeleteSimulation(sim)}
                        className="p-1.5 rounded-md text-[#64748B] dark:text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
