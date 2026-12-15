import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  BellRing,
  BookOpen,
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Copy,
  Download,
  Eye,
  FileDown,
  FileSignature,
  FileText,
  FolderOpen,
  Handshake,
  HelpCircle,
  Lock,
  LogOut,
  MessageCircle,
  Moon,
  MoreVertical,
  Printer,
  RefreshCw,
  Scale,
  Shield,
  ShieldCheck,
  Star,
  Sun,
  Trash2,
  Upload,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { CentralAlertasDocumentos } from '../components/portal/CentralAlertasDocumentos';
import { ClientActionCenterCard } from '../components/portal/ClientActionCenterCard';
import { ClientDeadlineMonitor } from '../components/portal/ClientDeadlineMonitor';
import { CriticalDocumentAlertsBanner } from '../components/portal/CriticalDocumentAlertsBanner';
import { DocumentChatWidget } from '../components/portal/DocumentChatWidget';
import { ImmigrationJourneyStepper } from '../components/portal/ImmigrationJourneyStepper';
import { ProcessTimeline } from '../components/portal/ProcessTimeline';
import { QuickConsultantChat } from '../components/portal/QuickConsultantChat';
import { ChileFirst90DaysGuide } from '../components/portal/ChileFirst90DaysGuide';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react';
import { FamilyPortalSummaryCard } from '../components/portal/FamilyPortalSummaryCard';
import { SecureDocumentUploadSection } from '../components/portal/SecureDocumentUploadSection';
import { ClientBasicProfileForm } from '../components/portal/ClientBasicProfileForm';
import { DependentManagerSection } from '../components/shared/DependentManagerSection';
import { ExtraDocumentsLegalizationSection } from '../components/shared/ExtraDocumentsLegalizationSection';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { ContractDocumentSheet } from '../components/contracts/ContractDocumentSheet';
import { SignatureCertificateCard } from '../components/contracts/SignatureCertificateCard';
import { localizePartnerPublicDescription } from '../utils/partnerHelpers';
import { SkeletonBlock, UiButton } from '../components/ui/DesignSystem';
import { reportActiveClientPortalTab } from '../services/presenceService';
import {
  buildCriticalAlertAutoNotification,
  buildCriticalDocumentAlerts,
  type CriticalDocumentAlertItem,
} from '../utils/criticalDocumentAlerts';
import { buildImmigrationDossierHighlights } from '../utils/immigrationDossierModel';
import { getSignatureDocTypeMeta, summarizeClientSignatureQueue } from '../utils/multiDocumentPackage';
import { importModuleWithRetry, lazyWithRetry } from '../utils/dynamicImportRecovery';
import { subscribeClientDocumentChat } from '../services/chatService';
import { listUserCostSimulations } from '../services/costSimulationService';
import { fetchLiveClpBrlRate } from '../services/exchangeRateService';
import { subscribeUserIdentityDocuments } from '../services/identityDocumentService';
import type { LiveCostSimulationSnapshot } from '../utils/clientConsolidatedPdfModel';
import { buildProcessEvolutionModel } from '../utils/processEvolutionModel';
import {
  buildClientPortalSimpleSummary,
  buildClientWorkflowChecklist,
} from '../utils/workspaceSimplification';
import type { PortalChatTopicId } from '../utils/documentChat';
import { useApp } from '../contexts/AppContext';
import { useTheme } from '../contexts/ThemeContext';

const CalendlyModal = lazyWithRetry(() =>
  import('../components/CalendlyModal').then((m) => ({ default: m.CalendlyModal })),
);
const DiagnosticRadarChart = lazyWithRetry(() =>
  import('../components/diagnostic/DiagnosticRadarChart').then((m) => ({ default: m.DiagnosticRadarChart })),
);
const ProcessEvolutionChart = lazyWithRetry(() =>
  import('../components/portal/ProcessEvolutionChart').then((m) => ({ default: m.ProcessEvolutionChart })),
);
const LegalBaseModal = lazyWithRetry(() =>
  import('../components/LegalBaseModal').then((m) => ({ default: m.LegalBaseModal })),
);
const PdfPreviewModal = lazyWithRetry(() =>
  import('../components/pdf/PdfPreviewModal').then((m) => ({ default: m.PdfPreviewModal })),
);
const PortalBibliotecaLegal = lazyWithRetry(() =>
  import('../components/portal/PortalBibliotecaLegal').then((m) => ({ default: m.PortalBibliotecaLegal })),
);
const ProfileIdentityDocumentsCard = lazyWithRetry(() =>
  import('../components/ProfileIdentityDocumentsCard').then((m) => ({ default: m.ProfileIdentityDocumentsCard })),
);
const SermigSimulator = lazyWithRetry(() =>
  import('../components/SermigSimulator').then((m) => ({ default: m.SermigSimulator })),
);
const CuratedPartnerNetwork = lazyWithRetry(() =>
  import('../components/partners/CuratedPartnerNetwork').then((m) => ({ default: m.CuratedPartnerNetwork })),
);
const ContractSignatureModal = lazyWithRetry(() =>
  import('../components/contracts/ContractSignatureModal').then((m) => ({ default: m.ContractSignatureModal })),
);
const ChileCostOfLivingSimulator = lazyWithRetry(() =>
  import('../components/portal/ChileCostOfLivingSimulator').then((m) => ({ default: m.ChileCostOfLivingSimulator })),
);
import { PIPELINE_STAGES } from '../data/seeds';
import {
  fetchClientPortalData,
  makeId,
  saveDocumentAudited,
  subscribeClientBudgetsLive,
  subscribeClientCaseDocumentsLive,
  subscribeClientFinancialRecordsLive,
  subscribeClientGeneratedDocumentsLive,
  subscribeClientViabilityAssessmentsLive,
  updateClientPortalDocAudited,
  uploadFileToServer,
} from '../services/firestoreService';
import {
  evaluateClientNotificationSnapshot,
  selectPrimaryClientCase,
} from '../utils/authSyncState';
import { reportAppError, translateAppError } from '../services/errorService';
import {
  buildBudgetDecisionPatch,
  buildCaseNpsPatch,
  buildClientLgpdAcceptancePatch,
  buildFinancialReceiptPatch,
  buildGeneratedDocCanvasSignaturePatch,
  buildGeneratedDocPdfSignaturePatch,
  buildGeneratedDocReadConfirmPatch,
  computeBasicProfileCompleteness,
  type ClientSignaturePatchMeta,
} from '../utils/clientPortalPatches';
import { formatSignatureHashShort, getSignatureMethodLabel } from '../utils/contractSignature';
import {
  deactivateUserPushTokens,
  enableClientBrowserNotifications,
  fetchUserPushState,
  getBrowserPushSupport,
  getEffectiveVapidConfig,
  markAllClientNotificationsRead,
  markClientNotificationRead,
  sendTestBrowserNotification,
  showBrowserProcessNotification,
  subscribeClientNotifications,
  subscribeForegroundFcm,
  updateUserPushPreferences,
  type BrowserPushSupport,
  type PushActivationMode,
} from '../services/notificationService';
import type {
  Appointment,
  Budget,
  Case,
  CaseDocument,
  Client,
  ClientNotification,
  CommunicationLog,
  Deadline,
  Dependent,
  FinancialRecord,
  GeneratedDocument,
  Lead,
  PushNotificationPreferences,
  UserIdentityDocument,
  ViabilityAssessment,
} from '../types/domain';
import {
  DEFAULT_PUSH_PREFERENCES,
  getNotificationTypeLabel,
  getPortalTabForNotification,
  shouldDeliverNotificationForPreferences,
} from '../utils/pushNotifications';
import { calcularTermometroDocumentos } from '../utils/caseMetrics';
import {
  buildGoogleCalendarUrl,
  buildWhatsAppUrl,
  downloadIcsFile,
  formatCurrency,
  formatDateBR,
  formatDateTimeBR,
  sanitizeHtml,
} from '../utils/formatters';
import {
  buildBasicDiagnosticSummary,
  buildBasicLeadSummary,
  CONSULTANCY_PLANS,
  resolveClientPortalAccess,
  type BasicDiagnosticSummary,
} from '../utils/portalAccess';
import { runDiagnosticEngine } from '../utils/diagnosticEngine';
import { buildClientActionCenter } from '../utils/clientPortalIntelligence';
import { BrandLogo, BrandRibbon, InstitutionalBrandMark, shouldUseInstitutionalMark } from '../components/BrandLogo';

interface PortalClientePageProps {
  onNavigate: (path: string) => void;
}

type PortalTab = 'processo' | 'documentos' | 'custos' | 'biblioteca' | 'simulador' | 'financeiro' | 'suporte' | 'dados';

const ALLOWED_PORTAL_TABS: PortalTab[] = ['processo', 'documentos', 'custos', 'biblioteca', 'simulador', 'financeiro', 'suporte', 'dados'];

function readInitialPortalTab(): PortalTab {
  if (typeof window === 'undefined') return 'processo';
  const param = new URLSearchParams(window.location.search).get('tab') as PortalTab | null;
  if (param && ALLOWED_PORTAL_TABS.includes(param)) return param;
  return 'processo';
}

