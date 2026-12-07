import React, { Suspense, lazy, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
  CheckSquare,
  ClipboardCheck,
  Clock,
  Columns3,
  Copy,
  Download,
  FileSignature,
  FileWarning,
  Handshake,
  MessageCircle,
  PanelRightOpen,
  Radio,
  Rocket,
  Scale,
  Search,
  Send,
  ShieldCheck,
  UserCheck,
  UserPlus,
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
} from '../../utils/panelNavigation';
import { ChatQuickSnippetsBar } from './ChatQuickSnippetsBar';
import { PainelFunnelPerformanceSummary } from './PainelFunnelPerformanceSummary';
import { PainelLembretesVencimento } from './PainelLembretesVencimento';
import { buildStaffSmartActions } from '../../utils/platformIntelligenceEngine';
import { computeLeadSlaAlerts } from '../../utils/strategicUpgradesEngine';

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
  onOpenPresenceMonitor?: () => void;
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
  onOpenChecklist,
  onOpenFunnelStage,
  onToggleTask,
  onNavigateSection,
  onQuickCreate,
  onRefresh,
  livePresenceSummary,
  onOpenPresenceMonitor,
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
  const [replyingClientId, setReplyingClientId] = useState<string | null>(null);
  const [inlineReplyMsg, setInlineReplyMsg] = useState('');
  const [inlineReplySending, setInlineReplySending] = useState(false);
  const [inlineReplyFeedback, setInlineReplyFeedback] = useState<string | null>(null);
  const [inlineReplyError, setInlineReplyError] = useState<string | null>(null);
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

  const staffSmartActions = useMemo(
    () =>
      buildStaffSmartActions({
        leads,
        clients,
        cases: scopedCases,
        docs: scopedDocs,
        pendingProposalsCount: pendingPartnerProposalsCount,
        pendingSignaturesCount: contractSignatureOverview.metrics.pendentes,
        now: nowDate,
      }),
    [leads, clients, scopedCases, scopedDocs, pendingPartnerProposalsCount, contractSignatureOverview.metrics.pendentes, nowDate],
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
            onClick={handleExportDailyCsv}
            title="Baixar lista de urgências e tarefas em aberto em CSV"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#142034] whitespace-nowrap shrink-0 transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
            <span className="hidden sm:inline">CSV</span>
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

      {/* 4 Indicadores Principais (Superfície executiva unificada, 1px hairline, tabular-nums) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => onNavigateSection?.('casos')}
          className="min-w-0 text-left bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl p-4 hover:border-[#C9A86A]/75 hover:shadow-[0_4px_14px_rgba(11,31,51,0.06)] transition-all duration-150"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Processos ativos</p>
            <Briefcase className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA] shrink-0" />
          </div>
          <p className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white mt-1.5 tabular-nums">
            {activeCases.length}
          </p>
          <div className="mt-2.5 h-1.5 rounded-full bg-slate-100 dark:bg-[#162238] overflow-hidden">
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${Math.min(100, Math.max(4, avgThermometer))}%`, backgroundColor: 'var(--color-primary)' }}
            />
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 tabular-nums leading-snug">
            {activeClients.length} clientes · Prontidão docs {avgThermometer}%
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setWorkTab('hoje');
            setUrgencyFilter('todas');
          }}
          className="min-w-0 text-left bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl p-4 hover:border-[#C9A86A]/75 hover:shadow-[0_4px_14px_rgba(11,31,51,0.06)] transition-all duration-150"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Urgências &amp; Prazos</p>
            <AlertTriangle
              className={`w-4 h-4 shrink-0 ${
                urgencias.length > 0
                  ? 'text-[#C82333] dark:text-red-400'
                  : 'text-[#1E7E34] dark:text-emerald-400'
              }`}
            />
          </div>
          <p
            className={`text-2xl font-bold tracking-tight mt-1.5 tabular-nums ${
              urgencias.length > 0
                ? 'text-[#C82333] dark:text-red-400'
                : 'text-[#1E7E34] dark:text-emerald-400'
            }`}
          >
            {urgencias.length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2.5 tabular-nums leading-snug">
            {dailySummary.criticalUrgenciesCount} crítica(s) · SLA {operationalHealth.slaCompliancePct}%
          </p>
        </button>

        <button
          type="button"
          onClick={() => setWorkTab('documentos')}
          className="min-w-0 text-left bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl p-4 hover:border-[#C9A86A]/75 hover:shadow-[0_4px_14px_rgba(11,31,51,0.06)] transition-all duration-150"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Docs para conferir</p>
            <ClipboardCheck className="w-4 h-4 text-[#8C6D14] dark:text-[#E5C77B] shrink-0" />
          </div>
          <p className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white mt-1.5 tabular-nums">
            {pendingDocsReview.length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2.5 tabular-nums leading-snug">
            {dailySummary.newLeadsCount} lead(s) novo(s) · {unreadChatTotal} chat(s)
          </p>
        </button>

        {!isAssistente ? (
          <button
            type="button"
            onClick={() => onNavigateSection?.('financeiro')}
            className="min-w-0 text-left bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl p-4 hover:border-[#C9A86A]/75 hover:shadow-[0_4px_14px_rgba(11,31,51,0.06)] transition-all duration-150"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Recebido (BRL)</p>
              <ShieldCheck className="w-4 h-4 text-[#1E7E34] dark:text-emerald-400 shrink-0" />
            </div>
            <p className="text-xl sm:text-2xl font-bold font-mono tracking-tight text-[#1E7E34] dark:text-emerald-400 mt-1.5 tabular-nums break-words">
              {formatCurrency(receitaTotalBrl, 'BRL')}
            </p>
            <p className="text-xs text-[#C82333] dark:text-red-400 mt-2.5 tabular-nums leading-snug break-words">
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

      {/* Monitor ao Vivo: Quem se cadastrou e quem está usando o Portal do Cliente agora */}
      {!isAssistente && livePresenceSummary && onOpenPresenceMonitor && (
        <div
          className={`rounded-xl border px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition-colors ${
            livePresenceSummary.onlineInClientPortalCount > 0
              ? 'border-emerald-500/35 bg-emerald-500/[0.06] dark:bg-emerald-500/[0.08]'
              : 'border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422]'
          }`}
        >
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div
              className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                livePresenceSummary.onlineInClientPortalCount > 0
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                  : 'bg-[#0F3D91]/10 dark:bg-[#60A5FA]/15 text-[#0F3D91] dark:text-[#60A5FA]'
              }`}
            >
              <Radio className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      livePresenceSummary.onlineInClientPortalCount > 0
                        ? 'bg-emerald-500 animate-pulse'
                        : livePresenceSummary.onlineNowCount > 0
                          ? 'bg-[#0F3D91] dark:bg-[#60A5FA]'
                          : 'bg-slate-300 dark:bg-slate-600'
                    }`}
                  />
                  {livePresenceSummary.onlineInClientPortalCount > 0
                    ? `${livePresenceSummary.onlineInClientPortalCount} cliente(s) usando o Portal agora`
                    : livePresenceSummary.onlineNowCount > 0
                      ? `${livePresenceSummary.onlineNowCount} usuário(s) online agora`
                      : 'Monitor de Cadastros & Portal do Cliente'}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {livePresenceSummary.totalRegistered} cadastrado(s)
                  {livePresenceSummary.newLast7DaysCount > 0
                    ? ` · ${livePresenceSummary.newLast7DaysCount} novo(s) (7d)`
                    : ''}
                  {livePresenceSummary.unlinkedClientsCount > 0
                    ? ` · ${livePresenceSummary.unlinkedClientsCount} sem ficha CRM`
                    : ''}
                </span>
              </div>
              {livePresenceSummary.activePortalUsers.length > 0 && (
                <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                  Ativos no Portal:{' '}
                  {livePresenceSummary.activePortalUsers
                    .slice(0, 3)
                    .map((u) => `${u.nome.split(' ')[0]} (${u.currentSection.replace('Portal · ', '')})`)
                    .join(' · ')}
                  {livePresenceSummary.activePortalUsers.length > 3
                    ? ` +${livePresenceSummary.activePortalUsers.length - 3}`
                    : ''}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenPresenceMonitor}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#0A192F] dark:bg-[#C9A86A] text-white dark:text-[#081322] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 self-start lg:self-center"
          >
            <span>Ver Acessos &amp; Online</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Faixa consolidada de governança: Normas SERMIG + Assinaturas Pendentes (lado a lado quando ambos ativos) */}
      {!isAssistente &&
        onNavigateSection &&
        (legalPending.totalAttention > 0 || contractSignatureOverview.metrics.pendentes > 0) && (
          <div
            className={`grid grid-cols-1 ${
              legalPending.totalAttention > 0 && contractSignatureOverview.metrics.pendentes > 0
                ? 'lg:grid-cols-2'
                : ''
            } gap-3`}
          >
            {legalPending.totalAttention > 0 && (
              <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/25 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 text-xs text-amber-950 dark:text-amber-200 min-w-0">
                  <Scale className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                  <span className="leading-snug">
                    <strong className="font-semibold tabular-nums">{legalPending.totalAttention} norma(s)</strong> SERMIG/BCN aguardando revisão de vigência.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateSection('legal')}
                  className="text-xs font-semibold text-amber-900 dark:text-amber-200 hover:underline whitespace-nowrap shrink-0 self-start sm:self-center"
                >
                  Base Legal →
                </button>
              </div>
            )}

            {contractSignatureOverview.metrics.pendentes > 0 && (
              <div className="rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-start sm:items-center gap-2.5 text-xs text-slate-800 dark:text-slate-200 min-w-0">
                  <FileSignature className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA] shrink-0 mt-0.5 sm:mt-0" />
                  <div className="min-w-0">
                    <p className="leading-snug">
                      <strong className="font-semibold text-slate-900 dark:text-white tabular-nums">
                        {contractSignatureOverview.metrics.pendentes} contrato(s) pendente(s) de assinatura
                      </strong>
                      {contractSignatureOverview.metrics.assinados > 0 && (
                        <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                          {' '}· {contractSignatureOverview.metrics.assinados} assinado(s) ({contractSignatureOverview.metrics.taxaAssinaturaPct}%)
                        </span>
                      )}
                    </p>
                    {contractSignatureOverview.latestPending && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5 truncate">
                        Última interação: {contractSignatureOverview.latestPending.clientName} — {contractSignatureOverview.latestPending.lastInteractionLabel} ({formatDateTimeBR(contractSignatureOverview.latestPending.lastInteractionAt)})
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateSection('assinaturas')}
                  className="text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline whitespace-nowrap shrink-0 self-start sm:self-center"
                >
                  Assinaturas →
                </button>
              </div>
            )}
          </div>
        )}

      {/* Próximas Ações Inteligentes da Equipe (1 clique + WhatsApp direto) */}
      {staffSmartActions.length > 0 && (
        <section
          aria-label="Próximas ações prioritárias da equipe"
          className="rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-slate-200 dark:border-[#1E2E47] bg-slate-50/70 dark:bg-[#0A111D] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Rocket className="w-4 h-4 text-[#8C6D14] dark:text-[#E5C77B] shrink-0" />
              <h2 className="text-xs font-bold uppercase tracking-[0.08em] text-slate-900 dark:text-slate-100">
                Prioridades Inteligentes de Hoje
              </h2>
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {staffSmartActions.length} ação(ões) sugerida(s)
            </span>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-[#1E2E47]">
            {staffSmartActions.map((act) => (
              <div
                key={act.id}
                className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/80 dark:hover:bg-[#142034]/60 transition-colors"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider ${
                        act.priority === 'alta'
                          ? 'text-[#C82333] dark:text-rose-400'
                          : 'text-[#8C6D14] dark:text-[#E5C76B]'
                      }`}
                    >
                      {act.priority === 'alta' ? 'Alta' : 'Atenção'}
                    </span>
                    <p className="text-xs sm:text-sm font-semibold text-[#0B1F33] dark:text-slate-100 truncate">
                      {act.title}
                    </p>
                  </div>
                  <p className="text-xs text-[#4A5A6D] dark:text-slate-400 leading-snug">
                    {act.detail}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {act.whatsappPhone && act.whatsappText && (
                    <button
                      type="button"
                      onClick={() => {
                        const url = buildWhatsAppUrl(act.whatsappPhone!, act.whatsappText!);
                        openExternalSafe(url);
                        void onLogWhatsApp(undefined, act.caseId, act.title, act.whatsappText!);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-100/70 transition-colors cursor-pointer"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      WhatsApp
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (act.caseId) {
                        onOpenCase(act.caseId, 'resumo');
                      } else if (act.targetSection && onNavigateSection) {
                        onNavigateSection(act.targetSection);
                      }
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B1F33] dark:bg-[#E5C76B] text-white dark:text-[#070E1C] text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap cursor-pointer"
                  >
                    {act.ctaLabel}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Atalhos Rápidos + Filtro de Escopo Dinâmico */}
      <div
        className="flex flex-wrap items-center justify-between gap-2.5"
        data-testid="dashboard-quick-actions"
      >
        <div className="flex flex-wrap items-center gap-2">
          {onQuickCreate && (
            <>
              <button
                type="button"
                onClick={() => onQuickCreate('new_client')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] bg-white dark:bg-[#0D1E31] text-xs font-semibold text-[#0B1F33] dark:text-slate-200 hover:border-[#0F3D91] dark:hover:border-[#60A5FA] whitespace-nowrap shrink-0 transition-colors"
              >
                <UserPlus className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
                Novo Cliente
              </button>
              <button
                type="button"
                onClick={() => onQuickCreate('new_case')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] bg-white dark:bg-[#0D1E31] text-xs font-semibold text-[#0B1F33] dark:text-slate-200 hover:border-[#0F3D91] dark:hover:border-[#60A5FA] whitespace-nowrap shrink-0 transition-colors"
              >
                <Briefcase className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
                Novo Processo
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => (onOpenChecklist ? onOpenChecklist() : setWorkTab('documentos'))}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] bg-white dark:bg-[#0D1E31] text-xs font-semibold text-[#0B1F33] dark:text-slate-200 hover:border-[#0F3D91] dark:hover:border-[#60A5FA] whitespace-nowrap shrink-0 transition-colors"
          >
            <ClipboardCheck className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C76B]" />
            Conferir Documentos
          </button>
          {onNavigateSection && (
            <>
              <button
                type="button"
                onClick={() => onNavigateSection('funil')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] bg-white dark:bg-[#0D1E31] text-xs font-semibold text-[#0B1F33] dark:text-slate-200 hover:border-[#0F3D91] dark:hover:border-[#60A5FA] whitespace-nowrap shrink-0 transition-colors"
              >
                <Columns3 className="w-3.5 h-3.5 text-[#4A5A6D] dark:text-slate-400" />
                Funil Kanban
              </button>
              <button
                type="button"
                onClick={() => onNavigateSection('agenda')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] bg-white dark:bg-[#0D1E31] text-xs font-semibold text-[#0B1F33] dark:text-slate-200 hover:border-[#0F3D91] dark:hover:border-[#60A5FA] whitespace-nowrap shrink-0 transition-colors"
              >
                <Calendar className="w-3.5 h-3.5 text-[#4A5A6D] dark:text-slate-400" />
                Agenda &amp; Prazos
              </button>
              {!isAssistente && (
                <button
                  type="button"
                  onClick={() => onNavigateSection('parceiros')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] bg-white dark:bg-[#0D1E31] text-xs font-semibold text-[#0B1F33] dark:text-slate-200 hover:border-[#0F3D91] dark:hover:border-[#60A5FA] whitespace-nowrap shrink-0 transition-colors tabular-nums"
                >
                  <Handshake className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C76B]" />
                  Parceiros{pendingPartnerProposalsCount > 0 ? ` (${pendingPartnerProposalsCount})` : ''}
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigateSection('simulador')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] bg-white dark:bg-[#0D1E31] text-xs font-semibold text-[#0B1F33] dark:text-slate-200 hover:border-[#0F3D91] dark:hover:border-[#60A5FA] whitespace-nowrap shrink-0 transition-colors"
              >
                <Rocket className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
                Simulador SERMIG
              </button>
            </>
          )}
        </div>

        {canToggleMine && (
          <div
            className="inline-flex items-center p-0.5 bg-[#EFECE4] dark:bg-[#11263D] rounded-lg text-[11px] font-semibold shrink-0"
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
              Toda equipe ({allActiveCases.length})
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
              Meus casos ({myCaseIds.size})
            </button>
          </div>
        )}
      </div>

      {/* Radar Inteligente da Operação — sinais acionáveis em tempo real (exibido somente quando há oportunidades ou gargalos) */}
      {(() => {
        const radarSignalCount =
          (operationalRadar.readyToFileCases.length > 0 ? 1 : 0) +
          (operationalRadar.stalledCases.length > 0 ? 1 : 0) +
          (!isAssistente && pendingPartnerProposalsCount > 0 ? 1 : 0) +
          (unreadChatTotal > 0 ? 1 : 0) +
          (dailySummary.newLeadsCount > 0 ? 1 : 0);
        if (radarSignalCount === 0) return null;
        const radarGridClass =
          radarSignalCount === 1
            ? 'grid grid-cols-1 md:max-w-lg gap-3'
            : radarSignalCount === 2
              ? 'grid grid-cols-1 md:grid-cols-2 gap-3'
              : radarSignalCount === 3
                ? 'grid grid-cols-1 md:grid-cols-3 gap-3'
                : 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3';
        return (
        <section
          aria-label="Radar inteligente da operação"
          data-testid="dashboard-smart-radar"
          className={radarGridClass}
        >
          {operationalRadar.readyToFileCases.length > 0 && (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/50 dark:bg-emerald-950/20 px-4 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                  <Rocket className="w-3.5 h-3.5 shrink-0" />
                  Prontos para protocolo
                </p>
                <p className="text-xs font-bold text-[#0B1F33] dark:text-white mt-0.5 tabular-nums truncate">
                  {operationalRadar.readyToFileCases.length} caso(s) com ≥90% dos docs
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const first = operationalRadar.readyToFileCases[0];
                  if (first && onQuickInspectCase) onQuickInspectCase(first.id);
                  else if (first) onOpenCase(first.id);
                }}
                className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:underline whitespace-nowrap shrink-0"
              >
                Abrir →
              </button>
            </div>
          )}

          {operationalRadar.stalledCases.length > 0 && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/60 dark:bg-amber-950/20 px-4 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  Sem movimento (+14d)
                </p>
                <p className="text-xs font-bold text-[#0B1F33] dark:text-white mt-0.5 tabular-nums truncate">
                  {operationalRadar.stalledCases.length} processo(s) parado(s)
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const oldest = operationalRadar.stalledCases[0];
                  if (oldest && onQuickInspectCase) onQuickInspectCase(oldest.id);
                  else if (oldest) onOpenCase(oldest.id);
                }}
                className="text-xs font-semibold text-amber-900 dark:text-amber-300 hover:underline whitespace-nowrap shrink-0"
              >
                Revisar →
              </button>
            </div>
          )}

          {unreadChatTotal > 0 && (
            <div className="rounded-xl border border-[#DDD6C7] dark:border-[#1C324B] bg-white dark:bg-[#0D1E31] px-4 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#0F3D91] dark:text-sky-400 flex items-center gap-1.5">
                  <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                  Mensagens no Portal
                </p>
                <p className="text-xs font-bold text-[#0B1F33] dark:text-white mt-0.5 tabular-nums truncate">
                  {unreadChatTotal} dúvida(s) aguardando retorno
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWorkTab('chat')}
                className="text-xs font-semibold text-[#0F3D91] dark:text-sky-400 hover:underline whitespace-nowrap shrink-0"
              >
                Responder →
              </button>
            </div>
          )}

          {!isAssistente && pendingPartnerProposalsCount > 0 && onNavigateSection && (
            <div className="rounded-xl border border-[#DDD6C7] dark:border-[#1C324B] bg-white dark:bg-[#0D1E31] px-4 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#8C6D14] dark:text-[#E5C76B] flex items-center gap-1.5">
                  <Handshake className="w-3.5 h-3.5 shrink-0" />
                  Parceiros B2B ({partnersCount} ativos)
                </p>
                <p className="text-xs font-bold text-[#0B1F33] dark:text-white mt-0.5 tabular-nums truncate">
                  {pendingPartnerProposalsCount} proposta(s) aguardando análise
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateSection('parceiros')}
                className="text-xs font-semibold text-[#8C6D14] dark:text-[#E5C76B] hover:underline whitespace-nowrap shrink-0"
              >
                Avaliar →
              </button>
            </div>
          )}

          {dailySummary.newLeadsCount > 0 && onNavigateSection && (
            <div className="rounded-xl border border-[#DDD6C7] dark:border-[#1C324B] bg-white dark:bg-[#0D1E31] px-4 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#4A5A6D] dark:text-slate-400 flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 shrink-0" />
                  Novos diagnósticos
                </p>
                <p className="text-xs font-bold text-[#0B1F33] dark:text-white mt-0.5 tabular-nums truncate">
                  {dailySummary.newLeadsCount} lead(s) sem 1º contato
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateSection('leads')}
                className="text-xs font-semibold text-[#0B1F33] dark:text-slate-200 hover:underline whitespace-nowrap shrink-0"
              >
                Atender →
              </button>
            </div>
          )}
        </section>
        );
      })()}

      {/* Fila de Trabalho Unificada em 4 Abas Práticas — imediatamente visível acima da dobra */}
      <section className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl overflow-hidden">
        <div
          role="tablist"
          aria-label="Fila de trabalho diária"
          className="flex items-center gap-1 overflow-x-auto px-4 pt-3 border-b border-slate-200 dark:border-[#1E2E47] bg-slate-50/40 dark:bg-[#0A111D]/40"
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

        <div className="p-5">
          {/* ABA 1: ATENÇÃO HOJE (Urgências + Tarefas & Agenda) */}
          {workTab === 'hoje' && (
            <div className="space-y-4">
              {/* Lead Scoring Automático & SLA de Primeiro Contato (> 2h) */}
              {(() => {
                const slaLeads = computeLeadSlaAlerts(leads, { slaThresholdHours: 2 }).slice(0, 5);
                if (slaLeads.length === 0) return null;
                const breachedCount = slaLeads.filter((l) => l.slaBreached).length;
                return (
                  <div className="rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-slate-50/70 dark:bg-[#0A111D] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <UserCheck className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA] shrink-0" />
                        <div>
                          <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                            Lead Scoring &amp; SLA de 1º Contato (Meta &le; 2h)
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {breachedCount > 0
                              ? `${breachedCount} lead(s) novo(s) aguardando resposta há mais de 2 horas — priorize o primeiro contato agora.`
                              : 'Leads abertos ordenados por pontuação de conversão (0–100) com abordagem pronta no WhatsApp.'}
                          </p>
                        </div>
                      </div>
                      {onNavigateSection && (
                        <button
                          type="button"
                          onClick={() => onNavigateSection('leads')}
                          className="text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline whitespace-nowrap"
                        >
                          Ver todos os leads →
                        </button>
                      )}
                    </div>

                    <div className="divide-y divide-slate-200 dark:divide-[#1E2E47] rounded-lg border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] overflow-hidden">
                      {slaLeads.map((item) => (
                        <div
                          key={item.leadId}
                          className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-bold text-[#0B1F33] dark:text-slate-100 truncate">
                                {item.nome}
                              </span>
                              <span
                                className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded tabular-nums ${
                                  item.score >= 75
                                    ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                                    : item.score >= 55
                                      ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                                }`}
                              >
                                Score {item.score}/100 · {item.temperature}
                              </span>
                              {item.slaBreached ? (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300 tabular-nums">
                                  SLA +2h ({item.hoursWaiting}h sem 1º contato)
                                </span>
                              ) : (
                                <span className="text-[10px] text-[#4A5A6D] dark:text-slate-400 tabular-nums">
                                  {item.hoursWaiting}h desde o cadastro
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[#4A5A6D] dark:text-slate-400 truncate">
                              {item.recommendedRoute} · Origem: {item.origem}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {item.whatsapp ? (
                              <button
                                type="button"
                                onClick={() =>
                                  openExternalSafe(
                                    buildWhatsAppUrl(item.whatsapp, item.contextualWhatsAppMessage),
                                  )
                                }
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-[11px] font-semibold transition-colors whitespace-nowrap"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                Abordar no WhatsApp
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onNavigateSection?.('leads')}
                                className="px-2.5 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] text-[11px] font-semibold text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#142942]"
                              >
                                Abrir lead
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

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
