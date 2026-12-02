import { PIPELINE_STAGES } from '../data/seeds';
import type {
  Appointment,
  Budget,
  Case,
  CaseDocument,
  ChileCityId,
  Client,
  ClientCostSimulation,
  CurrencyCode,
  Deadline,
  Dependent,
  EducationTierId,
  EmpresaConfig,
  FinancialRecord,
  HealthPlanId,
  HousingProfileId,
  Lead,
  LifestyleTierId,
  MobilityModeId,
  SeasonModeId,
  UserIdentityDocument,
  UserProfile,
} from '../types/domain';
import type { ThermometerResult } from './caseMetrics';
import {
  CHILE_CITY_PROFILES,
  clpToBrl,
  clpToUf,
  DEFAULT_BRL_TO_CLP_RATE,
  DEFAULT_UF_CLP_RATE,
  EDUCATION_TIER_OPTIONS,
  formatBrl,
  formatClp,
  formatUf,
  HEALTH_PLAN_OPTIONS,
  HOUSING_PROFILE_OPTIONS,
  LIFESTYLE_TIER_OPTIONS,
  MOBILITY_MODE_OPTIONS,
  SEASON_MODE_OPTIONS,
  sortCostSimulationsNewestFirst,
} from './chileCostOfLiving';
import type { LiveClpBrlRate } from '../services/exchangeRateService';
import type {
  CriticalAlertSeverity,
  CriticalDocumentAlertsSnapshot,
} from './criticalDocumentAlerts';
import {
  formatCurrency,
  formatDateBR,
  formatDateTimeBR,
  formatStandardDocFilename,
  toIsoDate,
} from './formatters';
import { ORIENTATIVA_STAGES } from './portalAccess';
import type { ProcessEvolutionModel } from './processEvolutionModel';

export interface LiveCostSimulationSnapshot {
  title?: string;
  cityId: ChileCityId;
  compareCityId?: ChileCityId;
  housingProfile: HousingProfileId;
  lifestyleTier: LifestyleTierId;
  healthPlan?: HealthPlanId;
  mobilityMode?: MobilityModeId;
  educationTier?: EducationTierId;
  seasonMode?: SeasonModeId;
  adults: number;
  dependentsCount: number;
  exchangeRateBrlClp: number;
  monthlyClpTotal: number;
  monthlyBrlTotal: number;
  compareMonthlyClpTotal?: number;
  arrivalReserveClp: number;
  arrivalReserveBrl: number;
  notes?: string;
}

export interface ClientConsolidatedPdfInput {
  empresa: EmpresaConfig;
  userProfile: UserProfile;
  client: Client | null;
  dependents?: Dependent[];
  activeCase: Case | null;
  lead?: Lead | null;
  docs?: CaseDocument[];
  identityDocs?: UserIdentityDocument[];
  deadlines?: Deadline[];
  appointments?: Appointment[];
  budgets?: Budget[];
  financials?: FinancialRecord[];
  costSimulations?: ClientCostSimulation[];
  liveCostSimulation?: LiveCostSimulationSnapshot | null;
  liveExchangeRate?: LiveClpBrlRate | null;
  criticalAlertsSnapshot?: CriticalDocumentAlertsSnapshot | null;
  processEvolution?: ProcessEvolutionModel | null;
  thermo?: ThermometerResult | null;
  portalStageLabel?: string;
  referenceDate?: Date;
}

export interface ConsolidatedStageRow {
  numero: number;
  nome: string;
  status: 'done' | 'current' | 'upcoming';
}

export interface ConsolidatedDeadlineRow {
  id: string;
  titulo: string;
  dataBR: string;
  status: string;
  responsavel: string;
}

export interface ConsolidatedMilestoneRow {
  id: string;
  dateBR: string;
  evento: string;
  detalhe: string;
  progressPct: number;
}

export interface ConsolidatedAlertRow {
  id: string;
  titulo: string;
  titular: string;
  sourceLabel: string;
  severity: CriticalAlertSeverity;
  severityLabel: string;
  countdownLabel: string;
  dataValidadeBR: string;
  guidance: string;
}

export interface ConsolidatedCurrencyTotals {
  moeda: CurrencyCode;
  totalOrcado: number;
  totalPago: number;
  totalPendente: number;
  totalAtrasado: number;
  totalAberto: number;
  totalOrcadoFmt: string;
  totalPagoFmt: string;
  totalAbertoFmt: string;
  totalAtrasadoFmt: string;
}

