import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BookmarkCheck,
  Calculator,
  Check,
  Compass,
  FolderCheck,
  Info,
  MapPin,
  RotateCcw,
  Save,
  Trash2,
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
  Dependent,
  EmpresaConfig,
  HousingProfileId,
  Lead,
  LifestyleTierId,
  UserProfile,
} from '../../types/domain';
import {
  CHILE_CITY_PROFILES,
  compareChileCityCosts,
  deriveSimulatorDefaultsFromDiagnostic,
  formatBrl,
  formatClp,
  HOUSING_PROFILE_OPTIONS,
  LIFESTYLE_TIER_OPTIONS,
} from '../../utils/chileCostOfLiving';
import { formatDateBR } from '../../utils/formatters';

interface ChileCostOfLivingSimulatorProps {
  userProfile: UserProfile;
  client?: Client | null;
  dependents?: Dependent[];
  leads?: Lead[];
  empresa: EmpresaConfig;
}

const SHORT_CATEGORY_LABELS: Record<CostCategoryKey, string> = {
  moradia: 'Aluguel',
  gastosComunesServicos: 'Contas',
  alimentacao: 'Mercado',
  transporte: 'Transp.',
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
  const [adults, setAdults] = useState<number>(diagnosticDefaults.adults);
  const [dependentsCount, setDependentsCount] = useState<number>(diagnosticDefaults.dependentsCount);
  const [exchangeRateBrlClp, setExchangeRateBrlClp] = useState<number>(diagnosticDefaults.exchangeRateBrlClp);
  const [monthlyIncomeBrlInput, setMonthlyIncomeBrlInput] = useState<string>(
    diagnosticDefaults.monthlyIncomeBrl ? String(diagnosticDefaults.monthlyIncomeBrl) : '',
  );
  const [displayCurrency, setDisplayCurrency] = useState<'CLP' | 'BRL'>('CLP');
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

  const comparison = useMemo(
    () =>
      compareChileCityCosts({
        cityId,
        compareCityId: compareEnabled ? compareCityId : undefined,
        housingProfile,
        lifestyleTier,
        adults,
        dependentsCount,
        exchangeRateBrlClp,
        monthlyIncomeBrl: parsedMonthlyIncomeBrl,
        categoryOverridesClp,
      }),
    [
      cityId,
      compareEnabled,
      compareCityId,
      housingProfile,
      lifestyleTier,
      adults,
      dependentsCount,
      exchangeRateBrlClp,
      parsedMonthlyIncomeBrl,
      categoryOverridesClp,
    ],
  );

  const chartData = useMemo(
    () =>
      comparison.rows.map((row) => ({
        name: SHORT_CATEGORY_LABELS[row.key],
        fullLabel: row.label,
        [comparison.primary.city.name.split(' (')[0]]:
          displayCurrency === 'CLP' ? row.primaryClp : Math.round((row.primaryClp / exchangeRateBrlClp) * 100) / 100,
        ...(comparison.compare
          ? {
              [comparison.compare.city.name.split(' (')[0]]:
                displayCurrency === 'CLP'
                  ? row.compareClp
                  : Math.round((row.compareClp / exchangeRateBrlClp) * 100) / 100,
            }
          : {}),
      })),
    [comparison, displayCurrency, exchangeRateBrlClp],
  );

  const primarySeriesName = comparison.primary.city.name.split(' (')[0];
  const compareSeriesName = comparison.compare?.city.name.split(' (')[0] || '';
  const hasCustomOverrides = Object.keys(categoryOverridesClp).length > 0;
  const housingShare =
    comparison.primary.breakdown.find((b) => b.key === 'moradia')?.sharePercent ?? 0;

  const applyDiagnosticDefaults = () => {
    setCityId(diagnosticDefaults.cityId);
    setCompareCityId(diagnosticDefaults.compareCityId);
    setHousingProfile(diagnosticDefaults.housingProfile);
    setLifestyleTier(diagnosticDefaults.lifestyleTier);
    setAdults(diagnosticDefaults.adults);
    setDependentsCount(diagnosticDefaults.dependentsCount);
    setExchangeRateBrlClp(diagnosticDefaults.exchangeRateBrlClp);
    setMonthlyIncomeBrlInput(
      diagnosticDefaults.monthlyIncomeBrl ? String(diagnosticDefaults.monthlyIncomeBrl) : '',
    );
    setCategoryOverridesClp({});
    setActiveSimulationId(null);
    setStatusFeedback({
      type: 'ok',
      text: 'Parâmetros restaurados com base no seu histórico do diagnóstico e dependentes.',
    });
  };

  const handleSaveSimulation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || !userProfile?.uid) return;
    const defaultName = `${primarySeriesName} · ${HOUSING_PROFILE_OPTIONS.find((h) => h.id === housingProfile)?.label || 'Simulação'}`;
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

  return (
    <div className="space-y-6" data-testid="chile-cost-simulator">
      {/* Cabeçalho e Integração com Diagnóstico */}
      <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl overflow-hidden">
        <div className="bg-[#070E1C] text-white px-5 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C9A86A]">
              Planejamento Financeiro de Mudança · CLP &amp; BRL
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
              <Calculator className="w-5 h-5 text-[#C9A86A] shrink-0" />
              <span>Simulador de Custos de Vida no Chile</span>
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex rounded-lg border border-white/20 bg-white/10 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setDisplayCurrency('CLP')}
                className={`px-3 py-1.5 rounded-md font-semibold transition-colors ${
                  displayCurrency === 'CLP'
                    ? 'bg-[#C9A86A] text-[#070E1C]'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                Peso (CLP)
              </button>
              <button
                type="button"
                onClick={() => setDisplayCurrency('BRL')}
                className={`px-3 py-1.5 rounded-md font-semibold transition-colors ${
                  displayCurrency === 'BRL'
                    ? 'bg-[#C9A86A] text-[#070E1C]'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                Real (BRL)
              </button>
            </div>
          </div>
        </div>

        <div className="px-5 sm:px-6 py-3.5 bg-[#F7F8FA] dark:bg-[#0B1220] border-b border-[#E5E7EB] dark:border-[#1E293B] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
          <div className="flex items-start sm:items-center gap-2 text-[#0B1628] dark:text-slate-200 min-w-0">
            <Compass className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA] shrink-0 mt-0.5 sm:mt-0" />
            <span className="leading-relaxed">{diagnosticDefaults.summaryBannerText}</span>
          </div>
          <button
            type="button"
            onClick={applyDiagnosticDefaults}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-xs font-semibold text-[#0B1628] dark:text-slate-100 hover:bg-[#F1F5F9] dark:hover:bg-[#192842] shrink-0 self-start sm:self-auto"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Sincronizar do diagnóstico
          </button>
        </div>

        {/* Controles Principais */}
        <div className="p-5 sm:p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="sim-city-primary"
                className="flex items-center gap-1.5 text-xs font-bold text-[#0B1628] dark:text-white"
              >
                <MapPin className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
                Cidade principal de destino
              </label>
              <select
                id="sim-city-primary"
                value={cityId}
                onChange={(e) => setCityId(e.target.value as ChileCityId)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F7F8FA] dark:bg-[#111C30] text-sm font-medium text-[#0B1628] dark:text-white focus:outline-none focus:border-[#0F3D91]"
              >
                {CHILE_CITY_PROFILES.map((city) => (
                  <option key={city.id} value={city.id}>
                    {city.name} ({city.shortTag})
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-[#475569] dark:text-slate-400">
                {comparison.primary.city.summary}
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="sim-city-compare"
                  className="flex items-center gap-1.5 text-xs font-bold text-[#0B1628] dark:text-white"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5 text-[#9A7B3E] dark:text-[#C9A86A]" />
                  Comparar com segunda cidade
                </label>
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={compareEnabled}
                    onChange={(e) => setCompareEnabled(e.target.checked)}
                    className="rounded border-[#D1D5DB]"
                  />
                  Ativar comparativo
                </label>
              </div>
              <select
                id="sim-city-compare"
                disabled={!compareEnabled}
                value={compareCityId}
                onChange={(e) => setCompareCityId(e.target.value as ChileCityId)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F7F8FA] dark:bg-[#111C30] text-sm font-medium text-[#0B1628] dark:text-white focus:outline-none focus:border-[#0F3D91] disabled:opacity-50"
              >
                {CHILE_CITY_PROFILES.map((city) => (
                  <option key={city.id} value={city.id}>
                    {city.name} ({city.shortTag})
                  </option>
                ))}
              </select>
              {compareEnabled && compareCityId === cityId && (
                <p className="text-[11px] text-amber-700 dark:text-amber-300">
                  Selecione uma cidade diferente da principal para comparar custos lado a lado.
                </p>
              )}
            </div>
          </div>

          {/* Perfil de Moradia */}
          <div className="space-y-2">
            <p className="text-xs font-bold text-[#0B1628] dark:text-white">Perfil de moradia</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {HOUSING_PROFILE_OPTIONS.map((opt) => {
                const active = housingProfile === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setHousingProfile(opt.id)}
                    aria-pressed={active}
                    className={`p-3.5 rounded-xl border text-left transition-colors ${
                      active
                        ? 'border-[#0F3D91] dark:border-[#60A5FA] bg-[#EFF6FF] dark:bg-[#13223D]'
                        : 'border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] hover:border-[#CBD5E1]'
                    }`}
                  >
                    <p className="text-xs font-bold text-[#0B1628] dark:text-white">{opt.label}</p>
                    <p className="text-[11px] text-[#475569] dark:text-slate-400 mt-1 leading-snug">
                      {opt.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Padrão de Vida + Família + Câmbio + Renda */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-5 space-y-2">
              <p className="text-xs font-bold text-[#0B1628] dark:text-white">Padrão de consumo mensal</p>
              <div className="grid grid-cols-3 gap-2">
                {LIFESTYLE_TIER_OPTIONS.map((tier) => {
                  const active = lifestyleTier === tier.id;
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      onClick={() => setLifestyleTier(tier.id)}
                      aria-pressed={active}
                      className={`px-2.5 py-2.5 rounded-lg border text-xs font-semibold transition-colors ${
                        active
                          ? 'border-[#070E1C] dark:border-[#C9A86A] bg-[#070E1C] dark:bg-[#C9A86A] text-white dark:text-[#070E1C]'
                          : 'border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-[#0B1628] dark:text-slate-200'
                      }`}
                    >
                      {tier.id === 'economico'
                        ? 'Econômico'
                        : tier.id === 'equilibrado'
                          ? 'Equilibrado'
                          : 'Confortável'}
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
                  onChange={(e) => setAdults(Math.max(1, Math.min(6, Number(e.target.value) || 1)))}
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
                  onChange={(e) =>
                    setDependentsCount(Math.max(0, Math.min(8, Number(e.target.value) || 0)))
                  }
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
                    setExchangeRateBrlClp(Math.max(20, Math.min(1000, Number(e.target.value) || 172)))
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

      {/* 4 Cards KPI de Resumo Financeiro */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-4 space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#475569] dark:text-slate-400">
            Custo Mensal · {primarySeriesName}
          </p>
          <p className="font-mono text-2xl font-bold tabular-nums text-[#070E1C] dark:text-white">
            {displayCurrency === 'CLP'
              ? formatClp(comparison.primary.monthlyClpTotal)
              : formatBrl(comparison.primary.monthlyBrlTotal)}
          </p>
          <p className="text-xs font-mono tabular-nums text-[#0F3D91] dark:text-[#60A5FA]">
            {displayCurrency === 'CLP'
              ? `≈ ${formatBrl(comparison.primary.monthlyBrlTotal)}/mês`
              : `≈ ${formatClp(comparison.primary.monthlyClpTotal)}/mês`}
          </p>
        </div>

        <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-4 space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#475569] dark:text-slate-400">
            Reserva de Chegada (Garantia + 3m)
          </p>
          <p className="font-mono text-2xl font-bold tabular-nums text-[#070E1C] dark:text-white">
            {displayCurrency === 'CLP'
              ? formatClp(comparison.primary.arrivalReserveClp)
              : formatBrl(comparison.primary.arrivalReserveBrl)}
          </p>
          <p className="text-xs text-[#475569] dark:text-slate-400 font-mono tabular-nums">
            Caução + comissão: {formatClp(comparison.primary.depositAndSetupClp)}
          </p>
        </div>

        <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-4 space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#475569] dark:text-slate-400">
            Peso da Moradia no Orçamento
          </p>
          <p className="font-mono text-2xl font-bold tabular-nums text-[#070E1C] dark:text-white">
            {housingShare}%
          </p>
          <p className="text-xs text-[#475569] dark:text-slate-400">
            {housingShare > 42
              ? 'Acima de 40%: avalie bairro ou perfil'
              : 'Proporção saudável para aluguel'}
          </p>
        </div>

        <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-4 space-y-1">
          {comparison.compare ? (
            <>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#475569] dark:text-slate-400">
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
                {comparison.monthlyDiffClp < 0
                  ? `${compareSeriesName} é ${formatClp(Math.abs(comparison.monthlyDiffClp))} menor`
                  : `${compareSeriesName} é ${formatClp(comparison.monthlyDiffClp)} maior`}
              </p>
            </>
          ) : (
            <>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#475569] dark:text-slate-400">
                Cobertura com Renda Mensal
              </p>
              <p className="font-mono text-2xl font-bold tabular-nums text-[#070E1C] dark:text-white">
                {comparison.primary.incomeCoveragePercent !== null
                  ? `${comparison.primary.incomeCoveragePercent}%`
                  : '—'}
              </p>
              <p className="text-xs text-[#475569] dark:text-slate-400">
                {comparison.primary.monthlyBalanceBrl !== null
                  ? `Saldo: ${formatBrl(comparison.primary.monthlyBalanceBrl)}`
                  : 'Informe sua renda BRL acima'}
              </p>
            </>
          )}
        </div>
      </div>

      {/* Gráfico Comparativo + Detalhamento Editável por Categoria */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 space-y-4 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-[#0B1628] dark:text-white">
                Distribuição por Categoria ({displayCurrency})
              </h3>
              <p className="text-xs text-[#475569] dark:text-slate-400">
                {comparison.compare
                  ? `${primarySeriesName} vs. ${compareSeriesName}`
                  : primarySeriesName}
              </p>
            </div>
          </div>
          <div className="w-full h-72 min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 8, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} width={56} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey={primarySeriesName} fill="#0F3D91" radius={[4, 4, 0, 0]} />
                {comparison.compare && compareSeriesName && (
                  <Bar dataKey={compareSeriesName} fill="#C9A86A" radius={[4, 4, 0, 0]} />
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="p-3 rounded-lg bg-[#F7F8FA] dark:bg-[#0B1220] border border-[#E5E7EB] dark:border-[#1E293B] text-[11px] text-[#475569] dark:text-slate-400 flex items-start gap-2">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#0F3D91] dark:text-[#60A5FA]" />
            <span>
              Estimativas referenciais de mercado chileno. Para aluguel formal no Chile, imobiliárias costumam exigir
              RUT ou comprovação de renda (3x o valor do aluguel) e mês de garantia.
            </span>
          </div>
        </div>

        <div className="lg:col-span-6 bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 space-y-4 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-[#0B1628] dark:text-white">
                Ajuste Fino por Categoria ({primarySeriesName})
              </h3>
              <p className="text-xs text-[#475569] dark:text-slate-400">
                Personalize valores em CLP se já tiver cotação de aluguel ou escola
              </p>
            </div>
            {hasCustomOverrides && (
              <button
                type="button"
                onClick={() => setCategoryOverridesClp({})}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#D1D5DB] dark:border-[#24324A] text-[11px] font-semibold text-[#0B1628] dark:text-slate-200 hover:bg-[#F7F8FA]"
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
                <div key={item.key} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[#0B1628] dark:text-white truncate">
                      {item.label}
                    </p>
                    <p className="text-[11px] font-mono tabular-nums text-[#64748B] dark:text-slate-400">
                      {item.sharePercent}% · ≈ {formatBrl(item.brl)}
                      {comparison.compare && compareRow
                        ? ` · ${compareSeriesName}: ${formatClp(compareRow.compareClp)}`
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
        </div>
      </div>

      {/* Salvar e Gerenciar Simulações no Perfil (Firestore) */}
      <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Wallet className="w-5 h-5 text-[#0F3D91] dark:text-[#60A5FA]" />
            <div>
              <h3 className="font-display text-base sm:text-lg font-bold text-[#0B1628] dark:text-white">
                Salvar &amp; Comparar Cenários no Meu Perfil
              </h3>
              <p className="text-xs text-[#475569] dark:text-slate-400">
                Guarde suas simulações no seu perfil para revisar decisões de cidade e orçamento com seu consultor.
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
              className="px-3 py-1.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-xs font-semibold text-[#0B1628] dark:text-slate-200 hover:bg-[#F7F8FA]"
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
              placeholder="Ex.: Perto do metrô, orçamento escola"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F7F8FA] dark:bg-[#111C30] text-sm text-[#0B1628] dark:text-white"
            />
          </div>
          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#070E1C] dark:bg-[#0F3D91] text-white text-xs sm:text-sm font-semibold hover:opacity-95 disabled:opacity-50"
            >
              <Save className="w-4 h-4 text-[#C9A86A]" />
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
          <p className="text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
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
                  CHILE_CITY_PROFILES.find((c) => c.id === sim.cityId)?.name.split(' (')[0] || sim.cityId;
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
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#111C30] border border-[#D1D5DB] dark:border-[#24324A] text-xs font-semibold text-[#0B1628] dark:text-white hover:bg-[#F1F5F9]"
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
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-50"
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
