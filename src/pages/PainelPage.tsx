import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  Briefcase,
  Calculator,
  CalendarClock,
  Camera,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Columns3,
  CornerDownLeft,
  DollarSign,
  ExternalLink,
  Handshake,
  Keyboard,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Plus,
  Radio,
  RefreshCw,
  Scale,
  Search,
  Send,
  Settings,
  Sun,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { SkeletonBlock } from '../components/ui/DesignSystem';
import { useApp } from '../contexts/AppContext';
import { useTheme } from '../contexts/ThemeContext';
import { BrandLogo, BrandRibbon, InstitutionalBrandMark, shouldUseInstitutionalMark } from '../components/BrandLogo';
import { useFirestore } from '../hooks/useFirestore';
import { lazyWithRetry } from '../utils/dynamicImportRecovery';

const ProfileIdentityDocumentsCard = lazyWithRetry(() =>
  import('../components/ProfileIdentityDocumentsCard').then((m) => ({ default: m.ProfileIdentityDocumentsCard })),
);
const SermigSimulator = lazyWithRetry(() =>
  import('../components/SermigSimulator').then((m) => ({ default: m.SermigSimulator })),
);
const PainelAdminConfig = lazyWithRetry(() =>
  import('../components/painel/PainelAdminConfig').then((m) => ({ default: m.PainelAdminConfig })),
);
const PainelAgendaTarefas = lazyWithRetry(() =>
  import('../components/painel/PainelAgendaTarefas').then((m) => ({ default: m.PainelAgendaTarefas })),
);
const PainelApostilaApresentacoes = lazyWithRetry(() =>
  import('../components/painel/PainelApostilaApresentacoes').then((m) => ({
    default: m.PainelApostilaApresentacoes,
  })),
);
const PainelAssinaturasContratos = lazyWithRetry(() =>
  import('../components/painel/PainelAssinaturasContratos').then((m) => ({ default: m.PainelAssinaturasContratos })),
);
const PainelChecklistVisto = lazyWithRetry(() =>
  import('../components/painel/PainelChecklistVisto').then((m) => ({ default: m.PainelChecklistVisto })),
);
const PainelClientesCasos = lazyWithRetry(() =>
  import('../components/painel/PainelClientesCasos').then((m) => ({ default: m.PainelClientesCasos })),
);
const PainelDashboard = lazyWithRetry(() =>
  import('../components/painel/PainelDashboard').then((m) => ({ default: m.PainelDashboard })),
);
const PainelDocumentosExport = lazyWithRetry(() =>
  import('../components/painel/PainelDocumentosExport').then((m) => ({ default: m.PainelDocumentosExport })),
);
const PainelFerramentas = lazyWithRetry(() =>
  import('../components/painel/PainelFerramentas').then((m) => ({ default: m.PainelFerramentas })),
);
const PainelFinanceiro = lazyWithRetry(() =>
  import('../components/painel/PainelFinanceiro').then((m) => ({ default: m.PainelFinanceiro })),
);
const PainelFunnelKanbanDashboard = lazyWithRetry(() =>
  import('../components/painel/PainelFunnelKanbanDashboard').then((m) => ({ default: m.PainelFunnelKanbanDashboard })),
);
const PainelLeads = lazyWithRetry(() =>
  import('../components/painel/PainelLeads').then((m) => ({ default: m.PainelLeads })),
);
const PainelLembretesConfigAdmin = lazyWithRetry(() =>
  import('../components/painel/PainelLembretesConfigAdmin').then((m) => ({
    default: m.PainelLembretesConfigAdmin,
  })),
);
const PainelParceirosLegal = lazyWithRetry(() =>
  import('../components/painel/PainelParceirosLegal').then((m) => ({ default: m.PainelParceirosLegal })),
);
const AdminB2BProspectionTab = lazyWithRetry(() =>
  import('../components/painel/AdminB2BProspectionTab').then((m) => ({ default: m.AdminB2BProspectionTab })),
);
const PainelPresencaUsuarios = lazyWithRetry(() =>
  import('../components/painel/PainelPresencaUsuarios').then((m) => ({ default: m.PainelPresencaUsuarios })),
);
import { subscribeStaffDocumentChat } from '../services/chatService';
import { subscribeLivePresenceAndUsers } from '../services/presenceService';
import { reportAppError } from '../services/errorService';
import {
  fetchAllSiteContentStaff,
  fetchStaffWorkspaceData,
  makeId,
  markWorkspaceCollectionsDirty,
  saveDocumentAudited,
  setClientPortalAccessAudited,
} from '../services/firestoreService';
import type {
  Client,
  CommunicationLog,
  Lead,
  SiteContent,
  Task,
  UserPresence,
  UserProfile,
  UserRole,
} from '../types/domain';
import { buildUserActivityDirectory } from '../utils/userPresenceModel';
import { calcularUrgencias } from '../utils/caseMetrics';
import { normalizePartnerProposalStatus } from '../utils/partnerAdminMetrics';
import { buildContractSignatureRows, computeContractSignatureMetrics } from '../utils/contractSignatureStatus';
import { countUnreadChatForStaff, getPendingClientChatThreads } from '../utils/documentChat';
import { buildWhatsAppUrl, daysUntilDate, formatDateBR, openExternalSafe } from '../utils/formatters';
import type { MacroFunnelStageId } from '../utils/funnelModel';
import { countLegalReviewPending } from '../utils/legalSync';
import { getStageQuickAction } from '../utils/staffFastTrackQueue';
import {
  notifyClientProcessUpdate,
  showBrowserProcessNotification,
} from '../services/notificationService';
import {
  collectStaffDeadlineNotifications,
  getUnreadStaffNotifications,
  loadStaffNotifPrefs,
  saveStaffNotifPrefs,
  type StaffAutoNotification,
  type StaffNotifPrefs,
} from '../utils/staffDeadlineNotifications';
import { StaffDeadlineNotificationDrawer } from '../components/painel/StaffDeadlineNotificationCenter';
import {
  buildCommandPaletteItems,
  formatSyncTimeBR,
  type CommandPaletteItem,
} from '../utils/panelInsights';
import {
  getVisibleConfigSubTabs,
  getVisibleDocumentacaoSubTabs,
  getVisibleFinanceiroSubTabs,
  getVisiblePanelHubs,
  getVisibleWorkflowStages,
  resolveActiveWorkflowStage,
  resolveLegacyPanelRoute,
  type ConfigSubTab,
  type FinanceiroSubTab,
  type LegacyPanelSection,
  type OperationalStageId,
  type OperationalWorkflowStage,
  type PanelHubId,
  type ProcessosSubTab,
} from '../utils/panelNavigation';
import {
  buildStageBreadcrumb,
  computeStageCadenceSnapshot,
} from '../utils/panelWorkflowCadence';
import {
  COMMAND_PALETTE_SCOPES,
  loadPanelRouteSnapshot,
  loadRecentCases,
  PANEL_KEYBOARD_SHORTCUTS,
  pruneDeletedRecentCases,
  pushRecentCase as pushRecentCaseRecord,
  sanitizePanelRouteForRole,
  savePanelRouteSnapshot,
  saveRecentCases,
  type CommandPaletteScope,
  type RecentCaseRecord,
} from '../utils/panelWorkspaceState';
import { ClientCaseOnboardingWizard } from '../components/painel/ClientCaseOnboardingWizard';
import { NewCaseWizardModal } from '../components/painel/NewCaseWizardModal';
import { CaseQuickDrawer, ClientQuickDrawer } from '../components/painel/PanelQuickDrawers';
import {
  countSecondaryToolsAlerts,
  isSecondaryStaffToolActive,
} from '../utils/workspaceSimplification';

type PanelTheme = 'light' | 'dark';
const PANEL_THEME_STORAGE_KEY = 'dm_painel_theme';
const SIDEBAR_COLLAPSED_STORAGE_KEY = 'dm_painel_sidebar_collapsed';
const MORE_TOOLS_OPEN_STORAGE_KEY = 'dm_painel_more_tools_open';