export interface ConsolidatedBudgetRow {
  id: string;
  numero: string;
  titulo: string;
  status: Budget['status'];
  tipoCobranca: string;
  totalHonorariosFmt: string;
  totalTaxasFmt: string;
  totalGeralFmt: string;
  validadeBR: string;
  condicoes: string;
}

export interface ConsolidatedPaymentRow {
  id: string;
  descricao: string;
  tipo: FinancialRecord['tipo'];
  etapa: string;
  valorFmt: string;
  vencimentoBR: string;
  pagamentoBR: string;
  forma: string;
  status: FinancialRecord['status'];
}

export interface ConsolidatedCostSimulationRow {
  id: string;
  title: string;
  isLive: boolean;
  primaryCityName: string;
  compareCityName: string | null;
  housingLabel: string;
  lifestyleLabel: string;
  driversSummary: string;
  householdSummary: string;
  monthlyClpFmt: string;
  monthlyBrlFmt: string;
  monthlyUfFmt: string;
  arrivalReserveClpFmt: string;
  arrivalReserveBrlFmt: string;
  monthlyDiffLabel: string | null;
  exchangeRateLabel: string;
  updatedAtBR: string;
  notes?: string;
}

export interface ClientConsolidatedPdfModel {
  header: {
    brandName: string;
    brandSubtitle: string;
    contactLine: string;
    generatedAtLabel: string;
    referenceCode: string;
    portalStageLabel: string;
    clientName: string;
    clientEmail: string;
    clientPhone: string;
    clientDocument: string;
    dependentsCount: number;
    visaLabel: string;
    sermigProtocol: string;
    caseStatusLabel: string;
  };
  kpis: {
    processProgressPct: number;
    processStageSummary: string;
    docsReadinessPct: number;
    docsSummaryLabel: string;
    criticalAlertsCount: number;
    alertsSummaryLabel: string;
    financialHighlightValue: string;
    financialHighlightLabel: string;
    financialHighlightSub: string;
  };
  processStatus: {
    hasActiveCase: boolean;
    currentStageNumber: number;
    totalStages: number;
    currentStageName: string;
    progressPct: number;
    stages: ConsolidatedStageRow[];
    upcomingDeadlines: ConsolidatedDeadlineRow[];
    recentMilestones: ConsolidatedMilestoneRow[];
    preContractNote: string | null;
  };
  criticalAlerts: {
    hasAlerts: boolean;
    counts: {
      total: number;
      expired: number;
      critical: number;
      warning: number;
    };
    items: ConsolidatedAlertRow[];
  };
  advisoryFinance: {
    hasData: boolean;
    totalsByCurrency: ConsolidatedCurrencyTotals[];
    budgets: ConsolidatedBudgetRow[];
    payments: ConsolidatedPaymentRow[];
  };
  chileCostHistory: {
    hasAny: boolean;
    liveScenario: ConsolidatedCostSimulationRow | null;
    savedSimulations: ConsolidatedCostSimulationRow[];
  };
}

function cleanText(value?: string | null, fallback = '—'): string {
  const trimmed = (value || '').replace(/\s+/g, ' ').trim();
  return trimmed || fallback;
}

function safeNumber(value: unknown, fallback = 0): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function getHousingShortLabel(id: HousingProfileId): string {
  return HOUSING_PROFILE_OPTIONS.find((opt) => opt.id === id)?.label || id;
}

function getLifestyleShortLabel(id: LifestyleTierId): string {
  return LIFESTYLE_TIER_OPTIONS.find((opt) => opt.id === id)?.shortLabel || id;
}

