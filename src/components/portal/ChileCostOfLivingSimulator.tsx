import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookmarkCheck,
  Calculator,
  CalendarRange,
  Check,
  Compass,
  FileDown,
  FolderCheck,
  GraduationCap,
  HeartPulse,
  Info,
  MapPin,
  RotateCcw,
  Save,
  Snowflake,
  Sparkles,
  Trash2,
  TrendingUp,
  Users,
  Wallet,
  Car,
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
  DEFAULT_BRL_TO_CLP_RATE,
  DEFAULT_UF_CLP_RATE,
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
import { formatDateBR } from '../../utils/formatters';
import { ChileArrivalProjectionPanel } from './ChileArrivalProjectionPanel';
import { ChileCostRankingPanel } from './ChileCostRankingPanel';
import { ChileLocalitySelector } from './ChileLocalitySelector';
import type { LiveCostSimulationSnapshot } from '../../utils/clientConsolidatedPdfModel';

interface ChileCostOfLivingSimulatorProps {
  userProfile: UserProfile;
  client?: Client | null;
  dependents?: Dependent[];
  leads?: Lead[];
  empresa: EmpresaConfig;
  onExportConsolidatedPdf?: (liveSnapshot: LiveCostSimulationSnapshot) => void | Promise<void>;
  exportConsolidatedBusy?: boolean;
}

type SimulatorAnalysisTab = 'distribuicao' | 'ranking' | 'chegada';