function loadMoreToolsOpen(): boolean {
  try {
    return window.localStorage.getItem(MORE_TOOLS_OPEN_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function saveMoreToolsOpen(open: boolean): void {
  try {
    window.localStorage.setItem(MORE_TOOLS_OPEN_STORAGE_KEY, open ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

function loadSidebarCollapsed(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function saveSidebarCollapsed(collapsed: boolean): void {
  try {
    window.localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, collapsed ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

function savePanelTheme(theme: PanelTheme): void {
  try {
    window.localStorage.setItem(PANEL_THEME_STORAGE_KEY, theme);
  } catch {
    // ignore storage errors
  }
}

interface PainelPageProps {
  onNavigate: (path: string) => void;
}

const ROLE_DISPLAY: Record<UserRole, string> = {
  admin: 'Administrador',
  consultor: 'Consultor',
  assistente: 'Assistente',
  cliente: 'Cliente',
};

const HUB_ICONS: Record<PanelHubId, React.ReactNode> = {
  hoje: <LayoutDashboard className="w-4 h-4 shrink-0" />,
  funil: <Columns3 className="w-4 h-4 shrink-0" />,
  leads: <UserCheck className="w-4 h-4 shrink-0" />,
  processos: <Briefcase className="w-4 h-4 shrink-0" />,
  agenda: <CalendarClock className="w-4 h-4 shrink-0" />,
  financeiro: <DollarSign className="w-4 h-4 shrink-0" />,
  simulador: <Calculator className="w-4 h-4 shrink-0" />,
  config: <Settings className="w-4 h-4 shrink-0" />,
};

export const PainelPage: React.FC<PainelPageProps> = ({ onNavigate }) => {
  const {
    userProfile,
    authLoading,
    empresa,
    siteContent,
    partnersPublic,
    visaCategories,
    visaRequirements,
    legalSources,
    activeDiagnosticRules,
    logout,
    refreshPublicData,
  } = useApp();

  // Arquitetura simplificada de hubs + sub-abas contextuais (com persistência por sessão)
  const initialRoute = useMemo(() => loadPanelRouteSnapshot(), []);
  const [activeHub, setActiveHub] = useState<PanelHubId>(initialRoute.activeHub);
  const [processosTab, setProcessosTab] = useState<ProcessosSubTab>(initialRoute.processosTab);
  const [financeiroTab, setFinanceiroTab] = useState<FinanceiroSubTab>(initialRoute.financeiroTab);
  const [configTab, setConfigTab] = useState<ConfigSubTab>(initialRoute.configTab);

  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [panelDrawerCaseId, setPanelDrawerCaseId] = useState<string | null>(null);
  const [panelDrawerClientId, setPanelDrawerClientId] = useState<string | null>(null);
  const [requestedCaseTab, setRequestedCaseTab] = useState<{
    caseId: string;
    tab: 'resumo' | 'comunicacao';
    seq: number;
  } | null>(null);
  const [requestedStageFilter, setRequestedStageFilter] = useState<{
    stageId: MacroFunnelStageId | 'all';
    seq: number;
  } | null>(null);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => loadSidebarCollapsed());
  const [moreToolsOpen, setMoreToolsOpen] = useState<boolean>(
    () => loadMoreToolsOpen() || isSecondaryStaffToolActive(initialRoute.activeHub, initialRoute.configTab),
  );
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [justSynced, setJustSynced] = useState(false);
  const [staffSiteContent, setStaffSiteContent] = useState<SiteContent[]>(siteContent);

  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');
  const [commandScope, setCommandScope] = useState<CommandPaletteScope>('todos');
  const [selectedCommandIndex, setSelectedCommandIndex] = useState(0);
  const [shortcutsModalOpen, setShortcutsModalOpen] = useState(false);
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [newCaseWizardOpen, setNewCaseWizardOpen] = useState(false);
  const [profileIdModalOpen, setProfileIdModalOpen] = useState(false);
  const [notifDrawerOpen, setNotifDrawerOpen] = useState(false);
  const [staffNotifPrefs, setStaffNotifPrefs] = useState<StaffNotifPrefs>(() =>
    loadStaffNotifPrefs(userProfile?.uid || ''),
  );
  const [recents, setRecents] = useState<RecentCaseRecord[]>(() => loadRecentCases());

  useEffect(() => {
    if (userProfile?.uid) {
      setStaffNotifPrefs(loadStaffNotifPrefs(userProfile.uid));
    }
  }, [userProfile?.uid]);

  const handleUpdateStaffNotifPrefs = useCallback(
    (next: StaffNotifPrefs) => {
      const saved = saveStaffNotifPrefs(userProfile?.uid || '', next);
      setStaffNotifPrefs(saved);
    },
    [userProfile?.uid],
  );

  const handleToggleSidebarCollapsed = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      saveSidebarCollapsed(next);
      return next;
    });
  }, []);

  useEffect(() => {
    if (!profileIdModalOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setProfileIdModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [profileIdModalOpen]);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const quickCreateRef = useRef<HTMLDivElement | null>(null);
  const mainScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (mainScrollRef.current && mainScrollRef.current.scrollTop > 0) {
      mainScrollRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
    if (typeof window !== 'undefined' && window.scrollY > 0) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [activeHub, configTab, processosTab, financeiroTab, selectedCaseId]);

  const { theme: globalTheme, isDark, toggleTheme } = useTheme();
  const panelTheme: PanelTheme = globalTheme;
  const panelThemeClass = isDark ? 'dark panel-dark' : '';

  const handleTogglePanelTheme = useCallback(() => {
    toggleTheme();
    savePanelTheme(isDark ? 'light' : 'dark');
  }, [toggleTheme, isDark]);

  const [workspace, setWorkspace] = useState<Awaited<ReturnType<typeof fetchStaffWorkspaceData>> | null>(null);
  const [liveChatLogs, setLiveChatLogs] = useState<CommunicationLog[]>([]);
  const [proposalsLiveSyncedAt, setProposalsLiveSyncedAt] = useState<Date | null>(null);
  const [liveRegisteredUsers, setLiveRegisteredUsers] = useState<UserProfile[]>([]);
  const [livePresenceList, setLivePresenceList] = useState<UserPresence[]>([]);
  const [presenceLiveSyncedAt, setPresenceLiveSyncedAt] = useState<Date | null>(null);
  const [presenceLiveError, setPresenceLiveError] = useState<string | null>(null);
  const [presenceNowMs, setPresenceNowMs] = useState<number>(() => Date.now());
  // Keep realtime=false here so clients and leads are not double-read alongside fetchStaffWorkspaceData
  const firestore = useFirestore({ realtime: false });

  const role = userProfile?.role;
  const isStaff =
    Boolean(userProfile) &&
    userProfile?.status === 'ativo' &&
    (role === 'admin' || role === 'consultor' || role === 'assistente');
  const canManagePartners = isStaff && (role === 'admin' || role === 'consultor');

  const siteContentRef = useRef(siteContent);
  siteContentRef.current = siteContent;
  const hasLoadedWorkspaceRef = useRef(false);
  const lastLeadsSyncMsRef = useRef<number>(0);

  const loadWorkspace = useCallback(
    async (options?: { silent?: boolean; force?: boolean; incremental?: boolean }) => {
      if (authLoading) return;
      if (!userProfile || !isStaff) {
        setLoading(false);
        return;
      }
      const runSilent = Boolean(options?.silent || hasLoadedWorkspaceRef.current);
      if (!runSilent) {
        setLoading(true);
      }
      try {
        const shouldForce = Boolean(options?.force);
        const shouldIncremental = Boolean(options?.incremental) && !shouldForce;
        const [ws, cms] = await Promise.all([
          fetchStaffWorkspaceData(userProfile.role, { force: shouldForce, incremental: shouldIncremental }),
          shouldForce || (!shouldIncremental && siteContentRef.current.length === 0)
            ? fetchAllSiteContentStaff().catch(() => siteContentRef.current)
            : Promise.resolve(siteContentRef.current),
        ]);
        hasLoadedWorkspaceRef.current = true;
        setWorkspace(ws);
        setStaffSiteContent(cms);
        const now = new Date();
        lastLeadsSyncMsRef.current = now.getTime();
        setLastSyncedAt(now);
        if (canManagePartners) {
          setProposalsLiveSyncedAt(now);
        }
      } catch (err) {
        reportAppError(err, { source: 'painel-workspace-load' });
      } finally {
        if (!runSilent) {
          setLoading(false);
        }
      }
    },
    [authLoading, userProfile, isStaff, canManagePartners],
  );

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  // Garante que novos leads vindos de outros dispositivos/abas apareçam rapidamente ao abrir a aba Leads
  useEffect(() => {
    if (authLoading || !isStaff || !hasLoadedWorkspaceRef.current) return;
    if (activeHub !== 'leads') return;
    const elapsedMs = Date.now() - lastLeadsSyncMsRef.current;
    if (elapsedMs < 60_000) return;
    markWorkspaceCollectionsDirty(['leads']);
    void loadWorkspace({ silent: true, incremental: true });
  }, [activeHub, authLoading, isStaff, loadWorkspace]);

  // Evita seleção órfã e limpa atalhos recentes caso o processo ou cliente tenha sido excluído em cascata
  useEffect(() => {
    if (!workspace) return;
    const validCaseIds = new Set(workspace.cases.map((c) => c.id));
    if (selectedCaseId && !validCaseIds.has(selectedCaseId)) {
      setSelectedCaseId(null);
    }
    setRecents((prev) => {
      const pruned = pruneDeletedRecentCases(prev, validCaseIds);
      if (pruned !== prev) {
        saveRecentCases(pruned);
      }
      return pruned;
    });
  }, [selectedCaseId, workspace]);

  const needsLiveChat = activeHub === 'hoje' || activeHub === 'processos';
  const needsLivePresence = activeHub === 'hoje' || (activeHub === 'config' && configTab === 'presenca');

  useEffect(() => {
    if (authLoading || !isStaff) {
      setLiveChatLogs([]);
      return;
    }
    if (!needsLiveChat) {
      return;
    }
    const unsub = subscribeStaffDocumentChat(
      (logs) => setLiveChatLogs(logs),
      () => undefined,
    );
    return () => unsub();
  }, [authLoading, isStaff, needsLiveChat]);

  useEffect(() => {
    if (authLoading || !isStaff || (role !== 'admin' && role !== 'consultor')) {
      setLiveRegisteredUsers([]);
      setLivePresenceList([]);
      setPresenceLiveSyncedAt(null);
      setPresenceLiveError(null);
      return;
    }
    if (!needsLivePresence) {
      return;
    }
    const unsub = subscribeLivePresenceAndUsers(role, {
      onUsers: (usersList) => {
        setLiveRegisteredUsers(usersList);
        setPresenceLiveSyncedAt(new Date());
        setPresenceLiveError(null);
      },
      onPresence: (presenceDocs) => {
        setLivePresenceList(presenceDocs);
        setPresenceLiveSyncedAt(new Date());
        setPresenceLiveError(null);
      },
      onError: (msg) => {
        setPresenceLiveError(msg);
      },
    });
    const tick = window.setInterval(() => {
      setPresenceNowMs(Date.now());
    }, 60_000);
    return () => {
      window.clearInterval(tick);
      unsub();
    };
  }, [authLoading, isStaff, role, needsLivePresence]);

  // Chamada após edições/criações em modais e abas: usa cache atualizado in-place ou recarrega apenas coleções alteradas
  const handleRefreshAll = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadWorkspace({ silent: Boolean(workspace), incremental: true });
      setLastSyncedAt(new Date());
      setJustSynced(true);
      setTimeout(() => setJustSynced(false), 1800);
    } finally {
      setRefreshing(false);
    }
  }, [loadWorkspace, workspace]);

  // Recarga completa sob demanda acionada explicitamente pelo botão "Sincronizar dados agora"
  const handleForceFullRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadWorkspace({ silent: Boolean(workspace), force: true });
      setLastSyncedAt(new Date());
      setJustSynced(true);
      setTimeout(() => setJustSynced(false), 1800);
    } finally {
      setRefreshing(false);
    }
  }, [loadWorkspace, workspace]);

  const effectiveWorkspace = useMemo(() => {
    if (!workspace) return null;
    const mergedCommMap = new Map<string, CommunicationLog>();
    for (const log of workspace.communicationLogs) {
      mergedCommMap.set(log.id, log);
    }
    for (const chatLog of liveChatLogs) {
      mergedCommMap.set(chatLog.id, chatLog);
    }
    const mergedCommunicationLogs = Array.from(mergedCommMap.values()).sort((a, b) =>
      (b.createdAt || '').localeCompare(a.createdAt || ''),
    );
    const mergedStaffUsers =
      userProfile?.uid &&
      (userProfile.role === 'admin' || userProfile.role === 'consultor') &&
      !workspace.staffUsers.some((u) => u.uid === userProfile.uid)
        ? [userProfile, ...workspace.staffUsers]
        : workspace.staffUsers;
    return {
      ...workspace,
      staffUsers: mergedStaffUsers,
      clients: workspace.clients,
      leads: workspace.leads,
      partners: workspace.partners,
      partnerProposals: workspace.partnerProposals,
      communicationLogs: mergedCommunicationLogs,
    };
  }, [workspace, userProfile, liveChatLogs]);

  const liveActivityDirectory = useMemo(
    () =>
      buildUserActivityDirectory({
        users: liveRegisteredUsers,
        presenceList: livePresenceList,
        clients: effectiveWorkspace?.clients || [],
        leads: effectiveWorkspace?.leads || [],
        nowMs: presenceNowMs,
      }),
    [liveRegisteredUsers, livePresenceList, effectiveWorkspace?.clients, effectiveWorkspace?.leads, presenceNowMs],
  );

  const handleOpenPresenceMonitor = useCallback(() => {
    setActiveHub('config');
    setConfigTab('presenca');
    setSelectedCaseId(null);
    setMobileMenuOpen(false);
  }, []);

  const handleCreateAndUnlockRegisteredUser = useCallback(
    async (input: {
      uid: string;
      nome: string;
      email: string;
      whatsapp?: string;
      modalidadeConsultoria?: 'completa' | 'orientativa';
    }) => {
      if (!userProfile || (userProfile.role !== 'admin' && userProfile.role !== 'consultor')) return;
      const nowIso = new Date().toISOString();
      const clientId = makeId('cli');
      const normalizedEmail = input.email.trim().toLowerCase();
      const modality = input.modalidadeConsultoria || 'completa';
      const registeredUser = liveRegisteredUsers.find((u) => u.uid === input.uid);
      const hasPassaporte = Boolean(
        registeredUser?.passaporteNumero?.trim() || registeredUser?.passaporteValidade?.trim(),
      );
      const newClient: Client = {
        id: clientId,
        nomeCompleto:
          registeredUser?.nome?.trim() ||
          input.nome.trim() ||
          normalizedEmail.split('@')[0] ||
          'Cliente',
        cpf: (registeredUser?.cpf || '').trim(),
        email: normalizedEmail,
        whatsapp: (registeredUser?.whatsapp || input.whatsapp || '').trim(),
        ...(registeredUser?.dataNascimento ? { dataNascimento: registeredUser.dataNascimento } : {}),
        ...(registeredUser?.estadoCivil ? { estadoCivil: registeredUser.estadoCivil } : {}),
        ...(registeredUser?.nacionalidade ? { nacionalidade: registeredUser.nacionalidade } : {}),
        ...(registeredUser?.naturalidade ? { naturalidade: registeredUser.naturalidade } : {}),
        ...(registeredUser?.profissao ? { profissao: registeredUser.profissao } : {}),
        ...(registeredUser?.escolaridade ? { escolaridade: registeredUser.escolaridade } : {}),
        ...(registeredUser?.enderecoCompleto ? { enderecoCompleto: registeredUser.enderecoCompleto } : {}),
        ...(hasPassaporte
          ? {
              passaporte: {
                numero: (registeredUser?.passaporteNumero || '').trim(),
                validade: (registeredUser?.passaporteValidade || '').trim(),
              },
            }
          : {}),
        ...(registeredUser?.preferenciaContato
          ? { preferenciaContato: registeredUser.preferenciaContato }
          : {}),
        ...(registeredUser?.contatoEmergencia
          ? { contatoEmergencia: registeredUser.contatoEmergencia }
          : {}),
        ...(registeredUser?.objetivoChile ? { objetivoChile: registeredUser.objetivoChile } : {}),
        ...(registeredUser?.dataPrevistaMudanca
          ? { dataPrevistaMudanca: registeredUser.dataPrevistaMudanca }
          : {}),
        userId: input.uid,
        portalLiberado: true,
        statusAcessoPortal: 'Liberado',
        modalidadeConsultoria: modality,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      await saveDocumentAudited(
        'clients',
        clientId,
        newClient as unknown as Record<string, unknown>,
        true,
        userProfile.role,
      );
      await setClientPortalAccessAudited({
        client: newClient,
        portalLiberado: true,
        modalidadeConsultoria: modality,
        role: userProfile.role,
        targetUserUid: input.uid,
      });
      await handleRefreshAll();
    },
    [userProfile, liveRegisteredUsers, handleRefreshAll],
  );

  const handleLinkAndUnlockClientFromPresence = useCallback(
    async (
      targetClient: Client,
      targetUid: string,
      modalidade?: 'completa' | 'orientativa',
    ) => {
      if (!userProfile || (userProfile.role !== 'admin' && userProfile.role !== 'consultor')) return;
      const registeredUser = liveRegisteredUsers.find((u) => u.uid === targetUid);
      const { mergeUserBasicProfileIntoClient } = await import('../utils/clientPortalPatches');
      const mergedProfileFields = mergeUserBasicProfileIntoClient(registeredUser, targetClient);
      await setClientPortalAccessAudited({
        client: targetClient,
        portalLiberado: true,
        modalidadeConsultoria: modalidade || targetClient.modalidadeConsultoria || 'completa',
        role: userProfile.role,
        targetUserUid: targetUid,
        ...(mergedProfileFields ? { extraClientFields: mergedProfileFields as Partial<Client> } : {}),
      });
      await handleRefreshAll();
    },
    [userProfile, liveRegisteredUsers, handleRefreshAll],
  );

  const handleToggleClientPortalFromPresence = useCallback(
    async (targetClient: Client, targetUid?: string) => {
      if (!userProfile || (userProfile.role !== 'admin' && userProfile.role !== 'consultor')) return;
      await setClientPortalAccessAudited({
        client: targetClient,
        portalLiberado: !targetClient.portalLiberado,
        modalidadeConsultoria: targetClient.modalidadeConsultoria || 'completa',
        role: userProfile.role,
        ...(targetUid ? { targetUserUid: targetUid } : {}),
      });
      await handleRefreshAll();
    },
    [userProfile, handleRefreshAll],
  );

  // Sanitiza e persiste a última aba ativa na sessão respeitando RBAC
  useEffect(() => {
    if (!role) return;
    const safe = sanitizePanelRouteForRole(
      { activeHub, processosTab, financeiroTab, configTab },
      role,
    );
    if (safe.activeHub !== activeHub) setActiveHub(safe.activeHub);
    if (safe.processosTab !== processosTab) setProcessosTab(safe.processosTab);
    if (safe.financeiroTab !== financeiroTab) setFinanceiroTab(safe.financeiroTab);
    if (safe.configTab !== configTab) setConfigTab(safe.configTab);
    savePanelRouteSnapshot(safe);
  }, [role, activeHub, processosTab, financeiroTab, configTab]);

  // Atalhos de teclado: "/" ou Ctrl+K abre busca global; "?" abre guia; Alt+1..6 navega entre hubs; Esc fecha popovers
  useEffect(() => {
    const isTypingInField = () => {
      const el = document.activeElement;
      if (!el) return false;
      const tag = el.tagName;
      return (
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) ||
        (el as HTMLElement).isContentEditable
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShortcutsModalOpen(false);
        setGlobalSearchOpen(true);
      } else if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !isTypingInField()) {
        e.preventDefault();
        setShortcutsModalOpen(false);
        setGlobalSearchOpen(true);
      } else if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey && !isTypingInField()) {
        e.preventDefault();
        setGlobalSearchOpen(false);
        setShortcutsModalOpen((prev) => !prev);
      } else if (e.altKey && !e.ctrlKey && !e.metaKey && !isTypingInField()) {
        if (e.key === '7' && role === 'admin') {
          e.preventDefault();
          setActiveHub('config');
          setConfigTab('prospeccao_b2b');
          setSelectedCaseId(null);
          setMobileMenuOpen(false);
          return;
        }
        if (e.key === '8' && role === 'admin') {
          e.preventDefault();
          setActiveHub('config');
          setConfigTab((prev) => (prev.startsWith('admin_') ? prev : 'admin_lembretes'));
          setSelectedCaseId(null);
          setMobileMenuOpen(false);
          return;
        }
        const keyMap: Record<string, PanelHubId> = {
          '1': 'hoje',
          '2': 'funil',
          '3': 'leads',
          '4': 'processos',
          '5': 'agenda',
          '6': 'financeiro',
        };
        const targetHub = keyMap[e.key];
        if (targetHub) {
          if (targetHub === 'financeiro' && role !== 'admin' && role !== 'consultor') return;
          e.preventDefault();
          setActiveHub(targetHub);
          if (targetHub !== 'processos') setSelectedCaseId(null);
          setMobileMenuOpen(false);
        }
      } else if (e.key === 'Escape') {
        setGlobalSearchOpen(false);
        setQuickCreateOpen(false);
        setShortcutsModalOpen(false);
        setMobileMenuOpen(false);
        setPanelDrawerClientId(null);
        setPanelDrawerCaseId(null);
        setNotifDrawerOpen(false);
      }
    };
    const onMouseDown = (e: MouseEvent) => {
      if (quickCreateRef.current && !quickCreateRef.current.contains(e.target as Node)) {
        setQuickCreateOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onMouseDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onMouseDown);
    };
  }, [role]);

  useEffect(() => {
    if (globalSearchOpen) {
      setSelectedCommandIndex(0);
      setTimeout(() => searchInputRef.current?.focus(), 40);
    } else {
      setGlobalQuery('');
      setCommandScope('todos');
      setSelectedCommandIndex(0);
    }
  }, [globalSearchOpen]);

  useEffect(() => {
    setSelectedCommandIndex(0);
  }, [globalQuery, commandScope]);

  const handleLogWhatsApp = async (
    clientId: string | undefined,
    caseId: string | undefined,
    assunto: string,
    mensagem: string,
  ) => {
    if (!userProfile) return;
    const id = makeId('comm');
    await saveDocumentAudited(
      'communicationLogs',
      id,
      {
        id,
        canal: 'WhatsApp',
        assunto,
        mensagem,
        clientId: clientId || '',
        caseId: caseId || '',
        autorNome: userProfile.nome || userProfile.email,
        createdAt: new Date().toISOString(),
      },
      true,
      userProfile.role,
      'comunicacao_whatsapp',
    );
    await handleRefreshAll();
  };

  const handleNotifyClientFromAlert = useCallback(
    async (item: StaffAutoNotification) => {
      if (!userProfile || !item.clientId || !item.portalTitle || !item.portalMessage) return;
      await notifyClientProcessUpdate({
        clientId: item.clientId,
        caseId: item.caseId,
        titulo: item.portalTitle,
        mensagem: item.portalMessage,
        tipo: item.category === 'documento' ? 'documento' : 'prazo',
        criadoPorUid: userProfile.uid,
        criadoPorNome: userProfile.nome || userProfile.email,
      });
    },
    [userProfile],
  );

  const handleSendWhatsAppFromAlert = useCallback(
    async (item: StaffAutoNotification) => {
      if (!item.clientWhatsapp || !item.whatsappMessage) return;
      openExternalSafe(buildWhatsAppUrl(item.clientWhatsapp, item.whatsappMessage));
      await handleLogWhatsApp(
        item.clientId,
        item.caseId,
        `Alerta Automático: ${item.titulo}`,
        item.whatsappMessage,
      );
    },
    [handleLogWhatsApp],
  );

  const handleCreateDeadlineFromAlert = useCallback(
    async (item: StaffAutoNotification) => {
      if (!userProfile || !item.targetDateIso || !item.deadlineTypeSuggestion) return;
      const id = makeId('dl');
      const nowIso = new Date().toISOString();
      await saveDocumentAudited(
        'deadlines',
        id,
        {
          id,
          titulo: item.titulo.slice(0, 180),
          tipo: item.deadlineTypeSuggestion,
          dataLimite: item.targetDateIso,
          clientId: item.clientId || '',
          caseId: item.caseId || '',
          concluido: false,
          notas: `${item.descricao} (${item.legalBasis})`.slice(0, 800),
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        true,
        userProfile.role,
        'criar_prazo_notificacao',
      );
      await handleRefreshAll();
    },
    [userProfile, handleRefreshAll],
  );

  const handleEmailLogsCreated = useCallback((newLogs: CommunicationLog[]) => {
    if (!newLogs || newLogs.length === 0) return;
    setWorkspace((prev) => {
      if (!prev) return prev;
      const existingIds = new Set(prev.communicationLogs.map((l) => l.id));
      const fresh = newLogs.filter((l) => !existingIds.has(l.id));
      if (fresh.length === 0) return prev;
      return {
        ...prev,
        communicationLogs: [...fresh, ...prev.communicationLogs],
      };
    });
  }, []);

  const handleQuickToggleTask = async (task: Task) => {
    if (!userProfile) return;
    const nextStatus = task.status === 'Concluída' ? 'Pendente' : 'Concluída';
    await saveDocumentAudited(
      'tasks',
      task.id,
      { ...task, status: nextStatus },
      false,
      userProfile.role,
      'concluir_tarefa_painel',
      task,
    );
    await handleRefreshAll();
  };

  const handleQuickAdvanceCase = async (caseId: string, nextSubStage: number) => {
    if (!userProfile || !effectiveWorkspace) return;
    const currentCase = effectiveWorkspace.cases.find((c) => c.id === caseId);
    if (!currentCase) return;
    await saveDocumentAudited(
      'cases',
      caseId,
      {
        ...currentCase,
        etapaPipeline: nextSubStage,
        updatedAt: new Date().toISOString(),
      },
      false,
      userProfile.role,
      'avancar_etapa_tramite_rapido',
      currentCase,
    );
    await handleRefreshAll();
  };

  const pushRecentCase = useCallback((caseId: string, label: string) => {
    setRecents((prev) => {
      const next = pushRecentCaseRecord(prev, { id: `case_${caseId}`, label, caseId }, 5);
      saveRecentCases(next);
      return next;
    });
  }, []);

  const handleSelectHub = useCallback((hub: PanelHubId) => {
    setActiveHub(hub);
    if (hub !== 'processos') {
      setSelectedCaseId(null);
      setRequestedCaseTab(null);
      setRequestedStageFilter(null);
    }
    setMobileMenuOpen(false);
  }, []);

  const handleNavigateLegacySection = useCallback(
    (legacySec: LegacyPanelSection) => {
      const resolved = resolveLegacyPanelRoute(legacySec, role);
      setActiveHub(resolved.hub);
      if (resolved.processosTab) setProcessosTab(resolved.processosTab);
      if (resolved.financeiroTab) setFinanceiroTab(resolved.financeiroTab);
      if (resolved.configTab) setConfigTab(resolved.configTab);
      if (resolved.hub !== 'processos' || resolved.processosTab !== 'casos') {
        setSelectedCaseId(null);
      }
      setMobileMenuOpen(false);
    },
    [role],
  );

  const handleOpenCase = useCallback(
    (caseId: string, targetTab?: 'resumo' | 'comunicacao') => {
      setSelectedCaseId(caseId);
      setActiveHub('processos');
      setProcessosTab('casos');
      if (targetTab) {
        setRequestedCaseTab({ caseId, tab: targetTab, seq: Date.now() });
      }
      const c = effectiveWorkspace?.cases.find((x) => x.id === caseId);
      if (c) pushRecentCase(caseId, c.titulo);
      setMobileMenuOpen(false);
    },
    [effectiveWorkspace, pushRecentCase],
  );

  const handleOpenChecklist = useCallback((caseId?: string) => {
    if (caseId) setSelectedCaseId(caseId);
    setActiveHub('processos');
    setProcessosTab('checklist');
    setMobileMenuOpen(false);
  }, []);

  const handleOpenFunnelStage = useCallback((stageId: MacroFunnelStageId) => {
    if (stageId === 'diagnostico' || stageId === 'proposta') {
      setActiveHub('leads');
      setSelectedCaseId(null);
    } else {
      setActiveHub('processos');
      setProcessosTab('casos');
      setSelectedCaseId(null);
      setRequestedStageFilter({ stageId, seq: Date.now() });
    }
    setMobileMenuOpen(false);
  }, []);

  const [requestedPartnerQuickCreateSeq, setRequestedPartnerQuickCreateSeq] = useState(0);
  const [onboardingWizardOpen, setOnboardingWizardOpen] = useState(false);
  const [onboardingWizardLead, setOnboardingWizardLead] = useState<Lead | null>(null);

  const handleOpenOnboardingWizard = useCallback((lead?: Lead | null) => {
    setQuickCreateOpen(false);
    setOnboardingWizardLead(lead || null);
    setOnboardingWizardOpen(true);
  }, []);

  const triggerQuickCreate = useCallback(
    (action: 'new_case' | 'new_client' | 'new_partner' | 'agenda' | 'contratos' | 'financeiro') => {
      setQuickCreateOpen(false);
      if (action === 'new_case') {
        setNewCaseWizardOpen(true);
      } else if (action === 'new_client') {
        handleOpenOnboardingWizard(null);
      } else if (action === 'new_partner') {
        setActiveHub('config');
        setConfigTab('parceiros');
        setSelectedCaseId(null);
        setRequestedPartnerQuickCreateSeq(Date.now());
      } else {
        handleNavigateLegacySection(action);
      }
    },
    [handleNavigateLegacySection, handleOpenOnboardingWizard],
  );

  const visibleHubs = useMemo(() => getVisiblePanelHubs(role), [role]);
  const visibleWorkflowStages = useMemo(() => getVisibleWorkflowStages(role), [role]);
  const visibleDocumentacaoTabs = useMemo(() => getVisibleDocumentacaoSubTabs(role), [role]);
  const visibleFinanceiroTabs = useMemo(() => getVisibleFinanceiroSubTabs(role), [role]);
  const visibleConfigTabs = useMemo(() => getVisibleConfigSubTabs(role), [role]);
  const activeStageId = useMemo(
    () => resolveActiveWorkflowStage(activeHub, processosTab),
    [activeHub, processosTab],
  );

  const handleSelectWorkflowStage = useCallback((stage: OperationalWorkflowStage) => {
    setActiveHub(stage.hub);
    setSelectedCaseId(null);
    setRequestedCaseTab(null);
    setRequestedStageFilter(null);
    if (stage.processosTab) {
      setProcessosTab(stage.processosTab);
    }
    if (stage.financeiroTab) {
      setFinanceiroTab(stage.financeiroTab);
    }
    setMobileMenuOpen(false);
  }, []);

  const unreadChatCount = useMemo(
    () => countUnreadChatForStaff(effectiveWorkspace?.communicationLogs || []),
    [effectiveWorkspace],
  );

  const firstPendingChatThread = useMemo(() => {
    if (!effectiveWorkspace) return null;
    const threads = getPendingClientChatThreads(
      effectiveWorkspace.communicationLogs,
      effectiveWorkspace.clients,
      effectiveWorkspace.cases,
    );
    return threads.find((t) => t.caseId) || null;
  }, [effectiveWorkspace]);

  const staffDeadlineNotifs = useMemo(
    () =>
      collectStaffDeadlineNotifications({
        cases: effectiveWorkspace?.cases || [],
        clients: effectiveWorkspace?.clients || [],
        dependents: effectiveWorkspace?.dependents || [],
        docs: effectiveWorkspace?.caseDocuments || [],
        deadlines: effectiveWorkspace?.deadlines || [],
        tasks: effectiveWorkspace?.tasks || [],
        leads: effectiveWorkspace?.leads || [],
        legalSources,
        visaRequirements,
        renewalWindowDays: staffNotifPrefs.renewalWindowDays,
        legalReviewDays: empresa.diasAlertaRevisaoLegal || 60,
      }),
    [
      effectiveWorkspace?.cases,
      effectiveWorkspace?.clients,
      effectiveWorkspace?.dependents,
      effectiveWorkspace?.caseDocuments,
      effectiveWorkspace?.deadlines,
      effectiveWorkspace?.tasks,
      effectiveWorkspace?.leads,
      legalSources,
      visaRequirements,
      staffNotifPrefs.renewalWindowDays,
      empresa.diasAlertaRevisaoLegal,
    ],
  );

  const unreadStaffDeadlineNotifs = useMemo(
    () => getUnreadStaffNotifications(staffDeadlineNotifs.items, staffNotifPrefs),
    [staffDeadlineNotifs.items, staffNotifPrefs],
  );

  const hasCriticalUnreadDeadlineNotifs = useMemo(
    () => unreadStaffDeadlineNotifs.some((item) => item.severity === 'critico'),
    [unreadStaffDeadlineNotifs],
  );

  useEffect(() => {
    if (!staffNotifPrefs.browserPushEnabled || !isStaff) return;
    const criticalUnread = unreadStaffDeadlineNotifs
      .filter((item) => item.severity === 'critico')
      .slice(0, 3);
    for (const alert of criticalUnread) {
      void showBrowserProcessNotification({
        id: `staff-alert-${alert.fingerprint}`,
        title: `${alert.countdownLabel} — ${alert.titulo}`,
        body: `${alert.clientName ? `${alert.clientName}: ` : ''}${alert.descricao}`,
        url: '/painel',
      });
    }
  }, [staffNotifPrefs.browserPushEnabled, isStaff, unreadStaffDeadlineNotifs]);

  const hubBadges = useMemo(() => {
    const legalAttention = countLegalReviewPending(legalSources, empresa.diasAlertaRevisaoLegal || 90).totalAttention;
    if (!effectiveWorkspace) {
      return {
        hoje: 0,
        funil: 0,
        leads: 0,
        clientes: 0,
        processos: 0,
        agenda: 0,
        financeiro: 0,
        assinaturasPendentes: 0,
        simulador: 0,
        config: role === 'assistente' ? 0 : legalAttention,
        checklist: 0,
        docsToCheck: 0,
        legal: legalAttention,
        parceiros: 0,
      };
    }
    const openTasks = effectiveWorkspace.tasks.filter((t) => t.status !== 'Concluída').length;
    const urgentDeadlines = effectiveWorkspace.deadlines.filter((d) => {
      if (d.concluido) return false;
      const diff = daysUntilDate(d.dataLimite);
      return diff !== null && diff <= 15;
    }).length;
    const newLeads = effectiveWorkspace.leads.filter((l) => l.statusFunil === 'Novo').length;
    const activeLeadsCount = effectiveWorkspace.leads.filter(
      (l) => l.statusFunil !== 'Perdido' && l.statusFunil !== 'Fechado' && !l.convertedCaseId,
    ).length;
    const activeClientsCount = effectiveWorkspace.clients.filter((c) => !c.arquivado).length;
    const simulatorReleasedCount = effectiveWorkspace.clients.filter(
      (c) => !c.arquivado && c.simuladorSermigLiberado === true,
    ).length;
    const activeCasesList = effectiveWorkspace.cases.filter((c) => !c.arquivado);
    const activeCaseIds = new Set(activeCasesList.map((c) => c.id));
    const pendingChecklist = effectiveWorkspace.caseDocuments.filter(
      (d) => activeCaseIds.has(d.caseId) && d.status !== 'Aprovado',
    ).length;
    const docsToCheck = effectiveWorkspace.caseDocuments.filter(
      (d) => d.status === 'Enviado' || d.status === 'Em análise',
    ).length;
    const openProposals = effectiveWorkspace.partnerProposals.filter((p) => {
      const st = normalizePartnerProposalStatus(p.status);
      return st === 'Pendente' || st === 'Em Análise';
    }).length;
    const contractMetrics = computeContractSignatureMetrics(
      buildContractSignatureRows(
        effectiveWorkspace.generatedDocuments,
        effectiveWorkspace.clients,
        effectiveWorkspace.cases,
      ),
    );

    const urgenciasCount = calcularUrgencias({
      cases: effectiveWorkspace.cases,
      clients: effectiveWorkspace.clients,
      docs: effectiveWorkspace.caseDocuments,
      deadlines: effectiveWorkspace.deadlines,
      financialRecords: role === 'assistente' ? [] : effectiveWorkspace.financialRecords,
      role: role || 'consultor',
    }).length;
    const overdueFinancials = effectiveWorkspace.financialRecords.filter((f) => {
      if (f.status === 'Pago') return false;
      if (f.status === 'Atrasado') return true;
      const diff = daysUntilDate(f.vencimento);
      return diff !== null && diff < 0;
    }).length;

    return {
      hoje: urgenciasCount,
      funil: activeLeadsCount + activeCasesList.length,
      leads: newLeads,
      clientes: activeClientsCount,
      processos: activeCasesList.length,
      agenda: openTasks + urgentDeadlines,
      financeiro: overdueFinancials + contractMetrics.pendentes,
      assinaturasPendentes: contractMetrics.pendentes,
      simulador: simulatorReleasedCount,
      config: role === 'assistente' ? 0 : legalAttention + openProposals,
      checklist: pendingChecklist,
      docsToCheck,
      legal: legalAttention,
      parceiros: openProposals,
    };
  }, [effectiveWorkspace, legalSources, empresa.diasAlertaRevisaoLegal, role]);

  const stageCadence = useMemo(
    () =>
      computeStageCadenceSnapshot({
        role,
        leads: effectiveWorkspace?.leads || [],
        budgets: effectiveWorkspace?.budgets || [],
        financialRecords: effectiveWorkspace?.financialRecords || [],
        generatedDocuments: effectiveWorkspace?.generatedDocuments || [],
        clients: effectiveWorkspace?.clients || [],
        cases: effectiveWorkspace?.cases || [],
        docs: effectiveWorkspace?.caseDocuments || [],
        deadlines: effectiveWorkspace?.deadlines || [],
        tasks: effectiveWorkspace?.tasks || [],
        appointments: effectiveWorkspace?.appointments || [],
      }),
    [role, effectiveWorkspace],
  );

  const STAGE_ICONS: Record<OperationalStageId, React.ReactNode> = {
    etapa_1_leads: <UserCheck className="w-4 h-4 shrink-0" />,
    etapa_2_comercial: <DollarSign className="w-4 h-4 shrink-0" />,
    etapa_3_clientes: <Users className="w-4 h-4 shrink-0" />,
    etapa_4_documentos: <CheckSquare className="w-4 h-4 shrink-0" />,
    etapa_5_processos: <Briefcase className="w-4 h-4 shrink-0" />,
    etapa_6_prazos: <CalendarClock className="w-4 h-4 shrink-0" />,
  };

  const commandItems = useMemo<CommandPaletteItem[]>(() => {
    if (!effectiveWorkspace) return [];
    return buildCommandPaletteItems({
      query: globalQuery,
      role,
      isDark,
      visibleHubs,
      visibleStages: visibleWorkflowStages,
      cases: effectiveWorkspace.cases,
      clients: effectiveWorkspace.clients,
      leads: effectiveWorkspace.leads,
      tasks: effectiveWorkspace.tasks,
      docs: effectiveWorkspace.caseDocuments,
      legalSources,
      partners: effectiveWorkspace.partners,
      recentCases: recents,
      scope: commandScope,
      maxResults: 16,
    });
  }, [
    effectiveWorkspace,
    globalQuery,
    role,
    isDark,
    visibleHubs,
    visibleWorkflowStages,
    legalSources,
    recents,
    commandScope,
  ]);

  const executeCommandItem = useCallback(
    (item: CommandPaletteItem) => {
      setGlobalSearchOpen(false);
      switch (item.action.type) {
        case 'hub':
          handleSelectHub(item.action.hubId);
          break;
        case 'stage':
          handleSelectWorkflowStage(item.action.stage);
          break;
        case 'quick_create':
          triggerQuickCreate(item.action.action);
          break;
        case 'legacy':
          handleNavigateLegacySection(item.action.section);
          break;
        case 'config_tab':
          setActiveHub('config');
          setConfigTab(item.action.tab);
          setSelectedCaseId(null);
          setMobileMenuOpen(false);
          break;
        case 'case':
          handleOpenCase(item.action.caseId);
          break;
        case 'toggle_theme':
          handleTogglePanelTheme();
          break;
        case 'refresh':
          void handleRefreshAll();
          break;
      }
    },
    [
      handleSelectHub,
      handleSelectWorkflowStage,
      triggerQuickCreate,
      handleNavigateLegacySection,
      handleOpenCase,
      handleTogglePanelTheme,
      handleRefreshAll,
    ],
  );

  const handleCommandPaletteKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (commandItems.length === 0) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedCommandIndex((prev) => (prev + 1) % commandItems.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedCommandIndex((prev) => (prev - 1 + commandItems.length) % commandItems.length);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const activeItem = commandItems[selectedCommandIndex] || commandItems[0];
        if (activeItem) executeCommandItem(activeItem);
      }
    },
    [commandItems, selectedCommandIndex, executeCommandItem],
  );

  if (authLoading) {
    return (
      <div className={`min-h-screen flex items-center justify-center bg-[var(--color-bg)] text-sm text-slate-600 dark:text-slate-300 ${panelThemeClass}`}>
        Verificando credenciais da equipe...
      </div>
    );
  }

  if (!userProfile || !isStaff) {
    return (
      <div className={`min-h-screen flex items-center justify-center p-6 bg-[var(--color-bg)] ${panelThemeClass}`}>
        <div
          className="border border-[#E5DFD2] dark:border-[#1C324B] max-w-md w-full overflow-hidden shadow-[0_16px_42px_rgba(11,31,51,0.1)]"
          style={{ backgroundColor: 'var(--color-surface)', borderRadius: 'var(--radius-card, 16px)' }}
        >
          <BrandRibbon className="h-[3px] w-full" />
          <div className="p-8 sm:p-10 text-center space-y-5">
            <div className="mx-auto flex justify-center">
              <BrandLogo
                src={empresa.faviconUrl}
                alt={empresa.nome_empresa}
                variant={isDark ? 'emblem-dark' : 'emblem'}
                imgClassName="h-14 w-14 object-contain"
              />
            </div>
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8C6D14] dark:text-[#E5C76B]">
                Consultoria Migratória · Área Restrita
              </p>
              <h1 className="font-display text-2xl font-bold tracking-tight text-[#0B1F33] dark:text-slate-100">
                Painel Interno da Equipe
              </h1>
              <p className="text-sm text-[#4A5A6D] dark:text-slate-400 leading-relaxed">
                Acesso exclusivo para consultores e administradores ativos da {empresa.nome_empresa}.
              </p>
              {userProfile && (
                <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/50 rounded-lg px-3 py-2">
                  Sessão atual: <strong>{userProfile.email}</strong> · Perfil: <strong>{ROLE_DISPLAY[userProfile.role] || userProfile.role}</strong> · Status: <strong>{userProfile.status}</strong>.
                </p>
              )}
            </div>
            <div className="flex flex-col sm:flex-row justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('/entrar-equipe')}
                className="px-5 py-2.5 rounded-lg text-xs font-semibold text-white transition-all duration-150 hover:opacity-95 shadow-[0_2px_8px_rgba(11,31,51,0.2)]"
                style={{ backgroundColor: 'var(--color-primary)' }}
              >
                Entrar como Equipe
              </button>
              {userProfile && (
                <button
                  type="button"
                  onClick={() => void logout().then(() => onNavigate('/entrar-equipe'))}
                  className="px-5 py-2.5 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] text-xs font-semibold text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-slate-800 transition-colors"
                >
                  Trocar conta
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('/')}
                className="px-5 py-2.5 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] text-xs font-semibold text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-slate-800 transition-colors"
              >
                Voltar ao Site
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const activeHubMeta = visibleHubs.find((h) => h.id === activeHub);
  const activeCaseTitle = selectedCaseId
    ? effectiveWorkspace?.cases.find((c) => c.id === selectedCaseId)?.titulo
    : null;
  const activeLogoUrl = panelTheme === 'dark' && empresa.logoDarkUrl ? empresa.logoDarkUrl : empresa.logoUrl;

  const activeStageItem = activeStageId ? stageCadence.byStageId[activeStageId] || null : null;
  const activeSubTabLabel =
    activeStageId === 'etapa_4_documentos'
      ? visibleDocumentacaoTabs.find((t) => t.id === processosTab)?.label ?? null
      : activeHub === 'financeiro'
        ? visibleFinanceiroTabs.find((t) => t.id === financeiroTab)?.label ?? null
        : activeHub === 'config'
          ? visibleConfigTabs.find((t) => t.id === configTab)?.label ?? null
          : null;
  const breadcrumb = buildStageBreadcrumb({
    activeHub,
    activeHubLabel:
      activeHub === 'config'
        ? configTab === 'presenca'
          ? 'Visão Geral'
          : configTab.startsWith('admin_')
            ? 'Configurações'
            : 'Rede & Ferramentas'
        : activeHubMeta?.label || 'Hoje',
    activeStageItem,
    activeSubTabLabel,
    activeCaseTitle: activeCaseTitle ?? null,
  });

  return (
    <div className={`min-h-screen lg:h-screen lg:overflow-hidden flex overflow-x-clip bg-[var(--color-bg)] text-[#0B1F33] dark:text-slate-100 transition-colors ${panelThemeClass}`}>
      {/* Sidebar Desktop Enxuta e Fixa no Viewport */}
      <aside
        data-testid="panel-fixed-sidebar"
        className={`hidden lg:flex lg:flex-col lg:h-screen overflow-hidden bg-white dark:bg-[#0D1422] border-r border-slate-200 dark:border-[#1E2E47] shrink-0 no-print transition-all ${
          sidebarCollapsed ? 'lg:w-[76px]' : 'lg:w-60 xl:w-64'
        }`}
      >
        <BrandRibbon className="h-[3px] w-full shrink-0" />
        <div className="h-14 px-3.5 border-b border-slate-200 dark:border-[#1E2E47] flex items-center justify-between gap-2">
          <button type="button" onClick={() => onNavigate('/')} className="flex items-center gap-2 text-left min-w-0 overflow-hidden">
            {!sidebarCollapsed && shouldUseInstitutionalMark(activeLogoUrl) ? (
              <InstitutionalBrandMark
                tone={panelTheme === 'dark' ? 'dark' : 'light'}
                size="compact"
                showSubtitle={false}
              />
            ) : (
              <BrandLogo
                src={sidebarCollapsed ? empresa.faviconUrl : activeLogoUrl}
                alt={empresa.nome_empresa}
                brandShortName={empresa.nome_empresa.split('–')[0].trim()}
                variant={
                  sidebarCollapsed
                    ? panelTheme === 'dark'
                      ? 'emblem-dark'
                      : 'emblem'
                    : panelTheme === 'dark'
                      ? 'dark'
                      : 'light'
                }
                imgClassName={sidebarCollapsed ? 'h-9 w-9 object-contain shrink-0' : 'h-8 w-auto max-w-[148px] xl:max-w-[172px] object-contain shrink-0'}
              />
            )}
          </button>
          <button
            type="button"
            onClick={handleToggleSidebarCollapsed}
            aria-label={sidebarCollapsed ? 'Expandir barra lateral' : 'Recolher barra lateral'}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-[#1E2E47] text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#142034] shrink-0 transition-colors"
          >
            {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-3.5 overflow-y-auto" aria-label="Navegação principal do painel">
          {/* Bloco 1: Principal (Hoje + Funil Kanban) */}
          <div className="space-y-1">
            {!sidebarCollapsed && (
              <p className="px-3 pb-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-[#C9A86A]">
                Principal
              </p>
            )}
            {visibleHubs
              .filter((h) => h.id === 'hoje' || h.id === 'funil')
              .map((hub) => {
                const isActive = activeHub === hub.id;
                const badge = hubBadges[hub.id];
                return (
                  <button
                    key={hub.id}
                    type="button"
                    title={hub.description}
                    onClick={() => handleSelectHub(hub.id)}
                    className={`w-full flex items-center ${
                      sidebarCollapsed ? 'justify-center px-2' : 'justify-between gap-2 px-3'
                    } py-2 rounded-lg text-[13px] font-medium transition-colors ${
                      isActive
                        ? 'text-white font-semibold shadow-[0_4px_12px_rgba(11,31,51,0.16)]'
                        : 'text-[#4A5A6D] dark:text-slate-300 hover:bg-[#FAF9F6] dark:hover:bg-[#142942] hover:text-[#0B1F33] dark:hover:text-white'
                    }`}
                    style={isActive ? { backgroundColor: 'var(--color-primary)' } : undefined}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className={isActive ? 'text-[#E5C76B]' : ''}>{HUB_ICONS[hub.id]}</span>
                      {!sidebarCollapsed && <span className="truncate whitespace-nowrap">{hub.label}</span>}
                    </span>
                    {!sidebarCollapsed && badge > 0 && (
                      <span
                        className={`font-mono text-xs font-bold tabular-nums shrink-0 ${
                          isActive ? 'text-[#E5C76B]' : 'text-[#8C6D14] dark:text-slate-400'
                        }`}
                      >
                        {badge}
                      </span>
                    )}
                  </button>
                );
              })}
          </div>

          {/* Bloco 2: Fluxo Operacional em Ordem Cronológica de Etapas (1 a N) */}
          <div className="pt-3 border-t border-[#E5DFD2] dark:border-[#1C324B] space-y-1">
            {!sidebarCollapsed && (
              <div className="px-3 pb-0.5 flex items-center justify-between gap-2">
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-[#C9A86A]">
                  Fluxo de Trabalho
                </p>
                <span className="font-mono text-[10px] font-semibold text-slate-400 dark:text-slate-500 tabular-nums">
                  1 → {stageCadence.stages.length}
                </span>
              </div>
            )}
            <div className="relative space-y-0.5">
              {stageCadence.stages.map((item) => {
                const { stage, displayStep, volumeCount, tone, statusSummary } = item;
                const isActive = activeStageId === stage.id;
                const countColor = isActive
                  ? 'text-[#E5C76B]'
                  : tone === 'critical'
                    ? 'text-[#C82333] dark:text-red-400'
                    : tone === 'warning'
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-slate-500 dark:text-slate-400';
                return (
                  <button
                    key={stage.id}
                    type="button"
                    aria-current={isActive ? 'step' : undefined}
                    title={`Etapa ${displayStep}: ${stage.label} — ${statusSummary}`}
                    onClick={() => handleSelectWorkflowStage(stage)}
                    className={`w-full flex items-center ${
                      sidebarCollapsed ? 'justify-center px-2' : 'justify-between gap-2 px-2.5'
                    } py-2 rounded-lg text-[13px] font-medium transition-colors ${
                      isActive
                        ? 'text-white font-semibold shadow-[0_4px_12px_rgba(11,31,51,0.16)]'
                        : 'text-[#4A5A6D] dark:text-slate-300 hover:bg-[#FAF9F6] dark:hover:bg-[#142942] hover:text-[#0B1F33] dark:hover:text-white'
                    }`}
                    style={isActive ? { backgroundColor: 'var(--color-primary)' } : undefined}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className={`font-mono text-[11px] font-bold tabular-nums w-5 h-5 rounded flex items-center justify-center shrink-0 ${
                          isActive
                            ? 'bg-[#E5C76B] text-[#0B1523]'
                            : 'bg-slate-100 dark:bg-[#11263D] text-slate-600 dark:text-[#E5C76B]'
                        }`}
                      >
                        {displayStep}
                      </span>
                      {!sidebarCollapsed && <span className="truncate whitespace-nowrap">{stage.shortLabel}</span>}
                    </span>
                    {!sidebarCollapsed && volumeCount > 0 && (
                      <span className={`font-mono text-xs font-bold tabular-nums shrink-0 ${countColor}`}>
                        {volumeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bloco 3: Gestão & Mais Ferramentas (compacto e expansível) */}
          {(() => {
            const onlinePortal = liveActivityDirectory.kpis.onlineInClientPortalCount;
            const onlineTotal = liveActivityDirectory.kpis.onlineNowCount;
            const secondaryActive = isSecondaryStaffToolActive(activeHub, configTab);
            const showSecondaryItems = sidebarCollapsed || moreToolsOpen || secondaryActive;
            const secondaryAlertsCount = countSecondaryToolsAlerts({
              onlinePortalCount: role === 'assistente' ? 0 : onlinePortal,
              pendingPartnersCount: role === 'admin' ? hubBadges.parceiros : 0,
              pendingLegalCount: role === 'assistente' ? 0 : hubBadges.legal,
            });

            type SidebarItem = {
              id: string;
              label: string;
              title: string;
              icon: React.ReactNode;
              active: boolean;
              badge: number;
              badgeText?: string;
              onClick: () => void;
            };

            const primaryAdminItems: SidebarItem[] = [
              ...(role === 'admin'
                ? [
                    {
                      id: 'prospeccao_b2b',
                      label: 'Prospecção B2B',
                      title: 'Busca de empresas reais no Chile e campanhas comerciais',
                      icon: <Send className="w-4 h-4 shrink-0" />,
                      active: activeHub === 'config' && configTab === 'prospeccao_b2b',
                      badge: 0,
                      onClick: () => {
                        setActiveHub('config');
                        setConfigTab('prospeccao_b2b');
                        setSelectedCaseId(null);
                        setMobileMenuOpen(false);
                      },
                    },
                    {
                      id: 'admin',
                      label: 'Configurações',
                      title: 'Lembretes SMTP, Site & Marca, Regras e Equipe',
                      icon: <Settings className="w-4 h-4 shrink-0" />,
                      active: activeHub === 'config' && configTab.startsWith('admin_'),
                      badge: 0,
                      onClick: () => {
                        setActiveHub('config');
                        setConfigTab((prev) => (prev.startsWith('admin_') ? prev : 'admin_lembretes'));
                        setSelectedCaseId(null);
                        setMobileMenuOpen(false);
                      },
                    },
                  ]
                : role === 'consultor'
                  ? [
                      {
                        id: 'parceiros',
                        label: 'Parceiros',
                        title: 'Rede de parceiros credenciados e propostas B2B',
                        icon: <Handshake className="w-4 h-4 shrink-0" />,
                        active: activeHub === 'config' && configTab === 'parceiros',
                        badge: hubBadges.parceiros,
                        onClick: () => {
                          setActiveHub('config');
                          setConfigTab('parceiros');
                          setSelectedCaseId(null);
                          setMobileMenuOpen(false);
                        },
                      },
                    ]
                  : []),
            ];

            const secondaryToolItems: SidebarItem[] = [
              ...(role === 'admin' || role === 'consultor'
                ? [
                    {
                      id: 'presenca',
                      label: 'Acessos & Online',
                      title: 'Usuários cadastrados e quem está no Portal do Cliente agora',
                      icon: (
                        <span className="relative">
                          <Radio className="w-4 h-4 shrink-0" />
                          {onlineTotal > 0 && (
                            <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#0D1422]" />
                          )}
                        </span>
                      ),
                      active: activeHub === 'config' && configTab === 'presenca',
                      badge: onlinePortal > 0 ? onlinePortal : onlineTotal,
                      badgeText:
                        (onlinePortal > 0 ? onlinePortal : onlineTotal) > 0
                          ? `${onlinePortal > 0 ? onlinePortal : onlineTotal} on`
                          : undefined,
                      onClick: handleOpenPresenceMonitor,
                    },
                  ]
                : []),
              ...(role === 'admin'
                ? [
                    {
                      id: 'parceiros',
                      label: 'Parceiros',
                      title: 'Rede de parceiros credenciados e propostas B2B',
                      icon: <Handshake className="w-4 h-4 shrink-0" />,
                      active: activeHub === 'config' && configTab === 'parceiros',
                      badge: hubBadges.parceiros,
                      onClick: () => {
                        setActiveHub('config');
                        setConfigTab('parceiros');
                        setSelectedCaseId(null);
                        setMobileMenuOpen(false);
                      },
                    },
                  ]
                : []),
              ...(role === 'admin' || role === 'consultor'
                ? [
                    {
                      id: 'legal',
                      label: 'Base Legal',
                      title: 'Normas SERMIG/BCN, vistos e vigência',
                      icon: <Scale className="w-4 h-4 shrink-0" />,
                      active: activeHub === 'config' && configTab === 'legal',
                      badge: hubBadges.legal,
                      onClick: () => {
                        setActiveHub('config');
                        setConfigTab('legal');
                        setSelectedCaseId(null);
                        setMobileMenuOpen(false);
                      },
                    },
                  ]
                : []),
              {
                id: 'ferramentas',
                label: 'Calculadoras',
                title: 'Prazos SERMIG, câmbio BRL/CLP e custos no Chile',
                icon: <Calculator className="w-4 h-4 shrink-0" />,
                active: activeHub === 'config' && configTab === 'ferramentas',
                badge: 0,
                onClick: () => {
                  setActiveHub('config');
                  setConfigTab('ferramentas');
                  setSelectedCaseId(null);
                  setMobileMenuOpen(false);
                },
              },
              {
                id: 'simulador',
                label: 'Simulador SERMIG',
                title: 'Simulador do Portal de Entrada SERMIG',
                icon: HUB_ICONS.simulador,
                active: activeHub === 'simulador',
                badge: hubBadges.simulador,
                onClick: () => handleSelectHub('simulador'),
              },
              {
                id: 'apostila_apresentacoes',
                label: 'Manual & PDFs',
                title: 'Manual de uso do painel e apresentações comerciais',
                icon: <BookOpen className="w-4 h-4 shrink-0" />,
                active: activeHub === 'config' && configTab === 'apostila_apresentacoes',
                badge: 0,
                onClick: () => {
                  setActiveHub('config');
                  setConfigTab('apostila_apresentacoes');
                  setSelectedCaseId(null);
                  setMobileMenuOpen(false);
                },
              },
            ];

            const renderNavBtn = (item: SidebarItem) => (
              <button
                key={item.id}
                type="button"
                data-testid={`sidebar-nav-${item.id}`}
                title={item.title}
                onClick={item.onClick}
                className={`w-full flex items-center ${
                  sidebarCollapsed ? 'justify-center px-2' : 'justify-between gap-2 px-3'
                } py-2 rounded-lg text-[13px] font-medium transition-colors ${
                  item.active
                    ? 'text-white font-semibold shadow-[0_4px_12px_rgba(11,31,51,0.16)]'
                    : 'text-[#4A5A6D] dark:text-slate-300 hover:bg-[#FAF9F6] dark:hover:bg-[#142942] hover:text-[#0B1F33] dark:hover:text-white'
                }`}
                style={item.active ? { backgroundColor: 'var(--color-primary)' } : undefined}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className={item.active ? 'text-[#E5C76B]' : ''}>{item.icon}</span>
                  {!sidebarCollapsed && <span className="truncate whitespace-nowrap">{item.label}</span>}
                </span>
                {!sidebarCollapsed && (item.badgeText || item.badge > 0) && (
                  <span
                    className={`font-mono text-xs font-bold tabular-nums shrink-0 ${
                      item.active
                        ? 'text-[#E5C76B]'
                        : item.id === 'presenca'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-[#C82333] dark:text-amber-400'
                    }`}
                  >
                    {item.badgeText || item.badge}
                  </span>
                )}
              </button>
            );

            return (
              <div className="pt-3 border-t border-[#E5DFD2] dark:border-[#1C324B] space-y-1">
                {!sidebarCollapsed && (
                  <p className="px-3 pb-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-[#C9A86A]">
                    Gestão
                  </p>
                )}
                {primaryAdminItems.map(renderNavBtn)}

                {!sidebarCollapsed && (
                  <button
                    type="button"
                    data-testid="sidebar-more-tools-toggle"
                    aria-expanded={showSecondaryItems}
                    onClick={() => {
                      const next = !moreToolsOpen;
                      setMoreToolsOpen(next);
                      saveMoreToolsOpen(next);
                    }}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-slate-500 dark:text-slate-400 hover:bg-[#FAF9F6] dark:hover:bg-[#142942] hover:text-[#0B1F33] dark:hover:text-white transition-colors"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <ChevronDown
                        className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
                          showSecondaryItems ? 'rotate-180' : ''
                        }`}
                      />
                      <span className="truncate">Mais ferramentas</span>
                    </span>
                    {!showSecondaryItems && secondaryAlertsCount > 0 && (
                      <span className="font-mono text-[11px] font-bold tabular-nums text-emerald-700 dark:text-emerald-400 shrink-0">
                        {secondaryAlertsCount}
                      </span>
                    )}
                  </button>
                )}

                {showSecondaryItems && (
                  <div className={sidebarCollapsed ? 'space-y-1' : 'space-y-0.5 pl-1'}>
                    {secondaryToolItems.map(renderNavBtn)}
                  </div>
                )}
              </div>
            );
          })()}

          {!sidebarCollapsed && recents.length > 0 && (
            <div className="pt-3 mt-2 border-t border-slate-200 dark:border-[#1E2E47] space-y-1">
              <p className="px-3 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-[#C9A86A] flex items-center gap-1.5">
                <Clock className="w-3 h-3" /> Recentes
              </p>
              {recents.slice(0, 3).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => handleOpenCase(r.caseId)}
                  className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#142034] hover:text-slate-900 dark:hover:text-white truncate transition-colors"
                >
                  {r.label}
                </button>
              ))}
            </div>
          )}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-[#1E2E47] space-y-2.5 bg-slate-50/50 dark:bg-[#0A111D]/60">
          {!sidebarCollapsed && (
            <div className="px-1 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">{userProfile.nome}</p>
                <p className="text-[11px] font-medium text-[#8C6D14] dark:text-[#E5C77B] truncate tabular-nums">
                  {ROLE_DISPLAY[userProfile.role]}
                  {lastSyncedAt ? ` · ${formatSyncTimeBR(lastSyncedAt)}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/')}
                title="Abrir site público em tela principal"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] text-[10px] font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:border-[#C9A86A]/70 whitespace-nowrap shrink-0 transition-colors"
              >
                <ExternalLink className="w-3 h-3" />
                Site
              </button>
            </div>
          )}

          <div className={`flex items-center gap-1.5 ${sidebarCollapsed ? 'flex-col' : ''}`}>
            <button
              type="button"
              onClick={() => {
                setProfileIdModalOpen(true);
                setMobileMenuOpen(false);
              }}
              title="Meus Docs ID (Câmera)"
              aria-label="Meus Docs ID (Câmera)"
              className="p-2 rounded-lg border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] text-[#8C6D14] dark:text-[#E5C77B] hover:bg-slate-100 dark:hover:bg-[#142034] shrink-0 transition-colors"
            >
              <Camera className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setShortcutsModalOpen(true)}
              title="Atalhos de teclado (?)"
              aria-label="Atalhos de teclado"
              className="p-2 rounded-lg border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#142034] shrink-0 transition-colors"
            >
              <Keyboard className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => void handleForceFullRefresh()}
              disabled={refreshing}
              title={
                lastSyncedAt
                  ? `Última sincronização às ${formatSyncTimeBR(lastSyncedAt)}. Clique para atualizar.`
                  : 'Sincronizar dados agora'
              }
              aria-label="Sincronizar dados agora"
              className="p-2 rounded-lg border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#142034] disabled:opacity-50 shrink-0 transition-colors"
            >
              {justSynced && !refreshing ? (
                <Check className="w-3.5 h-3.5 text-[#1E7E34] dark:text-emerald-400" />
              ) : (
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-[#8C6D14] dark:text-[#E5C77B]' : ''}`} />
              )}
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              title="Sair do painel"
              aria-label="Sair do painel"
              className="flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#142034] whitespace-nowrap overflow-hidden transition-colors"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              {!sidebarCollapsed && <span className="truncate">Sair</span>}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content — rolagem independente da barra lateral fixa */}
      <div
        ref={mainScrollRef}
        className="flex-1 flex flex-col min-w-0 max-w-full lg:h-screen lg:overflow-y-auto overflow-x-clip"
      >
        {/* Barra Contextual Mínima: Breadcrumb à esquerda · Pulso Operacional + Busca + Tema + Ação Primária à direita */}
        <header className="bg-white/95 dark:bg-[#0D1422]/95 backdrop-blur-md border-b border-slate-200 dark:border-[#1E2E47] px-4 sm:px-6 h-12 flex items-center justify-between gap-2 sm:gap-3 no-print sticky top-0 z-30 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Abrir menu do painel"
              className="lg:hidden p-1.5 rounded-lg border border-slate-200 dark:border-[#1E2E47] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#162238] shrink-0"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
            <nav className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 min-w-0 overflow-hidden" aria-label="Localização atual">
              <button
                type="button"
                onClick={() => handleSelectHub('hoje')}
                className="hidden sm:inline hover:text-slate-900 dark:hover:text-slate-100 font-medium whitespace-nowrap shrink-0"
              >
                Painel
              </button>
              <span aria-hidden="true" className="hidden sm:inline shrink-0">/</span>
              <button
                type="button"
                onClick={() => {
                  setSelectedCaseId(null);
                  if (activeStageItem) {
                    handleSelectWorkflowStage(activeStageItem.stage);
                  } else {
                    handleSelectHub(activeHub);
                  }
                }}
                className={`truncate whitespace-nowrap ${
                  !breadcrumb.subLabel && !breadcrumb.caseLabel
                    ? 'font-bold text-[#0B1F33] dark:text-slate-100'
                    : 'hover:text-[#0B1F33] dark:hover:text-slate-100'
                }`}
              >
                {breadcrumb.sectionLabel}
              </button>
              {breadcrumb.subLabel && !breadcrumb.caseLabel && (
                <>
                  <span aria-hidden="true" className="shrink-0">/</span>
                  <span
                    className="font-bold text-[#0B1F33] dark:text-slate-100 truncate whitespace-nowrap"
                    title={breadcrumb.subLabel}
                  >
                    {breadcrumb.subLabel}
                  </span>
                </>
              )}
              {breadcrumb.caseLabel && (
                <>
                  <span aria-hidden="true" className="shrink-0">/</span>
                  <span
                    className="font-bold text-[#8C6D14] dark:text-[#E5C76B] truncate min-w-0"
                    title={breadcrumb.caseLabel}
                  >
                    {breadcrumb.caseLabel}
                  </span>
                </>
              )}
            </nav>
          </div>

          <div className="flex items-center justify-end gap-1.5 sm:gap-2 shrink-0">
            {hubBadges.docsToCheck > 0 && (
              <button
                type="button"
                onClick={() => handleOpenChecklist()}
                title="Documentos enviados por clientes aguardando conferência"
                className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-blue-200 dark:border-blue-800/70 bg-blue-50 dark:bg-blue-950/45 text-blue-900 dark:text-blue-200 text-xs font-semibold hover:bg-blue-100 dark:hover:bg-blue-950/70 whitespace-nowrap transition-colors"
              >
                <CheckSquare className="w-3.5 h-3.5 shrink-0" />
                <span>Conferir</span>
                <span className="font-mono tabular-nums">{hubBadges.docsToCheck}</span>
              </button>
            )}

            {unreadChatCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (firstPendingChatThread?.caseId) {
                    handleOpenCase(firstPendingChatThread.caseId, 'comunicacao');
                  } else {
                    handleSelectHub('hoje');
                  }
                }}
                title="Responder dúvida enviada no Portal do Cliente"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/45 text-amber-900 dark:text-amber-200 text-xs font-semibold hover:bg-amber-100 dark:hover:bg-amber-950/70 whitespace-nowrap transition-colors"
              >
                <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Portal</span>
                <span className="font-mono tabular-nums">{unreadChatCount}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setNotifDrawerOpen(true)}
              data-testid="panel-deadline-notifications-btn"
              title="Central automática de notificações de prazos críticos e renovações de vistos"
              aria-label={`Notificações de prazos e renovações (${unreadStaffDeadlineNotifs.length} não lidas)`}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                hasCriticalUnreadDeadlineNotifs
                  ? 'border-red-300 dark:border-red-800/80 bg-red-50 dark:bg-red-950/45 text-[#C82333] dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/70'
                  : unreadStaffDeadlineNotifs.length > 0
                    ? 'border-amber-300 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-950/65'
                    : 'border-[#DDD6C7] dark:border-[#263652] bg-white dark:bg-[#111C30] text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#16243A]'
              }`}
            >
              <Bell className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden md:inline">Alertas</span>
              <span className="font-mono tabular-nums">{unreadStaffDeadlineNotifs.length}</span>
            </button>

            <button
              type="button"
              onClick={() => setGlobalSearchOpen(true)}
              className="inline-flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#263652] bg-[#FAF9F6] dark:bg-[#111C30] text-xs text-[#4A5A6D] dark:text-slate-200 hover:bg-white dark:hover:bg-[#16243A] whitespace-nowrap transition-colors"
              aria-label="Paleta de comandos e busca rápida (pressione barra ou Ctrl+K)"
            >
              <Search className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C76B]" />
              <span className="hidden sm:inline">Buscar...</span>
              <kbd className="hidden md:inline px-1.5 py-0.5 text-[10px] font-mono bg-white dark:bg-[#0D1422] border border-[#DDD6C7] dark:border-[#263652] text-[#4A5A6D] dark:text-slate-300 rounded">
                Ctrl+K
              </kbd>
            </button>

            <button
              type="button"
              onClick={handleTogglePanelTheme}
              data-testid="panel-header-theme-toggle"
              aria-label={isDark ? 'Alternar para Modo Claro' : 'Alternar para Modo Noturno'}
              aria-pressed={isDark}
              title={isDark ? 'Modo Noturno ativo — clique para Modo Claro' : 'Modo Claro ativo — clique para Modo Noturno'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#263652] bg-white dark:bg-[#111C30] text-xs font-semibold text-[#0B1F33] dark:text-slate-100 hover:bg-[#FAF9F6] dark:hover:bg-[#16243A] whitespace-nowrap shrink-0 transition-colors"
            >
              {isDark ? (
                <Sun className="w-3.5 h-3.5 text-[#E5C76B] shrink-0" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-[#0F3D91] shrink-0" />
              )}
              <span className="hidden md:inline">{isDark ? 'Claro' : 'Noturno'}</span>
            </button>

            <div className="relative" ref={quickCreateRef}>
              <button
                type="button"
                onClick={() => setQuickCreateOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:opacity-95"
                style={{ backgroundColor: 'var(--color-primary)' }}
              >
                <Plus className="w-3.5 h-3.5 text-[#E5C76B] dark:text-white" />
                <span>Novo</span>
              </button>
              {quickCreateOpen && (
                <div
                  role="menu"
                  aria-label="Criar novo registro"
                  className="absolute right-0 mt-1.5 w-60 bg-white dark:bg-[#0D1422] border border-[#E5DFD2] dark:border-[#1E2E47] rounded-xl shadow-xl p-1.5 z-40 text-xs space-y-0.5"
                >
                  {(role === 'admin' || role === 'consultor') && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => triggerQuickCreate('new_client')}
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#FAF9F6] dark:hover:bg-[#142942] font-semibold text-[#0B1F33] dark:text-slate-100"
                    >
                      Novo Cliente + Processo
                    </button>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => triggerQuickCreate('new_case')}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#FAF9F6] dark:hover:bg-[#142942] font-medium text-[#0B1F33] dark:text-slate-200"
                  >
                    Novo Processo SERMIG
                  </button>
                  {(role === 'admin' || role === 'consultor') && (
                    <>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => triggerQuickCreate('financeiro')}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#FAF9F6] dark:hover:bg-[#142942] font-medium text-[#0B1F33] dark:text-slate-200"
                      >
                        Orçamento / Lançamento
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => triggerQuickCreate('contratos')}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#FAF9F6] dark:hover:bg-[#142942] font-medium text-[#0B1F33] dark:text-slate-200"
                      >
                        Contrato / Recibo PDF
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => triggerQuickCreate('agenda')}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#FAF9F6] dark:hover:bg-[#142942] font-medium text-[#0B1F33] dark:text-slate-200"
                  >
                    Prazo, Tarefa ou Reunião
                  </button>
                  {(role === 'admin' || role === 'consultor') && (
                    <>
                      <div className="my-1 border-t border-[#E5DFD2] dark:border-[#1C324B]" />
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => triggerQuickCreate('new_partner')}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#FAF9F6] dark:hover:bg-[#142942] font-medium text-[#4A5A6D] dark:text-slate-300"
                      >
                        Novo Parceiro Credenciado
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Gaveta Lateral Mobile (substitui menu superior duplicado) */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-50 lg:hidden flex bg-[#0B1F33]/45 backdrop-blur-[1px] no-print"
            role="dialog"
            aria-modal="true"
            aria-label="Menu lateral do painel"
            onClick={(e) => {
              if (e.target === e.currentTarget) setMobileMenuOpen(false);
            }}
          >
            <aside className="w-72 max-w-[85vw] h-full bg-white dark:bg-[#0D1E31] border-r border-[#E5DFD2] dark:border-[#1C324B] shadow-2xl flex flex-col overflow-hidden">
              <div className="h-12 px-4 border-b border-[#E5DFD2] dark:border-[#1C324B] flex items-center justify-between gap-2 shrink-0">
                <span className="text-xs font-bold text-[#0B1F33] dark:text-slate-100 truncate">
                  {empresa.nome_empresa}
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Fechar menu lateral"
                  className="p-1.5 rounded-lg border border-[#E5DFD2] dark:border-[#1C324B] text-[#4A5A6D] dark:text-slate-300"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-3 space-y-3">
                <div className="space-y-1">
                  <p className="px-2 text-[11px] font-semibold text-[#8C6D14] dark:text-[#E5C76B]">
                    Visão Geral
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {visibleHubs
                      .filter((h) => h.id === 'hoje' || h.id === 'funil')
                      .map((hub) => {
                        const badge = hubBadges[hub.id];
                        const active = activeHub === hub.id;
                        return (
                          <button
                            key={hub.id}
                            type="button"
                            onClick={() => handleSelectHub(hub.id)}
                            className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-semibold ${
                              active
                                ? 'text-white'
                                : 'text-[#0B1F33] dark:text-slate-200 bg-[#FAF9F6] dark:bg-[#11263D] border border-[#E5DFD2] dark:border-[#1C324B]'
                            }`}
                            style={active ? { backgroundColor: 'var(--color-primary)' } : undefined}
                          >
                            <span className="flex items-center gap-2 truncate">
                              {HUB_ICONS[hub.id]}
                              <span className="truncate">{hub.label}</span>
                            </span>
                            {badge > 0 && <span className="font-mono tabular-nums">{badge}</span>}
                          </button>
                        );
                      })}
                  </div>
                  {(role === 'admin' || role === 'consultor') && (
                    <button
                      type="button"
                      onClick={handleOpenPresenceMonitor}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-semibold ${
                        activeHub === 'config' && configTab === 'presenca'
                          ? 'text-white'
                          : 'text-[#0B1F33] dark:text-slate-200 bg-[#FAF9F6] dark:bg-[#11263D] border border-[#E5DFD2] dark:border-[#1C324B]'
                      }`}
                      style={
                        activeHub === 'config' && configTab === 'presenca'
                          ? { backgroundColor: 'var(--color-primary)' }
                          : undefined
                      }
                    >
                      <span className="flex items-center gap-2 truncate">
                        <Radio className="w-4 h-4 shrink-0 text-emerald-500" />
                        <span className="truncate">Acessos &amp; Online</span>
                      </span>
                      <span className="font-mono tabular-nums text-[11px]">
                        {liveActivityDirectory.kpis.onlineNowCount > 0
                          ? `${liveActivityDirectory.kpis.onlineNowCount} on`
                          : liveActivityDirectory.kpis.totalRegistered}
                      </span>
                    </button>
                  )}
                </div>

                <div className="space-y-1">
                  <p className="px-2 text-[11px] font-semibold text-[#8C6D14] dark:text-[#E5C76B]">
                    Fluxo por Etapas (1 → {stageCadence.stages.length})
                  </p>
                  {stageCadence.stages.map(({ stage, displayStep, volumeCount }) => {
                    const active = activeStageId === stage.id;
                    return (
                      <div key={stage.id} className="space-y-1">
                        <button
                          type="button"
                          onClick={() => handleSelectWorkflowStage(stage)}
                          className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-semibold ${
                            active
                              ? 'text-white'
                              : 'text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#142942]'
                          }`}
                          style={active ? { backgroundColor: 'var(--color-primary)' } : undefined}
                        >
                          <span className="flex items-center gap-2.5 truncate">
                            <span className="font-mono text-[11px] font-bold opacity-85 tabular-nums">0{displayStep}</span>
                            {STAGE_ICONS[stage.id]}
                            <span className="truncate">{stage.label}</span>
                          </span>
                          {volumeCount > 0 && <span className="font-mono tabular-nums opacity-90">{volumeCount}</span>}
                        </button>
                        {active && stage.id === 'etapa_2_comercial' && visibleFinanceiroTabs.length > 1 && (
                          <div className="ml-5 pl-3 border-l border-[#E5DFD2] dark:border-[#1C324B] space-y-0.5">
                            {visibleFinanceiroTabs.map((tab) => (
                              <button
                                key={tab.id}
                                type="button"
                                onClick={() => {
                                  setFinanceiroTab(tab.id);
                                  setMobileMenuOpen(false);
                                }}
                                className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs ${
                                  financeiroTab === tab.id
                                    ? 'bg-[#F4F1EA] dark:bg-[#142942] font-semibold text-[#0B1F33] dark:text-white'
                                    : 'text-[#4A5A6D] dark:text-slate-400'
                                }`}
                              >
                                {tab.label}
                              </button>
                            ))}
                          </div>
                        )}
                        {active && stage.id === 'etapa_4_documentos' && visibleDocumentacaoTabs.length > 1 && (
                          <div className="ml-5 pl-3 border-l border-[#E5DFD2] dark:border-[#1C324B] space-y-0.5">
                            {visibleDocumentacaoTabs.map((tab) => (
                              <button
                                key={tab.id}
                                type="button"
                                onClick={() => {
                                  setProcessosTab(tab.id);
                                  setMobileMenuOpen(false);
                                }}
                                className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs ${
                                  processosTab === tab.id
                                    ? 'bg-[#F4F1EA] dark:bg-[#142942] font-semibold text-[#0B1F33] dark:text-white'
                                    : 'text-[#4A5A6D] dark:text-slate-400'
                                }`}
                              >
                                {tab.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="space-y-1 pt-2 border-t border-[#E5DFD2] dark:border-[#1C324B]">
                  <p className="px-2 text-[11px] font-semibold text-[#8C6D14] dark:text-[#E5C76B]">
                    Rede &amp; Ferramentas
                  </p>
                  {(role === 'admin' || role === 'consultor') && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveHub('config');
                          setConfigTab('parceiros');
                          setSelectedCaseId(null);
                          setMobileMenuOpen(false);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-semibold ${
                          activeHub === 'config' && configTab === 'parceiros'
                            ? 'text-white'
                            : 'text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#142942]'
                        }`}
                        style={activeHub === 'config' && configTab === 'parceiros' ? { backgroundColor: 'var(--color-primary)' } : undefined}
                      >
                        <span className="flex items-center gap-2">
                          <Handshake className="w-4 h-4 shrink-0" />
                          <span>Parceiros</span>
                        </span>
                        {hubBadges.parceiros > 0 && <span className="font-mono tabular-nums">{hubBadges.parceiros}</span>}
                      </button>
                      {role === 'admin' && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveHub('config');
                            setConfigTab('prospeccao_b2b');
                            setSelectedCaseId(null);
                            setMobileMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-semibold ${
                            activeHub === 'config' && configTab === 'prospeccao_b2b'
                              ? 'text-white'
                              : 'text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#142942]'
                          }`}
                          style={
                            activeHub === 'config' && configTab === 'prospeccao_b2b'
                              ? { backgroundColor: 'var(--color-primary)' }
                              : undefined
                          }
                        >
                          <span className="flex items-center gap-2">
                            <Send className="w-4 h-4 shrink-0" />
                            <span>Prospecção B2B</span>
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setActiveHub('config');
                          setConfigTab('legal');
                          setSelectedCaseId(null);
                          setMobileMenuOpen(false);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-semibold ${
                          activeHub === 'config' && configTab === 'legal'
                            ? 'text-white'
                            : 'text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#142942]'
                        }`}
                        style={activeHub === 'config' && configTab === 'legal' ? { backgroundColor: 'var(--color-primary)' } : undefined}
                      >
                        <span className="flex items-center gap-2">
                          <Scale className="w-4 h-4 shrink-0" />
                          <span>Base Legal</span>
                        </span>
                        {hubBadges.legal > 0 && <span className="font-mono tabular-nums">{hubBadges.legal}</span>}
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setActiveHub('config');
                      setConfigTab('ferramentas');
                      setSelectedCaseId(null);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-semibold ${
                      activeHub === 'config' && configTab === 'ferramentas'
                        ? 'text-white'
                        : 'text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#142942]'
                    }`}
                    style={activeHub === 'config' && configTab === 'ferramentas' ? { backgroundColor: 'var(--color-primary)' } : undefined}
                  >
                    <span className="flex items-center gap-2">
                      <Calculator className="w-4 h-4 shrink-0" />
                      <span>Calculadoras</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveHub('config');
                      setConfigTab('apostila_apresentacoes');
                      setSelectedCaseId(null);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-semibold ${
                      activeHub === 'config' && configTab === 'apostila_apresentacoes'
                        ? 'text-white'
                        : 'text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#142942]'
                    }`}
                    style={
                      activeHub === 'config' && configTab === 'apostila_apresentacoes'
                        ? { backgroundColor: 'var(--color-primary)' }
                        : undefined
                    }
                  >
                    <span className="flex items-center gap-2">
                      <BookOpen className="w-4 h-4 shrink-0" />
                      <span>Manual de Uso &amp; Apresentações</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectHub('simulador')}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-semibold ${
                      activeHub === 'simulador'
                        ? 'text-white'
                        : 'text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#142942]'
                    }`}
                    style={activeHub === 'simulador' ? { backgroundColor: 'var(--color-primary)' } : undefined}
                  >
                    <span className="flex items-center gap-2">
                      {HUB_ICONS.simulador}
                      <span>Simulador SERMIG</span>
                    </span>
                    {hubBadges.simulador > 0 && <span className="font-mono tabular-nums">{hubBadges.simulador}</span>}
                  </button>
                  {role === 'admin' && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveHub('config');
                        setConfigTab((prev) => (prev.startsWith('admin_') ? prev : 'admin_lembretes'));
                        setSelectedCaseId(null);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-semibold ${
                        activeHub === 'config' && configTab.startsWith('admin_')
                          ? 'text-white'
                          : 'text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#142942]'
                      }`}
                      style={activeHub === 'config' && configTab.startsWith('admin_') ? { backgroundColor: 'var(--color-primary)' } : undefined}
                    >
                      <span className="flex items-center gap-2">
                        <Settings className="w-4 h-4 shrink-0" />
                        <span>Configurações</span>
                      </span>
                    </button>
                  )}
                </div>
              </div>
              <div className="p-3 border-t border-[#E5DFD2] dark:border-[#1C324B] flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    void handleForceFullRefresh();
                    setMobileMenuOpen(false);
                  }}
                  disabled={refreshing}
                  aria-label="Sincronizar dados do painel"
                  title="Sincronizar dados agora"
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-50 shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={handleTogglePanelTheme}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200"
                >
                  {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                  {isDark ? 'Modo Claro' : 'Modo Escuro'}
                </button>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sair
                </button>
              </div>
            </aside>
          </div>
        )}

        <main
          className={`flex-1 min-w-0 p-4 sm:p-5 lg:p-6 xl:p-7 w-full mx-auto space-y-5 ${
            activeHub === 'leads' || activeHub === 'funil' ? 'max-w-[1680px]' : 'max-w-[1520px]'
          }`}
        >
          {firestore.error && (
            <div className="rounded-xl border border-red-200 dark:border-red-800/70 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-800 dark:text-red-300 flex flex-wrap items-center justify-between gap-3">
              <span className="min-w-0 break-words flex-1">{firestore.error}</span>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    firestore.clearError();
                    void handleForceFullRefresh();
                  }}
                  className="inline-flex items-center gap-1 font-semibold underline hover:opacity-80"
                >
                  <RefreshCw className="w-3 h-3" />
                  Tentar novamente
                </button>
                <button
                  type="button"
                  onClick={firestore.clearError}
                  className="font-semibold opacity-80 hover:opacity-100 underline"
                >
                  Dispensar
                </button>
              </div>
            </div>
          )}

          {/* Régua Compacta de Fluxo Operacional (1 → N) com navegação direta entre etapas */}
          {activeStageItem && !selectedCaseId && stageCadence.stages.length > 1 && (() => {
            const currentIdx = stageCadence.stages.findIndex((s) => s.stage.id === activeStageItem.stage.id);
            const prevStageItem = currentIdx > 0 ? stageCadence.stages[currentIdx - 1] : null;
            const nextStageItem =
              currentIdx >= 0 && currentIdx < stageCadence.stages.length - 1
                ? stageCadence.stages[currentIdx + 1]
                : null;
            return (
              <section
                aria-label="Etapa atual do fluxo operacional"
                data-testid="operational-stage-stepper"
                className="rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] px-3.5 py-2.5 space-y-2.5 no-print"
              >
                <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                  {stageCadence.stages.map((item, idx) => {
                    const isCurrent = item.stage.id === activeStageItem.stage.id;
                    const isPassed = idx < currentIdx;
                    return (
                      <React.Fragment key={item.stage.id}>
                        <button
                          type="button"
                          aria-current={isCurrent ? 'step' : undefined}
                          title={`Etapa ${item.displayStep}: ${item.stage.label} — ${item.statusSummary}`}
                          onClick={() => handleSelectWorkflowStage(item.stage)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                            isCurrent
                              ? 'bg-[#0B1F33] dark:bg-[#E5C77B] text-white dark:text-[#070E1C]'
                              : isPassed
                                ? 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#142034]'
                                : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#142034]'
                          }`}
                        >
                          <span className="font-mono text-[10px] tabular-nums opacity-85">{item.displayStep}.</span>
                          <span>{item.stage.shortLabel}</span>
                          {item.volumeCount > 0 && (
                            <span className="font-mono text-[10px] tabular-nums opacity-80">
                              ({item.volumeCount})
                            </span>
                          )}
                        </button>
                        {idx < stageCadence.stages.length - 1 && (
                          <ChevronRight className="w-3 h-3 text-slate-300 dark:text-slate-600 shrink-0" aria-hidden="true" />
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 pt-2 border-t border-slate-100 dark:border-[#1E2E47] text-xs">
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-slate-600 dark:text-slate-300 truncate">
                      <span className="font-semibold text-slate-900 dark:text-white font-mono tabular-nums">
                        Etapa {activeStageItem.displayStep}/{stageCadence.stages.length}
                      </span>
                      <span className="mx-1.5 text-slate-300 dark:text-slate-600">·</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        {activeStageItem.stage.phaseLabel}
                      </span>
                      <span className="hidden md:inline text-slate-500 dark:text-slate-400">
                        {' — '}
                        {activeStageItem.statusSummary}
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      <strong className="font-semibold text-slate-700 dark:text-slate-300">Objetivo:</strong>{' '}
                      {activeStageItem.stage.objective}
                      <span className="hidden lg:inline">
                        {' · '}
                        <strong className="font-semibold text-slate-700 dark:text-slate-300">Passagem:</strong>{' '}
                        {activeStageItem.stage.handoffCriteria}
                      </span>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {(() => {
                      const quickAction = getStageQuickAction(activeStageItem.stage.id, role);
                      if (!quickAction) return null;
                      const runQuickAction = () => {
                        if (quickAction.actionKey === 'new_lead') {
                          handleOpenOnboardingWizard(null);
                        } else if (quickAction.actionKey === 'open_contracts') {
                          triggerQuickCreate('contratos');
                        } else if (quickAction.actionKey === 'new_client') {
                          triggerQuickCreate('new_client');
                        } else if (quickAction.actionKey === 'open_checklist') {
                          handleOpenChecklist();
                        } else if (quickAction.actionKey === 'new_case') {
                          triggerQuickCreate('new_case');
                        } else if (quickAction.actionKey === 'open_deadlines') {
                          setNotifDrawerOpen(true);
                        }
                      };
                      return (
                        <button
                          type="button"
                          data-testid={`stage-quick-action-${activeStageItem.stage.id}`}
                          title={quickAction.hint}
                          onClick={runQuickAction}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0F3D91] dark:bg-[#2563EB] text-white text-[11px] font-semibold hover:opacity-95 whitespace-nowrap"
                        >
                          <span>{quickAction.label}</span>
                        </button>
                      );
                    })()}
                    {prevStageItem && (
                      <button
                        type="button"
                        onClick={() => handleSelectWorkflowStage(prevStageItem.stage)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-[#263652] bg-slate-50 dark:bg-[#111C30] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#192842] whitespace-nowrap"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        <span>{prevStageItem.stage.shortLabel}</span>
                      </button>
                    )}
                    {nextStageItem && (
                      <button
                        type="button"
                        onClick={() => handleSelectWorkflowStage(nextStageItem.stage)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0B1F33] dark:bg-[#E5C77B] text-white dark:text-[#070E1C] text-[11px] font-semibold hover:opacity-95 whitespace-nowrap"
                      >
                        <span>Próxima: {nextStageItem.stage.shortLabel}</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </section>
            );
          })()}

          {/* Sub-visões internas limpas para módulos multi-visão (Comercial, Documentação e Administração) */}
          {activeHub === 'financeiro' && visibleFinanceiroTabs.length > 1 && (
            <div
              className="flex items-center gap-1 border-b border-[#E5DFD2] dark:border-[#1C324B] overflow-x-auto max-w-full no-print"
              role="tablist"
              aria-label="Sub-visões de Comercial e Contratos"
              data-testid="contextual-subtabs-financeiro"
            >
              {visibleFinanceiroTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={financeiroTab === tab.id}
                  onClick={() => setFinanceiroTab(tab.id)}
                  className={`px-3.5 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                    financeiroTab === tab.id
                      ? 'border-[#0B1F33] dark:border-[#E5C76B] text-[#0B1F33] dark:text-[#E5C76B]'
                      : 'border-transparent text-[#4A5A6D] dark:text-slate-400 hover:text-[#0B1F33] dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                  {tab.id === 'assinaturas' && hubBadges.assinaturasPendentes > 0
                    ? ` (${hubBadges.assinaturasPendentes})`
                    : ''}
                </button>
              ))}
            </div>
          )}

          {activeHub === 'processos' &&
            (processosTab === 'checklist' || processosTab === 'dossies') &&
            visibleDocumentacaoTabs.length > 1 && (
              <div
                className="flex items-center gap-1 border-b border-[#E5DFD2] dark:border-[#1C324B] overflow-x-auto max-w-full no-print"
                role="tablist"
                aria-label="Sub-visões de Documentação e Dossiê"
                data-testid="contextual-subtabs-documentacao"
              >
                {visibleDocumentacaoTabs.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={processosTab === tab.id}
                    onClick={() => setProcessosTab(tab.id)}
                    className={`px-3.5 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                      processosTab === tab.id
                        ? 'border-[#0B1F33] dark:border-[#E5C76B] text-[#0B1F33] dark:text-[#E5C76B]'
                        : 'border-transparent text-[#4A5A6D] dark:text-slate-400 hover:text-[#0B1F33] dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                    {tab.id === 'checklist' && hubBadges.checklist > 0 ? ` (${hubBadges.checklist})` : ''}
                  </button>
                ))}
              </div>
            )}

          {activeHub === 'config' && configTab.startsWith('admin_') && role === 'admin' && (
            <div
              className="flex items-center gap-1 border-b border-[#E5DFD2] dark:border-[#1C324B] overflow-x-auto max-w-full no-print"
              role="tablist"
              aria-label="Sub-visões de Configurações Administrativas"
              data-testid="contextual-subtabs-config"
            >
              {visibleConfigTabs
                .filter((t) => t.id.startsWith('admin_'))
                .map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={configTab === tab.id}
                    onClick={() => setConfigTab(tab.id)}
                    className={`px-3.5 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap shrink-0 transition-colors ${
                      configTab === tab.id
                        ? 'border-[#0B1F33] dark:border-[#E5C76B] text-[#0B1F33] dark:text-[#E5C76B]'
                        : 'border-transparent text-[#4A5A6D] dark:text-slate-400 hover:text-[#0B1F33] dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
            </div>
          )}

          {!effectiveWorkspace ? (
            <SkeletonBlock rows={5} />
          ) : (
            <Suspense fallback={<SkeletonBlock rows={5} />}>
              {/* HUB 1: HOJE */}
              {activeHub === 'hoje' && (
                <PainelDashboard
                  role={userProfile.role}
                  userName={userProfile.nome}
                  userProfile={userProfile}
                  empresa={empresa}
                  isDark={isDark}
                  leads={effectiveWorkspace.leads}
                  clients={effectiveWorkspace.clients}
                  dependents={effectiveWorkspace.dependents}
                  cases={effectiveWorkspace.cases}
                  docs={effectiveWorkspace.caseDocuments}
                  deadlines={effectiveWorkspace.deadlines}
                  tasks={effectiveWorkspace.tasks}
                  appointments={effectiveWorkspace.appointments}
                  financialRecords={effectiveWorkspace.financialRecords}
                  generatedDocuments={effectiveWorkspace.generatedDocuments}
                  communicationLogs={effectiveWorkspace.communicationLogs}
                  messageTemplates={effectiveWorkspace.messageTemplates}
                  legalSources={legalSources}
                  visaRequirements={visaRequirements}
                  staffUsers={effectiveWorkspace.staffUsers}
                  partnersCount={effectiveWorkspace.partners.length}
                  pendingPartnerProposalsCount={hubBadges.parceiros}
                  diasAlertaRevisaoLegal={empresa.diasAlertaRevisaoLegal || 90}
                  brandName={empresa.nome_empresa}
                  onLogWhatsApp={handleLogWhatsApp}
                  onEmailLogsCreated={handleEmailLogsCreated}
                  onOpenCase={handleOpenCase}
                  onQuickInspectCase={(caseId) => setPanelDrawerCaseId(caseId)}
                  onQuickAdvanceCase={handleQuickAdvanceCase}
                  onOpenChecklist={handleOpenChecklist}
                  onOpenFunnelStage={handleOpenFunnelStage}
                  onToggleTask={handleQuickToggleTask}
                  onNavigateSection={handleNavigateLegacySection}
                  onQuickCreate={triggerQuickCreate}
                  onRefresh={handleRefreshAll}
                  stageCadence={stageCadence}
                  onSelectWorkflowStage={handleSelectWorkflowStage}
                  livePresenceSummary={
                    role === 'admin' || role === 'consultor'
                      ? {
                          onlineInClientPortalCount: liveActivityDirectory.kpis.onlineInClientPortalCount,
                          onlineNowCount: liveActivityDirectory.kpis.onlineNowCount,
                          totalRegistered: liveActivityDirectory.kpis.totalRegistered,
                          newLast7DaysCount: liveActivityDirectory.kpis.newLast7DaysCount,
                          unlinkedClientsCount: liveActivityDirectory.kpis.unlinkedClientsCount,
                          activePortalUsers: liveActivityDirectory.onlineInPortalRows.map((r) => ({
                            uid: r.uid,
                            nome: r.nome,
                            currentSection: r.currentSection,
                            authProviderLabel: r.authProviderLabel,
                          })),
                        }
                      : undefined
                  }
                  onOpenPresenceMonitor={
                    role === 'admin' || role === 'consultor' ? handleOpenPresenceMonitor : undefined
                  }
                  staffDeadlineSummary={staffDeadlineNotifs}
                  staffUnreadDeadlineCount={unreadStaffDeadlineNotifs.length}
                  staffNotifPrefs={staffNotifPrefs}
                  onOpenDeadlineNotifications={() => setNotifDrawerOpen(true)}
                />
              )}

              {/* HUB 2: FUNIL KANBAN (5 MARCOS DE CONVERSÃO) */}
              {activeHub === 'funil' && (
                <PainelFunnelKanbanDashboard
                  role={userProfile.role}
                  currentUser={userProfile}
                  staffUsers={effectiveWorkspace.staffUsers}
                  empresa={empresa}
                  isDark={isDark}
                  leads={effectiveWorkspace.leads}
                  clients={effectiveWorkspace.clients}
                  cases={effectiveWorkspace.cases}
                  docs={effectiveWorkspace.caseDocuments}
                  tasks={effectiveWorkspace.tasks}
                  deadlines={effectiveWorkspace.deadlines}
                  onOpenCase={(caseId) => setPanelDrawerCaseId(caseId)}
                  onOpenLeads={() => handleSelectHub('leads')}
                  onQuickCreateLead={() => handleOpenOnboardingWizard(null)}
                  onConvertLead={async (lead) => {
                    handleOpenOnboardingWizard(lead);
                    return null;
                  }}
                  onRefresh={handleRefreshAll}
                />
              )}

              {/* HUB 3: LEADS */}
              {activeHub === 'leads' && (
                <PainelLeads
                  role={userProfile.role}
                  userProfile={userProfile}
                  empresa={empresa}
                  leads={effectiveWorkspace.leads}
                  clients={effectiveWorkspace.clients}
                  tasks={effectiveWorkspace.tasks}
                  staffUsers={effectiveWorkspace.staffUsers}
                  visaCategories={visaCategories}
                  visaRequirements={visaRequirements}
                  legalSources={legalSources}
                  activeRules={activeDiagnosticRules}
                  messageTemplates={effectiveWorkspace.messageTemplates}
                  panelTheme={panelTheme}
                  onToggleTheme={handleTogglePanelTheme}
                  onRefresh={handleRefreshAll}
                  onLogWhatsApp={handleLogWhatsApp}
                  onOpenCase={handleOpenCase}
                  onOpenClients={() => {
                    setActiveHub('processos');
                    setProcessosTab('clientes');
                    setSelectedCaseId(null);
                  }}
                  onOpenConvertWizard={(lead) => handleOpenOnboardingWizard(lead)}
                />
              )}

              {/* HUB 3: PROCESSOS (Funil de Casos + Clientes + Checklist + Dossiês) */}
              {activeHub === 'processos' && (processosTab === 'casos' || processosTab === 'clientes') && (
                <PainelClientesCasos
                  mode={processosTab === 'clientes' ? 'clientes' : 'casos'}
                  role={userProfile.role}
                  userProfile={userProfile}
                  empresa={empresa}
                  clients={effectiveWorkspace.clients}
                  dependents={effectiveWorkspace.dependents}
                  cases={effectiveWorkspace.cases}
                  caseFinancials={effectiveWorkspace.caseFinancials}
                  docs={effectiveWorkspace.caseDocuments}
                  tasks={effectiveWorkspace.tasks}
                  deadlines={effectiveWorkspace.deadlines}
                  appointments={effectiveWorkspace.appointments}
                  communicationLogs={effectiveWorkspace.communicationLogs}
                  viabilityAssessments={effectiveWorkspace.viabilityAssessments}
                  budgets={effectiveWorkspace.budgets}
                  financialRecords={effectiveWorkspace.financialRecords}
                  documentTemplates={effectiveWorkspace.documentTemplates}
                  generatedDocuments={effectiveWorkspace.generatedDocuments}
                  auditLogs={effectiveWorkspace.auditLogs}
                  staffUsers={effectiveWorkspace.staffUsers}
                  visaCategories={visaCategories}
                  visaRequirements={visaRequirements}
                  legalSources={legalSources}
                  messageTemplates={effectiveWorkspace.messageTemplates}
                  partnersPublic={partnersPublic}
                  selectedCaseId={selectedCaseId}
                  requestedCaseTab={requestedCaseTab}
                  requestedMacroStageFilter={requestedStageFilter}
                  onSelectCase={(id) => {
                    if (id) handleOpenCase(id);
                    else setSelectedCaseId(null);
                  }}
                  onOpenOnboardingWizard={() => handleOpenOnboardingWizard(null)}
                  onRefresh={handleRefreshAll}
                  onLogWhatsApp={handleLogWhatsApp}
                />
              )}

              {activeHub === 'processos' && processosTab === 'checklist' && (
                <PainelChecklistVisto
                  role={userProfile.role}
                  userProfile={userProfile}
                  empresa={empresa}
                  clients={effectiveWorkspace.clients}
                  dependents={effectiveWorkspace.dependents}
                  cases={effectiveWorkspace.cases}
                  docs={effectiveWorkspace.caseDocuments}
                  visaCategories={visaCategories}
                  visaRequirements={visaRequirements}
                  selectedCaseId={selectedCaseId}
                  onSelectCase={setSelectedCaseId}
                  onRefresh={handleRefreshAll}
                  onOpenCase={handleOpenCase}
                  onNavigateSection={(sec) => handleNavigateLegacySection(sec)}
                />
              )}

              {activeHub === 'processos' && processosTab === 'dossies' && (
                <PainelDocumentosExport
                  role={userProfile.role}
                  empresa={empresa}
                  clients={effectiveWorkspace.clients}
                  dependents={effectiveWorkspace.dependents}
                  cases={effectiveWorkspace.cases}
                  docs={effectiveWorkspace.caseDocuments}
                  deadlines={effectiveWorkspace.deadlines}
                  avisoLegal={empresa.avisoLegal}
                />
              )}

              {/* HUB 4: AGENDA */}
              {activeHub === 'agenda' && (
                <PainelAgendaTarefas
                  role={userProfile.role}
                  clients={effectiveWorkspace.clients}
                  cases={effectiveWorkspace.cases}
                  tasks={effectiveWorkspace.tasks}
                  deadlines={effectiveWorkspace.deadlines}
                  appointments={effectiveWorkspace.appointments}
                  onRefresh={handleRefreshAll}
                  onOpenCase={handleOpenCase}
                />
              )}

              {/* HUB 5: FINANCEIRO, CONTRATOS & STATUS DE ASSINATURAS */}
              {activeHub === 'financeiro' && (role === 'admin' || role === 'consultor') && financeiroTab === 'assinaturas' && (
                <PainelAssinaturasContratos
                  role={userProfile.role}
                  userProfile={userProfile}
                  empresa={empresa}
                  clients={effectiveWorkspace.clients}
                  cases={effectiveWorkspace.cases}
                  dependents={effectiveWorkspace.dependents}
                  documentTemplates={effectiveWorkspace.documentTemplates}
                  generatedDocuments={effectiveWorkspace.generatedDocuments}
                  onRefresh={handleRefreshAll}
                  onRefreshPublic={refreshPublicData}
                  onLogWhatsApp={handleLogWhatsApp}
                />
              )}

              {activeHub === 'financeiro' && (role === 'admin' || role === 'consultor') && financeiroTab !== 'assinaturas' && (
                <PainelFinanceiro
                  sectionGroup={financeiroTab === 'contratos' ? 'contratos' : 'financeiro'}
                  role={userProfile.role}
                  userProfile={userProfile}
                  empresa={empresa}
                  clients={effectiveWorkspace.clients}
                  cases={effectiveWorkspace.cases}
                  dependents={effectiveWorkspace.dependents}
                  budgets={effectiveWorkspace.budgets}
                  financialRecords={effectiveWorkspace.financialRecords}
                  documentTemplates={effectiveWorkspace.documentTemplates}
                  generatedDocuments={effectiveWorkspace.generatedDocuments}
                  onRefresh={handleRefreshAll}
                  onRefreshPublic={refreshPublicData}
                  onLogWhatsApp={handleLogWhatsApp}
                />
              )}

              {/* HUB 6: SIMULADOR SERMIG (ÁREA DO ADMINISTRADOR / EQUIPE) */}
              {activeHub === 'simulador' && (
                <SermigSimulator
                  mode="admin"
                  visaCategories={visaCategories}
                  visaRequirements={visaRequirements}
                  empresa={empresa}
                  clients={effectiveWorkspace.clients}
                  cases={effectiveWorkspace.cases}
                  allDependents={effectiveWorkspace.dependents}
                  canManageRelease={role === 'admin' || role === 'consultor'}
                  onToggleClientSimulatorAccess={async (targetClient, nextEnabled) => {
                    await saveDocumentAudited(
                      'clients',
                      targetClient.id,
                      {
                        ...targetClient,
                        simuladorSermigLiberado: nextEnabled,
                        updatedAt: new Date().toISOString(),
                      },
                      false,
                      userProfile.role,
                      'simuladorSermigLiberado',
                      targetClient.simuladorSermigLiberado ?? false,
                    );
                    await handleRefreshAll();
                  }}
                />
              )}

              {/* HUB 7: RECURSOS & CONFIGURAÇÕES */}
              {activeHub === 'config' &&
                configTab === 'presenca' &&
                (role === 'admin' || role === 'consultor') && (
                  <PainelPresencaUsuarios
                    role={userProfile.role}
                    users={liveRegisteredUsers}
                    presenceList={livePresenceList}
                    clients={effectiveWorkspace.clients}
                    leads={effectiveWorkspace.leads}
                    liveSyncedAt={presenceLiveSyncedAt}
                    liveError={presenceLiveError}
                    onOpenClientDrawer={(clientId) => setPanelDrawerClientId(clientId)}
                    onCreateAndUnlockClient={handleCreateAndUnlockRegisteredUser}
                    onLinkAndUnlockClient={handleLinkAndUnlockClientFromPresence}
                    onTogglePortalClient={handleToggleClientPortalFromPresence}
                    onRefreshWorkspace={handleRefreshAll}
                  />
                )}

              {activeHub === 'config' && configTab === 'ferramentas' && (
                <PainelFerramentas
                  role={userProfile.role}
                  empresa={empresa}
                  cases={effectiveWorkspace.cases}
                  visaCategories={visaCategories}
                  visaRequirements={visaRequirements}
                  onRefresh={handleRefreshAll}
                />
              )}

              {activeHub === 'config' && configTab === 'apostila_apresentacoes' && (
                <PainelApostilaApresentacoes
                  role={userProfile.role}
                  empresa={empresa}
                  leads={effectiveWorkspace.leads}
                  onNavigateSection={(sec) => handleNavigateLegacySection(sec)}
                />
              )}

              {activeHub === 'config' &&
                (configTab === 'parceiros' || configTab === 'legal') &&
                (role === 'admin' || role === 'consultor') && (
                  <PainelParceirosLegal
                    sectionGroup={configTab === 'legal' ? 'legal' : 'parceiros'}
                    role={userProfile.role}
                    userProfile={userProfile}
                    empresa={empresa}
                    partners={effectiveWorkspace.partners}
                    partnerProposals={effectiveWorkspace.partnerProposals}
                    proposalsLiveSynced={Boolean(proposalsLiveSyncedAt)}
                    proposalsLastSyncedAt={proposalsLiveSyncedAt}
                    legalSources={legalSources}
                    visaCategories={visaCategories}
                    visaRequirements={visaRequirements}
                    cases={effectiveWorkspace.cases}
                    activeDiagnosticRules={activeDiagnosticRules}
                    documentTemplates={effectiveWorkspace.documentTemplates}
                    requestedQuickCreatePartnerSeq={requestedPartnerQuickCreateSeq}
                    onRefresh={handleRefreshAll}
                    onRefreshPublic={refreshPublicData}
                    onOpenCase={handleOpenCase}
                    onOpenProspectionB2B={
                      role === 'admin'
                        ? () => {
                            setActiveHub('config');
                            setConfigTab('prospeccao_b2b');
                            setSelectedCaseId(null);
                          }
                        : undefined
                    }
                  />
                )}

              {activeHub === 'config' && configTab === 'prospeccao_b2b' && role === 'admin' && (
                <AdminB2BProspectionTab
                  role={userProfile.role}
                  userProfile={userProfile}
                  partners={effectiveWorkspace.partners}
                  onRefresh={handleRefreshAll}
                  onRefreshPublic={refreshPublicData}
                  onOpenPartners={() => {
                    setActiveHub('config');
                    setConfigTab('parceiros');
                    setSelectedCaseId(null);
                  }}
                />
              )}

              {activeHub === 'config' && configTab === 'admin_lembretes' && role === 'admin' && (
                <PainelLembretesConfigAdmin
                  userProfile={userProfile}
                  empresa={empresa}
                  docs={effectiveWorkspace.caseDocuments}
                  cases={effectiveWorkspace.cases}
                  clients={effectiveWorkspace.clients}
                  dependents={effectiveWorkspace.dependents}
                  visaRequirements={visaRequirements}
                  deadlines={effectiveWorkspace.deadlines}
                  communicationLogs={effectiveWorkspace.communicationLogs}
                  onOpenCase={handleOpenCase}
                  onEmailLogsCreated={(createdLogs) => {
                    if (!createdLogs.length) return;
                    setWorkspace((prev) =>
                      prev
                        ? {
                            ...prev,
                            communicationLogs: [...createdLogs, ...prev.communicationLogs],
                          }
                        : prev,
                    );
                  }}
                />
              )}

              {activeHub === 'config' &&
                (configTab === 'admin_site' || configTab === 'admin_regras' || configTab === 'admin_gov') &&
                role === 'admin' && (
                  <PainelAdminConfig
                    sectionGroup={
                      configTab === 'admin_site'
                        ? 'site'
                        : configTab === 'admin_regras'
                          ? 'regras'
                          : 'governanca'
                    }
                    role={userProfile.role}
                    userProfile={userProfile}
                    empresa={empresa}
                    siteContent={staffSiteContent}
                    partnersPublic={partnersPublic}
                    visaCategories={visaCategories}
                    visaRequirements={visaRequirements}
                    legalSources={legalSources}
                    activeDiagnosticRules={activeDiagnosticRules}
                    auditLogs={effectiveWorkspace.auditLogs}
                    clients={effectiveWorkspace.clients}
                    registeredUsers={liveRegisteredUsers}
                    onRefresh={handleRefreshAll}
                    onRefreshPublic={refreshPublicData}
                  />
                )}
            </Suspense>
          )}
        </main>

        <footer className="bg-white dark:bg-[#0D1422] border-t border-slate-200 dark:border-[#1E2E47] px-6 py-3 text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2 no-print">
          <span>{empresa.avisoLegal}</span>
          <button
            type="button"
            onClick={() => setShortcutsModalOpen(true)}
            className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 whitespace-nowrap"
          >
            <Keyboard className="w-3.5 h-3.5" />
            <span>Atalhos de teclado (?)</span>
          </button>
        </footer>
      </div>

      {/* Paleta de Comandos e Busca Global (Ctrl+K / /) */}
      {globalSearchOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#050B16]/75 dark:bg-slate-950/85 backdrop-blur-[2px] flex items-start justify-center p-3 sm:p-4 pt-10 sm:pt-14 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Paleta de comandos e busca rápida"
          onClick={(e) => {
            if (e.target === e.currentTarget) setGlobalSearchOpen(false);
          }}
        >
          <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            <BrandRibbon className="h-[3px] w-full shrink-0" />
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-[#1E2E47] shrink-0">
              <Search className="w-4 h-4 text-[#8C6D14] dark:text-[#E5C77B] shrink-0" />
              <input
                ref={searchInputRef}
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                onKeyDown={handleCommandPaletteKeyDown}
                placeholder="Buscar cliente, processo, SERMIG, parceiro, tarefa ou executar ação..."
                className="flex-1 min-w-0 text-sm bg-transparent text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
              />
              {globalQuery && (
                <button
                  type="button"
                  onClick={() => setGlobalQuery('')}
                  aria-label="Limpar busca"
                  className="p-1 rounded text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setGlobalSearchOpen(false)}
                className="px-2 py-1 rounded text-xs font-mono text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#142034] shrink-0"
              >
                Esc
              </button>
            </div>
            {/* Filtros de Escopo da Paleta */}
            <div className="flex items-center gap-1 px-3 py-2 border-b border-slate-200 dark:border-[#1E2E47] bg-slate-50/70 dark:bg-[#0A111D]/70 overflow-x-auto shrink-0">
              {COMMAND_PALETTE_SCOPES.filter(
                (s) => s.id !== 'parceiros' || role === 'admin' || role === 'consultor',
              ).map((s) => {
                const active = commandScope === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setCommandScope(s.id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-[#0B1628] dark:bg-[#E5C77B] text-white dark:text-[#070B12]'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-[#142034] hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
            <div className="flex-1 max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-[#1E2E47]">
              {!globalQuery.trim() && commandItems.length > 0 && (
                <div className="px-4 py-2 bg-slate-50/70 dark:bg-[#111C30]/60 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-[#C9A86A]">
                  {commandScope === 'todos'
                    ? 'Recentes, Ações Rápidas & Navegação'
                    : COMMAND_PALETTE_SCOPES.find((s) => s.id === commandScope)?.label}
                </div>
              )}
              {commandItems.length === 0 ? (
                <p className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  {globalQuery.trim()
                    ? `Nenhum resultado encontrado para "${globalQuery}".`
                    : 'Nenhum registro disponível neste filtro.'}
                </p>
              ) : (
                commandItems.map((res, idx) => {
                  const isHighlighted = idx === selectedCommandIndex;
                  return (
                    <button
                      key={res.id}
                      type="button"
                      onMouseEnter={() => setSelectedCommandIndex(idx)}
                      onClick={() => executeCommandItem(res)}
                      className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 transition-colors ${
                        isHighlighted
                          ? 'bg-slate-100/90 dark:bg-[#142034]'
                          : 'hover:bg-slate-50 dark:hover:bg-[#142034]/70'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">{res.title}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{res.subtitle}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] font-semibold text-[#8C6D14] dark:text-[#E5C77B]">
                          {res.category}
                        </span>
                        {isHighlighted && (
                          <CornerDownLeft className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C77B]" aria-hidden="true" />
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
            <div className="px-4 py-2 border-t border-slate-200 dark:border-[#1E2E47] bg-slate-50 dark:bg-[#0A111D] flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
              <span>Use ↑ ↓ para navegar · Enter para abrir · ? para atalhos</span>
              <span className="font-mono tabular-nums">{commandItems.length} item(ns)</span>
            </div>
          </div>
        </div>
      )}

      {/* Guia de Atalhos de Teclado (?) */}
      {shortcutsModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#050B16]/75 dark:bg-slate-950/85 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Atalhos de teclado do painel administrativo"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShortcutsModalOpen(false);
          }}
        >
          <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden">
            <BrandRibbon className="h-[3px] w-full" />
            <div className="px-5 py-4 border-b border-slate-200 dark:border-[#1E2E47] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Keyboard className="w-4 h-4 text-[#8C6D14] dark:text-[#E5C77B]" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Atalhos de Produtividade do Painel
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShortcutsModalOpen(false)}
                aria-label="Fechar guia de atalhos"
                className="p-1.5 rounded-lg border border-slate-200 dark:border-[#1E2E47] text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#142034]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-5 max-h-[70vh] overflow-y-auto">
              {(['Busca & Ações', 'Navegação Rápida'] as const).map((group) => (
                <div key={group} className="space-y-2">
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-[#C9A86A]">
                    {group}
                  </p>
                  <div className="divide-y divide-slate-100 dark:divide-[#1E2E47] rounded-xl border border-slate-200 dark:border-[#1E2E47] overflow-hidden">
                    {PANEL_KEYBOARD_SHORTCUTS.filter((s) => s.group === group).map((s) => (
                      <div
                        key={s.label}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-white dark:bg-[#0D1422] text-xs"
                      >
                        <span className="text-slate-700 dark:text-slate-200">{s.label}</span>
                        <span className="flex items-center gap-1 shrink-0">
                          {s.keys.map((k) => (
                            <kbd
                              key={k}
                              className="px-1.5 py-0.5 font-mono text-[10px] font-semibold rounded border border-slate-300 dark:border-[#263652] bg-slate-100 dark:bg-[#142034] text-slate-700 dark:text-slate-200"
                            >
                              {k}
                            </kbd>
                          ))}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {profileIdModalOpen && userProfile && (
        <div
          className="fixed inset-0 z-50 bg-[#0B1F33]/65 dark:bg-slate-950/80 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Documentos de Identificação no Perfil"
          onClick={(e) => {
            if (e.target === e.currentTarget) setProfileIdModalOpen(false);
          }}
        >
          <div className="relative w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl bg-[#FAF9F6] dark:bg-[#0D1E31] border border-[#E5DFD2] dark:border-[#1C324B] shadow-2xl p-4 sm:p-6">
            <div className="flex items-center justify-between gap-3 mb-4 pb-3 border-b border-[#E5DFD2] dark:border-[#1C324B]">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#8C6D14] dark:text-[#E5C76B]">
                  Perfil no Firestore · Câmera Integrada
                </p>
                <p className="text-sm font-bold text-[#0B1F33] dark:text-slate-100 truncate">
                  {userProfile.nome} ({userProfile.email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProfileIdModalOpen(false)}
                aria-label="Fechar janela de documentos de identificação"
                className="p-2 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] bg-white dark:bg-[#11263D] text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#16304C] shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <Suspense fallback={<SkeletonBlock rows={3} />}>
              <ProfileIdentityDocumentsCard userProfile={userProfile} />
            </Suspense>
          </div>
        </div>
      )}

      {/* Assistente Guiado em 3 Passos: Novo Cliente + Dependentes + Processo SERMIG + Portal */}
      {effectiveWorkspace && (
        <ClientCaseOnboardingWizard
          open={onboardingWizardOpen}
          onClose={() => {
            setOnboardingWizardOpen(false);
            setOnboardingWizardLead(null);
          }}
          role={userProfile.role}
          userProfile={userProfile}
          staffUsers={effectiveWorkspace.staffUsers}
          visaCategories={visaCategories}
          visaRequirements={visaRequirements}
          initialLead={onboardingWizardLead}
          existingClients={effectiveWorkspace.clients}
          onCompleted={async (result) => {
            setOnboardingWizardOpen(false);
            setOnboardingWizardLead(null);
            await handleRefreshAll();
            if (result.caseId) {
              handleOpenCase(result.caseId);
            } else {
              setActiveHub('processos');
              setProcessosTab('clientes');
              setSelectedCaseId(null);
            }
          }}
        />
      )}
      {/* Assistente Guiado de Novo Caso Migratório (3 passos com chips e busca inteligente) */}
      {effectiveWorkspace && (
        <NewCaseWizardModal
          open={newCaseWizardOpen}
          onClose={() => setNewCaseWizardOpen(false)}
          role={userProfile.role}
          userProfile={userProfile}
          clients={effectiveWorkspace.clients}
          dependents={effectiveWorkspace.dependents}
          staffUsers={effectiveWorkspace.staffUsers}
          visaCategories={visaCategories}
          visaRequirements={visaRequirements}
          onRefresh={handleRefreshAll}
          onCreated={() => {
            setActiveHub('processos');
            setProcessosTab('casos');
            setSelectedCaseId(null);
          }}
          onSwitchToClientOnboarding={() => handleOpenOnboardingWizard(null)}
        />
      )}
      {/* Gaveta Lateral Global de Cliente e Processo (para Funil Kanban e atalhos sem sair da tela) */}
      {effectiveWorkspace && (
        <>
          <ClientQuickDrawer
            client={
              panelDrawerClientId
                ? effectiveWorkspace.clients.find((c) => c.id === panelDrawerClientId) ?? null
                : null
            }
            onClose={() => setPanelDrawerClientId(null)}
            role={userProfile.role}
            dependents={effectiveWorkspace.dependents}
            cases={effectiveWorkspace.cases}
            caseDocuments={effectiveWorkspace.caseDocuments}
            onRefresh={handleRefreshAll}
            onOpenCase={(caseId) => {
              setPanelDrawerClientId(null);
              handleOpenCase(caseId);
            }}
            onOpenCaseInDrawer={(caseId) => {
              setPanelDrawerClientId(null);
              setPanelDrawerCaseId(caseId);
            }}
          />
          <CaseQuickDrawer
            caseItem={
              panelDrawerCaseId
                ? effectiveWorkspace.cases.find((c) => c.id === panelDrawerCaseId) ?? null
                : null
            }
            client={
              panelDrawerCaseId
                ? effectiveWorkspace.clients.find(
                    (cl) =>
                      cl.id ===
                      effectiveWorkspace.cases.find((c) => c.id === panelDrawerCaseId)?.clientId,
                  )
                : undefined
            }
            docs={effectiveWorkspace.caseDocuments}
            tasks={effectiveWorkspace.tasks}
            deadlines={effectiveWorkspace.deadlines}
            generatedDocuments={effectiveWorkspace.generatedDocuments}
            assessments={effectiveWorkspace.viabilityAssessments}
            communicationLogs={effectiveWorkspace.communicationLogs}
            bloqueioProtocoloMinimo={empresa.bloqueioProtocoloMinimo || 100}
            brandName={empresa.nome_empresa}
            onClose={() => setPanelDrawerCaseId(null)}
            role={userProfile.role}
            userName={userProfile.nome || userProfile.email}
            staffUsers={effectiveWorkspace.staffUsers}
            visaCategories={visaCategories}
            onRefresh={handleRefreshAll}
            onOpenFullCase={(caseId) => {
              setPanelDrawerCaseId(null);
              handleOpenCase(caseId);
            }}
            onOpenClientInDrawer={(clientId) => {
              setPanelDrawerCaseId(null);
              setPanelDrawerClientId(clientId);
            }}
          />
          <StaffDeadlineNotificationDrawer
            open={notifDrawerOpen}
            onClose={() => setNotifDrawerOpen(false)}
            summary={staffDeadlineNotifs}
            prefs={staffNotifPrefs}
            onUpdatePrefs={handleUpdateStaffNotifPrefs}
            onOpenCase={handleOpenCase}
            onOpenLeads={() => handleSelectHub('leads')}
            onOpenAgenda={() => handleSelectHub('agenda')}
            onOpenLegalBase={() => {
              setActiveHub('config');
              setConfigTab('legal');
              setSelectedCaseId(null);
            }}
            onNotifyClientPortal={handleNotifyClientFromAlert}
            onSendWhatsApp={handleSendWhatsAppFromAlert}
            onCreateDeadline={handleCreateDeadlineFromAlert}
          />
        </>
      )}
    </div>
  );
};