function buildDriversSummary(params: {
  healthPlan?: HealthPlanId;
  mobilityMode?: MobilityModeId;
  educationTier?: EducationTierId;
  seasonMode?: SeasonModeId;
  dependentsCount: number;
}): string {
  const parts: string[] = [];
  if (params.healthPlan) {
    const label = HEALTH_PLAN_OPTIONS.find((o) => o.id === params.healthPlan)?.shortLabel;
    if (label) parts.push(label);
  }
  if (params.mobilityMode) {
    const label = MOBILITY_MODE_OPTIONS.find((o) => o.id === params.mobilityMode)?.shortLabel;
    if (label) parts.push(label);
  }
  if (params.dependentsCount > 0 && params.educationTier) {
    const label = EDUCATION_TIER_OPTIONS.find((o) => o.id === params.educationTier)?.shortLabel;
    if (label) parts.push(`Escola ${label}`);
  }
  if (params.seasonMode) {
    const label = SEASON_MODE_OPTIONS.find((o) => o.id === params.seasonMode)?.shortLabel;
    if (label) parts.push(label);
  }
  return parts.length > 0 ? parts.join(' · ') : 'Parâmetros padrão Chile 2026';
}

function findChileCityProfile(cityId: ChileCityId) {
  return CHILE_CITY_PROFILES.find((city) => city.id === cityId) || CHILE_CITY_PROFILES[0];
}

function normalizeSimulationRow(
  sim: {
    id: string;
    title: string;
    cityId: ChileCityId;
    compareCityId?: ChileCityId;
    housingProfile: HousingProfileId;
    lifestyleTier: LifestyleTierId;
    healthPlan?: HealthPlanId;
    mobilityMode?: MobilityModeId;
    educationTier?: EducationTierId;
    seasonMode?: SeasonModeId;
    adults: number;
    dependentsCount: number;
    exchangeRateBrlClp: number;
    monthlyClpTotal: number;
    monthlyBrlTotal: number;
    compareMonthlyClpTotal?: number;
    arrivalReserveClp: number;
    arrivalReserveBrl: number;
    updatedAt?: string;
    createdAt?: string;
    notes?: string;
  },
  isLive: boolean,
  referenceDate: Date,
  liveExchangeRate?: LiveClpBrlRate | null,
): ConsolidatedCostSimulationRow {
  const primaryCity = findChileCityProfile(sim.cityId);
  const compareCity =
    sim.compareCityId && sim.compareCityId !== sim.cityId
      ? findChileCityProfile(sim.compareCityId)
      : null;

  const monthlyClp = Math.max(0, safeNumber(sim.monthlyClpTotal));
  const reserveClp = Math.max(0, safeNumber(sim.arrivalReserveClp));
  const applyLiveRate = Boolean(liveExchangeRate && liveExchangeRate.brlToClp >= 50 && liveExchangeRate.brlToClp <= 500);
  const rate = applyLiveRate && liveExchangeRate
    ? liveExchangeRate.brlToClp
    : safeNumber(sim.exchangeRateBrlClp, DEFAULT_BRL_TO_CLP_RATE);
  const ufRate = applyLiveRate && liveExchangeRate
    ? liveExchangeRate.ufClp
    : DEFAULT_UF_CLP_RATE;
  const monthlyBrl = applyLiveRate && !isLive
    ? clpToBrl(monthlyClp, rate)
    : Math.max(0, safeNumber(sim.monthlyBrlTotal));
  const reserveBrl = applyLiveRate && !isLive
    ? clpToBrl(reserveClp, rate)
    : Math.max(0, safeNumber(sim.arrivalReserveBrl));
  const adults = Math.max(1, Math.round(safeNumber(sim.adults, 1)));
  const deps = Math.max(0, Math.round(safeNumber(sim.dependentsCount, 0)));

  let monthlyDiffLabel: string | null = null;
  if (compareCity && typeof sim.compareMonthlyClpTotal === 'number' && sim.compareMonthlyClpTotal > 0 && monthlyClp > 0) {
    const diffPct = Math.round(((sim.compareMonthlyClpTotal - monthlyClp) / monthlyClp) * 1000) / 10;
    const sign = diffPct > 0 ? '+' : '';
    monthlyDiffLabel = `${compareCity.shortName}: ${sign}${diffPct}% (${formatClp(sim.compareMonthlyClpTotal)})`;
  }

  const rawDate = sim.updatedAt || sim.createdAt;
  const updatedAtBR = isLive
    ? `Simulação ativa (${formatDateBR(toIsoDate(referenceDate))})`
    : rawDate
      ? formatDateBR(rawDate)
      : formatDateBR(toIsoDate(referenceDate));

  const rateFormatted = Number.isInteger(rate) ? String(rate) : rate.toFixed(2).replace('.', ',');
  const exchangeRateLabel = applyLiveRate && liveExchangeRate?.isLive
    ? `1 BRL = ${rateFormatted} CLP (ao vivo)`
    : `1 BRL = ${Math.round(rate)} CLP`;

  return {
    id: sim.id,
    title: cleanText(sim.title, `${primaryCity.shortName} · ${getHousingShortLabel(sim.housingProfile)}`),
    isLive,
    primaryCityName: primaryCity.shortName,
    compareCityName: compareCity ? compareCity.shortName : null,
    housingLabel: getHousingShortLabel(sim.housingProfile),
    lifestyleLabel: getLifestyleShortLabel(sim.lifestyleTier),
    driversSummary: buildDriversSummary({
      healthPlan: sim.healthPlan,
      mobilityMode: sim.mobilityMode,
      educationTier: sim.educationTier,
      seasonMode: sim.seasonMode,
      dependentsCount: deps,
    }),
    householdSummary: `${adults} ad.${deps > 0 ? ` · ${deps} dep.` : ''}`,
    monthlyClpFmt: formatClp(monthlyClp),
    monthlyBrlFmt: formatBrl(monthlyBrl),
    monthlyUfFmt: formatUf(clpToUf(monthlyClp, ufRate)),
    arrivalReserveClpFmt: formatClp(reserveClp),
    arrivalReserveBrlFmt: formatBrl(reserveBrl),
    monthlyDiffLabel,
    exchangeRateLabel,
    updatedAtBR,
    notes: sim.notes?.trim() || undefined,
  };
}