const SHORT_CATEGORY_LABELS: Record<CostCategoryKey, string> = {
  moradia: 'Aluguel',
  gastosComunesServicos: 'Contas/GC',
  alimentacao: 'Mercado',
  transporte: 'Mobilid.',
  saude: 'Saúde',
  educacao: 'Educação',
  lazerReserva: 'Lazer',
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

  const [cityId, setCityId] = useState<ChileCityId>(diagnosticDefaults.cityId);
  const [compareEnabled, setCompareEnabled] = useState<boolean>(true);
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
  const [exchangeRateBrlClp, setExchangeRateBrlClp] = useState<number>(diagnosticDefaults.exchangeRateBrlClp);
  const [monthlyIncomeBrlInput, setMonthlyIncomeBrlInput] = useState<string>(
    diagnosticDefaults.monthlyIncomeBrl ? String(diagnosticDefaults.monthlyIncomeBrl) : '',
  );
  const [displayCurrency, setDisplayCurrency] = useState<CostDisplayCurrency>('CLP');
  const [analysisTab, setAnalysisTab] = useState<SimulatorAnalysisTab>('distribuicao');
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
      setExchangeRateBrlClp(diagnosticDefaults.exchangeRateBrlClp);
      setMonthlyIncomeBrlInput(
        diagnosticDefaults.monthlyIncomeBrl ? String(diagnosticDefaults.monthlyIncomeBrl) : '',
      );
      setHasSyncedInitial(true);
    }
  }, [diagnosticDefaults, hasSyncedInitial]);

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
      ufRateClp: DEFAULT_UF_CLP_RATE,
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
      parsedMonthlyIncomeBrl,
      categoryOverridesClp,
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
              ? clpToUf(clp, DEFAULT_UF_CLP_RATE)
              : clp;
        return {
          name: SHORT_CATEGORY_LABELS[row.key],
          fullLabel: row.label,
          [primarySeriesName]: convert(row.primaryClp),
          ...(comparison.compare ? { [compareSeriesName]: convert(row.compareClp) } : {}),
        };
      }),
    [comparison, displayCurrency, exchangeRateBrlClp, primarySeriesName, compareSeriesName],
  );

  const hasCustomOverrides = Object.keys(categoryOverridesClp).length > 0;
  const housingShare =
    comparison.primary.breakdown.find((b) => b.key === 'moradia')?.sharePercent ?? 0;

  const applyPersonaPreset = (preset: SimulatorPersonaPreset) => {
    setCityId(preset.cityId);
    setCompareEnabled(true);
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
    setCompareEnabled(true);
    setCompareCityId(diagnosticDefaults.compareCityId);
    setHousingProfile(diagnosticDefaults.housingProfile);
    setLifestyleTier(diagnosticDefaults.lifestyleTier);
    setHealthPlan(diagnosticDefaults.healthPlan);
    setMobilityMode(diagnosticDefaults.mobilityMode);
    setEducationTier(diagnosticDefaults.educationTier);
    setSeasonMode(diagnosticDefaults.seasonMode);
    setAdults(diagnosticDefaults.adults);
    setDependentsCount(diagnosticDefaults.dependentsCount);
    setExchangeRateBrlClp(diagnosticDefaults.exchangeRateBrlClp);
    setMonthlyIncomeBrlInput(
      diagnosticDefaults.monthlyIncomeBrl ? String(diagnosticDefaults.monthlyIncomeBrl) : '',
    );
    setCategoryOverridesClp({});
    setActivePresetId(null);
    setActiveSimulationId(null);
    setStatusFeedback({
      type: 'ok',
      text: 'Parâmetros restaurados com base no seu histórico do diagnóstico e dependentes.',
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
        text: `Cenário "${saved.title}" salvo no seu perfil com segurança.`,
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
    setExchangeRateBrlClp(sim.exchangeRateBrlClp);
    setMonthlyIncomeBrlInput(sim.monthlyIncomeBrl ? String(sim.monthlyIncomeBrl) : '');
    setCategoryOverridesClp({});
    setStatusFeedback({
      type: 'ok',
      text: `Cenário "${sim.title}" carregado para comparação.`,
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

  return (
    <div className="space-y-6" data-testid="chile-cost-simulator">
      {/* Cabeçalho Institucional + Seletor de Moeda (CLP / BRL / UF) */}
      <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl overflow-hidden">
        <div className="bg-[#070E1C] text-white px-5 sm:px-6 py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 flex-1 min-w-0">
            <p className="text-xs font-semibold text-[#C9A86A]">
              Planejamento Financeiro · 16 Localidades · Base Chile 2026
            </p>
            <h2 className="font-display text-lg sm:text-[22px] font-bold text-white flex items-center gap-2.5 leading-tight">
              <Calculator className="w-5 h-5 text-[#C9A86A] shrink-0" />
              <span>Simulador de Custos de Vida no Chile</span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <span className="text-[11px] font-mono tabular-nums text-slate-300 hidden md:inline whitespace-nowrap">
              1 BRL = {exchangeRateBrlClp} CLP · 1 UF = {formatClp(DEFAULT_UF_CLP_RATE)}
            </span>
            <div
              className="inline-flex rounded-lg border border-white/20 bg-white/10 p-0.5 text-xs"
              role="group"
              aria-label="Moeda de exibição do simulador"
            >
              {(
                [
                  { id: 'CLP', label: 'Peso (CLP)' },
                  { id: 'BRL', label: 'Real (BRL)' },
                  { id: 'UF', label: 'UF' },
                ] as const
              ).map((cur) => (
                <button
                  key={cur.id}
                  type="button"
                  onClick={() => setDisplayCurrency(cur.id)}
                  aria-pressed={displayCurrency === cur.id}
                  className={`px-3 py-1.5 rounded-md font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    displayCurrency === cur.id
                      ? 'bg-[#C9A86A] text-[#070E1C]'
                      : 'text-slate-200 hover:text-white'
                  }`}
                >
                  {cur.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Faixa de Sincronização do Diagnóstico + Perfis Rápidos de Referência */}
        <div className="px-5 sm:px-6 py-3.5 bg-[#F7F8FA] dark:bg-[#0B1220] border-b border-[#E5E7EB] dark:border-[#1E293B] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
            <div className="flex items-start sm:items-center gap-2 text-[#0B1628] dark:text-slate-200 min-w-0">
              <Compass className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA] shrink-0 mt-0.5 sm:mt-0" />
              <span className="leading-relaxed">{diagnosticDefaults.summaryBannerText}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
              <button
                type="button"
                onClick={applyDiagnosticDefaults}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-xs font-semibold text-[#0B1628] dark:text-slate-100 hover:bg-[#F1F5F9] dark:hover:bg-[#192842] whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Sincronizar do diagnóstico
              </button>
              {onExportConsolidatedPdf && (
                <button
                  type="button"
                  data-testid="simulator-consolidated-pdf-btn"
                  disabled={exportConsolidatedBusy}
                  onClick={handleExportConsolidatedPdfClick}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#070E1C] dark:bg-[#C9A86A] text-white dark:text-[#070E1C] text-xs font-semibold hover:opacity-95 transition-opacity disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <FileDown className="w-3.5 h-3.5 shrink-0" />
                  <span>{exportConsolidatedBusy ? 'Gerando PDF...' : 'Exportar PDF Consolidado'}</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="text-[11px] font-semibold text-[#475569] dark:text-slate-400 inline-flex items-center gap-1 whitespace-nowrap shrink-0 mr-0.5">
              <Sparkles className="w-3.5 h-3.5 text-[#9A7B3E] dark:text-[#C9A86A]" />
              Perfis prontos:
            </span>
            {SIMULATOR_PERSONA_PRESETS.map((preset) => {
              const active = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPersonaPreset(preset)}
                  aria-pressed={active}
                  className={`px-2.5 py-1 rounded-md border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-[#0F3D91] dark:border-[#60A5FA] bg-[#EFF6FF] dark:bg-[#13223D] text-[#0F3D91] dark:text-[#93C5FD]'
                      : 'border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-[#0B1628] dark:text-slate-200 hover:bg-[#F1F5F9] dark:hover:bg-[#192842]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Controles Principais de Simulação */}
        <div className="p-5 sm:p-6 space-y-6">
          {/* 1. Localidades (16 cidades + Macrorregiões + Inverter) */}
          <ChileLocalitySelector
            cityId={cityId}
            compareEnabled={compareEnabled}
            compareCityId={compareCityId}
            housingProfile={housingProfile}
            ufRateClp={DEFAULT_UF_CLP_RATE}
            onChangeCity={(id) => {
              setCityId(id);
              setActivePresetId(null);
            }}
            onToggleCompare={setCompareEnabled}
            onChangeCompareCity={(id) => {
              setCompareCityId(id);
              setActivePresetId(null);
            }}
            onSwapCities={handleSwapCities}
          />

          {/* 2. Perfil de Moradia (com aluguel base real em CLP e UF da cidade selecionada) */}
          <div className="space-y-2 pt-4 border-t border-[#E5E7EB] dark:border-[#1E293B]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#0B1628] dark:text-white">
                Perfil de moradia em {primarySeriesName}
              </p>
              <span className="text-[11px] text-[#64748B] dark:text-slate-400">
                Valores médios de mercado (arriendo sem gastos comunes)
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {HOUSING_PROFILE_OPTIONS.map((opt) => {
                const active = housingProfile === opt.id;
                const cityRent = comparison.primary.city.rentByHousingClp[opt.id];
                const cityRentUf = clpToUf(cityRent, DEFAULT_UF_CLP_RATE);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setHousingProfile(opt.id);
                      setActivePresetId(null);
                    }}
                    aria-pressed={active}
                    className={`p-3.5 rounded-xl border text-left transition-colors flex flex-col justify-between gap-2 ${
                      active
                        ? 'border-[#0F3D91] dark:border-[#60A5FA] bg-[#EFF6FF] dark:bg-[#13223D]'
                        : 'border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] hover:border-[#CBD5E1] dark:hover:border-slate-600'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-bold text-[#0B1628] dark:text-white">{opt.label}</p>
                      <p className="text-[11px] text-[#475569] dark:text-slate-400 mt-1 leading-snug">
                        {opt.description}
                      </p>
                    </div>
                    <p className="text-[11px] font-mono font-semibold tabular-nums text-[#0F3D91] dark:text-[#60A5FA]">
                      Base ~{formatClpCompact(cityRent)} ({formatUf(cityRentUf)})
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Fatores Reais do Chile: Saúde, Mobilidade, Sazonalidade, Educação & Padrão */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-[#E5E7EB] dark:border-[#1E293B]">
            {/* Saúde */}
            <div className="space-y-1.5">
              <p className="flex items-center gap-1.5 text-xs font-bold text-[#0B1628] dark:text-white">
                <HeartPulse className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
                Sistema de saúde
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {HEALTH_PLAN_OPTIONS.map((opt) => {
                  const active = healthPlan === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setHealthPlan(opt.id);
                        setActivePresetId(null);
                      }}
                      aria-pressed={active}
                      className={`px-2 py-2 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap truncate ${
                        active
                          ? 'border-[#070E1C] dark:border-[#C9A86A] bg-[#070E1C] dark:bg-[#C9A86A] text-white dark:text-[#070E1C]'
                          : 'border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-[#0B1628] dark:text-slate-200'
                      }`}
                    >
                      {opt.shortLabel}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400 leading-snug">
                {HEALTH_PLAN_OPTIONS.find((o) => o.id === healthPlan)?.description}
              </p>
            </div>

            {/* Mobilidade */}
            <div className="space-y-1.5">
              <p className="flex items-center gap-1.5 text-xs font-bold text-[#0B1628] dark:text-white">
                <Car className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
                Mobilidade diária
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {MOBILITY_MODE_OPTIONS.map((opt) => {
                  const active = mobilityMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setMobilityMode(opt.id);
                        setActivePresetId(null);
                      }}
                      aria-pressed={active}
                      className={`px-2 py-2 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap truncate ${
                        active
                          ? 'border-[#070E1C] dark:border-[#C9A86A] bg-[#070E1C] dark:bg-[#C9A86A] text-white dark:text-[#070E1C]'
                          : 'border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-[#0B1628] dark:text-slate-200'
                      }`}
                    >
                      {opt.shortLabel}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400 leading-snug">
                {MOBILITY_MODE_OPTIONS.find((o) => o.id === mobilityMode)?.description}
              </p>
            </div>

            {/* Sazonalidade / Inverno */}
            <div className="space-y-1.5">
              <p className="flex items-center gap-1.5 text-xs font-bold text-[#0B1628] dark:text-white">
                <Snowflake className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
                Clima &amp; calefação
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {SEASON_MODE_OPTIONS.map((opt) => {
                  const active = seasonMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setSeasonMode(opt.id);
                        setActivePresetId(null);
                      }}
                      aria-pressed={active}
                      className={`px-2 py-2 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap truncate ${
                        active
                          ? 'border-[#070E1C] dark:border-[#C9A86A] bg-[#070E1C] dark:bg-[#C9A86A] text-white dark:text-[#070E1C]'
                          : 'border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-[#0B1628] dark:text-slate-200'
                      }`}
                    >
                      {opt.shortLabel}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400 leading-snug">
                {SEASON_MODE_OPTIONS.find((o) => o.id === seasonMode)?.description}
              </p>
            </div>

            {/* Educação (ativa para dependentes) */}
            <div className="space-y-1.5">
              <p className="flex items-center gap-1.5 text-xs font-bold text-[#0B1628] dark:text-white">
                <GraduationCap className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
                Rede escolar {dependentsCount > 0 ? `(${dependentsCount} dep.)` : '(sem filhos)'}
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {EDUCATION_TIER_OPTIONS.map((opt) => {
                  const active = educationTier === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={dependentsCount === 0}
                      onClick={() => {
                        setEducationTier(opt.id);
                        setActivePresetId(null);
                      }}
                      aria-pressed={active}
                      className={`px-2 py-2 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap truncate disabled:opacity-45 ${
                        active && dependentsCount > 0
                          ? 'border-[#070E1C] dark:border-[#C9A86A] bg-[#070E1C] dark:bg-[#C9A86A] text-white dark:text-[#070E1C]'
                          : 'border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-[#0B1628] dark:text-slate-200'
                      }`}
                    >
                      {opt.shortLabel}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400 leading-snug">
                {dependentsCount === 0
                  ? 'Informe 1+ filho/dependente abaixo para simular mensalidade escolar no Chile.'
                  : EDUCATION_TIER_OPTIONS.find((o) => o.id === educationTier)?.description}
              </p>
            </div>
          </div>

          {/* 4. Padrão de Consumo + Família + Câmbio + Renda */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start pt-4 border-t border-[#E5E7EB] dark:border-[#1E293B]">
            <div className="lg:col-span-5 space-y-2">
              <p className="text-xs font-bold text-[#0B1628] dark:text-white">Padrão de consumo mensal</p>
              <div className="grid grid-cols-3 gap-2">
                {LIFESTYLE_TIER_OPTIONS.map((tier) => {
                  const active = lifestyleTier === tier.id;
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      onClick={() => {
                        setLifestyleTier(tier.id);
                        setActivePresetId(null);
                      }}
                      aria-pressed={active}
                      className={`px-2.5 py-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'border-[#0F3D91] dark:border-[#60A5FA] bg-[#0F3D91] dark:bg-[#1D4ED8] text-white'
                          : 'border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-[#0B1628] dark:text-slate-200'
                      }`}
                    >
                      {tier.shortLabel}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-[#475569] dark:text-slate-400">
                {LIFESTYLE_TIER_OPTIONS.find((t) => t.id === lifestyleTier)?.description}
              </p>
            </div>

            <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label
                  htmlFor="sim-adults"
                  className="flex items-center gap-1 text-xs font-bold text-[#0B1628] dark:text-white mb-1.5"
                >
                  <Users className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
                  Adultos
                </label>
                <input
                  id="sim-adults"
                  type="number"
                  min={1}
                  max={6}
                  value={adults}
                  onChange={(e) => {
                    setAdults(Math.max(1, Math.min(6, Number(e.target.value) || 1)));
                    setActivePresetId(null);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F7F8FA] dark:bg-[#111C30] text-sm font-mono tabular-nums text-[#0B1628] dark:text-white"
                />
              </div>
              <div>
                <label
                  htmlFor="sim-dependents"
                  className="block text-xs font-bold text-[#0B1628] dark:text-white mb-1.5"
                >
                  Filhos/Dep.
                </label>
                <input
                  id="sim-dependents"
                  type="number"
                  min={0}
                  max={8}
                  value={dependentsCount}
                  onChange={(e) => {
                    setDependentsCount(Math.max(0, Math.min(8, Number(e.target.value) || 0)));
                    setActivePresetId(null);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F7F8FA] dark:bg-[#111C30] text-sm font-mono tabular-nums text-[#0B1628] dark:text-white"
                />
              </div>
              <div>
                <label
                  htmlFor="sim-rate"
                  className="block text-xs font-bold text-[#0B1628] dark:text-white mb-1.5"
                >
                  Câmbio (1 BRL)
                </label>
                <input
                  id="sim-rate"
                  type="number"
                  min={20}
                  max={1000}
                  step="1"
                  value={exchangeRateBrlClp}
                  onChange={(e) =>
                    setExchangeRateBrlClp(
                      Math.max(20, Math.min(1000, Number(e.target.value) || DEFAULT_BRL_TO_CLP_RATE)),
                    )
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F7F8FA] dark:bg-[#111C30] text-sm font-mono tabular-nums text-[#0B1628] dark:text-white"
                />
              </div>
              <div>
                <label
                  htmlFor="sim-income"
                  className="block text-xs font-bold text-[#0B1628] dark:text-white mb-1.5"
                >
                  Renda (BRL/mês)
                </label>
                <input
                  id="sim-income"
                  type="number"
                  min={0}
                  step="500"
                  placeholder="Opcional"
                  value={monthlyIncomeBrlInput}
                  onChange={(e) => setMonthlyIncomeBrlInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F7F8FA] dark:bg-[#111C30] text-sm font-mono tabular-nums text-[#0B1628] dark:text-white"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 4 Cards KPI de Inteligência Financeira (Tabulares, Single-Elevation) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-4 space-y-1">
          <p className="text-xs font-semibold text-[#475569] dark:text-slate-400 truncate">
            Custo Mensal · {primarySeriesName}
          </p>
          <p
            className="font-mono text-2xl font-bold tabular-nums text-[#070E1C] dark:text-white"
            data-testid="sim-kpi-monthly-total"
          >
            {formatDisplayCurrency(
              comparison.primary.monthlyClpTotal,
              displayCurrency,
              exchangeRateBrlClp,
              DEFAULT_UF_CLP_RATE,
            )}
          </p>
          <p className="text-xs font-mono tabular-nums text-[#0F3D91] dark:text-[#60A5FA]">
            {displayCurrency === 'BRL'
              ? `${formatClpCompact(comparison.primary.monthlyClpTotal)} · ${formatUf(comparison.primary.monthlyUfTotal)}`
              : `${formatBrl(comparison.primary.monthlyBrlTotal)} · ${formatUf(comparison.primary.monthlyUfTotal)}`}
          </p>
        </div>

        <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-4 space-y-1">
          <p className="text-xs font-semibold text-[#475569] dark:text-slate-400 truncate">
            Reserva Total de Chegada
          </p>
          <p className="font-mono text-2xl font-bold tabular-nums text-[#070E1C] dark:text-white">
            {formatDisplayCurrency(
              comparison.primary.arrivalReserveClp,
              displayCurrency,
              exchangeRateBrlClp,
              DEFAULT_UF_CLP_RATE,
            )}
          </p>
          <p className="text-xs text-[#475569] dark:text-slate-400 font-mono tabular-nums">
            {comparison.primary.arrival.guaranteeMonths}m gar. + 3m · Chaves:{' '}
            <span className="whitespace-nowrap">{formatBrl(comparison.primary.arrival.moveInTotalBrl)}</span>
          </p>
        </div>

        <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-4 space-y-1">
          <p className="text-xs font-semibold text-[#475569] dark:text-slate-400">
            Piso Renda Aluguel (Regra 3×)
          </p>
          <p className="font-mono text-2xl font-bold tabular-nums text-[#070E1C] dark:text-white">
            {formatDisplayCurrency(
              comparison.primary.requiredMonthlyIncomeRentRuleClp,
              displayCurrency === 'UF' ? 'UF' : displayCurrency,
              exchangeRateBrlClp,
              DEFAULT_UF_CLP_RATE,
            )}
          </p>
          <p
            className={`text-xs font-medium ${
              comparison.primary.meetsRentIncomeRule === true
                ? 'text-emerald-700 dark:text-emerald-400'
                : comparison.primary.meetsRentIncomeRule === false
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-[#475569] dark:text-slate-400'
            }`}
          >
            {comparison.primary.meetsRentIncomeRule === true
              ? `Aprovado · Aluguel = ${housingShare}% do orçamento`
              : comparison.primary.meetsRentIncomeRule === false
                ? `Abaixo de 3× aluguel · Aluguel = ${housingShare}%`
                : `Aluguel = ${housingShare}% (${formatUf(comparison.primary.rentUf)})`}
          </p>
        </div>

        <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-4 space-y-1">
          {comparison.compare ? (
            <>
              <p className="text-xs font-semibold text-[#475569] dark:text-slate-400 truncate">
                Diferença vs. {compareSeriesName}
              </p>
              <p
                className={`font-mono text-2xl font-bold tabular-nums ${
                  comparison.monthlyDiffClp < 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : comparison.monthlyDiffClp > 0
                      ? 'text-[#0F3D91] dark:text-[#60A5FA]'
                      : 'text-[#070E1C] dark:text-white'
                }`}
              >
                {comparison.monthlyDiffPercent > 0 ? '+' : ''}
                {comparison.monthlyDiffPercent}%
              </p>
              <p className="text-xs text-[#475569] dark:text-slate-400 font-mono tabular-nums">
                {comparison.monthlyDiffClp < 0 ? `${compareSeriesName}: ` : `${primarySeriesName}: `}
                <span className="whitespace-nowrap">
                  -{formatBrl(Math.abs(comparison.annualDiffBrl))}/ano
                </span>
              </p>
            </>
          ) : (
            <>
              <p className="text-xs font-semibold text-[#475569] dark:text-slate-400">
                Cobertura com Renda Mensal
              </p>
              <p className="font-mono text-2xl font-bold tabular-nums text-[#070E1C] dark:text-white">
                {comparison.primary.incomeCoveragePercent !== null
                  ? `${comparison.primary.incomeCoveragePercent}%`
                  : '—'}
              </p>
              <p className="text-xs text-[#475569] dark:text-slate-400 font-mono tabular-nums">
                {comparison.primary.monthlyBalanceBrl !== null
                  ? `Saldo: ${formatBrl(comparison.primary.monthlyBalanceBrl)}`
                  : 'Informe sua renda BRL acima'}
              </p>
            </>
          )}
        </div>
      </div>

      {/* Navegação Analítica (3 Visões Complementares) */}
      <div className="space-y-4">
        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F1F5F9] dark:bg-[#0B1220] border border-[#E5E7EB] dark:border-[#1E293B] overflow-x-auto max-w-full"
          role="tablist"
          aria-label="Visões analíticas do simulador de custos"
        >
          {(
            [
              {
                id: 'distribuicao',
                label: 'Distribuição & Ajuste Fino',
                icon: BarChart3,
              },
              {
                id: 'ranking',
                label: 'Ranking 16 Localidades',
                icon: TrendingUp,
              },
              {
                id: 'chegada',
                label: 'Chegada & Projeção 12 Meses',
                icon: CalendarRange,
              },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = analysisTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setAnalysisTab(t.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white dark:bg-[#111C30] text-[#0B1628] dark:text-white border border-[#D1D5DB] dark:border-[#24324A]'
                    : 'text-[#475569] dark:text-slate-400 hover:text-[#0B1628] dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* ABA 1: DISTRIBUIÇÃO + NOTAS LOCAIS + AJUSTE FINO */}
        {analysisTab === 'distribuicao' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 space-y-5 min-w-0">
              <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#0B1628] dark:text-white">
                      Distribuição por Categoria ({displayCurrency})
                    </h3>
                    <p className="text-xs text-[#475569] dark:text-slate-400">
                      {comparison.compare
                        ? `${primarySeriesName} vs. ${compareSeriesName}`
                        : primarySeriesName}{' '}
                      · {SEASON_MODE_OPTIONS.find((s) => s.id === seasonMode)?.shortLabel}
                    </p>
                  </div>
                </div>

                <div className="w-full h-72 min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 10, right: 10, left: 4, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                      <XAxis dataKey="name" interval={0} tick={{ fontSize: 11 }} />
                      <YAxis
                        tick={{ fontSize: 11 }}
                        width={78}
                        tickFormatter={(val: number) =>
                          displayCurrency === 'CLP'
                            ? formatClpCompact(val)
                            : displayCurrency === 'BRL'
                              ? `R$${Math.round(val / 1000)}k`
                              : `${val}UF`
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
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Bar dataKey={primarySeriesName} fill="#0F3D91" radius={[4, 4, 0, 0]} />
                      {comparison.compare && compareSeriesName && (
                        <Bar dataKey={compareSeriesName} fill="#C9A86A" radius={[4, 4, 0, 0]} />
                      )}
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {/* Dicas Práticas Reais da Localidade Selecionada */}
                <div className="pt-4 border-t border-[#E5E7EB] dark:border-[#1E293B] space-y-2">
                  <p className="text-xs font-bold text-[#0B1628] dark:text-white flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
                    Realidade local em {primarySeriesName}
                  </p>
                  <ul className="space-y-1.5 text-xs text-[#475569] dark:text-slate-300">
                    {comparison.primary.city.localInsights.map((tip) => (
                      <li key={tip} className="flex items-start gap-2 leading-relaxed">
                        <span className="text-[#0F3D91] dark:text-[#60A5FA] font-bold shrink-0">·</span>
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 space-y-4 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-bold text-[#0B1628] dark:text-white">
                    Ajuste Fino por Categoria ({primarySeriesName})
                  </h3>
                  <p className="text-xs text-[#475569] dark:text-slate-400">
                    Edite qualquer item em CLP caso já possua cotação real de aluguel, Isapre ou colégio
                  </p>
                </div>
                {hasCustomOverrides && (
                  <button
                    type="button"
                    onClick={() => setCategoryOverridesClp({})}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#D1D5DB] dark:border-[#24324A] text-xs font-semibold text-[#0B1628] dark:text-slate-200 hover:bg-[#F7F8FA] dark:hover:bg-[#111C30] whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Limpar ajustes
                  </button>
                )}
              </div>

              <div className="divide-y divide-[#E5E7EB] dark:divide-[#1E293B]">
                {comparison.primary.breakdown.map((item) => {
                  const compareRow = comparison.rows.find((r) => r.key === item.key);
                  return (
                    <div
                      key={item.key}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <p className="text-xs font-semibold text-[#0B1628] dark:text-white truncate">
                            {item.label}
                          </p>
                          {item.overridden && (
                            <button
                              type="button"
                              onClick={() =>
                                setCategoryOverridesClp((prev) => {
                                  const next = { ...prev };
                                  delete next[item.key];
                                  return next;
                                })
                              }
                              className="text-[11px] font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline whitespace-nowrap shrink-0"
                            >
                              Restaurar
                            </button>
                          )}
                        </div>
                        <p className="text-[11px] text-[#475569] dark:text-slate-400 leading-snug">
                          {item.detailHint}
                        </p>
                        <p className="text-[11px] font-mono tabular-nums text-[#64748B] dark:text-slate-400">
                          {item.sharePercent}% · {formatBrl(item.brl)}
                          {item.marketMaxClp > 0
                            ? ` · Faixa local: ${formatClpCompact(item.marketMinClp)}–${formatClpCompact(item.marketMaxClp)}`
                            : ''}
                          {comparison.compare && compareRow
                            ? ` · ${compareSeriesName}: ${formatClpCompact(compareRow.compareClp)}`
                            : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] font-mono text-[#64748B] dark:text-slate-400">CLP</span>
                        <input
                          type="number"
                          min={0}
                          step={5000}
                          aria-label={`Valor mensal em CLP para ${item.label}`}
                          value={item.clp}
                          onChange={(e) => {
                            const raw = Number(e.target.value);
                            if (!Number.isFinite(raw) || raw < 0) return;
                            setCategoryOverridesClp((prev) => ({ ...prev, [item.key]: Math.round(raw) }));
                          }}
                          className={`w-28 px-2.5 py-1.5 rounded-lg border text-xs font-mono tabular-nums text-right ${
                            item.overridden
                              ? 'border-[#0F3D91] bg-[#EFF6FF] dark:bg-[#13223D] text-[#0B1628] dark:text-white font-bold'
                              : 'border-[#D1D5DB] dark:border-[#24324A] bg-[#F7F8FA] dark:bg-[#111C30] text-[#0B1628] dark:text-white'
                          }`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="p-3 rounded-lg bg-[#F7F8FA] dark:bg-[#0B1220] border border-[#E5E7EB] dark:border-[#1E293B] text-[11px] text-[#475569] dark:text-slate-400 flex items-start gap-2">
                <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#0F3D91] dark:text-[#60A5FA]" />
                <span>
                  Valores calibrados com referências reais de 2026 (Portal Inmobiliario, Panel de Expertos Red/Metro,
                  UF {formatClp(DEFAULT_UF_CLP_RATE)}, Seremi Educación e médias regionais de Gastos Comunes).
                </span>
              </div>
            </div>
          </div>
        )}

        {/* ABA 2: RANKING DAS 16 LOCALIDADES */}
        {analysisTab === 'ranking' && (
          <ChileCostRankingPanel
            simulatorInput={simulatorInput}
            compareCityId={compareEnabled ? compareCityId : undefined}
            displayCurrency={displayCurrency}
            onSelectPrimary={(id) => {
              setCityId(id);
              setActivePresetId(null);
              if (compareCityId === id) {
                setCompareCityId(cityId);
              }
            }}
            onSelectCompare={(id) => {
              setCompareEnabled(true);
              setCompareCityId(id);
              setActivePresetId(null);
            }}
          />
        )}

        {/* ABA 3: PLANO DE CHEGADA & PROJEÇÃO 12 MESES */}
        {analysisTab === 'chegada' && (
          <ChileArrivalProjectionPanel
            simulatorInput={simulatorInput}
            comparison={comparison}
            displayCurrency={displayCurrency}
            withoutLocalGuarantor={withoutLocalGuarantor}
            onToggleWithoutLocalGuarantor={setWithoutLocalGuarantor}
          />
        )}
      </div>

      {/* Salvar e Gerenciar Simulações no Perfil (Firestore) */}
      <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Wallet className="w-5 h-5 text-[#0F3D91] dark:text-[#60A5FA] shrink-0" />
            <div>
              <h3 className="font-display text-base sm:text-lg font-bold text-[#0B1628] dark:text-white">
                Salvar &amp; Comparar Cenários no Meu Perfil
              </h3>
              <p className="text-xs text-[#475569] dark:text-slate-400">
                Guarde suas simulações para revisar decisões de cidade, saúde, escola e orçamento com seu consultor.
              </p>
            </div>
          </div>
          {activeSimulationId && (
            <button
              type="button"
              onClick={() => {
                setActiveSimulationId(null);
                setScenarioTitle('');
                setScenarioNotes('');
              }}
              className="px-3 py-1.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-xs font-semibold text-[#0B1628] dark:text-slate-200 hover:bg-[#F7F8FA] whitespace-nowrap shrink-0"
            >
              + Novo cenário
            </button>
          )}
        </div>

        <form onSubmit={handleSaveSimulation} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-5">
            <label
              htmlFor="sim-save-title"
              className="block text-xs font-semibold text-[#0B1628] dark:text-slate-200 mb-1"
            >
              Nome do cenário
            </label>
            <input
              id="sim-save-title"
              type="text"
              maxLength={140}
              value={scenarioTitle}
              onChange={(e) => setScenarioTitle(e.target.value)}
              placeholder={`Ex.: ${primarySeriesName} · Moradia Inicial`}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F7F8FA] dark:bg-[#111C30] text-sm text-[#0B1628] dark:text-white"
            />
          </div>
          <div className="md:col-span-4">
            <label
              htmlFor="sim-save-notes"
              className="block text-xs font-semibold text-[#0B1628] dark:text-slate-200 mb-1"
            >
              Observação (opcional)
            </label>
            <input
              id="sim-save-notes"
              type="text"
              maxLength={500}
              value={scenarioNotes}
              onChange={(e) => setScenarioNotes(e.target.value)}
              placeholder="Ex.: Perto do metrô, orçamento colégio"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F7F8FA] dark:bg-[#111C30] text-sm text-[#0B1628] dark:text-white"
            />
          </div>
          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#070E1C] dark:bg-[#0F3D91] text-white text-xs sm:text-sm font-semibold hover:opacity-95 disabled:opacity-50 whitespace-nowrap"
            >
              <Save className="w-4 h-4 text-[#C9A86A] shrink-0" />
              {saving ? 'Salvando...' : activeSimulationId ? 'Atualizar cenário' : 'Salvar no perfil'}
            </button>
          </div>
        </form>

        {statusFeedback && (
          <div
            role={statusFeedback.type === 'err' ? 'alert' : 'status'}
            className={`p-3 rounded-lg border text-xs flex items-center justify-between gap-2 ${
              statusFeedback.type === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                : 'bg-red-50 dark:bg-red-950/35 border-red-200 dark:border-red-800 text-red-900 dark:text-red-200'
            }`}
          >
            <span className="flex items-center gap-1.5">
              {statusFeedback.type === 'ok' && <Check className="w-3.5 h-3.5 shrink-0" />}
              {statusFeedback.text}
            </span>
            <button
              type="button"
              onClick={() => setStatusFeedback(null)}
              className="underline font-semibold shrink-0"
            >
              Fechar
            </button>
          </div>
        )}

        <div className="space-y-2.5">
          <p className="text-xs font-bold text-[#475569] dark:text-slate-400">
            Cenários salvos ({savedSimulations.length})
          </p>
          {savedSimulations.length === 0 ? (
            <div className="p-4 rounded-xl border border-dashed border-[#D1D5DB] dark:border-[#24324A] text-xs text-[#64748B] dark:text-slate-400 text-center">
              Nenhuma simulação salva ainda. Ajuste seus parâmetros acima e clique em &ldquo;Salvar no perfil&rdquo;.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {savedSimulations.map((sim) => {
                const isSelected = activeSimulationId === sim.id;
                const cityLabel =
                  CHILE_CITY_PROFILES.find((c) => c.id === sim.cityId)?.shortName || sim.cityId;
                return (
                  <div
                    key={sim.id}
                    className={`p-4 rounded-xl border transition-colors flex flex-col justify-between gap-3 ${
                      isSelected
                        ? 'border-[#0F3D91] dark:border-[#60A5FA] bg-[#EFF6FF]/60 dark:bg-[#13223D]/60'
                        : 'border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220]'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-[#0B1628] dark:text-white truncate">
                          {sim.title}
                        </p>
                        <span className="text-[11px] font-mono text-[#64748B] dark:text-slate-400 shrink-0 tabular-nums">
                          {formatDateBR(sim.updatedAt || sim.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs text-[#475569] dark:text-slate-300">
                        {cityLabel} · {sim.adults} adulto(s), {sim.dependentsCount} dep.
                        {sim.healthPlan ? ` · ${HEALTH_PLAN_OPTIONS.find((h) => h.id === sim.healthPlan)?.shortLabel || sim.healthPlan}` : ''}
                      </p>
                      <p className="text-xs font-mono font-bold tabular-nums text-[#0F3D91] dark:text-[#60A5FA]">
                        {formatClp(sim.monthlyClpTotal)} ({formatBrl(sim.monthlyBrlTotal)}/mês) · Reserva{' '}
                        {formatBrl(sim.arrivalReserveBrl)}
                      </p>
                      {sim.notes && (
                        <p className="text-[11px] text-[#64748B] dark:text-slate-400 italic truncate">
                          {sim.notes}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E5E7EB] dark:border-[#1E293B]">
                      <button
                        type="button"
                        onClick={() => handleLoadSimulation(sim)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#111C30] border border-[#D1D5DB] dark:border-[#24324A] text-xs font-semibold text-[#0B1628] dark:text-white hover:bg-[#F1F5F9] whitespace-nowrap"
                      >
                        {isSelected ? (
                          <BookmarkCheck className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <FolderCheck className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
                        )}
                        {isSelected ? 'Ativo' : 'Carregar'}
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === sim.id}
                        onClick={() => void handleDeleteSimulation(sim)}
                        aria-label={`Excluir simulação "${sim.title}"`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-50 whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Excluir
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
