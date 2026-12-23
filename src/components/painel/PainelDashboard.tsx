import React, { Suspense, lazy, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ClipboardCheck,
  Copy,
  Download,
  FileWarning,
  MessageCircle,
  PanelRightOpen,
  Radio,
  Rocket,
  Search,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import type {
  Appointment,
  Case,
  CaseDocument,
  Client,
  CommunicationLog,
  Deadline,
  Dependent,
  EmpresaConfig,
  FinancialRecord,
  GeneratedDocument,
  Lead,
  LegalSource,
  MessageTemplate,
  Task,
  UserProfile,
  UserRole,
  VisaRequirement,
} from '../../types/domain';
import { PIPELINE_STAGES } from '../../data/seeds';
import { sendStaffDocumentChatReply } from '../../services/chatService';
import { translateAppError } from '../../services/errorService';
import { calcularTermometroDocumentos, calcularUrgencias } from '../../utils/caseMetrics';
import { buildContractSignatureRows, computeContractSignatureMetrics } from '../../utils/contractSignatureStatus';
import { countUnreadChatForStaff, getPendingClientChatThreads } from '../../utils/documentChat';
import { buildWhatsAppUrl, formatCurrency, formatDateBR, formatDateTimeBR, openExternalSafe, toIsoDate } from '../../utils/formatters';
import type { MacroFunnelStageId } from '../../utils/funnelModel';
import type { FunnelPerformancePeriod } from '../../utils/funnelPerformanceModel';
import { countLegalReviewPending } from '../../utils/legalSync';
import {
  buildDailyExecutiveBriefingText,
  buildDailyUrgenciesCsv,
  computeOperationalHealth,
  filterPendingDocsByQuery,
  filterTasksByQuery,
  filterUrgenciesByQuery,
  formatExecutiveDateBR,
  getExecutiveGreeting,
} from '../../utils/panelInsights';
import {
  computeDailyPrioritySummary,
  type LegacyPanelSection,
  type OperationalWorkflowStage,
} from '../../utils/panelNavigation';
import type { PanelStageCadenceSnapshot } from '../../utils/panelWorkflowCadence';
import { ChatQuickSnippetsBar } from './ChatQuickSnippetsBar';
import { PainelFunnelPerformanceSummary } from './PainelFunnelPerformanceSummary';
import { PainelLembretesVencimento } from './PainelLembretesVencimento';
import { StaffDeadlineAlertsBanner } from './StaffDeadlineNotificationCenter';
import type {
  StaffDeadlineNotificationSummary,
  StaffNotifPrefs,
} from '../../utils/staffDeadlineNotifications';
import { computeLeadSlaAlerts } from '../../utils/strategicUpgradesEngine';
import { findOrphanedConvertedLeads } from '../../utils/leadConversionHelpers';
import {
  buildConsolidatedDashboardSignals,
  buildTeamDailyFocusItems,
} from '../../utils/workspaceSimplification';
import {
  buildStaffFastTrackQueue,
  type FastTrackCategory,
} from '../../utils/staffFastTrackQueue';

const PainelAnalyticsRecharts = lazy(() =>
  import('./PainelAnalyticsRecharts').then((m) => ({ default: m.PainelAnalyticsRecharts })),
);
const PainelFunnelConversionChart = lazy(() =>
  import('./PainelFunnelConversionChart').then((m) => ({ default: m.PainelFunnelConversionChart })),
);
const PainelProgressoTarefasChart = lazy(() =>
  import('./PainelProgressoTarefasChart').then((m) => ({ default: m.PainelProgressoTarefasChart })),
);

const ChartSkeletonFallback: React.FC = () => (
  <div className="rounded-xl border border-[#E5DFD2] dark:border-[#1C324B] bg-white dark:bg-[#0D1E31] p-6 space-y-3">
    <div className="h-4 w-48 rounded bg-[#EFECE4] dark:bg-[#142942]" />
    <div className="h-56 w-full rounded-lg bg-[#FAF9F6] dark:bg-[#11263D]" />
  </div>
);

interface PainelDashboardProps {
  role: UserRole;
  userName?: string;
  userProfile?: UserProfile;
  empresa: EmpresaConfig;
  isDark?: boolean;
  leads: Lead[];
  clients: Client[];
  dependents?: Dependent[];
  cases: Case[];
  docs: CaseDocument[];
  deadlines: Deadline[];
  tasks?: Task[];
  appointments?: Appointment[];
  financialRecords: FinancialRecord[];
  generatedDocuments?: GeneratedDocument[];
  communicationLogs?: CommunicationLog[];
  messageTemplates?: MessageTemplate[];
  legalSources?: LegalSource[];
  visaRequirements?: VisaRequirement[];
  staffUsers?: UserProfile[];
  partnersCount?: number;
  pendingPartnerProposalsCount?: number;
  diasAlertaRevisaoLegal?: number;
  brandName?: string;
  onLogWhatsApp: (clientId: string | undefined, caseId: string | undefined, assunto: string, msg: string) => Promise<void>;
  onEmailLogsCreated?: (logs: CommunicationLog[]) => void;
  onOpenCase: (caseId: string, targetTab?: 'resumo' | 'comunicacao') => void;
  onQuickInspectCase?: (caseId: string) => void;
  onQuickAdvanceCase?: (caseId: string, nextSubStage: number) => Promise<void>;
  onOpenChecklist?: (caseId?: string) => void;
  onOpenFunnelStage?: (stageId: MacroFunnelStageId) => void;
  onToggleTask?: (task: Task) => Promise<void>;
  onNavigateSection?: (section: LegacyPanelSection) => void;
  onQuickCreate?: (action: 'new_case' | 'new_client' | 'new_partner' | 'agenda' | 'contratos' | 'financeiro') => void;
  onRefresh?: () => Promise<void>;
  livePresenceSummary?: {
    onlineInClientPortalCount: number;
    onlineNowCount: number;
    totalRegistered: number;
    newLast7DaysCount: number;
    unlinkedClientsCount: number;
    activePortalUsers: Array<{
      uid: string;
      nome: string;
      currentSection: string;
      authProviderLabel: string;
    }>;
  };
  stageCadence?: PanelStageCadenceSnapshot;
  onSelectWorkflowStage?: (stage: OperationalWorkflowStage) => void;
  onOpenPresenceMonitor?: () => void;
  staffDeadlineSummary?: StaffDeadlineNotificationSummary;
  staffUnreadDeadlineCount?: number;
  staffNotifPrefs?: StaffNotifPrefs;
  onOpenDeadlineNotifications?: () => void;
}

type DailyWorkTab = 'hoje' | 'documentos' | 'chat' | 'relatorio';

export const PainelDashboard: React.FC<PainelDashboardProps> = ({
  role,
  userName,
  userProfile,
  empresa,
  isDark = false,
  leads,
  clients,
  dependents = [],
  cases,
  docs,
  deadlines,
  tasks = [],
  appointments = [],
  financialRecords,
  generatedDocuments = [],
  communicationLogs = [],
  messageTemplates = [],
  legalSources = [],
  visaRequirements = [],
  staffUsers = [],
  partnersCount = 0,
  pendingPartnerProposalsCount = 0,
  diasAlertaRevisaoLegal = 90,
  brandName,
  onLogWhatsApp,
  onEmailLogsCreated,
  onOpenCase,
  onQuickInspectCase,
  onQuickAdvanceCase,
  onOpenChecklist,
  onOpenFunnelStage,
  onToggleTask,
  onNavigateSection,
  onQuickCreate,
  onRefresh,
  livePresenceSummary,
  stageCadence,
  onSelectWorkflowStage,
  onOpenPresenceMonitor,
  staffDeadlineSummary,
  staffUnreadDeadlineCount = 0,
  staffNotifPrefs,
  onOpenDeadlineNotifications,
}) => {
  const [workTab, setWorkTab] = useState<DailyWorkTab>('hoje');
  const [scopeMode, setScopeMode] = useState<'all' | 'mine'>('all');
  const [filterOrigem, setFilterOrigem] = useState('Todas');
  const [perfPeriod, setPerfPeriod] = useState<FunnelPerformancePeriod>('all');
  const [urgencyFilter, setUrgencyFilter] = useState<'todas' | 'Critica' | 'Alta' | 'Media'>('todas');
  const [queueSearch, setQueueSearch] = useState('');
  const [docSearch, setDocSearch] = useState('');
  const [briefingCopied, setBriefingCopied] = useState(false);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [busyFocusId, setBusyFocusId] = useState<string | null>(null);
  const [replyingClientId, setReplyingClientId] = useState<string | null>(null);
  const [inlineReplyMsg, setInlineReplyMsg] = useState('');
  const [inlineReplySending, setInlineReplySending] = useState(false);
  const [inlineReplyFeedback, setInlineReplyFeedback] = useState<string | null>(null);
  const [inlineReplyError, setInlineReplyError] = useState<string | null>(null);
  const [signalsExpanded, setSignalsExpanded] = useState(false);
  const [fastTrackFilter, setFastTrackFilter] = useState<'todos' | FastTrackCategory>('todos');
  const [advancingCaseId, setAdvancingCaseId] = useState<string | null>(null);
  const isAssistente = role === 'assistente';

  const nowDate = useMemo(() => new Date(), []);
  const todayIso = useMemo(() => toIsoDate(nowDate), [nowDate]);
  const executiveGreeting = useMemo(() => getExecutiveGreeting(nowDate.getHours(), userName), [nowDate, userName]);
  const executiveDateLabel = useMemo(() => formatExecutiveDateBR(nowDate), [nowDate]);

  const filteredLeads = useMemo(
    () => (filterOrigem === 'Todas' ? leads : leads.filter((l) => l.origem === filterOrigem)),
    [leads, filterOrigem],
  );

  const activeClients = useMemo(() => clients.filter((c) => !c.arquivado), [clients]);
  const allActiveCases = useMemo(() => cases.filter((c) => !c.arquivado), [cases]);
  const myCaseIds = useMemo(() => {
    if (!userProfile?.uid) return new Set<string>();
    return new Set(allActiveCases.filter((c) => c.consultorId === userProfile.uid).map((c) => c.id));
  }, [allActiveCases, userProfile?.uid]);

  const canToggleMine = myCaseIds.size > 0 && myCaseIds.size < allActiveCases.length;
  const effectiveScope = canToggleMine ? scopeMode : 'all';

  const activeCases = useMemo(
    () => (effectiveScope === 'mine' ? allActiveCases.filter((c) => myCaseIds.has(c.id)) : allActiveCases),
    [allActiveCases, effectiveScope, myCaseIds],
  );
  const scopedCases = useMemo(
    () => (effectiveScope === 'mine' ? cases.filter((c) => myCaseIds.has(c.id)) : cases),
    [cases, effectiveScope, myCaseIds],
  );
  const scopedDocs = useMemo(
    () => (effectiveScope === 'mine' ? docs.filter((d) => myCaseIds.has(d.caseId)) : docs),
    [docs, effectiveScope, myCaseIds],
  );
  const scopedDeadlines = useMemo(
    () => (effectiveScope === 'mine' ? deadlines.filter((d) => !d.caseId || myCaseIds.has(d.caseId)) : deadlines),
    [deadlines, effectiveScope, myCaseIds],
  );
  const scopedTasks = useMemo(
    () => (effectiveScope === 'mine' ? tasks.filter((t) => !t.caseId || myCaseIds.has(t.caseId)) : tasks),
    [tasks, effectiveScope, myCaseIds],
  );

  const fastTrackQueue = useMemo(
    () =>
      buildStaffFastTrackQueue({
        cases: activeCases,
        clients: activeClients,
        docs: scopedDocs,
        tasks: scopedTasks,
        deadlines: scopedDeadlines,
        generatedDocuments,
        communicationLogs,
        role,
        bloqueioProtocoloMinimo: empresa.bloqueioProtocoloMinimo ?? 100,
        todayIso,
      }),
    [
      activeCases,
      activeClients,
      scopedDocs,
      scopedTasks,
      scopedDeadlines,
      generatedDocuments,
      communicationLogs,
      role,
      empresa.bloqueioProtocoloMinimo,
      todayIso,
    ],
  );

  const visibleFastTrackItems = useMemo(() => {
    const base =
      fastTrackFilter === 'todos'
        ? fastTrackQueue.items
        : fastTrackQueue.items.filter((item) => item.category === fastTrackFilter);
    return base.slice(0, 6);
  }, [fastTrackQueue.items, fastTrackFilter]);

  const urgencias = useMemo(
    () =>
      calcularUrgencias({
        cases: scopedCases,
        clients,
        docs: scopedDocs,
        deadlines: scopedDeadlines,
        financialRecords: isAssistente ? [] : financialRecords,
        role,
      }),
    [scopedCases, clients, scopedDocs, scopedDeadlines, financialRecords, role, isAssistente],
  );

  const filteredUrgencias = useMemo(() => {
    const bySeverity =
      urgencyFilter === 'todas' ? urgencias : urgencias.filter((u) => u.severidade === urgencyFilter);
    return filterUrgenciesByQuery(bySeverity, queueSearch);
  }, [urgencias, urgencyFilter, queueSearch]);

  // Radar Inteligente: gargalos reais detectados em tempo real (casos prontos para protocolo, parados >14d, parceiros, chat)
  const operationalRadar = useMemo(() => {
    const nowMs = nowDate.getTime();
    const readyToFileCases = activeCases.filter((c) => {
      if (c.statusSermig && c.statusSermig !== 'Não protocolado') return false;
      const cDocs = docs.filter((d) => d.caseId === c.id);
      if (cDocs.length === 0) return false;
      return calcularTermometroDocumentos(cDocs).notaGeral >= 90;
    });
    const stalledCases = activeCases
      .filter((c) => {
        if (c.etapaPipeline >= 15 || c.statusSermig === 'Aprovado') return false;
        const refIso = c.updatedAt || c.createdAt;
        if (!refIso) return false;
        const diffDays = (nowMs - new Date(refIso).getTime()) / 86400000;
        return Number.isFinite(diffDays) && diffDays >= 14;
      })
      .sort((a, b) => (a.updatedAt || a.createdAt || '').localeCompare(b.updatedAt || b.createdAt || ''));

    return {
      readyToFileCases,
      stalledCases,
    };
  }, [activeCases, docs, nowDate]);

  const dailySummary = useMemo(
    () =>
      computeDailyPrioritySummary({
        role,
        leads: filteredLeads,
        clients,
        cases,
        docs,
        deadlines,
        tasks,
        appointments,
        financialRecords,
        communicationLogs,
        todayIso,
      }),
    [role, filteredLeads, clients, cases, docs, deadlines, tasks, appointments, financialRecords, communicationLogs, todayIso],
  );

  const avgThermometer = useMemo(() => {
    if (activeCases.length === 0) return 0;
    const scores = activeCases.map((c) => {
      const cDocs = docs.filter((d) => d.caseId === c.id);
      return calcularTermometroDocumentos(cDocs).notaGeral;
    });
    return Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
  }, [activeCases, docs]);

  const receitaTotalBrl = useMemo(() => {
    if (isAssistente) return 0;
    return financialRecords.filter((f) => f.status === 'Pago' && f.moeda === 'BRL').reduce((a, b) => a + b.valor, 0);
  }, [financialRecords, isAssistente]);

  const inadimplenciaBrl = useMemo(() => {
    if (isAssistente) return 0;
    return financialRecords.filter((f) => f.status === 'Atrasado' && f.moeda === 'BRL').reduce((a, b) => a + b.valor, 0);
  }, [financialRecords, isAssistente]);

  const pendingTasksToday = useMemo(
    () =>
      filterTasksByQuery(
        scopedTasks
          .filter((t) => t.status !== 'Concluída')
          .sort((a, b) => (a.prazo || '9999-12-31').localeCompare(b.prazo || '9999-12-31')),
        queueSearch,
      ).slice(0, 8),
    [scopedTasks, queueSearch],
  );

  const appointmentsToday = useMemo(
    () =>
      appointments
        .filter((a) => a.status !== 'Cancelado' && (a.dataHoraInicio || '').startsWith(todayIso))
        .sort((a, b) => a.dataHoraInicio.localeCompare(b.dataHoraInicio)),
    [appointments, todayIso],
  );

  const pendingDocsReview = useMemo(
    () => docs.filter((d) => d.status === 'Enviado' || d.status === 'Em análise'),
    [docs],
  );

  const filteredPendingDocsReview = useMemo(
    () => filterPendingDocsByQuery(pendingDocsReview, docSearch),
    [pendingDocsReview, docSearch],
  );

  const topReprovados = useMemo(() => {
    const counts = new Map<string, number>();
    for (const d of docs) {
      if (d.status === 'Reprovado') {
        counts.set(d.nomeDocumento, (counts.get(d.nomeDocumento) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [docs]);

  const chatThreads = useMemo(
    () => getPendingClientChatThreads(communicationLogs, clients, cases),
    [communicationLogs, clients, cases],
  );
  const unreadChatTotal = useMemo(() => countUnreadChatForStaff(communicationLogs), [communicationLogs]);

  const legalPending = useMemo(
    () => countLegalReviewPending(legalSources, diasAlertaRevisaoLegal),
    [legalSources, diasAlertaRevisaoLegal],
  );

  const contractSignatureOverview = useMemo(() => {
    const rows = buildContractSignatureRows(generatedDocuments, clients, cases);
    const metrics = computeContractSignatureMetrics(rows);
    const latestPending = rows.find((r) => r.isPending) || null;
    return { metrics, latestPending };
  }, [generatedDocuments, clients, cases]);

  const leadSlaBreachedCount = useMemo(
    () => computeLeadSlaAlerts(leads, { slaThresholdHours: 2 }).filter((l) => l.slaBreached).length,
    [leads],
  );

  const orphanedClosedLeadsCount = useMemo(
    () => findOrphanedConvertedLeads(leads, clients).length,
    [leads, clients],
  );

  const dailyFocusItems = useMemo(
    () =>
      buildTeamDailyFocusItems({
        isAssistente,
        criticalUrgenciesCount: dailySummary.criticalUrgenciesCount,
        orphanedClosedLeadsCount,
        unreadChatCount: unreadChatTotal,
        docsToReviewCount: pendingDocsReview.length,
        slaBreachedLeadsCount: leadSlaBreachedCount,
        newLeadsCount: dailySummary.newLeadsCount,
        pendingSignaturesCount: contractSignatureOverview.metrics.pendentes,
        readyToFileCount: operationalRadar.readyToFileCases.length,
        firstReadyCaseId: operationalRadar.readyToFileCases[0]?.id,
      }),
    [
      isAssistente,
      dailySummary.criticalUrgenciesCount,
      orphanedClosedLeadsCount,
      unreadChatTotal,
      pendingDocsReview.length,
      leadSlaBreachedCount,
      dailySummary.newLeadsCount,
      contractSignatureOverview.metrics.pendentes,
      operationalRadar.readyToFileCases,
    ],
  );

  const operationalHealth = useMemo(
    () =>
      computeOperationalHealth({
        deadlines,
        avgDocsPct: avgThermometer,
        criticalUrgenciesCount: dailySummary.criticalUrgenciesCount,
        pendingSignaturesCount: isAssistente ? 0 : contractSignatureOverview.metrics.pendentes,
        pendingDocsCount: pendingDocsReview.length,
        referenceDate: nowDate,
      }),
    [
      deadlines,
      avgThermometer,
      dailySummary.criticalUrgenciesCount,
      isAssistente,
      contractSignatureOverview.metrics.pendentes,
      pendingDocsReview.length,
      nowDate,
    ],
  );

  const handleCopyDailyBriefing = async () => {
    const text = buildDailyExecutiveBriefingText({
      brandName: brandName || empresa.nome_empresa,
      dateLabel: executiveDateLabel,
      role,
      activeCasesCount: activeCases.length,
      activeClientsCount: activeClients.length,
      avgDocsPct: avgThermometer,
      urgencias,
      openTasksCount: dailySummary.openTasksCount,
      pendingDocsCount: pendingDocsReview.length,
      unreadChatCount: unreadChatTotal,
      pendingSignaturesCount: contractSignatureOverview.metrics.pendentes,
      receitaBrl: isAssistente ? undefined : receitaTotalBrl,
      inadimplenciaBrl: isAssistente ? undefined : inadimplenciaBrl,
      health: operationalHealth,
    });
    try {
      await navigator.clipboard.writeText(text);
      setBriefingCopied(true);
      setTimeout(() => setBriefingCopied(false), 2200);
    } catch {
      // Fallback para ambientes sem clipboard API
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setBriefingCopied(true);
      setTimeout(() => setBriefingCopied(false), 2200);
    }
  };

  const handleExportDailyCsv = () => {
    const csv = buildDailyUrgenciesCsv(urgencias, tasks);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `prioridades-operacionais-${todayIso}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  const handleNotifyUrgency = async (u: (typeof urgencias)[number]) => {
    const text = `Olá${u.clientNome ? `, ${u.clientNome}` : ''}! Alerta operacional D&M Integra Chile: ${u.titulo} — ${u.detalhe} (Data ref.: ${u.dataReferenciaBR}).`;
    if (u.clientWhatsapp) {
      openExternalSafe(buildWhatsAppUrl(u.clientWhatsapp, text));
    }
    await onLogWhatsApp(u.clientId, u.caseId, `Alerta WhatsApp: ${u.categoria}`, text);
  };

  const handleQuickToggleTask = async (task: Task) => {
    if (!onToggleTask || busyTaskId) return;
    setBusyTaskId(task.id);
    try {
      await onToggleTask(task);
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleRecommendedClick = () => {
    const action = dailySummary.recommendedAction;
    if (action.target === 'hoje') {
      if (dailySummary.criticalUrgenciesCount > 0) {
        setWorkTab('hoje');
        setUrgencyFilter('Critica');
      } else if (dailySummary.unreadChatsCount > 0) {
        setWorkTab('chat');
      }
      return;
    }
    onNavigateSection?.(action.target);
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho executivo com saudação, pulso SLA e exportação rápida */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
            <span className="font-semibold text-[#8C6D14] dark:text-[#E5C76B]">{executiveDateLabel}</span>
            <span aria-hidden="true" className="text-[#C5BCB0] dark:text-[#2A4666]">·</span>
            <span
              className={`inline-flex items-center gap-1.5 font-semibold tabular-nums ${
                operationalHealth.status === 'critico'
                  ? 'text-[#C82333] dark:text-red-400'
                  : operationalHealth.status === 'atencao'
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-[#1E7E34] dark:text-emerald-400'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {operationalHealth.label}
            </span>
            <span aria-hidden="true" className="text-[#C5BCB0] dark:text-[#2A4666] hidden sm:inline">·</span>
            <span className="text-[#4A5A6D] dark:text-slate-400 tabular-nums hidden sm:inline">
              {operationalHealth.summaryLine}
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-[#0B1F33] dark:text-slate-100 leading-tight">
            {executiveGreeting}
          </h1>
          <p className="text-sm text-[#4A5A6D] dark:text-slate-400 leading-snug">
            <strong className="font-semibold text-[#0B1F33] dark:text-slate-200">{dailySummary.recommendedAction.label}:</strong>{' '}
            {dailySummary.recommendedAction.detail}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
          <button
            type="button"
            onClick={() => void handleCopyDailyBriefing()}
            title="Copiar resumo operacional do dia para WhatsApp ou relatório"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#142034] whitespace-nowrap shrink-0 transition-colors"
          >
            {briefingCopied ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#1E7E34] dark:text-emerald-400" />
                <span>Resumo copiado</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C77B]" />
                <span>Copiar Resumo</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleRecommendedClick}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-opacity hover:opacity-95 shadow-[0_2px_8px_rgba(11,31,51,0.16)]"
            style={{
              backgroundColor:
                dailySummary.recommendedAction.tone === 'critical'
                  ? '#C82333'
                  : 'var(--color-primary)',
            }}
          >
            <span>Iniciar prioridade</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Monitor Automático de Prazos Críticos & Renovações de Vistos */}
      {staffDeadlineSummary && staffNotifPrefs && onOpenDeadlineNotifications && (
        <StaffDeadlineAlertsBanner
          summary={staffDeadlineSummary}
          unreadCount={staffUnreadDeadlineCount}
          prefs={staffNotifPrefs}
          onOpenCenter={onOpenDeadlineNotifications}
        />
      )}

      {/* Mapa Prático do Fluxo Operacional (Etapas 1 → 6 em 1 clique) */}
      {stageCadence && stageCadence.stages.length > 0 && (
        <section
          aria-label="Fluxo de trabalho da consultoria por etapas"
          data-testid="dashboard-workflow-pipeline"
          className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl overflow-hidden"
        >
          <div className="px-4 py-2.5 border-b border-slate-100 dark:border-[#1E2E47] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Fluxo de Trabalho da Consultoria
              </h2>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:inline">
                · Clique em qualquer etapa para atuar direto nela
              </span>
            </div>
            {stageCadence.priorityStage && onSelectWorkflowStage && (
              <button
                type="button"
                onClick={() => onSelectWorkflowStage(stageCadence.priorityStage!.stage)}
                className="text-xs font-semibold text-[#0F3D91] dark:text-[#E5C77B] hover:underline whitespace-nowrap shrink-0"
              >
                Foco sugerido: {stageCadence.priorityStage.displayStep}. {stageCadence.priorityStage.stage.shortLabel} →
              </button>
            )}
          </div>
          <div
            className={`grid grid-cols-2 sm:grid-cols-3 ${
              stageCadence.stages.length >= 6 ? 'xl:grid-cols-6' : 'xl:grid-cols-5'
            } divide-y sm:divide-y-0 sm:divide-x divide-slate-100 dark:divide-[#1E2E47]`}
          >
            {stageCadence.stages.map((item) => {
              const toneClass =
                item.tone === 'critical'
                  ? 'text-[#C82333] dark:text-red-400'
                  : item.tone === 'warning'
                    ? 'text-amber-700 dark:text-amber-400'
                    : item.tone === 'ok'
                      ? 'text-[#1E7E34] dark:text-emerald-400'
                      : 'text-slate-500 dark:text-slate-400';
              return (
                <button
                  key={item.stage.id}
                  type="button"
                  onClick={() => onSelectWorkflowStage?.(item.stage)}
                  className="p-3.5 text-left hover:bg-slate-50/90 dark:hover:bg-[#111C30] transition-colors flex flex-col justify-between gap-2 min-w-0"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      <span className="font-mono text-[11px] text-[#8C6D14] dark:text-[#E5C77B] mr-1 tabular-nums">
                        {item.displayStep}.
                      </span>
                      {item.stage.shortLabel}
                    </span>
                    <span className={`font-mono text-base font-bold tabular-nums shrink-0 ${toneClass}`}>
                      {item.volumeCount}
                    </span>
                  </div>
                  <p className={`text-[11px] leading-snug truncate ${toneClass}`}>
                    {item.statusSummary}
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 4 Indicadores Principais (Superfície executiva unificada, 1px hairline, tabular-nums) */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-3.5">
        <button
          type="button"
          onClick={() => onNavigateSection?.('casos')}
          className="min-w-0 text-left bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl p-3 sm:p-4 hover:border-[#C9A86A]/75 hover:shadow-[0_4px_14px_rgba(11,31,51,0.06)] transition-all duration-150"
        >
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 truncate">Processos ativos</p>
            <Briefcase className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA] shrink-0" />
          </div>
          <p className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white mt-1.5 tabular-nums">
            {activeCases.length}
          </p>
          <div className="mt-2 h-1.5 rounded-full bg-slate-100 dark:bg-[#162238] overflow-hidden">
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${Math.min(100, Math.max(4, avgThermometer))}%`, backgroundColor: 'var(--color-primary)' }}
            />
          </div>
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-1.5 sm:mt-2 tabular-nums leading-snug truncate">
            {activeClients.length} {activeClients.length === 1 ? 'cliente' : 'clientes'} · Docs {avgThermometer}%
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setWorkTab('hoje');
            setUrgencyFilter('todas');
          }}
          className="min-w-0 text-left bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl p-3 sm:p-4 hover:border-[#C9A86A]/75 hover:shadow-[0_4px_14px_rgba(11,31,51,0.06)] transition-all duration-150"
        >
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 truncate">Urgências &amp; Prazos</p>
            <AlertTriangle
              className={`w-4 h-4 shrink-0 ${
                urgencias.length > 0
                  ? 'text-[#C82333] dark:text-red-400'
                  : 'text-[#1E7E34] dark:text-emerald-400'
              }`}
            />
          </div>
          <p
            className={`text-xl sm:text-2xl font-bold tracking-tight mt-1.5 tabular-nums ${
              urgencias.length > 0
                ? 'text-[#C82333] dark:text-red-400'
                : 'text-[#1E7E34] dark:text-emerald-400'
            }`}
          >
            {urgencias.length}
          </p>
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-2 tabular-nums leading-snug truncate">
            {dailySummary.criticalUrgenciesCount} {dailySummary.criticalUrgenciesCount === 1 ? 'crítica' : 'críticas'} · SLA {operationalHealth.slaCompliancePct}%
          </p>
        </button>

        <button
          type="button"
          onClick={() => setWorkTab('documentos')}
          className="min-w-0 text-left bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl p-3 sm:p-4 hover:border-[#C9A86A]/75 hover:shadow-[0_4px_14px_rgba(11,31,51,0.06)] transition-all duration-150"
        >
          <div className="flex items-center justify-between gap-1.5">
            <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 truncate">Docs para conferir</p>
            <ClipboardCheck className="w-4 h-4 text-[#8C6D14] dark:text-[#E5C77B] shrink-0" />
          </div>
          <p className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white mt-1.5 tabular-nums">
            {pendingDocsReview.length}
          </p>
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-2 tabular-nums leading-snug truncate">
            {dailySummary.newLeadsCount} {dailySummary.newLeadsCount === 1 ? 'lead' : 'leads'} · {unreadChatTotal} {unreadChatTotal === 1 ? 'chat' : 'chats'}
          </p>
        </button>

        {!isAssistente ? (
          <button
            type="button"
            onClick={() => onNavigateSection?.('financeiro')}
            className="min-w-0 text-left bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl p-3 sm:p-4 hover:border-[#C9A86A]/75 hover:shadow-[0_4px_14px_rgba(11,31,51,0.06)] transition-all duration-150"
          >
            <div className="flex items-center justify-between gap-1.5">
              <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 truncate">Recebido (BRL)</p>
              <ShieldCheck className="w-4 h-4 text-[#1E7E34] dark:text-emerald-400 shrink-0" />
            </div>
            <p className="text-lg sm:text-2xl font-bold font-mono tracking-tight text-[#1E7E34] dark:text-emerald-400 mt-1.5 tabular-nums truncate">
              {formatCurrency(receitaTotalBrl, 'BRL')}
            </p>
            <p className="text-[11px] sm:text-xs text-[#C82333] dark:text-red-400 mt-2 tabular-nums leading-snug truncate">
              Em atraso: {formatCurrency(inadimplenciaBrl, 'BRL')}
            </p>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onNavigateSection?.('agenda')}
            className="min-w-0 text-left bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl p-4 hover:border-[#C9A86A]/75 hover:shadow-[0_4px_14px_rgba(11,31,51,0.06)] transition-all duration-150"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Agenda de hoje</p>
              <Calendar className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA] shrink-0" />
            </div>
            <p className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white mt-1.5 tabular-nums">
              {appointmentsToday.length}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2.5 tabular-nums leading-snug">
              {dailySummary.openTasksCount} tarefa(s) em aberto
            </p>
          </button>
        )}
      </div>

      {/* Faixa Única e Compacta de Avisos & Sinais (substitui 4 banners/atalhos empilhados) */}
      {(() => {
        const signals = buildConsolidatedDashboardSignals({
          isAssistente,
          onlineInClientPortalCount: livePresenceSummary?.onlineInClientPortalCount || 0,
          onlineNowCount: livePresenceSummary?.onlineNowCount || 0,
          pendingSignaturesCount: contractSignatureOverview.metrics.pendentes,
          legalPendingCount: legalPending.totalAttention,
          readyToFileCount: operationalRadar.readyToFileCases.length,
          firstReadyCaseId: operationalRadar.readyToFileCases[0]?.id,
          stalledCasesCount: operationalRadar.stalledCases.length,
          firstStalledCaseId: operationalRadar.stalledCases[0]?.id,
          unreadChatCount: 0,
          pendingPartnerProposalsCount,
          newLeadsCount: 0,
        });

        if (signals.length === 0) return null;

        const handleSignalAction = (sig: (typeof signals)[number]) => {
          if (sig.targetType === 'presence' && onOpenPresenceMonitor) {
            onOpenPresenceMonitor();
          } else if (sig.targetType === 'workTab' && sig.targetWorkTab) {
            setWorkTab(sig.targetWorkTab);
          } else if (sig.targetType === 'case' && sig.targetCaseId) {
            if (onQuickInspectCase) onQuickInspectCase(sig.targetCaseId);
            else onOpenCase(sig.targetCaseId);
          } else if (sig.targetType === 'section' && sig.targetSection && onNavigateSection) {
            onNavigateSection(sig.targetSection);
          }
        };

        const leadSignal = signals[0];
        const toneDotClass = (tone: (typeof signals)[number]['tone']) =>
          tone === 'positive'
            ? 'bg-emerald-500'
            : tone === 'warning'
              ? 'bg-amber-500'
              : tone === 'critical'
                ? 'bg-[#C82333]'
                : 'bg-[#0F3D91] dark:bg-[#60A5FA]';

        return (
          <section
            aria-label="Avisos operacionais consolidados"
            data-testid="dashboard-consolidated-signals"
            className="rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] overflow-hidden"
          >
            <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <Radio className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA] shrink-0" />
                <span className={`h-2 w-2 rounded-full shrink-0 ${toneDotClass(leadSignal.tone)}`} aria-hidden="true" />
                <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                  {leadSignal.label}
                </p>
                {signals.length > 1 && (
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                    +{signals.length - 1} outro(s) aviso(s)
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleSignalAction(leadSignal)}
                  className="text-xs font-semibold text-[#0F3D91] dark:text-[#E5C77B] hover:underline whitespace-nowrap"
                >
                  {leadSignal.ctaLabel} →
                </button>
                {signals.length > 1 && (
                  <button
                    type="button"
                    aria-expanded={signalsExpanded}
                    onClick={() => setSignalsExpanded((v) => !v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-[#1E2E47] bg-slate-50 dark:bg-[#111C30] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#16243A] whitespace-nowrap"
                  >
                    <span>{signalsExpanded ? 'Ocultar' : `Ver todos (${signals.length})`}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${signalsExpanded ? 'rotate-180' : ''}`}
                    />
                  </button>
                )}
              </div>
            </div>

            {signalsExpanded && signals.length > 1 && (
              <div className="border-t border-slate-100 dark:border-[#1E2E47] divide-y divide-slate-100 dark:divide-[#1E2E47] bg-slate-50/50 dark:bg-[#0A111D]/60">
                {signals.map((sig) => (
                  <div
                    key={sig.id}
                    className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`h-2 w-2 rounded-full shrink-0 ${toneDotClass(sig.tone)}`} aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">{sig.label}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{sig.detail}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSignalAction(sig)}
                      className="text-xs font-semibold text-[#0F3D91] dark:text-[#E5C77B] hover:underline whitespace-nowrap shrink-0"
                    >
                      {sig.ctaLabel} →
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      })()}

      {/* Esteira de Trâmite Rápido — Próxima Ação Cadenciada por Processo */}
      {fastTrackQueue.counts.total > 0 && (
        <section
          aria-label="Esteira de trâmite rápido"
          data-testid="dashboard-fast-track-queue"
          className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl overflow-hidden"
        >
          <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-[#1E2E47] bg-slate-50/50 dark:bg-[#0A111D]/50 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-2">
                <Rocket className="w-4 h-4 text-[#0F3D91] dark:text-[#E5C77B] shrink-0" aria-hidden="true" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Esteira de Trâmite Rápido
                </h2>
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {fastTrackQueue.counts.total} {fastTrackQueue.counts.total === 1 ? 'processo ativo' : 'processos ativos'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Cada processo já mostra o próximo passo exato — confira documentos, responda o portal ou avance de etapa em 1 clique.
              </p>
            </div>

            <div
              role="group"
              aria-label="Filtrar esteira de trâmite"
              className="flex flex-wrap items-center gap-1.5 shrink-0"
            >
              {(
                [
                  { id: 'todos', label: 'Todos', count: fastTrackQueue.counts.total },
                  { id: 'critico', label: 'Críticos', count: fastTrackQueue.counts.criticos },
                  { id: 'conferencia', label: 'Conferir Docs/Chat', count: fastTrackQueue.counts.conferencia },
                  { id: 'pronto_avancar', label: 'Prontos p/ Avançar', count: fastTrackQueue.counts.prontosParaAvancar },
                ] as const
              ).map((flt) => {
                const active = fastTrackFilter === flt.id;
                return (
                  <button
                    key={flt.id}
                    type="button"
                    data-testid={`fast-track-filter-${flt.id}`}
                    onClick={() => setFastTrackFilter(flt.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors tabular-nums ${
                      active
                        ? 'bg-[#0B1F33] dark:bg-[#E5C77B] text-white dark:text-[#070E1C]'
                        : 'bg-white dark:bg-[#111C30] border border-slate-200 dark:border-[#24324A] text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-500'
                    }`}
                  >
                    {flt.label} ({flt.count})
                  </button>
                );
              })}
            </div>
          </div>

          {visibleFastTrackItems.length === 0 ? (
            <div className="px-5 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
              Nenhum processo neste filtro no momento. Selecione &ldquo;Todos&rdquo; para ver toda a esteira ativa.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-[#1E2E47]">
              {visibleFastTrackItems.map((item) => {
                const isBusy = advancingCaseId === item.caseId;
                const statusLabel =
                  item.category === 'critico'
                    ? 'Atenção imediata'
                    : item.category === 'conferencia'
                      ? 'Conferência / Retorno'
                      : item.category === 'pronto_avancar'
                        ? 'Pronto para avançar'
                        : 'Em andamento';
                const statusToneClass =
                  item.category === 'critico'
                    ? 'text-[#C82333] dark:text-red-400'
                    : item.category === 'conferencia'
                      ? 'text-amber-700 dark:text-[#E5C77B]'
                      : item.category === 'pronto_avancar'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-[#0F3D91] dark:text-[#60A5FA]';

                const handlePrimaryAction = () => {
                  if (item.nextActionTarget === 'documentos' && onOpenChecklist) {
                    onOpenChecklist(item.caseId);
                  } else if (item.nextActionTarget === 'comunicacao') {
                    onOpenCase(item.caseId, 'comunicacao');
                  } else if (onQuickInspectCase) {
                    onQuickInspectCase(item.caseId);
                  } else {
                    onOpenCase(item.caseId, 'resumo');
                  }
                };

                return (
                  <div
                    key={item.caseId}
                    data-testid={`fast-track-row-${item.caseId}`}
                    className="px-4 sm:px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-[#111C30]/60 transition-colors"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                        <span className="font-bold text-slate-900 dark:text-white truncate">
                          {item.clientName}
                        </span>
                        <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                        <span className="text-slate-600 dark:text-slate-300 truncate">
                          {item.caseTitle}
                        </span>
                        <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                        <span className={`font-semibold ${statusToneClass}`}>
                          {statusLabel}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          Etapa {item.etapaPipeline}/{PIPELINE_STAGES.length} · {item.phaseLabel}
                        </span>
                        <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          Travas: {item.completedGatesCount}/{item.totalGatesCount} ({item.readinessPct}%)
                        </span>
                        {item.pendingReviewDocs > 0 && (
                          <>
                            <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                            <span className="font-semibold text-amber-700 dark:text-[#E5C77B] tabular-nums">
                              {item.pendingReviewDocs} doc(s) p/ conferir
                            </span>
                          </>
                        )}
                        {item.unreadChatCount > 0 && (
                          <>
                            <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                            <span className="font-semibold text-[#0F3D91] dark:text-[#60A5FA] tabular-nums">
                              {item.unreadChatCount} msg(s) não lida(s)
                            </span>
                          </>
                        )}
                        {item.overdueDeadlines > 0 && (
                          <>
                            <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                            <span className="font-semibold text-[#C82333] dark:text-red-400 tabular-nums">
                              {item.overdueDeadlines} prazo(s) vencido(s)
                            </span>
                          </>
                        )}
                      </div>

                      <p className="text-xs text-slate-700 dark:text-slate-200 leading-snug">
                        <strong className="font-semibold">Próximo passo:</strong> {item.nextActionLabel} —{' '}
                        <span className="text-slate-500 dark:text-slate-400">{item.nextActionDescription}</span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {item.canQuickAdvance && item.nextSubStage !== null && onQuickAdvanceCase && (
                        <button
                          type="button"
                          disabled={isBusy}
                          data-testid={`fast-track-advance-${item.caseId}`}
                          onClick={async () => {
                            if (item.nextSubStage === null) return;
                            setAdvancingCaseId(item.caseId);
                            try {
                              await onQuickAdvanceCase(item.caseId, item.nextSubStage);
                            } finally {
                              setAdvancingCaseId(null);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold whitespace-nowrap transition-colors disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          {isBusy ? 'Avançando...' : `Avançar p/ Etapa ${item.nextSubStage}`}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handlePrimaryAction}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1F33] dark:bg-[#1E3A5F] hover:opacity-95 text-white text-xs font-semibold whitespace-nowrap transition-opacity"
                      >
                        <span>{item.nextActionLabel}</span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenCase(item.caseId, 'resumo')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#24324A] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#182742] whitespace-nowrap transition-colors"
                      >
                        Abrir ficha
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {fastTrackQueue.counts.total > 6 && onNavigateSection && (
            <div className="px-4 sm:px-5 py-2.5 border-t border-slate-100 dark:border-[#1E2E47] bg-slate-50/40 dark:bg-[#0A111D]/40 flex justify-end">
              <button
                type="button"
                onClick={() => onNavigateSection('casos')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F3D91] dark:text-[#E5C77B] hover:underline"
              >
                Ver todos os {fastTrackQueue.counts.total} processos na esteira completa
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </section>
      )}

      {/* Fila de Trabalho Unificada em 4 Abas Práticas — imediatamente visível acima da dobra */}
      <section className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-2 border-b border-slate-200 dark:border-[#1E2E47] bg-slate-50/40 dark:bg-[#0A111D]/40">
          <div
            role="tablist"
            aria-label="Fila de trabalho diária"
            className="flex items-center gap-1 overflow-x-auto"
          >
            {(
              [
                { id: 'hoje', label: 'Atenção Hoje', count: urgencias.length + dailySummary.openTasksCount },
                { id: 'documentos', label: 'Docs & Vencimentos', count: pendingDocsReview.length },
                { id: 'chat', label: 'Dúvidas do Portal', count: unreadChatTotal },
                { id: 'relatorio', label: 'Métricas & Gráficos', count: undefined },
              ] as const
            ).map((tab) => {
              const active = workTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setWorkTab(tab.id)}
                  className={`px-3.5 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                    active
                      ? 'border-[var(--color-primary)] text-[var(--color-primary)] dark:text-[#E5C77B] dark:border-[#E5C77B]'
                      : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                  {tab.count !== undefined && tab.count > 0 ? ` (${tab.count})` : ''}
                </button>
              );
            })}
          </div>

          {canToggleMine && (
            <div
              className="inline-flex items-center p-0.5 mb-1.5 bg-[#EFECE4] dark:bg-[#11263D] rounded-lg text-[11px] font-semibold shrink-0"
              role="group"
              aria-label="Escopo da fila operacional"
            >
              <button
                type="button"
                onClick={() => setScopeMode('all')}
                className={`px-2.5 py-1 rounded-md whitespace-nowrap tabular-nums transition-colors ${
                  effectiveScope === 'all'
                    ? 'bg-white dark:bg-[#0D1E31] text-[#0B1F33] dark:text-slate-100 shadow-xs'
                    : 'text-[#4A5A6D] dark:text-slate-400'
                }`}
              >
                Equipe ({allActiveCases.length})
              </button>
              <button
                type="button"
                onClick={() => setScopeMode('mine')}
                className={`px-2.5 py-1 rounded-md whitespace-nowrap tabular-nums transition-colors ${
                  effectiveScope === 'mine'
                    ? 'bg-white dark:bg-[#0D1E31] text-[#0B1F33] dark:text-slate-100 shadow-xs'
                    : 'text-[#4A5A6D] dark:text-slate-400'
                }`}
              >
                Meus ({myCaseIds.size})
              </button>
            </div>
          )}
        </div>

        <div className="p-5">
          {/* ABA 1: ATENÇÃO HOJE (Prioridades Unificadas + Urgências + Tarefas & Agenda) */}
          {workTab === 'hoje' && (
            <div className="space-y-5">
              {/* Lista Única de Prioridades Imediatas (substitui múltiplos cards empilhados) */}
              {dailyFocusItems.length > 0 && (
                <div
                  data-testid="dashboard-unified-focus"
                  className="border-b border-slate-200 dark:border-[#1E2E47] pb-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <Rocket className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C77B]" />
                      O que resolver primeiro ({dailyFocusItems.length})
                    </h3>
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-[#1E2E47]">
                    {dailyFocusItems.map((item) => {
                      const topCriticalUrgency =
                        item.id === 'focus_critical_urgencies'
                          ? urgencias.find((u) => u.severidade === 'Critica' && Boolean(u.clientWhatsapp))
                          : undefined;
                      const isFocusBusy = busyFocusId === item.id;

                      return (
                        <div
                          key={item.id}
                          className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                              <span
                                className={`mr-1.5 font-semibold ${
                                  item.priority === 'critica'
                                    ? 'text-[#C82333] dark:text-rose-400'
                                    : item.priority === 'alta'
                                      ? 'text-amber-700 dark:text-amber-400'
                                      : 'text-[#0F3D91] dark:text-[#60A5FA]'
                                }`}
                              >
                                {item.priority === 'critica'
                                  ? 'Urgente ·'
                                  : item.priority === 'alta'
                                    ? 'Prioridade ·'
                                    : 'Próximo ·'}
                              </span>
                              {item.title}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{item.detail}</p>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 shrink-0 self-start sm:self-center">
                            {topCriticalUrgency && (
                              <button
                                type="button"
                                disabled={isFocusBusy}
                                data-testid="daily-focus-notify-first-btn"
                                onClick={async () => {
                                  setBusyFocusId(item.id);
                                  try {
                                    await handleNotifyUrgency(topCriticalUrgency);
                                  } finally {
                                    setBusyFocusId(null);
                                  }
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/35 text-xs font-semibold text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100/80 dark:hover:bg-emerald-900/40 whitespace-nowrap disabled:opacity-50 transition-colors"
                              >
                                <MessageCircle className="w-3 h-3" />
                                {isFocusBusy ? 'Abrindo...' : 'Avisar 1º'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                if (item.targetType === 'workTab' && item.targetWorkTab) {
                                  setWorkTab(item.targetWorkTab);
                                  if (item.id === 'focus_critical_urgencies') {
                                    setUrgencyFilter('Critica');
                                  }
                                } else if (item.targetType === 'case' && item.targetCaseId) {
                                  onOpenCase(item.targetCaseId, 'resumo');
                                } else if (item.targetType === 'section' && item.targetSection) {
                                  onNavigateSection?.(item.targetSection);
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#24324A] bg-white dark:bg-[#111C30] text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-[#0F3D91] dark:hover:border-[#E5C77B] whitespace-nowrap transition-colors"
                            >
                              {item.ctaLabel}
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Filtro rápido de busca na fila diária */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C76B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={queueSearch}
                    onChange={(e) => setQueueSearch(e.target.value)}
                    placeholder="Filtrar urgências e tarefas por cliente, visto ou prazo..."
                    aria-label="Filtrar fila de atenção hoje"
                    className="w-full pl-8 pr-8 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] bg-[#FAF9F6] dark:bg-[#11263D] text-xs text-[#0B1F33] dark:text-slate-100 placeholder:text-[#4A5A6D] dark:placeholder:text-slate-400 focus:outline-none focus:border-[#C8A236]"
                  />
                  {queueSearch && (
                    <button
                      type="button"
                      onClick={() => setQueueSearch('')}
                      aria-label="Limpar busca da fila diária"
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-[#4A5A6D] hover:text-[#0B1F33] dark:text-slate-400 dark:hover:text-slate-100"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="inline-flex items-center p-0.5 bg-[#EFECE4] dark:bg-[#11263D] rounded-lg text-[11px] font-semibold w-fit">
                  {(
                    [
                      { id: 'todas', label: `Todas (${urgencias.length})` },
                      { id: 'Critica', label: `Críticas (${urgencias.filter((u) => u.severidade === 'Critica').length})` },
                      { id: 'Alta', label: `Altas (${urgencias.filter((u) => u.severidade === 'Alta').length})` },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setUrgencyFilter(opt.id)}
                      className={`px-2.5 py-1 rounded-md whitespace-nowrap tabular-nums transition-colors ${
                        urgencyFilter === opt.id
                          ? 'bg-white dark:bg-[#0D1E31] text-[#0B1F33] dark:text-slate-100 shadow-xs'
                          : 'text-[#4A5A6D] dark:text-slate-400'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-3">
                <h3 className="text-sm font-bold text-[#0B1F33] dark:text-slate-100 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-[#C82333] dark:text-red-400" />
                  Urgências e Prazos Críticos ({filteredUrgencias.length})
                </h3>

                {filteredUrgencias.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#DDD6C7] dark:border-[#1C324B] bg-[#FAF9F6]/70 dark:bg-[#11263D]/40 p-5 text-center space-y-2.5">
                    <p className="text-xs font-medium text-[#4A5A6D] dark:text-slate-300">
                      {queueSearch || urgencyFilter !== 'todas'
                        ? 'Nenhuma urgência encontrada para os filtros aplicados.'
                        : 'Nenhuma urgência pendente no momento. Prazos sob controle.'}
                    </p>
                    <div className="flex flex-wrap justify-center gap-2">
                      {(queueSearch || urgencyFilter !== 'todas') ? (
                        <button
                          type="button"
                          onClick={() => {
                            setQueueSearch('');
                            setUrgencyFilter('todas');
                          }}
                          className="px-3 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] bg-white dark:bg-[#0D1E31] text-xs font-semibold text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#142942]"
                        >
                          Limpar filtros
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onNavigateSection?.('casos')}
                          className="px-3 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] bg-white dark:bg-[#0D1E31] text-xs font-semibold text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#142942]"
                        >
                          Ver Processos Ativos →
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="divide-y divide-[#F1EDE4] dark:divide-[#1C324B]">
                    {filteredUrgencias.map((u) => (
                      <div key={u.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p
                            className="text-[11px] font-semibold tabular-nums"
                            style={{ color: u.severidade === 'Critica' ? '#C82333' : '#B45309' }}
                          >
                            {u.categoria} · {u.severidade} · Ref.: {u.dataReferenciaBR}
                          </p>
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5">{u.titulo}</p>
                          <p className="text-xs text-slate-600 dark:text-slate-400">
                            {u.clientNome ? `${u.clientNome} — ` : ''}
                            {u.detalhe}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {u.caseId && onQuickInspectCase && (
                            <button
                              type="button"
                              onClick={() => onQuickInspectCase(u.caseId!)}
                              title="Inspecionar e editar rapidamente na gaveta lateral"
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] bg-[#FAF9F6] dark:bg-[#11263D] text-xs font-semibold text-[#0B1F33] dark:text-slate-200 hover:bg-white dark:hover:bg-[#16304C] whitespace-nowrap"
                            >
                              <PanelRightOpen className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
                              Ver rápido
                            </button>
                          )}
                          {u.caseId && (
                            <button
                              type="button"
                              onClick={() => onOpenCase(u.caseId!)}
                              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                            >
                              Ficha
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleNotifyUrgency(u)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#1E7E34] hover:opacity-95 whitespace-nowrap"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            WhatsApp
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-5 lg:border-l lg:border-slate-100 dark:lg:border-slate-800 lg:pl-6">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <CheckSquare className="w-4 h-4 text-[var(--color-primary)]" />
                      Próximas Tarefas ({dailySummary.openTasksCount})
                    </h3>
                    <button
                      type="button"
                      onClick={() => onNavigateSection?.('agenda')}
                      className="text-xs font-semibold text-[var(--color-primary)] dark:text-sky-400 hover:underline whitespace-nowrap"
                    >
                      Abrir Agenda
                    </button>
                  </div>
                  {pendingTasksToday.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-[#DDD6C7] dark:border-[#1C324B] p-3.5 text-center space-y-2">
                      <p className="text-xs text-[#4A5A6D] dark:text-slate-400">
                        {queueSearch ? 'Nenhuma tarefa compatível com a busca.' : 'Nenhuma tarefa em aberto.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => onNavigateSection?.('agenda')}
                        className="text-xs font-semibold text-[var(--color-primary)] dark:text-[#E5C76B] hover:underline"
                      >
                        + Nova tarefa na Agenda
                      </button>
                    </div>
                  ) : (
                    <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                      {pendingTasksToday.map((t) => (
                        <li key={t.id} className="py-2 flex items-center justify-between gap-2">
                          <div className="flex items-start gap-2 min-w-0">
                            {onToggleTask && (
                              <button
                                type="button"
                                disabled={busyTaskId === t.id}
                                onClick={() => void handleQuickToggleTask(t)}
                                aria-label={`Concluir tarefa ${t.titulo}`}
                                title="Marcar como concluída"
                                className="mt-0.5 text-slate-400 hover:text-[#1E7E34] shrink-0 disabled:opacity-50"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                              </button>
                            )}
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 dark:text-slate-100 leading-snug break-words" title={t.titulo}>{t.titulo}</p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                                {t.prioridade}
                                {t.prazo ? ` · Até ${formatDateBR(t.prazo)}` : ''}
                              </p>
                            </div>
                          </div>
                          {t.caseId && (
                            <button
                              type="button"
                              onClick={() => onOpenCase(t.caseId!)}
                              className="text-[11px] font-semibold text-[var(--color-primary)] dark:text-sky-400 hover:underline shrink-0"
                            >
                              Caso
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-[var(--color-primary)]" />
                    Reuniões Hoje ({appointmentsToday.length})
                  </h3>
                  {appointmentsToday.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-[#DDD6C7] dark:border-[#1C324B] p-3.5 text-center space-y-2">
                      <p className="text-xs text-[#4A5A6D] dark:text-slate-400">
                        Sem reuniões agendadas para {formatDateBR(todayIso)}.
                      </p>
                      <button
                        type="button"
                        onClick={() => onNavigateSection?.('agenda')}
                        className="text-xs font-semibold text-[var(--color-primary)] dark:text-[#E5C76B] hover:underline"
                      >
                        Agendar reunião
                      </button>
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#F1EDE4] dark:divide-[#1C324B] text-xs">
                      {appointmentsToday.map((a) => (
                        <li key={a.id} className="py-2 flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-[#0B1F33] dark:text-slate-100 leading-snug break-words" title={a.titulo}>{a.titulo}</p>
                            <p className="text-[11px] text-[#4A5A6D] dark:text-slate-400 tabular-nums mt-0.5">
                              {a.dataHoraInicio.slice(11, 16) || formatDateBR(a.dataHoraInicio)} · {a.tipo}
                            </p>
                          </div>
                          {a.caseId && (
                            <button
                              type="button"
                              onClick={() => onOpenCase(a.caseId!)}
                              className="text-[11px] font-semibold text-[var(--color-primary)] dark:text-[#E5C76B] hover:underline shrink-0"
                            >
                              Abrir
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
              </div>
            </div>
          )}

          {/* ABA 2: DOCS PARA CONFERIR + VENCIMENTOS < 30 DIAS */}
          {workTab === 'documentos' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-3 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#0B1F33] dark:text-slate-100 flex items-center gap-2">
                      <FileWarning className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                      Documentos Enviados Aguardando Conferência ({filteredPendingDocsReview.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() => onNavigateSection?.('checklist')}
                      className="text-xs font-semibold text-[var(--color-primary)] dark:text-[#E5C76B] hover:underline whitespace-nowrap"
                    >
                      Ir para Checklist →
                    </button>
                  </div>

                  {pendingDocsReview.length > 0 && (
                    <div className="relative max-w-md">
                      <Search className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C76B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={docSearch}
                        onChange={(e) => setDocSearch(e.target.value)}
                        placeholder="Filtrar por nome do documento ou pessoa..."
                        aria-label="Filtrar documentos pendentes"
                        className="w-full pl-8 pr-8 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] bg-[#FAF9F6] dark:bg-[#11263D] text-xs text-[#0B1F33] dark:text-slate-100 placeholder:text-[#4A5A6D] dark:placeholder:text-slate-400 focus:outline-none focus:border-[#C8A236]"
                      />
                      {docSearch && (
                        <button
                          type="button"
                          onClick={() => setDocSearch('')}
                          aria-label="Limpar busca de documentos"
                          className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-[#4A5A6D] hover:text-[#0B1F33] dark:text-slate-400 dark:hover:text-slate-100"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}

                  {filteredPendingDocsReview.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#DDD6C7] dark:border-[#1C324B] bg-[#FAF9F6]/70 dark:bg-[#11263D]/40 p-5 text-center space-y-2.5">
                      <p className="text-xs text-[#4A5A6D] dark:text-slate-300">
                        {docSearch
                          ? 'Nenhum documento compatível com o filtro informado.'
                          : 'Nenhum documento enviado aguardando triagem agora.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => (docSearch ? setDocSearch('') : onNavigateSection?.('checklist'))}
                        className="px-3 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] bg-white dark:bg-[#0D1E31] text-xs font-semibold text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#142942]"
                      >
                        {docSearch ? 'Limpar filtro' : 'Abrir Checklist de Documentos'}
                      </button>
                    </div>
                  ) : (
                    <div className="divide-y divide-[#F1EDE4] dark:divide-[#1C324B] text-xs">
                      {filteredPendingDocsReview.slice(0, 12).map((d) => (
                        <div key={d.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                          <div className="min-w-0">
                            <p className="font-semibold text-[#0B1F33] dark:text-slate-100 leading-snug break-words">{d.nomeDocumento}</p>
                            <p className="text-[11px] text-[#4A5A6D] dark:text-slate-400 mt-0.5">
                              {d.pessoa} · {d.status}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onOpenCase(d.caseId)}
                            className="px-3 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] text-xs font-semibold text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#142942] shrink-0 self-start sm:self-center"
                          >
                            Conferir
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-2.5 lg:border-l lg:border-slate-100 dark:lg:border-slate-800 lg:pl-6 min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Reprovações Frequentes
                  </h3>
                  {topReprovados.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">Nenhuma reprovação registrada.</p>
                  ) : (
                    <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                      {topReprovados.map(([nome, qtd]) => (
                        <li key={nome} className="py-2 flex items-start justify-between gap-2">
                          <span className="text-slate-700 dark:text-slate-300 leading-snug break-words">{nome}</span>
                          <span className="font-bold tabular-nums text-[#C82333] dark:text-red-400 shrink-0">{qtd}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                <PainelLembretesVencimento
                  docs={docs}
                  cases={cases}
                  clients={clients}
                  dependents={dependents}
                  visaRequirements={visaRequirements}
                  deadlines={deadlines}
                  communicationLogs={communicationLogs}
                  brandName={brandName}
                  onOpenCase={(id) => onOpenCase(id)}
                  onOpenChecklist={(caseId) => {
                    if (onOpenChecklist) onOpenChecklist(caseId);
                    else onNavigateSection?.('checklist');
                  }}
                  onLogWhatsApp={onLogWhatsApp}
                  onEmailLogsCreated={onEmailLogsCreated}
                />
              </div>
            </div>
          )}

          {/* ABA 3: DÚVIDAS DO PORTAL (CHAT) */}
          {workTab === 'chat' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Conversas do Portal do Cliente
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Responda direto daqui usando templates rápidos (snippets) ou abra o processo completo
                  </p>
                </div>
                <span className="text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-300">
                  {unreadChatTotal > 0 ? `${unreadChatTotal} não lida(s)` : `${chatThreads.length} conversa(s)`}
                </span>
              </div>

              {inlineReplyFeedback && (
                <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between gap-2">
                  <span>{inlineReplyFeedback}</span>
                  <button
                    type="button"
                    onClick={() => setInlineReplyFeedback(null)}
                    aria-label="Fechar aviso"
                    className="text-emerald-700 dark:text-emerald-300"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {inlineReplyError && (
                <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/70 text-xs text-[#C82333] dark:text-red-300 flex items-center justify-between gap-2">
                  <span>{inlineReplyError}</span>
                  <button
                    type="button"
                    onClick={() => setInlineReplyError(null)}
                    aria-label="Fechar erro"
                    className="text-red-700 dark:text-red-300"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {chatThreads.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#DDD6C7] dark:border-[#1C324B] bg-[#FAF9F6]/70 dark:bg-[#11263D]/40 p-5 text-center space-y-2.5">
                  <p className="text-xs text-[#4A5A6D] dark:text-slate-300">
                    Nenhuma dúvida de documento enviada no chat do portal até o momento.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigateSection?.('clientes')}
                    className="px-3 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] bg-white dark:bg-[#0D1E31] text-xs font-semibold text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#142942]"
                  >
                    Ver Clientes &amp; Acessos do Portal
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {chatThreads.map((thread) => {
                    const isReplyingHere = replyingClientId === thread.clientId;
                    const linkedCase = cases.find((c) => c.id === thread.caseId);
                    const caseThreadLogs = communicationLogs.filter(
                      (l) => l.canal === 'Chat Portal' && l.caseId === thread.caseId,
                    );
                    const nextCaseDeadline = deadlines.find(
                      (dl) => dl.caseId === thread.caseId && !dl.concluido && dl.dataLimite,
                    );

                    return (
                      <div key={thread.clientId} className="py-3 space-y-2.5 text-xs">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-slate-900 dark:text-slate-100">{thread.clientName}</span>
                              <span className="text-slate-400">·</span>
                              <span className="text-slate-600 dark:text-slate-300 truncate">{thread.caseTitle}</span>
                              <span
                                className={`font-semibold tabular-nums ${
                                  thread.unreadCount > 0
                                    ? 'text-[#C82333] dark:text-red-400'
                                    : thread.awaitingReply
                                      ? 'text-amber-700 dark:text-amber-400'
                                      : 'text-[#1E7E34] dark:text-emerald-400'
                                }`}
                              >
                                {thread.unreadCount > 0
                                  ? `· ${thread.unreadCount} nova(s)`
                                  : thread.awaitingReply
                                    ? '· Aguardando resposta'
                                    : '· Respondido'}
                              </span>
                            </div>
                            {thread.lastMessage.documentNome && (
                              <p className="text-[11px] font-semibold text-[var(--color-primary)] dark:text-sky-400">
                                Doc: {thread.lastMessage.documentNome}
                              </p>
                            )}
                            <p className="text-slate-700 dark:text-slate-300 line-clamp-2">{thread.lastMessage.mensagem}</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                              {formatDateTimeBR(thread.lastMessage.createdAt)}
                            </p>
                          </div>
                          <div className="shrink-0 flex flex-wrap items-center gap-1.5">
                            {thread.caseId && userProfile && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (isReplyingHere) {
                                    setReplyingClientId(null);
                                  } else {
                                    setReplyingClientId(thread.clientId);
                                    setInlineReplyMsg('');
                                    setInlineReplyError(null);
                                  }
                                }}
                                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap transition-colors ${
                                  isReplyingHere
                                    ? 'border-[#0F3D91] dark:border-[#60A5FA] bg-[#0F3D91]/10 dark:bg-[#0F3D91]/25 text-[#0F3D91] dark:text-[#93C5FD]'
                                    : 'border-slate-300 dark:border-[#1C324B] bg-white dark:bg-[#0D1E31] text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#142942]'
                                }`}
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                {isReplyingHere ? 'Fechar resposta' : 'Responder aqui'}
                              </button>
                            )}
                            {thread.caseId ? (
                              <button
                                type="button"
                                onClick={() => onOpenCase(thread.caseId, 'comunicacao')}
                                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white whitespace-nowrap"
                                style={{ backgroundColor: 'var(--color-primary)' }}
                              >
                                Abrir no Caso
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onNavigateSection?.('clientes')}
                                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
                              >
                                Abrir Cliente
                              </button>
                            )}
                          </div>
                        </div>

                        {isReplyingHere && thread.caseId && userProfile && (
                          <form
                            onSubmit={async (e) => {
                              e.preventDefault();
                              if (!inlineReplyMsg.trim() || inlineReplySending) return;
                              setInlineReplySending(true);
                              setInlineReplyError(null);
                              setInlineReplyFeedback(null);
                              try {
                                await sendStaffDocumentChatReply({
                                  clientId: thread.clientId,
                                  caseId: thread.caseId,
                                  remetenteUid: userProfile.uid,
                                  autorNome: userProfile.nome || userProfile.email,
                                  mensagem: inlineReplyMsg.trim(),
                                  documentId: thread.lastMessage.documentId,
                                  documentNome: thread.lastMessage.documentNome,
                                  role,
                                  existingCaseChatLogs: caseThreadLogs,
                                  sendPushAlert: true,
                                });
                                setInlineReplyMsg('');
                                setReplyingClientId(null);
                                setInlineReplyFeedback(`Resposta enviada para ${thread.clientName} no Chat do Portal.`);
                                if (onRefresh) await onRefresh();
                              } catch (err) {
                                const translated = translateAppError(err, {
                                  source: 'painel-dashboard-chat',
                                  path: 'communicationLogs',
                                  operation: 'create',
                                });
                                setInlineReplyError(
                                  translated.actionHint
                                    ? `${translated.message} ${translated.actionHint}`
                                    : translated.message,
                                );
                              } finally {
                                setInlineReplySending(false);
                              }
                            }}
                            className="p-3 rounded-xl bg-slate-50 dark:bg-[#0A1726] border border-slate-200 dark:border-[#1C324B] space-y-2.5"
                          >
                            <ChatQuickSnippetsBar
                              compact
                              messageTemplates={messageTemplates}
                              currentMessage={inlineReplyMsg}
                              onChangeMessage={setInlineReplyMsg}
                              role={role}
                              actorUid={userProfile.uid}
                              contextVars={{
                                nomeCliente: thread.clientName,
                                subcategoriaVisto: linkedCase?.subcategoriaIa || linkedCase?.titulo || '',
                                documentoNome: thread.lastMessage.documentNome || '',
                                prazoData: nextCaseDeadline?.dataLimite
                                  ? formatDateBR(nextCaseDeadline.dataLimite)
                                  : '',
                              }}
                              onTemplatesChanged={onRefresh}
                            />
                            <textarea
                              required
                              rows={3}
                              value={inlineReplyMsg}
                              onChange={(e) => setInlineReplyMsg(e.target.value)}
                              placeholder={`Responder a ${thread.clientName} ou digite /atalho (ex.: /apostila, /sermig)...`}
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0D1E31] text-slate-900 dark:text-slate-100 text-xs placeholder:text-slate-400"
                            />
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                Envio direto com notificação no Portal do Cliente
                              </span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setReplyingClientId(null)}
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#24324A] text-xs font-semibold text-slate-700 dark:text-slate-300"
                                >
                                  Cancelar
                                </button>
                                <button
                                  type="submit"
                                  disabled={inlineReplySending || !inlineReplyMsg.trim()}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white disabled:opacity-50"
                                  style={{ backgroundColor: 'var(--color-primary)' }}
                                >
                                  <Send className="w-3.5 h-3.5" />
                                  {inlineReplySending ? 'Enviando...' : 'Enviar resposta'}
                                </button>
                              </div>
                            </div>
                          </form>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ABA 4: MÉTRICAS, FUNIL DE CONVERSÃO & PROGRESSO DE TAREFAS */}
          {workTab === 'relatorio' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E5DFD2] dark:border-[#1C324B]">
                <div>
                  <h3 className="text-sm font-bold text-[#0B1F33] dark:text-slate-100">
                    Desempenho Comercial &amp; Operacional
                  </h3>
                  <p className="text-xs text-[#4A5A6D] dark:text-slate-400">
                    O filtro de origem abaixo atualiza todos os gráficos de leads e conversão desta aba.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportDailyCsv}
                    title="Baixar lista de urgências e tarefas em aberto em CSV"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] bg-white dark:bg-[#0D1E31] text-xs font-semibold text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#142942] whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                    Exportar CSV
                  </button>
                  <select
                    value={filterOrigem}
                    onChange={(e) => setFilterOrigem(e.target.value)}
                    aria-label="Filtrar métricas por origem de leads"
                    className="px-3 py-2 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] bg-[#FAF9F6] dark:bg-[#11263D] text-xs font-medium text-[#0B1F33] dark:text-slate-200"
                  >
                    <option value="Todas">Origem dos leads: Todas</option>
                    <option value="Site">Site</option>
                    <option value="Instagram">Instagram</option>
                    <option value="Indicação">Indicação</option>
                    <option value="Parceiro">Parceiro</option>
                    <option value="Outro">Outro</option>
                  </select>
                </div>
              </div>

              <Suspense fallback={<ChartSkeletonFallback />}>
                <PainelAnalyticsRecharts
                  leads={filteredLeads}
                  clients={clients}
                  cases={cases}
                  isDark={isDark}
                  onNavigateSection={onNavigateSection}
                />
              </Suspense>

              <PainelFunnelPerformanceSummary
                leads={filteredLeads}
                cases={activeCases}
                empresa={empresa}
                clients={clients}
                staffUsers={staffUsers}
                period={perfPeriod}
                onChangePeriod={setPerfPeriod}
                onSelectStage={(stageId) => {
                  if (onOpenFunnelStage) {
                    onOpenFunnelStage(stageId);
                  } else {
                    onNavigateSection?.('funil');
                  }
                }}
                onOpenKanban={onNavigateSection ? () => onNavigateSection('funil') : undefined}
              />

              <Suspense fallback={<ChartSkeletonFallback />}>
                <PainelFunnelConversionChart
                  leads={filteredLeads}
                  cases={activeCases}
                  period={perfPeriod}
                  isDark={isDark}
                  onSelectStage={(stageId) => {
                    if (onOpenFunnelStage) {
                      onOpenFunnelStage(stageId);
                    } else {
                      onNavigateSection?.('funil');
                    }
                  }}
                />
              </Suspense>

              <Suspense fallback={<ChartSkeletonFallback />}>
                <PainelProgressoTarefasChart
                  empresa={empresa}
                  tasks={tasks}
                  cases={cases}
                  clients={clients}
                  docs={docs}
                  selectedCaseId={null}
                  isDark={isDark}
                  onOpenAgenda={() => onNavigateSection?.('agenda')}
                  onOpenCase={onOpenCase}
                />
              </Suspense>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