export function buildClientConsolidatedFilename(
  clientName?: string | null,
  referenceDate: Date = new Date(),
): string {
  return formatStandardDocFilename(
    'Resumo-Consolidado-Processo-Custos',
    clientName || 'Cliente',
    toIsoDate(referenceDate),
  );
}

export function buildClientConsolidatedPdfModel(
  input: ClientConsolidatedPdfInput,
): ClientConsolidatedPdfModel {
  const referenceDate = input.referenceDate || new Date();
  const client = input.client;
  const activeCase = input.activeCase;
  const dependents = input.dependents || [];
  const docs = input.docs || [];
  const deadlines = input.deadlines || [];
  const budgets = input.budgets || [];
  const financials = input.financials || [];
  const sortedSimulations = sortCostSimulationsNewestFirst(input.costSimulations || []);

  const brandName = cleanText(input.empresa.nome_empresa, 'D&M Integra Chile');
  const contactParts = [
    input.empresa.email,
    input.empresa.whatsapp,
    input.empresa.siteInstagram,
  ].filter(Boolean);

  const clientName = cleanText(client?.nomeCompleto || input.userProfile.nome, 'Cliente');
  const clientEmail = cleanText(client?.email || input.userProfile.email, '—');
  const clientPhone = cleanText(client?.whatsapp, '—');
  const clientDoc = cleanText(client?.passaporte?.numero || client?.cpf, 'Não informado');

  const visaLabel = cleanText(
    activeCase?.subcategoriaIa ||
      activeCase?.tipoServico ||
      input.lead?.subcategoriaSugerida ||
      client?.objetivoChile,
    'Em definição diagnóstica',
  );
  const sermigProtocol = cleanText(activeCase?.numeroPedidoSermig, 'Ainda não protocolado');
  const caseStatusLabel = activeCase
    ? cleanText(activeCase.statusSermig, 'Em trâmite')
    : cleanText(input.portalStageLabel, 'Pré-contratação');
  const referenceCode = activeCase?.id
    ? `CASO-${activeCase.id.slice(0, 8).toUpperCase()}`
    : client?.id
      ? `CLI-${client.id.slice(0, 8).toUpperCase()}`
      : `PRT-${(input.userProfile.uid || 'DM').slice(0, 8).toUpperCase()}`;

  // 1. Process progress & stages
  const modality =
    input.processEvolution?.modality || activeCase?.modalidadeConsultoria || 'completa';
  const stageCatalog = modality === 'orientativa' ? ORIENTATIVA_STAGES : PIPELINE_STAGES;
  const totalStages = input.processEvolution?.summary.totalStages || stageCatalog.length;
  const currentStageNumber = activeCase
    ? Math.max(
        1,
        Math.min(
          totalStages,
          input.processEvolution?.summary.currentStageNumber || activeCase.etapaPipeline || 1,
        ),
      )
    : 0;
  const currentStageName = activeCase
    ? cleanText(
        input.processEvolution?.summary.currentStageName ||
          stageCatalog.find((s) => s.numero === currentStageNumber)?.nome ||
          activeCase.titulo,
        'Em andamento',
      )
    : 'Diagnóstico & Planejamento Inicial';

  const processProgressPct = activeCase
    ? Math.max(
        0,
        Math.min(
          100,
          Math.round(
            input.processEvolution?.summary.currentProcessPct ??
              (currentStageNumber / Math.max(1, totalStages)) * 100,
          ),
        ),
      )
    : 0;

  const isCaseFinalized = Boolean(
    activeCase && (activeCase.statusSermig === 'Aprovado' || activeCase.encerradoEm),
  );

  const stages: ConsolidatedStageRow[] = stageCatalog.map((stage) => {
    let status: ConsolidatedStageRow['status'] = 'upcoming';
    if (activeCase) {
      if (stage.numero < currentStageNumber || isCaseFinalized) {
        status = 'done';
      } else if (stage.numero === currentStageNumber) {
        status = 'current';
      }
    }
    return {
      numero: stage.numero,
      nome: stage.nome,
      status,
    };
  });

  const upcomingDeadlines: ConsolidatedDeadlineRow[] = [...deadlines]
    .filter((d) => !d.concluido)
    .sort((a, b) => (a.dataLimite || '9999-12-31').localeCompare(b.dataLimite || '9999-12-31'))
    .slice(0, 6)
    .map((d) => ({
      id: d.id,
      titulo: cleanText(d.titulo, 'Prazo migratório'),
      dataBR: d.dataLimite ? formatDateBR(d.dataLimite) : 'A definir',
      status: d.concluido ? 'Concluído' : 'Pendente',
      responsavel: cleanText(d.tipo, 'Prazo Legal'),
    }));

  const recentMilestones: ConsolidatedMilestoneRow[] = (
    input.processEvolution?.recentMilestones || []
  )
    .slice(0, 5)
    .map((m) => ({
      id: m.id,
      dateBR: cleanText(m.fullDateLabel || formatDateBR(m.dateIso), '—'),
      evento: cleanText(m.evento, 'Marco do processo'),
      detalhe: cleanText(m.detalhe, ''),
      progressPct: Math.max(0, Math.min(100, Math.round(safeNumber(m.progressoProcessoPct)))),
    }));

  // 2. Document readiness & critical alerts
  const mandatoryDocs = docs.filter((d) => d.obrigatorio);
  const approvedMandatory = mandatoryDocs.filter((d) => d.status === 'Aprovado').length;
  const thermoApprovedTotal = input.thermo
    ? input.thermo.porPessoa.reduce((acc, p) => acc + p.aprovados, 0)
    : approvedMandatory;
  const thermoMandatoryTotal = input.thermo
    ? input.thermo.porPessoa.reduce((acc, p) => acc + p.totalObrigatorios, 0)
    : mandatoryDocs.length;
  const docsReadinessPct =
    input.thermo?.notaGeral ??
    (mandatoryDocs.length > 0
      ? Math.round((approvedMandatory / mandatoryDocs.length) * 100)
      : 0);
  const docsSummaryLabel = activeCase
    ? `${thermoApprovedTotal}/${thermoMandatoryTotal} obrigatórios`
    : `${(input.identityDocs || []).length} doc(s) de identidade`;

  const alertsSnapshot = input.criticalAlertsSnapshot;
  const alertItems: ConsolidatedAlertRow[] = (alertsSnapshot?.items || []).slice(0, 8).map((item) => ({
    id: item.id,
    titulo: cleanText(item.titulo, 'Documento'),
    titular: cleanText(item.titular, clientName),
    sourceLabel: cleanText(item.sourceLabel, 'Dossiê'),
    severity: item.severity,
    severityLabel: item.severityLabel,
    countdownLabel: item.countdownLabel,
    dataValidadeBR: cleanText(item.dataValidadeBR, '—'),
    guidance: cleanText(item.guidance, ''),
  }));

  const alertCounts = alertsSnapshot?.counts || {
    total: 0,
    expired: 0,
    critical: 0,
    warning: 0,
  };

  const alertsSummaryLabel =
    alertCounts.total === 0
      ? 'Nenhum vencimento crítico'
      : [
          alertCounts.expired > 0 ? `${alertCounts.expired} vencido(s)` : null,
          alertCounts.critical > 0 ? `${alertCounts.critical} crítico(s)` : null,
          alertCounts.warning > 0 ? `${alertCounts.warning} atenção` : null,
        ]
          .filter(Boolean)
          .join(' · ');

  // 3. Advisory Finance (Budgets + FinancialRecords grouped by currency)
  const currencyMap = new Map<
    CurrencyCode,
    { orcado: number; pago: number; pendente: number; atrasado: number }
  >();

  const ensureBucket = (moeda: CurrencyCode) => {
    const existing = currencyMap.get(moeda);
    if (existing) return existing;
    const created = { orcado: 0, pago: 0, pendente: 0, atrasado: 0 };
    currencyMap.set(moeda, created);
    return created;
  };

  for (const b of budgets) {
    if (b.status === 'Recusado' || b.status === 'Rascunho') continue;
    const bucket = ensureBucket(b.moedaPrincipal || 'BRL');
    bucket.orcado += Math.max(0, safeNumber(b.totalGeral));
  }

  for (const f of financials) {
    const bucket = ensureBucket(f.moeda || 'BRL');
    const val = Math.max(0, safeNumber(f.valor));
    if (f.status === 'Pago') {
      bucket.pago += val;
    } else if (f.status === 'Atrasado') {
      bucket.atrasado += val;
    } else {
      bucket.pendente += val;
    }
  }

  const currencyOrder: CurrencyCode[] = ['BRL', 'CLP', 'USD'];
  const totalsByCurrency: ConsolidatedCurrencyTotals[] = Array.from(currencyMap.entries())
    .sort((a, b) => currencyOrder.indexOf(a[0]) - currencyOrder.indexOf(b[0]))
    .map(([moeda, t]) => {
      const totalAberto = t.pendente + t.atrasado;
      return {
        moeda,
        totalOrcado: t.orcado,
        totalPago: t.pago,
        totalPendente: t.pendente,
        totalAtrasado: t.atrasado,
        totalAberto,
        totalOrcadoFmt: formatCurrency(t.orcado, moeda),
        totalPagoFmt: formatCurrency(t.pago, moeda),
        totalAbertoFmt: formatCurrency(totalAberto, moeda),
        totalAtrasadoFmt: formatCurrency(t.atrasado, moeda),
      };
    });

  const normalizedBudgets: ConsolidatedBudgetRow[] = [...budgets]
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
    .map((b) => ({
      id: b.id,
      numero: cleanText(b.numeroOrcamento, b.id.slice(0, 8).toUpperCase()),
      titulo: cleanText(b.titulo, 'Orçamento de Assessoria'),
      status: b.status,
      tipoCobranca: cleanText(b.tipoCobranca, 'Pacote Completo'),
      totalHonorariosFmt: formatCurrency(safeNumber(b.totalHonorarios), b.moedaPrincipal || 'BRL'),
      totalTaxasFmt: formatCurrency(safeNumber(b.totalTaxas), b.moedaPrincipal || 'BRL'),
      totalGeralFmt: formatCurrency(safeNumber(b.totalGeral), b.moedaPrincipal || 'BRL'),
      validadeBR: b.validade ? formatDateBR(b.validade) : '—',
      condicoes: cleanText(b.condicoesPagamento, 'Conforme proposta'),
    }));

  const normalizedPayments: ConsolidatedPaymentRow[] = [...financials]
    .sort((a, b) => (a.vencimento || a.createdAt || '').localeCompare(b.vencimento || b.createdAt || ''))
    .map((f) => ({
      id: f.id,
      descricao: cleanText(f.descricao, f.tipo),
      tipo: f.tipo,
      etapa: cleanText(f.etapaReferencia, 'Geral'),
      valorFmt: formatCurrency(safeNumber(f.valor), f.moeda || 'BRL'),
      vencimentoBR: f.vencimento ? formatDateBR(f.vencimento) : '—',
      pagamentoBR: f.dataPagamento ? formatDateBR(f.dataPagamento) : '—',
      forma: cleanText(f.formaPagamento, '—'),
      status: f.status,
    }));

  // 4. Chile Cost of Living History (live scenario + saved simulations automatically revalued at live CLP/BRL)
  const liveScenario = input.liveCostSimulation
    ? normalizeSimulationRow(
        {
          id: 'live-active-simulation',
          title:
            input.liveCostSimulation.title ||
            `${findChileCityProfile(input.liveCostSimulation.cityId).shortName} · Cenário em Análise`,
          ...input.liveCostSimulation,
        },
        true,
        referenceDate,
        input.liveExchangeRate,
      )
    : null;

  const savedSimulationRows: ConsolidatedCostSimulationRow[] = sortedSimulations.map((sim) =>
    normalizeSimulationRow(sim, false, referenceDate, input.liveExchangeRate),
  );

  // 5. Top Financial KPI Highlight (advisory totals if present, otherwise top Chile simulation)
  const primaryCurrencyTotals = totalsByCurrency[0] || null;
  const primarySim = liveScenario || savedSimulationRows[0] || null;

  let financialHighlightLabel = 'Histórico Financeiro';
  let financialHighlightValue = 'Sem lançamentos';
  let financialHighlightSub = 'Nenhum lançamento ou simulação salva';

  if (primaryCurrencyTotals && (primaryCurrencyTotals.totalPago > 0 || primaryCurrencyTotals.totalAberto > 0 || primaryCurrencyTotals.totalOrcado > 0)) {
    financialHighlightLabel = `Pago na Assessoria (${primaryCurrencyTotals.moeda})`;
    financialHighlightValue = primaryCurrencyTotals.totalPagoFmt;
    financialHighlightSub =
      primaryCurrencyTotals.totalAberto > 0
        ? `Em aberto: ${primaryCurrencyTotals.totalAbertoFmt}`
        : primaryCurrencyTotals.totalOrcado > 0
          ? `Orçado: ${primaryCurrencyTotals.totalOrcadoFmt}`
          : 'Quitado integralmente';
  } else if (primarySim) {
    financialHighlightLabel = `Custo Mensal · ${primarySim.primaryCityName}`;
    financialHighlightValue = primarySim.monthlyClpFmt;
    financialHighlightSub = `${primarySim.monthlyBrlFmt} · ${primarySim.monthlyUfFmt}`;
  }

  return {
    header: {
      brandName,
      brandSubtitle: 'Assessoria Exclusiva de Imigração Brasil–Chile · Visto (SERMIG) & RUT',
      contactLine: contactParts.join(' · ') || 'Portal do Cliente D&M Integra Chile',
      generatedAtLabel: formatDateTimeBR(referenceDate.toISOString()),
      referenceCode,
      portalStageLabel: cleanText(input.portalStageLabel, activeCase ? 'Portal Ativo' : 'Diagnóstico Inicial'),
      clientName,
      clientEmail,
      clientPhone,
      clientDocument: clientDoc,
      dependentsCount: dependents.length,
      visaLabel,
      sermigProtocol,
      caseStatusLabel,
    },
    kpis: {
      processProgressPct,
      processStageSummary: activeCase
        ? `Etapa ${currentStageNumber}/${totalStages} · ${currentStageName}`
        : currentStageName,
      docsReadinessPct,
      docsSummaryLabel,
      criticalAlertsCount: alertCounts.total,
      alertsSummaryLabel,
      financialHighlightValue,
      financialHighlightLabel,
      financialHighlightSub,
    },
    processStatus: {
      hasActiveCase: Boolean(activeCase),
      currentStageNumber,
      totalStages,
      currentStageName,
      progressPct: processProgressPct,
      stages,
      upcomingDeadlines,
      recentMilestones,
      preContractNote: activeCase
        ? null
        : 'Sua conta está em fase inicial (pré-contratação ou liberação em andamento). Assim que o caso migratório for aberto, todas as etapas do SERMIG e prazos oficiais aparecerão automaticamente neste resumo.',
    },
    criticalAlerts: {
      hasAlerts: alertItems.length > 0,
      counts: alertCounts,
      items: alertItems,
    },
    advisoryFinance: {
      hasData: normalizedBudgets.length > 0 || normalizedPayments.length > 0,
      totalsByCurrency,
      budgets: normalizedBudgets,
      payments: normalizedPayments,
    },
    chileCostHistory: {
      hasAny: Boolean(liveScenario) || savedSimulationRows.length > 0,
      liveScenario,
      savedSimulations: savedSimulationRows,
    },
  };
}