export const PortalClientePage: React.FC<PortalClientePageProps> = ({ onNavigate }) => {
  const {
    firebaseUser,
    userProfile,
    needsEmailVerification,
    pendingVerificationEmail,
    portalClient,
    portalLeads,
    portalAccess,
    portalStage,
    empresa,
    partnersPublic,
    legalSources,
    visaCategories,
    visaRequirements,
    logout,
    refreshClientPortalAccess,
  } = useApp();
  const { isDark, toggleTheme } = useTheme();
  const [tab, setTab] = useState<PortalTab>(readInitialPortalTab);
  const [preContractTab, setPreContractTab] = useState<'resumo' | 'dados' | 'custos' | 'parceiros'>('resumo');

  useEffect(() => {
    reportActiveClientPortalTab(portalStage === 'contratado' ? tab : preContractTab);
    return () => {
      reportActiveClientPortalTab(null);
    };
  }, [portalStage, tab, preContractTab]);

  const [timelinePhaseFocus, setTimelinePhaseFocus] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [client, setClient] = useState<Client | null>(portalClient);
  const [dependents, setDependents] = useState<Dependent[]>([]);
  const [cases, setCases] = useState<Case[]>([]);
  const [docs, setDocs] = useState<CaseDocument[]>([]);
  const [identityDocs, setIdentityDocs] = useState<UserIdentityDocument[]>([]);
  const [docsLiveSynced, setDocsLiveSynced] = useState(false);
  const [identityDocsLiveSynced, setIdentityDocsLiveSynced] = useState(false);
  const [deadlines, setDeadlines] = useState<Deadline[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [assessments, setAssessments] = useState<ViabilityAssessment[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [financials, setFinancials] = useState<FinancialRecord[]>([]);
  const [genDocs, setGenDocs] = useState<GeneratedDocument[]>([]);
  const [clientLeads, setClientLeads] = useState<Lead[]>([]);
  const lastAutoCriticalNotifKeyRef = useRef<string | null>(null);

  const [calendlyOpen, setCalendlyOpen] = useState(false);
  const [lawOpen, setLawOpen] = useState(false);
  const [lgpdModalOpen, setLgpdModalOpen] = useState(false);
  const [pixCopied, setPixCopied] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState<
    'diagnostico' | 'resumo_consolidado' | 'consolidado_cliente' | 'progresso' | 'preview' | null
  >(null);
  const [pdfPreview, setPdfPreview] = useState<{ title: string; filename: string; blobUrl: string } | null>(null);
  const [viewingGenDoc, setViewingGenDoc] = useState<GeneratedDocument | null>(null);
  const [signingGenDoc, setSigningGenDoc] = useState<GeneratedDocument | null>(null);
  const [signBusy, setSignBusy] = useState(false);
  const [submittingBudgetId, setSubmittingBudgetId] = useState<string | null>(null);

  const [notifications, setNotifications] = useState<ClientNotification[]>([]);
  const [notifDrawerOpen, setNotifDrawerOpen] = useState(false);
  const [pushSupport, setPushSupport] = useState<BrowserPushSupport>({
    supported: false,
    fcmSupported: false,
    permission: 'unsupported',
  });
  const [pushActive, setPushActive] = useState(false);
  const [pushMode, setPushMode] = useState<PushActivationMode | 'inactive'>('inactive');
  const [pushPrefs, setPushPrefs] = useState<PushNotificationPreferences>({ ...DEFAULT_PUSH_PREFERENCES });
  const [pushPrefsBusy, setPushPrefsBusy] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [testNotifBusy, setTestNotifBusy] = useState(false);
  const [pushToast, setPushToast] = useState<{
    title: string;
    body: string;
    tab?: PortalTab;
    kind?: 'process' | 'critical_doc';
  } | null>(null);

  const pushActiveRef = useRef(false);
  const pushPrefsRef = useRef<PushNotificationPreferences>({ ...DEFAULT_PUSH_PREFERENCES });
  const initialNotifLoadedRef = useRef(false);
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const portalMountedAtMsRef = useRef<number>(Date.now());
  const lastNotifRefreshMsRef = useRef<number>(0);
  const loadedPortalClientIdRef = useRef<string | null>(null);
  const portalLoadSeqRef = useRef<number>(0);

  pushActiveRef.current = pushActive;
  pushPrefsRef.current = pushPrefs;

  const [npsNota, setNpsNota] = useState(5);
  const [npsComent, setNpsComent] = useState('');
  const [showPortalRadar, setShowPortalRadar] = useState(false);
  const [showEvolutionChart, setShowEvolutionChart] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const [overviewSection, setOverviewSection] = useState<'jornada' | 'chegada90' | 'familia' | 'prazos' | 'dossie'>('jornada');
  const [docsSection, setDocsSection] = useState<'checklist' | 'extras' | 'oficiais' | 'identidade'>('checklist');
  const [helpSection, setHelpSection] = useState<'suporte' | 'biblioteca' | 'parceiros' | 'simulador'>('suporte');
  const [pdfMenuOpen, setPdfMenuOpen] = useState(false);
  const [pushSettingsOpen, setPushSettingsOpen] = useState(false);
  const [officialDocSearch, setOfficialDocSearch] = useState('');
  const [officialDocStatusFilter, setOfficialDocStatusFilter] = useState<'todos' | 'pendentes' | 'assinados'>('todos');
  const [portalChatMessages, setPortalChatMessages] = useState<CommunicationLog[]>([]);
  const [quickChatIntent, setQuickChatIntent] = useState<{
    nonce: number;
    topic?: PortalChatTopicId;
    prefillMessage?: string;
  }>({ nonce: 0 });
  const [mobileUtilityOpen, setMobileUtilityOpen] = useState(false);
  const mobileUtilityRef = useRef<HTMLDivElement | null>(null);
  const pdfMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (tab === 'biblioteca') setHelpSection('biblioteca');
    else if (tab === 'simulador') setHelpSection('simulador');
  }, [tab]);

  useEffect(() => {
    if (!mobileUtilityOpen && !pdfMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (mobileUtilityOpen && mobileUtilityRef.current && !mobileUtilityRef.current.contains(e.target as Node)) {
        setMobileUtilityOpen(false);
      }
      if (pdfMenuOpen && pdfMenuRef.current && !pdfMenuRef.current.contains(e.target as Node)) {
        setPdfMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileUtilityOpen(false);
        setPdfMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileUtilityOpen, pdfMenuOpen]);

  const handlePortalLogout = useCallback(async () => {
    setMobileUtilityOpen(false);
    await logout();
  }, [logout]);

  const portalRadarDimensions = useMemo(() => {
    const leadAnswers = clientLeads[0]?.respostasTriagem;
    if (!leadAnswers) return null;
    try {
      const fullResult = runDiagnosticEngine(
        leadAnswers,
        visaCategories,
        visaRequirements,
        legalSources,
        empresa,
      );
      const summary = buildBasicDiagnosticSummary(fullResult, leadAnswers);
      return summary.dimensoes && summary.dimensoes.length > 0 ? summary.dimensoes : null;
    } catch {
      return null;
    }
  }, [clientLeads, visaCategories, visaRequirements, legalSources, empresa]);

  const [syncCheckBusy, setSyncCheckBusy] = useState(false);
  const [syncCheckMsg, setSyncCheckMsg] = useState<string | null>(null);

  const effectiveClientId =
    portalStage === 'contratado'
      ? portalClient?.id || userProfile?.clientId || null
      : null;

  const knownClientId =
    portalStage === 'contratado' || portalStage === 'pendente'
      ? portalClient?.id || userProfile?.clientId || null
      : null;

  const hasActivePortalAuth = Boolean(firebaseUser);

  // Assinatura única em tempo real para o Chat Rápido (compartilhada entre o card e o drawer flutuante)
  useEffect(() => {
    if (!hasActivePortalAuth || !effectiveClientId) {
      setPortalChatMessages([]);
      return;
    }
    const unsub = subscribeClientDocumentChat(
      effectiveClientId,
      (list) => setPortalChatMessages(list),
      () => {},
    );
    return () => unsub();
  }, [hasActivePortalAuth, effectiveClientId]);

  // Mantém o registro local de cliente e leads sincronizado com as atualizações em tempo real do AppContext
  useEffect(() => {
    if (portalClient) {
      setClient(portalClient);
    }
  }, [portalClient]);

  const canAccessSimulator = Boolean(
    (client || portalClient)?.simuladorSermigLiberado === true ||
      (portalAccess && 'capabilities' in portalAccess && portalAccess.capabilities.showSermigSimulator),
  );

  useEffect(() => {
    if (tab === 'simulador' && !canAccessSimulator) {
      setTab('processo');
    }
  }, [tab, canAccessSimulator]);

  useEffect(() => {
    if (portalLeads.length > 0) {
      setClientLeads(portalLeads);
    }
  }, [portalLeads]);

  const portalClientRef = useRef<Client | null>(portalClient);
  const portalLeadsRef = useRef<Lead[]>(portalLeads);
  portalClientRef.current = portalClient;
  portalLeadsRef.current = portalLeads;

  const loadPortal = useCallback(async (options?: { silent?: boolean; force?: boolean }) => {
    // Aguarda portalStage === 'contratado' (com users/{uid}.clientId já gravado no Firestore pelo AppContext)
    // antes de consultar coleções protegidas por isCliente().
    if (portalStage !== 'contratado' || !effectiveClientId) {
      loadedPortalClientIdRef.current = null;
      setLoading(false);
      return;
    }
    const seq = ++portalLoadSeqRef.current;
    const isInitialLoadForClient = loadedPortalClientIdRef.current !== effectiveClientId;
    const showSpinner = !options?.silent && isInitialLoadForClient;
    if (showSpinner) {
      setLoading(true);
    }
    try {
      const data = await fetchClientPortalData(effectiveClientId, {
        skipCaseDocuments: true,
        force: Boolean(options?.force),
      });
      if (seq !== portalLoadSeqRef.current) return;
      loadedPortalClientIdRef.current = effectiveClientId;
      const resolvedClient = data.client || portalClientRef.current;
      setClient(resolvedClient);
      setDependents(data.dependents);
      setCases(data.cases);
      if (data.caseDocuments.length > 0) {
        setDocs(data.caseDocuments);
      }
      setDeadlines(data.deadlines);
      setAppointments(data.appointments);
      setAssessments((prev) => (data.viabilityAssessments.length > 0 || prev.length === 0 ? data.viabilityAssessments : prev));
      setBudgets((prev) => (data.budgets.length > 0 || prev.length === 0 ? data.budgets : prev));
      setFinancials((prev) => (data.financialRecords.length > 0 || prev.length === 0 ? data.financialRecords : prev));
      setGenDocs((prev) => (data.generatedDocuments.length > 0 || prev.length === 0 ? data.generatedDocuments : prev));
      setClientLeads(data.leads.length > 0 ? data.leads : portalLeadsRef.current);
    } finally {
      if (seq === portalLoadSeqRef.current && showSpinner) {
        setLoading(false);
      }
    }
  }, [portalStage, effectiveClientId]);

  const refreshPortalSilent = useCallback(() => loadPortal({ silent: true, force: true }), [loadPortal]);

  const loadPortalRef = useRef(loadPortal);
  loadPortalRef.current = loadPortal;

  useEffect(() => {
    void loadPortal();
  }, [loadPortal]);

  // Monitoramento em tempo real dos documentos do processo no Firestore para Alertas Críticos
  useEffect(() => {
    if (!hasActivePortalAuth || portalStage !== 'contratado' || !effectiveClientId) {
      setDocsLiveSynced(false);
      return;
    }
    const unsub = subscribeClientCaseDocumentsLive(
      effectiveClientId,
      (liveDocs) => {
        setDocs(liveDocs);
        setDocsLiveSynced(true);
      },
      () => {
        setDocsLiveSynced(false);
      },
    );
    return () => unsub();
  }, [hasActivePortalAuth, portalStage, effectiveClientId]);

  // Monitoramento em tempo real de Orçamentos e Contratos/Documentos Oficiais (inclusive na fase pré-contratual pendente)
  useEffect(() => {
    if (!hasActivePortalAuth || !knownClientId) {
      setBudgets([]);
      setGenDocs([]);
      return;
    }
    const unsubBudgets = subscribeClientBudgetsLive(
      knownClientId,
      (liveBudgets) => setBudgets(liveBudgets),
      () => {},
    );
    const unsubGenDocs = subscribeClientGeneratedDocumentsLive(
      knownClientId,
      (liveGenDocs) => setGenDocs(liveGenDocs),
      () => {},
    );
    return () => {
      unsubBudgets();
      unsubGenDocs();
    };
  }, [hasActivePortalAuth, knownClientId]);

  // Monitoramento em tempo real de Parcelas Financeiras e Pareceres Técnicos liberados
  useEffect(() => {
    if (!hasActivePortalAuth || portalStage !== 'contratado' || !effectiveClientId) {
      return;
    }
    const unsubFinancials = subscribeClientFinancialRecordsLive(
      effectiveClientId,
      (liveFinancials) => setFinancials(liveFinancials),
      () => {},
    );
    const unsubAssessments = subscribeClientViabilityAssessmentsLive(
      effectiveClientId,
      (liveAssessments) => setAssessments(liveAssessments),
      () => {},
    );
    return () => {
      unsubFinancials();
      unsubAssessments();
    };
  }, [hasActivePortalAuth, portalStage, effectiveClientId]);

  // Monitoramento em tempo real dos documentos de identidade digitalizados (/users/{uid}/identityDocuments)
  useEffect(() => {
    if (!hasActivePortalAuth || !userProfile?.uid) {
      setIdentityDocs([]);
      setIdentityDocsLiveSynced(false);
      return;
    }
    const unsub = subscribeUserIdentityDocuments(
      userProfile.uid,
      (liveIdentityDocs) => {
        setIdentityDocs(liveIdentityDocs);
        setIdentityDocsLiveSynced(true);
      },
      () => {
        setIdentityDocsLiveSynced(false);
      },
    );
    return () => unsub();
  }, [hasActivePortalAuth, userProfile?.uid]);

  const criticalDocumentAlertsSnapshot = useMemo(() => {
    const currentCase = cases[0] || null;
    const scopedCaseDocs =
      portalStage === 'contratado'
        ? currentCase
          ? (() => {
              const byCase = docs.filter((d) => d.caseId === currentCase.id);
              return byCase.length > 0 ? byCase : docs;
            })()
          : docs
        : [];
    return buildCriticalDocumentAlerts({
      docs: scopedCaseDocs,
      identityDocs,
      client: client || portalClient,
      dependents,
      visaRequirements,
    });
  }, [portalStage, cases, docs, identityDocs, client, portalClient, dependents, visaRequirements]);

  // Disparo automático de notificação quando um documento no Firestore estiver vencido ou prestes a expirar
  useEffect(() => {
    if (!criticalDocumentAlertsSnapshot.hasAlerts) return;
    if (!docsLiveSynced && !identityDocsLiveSynced && docs.length === 0 && identityDocs.length === 0) return;

    const autoNotif = buildCriticalAlertAutoNotification(criticalDocumentAlertsSnapshot);
    if (!autoNotif) return;

    if (lastAutoCriticalNotifKeyRef.current === autoNotif.key) return;
    const storageKey = `__DM_CRITICAL_DOC_ALERT_${userProfile?.uid || 'anon'}__`;
    try {
      if (typeof window !== 'undefined' && window.sessionStorage.getItem(storageKey) === autoNotif.key) {
        lastAutoCriticalNotifKeyRef.current = autoNotif.key;
        return;
      }
      if (typeof window !== 'undefined') {
        window.sessionStorage.setItem(storageKey, autoNotif.key);
      }
    } catch {
      // ignore storage errors
    }

    lastAutoCriticalNotifKeyRef.current = autoNotif.key;
    setPushToast({
      title: autoNotif.title,
      body: autoNotif.body,
      tab: 'documentos',
      kind: 'critical_doc',
    });

    if (
      pushActiveRef.current &&
      shouldDeliverNotificationForPreferences('documento', pushPrefsRef.current)
    ) {
      void showBrowserProcessNotification({
        id: autoNotif.key,
        title: autoNotif.title,
        body: autoNotif.body,
        url: '/portal?tab=documentos',
      });
    }
  }, [
    criticalDocumentAlertsSnapshot,
    docsLiveSynced,
    identityDocsLiveSynced,
    docs.length,
    identityDocs.length,
    userProfile?.uid,
  ]);

  useEffect(() => {
    if (!hasActivePortalAuth || portalStage !== 'contratado' || !effectiveClientId || !userProfile?.uid) return;
    let active = true;
    initialNotifLoadedRef.current = false;
    seenNotifIdsRef.current = new Set();

    void getBrowserPushSupport().then((support) => {
      if (active) setPushSupport(support);
    });
    void fetchUserPushState(userProfile.uid)
      .then((state) => {
        if (!active) return;
        setPushActive(state.active);
        setPushMode(state.mode);
        setPushPrefs(state.preferencias);
      })
      .catch(() => undefined);

    portalMountedAtMsRef.current = Date.now();
    const unsubNotifs = subscribeClientNotifications(
      effectiveClientId,
      (list, meta) => {
        if (!active) return;
        setNotifications(list);

        const nowMs = Date.now();
        const evaluation = evaluateClientNotificationSnapshot({
          items: list,
          fromCache: Boolean(meta?.fromCache),
          initialLoaded: initialNotifLoadedRef.current,
          seenIds: seenNotifIdsRef.current,
          sessionStartedAtMs: portalMountedAtMsRef.current,
          lastRefreshAtMs: lastNotifRefreshMsRef.current,
          nowMs,
        });

        initialNotifLoadedRef.current = evaluation.nextInitialLoaded;
        list.forEach((n) => seenNotifIdsRef.current.add(n.id));

        if (evaluation.shouldNotify && evaluation.freshUnreadIds.length > 0) {
          const latest = list.find((n) => n.id === evaluation.freshUnreadIds[0]);
          if (latest && shouldDeliverNotificationForPreferences(latest.tipo, pushPrefsRef.current)) {
            const targetTab = getPortalTabForNotification(latest.tipo, latest.linkDestino);
            setPushToast({ title: latest.titulo, body: latest.mensagem, tab: targetTab });
            if (pushActiveRef.current) {
              void showBrowserProcessNotification({
                id: latest.id,
                title: latest.titulo,
                body: latest.mensagem,
                url: latest.linkDestino || `/portal?tab=${targetTab}`,
              });
            }
          }
        }
        if (evaluation.shouldRefreshPortal) {
          lastNotifRefreshMsRef.current = nowMs;
          void loadPortalRef.current({ silent: true, force: true });
        }
      },
    );

    const unsubFcm = subscribeForegroundFcm((payload) => {
      if (!active) return;
      const tipo = payload.data?.tipo;
      if (!shouldDeliverNotificationForPreferences(tipo, pushPrefsRef.current)) {
        void loadPortalRef.current({ silent: true, force: true });
        return;
      }
      const notifId = payload.data?.notificationId;
      if (notifId) {
        seenNotifIdsRef.current.add(notifId);
      }
      const title = payload.notification?.title || payload.data?.title || 'Atualização do Processo';
      const body = payload.notification?.body || payload.data?.body || 'Seu processo teve uma nova movimentação.';
      const targetTab = getPortalTabForNotification(tipo, payload.data?.url);
      setPushToast({ title, body, tab: targetTab });
      if (pushActiveRef.current) {
        void showBrowserProcessNotification({
          id: notifId,
          title,
          body,
          url: payload.data?.url || `/portal?tab=${targetTab}`,
        });
      }
      void loadPortalRef.current({ silent: true, force: true });
    });

    return () => {
      active = false;
      unsubNotifs();
      unsubFcm();
    };
  }, [hasActivePortalAuth, portalStage, effectiveClientId, userProfile?.uid]);

  const handleManualPortalRefresh = async () => {
    if (syncCheckBusy) return;
    setSyncCheckBusy(true);
    setSyncCheckMsg(null);
    try {
      const resolved = await refreshClientPortalAccess();
      if (resolved?.kind === 'active_paid') {
        setSyncCheckMsg(null);
      } else if (resolved?.kind === 'pending_release') {
        setSyncCheckMsg('Cadastro localizado, mas o acesso completo ainda aguarda liberação pela equipe no painel.');
      } else {
        setSyncCheckMsg('Acesso mantido no modo Diagnóstico Gratuito. Confirme com o consultor o e-mail vinculado à contratação.');
      }
    } finally {
      setSyncCheckBusy(false);
    }
  };

  const exportOfficialDocToPdf = useCallback(
    async (gd: GeneratedDocument) => {
      try {
        const { exportGeneratedOfficialDocPdf } = await import('../components/pdf/ClientPortalPdfDocuments');
        const fallbackName = client?.nomeCompleto || userProfile?.nome || 'Cliente';
        const fallbackEmail = client?.email || userProfile?.email || '';
        await exportGeneratedOfficialDocPdf({
          empresa,
          titulo: gd.titulo,
          conteudo: gd.conteudoHtml,
          codigoVerificacao: gd.codigoVerificacao || gd.id,
          versao: gd.versao,
          status: gd.status,
          clienteNome: fallbackName,
          assinaturaDataUrl: gd.assinaturaDataUrl,
          assinaturaUrl: gd.assinaturaUrl,
          assinadoEm: gd.assinadoEm,
          assinaturaMetodo: gd.assinaturaMetodo,
          assinadoPorNome: gd.assinadoPorNome || fallbackName,
          assinadoPorEmail: gd.assinadoPorEmail || fallbackEmail,
          assinadoPorDocumento:
            gd.assinadoPorDocumento ||
            client?.cpf ||
            (typeof client?.passaporte?.numero === 'string' ? client.passaporte.numero : undefined),
          assinaturaHashSha256: gd.assinaturaHashSha256,
          requerAssinaturaDiretor: gd.requerAssinaturaDiretor,
          diretorAssinaturaDataUrl: gd.diretorAssinaturaDataUrl,
          diretorAssinadoEm: gd.diretorAssinadoEm,
          diretorAssinaturaMetodo: gd.diretorAssinaturaMetodo,
          diretorAssinadoPorNome: gd.diretorAssinadoPorNome,
          diretorAssinadoPorCargo: gd.diretorAssinadoPorCargo,
          diretorAssinadoPorEmail: gd.diretorAssinadoPorEmail,
          diretorAssinadoPorDocumento: gd.diretorAssinadoPorDocumento,
          diretorAssinaturaHashSha256: gd.diretorAssinaturaHashSha256,
          confirmadoLeituraEm: gd.confirmadoLeituraEm,
          canceladoMotivo: gd.canceladoEm ? gd.motivoCancelamento : undefined,
        });
      } catch (err) {
        reportAppError(err, { source: 'pdf' });
        const friendly = translateAppError(err, { source: 'pdf' });
        setFeedbackMsg(`${friendly.title}: ${friendly.message}`);
      }
    },
    [client, empresa, userProfile?.email, userProfile?.nome],
  );

  const handleBudgetDecision = async (b: Budget, decision: 'Aprovado' | 'Recusado') => {
    if (submittingBudgetId === b.id) return;
    setSubmittingBudgetId(b.id);
    try {
      const nowIso = new Date().toISOString();
      await updateClientPortalDocAudited(
        'budgets',
        b.id,
        buildBudgetDecisionPatch(decision, nowIso),
        'status',
        b.status,
      );
      setBudgets((prev) =>
        prev.map((item) =>
          item.id === b.id ? { ...item, status: decision, aprovadoEm: nowIso, updatedAt: nowIso } : item,
        ),
      );
      setFeedbackMsg(`Orçamento ${b.numeroOrcamento} marcado como ${decision}.`);
      await loadPortalRef.current({ silent: true, force: true });
    } catch (err) {
      const friendly = translateAppError(err, { source: 'portal-budget' });
      setFeedbackMsg(`${friendly.title}: ${friendly.message}`);
    } finally {
      setSubmittingBudgetId((curr) => (curr === b.id ? null : curr));
    }
  };

  const handleConfirmGenDocRead = async (gd: GeneratedDocument) => {
    try {
      const nowIso = new Date().toISOString();
      const confirmedBy = (client || portalClient)?.nomeCompleto || userProfile?.nome || userProfile?.email || 'Cliente';
      const patch = buildGeneratedDocReadConfirmPatch(confirmedBy, nowIso);
      await updateClientPortalDocAudited(
        'generatedDocuments',
        gd.id,
        patch,
        'confirmadoLeituraEm',
        gd.confirmadoLeituraEm,
      );
      setGenDocs((prev) =>
        prev.map((item) =>
          item.id === gd.id ? { ...item, ...(patch as Partial<GeneratedDocument>) } : item,
        ),
      );
      setViewingGenDoc((prev) =>
        prev && prev.id === gd.id ? { ...prev, ...(patch as Partial<GeneratedDocument>) } : prev,
      );
      setFeedbackMsg(`Leitura de "${gd.titulo}" confirmada.`);
      await loadPortalRef.current({ silent: true, force: true });
    } catch (err) {
      const friendly = translateAppError(err, { source: 'portal-gendoc-read' });
      setFeedbackMsg(`${friendly.title}: ${friendly.message}`);
    }
  };

  const handleSignGenDocCanvas = async (
    gd: GeneratedDocument,
    dataUrl: string,
    meta?: ClientSignaturePatchMeta,
    nowIsoArg?: string,
  ) => {
    setSignBusy(true);
    try {
      const nowIso = nowIsoArg || new Date().toISOString();
      const patch = buildGeneratedDocCanvasSignaturePatch(dataUrl, nowIso, meta);
      await updateClientPortalDocAudited(
        'generatedDocuments',
        gd.id,
        patch,
        'assinatura_cliente',
        gd.status,
      );
      setGenDocs((prev) =>
        prev.map((item) =>
          item.id === gd.id ? { ...item, ...(patch as Partial<GeneratedDocument>) } : item,
        ),
      );
      setFeedbackMsg(`Documento "${gd.titulo}" assinado com sucesso e certificado gerado.`);
      await loadPortalRef.current({ silent: true, force: true });
    } catch (err) {
      const friendly = translateAppError(err, { source: 'portal-gendoc-sign' });
      setFeedbackMsg(`${friendly.title}: ${friendly.message}`);
      throw err;
    } finally {
      setSignBusy(false);
    }
  };

  const handleUploadSignedGenDocPdf = async (
    gd: GeneratedDocument,
    file: File,
    meta?: ClientSignaturePatchMeta,
    nowIsoArg?: string,
  ): Promise<string> => {
    setSignBusy(true);
    try {
      const uploaded = await uploadFileToServer(file);
      const nowIso = nowIsoArg || new Date().toISOString();
      const patch = buildGeneratedDocPdfSignaturePatch(uploaded.url, nowIso, meta);
      await updateClientPortalDocAudited(
        'generatedDocuments',
        gd.id,
        patch,
        'assinatura_pdf_cliente',
        gd.status,
      );
      setGenDocs((prev) =>
        prev.map((item) =>
          item.id === gd.id ? { ...item, ...(patch as Partial<GeneratedDocument>) } : item,
        ),
      );
      setFeedbackMsg(`Arquivo assinado de "${gd.titulo}" enviado com sucesso!`);
      await loadPortalRef.current({ silent: true, force: true });
      return uploaded.url;
    } catch (err) {
      const friendly = translateAppError(err, { source: 'portal-gendoc-upload' });
      setFeedbackMsg(`${friendly.title}: ${friendly.message}`);
      throw err;
    } finally {
      setSignBusy(false);
    }
  };

  if (portalStage === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[#F7F8FA] dark:bg-[#070B12]">
        <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl overflow-hidden max-w-md w-full text-center shadow-[0_12px_36px_rgba(7,14,28,0.08)]">
          <BrandRibbon className="h-[3px] w-full" />
          <div className="p-8 space-y-3">
            <RefreshCw className="w-6 h-6 text-[#0F3D91] dark:text-[#60A5FA] animate-spin mx-auto" />
            <h1 className="text-lg font-bold text-[#0B1628] dark:text-white">Sincronizando Portal do Cliente...</h1>
            <p className="text-sm text-[#475569] dark:text-slate-300">
              Validando sua permissão no Firestore e preparando seus documentos.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (needsEmailVerification) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[#F7F8FA] dark:bg-[#070B12]">
        <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl overflow-hidden max-w-md w-full text-center shadow-[0_12px_36px_rgba(7,14,28,0.08)]">
          <BrandRibbon className="h-[3px] w-full" />
          <div className="p-8 space-y-4">
            <p className="brand-kicker">Confirmação de E-mail</p>
            <h1 className="font-display text-2xl font-bold text-[#0B1628] dark:text-white">
              Confirme seu e-mail para continuar
            </h1>
            <p className="text-sm text-[#475569] dark:text-slate-300 leading-relaxed">
              Enviamos um link de confirmação para{' '}
              <strong className="text-[#0B1628] dark:text-white">{pendingVerificationEmail || 'seu e-mail'}</strong>.
              Valide o link recebido para liberar o Portal do Cliente.
            </p>
            <div className="flex flex-wrap justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('/acompanhar')}
                className="px-5 py-2.5 rounded-lg text-sm font-semibold text-[#070E1C] bg-[#E5C77B] hover:bg-[#F0D692] transition-colors"
              >
                Confirmar e acessar Portal
              </button>
              <button
                type="button"
                onClick={logout}
                className="px-4 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-xs font-semibold text-[#0B1628] dark:text-slate-100 hover:bg-[#F7F8FA] dark:hover:bg-[#192842]"
              >
                Trocar conta
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!userProfile || userProfile.role !== 'cliente' || portalStage === 'unauthenticated') {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[#F7F8FA] dark:bg-[#070B12]">
        <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl overflow-hidden max-w-md w-full text-center shadow-[0_12px_36px_rgba(7,14,28,0.08)]">
          <BrandRibbon className="h-[3px] w-full" />
          <div className="p-8 space-y-4">
            <h1 className="font-display text-2xl font-bold text-[#0B1628] dark:text-white">Portal do Cliente</h1>
            <p className="text-sm text-[#475569] dark:text-slate-300">
              Entre com sua conta Google ou faça seu cadastro com e-mail e senha para acompanhar seu diagnóstico ou processo contratado.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('/acompanhar')}
              className="px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-[#0B1628] hover:bg-[#152847] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] transition-colors"
            >
              Entrar ou Criar Cadastro
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (portalStage === 'inativo') {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[#F7F8FA] dark:bg-[#070B12]">
        <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl overflow-hidden max-w-md w-full text-center shadow-[0_12px_36px_rgba(7,14,28,0.08)]">
          <BrandRibbon className="h-[3px] w-full" />
          <div className="p-8 space-y-4">
            <p className="brand-kicker">Portal do Cliente · Conta Desativada</p>
            <h1 className="font-display text-2xl font-bold text-[#0B1628] dark:text-white">Acesso Temporariamente Inativo</h1>
            <p className="text-sm text-[#475569] dark:text-slate-300 leading-relaxed">
              {portalAccess?.kind === 'inactive'
                ? portalAccess.reason
                : 'Seu acesso ao portal está inativo no momento. Fale com a consultoria para reativar.'}
            </p>
            <div className="flex flex-wrap justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={logout}
                className="px-4 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-xs font-semibold text-[#0B1628] dark:text-slate-100 hover:bg-[#F7F8FA] dark:hover:bg-[#192842]"
              >
                Trocar conta
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Exportação consolidada em PDF (Status do Processo + Alertas + Honorários/Pagamentos + Simulações de Custo no Chile)
  // Compartilhada entre o portal pré-contratual (diagnóstico/pendente) e o portal completo do cliente.
  const handlePreviewClientConsolidatedPdf = async (liveSnapshot?: LiveCostSimulationSnapshot | null) => {
    if (pdfBusy) return;
    setPdfBusy('consolidado_cliente');
    setFeedbackMsg(null);
    try {
      const currentCase = portalStage === 'contratado' ? cases[0] || null : null;
      const scopedDocs =
        portalStage === 'contratado'
          ? currentCase
            ? (() => {
                const byCase = docs.filter((d) => d.caseId === currentCase.id);
                return byCase.length > 0 ? byCase : docs;
              })()
            : docs
          : [];
      const currentClient = client || portalClient;
      const currentLead = clientLeads[0] || null;
      const currentThermo =
        portalStage === 'contratado'
          ? calcularTermometroDocumentos(scopedDocs, empresa.bloqueioProtocoloMinimo || 100)
          : null;

      let resolvedModality: 'completa' | 'orientativa' = 'completa';
      if (portalStage === 'contratado') {
        const accessRes =
          portalAccess?.kind === 'active_paid'
            ? portalAccess
            : resolveClientPortalAccess({
                userProfile,
                client: currentClient,
                activeCase: currentCase,
                leads: clientLeads,
              });
        if (accessRes.kind === 'active_paid') {
          resolvedModality = accessRes.modality;
        }
      }

      const stageLabel =
        portalStage === 'contratado'
          ? CONSULTANCY_PLANS[resolvedModality].nome
          : portalStage === 'pendente'
            ? 'Liberação em Andamento'
            : 'Diagnóstico Gratuito';

      const currentProcessEvolution = currentCase
        ? buildProcessEvolutionModel({
            activeCase: currentCase,
            docs: scopedDocs,
            assessments,
            lead: currentLead,
            deadlines,
            modality: resolvedModality,
            currentReadinessPct: currentThermo?.notaGeral,
          })
        : null;

      const [savedCostSimulations, liveExchangeRate] = await Promise.all([
        listUserCostSimulations(userProfile.uid).catch(() => []),
        fetchLiveClpBrlRate(false).catch(() => null),
      ]);

      const { buildClientConsolidatedPdfBlob } = await importModuleWithRetry(
        () => import('../components/pdf/ClientConsolidatedSummaryPdf'),
      );
      const { blob, filename } = await buildClientConsolidatedPdfBlob({
        empresa,
        userProfile,
        client: currentClient,
        dependents: portalStage === 'contratado' ? dependents : [],
        activeCase: currentCase,
        lead: currentLead,
        docs: scopedDocs,
        identityDocs,
        deadlines: portalStage === 'contratado' ? deadlines : [],
        appointments: portalStage === 'contratado' ? appointments : [],
        budgets: portalStage === 'contratado' ? budgets : [],
        financials: portalStage === 'contratado' ? financials : [],
        costSimulations: savedCostSimulations,
        liveCostSimulation: liveSnapshot || null,
        liveExchangeRate,
        criticalAlertsSnapshot: criticalDocumentAlertsSnapshot,
        processEvolution: currentProcessEvolution,
        thermo: currentThermo,
        portalStageLabel: stageLabel,
      });

      const blobUrl = URL.createObjectURL(blob);
      setPdfPreview((prev) => {
        if (prev?.blobUrl) URL.revokeObjectURL(prev.blobUrl);
        return {
          title: 'Pré-visualização: Resumo Consolidado — Processo & Custos (PDF)',
          filename,
          blobUrl,
        };
      });
    } catch (err) {
      reportAppError(err, { source: 'pdf' });
      const friendly = translateAppError(err, { source: 'pdf' });
      setFeedbackMsg(
        friendly?.message ||
          (err instanceof Error
            ? err.message
            : 'Não foi possível gerar o Resumo Consolidado em PDF.'),
      );
    } finally {
      setPdfBusy(null);
    }
  };

  // Transição unificada: Modo Diagnóstico Gratuito ou Liberação Pendente gerenciado centralmente pelo AppContext.
  // Assim que a equipe liberar portalLiberado=true no Firestore, o AppContext transiciona automaticamente para 'contratado'.
  if (portalStage === 'gratuito' || portalStage === 'pendente') {
    const basicSummary =
      portalAccess?.kind === 'free_diagnostic_only'
        ? portalAccess.basicDiagnostic
        : portalAccess?.kind === 'pending_release'
          ? portalAccess.basicDiagnostic
          : null;
    const isPending = portalStage === 'pendente';
    const freePrimaryLead = clientLeads[0] || null;

    const buildFreeDossierInput = () => {
      const consultantNotes = {
        text: freePrimaryLead?.notas?.trim() || undefined,
        authorName: empresa.responsavel_tecnico || empresa.nome_empresa,
        authorRole: 'Responsável Técnico · Consultoria de Imigração (Visto e RUT)',
        updatedAt: freePrimaryLead?.updatedAt || freePrimaryLead?.createdAt,
      };
      const digitalSignature = {
        signerName: empresa.responsavel_tecnico || empresa.nome_empresa,
        signerRole: 'Responsável Técnico · Consultoria de Imigração (Visto e RUT)',
        signedAt: new Date().toISOString(),
      };
      if (freePrimaryLead?.respostasTriagem) {
        const fullResult = runDiagnosticEngine(
          freePrimaryLead.respostasTriagem,
          visaCategories,
          visaRequirements,
          legalSources,
          empresa,
        );
        return {
          empresa,
          result: fullResult,
          answers: freePrimaryLead.respostasTriagem,
          summary: buildBasicDiagnosticSummary(fullResult, freePrimaryLead.respostasTriagem),
          protocolo: freePrimaryLead.id,
          consultantNotes,
          digitalSignature,
        };
      }
      return {
        empresa,
        summary: basicSummary || undefined,
        protocolo: freePrimaryLead?.id || portalClient?.id || 'DIAGNOSTICO',
        consultantNotes,
        digitalSignature,
      };
    };

    const freeDossierHighlights = basicSummary
      ? buildImmigrationDossierHighlights({ summary: basicSummary, locale: 'pt-BR' })
      : null;

    const handleExportFreeDossierPdf = async () => {
      if (pdfBusy) return;
      setPdfBusy('diagnostico');
      setFeedbackMsg(null);
      try {
        const { exportClientDiagnosticPdf } = await importModuleWithRetry(
          () => import('../utils/clientDiagnosticPdf'),
        );
        const filename = await exportClientDiagnosticPdf(buildFreeDossierInput());
        setFeedbackMsg(`Dossiê de Imigração exportado em PDF (${filename}).`);
      } catch (err) {
        setFeedbackMsg(err instanceof Error ? err.message : 'Não foi possível gerar o Dossiê de Imigração em PDF.');
      } finally {
        setPdfBusy(null);
      }
    };

    const handleExportFreeConsolidatedDiagnosticPdf = async () => {
      if (pdfBusy) return;
      setPdfBusy('resumo_consolidado');
      setFeedbackMsg(null);
      try {
        const freeInput = buildFreeDossierInput();
        const { exportConsolidatedDiagnosticPdf } = await importModuleWithRetry(
          () => import('../components/pdf/ConsolidatedDiagnosticPdfDocument'),
        );
        const filename = await exportConsolidatedDiagnosticPdf({
          empresa,
          userProfile,
          client: portalClient,
          lead: freePrimaryLead,
          result: 'result' in freeInput ? freeInput.result : null,
          basicSummary: freeInput.summary || basicSummary,
        });
        setFeedbackMsg(`Resumo consolidado do diagnóstico exportado em PDF (${filename}).`);
      } catch (err) {
        reportAppError(err, { source: 'pdf' });
        setFeedbackMsg(
          err instanceof Error ? err.message : 'Não foi possível gerar o PDF consolidado do diagnóstico migratório.',
        );
      } finally {
        setPdfBusy(null);
      }
    };

    const handlePreviewFreeDossierPdf = async () => {
      if (pdfBusy) return;
      setPdfBusy('preview');
      setFeedbackMsg(null);
      try {
        const { buildClientDiagnosticPdfBlob } = await importModuleWithRetry(
          () => import('../utils/clientDiagnosticPdf'),
        );
        const { blob, filename } = await buildClientDiagnosticPdfBlob(buildFreeDossierInput());
        const blobUrl = URL.createObjectURL(blob);
        setPdfPreview((prev) => {
          if (prev?.blobUrl) URL.revokeObjectURL(prev.blobUrl);
          return {
            title: 'Pré-visualização: Dossiê de Imigração — Visto & RUT (PDF)',
            filename,
            blobUrl,
          };
        });
      } catch (err) {
        setFeedbackMsg(err instanceof Error ? err.message : 'Não foi possível abrir a pré-visualização do Dossiê em PDF.');
      } finally {
        setPdfBusy(null);
      }
    };

    return (
      <div className="min-h-screen flex flex-col bg-[#F7F8FA] dark:bg-[#070B12] overflow-x-hidden">
        <header className="bg-white/95 dark:bg-[#0B1220]/95 backdrop-blur-xl border-b border-[#E5E7EB] dark:border-[#1E293B] sticky top-0 z-30">
          <BrandRibbon className="h-[3px] w-full no-print" />
          <div className="max-w-5xl mx-auto px-3.5 sm:px-6 min-h-14 sm:min-h-16 py-2 sm:py-2.5 flex items-center justify-between gap-2 sm:gap-3">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
              {shouldUseInstitutionalMark(isDark ? (empresa.logoDarkUrl || empresa.logoUrl) : empresa.logoUrl) ? (
                <InstitutionalBrandMark tone="auto" size="compact" compactMobileEmblemOnly />
              ) : (
                <BrandLogo
                  src={isDark ? (empresa.logoDarkUrl || empresa.logoUrl) : empresa.logoUrl}
                  alt={empresa.nome_empresa}
                  brandShortName={empresa.nome_empresa.split('–')[0].trim()}
                  variant={isDark ? 'dark' : 'light'}
                  imgClassName="h-8 sm:h-9 w-auto max-w-[110px] sm:max-w-[160px] object-contain shrink-0"
                />
              )}
              <div className="min-w-0 border-l border-[#E5E7EB] dark:border-[#1E293B] pl-2.5 sm:pl-3">
                <p className="text-xs sm:text-sm font-bold text-[#0B1628] dark:text-white truncate">
                  <span className="hidden sm:inline">Portal · </span>
                  <span className="text-[#0F3D91] dark:text-[#C9A86A]">
                    {isPending ? 'Liberação em Andamento' : 'Diagnóstico Gratuito'}
                  </span>
                </p>
                <p className="text-[11px] sm:text-xs text-[#475569] dark:text-slate-400 truncate">{userProfile.email}</p>
              </div>
            </div>

            <div className="hidden md:flex items-center gap-2 shrink-0">
              <button
                type="button"
                data-testid="portal-consolidated-summary-pdf-btn"
                disabled={pdfBusy !== null}
                onClick={() => void handlePreviewClientConsolidatedPdf()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#070E1C] dark:bg-[#C9A86A] text-white dark:text-[#070E1C] text-xs font-semibold hover:opacity-95 transition-opacity disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <FileDown className="w-3.5 h-3.5 shrink-0" />
                <span>{pdfBusy === 'consolidado_cliente' ? 'Gerando PDF...' : 'Resumo PDF'}</span>
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={isDark ? 'Alternar para tema claro' : 'Alternar para tema escuro'}
                aria-pressed={isDark}
                className="inline-flex items-center justify-center p-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-[#0B1628] dark:text-slate-200 hover:bg-[#F7F8FA] dark:hover:bg-[#192842]"
              >
                {isDark ? <Sun className="w-3.5 h-3.5 text-[#C9A86A]" /> : <Moon className="w-3.5 h-3.5" />}
              </button>
              <PWAInstallButton variant="portal" />
              <button
                type="button"
                disabled={syncCheckBusy}
                onClick={() => void handleManualPortalRefresh()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-xs font-semibold text-[#0B1628] dark:text-slate-100 hover:bg-[#F7F8FA] dark:hover:bg-[#192842] whitespace-nowrap disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncCheckBusy ? 'animate-spin' : ''}`} />
                {syncCheckBusy ? 'Verificando...' : 'Verificar liberação'}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/')}
                className="px-3 py-1.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-xs font-medium text-[#0B1628] dark:text-slate-100 hover:bg-[#F7F8FA] dark:hover:bg-[#192842] whitespace-nowrap"
              >
                Site público
              </button>
              <button
                type="button"
                onClick={() => void handlePortalLogout()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#475569] dark:text-slate-300 hover:bg-[#F7F8FA] dark:hover:bg-[#111C30] whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sair
              </button>
            </div>

            <div className="md:hidden flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={isDark ? 'Alternar para tema claro' : 'Alternar para tema escuro'}
                aria-pressed={isDark}
                className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-[#0B1628] dark:text-slate-100"
              >
                {isDark ? <Sun className="w-4 h-4 text-[#C9A86A]" /> : <Moon className="w-4 h-4 text-[#0F3D91]" />}
              </button>
              <div className="relative" ref={mobileUtilityRef}>
                <button
                  type="button"
                  data-testid="mobile-portal-utility-btn"
                  onClick={() => setMobileUtilityOpen((prev) => !prev)}
                  aria-label="Menu de opções do portal"
                  aria-expanded={mobileUtilityOpen}
                  className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-[#0B1628] dark:text-slate-100"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>
              {mobileUtilityOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-1.5 w-56 rounded-xl bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] shadow-xl py-1.5 z-50"
                >
                  <button
                    type="button"
                    role="menuitem"
                    data-testid="mobile-portal-consolidated-pdf-btn"
                    disabled={pdfBusy !== null}
                    onClick={() => {
                      setMobileUtilityOpen(false);
                      void handlePreviewClientConsolidatedPdf();
                    }}
                    className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-[#0F3D91] dark:text-[#C9A86A] hover:bg-[#F7F8FA] dark:hover:bg-[#111C30] flex items-center gap-2.5 disabled:opacity-50"
                  >
                    <FileDown className="w-4 h-4 shrink-0" />
                    {pdfBusy === 'consolidado_cliente' ? 'Gerando PDF...' : 'Exportar Resumo PDF'}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      toggleTheme();
                      setMobileUtilityOpen(false);
                    }}
                    className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-[#0B1628] dark:text-slate-100 hover:bg-[#F7F8FA] dark:hover:bg-[#111C30] flex items-center gap-2.5"
                  >
                    {isDark ? <Sun className="w-4 h-4 text-[#C9A86A]" /> : <Moon className="w-4 h-4" />}
                    {isDark ? 'Usar tema claro' : 'Usar tema escuro'}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={syncCheckBusy}
                    onClick={() => {
                      setMobileUtilityOpen(false);
                      void handleManualPortalRefresh();
                    }}
                    className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-[#0B1628] dark:text-slate-100 hover:bg-[#F7F8FA] dark:hover:bg-[#111C30] flex items-center gap-2.5 disabled:opacity-50"
                  >
                    <RefreshCw className={`w-4 h-4 ${syncCheckBusy ? 'animate-spin' : ''}`} />
                    {syncCheckBusy ? 'Verificando...' : 'Verificar liberação'}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMobileUtilityOpen(false);
                      onNavigate('/');
                    }}
                    className="w-full px-3.5 py-2.5 text-left text-xs font-medium text-[#475569] dark:text-slate-300 hover:bg-[#F7F8FA] dark:hover:bg-[#111C30]"
                  >
                    Ir para o site público
                  </button>
                  <div className="my-1 border-t border-[#E5E7EB] dark:border-[#1E293B]" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void handlePortalLogout()}
                    className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center gap-2.5"
                  >
                    <LogOut className="w-4 h-4" />
                    Sair do portal
                  </button>
                </div>
              )}
              </div>
            </div>
          </div>

          <nav
            aria-label="Navegação do diagnóstico gratuito"
            className="max-w-5xl mx-auto px-2 sm:px-6 flex items-stretch justify-between sm:justify-start gap-0.5 sm:gap-1 overflow-x-auto no-scrollbar border-t border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA]/80 dark:bg-[#0B1220]/90 no-print"
          >
            {(
              [
                { id: 'resumo', label: 'Resumo & Docs' },
                { id: 'dados', label: 'Meus Dados' },
                { id: 'custos', label: 'Custos no Chile' },
                { id: 'parceiros', label: 'Parceiros' },
              ] as const
            ).map((item) => {
              const active = preContractTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPreContractTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex-1 sm:flex-initial min-h-[44px] px-2 sm:px-3.5 inline-flex items-center justify-center text-center text-[11px] min-[375px]:text-xs sm:text-sm font-semibold border-b-2 whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'border-[#0F3D91] dark:border-[#3B82F6] text-[#0B1628] dark:text-white'
                      : 'border-transparent text-[#64748B] dark:text-slate-400 hover:text-[#0B1628] dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </header>

        <main className="flex-1 max-w-5xl w-full min-w-0 mx-auto px-3.5 sm:px-6 py-5 sm:py-8 space-y-5 sm:space-y-6">
          <Suspense fallback={<SkeletonBlock rows={4} />}>
          {criticalDocumentAlertsSnapshot.hasAlerts && (
            <CriticalDocumentAlertsBanner
              snapshot={criticalDocumentAlertsSnapshot}
              isLiveSynced={identityDocsLiveSynced}
              onUpdateDocument={() => setPreContractTab('resumo')}
            />
          )}
          {feedbackMsg && (
            <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-950 dark:text-emerald-200 flex items-center justify-between gap-2">
              <span>{feedbackMsg}</span>
              <button type="button" onClick={() => setFeedbackMsg(null)} className="font-semibold underline shrink-0">
                Fechar
              </button>
            </div>
          )}

          {syncCheckMsg && (
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-950 dark:text-amber-200">
              {syncCheckMsg}
            </div>
          )}

          {preContractTab === 'resumo' && (
            <>
          <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-lg bg-[#070E1C] text-[#C9A86A] flex items-center justify-center shrink-0">
                {isPending ? <Clock className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
              </div>
              <div className="min-w-0 space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#0F3D91] dark:text-[#C9A86A]">
                  {isPending ? 'Cadastro localizado · Aguardando ativação' : 'Modo Diagnóstico Gratuito'}
                </p>
                <h1 className="font-display text-xl font-bold text-[#0B1628] dark:text-white">
                  {isPending
                    ? 'Seu portal completo será liberado automaticamente aqui'
                    : 'Resumo inicial disponível — liberação automática ao contratar'}
                </h1>
                <p className="text-xs text-[#475569] dark:text-slate-300 leading-relaxed">
                  {isPending
                    ? `Identificamos seu cadastro (${portalClient?.nomeCompleto || userProfile.nome}). Assim que o consultor ativar seu acesso no painel, esta tela muda automaticamente para o Portal Contratado.`
                    : 'Você pode gerar seu Dossiê de Imigração em PDF (Visto & RUT) com os dados do diagnóstico e adiantar a digitalização segura dos seus documentos de identidade abaixo.'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {!basicSummary && (
                <button
                  type="button"
                  data-testid="portal-consolidated-diagnostic-pdf-btn"
                  disabled={pdfBusy !== null}
                  onClick={() => void handleExportFreeConsolidatedDiagnosticPdf()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#070E1C] dark:bg-[#C9A86A] text-white dark:text-[#070E1C] text-xs font-bold hover:opacity-95 whitespace-nowrap transition-opacity disabled:opacity-50"
                >
                  <FileText className="w-3.5 h-3.5" />
                  {pdfBusy === 'resumo_consolidado' ? 'Gerando resumo PDF...' : 'Baixar Resumo do Diagnóstico (PDF)'}
                </button>
              )}
              <a
                href={buildWhatsAppUrl(
                  empresa.whatsapp,
                  `Olá! Estou conectado no Portal do Cliente com ${userProfile.email} e gostaria de confirmar a liberação da minha consultoria.`,
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#0F3D91] hover:bg-[#0B2E6E] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-white text-xs font-semibold whitespace-nowrap transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Falar com a equipe
              </a>
            </div>
          </div>

          {/* Orçamentos e Contratos liberados na fase pré-contratual */}
          {isPending && (budgets.length > 0 || genDocs.length > 0) && (
            <div className="space-y-4" data-testid="precontract-budgets-contracts">
              {budgets.length > 0 && (
                <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 sm:p-6 space-y-3">
                  <div>
                    <p className="brand-kicker">Propostas Comerciais</p>
                    <h2 className="font-display text-lg font-bold text-[#070E1C] dark:text-white mt-0.5">
                      Orçamentos Enviados para Você ({budgets.length})
                    </h2>
                  </div>
                  <div className="space-y-3">
                    {budgets.map((b) => (
                      <div key={b.id} className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-0.5">
                            <p className="text-xs font-mono text-[#475569] dark:text-slate-400 tabular-nums">
                              Nº {b.numeroOrcamento} · Validade {formatDateBR(b.validade)} · Status:{' '}
                              <strong className="font-sans text-[#070E1C] dark:text-white">{b.status}</strong>
                            </p>
                            <h3 className="text-sm sm:text-base font-bold text-[#070E1C] dark:text-white">{b.titulo}</h3>
                          </div>
                          <p className="font-mono text-lg font-bold tabular-nums text-[#070E1C] dark:text-white">
                            {formatCurrency(b.totalGeral, b.moedaPrincipal)}
                          </p>
                        </div>
                        {b.condicoesPagamento && (
                          <p className="text-xs text-[#475569] dark:text-slate-400">
                            <strong className="text-[#070E1C] dark:text-slate-200">Condições:</strong> {b.condicoesPagamento}
                          </p>
                        )}
                        {b.status === 'Enviado ao Cliente' && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            <button
                              type="button"
                              disabled={submittingBudgetId === b.id}
                              onClick={() => void handleBudgetDecision(b, 'Aprovado')}
                              className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 disabled:cursor-not-allowed"
                            >
                              {submittingBudgetId === b.id ? 'Salvando...' : 'Aprovar Orçamento'}
                            </button>
                            <button
                              type="button"
                              disabled={submittingBudgetId === b.id}
                              onClick={() => void handleBudgetDecision(b, 'Recusado')}
                              className="px-4 py-2 rounded-lg text-xs font-semibold border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-[#070E1C] dark:text-slate-100 hover:bg-[#F7F8FA] dark:hover:bg-[#192842] disabled:opacity-60 disabled:cursor-not-allowed"
                            >
                              Solicitar Revisão
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {genDocs.length > 0 && (
                <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 sm:p-6 space-y-3">
                  <div>
                    <p className="brand-kicker">Documentos Oficiais &amp; Assinatura</p>
                    <h2 className="font-display text-lg font-bold text-[#070E1C] dark:text-white mt-0.5">
                      Contratos, Termos e Recibos ({genDocs.length})
                    </h2>
                  </div>
                  <div className="space-y-2.5">
                    {genDocs.map((gd) => {
                      const docMeta = getSignatureDocTypeMeta(gd.tipo);
                      const isSigned = gd.status === 'Assinado' || Boolean(gd.assinadoEm);
                      return (
                        <div
                          key={gd.id}
                          className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="space-y-0.5 min-w-0">
                            <p className="text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
                              {docMeta.shortLabel} ·{' '}
                              <span className={isSigned ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}>
                                {gd.canceladoEm ? 'Cancelado' : gd.status || 'Disponível'}
                              </span>
                            </p>
                            <p className="text-sm font-bold text-[#0B1628] dark:text-white break-words">{gd.titulo}</p>
                            <p className="text-xs text-[#475569] dark:text-slate-400 font-mono tabular-nums">
                              v{gd.versao} · {formatDateBR(gd.createdAt)}
                              {gd.codigoVerificacao ? ` · Cód. ${gd.codigoVerificacao}` : ''}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => setViewingGenDoc(gd)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-xs font-semibold text-[#0B1628] dark:text-slate-100 hover:bg-[#F7F8FA]"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Ler
                            </button>
                            {!isSigned && !gd.canceladoEm && (
                              <button
                                type="button"
                                onClick={() => setSigningGenDoc(gd)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1628] dark:bg-[#3B82F6] text-xs font-semibold text-white hover:opacity-95"
                              >
                                <FileSignature className="w-3.5 h-3.5 text-[#C9A86A] dark:text-white" />
                                Assinar
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void exportOfficialDocToPdf(gd)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-xs font-semibold text-[#0B1628] dark:text-slate-100 hover:bg-[#F7F8FA]"
                            >
                              <Download className="w-3.5 h-3.5" />
                              PDF
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Indicador visual de progresso da jornada migratória (Visto SERMIG e RUT em destaque) */}
          <ImmigrationJourneyStepper
            mode={isPending ? 'pendente' : 'gratuito'}
            subcategoriaNome={basicSummary?.subcategoriaNome}
            onActionCta={basicSummary ? () => void handleExportFreeDossierPdf() : undefined}
            actionCtaLabel={basicSummary ? 'Baixar Dossiê (PDF)' : undefined}
          />

          {basicSummary && (
            <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl overflow-hidden">
              <div className="bg-[#070E1C] text-white p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C9A86A]">
                    Dossiê de Imigração · Visto (SERMIG) &amp; Processo de RUT
                  </p>
                  <h2 className="font-display text-xl font-bold text-white mt-1">{basicSummary.subcategoriaNome}</h2>
                </div>
                <div className="text-right">
                  <p className="text-[11px] uppercase tracking-wider text-slate-300">Viabilidade</p>
                  <p className="font-mono text-3xl font-bold tabular-nums text-[#C9A86A]">
                    {basicSummary.notaViabilidade}
                    <span className="text-sm font-normal text-slate-300">/100</span>
                  </p>
                </div>
              </div>
              <div className="p-5 sm:p-6 space-y-5">
                <p className="text-sm text-[#0B1628] dark:text-slate-200 leading-relaxed">{basicSummary.resumoBasico}</p>

                {freeDossierHighlights && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-[#E5E7EB] dark:border-[#1E293B]">
                      {freeDossierHighlights.visaRutMilestones.map((m) => (
                        <div key={m.step} className="space-y-1">
                          <p className="font-mono text-[11px] font-semibold text-[#8C6D14] dark:text-[#C9A86A] tabular-nums">
                            {m.step}. {m.windowLabel}
                          </p>
                          <p className="text-xs font-bold text-[#0B1628] dark:text-white">{m.title}</p>
                          <p className="text-[11px] text-[#475569] dark:text-slate-400 leading-relaxed">{m.detail}</p>
                        </div>
                      ))}
                    </div>

                    <div className="p-3.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800/60 text-[11px] text-amber-950 dark:text-amber-100 leading-relaxed">
                      <strong className="font-semibold">Escopo exclusivo de imigração (Visto e RUT):</strong>{' '}
                      {freeDossierHighlights.housingDisclaimer.body}
                    </div>
                  </>
                )}

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    data-testid="portal-consolidated-diagnostic-pdf-btn"
                    disabled={pdfBusy !== null}
                    onClick={() => void handleExportFreeConsolidatedDiagnosticPdf()}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#0F3D91] hover:bg-[#0B2E6E] dark:bg-[#C9A86A] dark:hover:bg-[#d6b67a] text-white dark:text-[#070E1C] text-xs font-bold whitespace-nowrap transition-colors disabled:opacity-50"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    {pdfBusy === 'resumo_consolidado' ? 'Gerando resumo PDF...' : 'Baixar Resumo Consolidado (PDF)'}
                  </button>
                  <button
                    type="button"
                    disabled={pdfBusy !== null}
                    onClick={() => void handleExportFreeDossierPdf()}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#070E1C] dark:bg-[#111C30] border border-transparent dark:border-[#24324A] text-white text-xs font-bold hover:opacity-95 whitespace-nowrap disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5 text-[#C9A86A]" />
                    {pdfBusy === 'diagnostico' ? 'Gerando PDF...' : 'Gerar Dossiê de Imigração (PDF)'}
                  </button>
                  <button
                    type="button"
                    disabled={pdfBusy !== null}
                    onClick={() => void handlePreviewFreeDossierPdf()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-xs font-semibold text-[#0B1628] dark:text-slate-100 hover:bg-[#F7F8FA] dark:hover:bg-[#192842] whitespace-nowrap disabled:opacity-50"
                  >
                    <Eye className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
                    {pdfBusy === 'preview' ? 'Preparando...' : 'Pré-visualizar PDF'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('/diagnostico')}
                    className="px-4 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F7F8FA] dark:bg-[#111C30] text-xs font-semibold text-[#0B1628] dark:text-slate-100 hover:bg-white dark:hover:bg-[#192842] whitespace-nowrap"
                  >
                    Atualizar Diagnóstico
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Simulador SERMIG liberado expressamente pelo administrador */}
          {canAccessSimulator && (
            <SermigSimulator
              mode="client"
              visaCategories={visaCategories}
              visaRequirements={visaRequirements}
              empresa={empresa}
              client={portalClient}
              activeCase={null}
              dependents={[]}
            />
          )}

          {/* Marcha Inicial Sequencial do Portal (1 → 4) */}
          {(() => {
            const rawPass = portalClient?.passaporte as string | { numero?: string } | undefined;
            const passNum =
              typeof rawPass === 'string'
                ? rawPass
                : rawPass && typeof rawPass === 'object'
                  ? rawPass.numero || ''
                  : userProfile.passaporteNumero || '';
            const comp = computeBasicProfileCompleteness({
              nomeCompleto: portalClient?.nomeCompleto || userProfile.nome,
              whatsapp: portalClient?.whatsapp || userProfile.whatsapp,
              cpf: portalClient?.cpf || userProfile.cpf,
              dataNascimento: portalClient?.dataNascimento || userProfile.dataNascimento,
              estadoCivil: portalClient?.estadoCivil || userProfile.estadoCivil,
              nacionalidade: portalClient?.nacionalidade || userProfile.nacionalidade,
              profissao: portalClient?.profissao || userProfile.profissao,
              enderecoCompleto: portalClient?.enderecoCompleto || userProfile.enderecoCompleto,
              passaporteNumero: passNum,
            });
            const step1Done = comp.percentage >= 75;
            const step2Done = Boolean(basicSummary);
            const step3Done = identityDocs.length > 0;
            const steps = [
              {
                num: 1,
                label: 'Dados Básicos',
                sub: `${comp.percentage}% preenchido`,
                done: step1Done,
                onClick: () => setPreContractTab('dados'),
              },
              {
                num: 2,
                label: 'Diagnóstico & Custos',
                sub: step2Done ? 'Diagnóstico pronto' : 'Simular custos/visto',
                done: step2Done,
                onClick: () => setPreContractTab('custos'),
              },
              {
                num: 3,
                label: 'Docs de Identidade',
                sub: step3Done ? `${identityDocs.length} enviado(s)` : 'RG/CPF/Passaporte',
                done: step3Done,
                onClick: () => {
                  const el = document.getElementById('precontract-identity-docs');
                  el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                },
              },
              {
                num: 4,
                label: 'Liberação Completa',
                sub: isPending ? 'Em ativação' : 'Ao contratar',
                done: false,
                onClick: () => void handleManualPortalRefresh(),
              },
            ];
            return (
              <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-4 sm:p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-xs font-bold text-[#0B1628] dark:text-white inline-flex items-center gap-1.5">
                      <User className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA]" />
                      Sequência recomendada de início · Cadastro básico ({comp.percentage}%)
                    </p>
                    <p className="text-xs text-[#475569] dark:text-slate-400">
                      {comp.percentage === 100
                        ? 'Seus dados básicos estão completos e prontos para agilizar seu contrato e dossiê.'
                        : 'Siga os passos abaixo na ordem: preencha seus dados básicos, revise custos e adiante seus documentos.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreContractTab('dados')}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F3D91] hover:bg-[#0B2E6E] dark:bg-[#3B82F6] text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors"
                  >
                    {comp.percentage === 100 ? 'Revisar meus dados' : '1. Completar meus dados'}
                  </button>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {steps.map((s) => (
                    <button
                      key={s.num}
                      type="button"
                      onClick={s.onClick}
                      className={`text-left rounded-lg border p-3 transition-colors ${
                        s.done
                          ? 'border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/50 dark:bg-emerald-950/20'
                          : 'border-[#E5E7EB] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1220] hover:border-[#0F3D91]/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded ${
                            s.done
                              ? 'bg-emerald-600 text-white'
                              : 'bg-[#0B1628] dark:bg-[#1E2E47] text-white'
                          }`}
                        >
                          {s.num}/4
                        </span>
                        {s.done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
                      </div>
                      <p className="text-xs font-bold text-[#0B1628] dark:text-white mt-2 truncate">{s.label}</p>
                      <p className="text-[11px] text-[#475569] dark:text-slate-400 truncate mt-0.5">{s.sub}</p>
                    </button>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* Documentos de identidade escaneados via câmera sempre acessíveis ao titular */}
          <div id="precontract-identity-docs">
            <ProfileIdentityDocumentsCard
              userProfile={userProfile}
              title="Seus Documentos Escaneados via Câmera"
              subtitle="Os documentos salvos no seu perfil ficam imediatamente disponíveis no seu dossiê assim que o portal completo for liberado."
            />
          </div>
            </>
          )}

          {preContractTab === 'dados' && (
            <ClientBasicProfileForm
              userProfile={userProfile}
              client={portalClient}
              onSaved={(msg) => {
                setFeedbackMsg(msg);
              }}
            />
          )}

          {preContractTab === 'custos' && (
            <ChileCostOfLivingSimulator
              userProfile={userProfile}
              client={portalClient}
              dependents={[]}
              leads={clientLeads}
              empresa={empresa}
              onExportConsolidatedPdf={handlePreviewClientConsolidatedPdf}
              exportConsolidatedBusy={pdfBusy === 'consolidado_cliente'}
            />
          )}

          {preContractTab === 'parceiros' && (
            <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-4 sm:p-6">
              <CuratedPartnerNetwork
                locale="pt-BR"
                whatsapp={empresa.whatsapp}
                compact
                onNavigate={onNavigate}
              />
            </div>
          )}
          </Suspense>
        </main>

        {viewingGenDoc && (
          <div className="fixed inset-0 z-50 bg-[#071422]/80 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4" role="dialog" aria-modal="true">
            <div className="bg-white dark:bg-[#0D1422] border border-[#E5DFD2] dark:border-[#1E2E47] rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
              <div className="px-4 sm:px-5 py-3.5 bg-[#0B1F33] text-white flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate">{viewingGenDoc.titulo}</p>
                  <p className="text-[11px] text-slate-300 font-mono tabular-nums">
                    v{viewingGenDoc.versao} · {viewingGenDoc.codigoVerificacao || viewingGenDoc.id}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {viewingGenDoc.status !== 'Assinado' && !viewingGenDoc.canceladoEm && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = viewingGenDoc;
                        setViewingGenDoc(null);
                        setSigningGenDoc(target);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C8A236] hover:bg-[#d6b145] text-xs font-bold text-[#0B1523] whitespace-nowrap"
                    >
                      <FileSignature className="w-3.5 h-3.5" />
                      Assinar Contrato
                    </button>
                  )}
                  {!viewingGenDoc.confirmadoLeituraEm && (
                    <button
                      type="button"
                      onClick={() => void handleConfirmGenDocRead(viewingGenDoc)}
                      className="px-3 py-1.5 rounded-lg bg-white/10 border border-white/20 text-xs font-semibold text-white hover:bg-white/20 whitespace-nowrap"
                    >
                      Confirmar leitura
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void exportOfficialDocToPdf(viewingGenDoc)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 border border-white/20 text-xs font-bold text-white hover:bg-white/20 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Baixar PDF A4
                  </button>
                  <button
                    type="button"
                    aria-label="Fechar visualização"
                    onClick={() => setViewingGenDoc(null)}
                    className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="p-4 sm:p-6 overflow-y-auto bg-[#F4F1EA] dark:bg-[#162238]">
                <ContractDocumentSheet
                  doc={viewingGenDoc}
                  empresa={empresa}
                  fallbackSigner={{
                    nome: (client || portalClient)?.nomeCompleto || userProfile.nome,
                    email: (client || portalClient)?.email || userProfile.email,
                    documento:
                      (client || portalClient)?.cpf ||
                      (typeof (client || portalClient)?.passaporte?.numero === 'string'
                        ? (client || portalClient)?.passaporte?.numero
                        : undefined),
                  }}
                  showClauseNav
                  showCertificate
                />
              </div>
            </div>
          </div>
        )}

        {signingGenDoc && (
          <Suspense fallback={null}>
            <ContractSignatureModal
              doc={signingGenDoc}
              empresa={empresa}
              defaultSignerName={(client || portalClient)?.nomeCompleto || userProfile.nome || ''}
              defaultSignerEmail={(client || portalClient)?.email || userProfile.email || ''}
              defaultSignerDocument={
                (client || portalClient)?.cpf ||
                (typeof (client || portalClient)?.passaporte?.numero === 'string'
                  ? (client || portalClient)?.passaporte?.numero
                  : '')
              }
              busy={signBusy}
              remainingPendingDocs={summarizeClientSignatureQueue(genDocs).pendingDocs}
              onOpenNextPendingDoc={(nextDoc) => setSigningGenDoc(nextDoc)}
              onClose={() => setSigningGenDoc(null)}
              onSubmitDigitalSignature={handleSignGenDocCanvas}
              onSubmitSignedFile={handleUploadSignedGenDocPdf}
              onDownloadPdf={exportOfficialDocToPdf}
            />
          </Suspense>
        )}

        {pdfPreview && (
          <Suspense fallback={null}>
            <PdfPreviewModal
              open={Boolean(pdfPreview)}
              title={pdfPreview.title || 'Pré-visualização: Dossiê de Imigração (PDF)'}
              filename={pdfPreview.filename || 'Dossie-Imigracao-DM-Integra.pdf'}
              blobUrl={pdfPreview.blobUrl || null}
              onClose={() => {
                setPdfPreview((prev) => {
                  if (prev?.blobUrl) URL.revokeObjectURL(prev.blobUrl);
                  return null;
                });
              }}
              onDownload={() => {
                if (!pdfPreview) return;
                const a = document.createElement('a');
                a.href = pdfPreview.blobUrl;
                a.download = pdfPreview.filename;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                setFeedbackMsg(`PDF baixado com sucesso (${pdfPreview.filename}).`);
              }}
            />
          </Suspense>
        )}
      </div>
    );
  }

  const activeCase = selectPrimaryClientCase(cases, docs);
  const resolvedClient = client || portalClient;
  const accessResolution =
    portalAccess?.kind === 'active_paid'
      ? portalAccess
      : resolveClientPortalAccess({
          userProfile,
          client: resolvedClient,
          activeCase,
          leads: clientLeads,
        });

  const paidModality = accessResolution.kind === 'active_paid' ? accessResolution.modality : 'completa';
  const planSpec = CONSULTANCY_PLANS[paidModality];
  const isOrientativa = paidModality === 'orientativa';

  const activeCaseDocs = activeCase ? docs.filter((d) => d.caseId === activeCase.id) : docs;
  const activeDocs = cases.length <= 1 ? docs : activeCaseDocs.length > 0 ? activeCaseDocs : docs;
  const primaryLead = clientLeads[0] || null;
  const releasedAssessments = assessments.filter((a) => a.liberadoAoCliente === true);
  const thermo = calcularTermometroDocumentos(activeDocs, empresa.bloqueioProtocoloMinimo || 100);
  const needsLgpdAccept = Boolean(
    client && (!client.lgpdAceito || client.lgpdVersao !== (empresa.termoLgpdVersao || '1.0')),
  );
  const unreadNotifCount = notifications.filter((n) => !n.lida).length;
  const vapidConfig = getEffectiveVapidConfig(empresa);

  const rawPaidPass = resolvedClient?.passaporte as string | { numero?: string } | undefined;
  const paidPassNum =
    typeof rawPaidPass === 'string'
      ? rawPaidPass
      : rawPaidPass && typeof rawPaidPass === 'object'
        ? rawPaidPass.numero || ''
        : userProfile.passaporteNumero || '';
  const paidProfileCompleteness = computeBasicProfileCompleteness({
    nomeCompleto: resolvedClient?.nomeCompleto || userProfile.nome,
    whatsapp: resolvedClient?.whatsapp || userProfile.whatsapp,
    cpf: resolvedClient?.cpf || userProfile.cpf,
    dataNascimento: resolvedClient?.dataNascimento || userProfile.dataNascimento,
    estadoCivil: resolvedClient?.estadoCivil || userProfile.estadoCivil,
    nacionalidade: resolvedClient?.nacionalidade || userProfile.nacionalidade,
    profissao: resolvedClient?.profissao || userProfile.profissao,
    enderecoCompleto: resolvedClient?.enderecoCompleto || userProfile.enderecoCompleto,
    passaporteNumero: paidPassNum,
  });

  const clientActionCenter = buildClientActionCenter({
    activeCase,
    docs: activeDocs,
    deadlines,
    appointments,
    genDocs,
    budgets,
    financials,
    thermo,
    needsLgpdAccept,
    canAccessSimulator,
    basicProfileCompletenessPct: paidProfileCompleteness.percentage,
    basicProfileMissingLabels: paidProfileCompleteness.missingLabels,
  });

  const signatureQueue = summarizeClientSignatureQueue(genDocs);

  const filteredGenDocs = genDocs.filter((gd) => {
    if (officialDocStatusFilter === 'pendentes' && (gd.canceladoEm || gd.status === 'Assinado')) return false;
    if (officialDocStatusFilter === 'assinados' && gd.status !== 'Assinado') return false;
    const q = officialDocSearch.trim().toLowerCase();
    if (!q) return true;
    const meta = getSignatureDocTypeMeta(gd.tipo);
    return (
      gd.titulo.toLowerCase().includes(q) ||
      meta.shortLabel.toLowerCase().includes(q) ||
      (gd.codigoVerificacao || '').toLowerCase().includes(q) ||
      (gd.status || '').toLowerCase().includes(q)
    );
  });

  const handleEnablePush = async () => {
    if (!userProfile?.uid || !userProfile?.clientId || pushBusy) return;
    setPushBusy(true);
    setFeedbackMsg(null);
    try {
      const result = await enableClientBrowserNotifications({
        uid: userProfile.uid,
        clientId: userProfile.clientId,
        vapidKey: vapidConfig.valid ? vapidConfig.key : '',
        preferencias: pushPrefs,
      });
      setPushActive(true);
      setPushMode(result.mode);
      setPushPrefs(result.preferencias);
      setPushSupport(await getBrowserPushSupport());
      setFeedbackMsg(
        result.mode === 'fcm'
          ? 'Notificações push em segundo plano (FCM) ativadas neste dispositivo!'
          : result.note || 'Alertas instantâneos do navegador ativados!',
      );
    } catch (err) {
      setPushSupport(await getBrowserPushSupport());
      setFeedbackMsg(err instanceof Error ? err.message : 'Não foi possível ativar as notificações push.');
    } finally {
      setPushBusy(false);
    }
  };

  const handleDisablePush = async () => {
    if (!userProfile?.uid || pushBusy) return;
    setPushBusy(true);
    setFeedbackMsg(null);
    try {
      await deactivateUserPushTokens(userProfile.uid);
      setPushActive(false);
      setPushMode('inactive');
      setFeedbackMsg('Notificações push desativadas neste dispositivo.');
    } catch (err) {
      setFeedbackMsg(err instanceof Error ? err.message : 'Não foi possível desativar as notificações push.');
    } finally {
      setPushBusy(false);
    }
  };

  const handleTogglePushCategory = async (category: keyof PushNotificationPreferences) => {
    if (!userProfile?.uid || pushPrefsBusy) return;
    const nextPrefs: PushNotificationPreferences = {
      ...pushPrefs,
      [category]: !pushPrefs[category],
    };
    setPushPrefs(nextPrefs);
    setPushPrefsBusy(true);
    try {
      const saved = await updateUserPushPreferences(userProfile.uid, nextPrefs);
      setPushPrefs(saved);
    } catch (err) {
      setFeedbackMsg(err instanceof Error ? err.message : 'Não foi possível atualizar as preferências de alertas.');
    } finally {
      setPushPrefsBusy(false);
    }
  };

  const handleTestNotification = async () => {
    if (!userProfile?.uid || !userProfile?.clientId || testNotifBusy) return;
    setTestNotifBusy(true);
    setFeedbackMsg(null);
    try {
      const support = await getBrowserPushSupport();
      setPushSupport(support);
      if (!support.supported) {
        setFeedbackMsg('Este navegador não suporta notificações nativas do sistema.');
        return;
      }
      if (support.permission === 'denied') {
        setFeedbackMsg(
          'As notificações estão bloqueadas nas permissões do navegador. Libere no ícone de cadeado da barra de endereço.',
        );
        return;
      }
      if (!pushActive || support.permission !== 'granted') {
        const result = await enableClientBrowserNotifications({
          uid: userProfile.uid,
          clientId: userProfile.clientId,
          vapidKey: vapidConfig.valid ? vapidConfig.key : '',
          preferencias: pushPrefs,
        });
        setPushActive(true);
        setPushMode(result.mode);
        setPushPrefs(result.preferencias);
        setPushSupport(await getBrowserPushSupport());
      }
      const sent = await sendTestBrowserNotification(empresa.nome_empresa);
      setFeedbackMsg(
        sent
          ? 'Notificação de teste disparada! Verifique o aviso exibido pelo seu navegador.'
          : 'Permissão concedida, mas o navegador bloqueou a exibição do alerta de teste (verifique o modo Não Perturbe do sistema).',
      );
    } catch (err) {
      setPushSupport(await getBrowserPushSupport());
      setFeedbackMsg(err instanceof Error ? err.message : 'Não foi possível enviar a notificação de teste.');
    } finally {
      setTestNotifBusy(false);
    }
  };

  const handleOpenNotificationItem = async (notif: ClientNotification) => {
    const targetTab = getPortalTabForNotification(notif.tipo, notif.linkDestino);
    setTab(targetTab);
    setNotifDrawerOpen(false);
    if (!notif.lida) {
      await markClientNotificationRead(notif.id).catch(() => undefined);
    }
  };

  const buildPortalClientDiagnosticPdfInput = () => {
    const latestAssessment = releasedAssessments[0];
    const consultantNoteParts = [
      activeCase?.parecerConsultor?.trim(),
      latestAssessment?.enquadramentoLegal?.trim(),
      primaryLead?.notas?.trim(),
    ].filter(Boolean) as string[];

    const consultantNotes = {
      text: consultantNoteParts.join(' · ') || undefined,
      recommendation: latestAssessment?.recomendacoes?.trim() || undefined,
      legalFoundation: latestAssessment?.fundamentacaoNormativa?.trim() || undefined,
      authorName: latestAssessment?.autorNome || empresa.responsavel_tecnico || empresa.nome_empresa,
      authorRole: 'Responsável Técnico · Consultoria de Imigração (Visto e RUT)',
      updatedAt: latestAssessment?.createdAt || activeCase?.updatedAt || primaryLead?.updatedAt,
    };

    const digitalSignature = {
      signerName: latestAssessment?.autorNome || empresa.responsavel_tecnico || empresa.nome_empresa,
      signerRole: 'Responsável Técnico · Consultoria de Imigração (Visto e RUT)',
      signedAt: latestAssessment?.createdAt || new Date().toISOString(),
    };

    if (primaryLead?.respostasTriagem) {
      const fullResult = runDiagnosticEngine(
        primaryLead.respostasTriagem,
        visaCategories,
        visaRequirements,
        legalSources,
        empresa,
      );
      return {
        empresa,
        result: fullResult,
        answers: primaryLead.respostasTriagem,
        summary: buildBasicDiagnosticSummary(fullResult, primaryLead.respostasTriagem),
        protocolo: primaryLead.id,
        consultantNotes,
        digitalSignature,
      };
    }

    if (primaryLead) {
      return {
        empresa,
        summary: buildBasicLeadSummary(primaryLead),
        protocolo: primaryLead.id,
        consultantNotes,
        digitalSignature,
      };
    }

    const fallbackScore = latestAssessment ? Math.round(latestAssessment.notaGeral || 0) : thermo.notaGeral;
    const fallbackSummary: BasicDiagnosticSummary = {
      nome: client?.nomeCompleto || userProfile?.nome,
      notaViabilidade: fallbackScore,
      veredito:
        fallbackScore >= 75
          ? 'Perfil com alta aderência técnica'
          : fallbackScore >= 50
            ? 'Perfil viável com acompanhamento técnico'
            : 'Perfil em estruturação com consultoria',
      vereditoNivel: fallbackScore >= 75 ? 'alta' : fallbackScore >= 50 ? 'moderada' : 'atencao',
      confianca: 'Alta',
      subcategoriaCodigo: activeCase?.subcategoriaIa || 'SERMIG',
      subcategoriaNome: activeCase?.titulo || activeCase?.tipoServico || 'Residência Temporal no Chile',
      resumoBasico:
        latestAssessment?.enquadramentoLegal ||
        `Dossiê de acompanhamento do processo ${activeCase?.titulo || 'migratório'} sob gestão da ${empresa.nome_empresa}.`,
      temAlertaCritico: false,
      itensBloqueados: [],
      dataCalculo: latestAssessment?.createdAt || activeCase?.updatedAt || new Date().toISOString(),
    };

    return {
      empresa,
      summary: fallbackSummary,
      protocolo: activeCase?.id,
      consultantNotes,
      digitalSignature,
    };
  };

  const handleExportDiagnosticoPdf = async () => {
    if (pdfBusy) return;
    setPdfBusy('diagnostico');
    setFeedbackMsg(null);
    try {
      const { exportClientDiagnosticPdf } = await importModuleWithRetry(
        () => import('../utils/clientDiagnosticPdf'),
      );
      const filename = await exportClientDiagnosticPdf(buildPortalClientDiagnosticPdfInput());
      setFeedbackMsg(`Dossiê de Imigração exportado em PDF (${filename}).`);
    } catch (err) {
      setFeedbackMsg(err instanceof Error ? err.message : 'Não foi possível gerar o PDF do Dossiê de Imigração.');
    } finally {
      setPdfBusy(null);
    }
  };

  const handleExportConsolidatedDiagnosticPdf = async () => {
    if (pdfBusy) return;
    setPdfBusy('resumo_consolidado');
    setFeedbackMsg(null);
    try {
      const portalInput = buildPortalClientDiagnosticPdfInput();
      const { exportConsolidatedDiagnosticPdf } = await importModuleWithRetry(
        () => import('../components/pdf/ConsolidatedDiagnosticPdfDocument'),
      );
      const filename = await exportConsolidatedDiagnosticPdf({
        empresa,
        userProfile,
        client,
        dependents,
        activeCase,
        lead: primaryLead,
        result: 'result' in portalInput ? portalInput.result : null,
        basicSummary: portalInput.summary || null,
        assessments: releasedAssessments,
        docs: activeDocs,
      });
      setFeedbackMsg(`Resumo consolidado do diagnóstico exportado em PDF (${filename}).`);
    } catch (err) {
      reportAppError(err, { source: 'pdf' });
      setFeedbackMsg(
        err instanceof Error ? err.message : 'Não foi possível gerar o resumo consolidado do diagnóstico em PDF.',
      );
    } finally {
      setPdfBusy(null);
    }
  };

  const handleExportProgressoPdf = async () => {
    if (pdfBusy) return;
    setPdfBusy('progresso');
    setFeedbackMsg(null);
    try {
      const { exportProgressoPdf } = await importModuleWithRetry(
        () => import('../components/pdf/ClientPortalPdfDocuments'),
      );
      const filename = await exportProgressoPdf({
        empresa,
        client,
        dependents,
        activeCase,
        docs: activeDocs,
        deadlines,
        appointments,
        thermo,
        assessments: releasedAssessments,
      });
      setFeedbackMsg(`Relatório de progresso exportado em PDF (${filename}).`);
    } catch (err) {
      setFeedbackMsg(err instanceof Error ? err.message : 'Não foi possível gerar o PDF do relatório de progresso.');
    } finally {
      setPdfBusy(null);
    }
  };

  const closePdfPreview = () => {
    setPdfPreview((prev) => {
      if (prev?.blobUrl) URL.revokeObjectURL(prev.blobUrl);
      return null;
    });
  };

  const handlePreviewPdf = async (kind: 'diagnostico' | 'progresso') => {
    if (pdfBusy) return;
    setPdfBusy('preview');
    setFeedbackMsg(null);
    try {
      const { blob, filename } =
        kind === 'diagnostico'
          ? await (
              await importModuleWithRetry(() => import('../utils/clientDiagnosticPdf'))
            ).buildClientDiagnosticPdfBlob(buildPortalClientDiagnosticPdfInput())
          : await (
              await importModuleWithRetry(
                () => import('../components/pdf/ClientPortalPdfDocuments'),
              )
            ).buildProgressoPdfBlob({
              empresa,
              client,
              dependents,
              activeCase,
              docs: activeDocs,
              deadlines,
              appointments,
              thermo,
              assessments: releasedAssessments,
            });
      const blobUrl = URL.createObjectURL(blob);
      setPdfPreview((prev) => {
        if (prev?.blobUrl) URL.revokeObjectURL(prev.blobUrl);
        return {
          title:
            kind === 'diagnostico'
              ? 'Pré-visualização: Dossiê de Imigração — Visto & RUT (PDF)'
              : 'Pré-visualização: Relatório de Progresso',
          filename,
          blobUrl,
        };
      });
    } catch (err) {
      setFeedbackMsg(err instanceof Error ? err.message : 'Não foi possível preparar a pré-visualização em PDF.');
    } finally {
      setPdfBusy(null);
    }
  };

  const handleAcceptLgpd = async () => {
    if (!client) return;
    try {
      await updateClientPortalDocAudited(
        'clients',
        client.id,
        buildClientLgpdAcceptancePatch(empresa.termoLgpdVersao || '1.0'),
        'lgpdAceito',
        client.lgpdAceito,
      );
      await refreshPortalSilent();
    } catch (err) {
      const friendly = translateAppError(err, { source: 'portal-lgpd' });
      setFeedbackMsg(`${friendly.title}: ${friendly.message}`);
    }
  };

  const handleUploadComprovante = async (fin: FinancialRecord, file: File) => {
    try {
      const uploaded = await uploadFileToServer(file);
      await updateClientPortalDocAudited(
        'financialRecords',
        fin.id,
        buildFinancialReceiptPatch(uploaded.url),
        'comprovanteUrl',
        fin.comprovanteUrl,
      );
      setFeedbackMsg('Comprovante enviado para conferência da consultoria.');
      await refreshPortalSilent();
    } catch (err) {
      const friendly = translateAppError(err, { source: 'portal-comprovante' });
      setFeedbackMsg(`${friendly.title}: ${friendly.message}`);
    }
  };

  const handleLgpdRequest = async (tipo: 'exportação' | 'exclusão') => {
    if (!client) return;
    try {
      const taskId = makeId('task');
      await saveDocumentAudited(
        'tasks',
        taskId,
        {
          id: taskId,
          titulo: `Solicitação LGPD de ${tipo} de dados — ${client.nomeCompleto}`,
          descricao: `Titular solicitou ${tipo} dos dados pelo Portal do Cliente em ${formatDateTimeBR(new Date())}.`,
          clientId: client.id,
          caseId: activeCase?.id || '',
          prioridade: 'Alta',
          status: 'Pendente',
          createdAt: new Date().toISOString(),
        },
        true,
        'cliente',
        `lgpd_${tipo}`,
      );
      setFeedbackMsg(`Solicitação de ${tipo} LGPD registrada com sucesso.`);
    } catch (err) {
      const friendly = translateAppError(err, { source: 'portal-lgpd-request' });
      setFeedbackMsg(`${friendly.title}: ${friendly.message}`);
    }
  };

  const handleSendNps = async () => {
    if (!activeCase) return;
    try {
      await updateClientPortalDocAudited(
        'cases',
        activeCase.id,
        buildCaseNpsPatch(npsNota, npsComent),
        'nps',
        { npsNota: activeCase.npsNota, npsComentario: activeCase.npsComentario },
      );
      setFeedbackMsg('Obrigado pela sua avaliação!');
      await refreshPortalSilent();
    } catch (err) {
      const friendly = translateAppError(err, { source: 'portal-nps' });
      setFeedbackMsg(`${friendly.title}: ${friendly.message}`);
    }
  };

  const handleMarkNotificationRead = async (notifId: string) => {
    try {
      await markClientNotificationRead(notifId);
      setNotifications((prev) =>
        prev.map((item) =>
          item.id === notifId ? { ...item, lida: true, lidaEm: new Date().toISOString() } : item,
        ),
      );
    } catch (err) {
      const friendly = translateAppError(err, { source: 'portal-notifications' });
      setFeedbackMsg(`${friendly.title}: ${friendly.message}`);
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    try {
      await markAllClientNotificationsRead(notifications);
      const nowIso = new Date().toISOString();
      setNotifications((prev) => prev.map((item) => ({ ...item, lida: true, lidaEm: item.lidaEm || nowIso })));
    } catch (err) {
      const friendly = translateAppError(err, { source: 'portal-notifications' });
      setFeedbackMsg(`${friendly.title}: ${friendly.message}`);
    }
  };

  const mainTabGroupKey =
    tab === 'suporte' || tab === 'biblioteca' || tab === 'simulador' ? 'ajuda' : tab;
  const mainTabMotionProps = {
    initial: prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 },
    animate: { opacity: 1, y: 0 },
    exit: prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 },
    transition: { duration: 0.18, ease: [0.16, 1, 0.3, 1] as const },
  };
  const subTabMotionProps = {
    initial: prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 4 },
    animate: { opacity: 1, y: 0 },
    exit: prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -3 },
    transition: { duration: 0.15, ease: [0.16, 1, 0.3, 1] as const },
  };

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen flex flex-col bg-[#F7F8FA] dark:bg-[#070B12] overflow-x-hidden">
      {/* Header do Portal (Corporate Light/Dark) */}
      <header className="bg-white/95 dark:bg-[#0B1220]/95 backdrop-blur-xl border-b border-[#E5E7EB] dark:border-[#1E293B] sticky top-0 z-30">
        <BrandRibbon className="h-[3px] w-full no-print" />
        <div className="max-w-6xl mx-auto px-3.5 sm:px-6 min-h-14 sm:min-h-16 py-2 sm:py-2.5 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
            {shouldUseInstitutionalMark(isDark ? (empresa.logoDarkUrl || empresa.logoUrl) : empresa.logoUrl) ? (
              <InstitutionalBrandMark tone="auto" size="compact" compactMobileEmblemOnly />
            ) : (
              <BrandLogo
                src={isDark ? (empresa.logoDarkUrl || empresa.logoUrl) : empresa.logoUrl}
                alt={empresa.nome_empresa}
                brandShortName={empresa.nome_empresa.split('–')[0].trim()}
                variant={isDark ? 'dark' : 'light'}
                imgClassName="h-8 sm:h-10 w-auto max-w-[110px] sm:max-w-[190px] object-contain shrink-0"
              />
            )}
            <button
              type="button"
              onClick={() => setTab('dados')}
              title="Abrir Meus Dados, Perfil e Privacidade"
              className="min-w-0 border-l border-[#E5E7EB] dark:border-[#1E293B] pl-2.5 sm:pl-3 text-left group"
            >
              <p className="text-xs sm:text-sm font-bold text-[#0B1628] dark:text-white leading-snug truncate group-hover:text-[#0F3D91] dark:group-hover:text-[#60A5FA] transition-colors">
                {client?.nomeCompleto || userProfile.nome}
              </p>
              <p className="text-[11px] sm:text-xs text-[#475569] dark:text-slate-400 leading-snug truncate">
                {planSpec.nome}
              </p>
            </button>
          </div>

          <div className="hidden md:flex items-center gap-1.5 lg:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setNotifDrawerOpen(true)}
              aria-label="Abrir central de notificações do processo"
              className="relative inline-flex items-center gap-1.5 px-2.5 lg:px-3 py-1.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-xs font-semibold text-[#0B1628] dark:text-slate-100 hover:bg-[#F7F8FA] dark:hover:bg-[#192842] transition-colors whitespace-nowrap"
            >
              <Bell className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
              <span>Alertas</span>
              {unreadNotifCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded bg-[#A61C2B] text-white text-[10px] font-bold tabular-nums">
                  {unreadNotifCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setTab('dados')}
              aria-label="Meus Dados e Preferências"
              title="Meus Dados & LGPD"
              className={`inline-flex items-center gap-1.5 px-2.5 lg:px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap transition-colors ${
                tab === 'dados'
                  ? 'border-[#0F3D91] dark:border-[#60A5FA] bg-[#F7F8FA] dark:bg-[#16233B] text-[#0F3D91] dark:text-[#60A5FA]'
                  : 'border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-[#0B1628] dark:text-slate-200 hover:bg-[#F7F8FA] dark:hover:bg-[#192842]'
              }`}
            >
              <User className="w-3.5 h-3.5 shrink-0" />
              <span>Meus Dados</span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Alternar para tema claro' : 'Alternar para tema escuro'}
              aria-pressed={isDark}
              className="inline-flex items-center justify-center p-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-[#0B1628] dark:text-slate-200 hover:bg-[#F7F8FA] dark:hover:bg-[#192842] transition-colors"
            >
              {isDark ? <Sun className="w-3.5 h-3.5 text-[#C9A86A]" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => void handlePortalLogout()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#475569] dark:text-slate-300 hover:bg-[#F7F8FA] dark:hover:bg-[#111C30] hover:text-[#0B1628] dark:hover:text-white transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sair
            </button>
          </div>

          <div className="flex md:hidden items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Alternar para tema claro' : 'Alternar para tema escuro'}
              aria-pressed={isDark}
              className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-[#0B1628] dark:text-slate-100"
            >
              {isDark ? <Sun className="w-4 h-4 text-[#C9A86A]" /> : <Moon className="w-4 h-4 text-[#0F3D91]" />}
            </button>
            <button
              type="button"
              onClick={() => setNotifDrawerOpen(true)}
              aria-label="Abrir central de notificações do processo"
              className="relative inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-[#0B1628] dark:text-slate-100"
            >
              <Bell className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA]" />
              {unreadNotifCount > 0 && (
                <span className="absolute -top-1 -right-1 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[#A61C2B] text-white text-[10px] font-bold tabular-nums">
                  {unreadNotifCount}
                </span>
              )}
            </button>
            <div className="relative" ref={mobileUtilityRef}>
              <button
                type="button"
                data-testid="mobile-portal-utility-btn"
                onClick={() => setMobileUtilityOpen((prev) => !prev)}
                aria-label="Menu de opções do portal"
                aria-expanded={mobileUtilityOpen}
                className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-[#0B1628] dark:text-slate-100"
              >
                <MoreVertical className="w-4 h-4" />
              </button>
              {mobileUtilityOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-1.5 w-52 rounded-xl bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] shadow-xl py-1.5 z-50"
                >
                  <button
                    type="button"
                    role="menuitem"
                    data-testid="mobile-portal-consolidated-pdf-btn"
                    disabled={pdfBusy !== null}
                    onClick={() => {
                      setMobileUtilityOpen(false);
                      void handlePreviewClientConsolidatedPdf();
                    }}
                    className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-[#0F3D91] dark:text-[#C9A86A] hover:bg-[#F7F8FA] dark:hover:bg-[#111C30] flex items-center gap-2.5 disabled:opacity-50"
                  >
                    <FileDown className="w-4 h-4 shrink-0" />
                    {pdfBusy === 'consolidado_cliente' ? 'Gerando PDF...' : 'Exportar Resumo PDF'}
                  </button>
                  {canAccessSimulator && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMobileUtilityOpen(false);
                        setTab('simulador');
                      }}
                      className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-[#0B1628] dark:text-slate-100 hover:bg-[#F7F8FA] dark:hover:bg-[#111C30] flex items-center gap-2.5"
                    >
                      <Compass className="w-4 h-4 shrink-0 text-[#C9A86A]" />
                      Simulador SERMIG
                    </button>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMobileUtilityOpen(false);
                      setTab('dados');
                    }}
                    className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-[#0B1628] dark:text-slate-100 hover:bg-[#F7F8FA] dark:hover:bg-[#111C30] flex items-center gap-2.5"
                  >
                    <User className="w-4 h-4 shrink-0" />
                    Meus Dados &amp; Preferências
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      toggleTheme();
                      setMobileUtilityOpen(false);
                    }}
                    className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-[#0B1628] dark:text-slate-100 hover:bg-[#F7F8FA] dark:hover:bg-[#111C30] flex items-center gap-2.5"
                  >
                    {isDark ? <Sun className="w-4 h-4 text-[#C9A86A]" /> : <Moon className="w-4 h-4" />}
                    {isDark ? 'Usar tema claro' : 'Usar tema escuro'}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMobileUtilityOpen(false);
                      onNavigate('/');
                    }}
                    className="w-full px-3.5 py-2.5 text-left text-xs font-medium text-[#475569] dark:text-slate-300 hover:bg-[#F7F8FA] dark:hover:bg-[#111C30]"
                  >
                    Ir para o site público
                  </button>
                  <div className="my-1 border-t border-[#E5E7EB] dark:border-[#1E293B]" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void handlePortalLogout()}
                    className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center gap-2.5"
                  >
                    <LogOut className="w-4 h-4" />
                    Sair do portal
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Navegação principal limpa (5 destinos claros + contadores inteligentes de pendências) */}
        <nav
          aria-label="Navegação principal do Portal do Cliente"
          data-testid="portal-main-nav"
          className="hidden md:flex max-w-6xl mx-auto px-3 lg:px-6 items-center gap-1 overflow-x-auto no-scrollbar border-t border-[#E5E7EB] dark:border-[#1E293B] no-print"
        >
          {(() => {
            const pendingDocsBadge = thermo.faltantesObrigatorios + signatureQueue.pendingCount;
            const pendingFinanceBadge =
              budgets.filter((b) => b.status === 'Enviado ao Cliente').length +
              financials.filter((f) => f.status === 'Atrasado').length;
            const isHelpActive = tab === 'suporte' || tab === 'biblioteca' || tab === 'simulador';

            const navItems: Array<{
              id: PortalTab;
              label: string;
              active: boolean;
              count?: number;
              onClick: () => void;
            }> = [
              {
                id: 'processo',
                label: 'Início',
                active: tab === 'processo',
                onClick: () => setTab('processo'),
              },
              {
                id: 'documentos',
                label: 'Documentos',
                active: tab === 'documentos',
                count: pendingDocsBadge,
                onClick: () => {
                  if (signatureQueue.pendingCount > 0 && thermo.faltantesObrigatorios === 0) {
                    setDocsSection('oficiais');
                  }
                  setTab('documentos');
                },
              },
              {
                id: 'financeiro',
                label: 'Financeiro',
                active: tab === 'financeiro',
                count: pendingFinanceBadge,
                onClick: () => setTab('financeiro'),
              },
              {
                id: 'custos',
                label: 'Custos no Chile',
                active: tab === 'custos',
                onClick: () => setTab('custos'),
              },
              {
                id: 'suporte',
                label: 'Ajuda',
                active: isHelpActive,
                onClick: () => {
                  setHelpSection('suporte');
                  setTab('suporte');
                },
              },
            ];

            return navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                aria-current={item.active ? 'page' : undefined}
                className={`relative px-3.5 py-3 text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors inline-flex items-center gap-1.5 ${
                  item.active
                    ? 'text-[#0B1628] dark:text-white font-semibold'
                    : 'text-[#475569] dark:text-slate-400 hover:text-[#0B1628] dark:hover:text-white'
                }`}
              >
                <span>{item.label}</span>
                {item.count !== undefined && item.count > 0 && (
                  <span className="font-mono text-[11px] font-bold tabular-nums text-[#A61C2B] dark:text-[#C9A86A]">
                    ({item.count})
                  </span>
                )}
                {item.active && (
                  <motion.span
                    layoutId="portal-main-tab-indicator"
                    transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                    className="absolute bottom-0 inset-x-0 h-[2.5px] bg-[#0F3D91] dark:bg-[#3B82F6] rounded-t"
                    aria-hidden="true"
                  />
                )}
              </button>
            ));
          })()}
        </nav>
      </header>

      <main className="flex-1 max-w-6xl w-full min-w-0 mx-auto px-3.5 sm:px-6 py-5 sm:py-7 space-y-5">
        <Suspense fallback={<SkeletonBlock rows={5} />}>
        {criticalDocumentAlertsSnapshot.hasAlerts && (
          <CriticalDocumentAlertsBanner
            snapshot={criticalDocumentAlertsSnapshot}
            isLiveSynced={docsLiveSynced || identityDocsLiveSynced}
            onUpdateDocument={(item: CriticalDocumentAlertItem) => {
              if (item.recommendedAction === 'update_profile_passport') {
                setDocsSection('identidade');
                setTab('documentos');
              } else {
                setDocsSection('checklist');
                setTab('documentos');
              }
            }}
            onOpenAlertCenter={() => {
              setTab('processo');
              setOverviewSection('prazos');
              window.setTimeout(() => {
                document
                  .getElementById('portal-central-alertas')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }, 80);
            }}
            onAskConsultant={(item: CriticalDocumentAlertItem) => {
              setQuickChatIntent({
                nonce: Date.now(),
                topic: 'prazos',
                prefillMessage: `Olá! Recebi um alerta crítico no Portal sobre "${item.titulo}" (${item.countdownLabel}, validade ${item.dataValidadeBR}). Como devo proceder para atualizar?`,
              });
            }}
          />
        )}

        {pushToast && (
          <div
            role="status"
            aria-live="polite"
            className={`p-4 rounded-xl text-white border flex items-start justify-between gap-3 ${
              pushToast.kind === 'critical_doc'
                ? 'bg-[#1D1016] border-red-800/80'
                : 'bg-slate-900 border-slate-700'
            }`}
          >
            <div className="flex items-start gap-3 min-w-0">
              {pushToast.kind === 'critical_doc' ? (
                <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
              ) : (
                <BellRing className="w-5 h-5 text-[var(--color-accent)] shrink-0 mt-0.5" />
              )}
              <div className="min-w-0">
                <p
                  className={`text-xs font-bold uppercase tracking-wider ${
                    pushToast.kind === 'critical_doc' ? 'text-red-300' : 'text-slate-300'
                  }`}
                >
                  {pushToast.kind === 'critical_doc'
                    ? 'Alerta automático de validade · Firestore'
                    : 'Nova atualização do processo'}
                </p>
                <p className="text-sm font-semibold mt-0.5">{pushToast.title}</p>
                <p className="text-xs text-slate-200 mt-0.5">{pushToast.body}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {pushToast.tab && (
                <button
                  type="button"
                  onClick={() => {
                    if (pushToast.tab) setTab(pushToast.tab);
                    setPushToast(null);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-white/10 dark:bg-[#0D1422]/10 hover:bg-white/20 dark:hover:bg-[#162238] text-xs font-semibold text-white whitespace-nowrap shrink-0"
                >
                  {pushToast.kind === 'critical_doc' ? 'Ir para Documentos' : 'Abrir aba'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setPushToast(null)}
                className="p-1 rounded hover:bg-white/10 dark:hover:bg-[#162238] text-slate-300 shrink-0"
                aria-label="Fechar aviso"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {feedbackMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-sm text-emerald-900 dark:text-emerald-300 flex items-center justify-between gap-2">
            <span>{feedbackMsg}</span>
            <button type="button" onClick={() => setFeedbackMsg(null)} className="text-xs underline shrink-0">
              Fechar
            </button>
          </div>
        )}

        {loading ? (
          <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            Carregando informações do seu processo...
          </div>
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={mainTabGroupKey}
              data-testid={`portal-tab-panel-${mainTabGroupKey}`}
              {...mainTabMotionProps}
            >
            {/* ABA 1: INÍCIO — VISÃO SIMPLIFICADA E CALMA */}
            {tab === 'processo' && (() => {
              const simpleSummary = buildClientPortalSimpleSummary({
                pipelineStage: clientActionCenter.kpis.pipelineStage,
                pipelineTotal: clientActionCenter.kpis.pipelineTotal,
                statusSermig: activeCase?.statusSermig,
                readinessPct: thermo.notaGeral,
                faltantesObrigatorios: thermo.faltantesObrigatorios,
                pendingActionsCount: clientActionCenter.kpis.pendingActionsCount,
                isOrientativa,
              });

              const clientWorkflow = buildClientWorkflowChecklist({
                basicProfileCompletenessPct: paidProfileCompleteness.percentage,
                needsLgpdAccept,
                unsignedDocsCount: signatureQueue.pendingCount,
                mandatoryDocsCount: clientActionCenter.kpis.mandatoryDocsCount,
                approvedDocsCount: clientActionCenter.kpis.approvedDocsCount,
                faltantesObrigatorios: thermo.faltantesObrigatorios,
                reprovedDocsCount: clientActionCenter.kpis.reprovedDocsCount,
                pipelineStage: clientActionCenter.kpis.pipelineStage,
                statusSermig: activeCase?.statusSermig,
              });

              return (
              <div className="space-y-5" data-testid="portal-clean-home">
                {/* 1. Cabeçalho Único com Etapa, Progresso e 1 Ação Principal */}
                <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl overflow-hidden shadow-[0_6px_20px_rgba(7,14,28,0.05)]">
                  <div className="bg-[#070E1C] text-white px-5 sm:px-6 py-5 space-y-4">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="space-y-1 min-w-0 flex-1">
                        <p className="text-xs text-slate-300 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="font-semibold text-[#C9A86A]">{planSpec.nome}</span>
                          <span className="hidden sm:inline" aria-hidden="true">·</span>
                          <span>{simpleSummary.stepLabel}</span>
                        </p>
                        <h1 className="font-display text-xl sm:text-2xl font-bold text-white leading-tight break-words">
                          {activeCase?.titulo || 'Acompanhamento de Residência no Chile'}
                        </h1>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
                        {(() => {
                          const topAction = clientActionCenter.actions[0];
                          if (topAction) {
                            return (
                              <button
                                type="button"
                                onClick={() => {
                                  if (topAction.targetGenDocId) {
                                    const targetDoc = genDocs.find((g) => g.id === topAction.targetGenDocId);
                                    if (targetDoc) {
                                      setSigningGenDoc(targetDoc);
                                      return;
                                    }
                                  }
                                  setTab(topAction.targetTab);
                                }}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C9A86A] hover:bg-[#d6b67a] text-xs font-bold text-[#070E1C] whitespace-nowrap shrink-0 transition-colors"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                <span>{topAction.ctaLabel}</span>
                              </button>
                            );
                          }
                          return (
                            <button
                              type="button"
                              disabled={pdfBusy !== null}
                              onClick={() => void handlePreviewClientConsolidatedPdf()}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C9A86A] hover:bg-[#d6b67a] text-xs font-bold text-[#070E1C] whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
                            >
                              <FileDown className="w-3.5 h-3.5 shrink-0" />
                              <span>{pdfBusy === 'consolidado_cliente' ? 'Gerando PDF...' : 'Resumo PDF'}</span>
                            </button>
                          );
                        })()}

                        <div className="relative" ref={pdfMenuRef}>
                          <button
                            type="button"
                            data-testid="portal-consolidated-summary-pdf-btn"
                            onClick={() => setPdfMenuOpen((v) => !v)}
                            disabled={pdfBusy !== null}
                            aria-expanded={pdfMenuOpen}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/25 bg-white/10 dark:bg-[#0D1422]/10 hover:bg-white/15 dark:hover:bg-[#162238] text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
                          >
                            <Download className="w-3.5 h-3.5 text-[#C9A86A]" />
                            <span>{pdfBusy ? 'Gerando PDF...' : 'PDFs'}</span>
                            <ChevronDown className="w-3.5 h-3.5 opacity-80" />
                          </button>
                          {pdfMenuOpen && (
                            <div
                              role="menu"
                              className="absolute right-0 mt-1.5 w-64 rounded-xl bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] shadow-xl py-1.5 z-40 text-left"
                            >
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setPdfMenuOpen(false);
                                  void handlePreviewClientConsolidatedPdf();
                                }}
                                className="w-full px-3.5 py-2 text-xs font-semibold text-[#0B1628] dark:text-white hover:bg-[#F7F8FA] dark:hover:bg-[#111C30] flex items-center gap-2"
                              >
                                <FileDown className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#C9A86A] shrink-0" />
                                Resumo Completo (Processo + Custos)
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                data-testid="portal-consolidated-diagnostic-pdf-btn"
                                onClick={() => {
                                  setPdfMenuOpen(false);
                                  void handleExportConsolidatedDiagnosticPdf();
                                }}
                                className="w-full px-3.5 py-2 text-xs font-medium text-[#0B1628] dark:text-slate-200 hover:bg-[#F7F8FA] dark:hover:bg-[#111C30] flex items-center gap-2"
                              >
                                <FileText className="w-3.5 h-3.5 text-[#64748B] dark:text-slate-400 shrink-0" />
                                Resumo do Diagnóstico
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setPdfMenuOpen(false);
                                  void handleExportDiagnosticoPdf();
                                }}
                                className="w-full px-3.5 py-2 text-xs font-medium text-[#0B1628] dark:text-slate-200 hover:bg-[#F7F8FA] dark:hover:bg-[#111C30] flex items-center gap-2"
                              >
                                <Download className="w-3.5 h-3.5 text-[#64748B] dark:text-slate-400 shrink-0" />
                                Dossiê de Imigração (Visto &amp; RUT)
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setPdfMenuOpen(false);
                                  void handleExportProgressoPdf();
                                }}
                                className="w-full px-3.5 py-2 text-xs font-medium text-[#0B1628] dark:text-slate-200 hover:bg-[#F7F8FA] dark:hover:bg-[#111C30] flex items-center gap-2"
                              >
                                <Eye className="w-3.5 h-3.5 text-[#64748B] dark:text-slate-400 shrink-0" />
                                Relatório de Progresso
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Barra única de Prontidão Documental */}
                    <div className="pt-3 border-t border-white/10">
                      <div className="flex justify-between text-xs text-slate-200 mb-1.5">
                        <span>{simpleSummary.headlineStatus}</span>
                        <span className="font-mono font-bold tabular-nums text-[#C9A86A] shrink-0 ml-2">
                          {simpleSummary.readinessPct}%
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-white/15 dark:bg-[#0D1422]/15 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${simpleSummary.readinessPct}%`,
                            background: 'linear-gradient(90deg, #3B82F6 0%, #60A5FA 55%, #C9A86A 100%)',
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Mapa Simples em 4 Passos — orienta o cliente do início ao visto */}
                  <div
                    data-testid="portal-4step-journey"
                    aria-label="Seu passo a passo no portal"
                    className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E5E7EB] dark:divide-[#1E293B] border-b border-[#E5E7EB] dark:border-[#1E293B] bg-[#FAFBFD] dark:bg-[#0A111D]"
                  >
                    {clientWorkflow.steps.map((step) => {
                      const isDone = step.status === 'done';
                      const isCurrent = step.status === 'current';
                      return (
                        <button
                          key={step.id}
                          type="button"
                          aria-current={isCurrent ? 'step' : undefined}
                          onClick={() => {
                            if (step.stepNumber === 1 && needsLgpdAccept) {
                              setLgpdModalOpen(true);
                              return;
                            }
                            if (step.targetDocsSection) setDocsSection(step.targetDocsSection);
                            if (step.targetOverviewSection) setOverviewSection(step.targetOverviewSection);
                            setTab(step.targetTab);
                          }}
                          className={`p-4 text-left transition-colors flex flex-col justify-between gap-2 min-w-0 ${
                            isCurrent
                              ? 'bg-white dark:bg-[#111C30]'
                              : 'hover:bg-white/80 dark:hover:bg-[#111C30]/60'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-2 min-w-0">
                              <span
                                className={`w-5 h-5 rounded-md font-mono text-[11px] font-bold tabular-nums inline-flex items-center justify-center shrink-0 ${
                                  isDone
                                    ? 'bg-emerald-600 text-white'
                                    : isCurrent
                                      ? 'bg-[#0F3D91] dark:bg-[#C9A86A] text-white dark:text-[#070E1C]'
                                      : 'bg-slate-200 dark:bg-[#1E293B] text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                {isDone ? <Check className="w-3 h-3" /> : step.stepNumber}
                              </span>
                              <span className="text-xs font-bold text-[#0B1628] dark:text-white truncate">
                                {step.title}
                              </span>
                            </span>
                            <span
                              className={`text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                                isDone
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : isCurrent
                                    ? 'text-[#0F3D91] dark:text-[#C9A86A]'
                                    : 'text-slate-400 dark:text-slate-500'
                              }`}
                            >
                              {isDone ? 'Concluído' : isCurrent ? 'Atual' : 'Próximo'}
                            </span>
                          </div>
                          <p className="text-xs text-[#475569] dark:text-slate-300 leading-snug truncate">
                            {step.shortStatus}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  {/* 2. Foco no que fazer agora (sem cards duplicados) */}
                  <div className="p-4 sm:p-5 space-y-4">
                    <ClientActionCenterCard
                      center={clientActionCenter}
                      clientName={client?.nomeCompleto}
                      visaLabel={activeCase?.subcategoriaIa || activeCase?.tipoServico}
                      onSelectTab={(nextTab) => {
                        if (nextTab === 'documentos' && signatureQueue.pendingCount > 0 && thermo.faltantesObrigatorios === 0) {
                          setDocsSection('oficiais');
                        }
                        setTab(nextTab);
                      }}
                      onOpenLgpd={() => setLgpdModalOpen(true)}
                      onOpenSignDoc={(genDocId) => {
                        const targetDoc = genDocs.find((g) => g.id === genDocId);
                        if (targetDoc) {
                          setSigningGenDoc(targetDoc);
                        } else {
                          setDocsSection('oficiais');
                          setTab('documentos');
                        }
                      }}
                      onNavigateToPartners={(macroGroup) => onNavigate(`/parceiros?area=${macroGroup}`)}
                    />

                    {/* Aviso compacto apenas se modalidade Orientativa */}
                    {isOrientativa && (
                      <div className="p-3.5 rounded-xl bg-amber-50/75 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <p className="text-xs text-amber-950 dark:text-amber-100 leading-relaxed">
                          <strong className="font-semibold">Consultoria Orientativa:</strong> conferimos cada documento aqui e orientamos seu passo a passo; o protocolo no portal SERMIG é feito diretamente por você.
                        </p>
                        <a
                          href={buildWhatsAppUrl(
                            empresa.whatsapp,
                            `Olá! Sou cliente na Consultoria Orientativa (${client?.nomeCompleto || ''}) e gostaria de saber como migrar para a Consultoria Completa.`,
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1F33] text-white text-xs font-semibold whitespace-nowrap shrink-0 hover:opacity-95"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          Migrar para Completa
                        </a>
                      </div>
                    )}
                  </div>
                </div>

                {/* 3. Visões Detalhadas em Abas Limpas */}
                <section className="space-y-4">
                  <div
                    role="tablist"
                    aria-label="Detalhes do acompanhamento do processo"
                    data-testid="portal-home-subtabs"
                    className="flex items-center gap-1 border-b border-[#E5E7EB] dark:border-[#1E293B] overflow-x-auto no-print"
                  >
                    {(
                      [
                        { id: 'jornada', label: 'Meu Processo', count: undefined },
                        { id: 'chegada90', label: 'Primeiros 90 Dias', count: undefined },
                        {
                          id: 'familia',
                          label: 'Família',
                          count: dependents.length > 0 ? dependents.length + 1 : undefined,
                        },
                        {
                          id: 'prazos',
                          label: 'Prazos & Alertas',
                          count: criticalDocumentAlertsSnapshot.counts.total + deadlines.filter((d) => !d.concluido).length,
                        },
                        {
                          id: 'dossie',
                          label: 'Dossiê Técnico',
                          count: releasedAssessments.length > 0 ? releasedAssessments.length : undefined,
                        },
                      ] as const
                    ).map((sec) => {
                      const active = overviewSection === sec.id;
                      return (
                        <button
                          key={sec.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setOverviewSection(sec.id)}
                          className={`relative px-3.5 py-2.5 text-xs sm:text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                            active
                              ? 'text-[#0B1628] dark:text-white'
                              : 'text-[#64748B] dark:text-slate-400 hover:text-[#0B1628] dark:hover:text-white'
                          }`}
                        >
                          {sec.label}
                          {sec.count !== undefined && sec.count > 0 ? ` (${sec.count})` : ''}
                          {active && (
                            <motion.span
                              layoutId="portal-overview-subtab-indicator"
                              transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                              className="absolute bottom-0 inset-x-0 h-[2px] bg-[#0F3D91] dark:bg-[#60A5FA] rounded-t"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={overviewSection}
                    data-testid={`portal-overview-panel-${overviewSection}`}
                    {...subTabMotionProps}
                  >
                  {/* SUB-ABA A: JORNADA & ETAPAS */}
                  {overviewSection === 'jornada' && (
                    <div className="space-y-4">
                      <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 sm:p-6 space-y-5">
                        <ImmigrationJourneyStepper
                          mode="contratado"
                          activeCase={activeCase}
                          modality={paidModality}
                          caseDocuments={activeDocs}
                          subcategoriaNome={
                            activeCase?.subcategoriaIa ||
                            primaryLead?.subcategoriaSugerida ||
                            activeCase?.titulo
                          }
                          onSelectPhase={(phaseKey) => setTimelinePhaseFocus(phaseKey)}
                          onActionCta={() => {
                            setDocsSection('checklist');
                            setTab('documentos');
                          }}
                          actionCtaLabel="Enviar documentos"
                        />

                        <ProcessTimeline
                          clientId={client?.id}
                          activeCase={activeCase}
                          modality={paidModality}
                          initialDocs={activeDocs}
                          initialDeadlines={deadlines}
                          initialNotifications={notifications}
                          externalPhaseKey={timelinePhaseFocus}
                          onNavigateTab={(target) => setTab(target)}
                        />

                        <div className="pt-2 border-t border-[#E5E7EB] dark:border-[#1E293B] flex items-center justify-between gap-2 no-print">
                          <span className="text-xs text-[#64748B] dark:text-slate-400">
                            Quer visualizar a evolução histórica em gráfico?
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowEvolutionChart((v) => !v)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] text-xs font-semibold text-[#0B1628] dark:text-white hover:border-[#0F3D91] dark:hover:border-[#60A5FA]"
                          >
                            {showEvolutionChart ? 'Ocultar gráfico' : 'Ver gráfico de evolução'}
                            {showEvolutionChart ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>

                      {showEvolutionChart && (
                        <Suspense fallback={<SkeletonBlock rows={4} />}>
                          <ProcessEvolutionChart
                            activeCase={activeCase}
                            docs={activeDocs}
                            assessments={assessments}
                            lead={primaryLead}
                            deadlines={deadlines}
                            modality={paidModality}
                            currentReadinessPct={thermo.notaGeral}
                            onGoToDocuments={() => {
                              setDocsSection('checklist');
                              setTab('documentos');
                            }}
                          />
                        </Suspense>
                      )}
                    </div>
                  )}

                  {/* SUB-ABA A2: PRIMEIROS 90 DIAS NO CHILE */}
                  {overviewSection === 'chegada90' && (
                    <ChileFirst90DaysGuide
                      clientId={client?.id}
                      clientName={client?.nomeCompleto}
                    />
                  )}

                  {/* SUB-ABA A3: RESUMO FAMILIAR CONSOLIDADO + GESTÃO DE DEPENDENTES */}
                  {overviewSection === 'familia' && (
                    <div className="space-y-5">
                      <FamilyPortalSummaryCard
                        client={client}
                        activeCase={activeCase}
                        dependents={dependents}
                        docs={activeDocs}
                        onGoToDocuments={() => {
                          setDocsSection('checklist');
                          setTab('documentos');
                        }}
                      />
                      {resolvedClient?.id && (
                        <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 sm:p-6">
                          <DependentManagerSection
                            mode="client"
                            clientId={resolvedClient.id}
                            defaultNationality={resolvedClient.nacionalidade || 'Brasileira'}
                            role={userProfile?.role || 'cliente'}
                            dependents={dependents}
                            activeCase={activeCase}
                            caseDocuments={activeDocs}
                            canEdit={Boolean(resolvedClient?.id)}
                            onRefresh={refreshPortalSilent}
                            onFeedback={(msg) => setFeedbackMsg(msg)}
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* SUB-ABA B: PRAZOS & ALERTAS */}
                  {overviewSection === 'prazos' && client && (
                    <div className="space-y-4">
                      <div id="portal-central-alertas">
                        <CentralAlertasDocumentos
                          client={client}
                          dependents={dependents}
                          cases={cases}
                          docs={activeDocs}
                          deadlines={deadlines}
                          visaRequirements={visaRequirements}
                          brandName={empresa.nome_empresa}
                          onGoToDocuments={() => {
                            setDocsSection('checklist');
                            setTab('documentos');
                          }}
                          onGoToProfileData={() => setTab('dados')}
                          onOpenSmtpConfig={() => {
                            document
                              .getElementById('portal-smtp-monitor')
                              ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          }}
                          onAskConsultant={(ctx) =>
                            setQuickChatIntent({
                              nonce: Date.now(),
                              topic: ctx.topic,
                              prefillMessage: ctx.prefillMessage,
                            })
                          }
                        />
                      </div>

                      <div id="portal-smtp-monitor">
                        <ClientDeadlineMonitor
                          uid={userProfile?.uid || client.id}
                          client={client}
                          dependents={dependents}
                          cases={cases}
                          docs={activeDocs}
                          deadlines={deadlines}
                          visaRequirements={visaRequirements}
                          brandName={empresa.nome_empresa}
                          onGoToDocuments={() => {
                            setDocsSection('checklist');
                            setTab('documentos');
                          }}
                          onGoToProfileData={() => setTab('dados')}
                          onAskConsultant={(ctx) =>
                            setQuickChatIntent({
                              nonce: Date.now(),
                              topic: ctx.topic,
                              prefillMessage: ctx.prefillMessage,
                            })
                          }
                        />
                      </div>
                    </div>
                  )}

                  {/* SUB-ABA C: DOSSIÊ & PARECER TÉCNICO */}
                  {overviewSection === 'dossie' && (
                    <div
                      data-testid="portal-immigration-dossier-card"
                      className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 sm:p-6 space-y-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h2 className="text-base sm:text-lg font-bold text-[#070E1C] dark:text-white">
                            Dossiê de Imigração &amp; Parecer Técnico
                          </h2>
                          <p className="text-xs text-[#475569] dark:text-slate-400 mt-0.5">
                            Rota completa de Visto (SERMIG) e RUT, diagnóstico inicial e parecer da consultoria.
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 no-print">
                          <button
                            type="button"
                            disabled={pdfBusy !== null}
                            onClick={() => void handlePreviewPdf('diagnostico')}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#111B2E] text-xs font-semibold text-[#070E1C] dark:text-white hover:bg-[#F7F8FA] dark:hover:bg-[#16233B] whitespace-nowrap shrink-0 disabled:opacity-50"
                          >
                            <Eye className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
                            Pré-visualizar
                          </button>
                          <button
                            type="button"
                            disabled={pdfBusy !== null}
                            onClick={() => void handleExportDiagnosticoPdf()}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#070E1C] dark:bg-[#C9A86A] text-xs font-semibold text-white dark:text-[#070E1C] hover:opacity-95 whitespace-nowrap shrink-0 disabled:opacity-50"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            {pdfBusy === 'diagnostico' ? 'Gerando PDF...' : 'Baixar Dossiê (PDF)'}
                          </button>
                        </div>
                      </div>

                      {primaryLead && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-[#F7F8FA] dark:bg-[#0B1220] border border-[#E5E7EB] dark:border-[#1E293B] text-xs">
                          <div>
                            <p className="text-[#475569] dark:text-slate-400">Visto / Subcategoria</p>
                            <p className="font-bold text-[#070E1C] dark:text-white mt-0.5">
                              {primaryLead.subcategoriaSugerida || primaryLead.interesse || activeCase?.titulo || 'Em análise'}
                            </p>
                          </div>
                          <div>
                            <p className="text-[#475569] dark:text-slate-400">Índice de viabilidade</p>
                            <p className="font-bold font-mono text-[#070E1C] dark:text-white mt-0.5 tabular-nums">
                              {typeof primaryLead.notaViabilidade === 'number'
                                ? `${primaryLead.notaViabilidade}/100`
                                : 'Em avaliação'}
                              {primaryLead.confianca ? ` · Confiança ${primaryLead.confianca}` : ''}
                            </p>
                          </div>
                          <div>
                            <p className="text-[#475569] dark:text-slate-400">Realizado em</p>
                            <p className="font-bold font-mono text-[#070E1C] dark:text-white mt-0.5 tabular-nums">
                              {formatDateBR(primaryLead.createdAt)}
                            </p>
                          </div>
                        </div>
                      )}

                      {(() => {
                        const previewSummary = buildPortalClientDiagnosticPdfInput().summary;
                        const highlights = previewSummary
                          ? buildImmigrationDossierHighlights({ summary: previewSummary, locale: 'pt-BR' })
                          : null;
                        if (!highlights) return null;
                        return (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            {highlights.visaRutMilestones.map((m) => (
                              <div
                                key={m.step}
                                className="p-3.5 rounded-xl bg-[#F7F8FA] dark:bg-[#0B1220] border border-[#E5E7EB] dark:border-[#1E293B] space-y-1"
                              >
                                <p className="font-mono text-[11px] font-semibold text-[#8C6D14] dark:text-[#C9A86A] tabular-nums">
                                  {m.step}. {m.windowLabel}
                                </p>
                                <p className="text-xs font-bold text-[#070E1C] dark:text-white">{m.title}</p>
                                <p className="text-[11px] text-[#475569] dark:text-slate-400 leading-relaxed">{m.detail}</p>
                              </div>
                            ))}
                          </div>
                        );
                      })()}

                      {portalRadarDimensions && (
                        <div className="pt-1 space-y-3">
                          <button
                            type="button"
                            onClick={() => setShowPortalRadar((v) => !v)}
                            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] text-xs font-semibold text-[#070E1C] dark:text-white hover:border-[#0F3D91] dark:hover:border-[#60A5FA] transition-colors"
                          >
                            <Compass className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
                            {showPortalRadar ? 'Ocultar Gráfico Radar (7 Pilares)' : 'Ver Gráfico Radar (7 Pilares)'}
                            {showPortalRadar ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          </button>

                          {showPortalRadar && (
                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center p-4 sm:p-5 rounded-xl bg-[#F7F8FA] dark:bg-[#0B1220] border border-[#E5E7EB] dark:border-[#1E293B]">
                              <div className="lg:col-span-5">
                                <DiagnosticRadarChart dimensions={portalRadarDimensions} />
                              </div>
                              <div className="lg:col-span-7 space-y-3">
                                {portalRadarDimensions.map((dim) => (
                                  <div key={dim.nome} className="space-y-1">
                                    <div className="flex items-baseline justify-between gap-2 text-xs">
                                      <span className="font-semibold text-[#070E1C] dark:text-white">{dim.nome}</span>
                                      <span className="font-mono font-bold tabular-nums text-[#475569] dark:text-slate-300">
                                        {dim.pontos}/{dim.maximo} pts ({dim.percentual}%)
                                      </span>
                                    </div>
                                    <div className="h-1.5 rounded-full bg-[#E5E7EB] dark:bg-[#1E293B] overflow-hidden">
                                      <div
                                        className="h-full rounded-full"
                                        style={{
                                          width: `${Math.max(4, dim.percentual)}%`,
                                          backgroundColor:
                                            dim.percentual >= 75
                                              ? '#10B981'
                                              : dim.percentual >= 50
                                                ? '#3B82F6'
                                                : '#C9A86A',
                                        }}
                                      />
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {releasedAssessments.length > 0 && (
                        <div className="space-y-3 pt-3 border-t border-[#E5E7EB] dark:border-[#1E293B]">
                          <p className="text-xs font-bold text-[#070E1C] dark:text-white">
                            Parecer Técnico Liberado (Versão {releasedAssessments[0].versao} · Nota{' '}
                            <span className="font-mono tabular-nums text-[#0F3D91] dark:text-[#60A5FA]">{releasedAssessments[0].notaGeral}/100</span>)
                          </p>
                          <p className="text-sm text-[#475569] dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                            {releasedAssessments[0].enquadramentoLegal}
                          </p>
                          {releasedAssessments[0].fundamentacaoNormativa && (
                            <p className="text-xs text-[#070E1C] dark:text-slate-200 whitespace-pre-wrap bg-[#F7F8FA] dark:bg-[#0B1220] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-3.5 leading-relaxed">
                              {releasedAssessments[0].fundamentacaoNormativa}
                            </p>
                          )}
                          <p className="text-sm text-[#475569] dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                            {releasedAssessments[0].recomendacoes}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                  </motion.div>
                  </AnimatePresence>
                </section>

                {/* Pesquisa NPS após Protocolo (7) ou Aprovação */}
                {activeCase && (activeCase.etapaPipeline >= 7 || activeCase.statusSermig === 'Aprovado') && !activeCase.npsNota && (
                  <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-6 space-y-3.5">
                    <div>
                      <p className="text-xs font-semibold text-[#8C6D14] dark:text-[#C9A86A]">Qualidade do Atendimento</p>
                      <h2 className="text-base font-bold text-[#070E1C] dark:text-white mt-0.5">
                        Como está sendo sua experiência com a D&amp;M Integra Chile?
                      </h2>
                    </div>
                    <div className="flex items-center gap-2">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setNpsNota(n)}
                          className={`px-3.5 py-2 rounded-lg border text-xs font-bold font-mono inline-flex items-center gap-1 transition-colors ${
                            npsNota === n
                              ? 'bg-[#070E1C] dark:bg-[#0F3D91] text-white border-[#070E1C] dark:border-[#3B82F6]'
                              : 'bg-[#F7F8FA] dark:bg-[#0B1220] text-[#070E1C] dark:text-slate-200 border-[#E5E7EB] dark:border-[#1E293B] hover:border-[#0F3D91]'
                          }`}
                        >
                          <Star className={`w-3.5 h-3.5 ${npsNota === n ? 'text-[#C9A86A]' : 'text-[#9A7B3E] dark:text-[#C9A86A]'}`} />
                          {n}
                        </button>
                      ))}
                    </div>
                    <textarea
                      rows={2}
                      value={npsComent}
                      onChange={(e) => setNpsComent(e.target.value)}
                      placeholder="Deixe um comentário opcional..."
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] text-sm text-[#070E1C] dark:text-white focus:bg-white dark:focus:bg-[#111B2E] focus:border-[#0F3D91] dark:focus:border-[#60A5FA] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleSendNps}
                      className="px-4 py-2 rounded-lg bg-[#070E1C] dark:bg-[#0F3D91] text-xs font-semibold text-white hover:opacity-95"
                    >
                      Enviar avaliação
                    </button>
                  </div>
                )}
              </div>
              );
            })()}

            {/* ABA 2: DOCUMENTOS — ORGANIZADO EM 3 SUB-ABAS LIMPAS */}
            {tab === 'documentos' && (
              <div className="space-y-5">
                <div
                  role="tablist"
                  aria-label="Categorias de documentos do portal"
                  data-testid="portal-docs-subtabs"
                  className="flex items-center gap-1 border-b border-[#E5E7EB] dark:border-[#1E293B] overflow-x-auto no-print"
                >
                  {(
                    [
                      {
                        id: 'checklist',
                        label: 'Checklist do Visto',
                        count: thermo.faltantesObrigatorios > 0 ? thermo.faltantesObrigatorios : undefined,
                      },
                      {
                        id: 'extras',
                        label: 'Diplomas & Outros Docs',
                        count:
                          (client?.documentosExtrasPlanejados || []).length > 0
                            ? (client?.documentosExtrasPlanejados || []).length
                            : undefined,
                      },
                      {
                        id: 'oficiais',
                        label: 'Contratos & Pareceres',
                        count: signatureQueue.pendingCount > 0 ? signatureQueue.pendingCount : undefined,
                      },
                      {
                        id: 'identidade',
                        label: 'Meus Docs ID (Câmera)',
                        count: identityDocs.length > 0 ? identityDocs.length : undefined,
                      },
                    ] as const
                  ).map((sub) => {
                    const active = docsSection === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setDocsSection(sub.id)}
                        className={`relative px-3.5 py-2.5 text-xs sm:text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                          active
                            ? 'text-[#0B1628] dark:text-white'
                            : 'text-[#64748B] dark:text-slate-400 hover:text-[#0B1628] dark:hover:text-white'
                        }`}
                      >
                        {sub.label}
                        {sub.count !== undefined ? ` (${sub.count})` : ''}
                        {active && (
                          <motion.span
                            layoutId="portal-docs-subtab-indicator"
                            transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                            className="absolute bottom-0 inset-x-0 h-[2px] bg-[#0F3D91] dark:bg-[#60A5FA] rounded-t"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={docsSection}
                  data-testid={`portal-docs-panel-${docsSection}`}
                  {...subTabMotionProps}
                >
                {docsSection === 'checklist' && (
                  <SecureDocumentUploadSection
                    client={client}
                    activeCase={activeCase}
                    docs={activeDocs}
                    dependents={dependents}
                    visaRequirements={visaRequirements}
                    userProfile={userProfile}
                    onDocumentUploaded={refreshPortalSilent}
                    onOpenBiblioteca={() => {
                      setHelpSection('biblioteca');
                      setTab('biblioteca');
                    }}
                    onOpenLaw={() => setLawOpen(true)}
                    onExportPdf={handleExportProgressoPdf}
                    pdfBusy={pdfBusy}
                  />
                )}

                {docsSection === 'extras' && client && (
                  <ExtraDocumentsLegalizationSection
                    mode="client"
                    client={client}
                    role="cliente"
                    dependents={dependents}
                    activeCase={activeCase}
                    caseDocuments={activeDocs}
                    isMercosulRoute={
                      !activeCase ||
                      activeCase.visaCategoryId === 'visa_15_mercosul' ||
                      (activeCase.titulo || '').toLowerCase().includes('mercosul')
                    }
                    canEdit
                    onRefresh={refreshPortalSilent}
                  />
                )}

                {docsSection === 'oficiais' && (
                  <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 sm:p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="font-display text-lg sm:text-xl font-bold text-[#0B1628] dark:text-white">
                          Contratos, Recibos &amp; Pareceres ({genDocs.length + releasedAssessments.length})
                        </h2>
                        {signatureQueue.totalActive > 0 && (
                          <p className="text-xs text-[#475569] dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                            Assinaturas: {signatureQueue.signedCount}/{signatureQueue.totalActive} concluídas ({signatureQueue.progressPct}%)
                            {signatureQueue.pendingCount > 0 ? ` · ${signatureQueue.pendingCount} pendente(s)` : ' · Tudo assinado'}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {signatureQueue.nextPendingDoc && (
                          <button
                            type="button"
                            onClick={() => setSigningGenDoc(signatureQueue.nextPendingDoc)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1628] dark:bg-[#3B82F6] text-xs font-semibold text-white hover:opacity-95 whitespace-nowrap"
                          >
                            <FileSignature className="w-3.5 h-3.5 text-[#C9A86A] dark:text-white" />
                            {signatureQueue.pendingCount > 1
                              ? `Assinar pendentes (${signatureQueue.pendingCount})`
                              : getSignatureDocTypeMeta(signatureQueue.nextPendingDoc.tipo).actionLabel}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void refreshPortalSilent()}
                          className="px-3 py-1.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F7F8FA] dark:bg-[#111C30] text-xs font-semibold text-[#0B1628] dark:text-slate-100 hover:bg-white dark:hover:bg-[#192842]"
                        >
                          Atualizar
                        </button>
                      </div>
                    </div>

                    {genDocs.length === 0 && releasedAssessments.length === 0 ? (
                      <p className="text-sm text-[#475569] dark:text-slate-400 py-4">
                        Nenhum contrato ou parecer oficial liberado ainda. Assim que a equipe emitir, aparecerá aqui para leitura e assinatura eletrônica.
                      </p>
                    ) : (
                      <>
                        {genDocs.length > 0 && (
                          <div className="space-y-3">
                            <div className="flex flex-col sm:flex-row gap-2.5">
                              <input
                                type="search"
                                value={officialDocSearch}
                                onChange={(e) => setOfficialDocSearch(e.target.value)}
                                placeholder="Buscar por título, tipo (Recibo, Contrato, Procuração) ou código..."
                                className="flex-1 px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F7F8FA] dark:bg-[#0B1220] text-xs sm:text-sm text-[#0B1628] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F3D91]/30"
                              />
                              <div className="inline-flex rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] p-0.5 shrink-0">
                                {(
                                  [
                                    { id: 'todos', label: 'Todos' },
                                    { id: 'pendentes', label: `Pendentes (${signatureQueue.pendingCount})` },
                                    { id: 'assinados', label: `Assinados (${signatureQueue.signedCount})` },
                                  ] as const
                                ).map((f) => (
                                  <button
                                    key={f.id}
                                    type="button"
                                    onClick={() => setOfficialDocStatusFilter(f.id)}
                                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                                      officialDocStatusFilter === f.id
                                        ? 'bg-[#0B1628] dark:bg-[#3B82F6] text-white'
                                        : 'text-[#475569] dark:text-slate-300 hover:text-[#0B1628] dark:hover:text-white'
                                    }`}
                                  >
                                    {f.label}
                                  </button>
                                ))}
                              </div>
                            </div>

                            {filteredGenDocs.length === 0 ? (
                              <p className="text-xs text-[#64748B] dark:text-slate-400 py-3">
                                Nenhum documento oficial encontrado para o filtro atual.
                              </p>
                            ) : (
                              <div className="space-y-2.5">
                                {filteredGenDocs.map((gd) => {
                                  const docMeta = getSignatureDocTypeMeta(gd.tipo);
                                  const statusLabel = gd.canceladoEm ? 'Cancelado' : gd.status || 'Disponível';
                                  const isSigned = gd.status === 'Assinado' || Boolean(gd.assinadoEm);
                                  const hashShort = formatSignatureHashShort(gd.assinaturaHashSha256);
                                  return (
                                    <div
                                      key={gd.id}
                                      className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA]/70 dark:bg-[#0B1220] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                    >
                                      <div className="space-y-0.5 min-w-0">
                                        <p className="text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
                                          {docMeta.shortLabel}
                                          {' · '}
                                          <span className={isSigned ? 'text-emerald-700 dark:text-emerald-400' : gd.canceladoEm ? 'text-slate-500 dark:text-slate-400' : 'text-amber-700 dark:text-amber-400'}>
                                            {statusLabel}
                                          </span>
                                        </p>
                                        <p className="text-sm font-bold text-[#0B1628] dark:text-white break-words">{gd.titulo}</p>
                                        <p className="text-xs text-[#475569] dark:text-slate-400 font-mono tabular-nums">
                                          v{gd.versao} · {formatDateBR(gd.createdAt)}
                                          {gd.codigoVerificacao ? ` · Cód. ${gd.codigoVerificacao}` : ''}
                                        </p>
                                        {gd.assinadoEm && (
                                          <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium tabular-nums">
                                            Assinado em {formatDateTimeBR(gd.assinadoEm)}
                                            {gd.assinaturaMetodo ? ` · ${getSignatureMethodLabel(gd.assinaturaMetodo)}` : ''}
                                            {hashShort ? ` · SHA-256 ${hashShort}` : ''}
                                          </p>
                                        )}
                                      </div>
                                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                                        <button
                                          type="button"
                                          onClick={() => setViewingGenDoc(gd)}
                                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-xs font-semibold text-[#0B1628] dark:text-slate-100 hover:bg-[#F7F8FA] dark:hover:bg-[#192842] whitespace-nowrap"
                                        >
                                          <Eye className="w-3.5 h-3.5" />
                                          {isSigned ? docMeta.viewSignedLabel : 'Visualizar A4'}
                                        </button>
                                        {!gd.canceladoEm && !isSigned && (
                                          <button
                                            type="button"
                                            onClick={() => setSigningGenDoc(gd)}
                                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-white bg-[#0B1628] hover:bg-[#152847] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] whitespace-nowrap"
                                          >
                                            <FileSignature className="w-3.5 h-3.5 text-[#C9A86A] dark:text-white" />
                                            {docMeta.actionLabel}
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        )}

                        {releasedAssessments.length > 0 && (
                          <div className="space-y-2.5 pt-3 border-t border-[#E5E7EB] dark:border-[#1E293B]">
                            {releasedAssessments.map((va) => (
                              <div
                                key={va.id}
                                className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] space-y-2"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <p className="text-sm font-bold text-[#0B1628] dark:text-white">
                                    Parecer Técnico de Viabilidade · v{va.versao} ({va.notaGeral}/100)
                                  </p>
                                  <button
                                    type="button"
                                    disabled={pdfBusy !== null}
                                    onClick={() => void handleExportDiagnosticoPdf()}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1628] dark:bg-[#C9A86A] text-xs font-semibold text-white dark:text-[#070E1C] hover:opacity-95 disabled:opacity-50"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                    Baixar Dossiê (PDF)
                                  </button>
                                </div>
                                <p className="text-xs text-[#475569] dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                                  {va.enquadramentoLegal}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                {docsSection === 'identidade' && (
                  <ProfileIdentityDocumentsCard
                    userProfile={userProfile}
                    title="Documentos Escaneados via Câmera & Identificação"
                    subtitle="Passaporte, RG, CNH e outros documentos capturados pelo celular ou enviados para seu perfil."
                  />
                )}
                </motion.div>
                </AnimatePresence>
              </div>
            )}

            {/* ABA 3: SIMULADOR DE CUSTOS DE VIDA NO CHILE */}
            {tab === 'custos' && (
              <ChileCostOfLivingSimulator
                userProfile={userProfile}
                client={resolvedClient}
                dependents={dependents}
                leads={clientLeads}
                empresa={empresa}
                onExportConsolidatedPdf={handlePreviewClientConsolidatedPdf}
                exportConsolidatedBusy={pdfBusy === 'consolidado_cliente'}
              />
            )}

            {/* ABA 3: ORÇAMENTOS & FINANCEIRO */}
            {tab === 'financeiro' && (
              <div className="space-y-6">
                {/* Resumo Financeiro do Cliente */}
                {(budgets.length > 0 || financials.length > 0) && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-4 space-y-1">
                      <p className="text-xs text-[#475569] dark:text-slate-400">Propostas Recebidas</p>
                      <p className="font-mono text-xl font-bold tabular-nums text-[#070E1C] dark:text-white">
                        {budgets.length}
                      </p>
                      <p className="text-[11px] text-[#475569] dark:text-slate-400">
                        {budgets.filter((b) => b.status === 'Enviado ao Cliente').length} aguardando sua aprovação
                      </p>
                    </div>
                    <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-4 space-y-1">
                      <p className="text-xs text-[#475569] dark:text-slate-400">Parcelas Quitadas</p>
                      <p className="font-mono text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {financials.filter((f) => f.status === 'Pago').length}/{financials.length}
                      </p>
                      <p className="text-[11px] text-[#475569] dark:text-slate-400">
                        Comprovantes e recibos vinculados
                      </p>
                    </div>
                    <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-4 space-y-1">
                      <p className="text-xs text-[#475569] dark:text-slate-400">Parcelas em Aberto</p>
                      <p className="font-mono text-xl font-bold tabular-nums text-[#070E1C] dark:text-white">
                        {financials.filter((f) => f.status !== 'Pago').length}
                      </p>
                      <p className="text-[11px] text-[#475569] dark:text-slate-400">
                        Anexe comprovantes diretamente abaixo
                      </p>
                    </div>
                  </div>
                )}

                <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-6 space-y-4">
                  <div>
                    <p className="brand-kicker">Propostas Comerciais</p>
                    <h2 className="font-display text-xl font-bold text-[#070E1C] dark:text-white mt-0.5">Orçamentos Recebidos</h2>
                  </div>
                  {budgets.length === 0 ? (
                    <p className="text-sm text-[#475569] dark:text-slate-400">Nenhum orçamento enviado até o momento.</p>
                  ) : (
                    budgets.map((b) => (
                      <div key={b.id} className="p-5 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] space-y-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1">
                            <p className="text-xs font-mono text-[#475569] dark:text-slate-400 tabular-nums">
                              Nº {b.numeroOrcamento} · {b.tipoCobranca} · Validade {formatDateBR(b.validade)} · Status:{' '}
                              <strong className="font-sans text-[#070E1C] dark:text-white">{b.status}</strong>
                            </p>
                            <h3 className="text-base font-bold text-[#070E1C] dark:text-white">{b.titulo}</h3>
                          </div>
                          <div className="text-left sm:text-right">
                            <p className="font-mono text-lg font-bold tabular-nums text-[#070E1C] dark:text-white">
                              {formatCurrency(b.totalGeral, b.moedaPrincipal)}
                            </p>
                            <p className="text-[11px] font-mono tabular-nums text-[#475569] dark:text-slate-400">
                              Honorários {formatCurrency(b.totalHonorarios, b.moedaPrincipal)}
                              {b.totalTaxas > 0 ? ` · Taxas est. ${formatCurrency(b.totalTaxas, b.moedaPrincipal)}` : ''}
                              {b.desconto > 0 ? ` · Desc. -${formatCurrency(b.desconto, b.moedaPrincipal)}` : ''}
                            </p>
                          </div>
                        </div>

                        {b.itens && b.itens.length > 0 && (
                          <div className="divide-y divide-[#E5E7EB] dark:divide-[#1E293B] border-y border-[#E5E7EB] dark:border-[#1E293B]">
                            {b.itens.map((it) => (
                              <div key={it.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                                <div className="min-w-0">
                                  <p className="font-semibold text-[#070E1C] dark:text-white">{it.descricao}</p>
                                  <p className="text-[11px] text-[#475569] dark:text-slate-400">
                                    {it.etapaVinculada} · {it.statusEtapa}
                                  </p>
                                </div>
                                <div className="text-right font-mono tabular-nums whitespace-nowrap">
                                  <p className="font-semibold text-[#070E1C] dark:text-white">
                                    {formatCurrency(it.valorHonorarios, it.moeda || b.moedaPrincipal)}
                                  </p>
                                  {Number(it.taxasEstimadasTerceiros || 0) > 0 && (
                                    <p className="text-[11px] text-[#475569] dark:text-slate-400">
                                      + {formatCurrency(it.taxasEstimadasTerceiros, it.moeda || b.moedaPrincipal)} taxas est.
                                    </p>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {b.condicoesPagamento && (
                          <p className="text-xs text-[#475569] dark:text-slate-300 leading-relaxed">
                            <strong className="text-[#070E1C] dark:text-white">Condições de pagamento:</strong> {b.condicoesPagamento}
                          </p>
                        )}
                        {b.status === 'Enviado ao Cliente' && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            <button
                              type="button"
                              disabled={submittingBudgetId === b.id}
                              onClick={() => void handleBudgetDecision(b, 'Aprovado')}
                              className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 disabled:cursor-not-allowed"
                            >
                              {submittingBudgetId === b.id ? 'Salvando...' : 'Aprovar orçamento'}
                            </button>
                            <button
                              type="button"
                              disabled={submittingBudgetId === b.id}
                              onClick={() => void handleBudgetDecision(b, 'Recusado')}
                              className="px-4 py-2 rounded-lg text-xs font-semibold border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#111B2E] text-[#070E1C] dark:text-white hover:bg-[#F7F8FA] dark:hover:bg-[#16233B] disabled:opacity-60 disabled:cursor-not-allowed"
                            >
                              Recusar
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>

                {/* Pix e Pagamento */}
                {(empresa.chavePix || empresa.linkPagamentoCartao) && (
                  <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-6 space-y-3.5">
                    <div>
                      <p className="brand-kicker">Canais de Quitação</p>
                      <h2 className="text-base font-bold text-[#070E1C] dark:text-white mt-0.5">Opções de Pagamento</h2>
                    </div>
                    {empresa.chavePix && (
                      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-[#F7F8FA] dark:bg-[#0B1220] border border-[#E5E7EB] dark:border-[#1E293B]">
                        <div className="text-xs">
                          <span className="font-semibold text-[#9A7B3E] dark:text-[#C9A86A] uppercase tracking-wider text-[10px] block">Chave Pix Oficial</span>
                          <span className="font-mono text-sm font-semibold text-[#070E1C] dark:text-white">{empresa.chavePix}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard.writeText(empresa.chavePix);
                            setPixCopied(true);
                            setTimeout(() => setPixCopied(false), 2000);
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#070E1C] dark:bg-[#0F3D91] text-xs font-semibold text-white hover:opacity-95"
                        >
                          <Copy className="w-3.5 h-3.5 text-[#C9A86A]" />
                          {pixCopied ? 'Copiado!' : 'Copiar Pix'}
                        </button>
                      </div>
                    )}
                    {empresa.linkPagamentoCartao && (
                      <a
                        href={empresa.linkPagamentoCartao}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#C9A86A] text-xs font-bold text-[#070E1C] hover:opacity-95"
                      >
                        Pagar com Cartão
                      </a>
                    )}
                  </div>
                )}

                <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-6 space-y-3.5">
                  <div>
                    <p className="brand-kicker">Extrato do Processo</p>
                    <h2 className="text-base font-bold text-[#070E1C] dark:text-white mt-0.5">Parcelas e Lançamentos</h2>
                  </div>
                  {financials.length === 0 ? (
                    <p className="text-sm text-[#475569] dark:text-slate-400">Nenhuma parcela lançada.</p>
                  ) : (
                    <div className="divide-y divide-[#E5E7EB] dark:divide-[#1E293B]">
                      {financials.map((f) => {
                        const isOverdue = f.status === 'Atrasado' || (f.status === 'Pendente' && f.vencimento && f.vencimento.slice(0, 10) < new Date().toISOString().slice(0, 10));
                        return (
                          <div key={f.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                              <p className="text-sm font-bold text-[#070E1C] dark:text-white">{f.descricao}</p>
                              <p className="text-xs text-[#475569] dark:text-slate-400 font-mono tabular-nums">
                                {f.tipo}
                                {f.formaPagamento ? ` · ${f.formaPagamento}` : ''} · Venc. {formatDateBR(f.vencimento)} ·{' '}
                                <strong
                                  className={`font-sans ${
                                    f.status === 'Pago'
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : isOverdue
                                        ? 'text-red-700 dark:text-red-400'
                                        : 'text-[#070E1C] dark:text-white'
                                  }`}
                                >
                                  {f.status === 'Pago'
                                    ? `Pago${f.dataPagamento ? ` em ${formatDateBR(f.dataPagamento)}` : ''}`
                                    : isOverdue
                                      ? 'Vencido'
                                      : f.status}
                                </strong>
                                {f.reciboNumero ? ` · Recibo ${f.reciboNumero}` : ''}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-3">
                              <span className="font-mono text-sm font-bold tabular-nums text-[#070E1C] dark:text-white">
                                {formatCurrency(f.valor, f.moeda)}
                              </span>
                              {f.comprovanteUrl && (
                                <a
                                  href={f.comprovanteUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-xs font-semibold underline text-[#0F3D91] dark:text-[#60A5FA] whitespace-nowrap"
                                >
                                  Ver comprovante
                                </a>
                              )}
                              <label className="px-3 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#111B2E] text-xs font-semibold text-[#070E1C] dark:text-white cursor-pointer hover:bg-white dark:hover:bg-[#16233B] whitespace-nowrap">
                                {f.comprovanteUrl ? 'Atualizar comprovante' : 'Anexar comprovante'}
                                <input
                                  type="file"
                                  accept=".pdf,.jpg,.jpeg,.png"
                                  className="hidden"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) void handleUploadComprovante(f, file);
                                  }}
                                />
                              </label>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ABA 5: AJUDA & GUIAS (Suporte & Agenda · Biblioteca Legal · Parceiros · Simulador SERMIG) */}
            {(tab === 'suporte' || tab === 'biblioteca' || tab === 'simulador') && (
              <div className="space-y-5">
                <div
                  role="tablist"
                  aria-label="Seções de Ajuda, Guias e Parceiros"
                  data-testid="portal-help-subtabs"
                  className="flex items-center gap-1 border-b border-[#E5E7EB] dark:border-[#1E293B] overflow-x-auto no-print"
                >
                  {(
                    [
                      { id: 'suporte', label: 'Suporte & Agenda' },
                      { id: 'biblioteca', label: 'Biblioteca Legal' },
                      { id: 'parceiros', label: 'Parceiros Recomendados' },
                      ...(canAccessSimulator ? [{ id: 'simulador' as const, label: 'Simulador SERMIG' }] : []),
                    ] as Array<{ id: 'suporte' | 'biblioteca' | 'parceiros' | 'simulador'; label: string }>
                  ).map((sec) => {
                    const active = helpSection === sec.id;
                    return (
                      <button
                        key={sec.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => {
                          setHelpSection(sec.id);
                          if (sec.id === 'biblioteca') setTab('biblioteca');
                          else if (sec.id === 'simulador') setTab('simulador');
                          else setTab('suporte');
                        }}
                        className={`relative px-3.5 py-2.5 text-xs sm:text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                          active
                            ? 'text-[#0B1628] dark:text-white'
                            : 'text-[#64748B] dark:text-slate-400 hover:text-[#0B1628] dark:hover:text-white'
                        }`}
                      >
                        {sec.label}
                        {active && (
                          <motion.span
                            layoutId="portal-help-subtab-indicator"
                            transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                            className="absolute bottom-0 inset-x-0 h-[2px] bg-[#0F3D91] dark:bg-[#60A5FA] rounded-t"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={helpSection}
                  data-testid={`portal-help-panel-${helpSection}`}
                  {...subTabMotionProps}
                >
                {helpSection === 'suporte' && (
                  <div className="space-y-5">
                    <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <h2 className="font-display text-lg sm:text-xl font-bold text-[#070E1C] dark:text-white">
                          Atendimento &amp; Agenda
                        </h2>
                        <p className="text-xs text-[#475569] dark:text-slate-400 mt-0.5">
                          Agende uma reunião, fale direto com seu consultor ou acompanhe seus próximos compromissos.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setCalendlyOpen(true)}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#070E1C] dark:bg-[#0F3D91] text-xs font-semibold text-white hover:opacity-95"
                        >
                          <Calendar className="w-4 h-4 text-[#C9A86A]" />
                          Agendar reunião
                        </button>
                        <a
                          href={buildWhatsAppUrl(empresa.whatsapp, `Olá! Sou ${client?.nomeCompleto} e gostaria de falar sobre meu processo.`)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800"
                        >
                          <MessageCircle className="w-4 h-4" />
                          WhatsApp
                        </a>
                        <button
                          type="button"
                          onClick={() => setLawOpen(true)}
                          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#111B2E] text-xs font-semibold text-[#070E1C] dark:text-white hover:bg-[#F7F8FA] dark:hover:bg-[#16233B]"
                        >
                          <BookOpen className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA]" />
                          Entenda a Lei
                        </button>
                      </div>
                    </div>

                    {client && userProfile && (
                      <QuickConsultantChat
                        mode="embedded"
                        clientId={client.id}
                        caseId={activeCase?.id}
                        remetenteUid={userProfile.uid}
                        autorNome={client.nomeCompleto || userProfile.nome || 'Cliente'}
                        docs={activeDocs}
                        caseTitle={activeCase?.titulo}
                        sharedMessages={portalChatMessages}
                      />
                    )}

                    <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 sm:p-6 space-y-3.5">
                      <h3 className="text-base font-bold text-[#070E1C] dark:text-white">Minhas Reuniões e Prazos</h3>
                      {appointments.length === 0 && deadlines.length === 0 ? (
                        <p className="text-sm text-[#475569] dark:text-slate-400">Nenhuma reunião ou prazo cadastrado ainda.</p>
                      ) : (
                        <div className="divide-y divide-[#E5E7EB] dark:divide-[#1E293B]">
                          {appointments.map((apt) => (
                            <div key={apt.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                              <div>
                                <p className="text-sm font-bold text-[#070E1C] dark:text-white">{apt.titulo}</p>
                                <p className="text-xs font-mono text-[#475569] dark:text-slate-400 tabular-nums">
                                  {formatDateTimeBR(apt.dataHoraInicio)} · <span className="font-sans">{apt.status}</span>
                                </p>
                              </div>
                              <div className="flex gap-2">
                                <a
                                  href={buildGoogleCalendarUrl({ title: apt.titulo, startIso: apt.dataHoraInicio })}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-3 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#111B2E] text-xs font-semibold text-[#070E1C] dark:text-white hover:bg-[#F7F8FA] dark:hover:bg-[#16233B]"
                                >
                                  Google Agenda
                                </a>
                                <button
                                  type="button"
                                  onClick={() => downloadIcsFile({ title: apt.titulo, startIso: apt.dataHoraInicio })}
                                  className="px-3 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] text-xs font-semibold text-[#070E1C] dark:text-white hover:bg-white dark:hover:bg-[#16233B]"
                                >
                                  Baixar .ics
                                </button>
                              </div>
                            </div>
                          ))}
                          {deadlines.map((dl) => (
                            <div key={dl.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                              <div>
                                <p className="text-sm font-bold text-[#070E1C] dark:text-white">{dl.titulo}</p>
                                <p className="text-xs font-mono text-[#475569] dark:text-slate-400 tabular-nums">
                                  <span className="font-sans">{dl.tipo}</span> · Data limite: {formatDateBR(dl.dataLimite)}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => downloadIcsFile({ title: dl.titulo, startIso: dl.dataLimite })}
                                className="px-3 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] text-xs font-semibold text-[#070E1C] dark:text-white hover:bg-white dark:hover:bg-[#16233B]"
                              >
                                Baixar .ics
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {helpSection === 'biblioteca' && (
                  <PortalBibliotecaLegal
                    legalSources={legalSources}
                    visaCategories={visaCategories}
                    visaRequirements={visaRequirements}
                    activeCase={activeCase}
                  />
                )}

                {helpSection === 'parceiros' && (
                  <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 sm:p-6 space-y-6">
                    <CuratedPartnerNetwork
                      locale="pt-BR"
                      whatsapp={empresa.whatsapp}
                      compact
                      onNavigate={onNavigate}
                    />

                    {partnersPublic.length > 0 && (
                      <div className="pt-5 border-t border-[#E5E7EB] dark:border-[#1E293B] space-y-3.5">
                        <div className="flex items-center gap-2">
                          <Handshake className="w-4 h-4 text-[#9A7B3E] dark:text-[#C9A86A]" />
                          <h3 className="text-sm font-bold text-[#070E1C] dark:text-white">
                            Diretório Ativo de Parceiros Independentes ({partnersPublic.length})
                          </h3>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {partnersPublic.map((p) => (
                            <div key={p.id} className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220]">
                              <p className="text-xs font-semibold text-[#9A7B3E] dark:text-[#C9A86A]">{p.categoria} · {p.pais}</p>
                              <p className="text-sm font-bold text-[#070E1C] dark:text-white mt-1">{p.nome}</p>
                              <p className="text-xs text-[#475569] dark:text-slate-400 mt-1 leading-relaxed">
                                {localizePartnerPublicDescription(p.descricaoPublica, p.nome, 'pt-BR')}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {helpSection === 'simulador' && canAccessSimulator && (
                  <SermigSimulator
                    mode="client"
                    visaCategories={visaCategories}
                    visaRequirements={visaRequirements}
                    empresa={empresa}
                    client={resolvedClient}
                    activeCase={activeCase}
                    dependents={dependents}
                  />
                )}
                </motion.div>
                </AnimatePresence>
              </div>
            )}

            {/* ABA 6: MEUS DADOS, NOTIFICAÇÕES & LGPD */}
            {tab === 'dados' && (
              <div className="space-y-5">
                <ClientBasicProfileForm
                  userProfile={userProfile}
                  client={resolvedClient}
                  onOpenIdentityDocs={() => {
                    setDocsSection('identidade');
                    setTab('documentos');
                  }}
                  onSaved={async (msg) => {
                    setFeedbackMsg(msg);
                    await refreshPortalSilent();
                  }}
                />

                {/* Preferências de Notificações Push (organizadas fora da tela inicial) */}
                <section
                  aria-label="Preferências de notificações push do processo"
                  className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 sm:p-6 space-y-4 no-print"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {pushActive ? (
                        <BellRing className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      ) : (
                        <Bell className="w-5 h-5 text-[#0F3D91] dark:text-[#60A5FA] shrink-0" />
                      )}
                      <div>
                        <h3 className="text-base font-bold text-[#070E1C] dark:text-white">Notificações do Processo</h3>
                        <p className="text-xs text-[#475569] dark:text-slate-400">
                          {!pushSupport.supported
                            ? 'Alertas disponíveis somente dentro do portal neste dispositivo.'
                            : pushSupport.permission === 'denied'
                              ? 'Notificações bloqueadas nas permissões do navegador.'
                              : pushActive
                                ? pushMode === 'fcm'
                                  ? 'Alertas instantâneos (Push) ativos neste dispositivo.'
                                  : 'Alertas do navegador ativos.'
                                : 'Ative alertas para ser avisado assim que um documento for conferido.'}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {pushSupport.supported && pushSupport.permission !== 'denied' && !pushActive && (
                        <button
                          type="button"
                          disabled={pushBusy}
                          onClick={() => void handleEnablePush()}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F3D91] hover:bg-[#0B2E6E] dark:bg-[#3B82F6] text-xs font-semibold text-white whitespace-nowrap disabled:opacity-50"
                        >
                          <BellRing className="w-3.5 h-3.5" />
                          {pushBusy ? 'Ativando...' : 'Ativar alertas'}
                        </button>
                      )}
                      {pushSupport.supported && pushSupport.permission !== 'denied' && pushActive && (
                        <button
                          type="button"
                          disabled={pushBusy}
                          onClick={() => void handleDisablePush()}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-xs font-semibold text-[#475569] dark:text-slate-300 disabled:opacity-50"
                        >
                          <BellOff className="w-3.5 h-3.5" />
                          Desativar
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setPushSettingsOpen((v) => !v)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-[#F7F8FA] dark:bg-[#111C30] text-xs font-semibold text-[#0B1628] dark:text-slate-100"
                      >
                        {pushSettingsOpen ? 'Ocultar categorias' : 'Escolher categorias'}
                        {pushSettingsOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  {pushSettingsOpen && (
                    <div className="pt-3 border-t border-[#E5E7EB] dark:border-[#1E293B] space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {(
                          [
                            {
                              key: 'statusProcesso' as const,
                              label: 'Etapas e status SERMIG',
                              desc: 'Mudanças de fase, prazos e pareceres',
                            },
                            {
                              key: 'documentos' as const,
                              label: 'Documentos e checklist',
                              desc: 'Aprovações, pendências e solicitações',
                            },
                            {
                              key: 'mensagensEquipe' as const,
                              label: 'Mensagens da equipe',
                              desc: 'Respostas do consultor no chat',
                            },
                          ] as const
                        ).map((cat) => {
                          const checked = pushPrefs[cat.key];
                          return (
                            <button
                              key={cat.key}
                              type="button"
                              role="switch"
                              aria-checked={checked}
                              disabled={pushPrefsBusy}
                              onClick={() => void handleTogglePushCategory(cat.key)}
                              className={`flex items-center justify-between gap-3 px-3.5 py-2.5 min-h-[44px] rounded-lg border text-left transition-colors disabled:opacity-60 ${
                                checked
                                  ? 'border-[#0F3D91]/40 dark:border-[#3B82F6]/50 bg-[#F7F8FA] dark:bg-[#111C30]'
                                  : 'border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0D1422]'
                              }`}
                            >
                              <div className="min-w-0 space-y-0.5">
                                <p className="text-xs font-semibold text-[#0B1628] dark:text-white leading-snug">{cat.label}</p>
                                <p className="text-[11px] text-[#64748B] dark:text-slate-400 leading-snug">{cat.desc}</p>
                              </div>
                              <span
                                aria-hidden="true"
                                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                                  checked ? 'bg-[#0F3D91] dark:bg-[#3B82F6]' : 'bg-slate-300 dark:bg-slate-700'
                                }`}
                              >
                                <span
                                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white dark:bg-[#0D1422] transition-transform ${
                                    checked ? 'translate-x-[18px]' : 'translate-x-[3px]'
                                  }`}
                                />
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      {pushSupport.supported && pushSupport.permission !== 'denied' && (
                        <button
                          type="button"
                          disabled={testNotifBusy || pushBusy}
                          onClick={() => void handleTestNotification()}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-xs font-semibold text-[#0B1628] dark:text-slate-100 disabled:opacity-50"
                        >
                          <Bell className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
                          {testNotifBusy ? 'Enviando...' : 'Testar alerta neste navegador'}
                        </button>
                      )}
                    </div>
                  )}
                </section>

                {resolvedClient?.id && (
                  <section
                    aria-label="Dependentes familiares e regras documentais"
                    className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 sm:p-6"
                  >
                    <DependentManagerSection
                      mode="client"
                      clientId={resolvedClient.id}
                      defaultNationality={resolvedClient.nacionalidade || 'Brasileira'}
                      role={userProfile?.role || 'cliente'}
                      dependents={dependents}
                      activeCase={activeCase}
                      caseDocuments={activeDocs}
                      canEdit={Boolean(resolvedClient?.id)}
                      onRefresh={refreshPortalSilent}
                      onFeedback={(msg) => setFeedbackMsg(msg)}
                    />
                  </section>
                )}

                <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 sm:p-6 space-y-4">
                  <div className="flex items-center gap-2.5">
                    <Shield className="w-5 h-5 text-[#9A7B3E] dark:text-[#C9A86A]" />
                    <h3 className="text-base font-bold text-[#070E1C] dark:text-white">Privacidade e Direitos LGPD (Lei nº 13.709/2018)</h3>
                  </div>
                  <p className="text-xs text-[#475569] dark:text-slate-400 font-mono tabular-nums">
                    Consentimento registrado na versão {client?.lgpdVersao || empresa.termoLgpdVersao}
                    {client?.lgpdAceitoEm ? ` em ${formatDateTimeBR(client.lgpdAceitoEm)}` : ''}.
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => handleLgpdRequest('exportação')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#111B2E] text-xs font-semibold text-[#070E1C] dark:text-white hover:bg-[#F7F8FA] dark:hover:bg-[#16233B]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Solicitar exportação de dados
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLgpdRequest('exclusão')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-red-200 dark:border-red-900/50 text-xs font-semibold text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Solicitar exclusão de dados
                    </button>
                  </div>
                </div>
              </div>
            )}
            </motion.div>
          </AnimatePresence>
        )}
        </Suspense>
      </main>

      <footer className="bg-white dark:bg-[#0B1220] border-t border-[#E5E7EB] dark:border-[#1E293B] pt-5 pb-[calc(env(safe-area-inset-bottom)+5.25rem)] md:pb-5 px-4 sm:px-6 text-xs text-[#475569] dark:text-slate-400 text-center">
        {empresa.avisoLegal}
      </footer>

      {/* Barra inferior mobile fixa com 5 destinos principais (>=56px touch targets + safe-area) */}
      <nav
        aria-label="Navegação rápida do portal"
        data-testid="portal-mobile-bottom-nav"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-[#0B1220]/95 backdrop-blur-md border-t border-[#E5E7EB] dark:border-[#1E293B] grid grid-cols-5 pb-[env(safe-area-inset-bottom)] no-print shadow-[0_-4px_16px_rgba(7,14,28,0.08)]"
      >
        {[
          { id: 'processo', label: 'Início', active: tab === 'processo', icon: <Briefcase className="w-4 h-4 shrink-0" />, dot: false },
          { id: 'documentos', label: 'Docs', active: tab === 'documentos', icon: <FolderOpen className="w-4 h-4 shrink-0" />, dot: thermo.faltantesObrigatorios + signatureQueue.pendingCount > 0 },
          { id: 'financeiro', label: 'Financeiro', active: tab === 'financeiro', icon: <Wallet className="w-4 h-4 shrink-0" />, dot: budgets.some((b) => b.status === 'Enviado ao Cliente') || financials.some((f) => f.status === 'Atrasado') },
          { id: 'custos', label: 'Custos', active: tab === 'custos', icon: <Compass className="w-4 h-4 shrink-0" />, dot: false },
          { id: 'suporte', label: 'Ajuda', active: tab === 'suporte' || tab === 'biblioteca' || tab === 'simulador', icon: <HelpCircle className="w-4 h-4 shrink-0" />, dot: false },
        ].map((item) => {
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.id === 'suporte') setHelpSection('suporte');
                setTab(item.id as PortalTab);
              }}
              aria-current={item.active ? 'page' : undefined}
              className={`relative min-h-[58px] min-w-0 px-1 pt-1.5 pb-1 flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition-colors ${
                item.active
                  ? 'text-[#0F3D91] dark:text-[#60A5FA] bg-[#F7F8FA] dark:bg-[#111C30]'
                  : 'text-[#64748B] dark:text-slate-400'
              }`}
            >
              {item.active && (
                <motion.span
                  layoutId="portal-mobile-tab-indicator"
                  transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                  className="absolute top-0 inset-x-2 h-[2.5px] bg-[#0F3D91] dark:bg-[#3B82F6] rounded-b"
                  aria-hidden="true"
                />
              )}
              <span className="relative">
                {item.icon}
                {item.dot && <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-[#A61C2B] dark:bg-[#C9A86A]" aria-hidden="true" />}
              </span>
              <span className="max-w-full truncate leading-none">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modal Visualização / Impressão A4 Documento Oficial */}
      {viewingGenDoc && (
        <div className="fixed inset-0 z-50 bg-[#071422]/75 backdrop-blur-[2px] flex items-center justify-center p-4 print-modal-backdrop" role="dialog" aria-modal="true">
          <div className="bg-white dark:bg-[#0D1422] border border-[#E5DFD2] dark:border-[#1E2E47] rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl print-modal-dialog">
            <BrandRibbon className="h-[3px] w-full shrink-0 no-print" />
            <div className="px-5 py-4 bg-[#0B1F33] text-white flex flex-wrap items-center justify-between gap-3 no-print shrink-0">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#E5C76B]">Documento Oficial A4</p>
                <p className="font-display text-base font-bold text-white truncate mt-0.5">{viewingGenDoc.titulo}</p>
                <p className="text-[11px] font-mono text-slate-300 tabular-nums">
                  Versão {viewingGenDoc.versao} · Código {viewingGenDoc.codigoVerificacao || viewingGenDoc.id}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {!viewingGenDoc.canceladoEm && viewingGenDoc.status !== 'Assinado' && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = viewingGenDoc;
                      setViewingGenDoc(null);
                      setSigningGenDoc(target);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C8A236] hover:bg-[#d6b145] text-[#0B1523] dark:text-slate-100 text-xs font-bold whitespace-nowrap"
                  >
                    <FileSignature className="w-3.5 h-3.5" />
                    Assinar Contrato
                  </button>
                )}
                {!viewingGenDoc.confirmadoLeituraEm && (
                  <button
                    type="button"
                    onClick={() => void handleConfirmGenDocRead(viewingGenDoc)}
                    className="px-3 py-1.5 rounded-lg bg-white/10 dark:bg-[#0D1422]/10 border border-white/20 text-xs font-semibold text-white hover:bg-white/20 dark:hover:bg-[#162238] whitespace-nowrap"
                  >
                    Confirmar leitura
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void exportOfficialDocToPdf(viewingGenDoc)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap ${
                    viewingGenDoc.status === 'Assinado'
                      ? 'bg-[#C8A236] hover:bg-[#d6b145] text-[#0B1523] dark:text-slate-100'
                      : 'bg-white/10 dark:bg-[#0D1422]/10 border border-white/20 text-white hover:bg-white/20 dark:hover:bg-[#162238]'
                  }`}
                >
                  <Download className="w-3.5 h-3.5" />
                  Baixar PDF A4
                </button>
                <UiButton type="button" size="sm" variant="outline" onClick={() => window.print()} className="!bg-white/10 !border-white/20 !text-white hover:!bg-white/20">
                  <Printer className="w-3.5 h-3.5" />
                  Imprimir
                </UiButton>
                <button
                  type="button"
                  aria-label="Fechar visualização"
                  onClick={() => setViewingGenDoc(null)}
                  className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 dark:hover:bg-[#162238] hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-4 sm:p-6 overflow-y-auto bg-[#F4F1EA] dark:bg-[#162238] print-modal-scroll">
              <ContractDocumentSheet
                doc={viewingGenDoc}
                empresa={empresa}
                fallbackSigner={{
                  nome: client?.nomeCompleto || userProfile.nome,
                  email: client?.email || userProfile.email,
                  documento:
                    client?.cpf ||
                    (typeof client?.passaporte?.numero === 'string' ? client.passaporte.numero : undefined),
                }}
                showClauseNav
                showCertificate
              />
            </div>
          </div>
        </div>
      )}

      {/* Modal Assinatura Eletrônica de Documentos (Leitura + Assinatura + Certificado SHA-256 + Fila Sequencial) */}
      {signingGenDoc && (
        <Suspense fallback={null}>
          <ContractSignatureModal
            doc={signingGenDoc}
            empresa={empresa}
            defaultSignerName={client?.nomeCompleto || userProfile.nome || ''}
            defaultSignerEmail={client?.email || userProfile.email || ''}
            defaultSignerDocument={
              client?.cpf || (typeof client?.passaporte?.numero === 'string' ? client.passaporte.numero : '')
            }
            busy={signBusy}
            remainingPendingDocs={signatureQueue.pendingDocs}
            onOpenNextPendingDoc={(nextDoc) => setSigningGenDoc(nextDoc)}
            onClose={() => setSigningGenDoc(null)}
            onSubmitDigitalSignature={handleSignGenDocCanvas}
            onSubmitSignedFile={handleUploadSignedGenDocPdf}
            onDownloadPdf={exportOfficialDocToPdf}
          />
        </Suspense>
      )}

      {/* Modal LGPD acionado sob demanda pelo passo 1 ou "O que fazer agora" */}
      {needsLgpdAccept && lgpdModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#071422]/75 backdrop-blur-[2px] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Aceite do Termo LGPD">
          <div className="bg-white dark:bg-[#0D1422] border border-[#E5DFD2] dark:border-[#1E2E47] rounded-2xl max-w-xl w-full overflow-hidden shadow-2xl">
            <BrandRibbon className="h-[3px] w-full" />
            <div className="px-6 py-4 bg-[#0B1F33] text-white flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2 className="w-5 h-5 text-[#E5C76B] shrink-0" />
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#E5C76B]">Lei nº 13.709/2018</p>
                  <h2 className="font-display text-lg font-bold text-white">
                    Aceite do Termo LGPD (Versão {empresa.termoLgpdVersao})
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLgpdModalOpen(false)}
                aria-label="Fechar termo LGPD"
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="max-h-60 overflow-y-auto p-4 rounded-xl border border-[#E5DFD2] dark:border-[#1E2E47] bg-[#FAF9F6] dark:bg-[#111C30] text-xs text-[#0B1F33] dark:text-slate-100 whitespace-pre-wrap leading-relaxed">
                {empresa.termoLgpd}
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setLgpdModalOpen(false)}
                  className="px-4 py-2.5 rounded-lg text-sm font-semibold border border-[#D1D5DB] dark:border-[#24324A] text-[#334155] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#16243A]"
                >
                  Ler depois
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await handleAcceptLgpd();
                    setLgpdModalOpen(false);
                  }}
                  className="px-5 py-2.5 rounded-lg text-sm font-semibold text-white hover:opacity-95"
                  style={{ backgroundColor: 'var(--color-primary)' }}
                >
                  Li e aceito o Termo LGPD
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {pdfPreview && (
        <Suspense fallback={null}>
          <PdfPreviewModal
            open={Boolean(pdfPreview)}
            title={pdfPreview.title || 'Pré-visualização PDF'}
            filename={pdfPreview.filename || 'relatorio.pdf'}
            blobUrl={pdfPreview.blobUrl || null}
            onClose={closePdfPreview}
            onDownload={() => {
              if (!pdfPreview) return;
              const a = document.createElement('a');
              a.href = pdfPreview.blobUrl;
              a.download = pdfPreview.filename;
              document.body.appendChild(a);
              a.click();
              document.body.removeChild(a);
              setFeedbackMsg(`PDF baixado com sucesso (${pdfPreview.filename}).`);
            }}
          />
        </Suspense>
      )}

      {calendlyOpen && (
        <Suspense fallback={null}>
          <CalendlyModal open={calendlyOpen} onClose={() => setCalendlyOpen(false)} clientId={client?.id} caseId={activeCase?.id} onConfirmed={refreshPortalSilent} />
        </Suspense>
      )}
      {lawOpen && (
        <Suspense fallback={null}>
          <LegalBaseModal open={lawOpen} onClose={() => setLawOpen(false)} title="Entenda a Lei" sources={legalSources} clientFriendlyOnly />
        </Suspense>
      )}

      {/* Central de Notificações do Processo */}
      {notifDrawerOpen && (
        <div className="fixed inset-0 z-50 bg-[#071422]/75 backdrop-blur-[2px] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white dark:bg-[#0D1422] border border-[#E5DFD2] dark:border-[#1E2E47] rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
            <BrandRibbon className="h-[3px] w-full shrink-0" />
            <div className="px-5 py-4 bg-[#0B1F33] text-white flex items-center justify-between gap-3 shrink-0">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#E5C76B]">Central de Alertas</p>
                <h3 className="font-display text-base font-bold text-white flex items-center gap-2 mt-0.5">
                  <Bell className="w-4 h-4 text-[#E5C76B]" />
                  Atualizações do Processo
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  Histórico de movimentações de etapa, SERMIG, documentos e pareceres liberados
                </p>
              </div>
              <div className="flex items-center gap-2">
                {unreadNotifCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleMarkAllNotificationsRead()}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-white/20 bg-white/10 dark:bg-[#0D1422]/10 text-xs font-semibold text-white hover:bg-white/20 dark:hover:bg-[#162238]"
                  >
                    <Check className="w-3.5 h-3.5 text-[#E5C76B]" />
                    Marcar todas como lidas
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setNotifDrawerOpen(false)}
                  className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 dark:hover:bg-[#162238] hover:text-white"
                  aria-label="Fechar central de notificações"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-5 overflow-y-auto space-y-3 bg-[#FAF9F6] dark:bg-[#111C30]">
              {notifications.length === 0 ? (
                <p className="text-sm text-[#4A5A6D] dark:text-slate-300 py-8 text-center">
                  Nenhuma notificação registrada para o seu processo até o momento.
                </p>
              ) : (
                notifications.map((notif) => (
                  <div
                    key={notif.id}
                    className={`p-4 rounded-xl border transition-colors ${
                      notif.lida ? 'bg-white dark:bg-[#0D1422] border-[#E5DFD2] dark:border-[#1E2E47]' : 'bg-white dark:bg-[#0D1422] border-[#C8A236]/70 shadow-xs'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-[#8C6D14] dark:text-[#E5C76B]">
                            {getNotificationTypeLabel(notif.tipo)}
                          </span>
                          <span className="text-[11px] font-mono text-[#4A5A6D] dark:text-slate-300 tabular-nums">
                            {formatDateTimeBR(notif.createdAt)}
                          </span>
                          {!notif.lida && (
                            <span className="text-[10px] font-bold text-[#A61C2B] dark:text-red-400 uppercase">Nova</span>
                          )}
                        </div>
                        <p className="text-sm font-bold text-[#0B1F33] dark:text-slate-100">{notif.titulo}</p>
                        <p className="text-xs text-[#4A5A6D] dark:text-slate-300 whitespace-pre-wrap leading-relaxed">{notif.mensagem}</p>
                      </div>
                      <div className="shrink-0 flex flex-col sm:flex-row items-end sm:items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleOpenNotificationItem(notif)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-[11px] font-semibold text-[#0B1F33] dark:text-slate-100 hover:bg-[#FAF9F6] dark:hover:bg-[#162238] whitespace-nowrap"
                        >
                          Abrir aba
                        </button>
                        {!notif.lida && (
                          <button
                            type="button"
                            onClick={() => void handleMarkNotificationRead(notif.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#2C3F5E] bg-[#FAF9F6] dark:bg-[#111C30] text-[11px] font-semibold text-[#0B1F33] dark:text-slate-100 hover:bg-white dark:hover:bg-[#162238] whitespace-nowrap"
                          >
                            <Check className="w-3 h-3" />
                            Marcar lida
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {client && userProfile && (
        <DocumentChatWidget
          clientId={client.id}
          caseId={activeCase?.id}
          remetenteUid={userProfile.uid}
          autorNome={client.nomeCompleto || userProfile.nome || 'Cliente'}
          docs={activeDocs}
          caseTitle={activeCase?.titulo}
          sharedMessages={portalChatMessages}
          externalOpenNonce={quickChatIntent.nonce}
          externalTopic={quickChatIntent.topic}
          externalPrefillMessage={quickChatIntent.prefillMessage}
        />
      )}
    </div>
    </MotionConfig>
  );
};
