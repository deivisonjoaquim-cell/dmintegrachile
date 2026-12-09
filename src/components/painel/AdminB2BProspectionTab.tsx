import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FileText,
  Globe,
  History,
  Info,
  Loader2,
  Mail,
  MessageSquareReply,
  Paperclip,
  PenLine,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  SkipForward,
  Sparkles,
  Square,
  Trash2,
  Upload,
  UserCheck,
  X,
  Zap,
} from 'lucide-react';
import {
  deleteB2BProspect,
  downloadPinnedB2BPdf,
  fetchB2BProspects,
  fetchB2BServerStatus,
  fetchB2BTrackingSummary,
  generateB2BDraftViaGemini,
  rehydratePinnedPdfToServer,
  removePinnedB2BPdf,
  saveB2BProspect,
  searchB2BLeadsViaGemini,
  sendB2BEmailViaServer,
  sendB2BTestEmailViaServer,
  uploadPinnedB2BPdf,
  type B2BEngineStatus,
  type B2BGroundingSource,
  type B2BMailStatus,
  type B2BSearchStats,
} from '../../services/b2bProspectionClient';
import {
  getAttachPdfPreference,
  setAttachPdfPreference,
} from '../../utils/b2bPinnedPdfStorage';
import { makeId, syncPartnerAndPublic } from '../../services/firestoreService';
import type {
  B2BDeliveryTransport,
  B2BProspect,
  B2BProspectStatus,
  B2BProspectionAttachmentConfig,
  B2BTrackingSummaryResponse,
  Partner,
  UserProfile,
  UserRole,
} from '../../types/domain';
import {
  analyzeB2BProspect,
  B2B_CAMPAIGN_PLAYBOOKS,
  buildB2BDraftByStage,
  buildB2BHistoryCsv,
  buildCustomB2BCampaignPlaybook,
  buildGmailComposeUrl,
  buildMailtoUrl,
  buildPartnerFromB2BProspect,
  buildProspectDocumentId,
  buildStandardSpanishB2BEmail,
  CHILE_NICHE_PRESETS,
  CHILE_REGION_PRESETS,
  computeB2BQueueCounts,
  ensureMandatoryB2BSignature,
  isCorporateEmailDomain,
  isRealBusinessEmail,
  normalizeProspectEmail,
  parseBulkProspectText,
  partitionProspectsForDeletion,
  selectNextProspectAfterRemoval,
  sortB2BProspectsIntelligently,
  type B2BCampaignPlaybook,
  type B2BDraftStage,
  type B2BDraftTone,
  type B2BEmailExportScope,
  type B2BSortMode,
} from '../../utils/b2bProspection';
import {
  B2B_ENGAGEMENT_LABELS,
  B2B_OPEN_RATE_BAND_LABELS,
  buildProspectEngagementMap,
  filterB2BProspectsTable,
  type B2BEngagementStatus,
  type B2BOpenRateBand,
} from '../../utils/b2bProspectionFilters';
import { downloadB2BProspectionExecutivePdf } from '../../utils/b2bProspectionPdf';
import { getSafeHref } from '../../utils/formatters';
import { B2BCadenceAutomationPanel } from './B2BCadenceAutomationPanel';
import { B2BEmailExportModal } from './B2BEmailExportModal';

interface AdminB2BProspectionTabProps {
  role: UserRole;
  userProfile: UserProfile;
  partners: Partner[];
  onRefresh: () => Promise<void>;
  onRefreshPublic: () => Promise<void>;
  onOpenPartners?: () => void;
}

type B2BViewTab = 'fila' | 'cadencia' | 'historico';
type AddDrawerMode = 'single' | 'bulk';

interface BatchProgressState {
  kind: 'campaign' | 'prepare_drafts' | 'auto_send';
  label: string;
  current: number;
  total: number;
  succeeded: number;
  failed: number;
  detail: string;
}

const STATUS_TEXT_TONES: Record<B2BProspectStatus, string> = {
  Pendente: 'text-amber-700 dark:text-amber-300',
  'Rascunho Pronto': 'text-sky-700 dark:text-sky-300',
  Enviado: 'text-emerald-700 dark:text-emerald-400',
  Respondeu: 'text-violet-700 dark:text-violet-300',
  Pulado: 'text-slate-500 dark:text-slate-400',
};

const TRANSPORT_LABELS: Record<B2BDeliveryTransport, string> = {
  smtp: 'SMTP',
  brevo: 'Brevo',
  resend: 'Resend',
  gmail_web: 'Gmail Web',
  mailto: 'App E-mail',
};

const STAGE_LABELS: Record<B2BDraftStage, string> = {
  initial: '1º Contato',
  followup_1: 'Follow-up #1',
  followup_2: 'Último Toque',
};

const TONE_LABELS: Record<B2BDraftTone, string> = {
  executivo: 'Executivo',
  consultivo: 'Consultivo',
  direto: 'Direto',
};

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function formatSentTimestamp(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function sanitizeExternalUrl(raw?: string): string | null {
  return getSafeHref(raw, { allowRelativeUpload: false });
}

function sleepAbortable(ms: number, stopRef: React.MutableRefObject<boolean>): Promise<boolean> {
  return new Promise((resolve) => {
    const started = Date.now();
    const timer = window.setInterval(() => {
      if (stopRef.current) {
        window.clearInterval(timer);
        resolve(false);
      } else if (Date.now() - started >= ms) {
        window.clearInterval(timer);
        resolve(true);
      }
    }, 250);
  });
}

export const AdminB2BProspectionTab: React.FC<AdminB2BProspectionTabProps> = ({
  role,
  userProfile,
  partners,
  onRefresh,
  onRefreshPublic,
  onOpenPartners,
}) => {
  const [activeView, setActiveView] = useState<B2BViewTab>('fila');
  const [prospects, setProspects] = useState<B2BProspect[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [mailStatus, setMailStatus] = useState<B2BMailStatus | null>(null);
  const [engineStatus, setEngineStatus] = useState<B2BEngineStatus | null>(null);
  const [pinnedAttachment, setPinnedAttachment] = useState<B2BProspectionAttachmentConfig | null>(null);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [testingMail, setTestingMail] = useState(false);
  const [showMailSetupGuide, setShowMailSetupGuide] = useState(false);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);

  // Search & Playbook state
  const [regiao, setRegiao] = useState<string>(CHILE_REGION_PRESETS[2]);
  const [nicho, setNicho] = useState<string>(CHILE_NICHE_PRESETS[0]);
  const [quantidade, setQuantidade] = useState<number>(10);
  const [corporateOnly, setCorporateOnly] = useState<boolean>(false);
  const [searchMode, setSearchMode] = useState<'fast' | 'deep'>('deep');
  const [pageOffsetByQuery, setPageOffsetByQuery] = useState<Record<string, number>>({});
  const [searching, setSearching] = useState(false);
  const [showPlaybooks, setShowPlaybooks] = useState(false);
  const [campaignDrawerMode, setCampaignDrawerMode] = useState<'playbooks' | 'custom'>('playbooks');
  const [customCampaignRegions, setCustomCampaignRegions] = useState<string[]>([
    CHILE_REGION_PRESETS[2],
    CHILE_REGION_PRESETS[3],
  ]);
  const [customCampaignNiches, setCustomCampaignNiches] = useState<string[]>([
    CHILE_NICHE_PRESETS[0],
    CHILE_NICHE_PRESETS[2],
  ]);
  const [customCampaignPerStep, setCustomCampaignPerStep] = useState<number>(10);
  const [campaignAutoDrafts, setCampaignAutoDrafts] = useState<boolean>(false);
  const [lastSearchSummary, setLastSearchSummary] = useState<{
    added: number;
    discardedDuplicates: number;
    discardedInvalid: number;
    sources: B2BGroundingSource[];
    providerLabel?: string;
    fallbackNotice?: string;
    searchStats?: B2BSearchStats;
    regiao?: string;
    nicho?: string;
  } | null>(null);
  const [showSources, setShowSources] = useState(false);

  // Manual & Bulk lead drawer
  const [showManualForm, setShowManualForm] = useState(false);
  const [addDrawerMode, setAddDrawerMode] = useState<AddDrawerMode>('single');
  const [manualDraft, setManualDraft] = useState({
    empresa: '',
    responsavel: '',
    email: '',
    regiao: CHILE_REGION_PRESETS[0],
    nicho: CHILE_NICHE_PRESETS[0],
    siteOuRede: '',
  });
  const [bulkText, setBulkText] = useState('');
  const [savingManual, setSavingManual] = useState(false);

  // Queue, Selection & Review Studio state
  const [queueFilter, setQueueFilter] = useState<'Todos' | B2BProspectStatus>('Todos');
  const [queueSearch, setQueueSearch] = useState('');
  const [sortMode, setSortMode] = useState<B2BSortMode>('inteligente');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draftStage, setDraftStage] = useState<B2BDraftStage>('initial');
  const [draftTone, setDraftTone] = useState<B2BDraftTone>('executivo');
  const [draftTo, setDraftTo] = useState('');
  const [draftCc, setDraftCc] = useState('');
  const [draftSubject, setDraftSubject] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const [draftNotes, setDraftNotes] = useState('');
  const [previewMode, setPreviewMode] = useState(false);
  const [attachPdfEnabled, setAttachPdfEnabled] = useState<boolean>(() => getAttachPdfPreference());
  const [generatingDraft, setGeneratingDraft] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [convertingId, setConvertingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [confirmBulkDeleteTarget, setConfirmBulkDeleteTarget] = useState<'selected' | 'filtered' | null>(null);
  const [lastDeletedBatch, setLastDeletedBatch] = useState<B2BProspect[]>([]);
  const [restoringDeleted, setRestoringDeleted] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Automation & Cadence state
  const [followUpAfterDays, setFollowUpAfterDays] = useState<number>(4);
  const [autoSendDelaySec, setAutoSendDelaySec] = useState<number>(8);
  const [batchProgress, setBatchProgress] = useState<BatchProgressState | null>(null);
  const stopBatchRef = useRef(false);

  // Email Export Modal state
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportModalScope, setExportModalScope] = useState<B2BEmailExportScope | undefined>(undefined);

  // History filters (including engagement, open-rate band, and sector)
  const [trackingSummary, setTrackingSummary] = useState<B2BTrackingSummaryResponse | null>(null);
  const [historyQuery, setHistoryQuery] = useState('');
  const [historyStatus, setHistoryStatus] = useState<'Todos' | B2BProspectStatus>('Todos');
  const [historyEngagement, setHistoryEngagement] = useState<'Todos' | B2BEngagementStatus>('Todos');
  const [historyOpenRateBand, setHistoryOpenRateBand] = useState<'Todas' | B2BOpenRateBand>('Todas');
  const [historySector, setHistorySector] = useState('Todos');
  const [historyRegion, setHistoryRegion] = useState('Todas');
  const [historyNiche, setHistoryNiche] = useState('Todos');
  const [historyCorporateOnly, setHistoryCorporateOnly] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  // Notifications
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadWorkspace = useCallback(async () => {
    setLoadingList(true);
    setErrorMsg(null);
    try {
      let statusLoadError: string | null = null;
      const [loadedProspects, statusRes, summaryRes] = await Promise.all([
        fetchB2BProspects(),
        fetchB2BServerStatus().catch((err) => {
          statusLoadError =
            err instanceof Error ? err.message : 'Não foi possível verificar o status de envio no servidor.';
          return null;
        }),
        fetchB2BTrackingSummary().catch(() => null),
      ]);
      setProspects(loadedProspects);
      if (statusRes) {
        setMailStatus(statusRes.mail);
        setEngineStatus(statusRes.engine || null);
        if (statusRes.pinnedAttachment) {
          setPinnedAttachment(statusRes.pinnedAttachment);
        } else {
          const restored = await rehydratePinnedPdfToServer().catch(() => null);
          setPinnedAttachment(restored);
        }
      } else {
        if (statusLoadError) setErrorMsg(statusLoadError);
        const restored = await rehydratePinnedPdfToServer().catch(() => null);
        if (restored) setPinnedAttachment(restored);
      }
      if (summaryRes) {
        setTrackingSummary(summaryRes);
      }
      setSelectedId((prev) => {
        if (prev && loadedProspects.some((p) => p.id === prev)) return prev;
        const firstPending = loadedProspects.find(
          (p) => p.status === 'Pendente' || p.status === 'Rascunho Pronto',
        );
        return firstPending?.id || loadedProspects[0]?.id || null;
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao carregar o módulo de Prospecção B2B.');
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    if (role === 'admin') {
      void loadWorkspace();
    }
  }, [role, loadWorkspace]);

  useEffect(() => {
    if (role === 'admin' && activeView === 'historico') {
      void fetchB2BTrackingSummary()
        .then((res) => setTrackingSummary(res))
        .catch(() => undefined);
    }
  }, [role, activeView]);

  // Keep selectedIds pruned if prospects are deleted
  useEffect(() => {
    const idSet = new Set(prospects.map((p) => p.id));
    setSelectedIds((prev) => prev.filter((id) => idSet.has(id)));
  }, [prospects]);

  const counts = useMemo(() => computeB2BQueueCounts(prospects), [prospects]);

  const intelligenceMap = useMemo(() => {
    const now = Date.now();
    const map = new Map<string, ReturnType<typeof analyzeB2BProspect>>();
    for (const p of prospects) {
      map.set(p.id, analyzeB2BProspect(p, now, followUpAfterDays));
    }
    return map;
  }, [prospects, followUpAfterDays]);

  const followUpDueList = useMemo(
    () =>
      sortB2BProspectsIntelligently(
        prospects.filter((p) => intelligenceMap.get(p.id)?.followUpDue),
        'followup',
        Date.now(),
        followUpAfterDays,
      ),
    [prospects, intelligenceMap, followUpAfterDays],
  );

  const awaitingReplyList = useMemo(
    () =>
      sortB2BProspectsIntelligently(
        prospects.filter(
          (p) => p.status === 'Enviado' && !p.partnerIdConvertido && !intelligenceMap.get(p.id)?.followUpDue,
        ),
        'followup',
        Date.now(),
        followUpAfterDays,
      ),
    [prospects, intelligenceMap, followUpAfterDays],
  );

  const funnelStats = useMemo(() => {
    const naFila = counts.Pendente + counts['Rascunho Pronto'];
    const enviadosTotal = counts.Enviado + counts.Respondeu;
    const responseRate = enviadosTotal > 0 ? Math.round((counts.Respondeu / enviadosTotal) * 100) : 0;
    const corporateCount = prospects.filter((p) => isCorporateEmailDomain(p.email)).length;
    return {
      naFila,
      enviadosTotal,
      responseRate,
      corporateCount,
      followUpDueCount: followUpDueList.length,
    };
  }, [counts, prospects, followUpDueList.length]);

  const selectedProspect = useMemo(
    () => prospects.find((p) => p.id === selectedId) || null,
    [prospects, selectedId],
  );

  const selectedIntel = useMemo(
    () => (selectedProspect ? intelligenceMap.get(selectedProspect.id) || null : null),
    [selectedProspect, intelligenceMap],
  );

  const queueFiltered = useMemo(() => {
    const q = queueSearch.trim().toLowerCase();
    const filtered = prospects.filter((p) => {
      if (queueFilter !== 'Todos' && p.status !== queueFilter) return false;
      if (!q) return true;
      return (
        p.empresa.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        p.regiao.toLowerCase().includes(q) ||
        p.nicho.toLowerCase().includes(q) ||
        (p.responsavel || '').toLowerCase().includes(q)
      );
    });
    return sortB2BProspectsIntelligently(filtered, sortMode, Date.now(), followUpAfterDays);
  }, [prospects, queueFilter, queueSearch, sortMode, followUpAfterDays]);

  const availableRegions = useMemo(() => {
    const set = new Set<string>();
    for (const p of prospects) {
      if (p.regiao?.trim()) set.add(p.regiao.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [prospects]);

  const availableNiches = useMemo(() => {
    const set = new Set<string>();
    for (const p of prospects) {
      if (p.nicho?.trim()) set.add(p.nicho.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [prospects]);

  const engagementMap = useMemo(
    () => buildProspectEngagementMap(prospects, trackingSummary),
    [prospects, trackingSummary],
  );

  const availableSectors = useMemo(() => {
    const countsBySector = new Map<string, number>();
    for (const p of prospects) {
      const sec = engagementMap.get(p.id)?.sector || 'Outros Serviços';
      countsBySector.set(sec, (countsBySector.get(sec) || 0) + 1);
    }
    return Array.from(countsBySector.entries())
      .map(([sector, count]) => ({ sector, count }))
      .sort((a, b) => b.count - a.count || a.sector.localeCompare(b.sector, 'pt-BR'));
  }, [prospects, engagementMap]);

  const engagementCounts = useMemo(() => {
    const out: Record<B2BEngagementStatus, number> = {
      convertido: 0,
      respondeu: 0,
      alto_engajamento: 0,
      abriu_email: 0,
      sem_abertura: 0,
      nao_enviado: 0,
    };
    for (const m of engagementMap.values()) {
      out[m.engagementStatus] = (out[m.engagementStatus] || 0) + 1;
    }
    return out;
  }, [engagementMap]);

  const historyCriteria = useMemo(
    () => ({
      query: historyQuery,
      status: historyStatus,
      engagement: historyEngagement,
      openRateBand: historyOpenRateBand,
      sector: historySector,
      region: historyRegion,
      niche: historyNiche,
      corporateOnly: historyCorporateOnly,
    }),
    [
      historyQuery,
      historyStatus,
      historyEngagement,
      historyOpenRateBand,
      historySector,
      historyRegion,
      historyNiche,
      historyCorporateOnly,
    ],
  );

  const hasActiveHistoryFilters =
    Boolean(historyQuery.trim()) ||
    historyStatus !== 'Todos' ||
    historyEngagement !== 'Todos' ||
    historyOpenRateBand !== 'Todas' ||
    historySector !== 'Todos' ||
    historyRegion !== 'Todas' ||
    historyNiche !== 'Todos' ||
    historyCorporateOnly;

  const handleResetHistoryFilters = () => {
    setHistoryQuery('');
    setHistoryStatus('Todos');
    setHistoryEngagement('Todos');
    setHistoryOpenRateBand('Todas');
    setHistorySector('Todos');
    setHistoryRegion('Todas');
    setHistoryNiche('Todos');
    setHistoryCorporateOnly(false);
  };

  const historyFiltered = useMemo(
    () => filterB2BProspectsTable(prospects, engagementMap, historyCriteria),
    [prospects, engagementMap, historyCriteria],
  );

  const ensuredBodyPreview = useMemo(
    () => ensureMandatoryB2BSignature(draftBody),
    [draftBody],
  );

  const gmailComposeUrl = useMemo(
    () =>
      buildGmailComposeUrl({
        to: draftTo,
        cc: draftCc,
        subject: draftSubject,
        body: ensuredBodyPreview,
      }),
    [draftTo, draftCc, draftSubject, ensuredBodyPreview],
  );

  const mailtoComposeUrl = useMemo(
    () =>
      buildMailtoUrl({
        to: draftTo,
        cc: draftCc,
        subject: draftSubject,
        body: ensuredBodyPreview,
      }),
    [draftTo, draftCc, draftSubject, ensuredBodyPreview],
  );

  const isBatchBusy = Boolean(batchProgress);

  const toggleSelectId = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const openEmailExport = (scope?: B2BEmailExportScope) => {
    setExportModalScope(scope);
    setExportModalOpen(true);
  };

  const copyToClipboard = async (text: string, key: string, message: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setFeedback(message);
      setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 2200);
    } catch {
      setErrorMsg('Não foi possível copiar para a área de transferência.');
    }
  };

  // Populate editor when selecting a prospect
  const hydrateEditorForProspect = useCallback(
    async (prospect: B2BProspect, autoAiIfEmpty: boolean) => {
      const intel = analyzeB2BProspect(prospect, Date.now(), followUpAfterDays);
      setDraftStage(intel.suggestedStage);
      setDraftTo(prospect.email);
      setDraftCc(prospect.cc || '');
      setDraftNotes(prospect.notasInternas || '');
      setPreviewMode(false);

      if (prospect.assuntoRascunho && prospect.corpoRascunho) {
        setDraftSubject(prospect.assuntoRascunho);
        setDraftBody(ensureMandatoryB2BSignature(prospect.corpoRascunho));
        return;
      }

      const fallback = buildB2BDraftByStage({
        empresa: prospect.empresa,
        responsavel: prospect.responsavel,
        regiao: prospect.regiao,
        nicho: prospect.nicho,
        stage: intel.suggestedStage,
      });
      setDraftSubject(fallback.subject);
      setDraftBody(fallback.body);

      const canAutoCloudDraft = Boolean(
        engineStatus?.geminiReady || engineStatus?.groqReady || engineStatus?.openRouterReady,
      );
      if (!autoAiIfEmpty || prospect.status !== 'Pendente' || !canAutoCloudDraft) {
        return;
      }

      setGeneratingDraft(true);
      try {
        const aiDraft = await generateB2BDraftViaGemini({
          empresa: prospect.empresa,
          responsavel: prospect.responsavel,
          regiao: prospect.regiao,
          nicho: prospect.nicho,
          siteOuRede: prospect.siteOuRede,
          stage: intel.suggestedStage,
          tone: draftTone,
        });
        const ensuredBody = ensureMandatoryB2BSignature(aiDraft.body);
        setDraftSubject(aiDraft.subject);
        setDraftBody(ensuredBody);
        const saved = await saveB2BProspect({
          ...prospect,
          status: 'Rascunho Pronto',
          assuntoRascunho: aiDraft.subject,
          corpoRascunho: ensuredBody,
        });
        setProspects((prev) => prev.map((item) => (item.id === saved.id ? saved : item)));
      } catch {
        // Keep deterministic Spanish executive template ready for immediate review
      } finally {
        setGeneratingDraft(false);
      }
    },
    [engineStatus, followUpAfterDays, draftTone],
  );

  const lastHydratedIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!selectedProspect) {
      lastHydratedIdRef.current = null;
      setDraftTo('');
      setDraftCc('');
      setDraftSubject('');
      setDraftBody('');
      setDraftNotes('');
      return;
    }
    if (lastHydratedIdRef.current === selectedProspect.id) return;
    lastHydratedIdRef.current = selectedProspect.id;
    void hydrateEditorForProspect(selectedProspect, true);
  }, [selectedProspect, hydrateEditorForProspect]);

  const selectNextPending = useCallback(
    (list: B2BProspect[], excludeId?: string) => {
      const sorted = sortB2BProspectsIntelligently(list, 'inteligente', Date.now(), followUpAfterDays);
      const next = sorted.find(
        (item) =>
          item.id !== excludeId &&
          (item.status === 'Pendente' || item.status === 'Rascunho Pronto'),
      );
      if (next) {
        lastHydratedIdRef.current = null;
        setSelectedId(next.id);
      }
    },
    [followUpAfterDays],
  );

  const buildSearchQueryKey = (r: string, n: string) =>
    `${r.trim().toLowerCase()}|${n.trim().toLowerCase()}|${corporateOnly ? 'corp' : 'all'}`;

  const currentQueryKey = buildSearchQueryKey(regiao, nicho);
  const currentPageOffset = pageOffsetByQuery[currentQueryKey] || 0;

  // Core reusable single-step lead discovery helper
  const executeLeadSearchStep = async (
    step: { regiao: string; nicho: string; quantidade: number; pageOffset?: number },
    knownEmails: Set<string>,
  ) => {
    const queryKey = buildSearchQueryKey(step.regiao, step.nicho);
    const effectiveOffset =
      typeof step.pageOffset === 'number'
        ? step.pageOffset
        : pageOffsetByQuery[queryKey] || 0;

    const res = await searchB2BLeadsViaGemini({
      regiao: step.regiao,
      nicho: step.nicho,
      quantidade: step.quantidade,
      existingEmails: Array.from(knownEmails),
      corporateOnly,
      searchMode,
      pageOffset: effectiveOffset,
    });

    const nextOffset =
      res.searchStats?.nextPageOffset ?? effectiveOffset + (searchMode === 'deep' ? 2 : 1);
    setPageOffsetByQuery((prev) => ({ ...prev, [queryKey]: nextOffset }));

    const created: B2BProspect[] = [];
    const now = new Date().toISOString();
    for (const candidate of res.leads) {
      const normEmail = normalizeProspectEmail(candidate.email);
      if (knownEmails.has(normEmail)) continue;
      knownEmails.add(normEmail);

      const id = buildProspectDocumentId(normEmail);
      const standard = buildStandardSpanishB2BEmail({
        empresa: candidate.empresa,
        responsavel: candidate.responsavel,
        regiao: candidate.regiao,
        nicho: candidate.nicho,
      });

      const saved = await saveB2BProspect({
        id,
        empresa: candidate.empresa,
        responsavel: candidate.responsavel,
        regiao: candidate.regiao,
        nicho: candidate.nicho,
        email: normEmail,
        siteOuRede: candidate.siteOuRede,
        fonteVerificada: candidate.fonteVerificada,
        status: 'Pendente',
        assuntoRascunho: standard.subject,
        corpoRascunho: standard.body,
        createdAt: now,
        updatedAt: now,
      });
      created.push(saved);
    }

    return { created, res };
  };

  // Single-lot smart search (supports automatic pagination for "Buscar mais")
  const runSingleLotSearch = async (overrideOffset?: number) => {
    if (searching || isBatchBusy) return;
    setErrorMsg(null);
    setFeedback(null);
    setSearching(true);
    try {
      const known = new Set(prospects.map((p) => normalizeProspectEmail(p.email)));
      const { created, res } = await executeLeadSearchStep(
        { regiao, nicho, quantidade, pageOffset: overrideOffset },
        known,
      );

      if (created.length > 0) {
        setProspects((prev) => [...created, ...prev]);
        lastHydratedIdRef.current = null;
        setSelectedId(created[0].id);
        setActiveView('fila');
        setQueueFilter('Todos');
      }

      setLastSearchSummary({
        added: created.length,
        discardedDuplicates: res.discardedDuplicates,
        discardedInvalid: res.discardedInvalid,
        sources: res.groundingSources,
        providerLabel: res.providerLabel,
        fallbackNotice: res.fallbackNotice,
        searchStats: res.searchStats,
        regiao,
        nicho,
      });

      const corpInfo =
        res.searchStats && res.searchStats.corporateCount > 0
          ? ` · ${res.searchStats.corporateCount} com domínio próprio`
          : '';
      setFeedback(
        created.length > 0
          ? `${created.length} empresa(s) real(is) verificada(s) adicionada(s) à fila${corpInfo}${
              res.providerLabel ? ` (${res.providerLabel})` : ''
            }.`
          : corporateOnly
            ? 'Nenhuma nova empresa com domínio corporativo próprio foi encontrada nesta página. Clique em "Buscar mais" ou desative o filtro de domínio corporativo.'
            : 'Nenhuma nova empresa inédita foi encontrada nesta página. Clique em "Buscar mais" para avançar para próximas páginas ou teste outra região/nicho.',
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Não foi possível concluir a busca de empresas reais no Chile.',
      );
    } finally {
      setSearching(false);
    }
  };

  const handleSearchLeads = async (e: React.FormEvent) => {
    e.preventDefault();
    await runSingleLotSearch();
  };

  // Automated Multi-Step Campaign Playbook Runner (with auto-retry & optional draft prep)
  const handleRunCampaignPlaybook = async (
    playbook: B2BCampaignPlaybook,
    options: { autoPrepareDrafts?: boolean } = {},
  ) => {
    if (searching || isBatchBusy || playbook.etapas.length === 0) return;
    setErrorMsg(null);
    setFeedback(null);
    stopBatchRef.current = false;

    const known = new Set(prospects.map((p) => normalizeProspectEmail(p.email)));
    const allCreated: B2BProspect[] = [];
    let totalDup = 0;
    let totalInvalid = 0;
    let totalScanned = 0;
    let totalWebsitesEnriched = 0;
    let totalPagesScanned = 0;
    const sourcesUsedSet = new Set<string>();
    const allSources: B2BGroundingSource[] = [];
    let lastProviderLabel: string | undefined;
    let failedSteps = 0;

    setBatchProgress({
      kind: 'campaign',
      label: `Campanha: ${playbook.titulo}`,
      current: 0,
      total: playbook.etapas.length,
      succeeded: 0,
      failed: 0,
      detail: 'Iniciando varredura multi-fonte no Chile...',
    });

    try {
      for (let i = 0; i < playbook.etapas.length; i++) {
        if (stopBatchRef.current) break;
        const step = playbook.etapas[i];
        setRegiao(step.regiao);
        setNicho(step.nicho);
        setQuantidade(step.quantidade);

        setBatchProgress({
          kind: 'campaign',
          label: `Campanha: ${playbook.titulo}`,
          current: i + 1,
          total: playbook.etapas.length,
          succeeded: allCreated.length,
          failed: failedSteps,
          detail: `Etapa ${i + 1}/${playbook.etapas.length}: ${step.nicho} em ${step.regiao}...`,
        });

        let stepSucceeded = false;
        for (let attempt = 0; attempt < 2 && !stepSucceeded; attempt++) {
          if (stopBatchRef.current) break;
          try {
            const { created, res } = await executeLeadSearchStep(step, known);
            allCreated.push(...created);
            totalDup += res.discardedDuplicates;
            totalInvalid += res.discardedInvalid;
            if (res.searchStats) {
              totalScanned += res.searchStats.scannedCount;
              totalWebsitesEnriched += res.searchStats.websitesEnriched;
              totalPagesScanned += res.searchStats.pagesScanned;
              for (const s of res.searchStats.sourcesUsed) sourcesUsedSet.add(s);
            }
            lastProviderLabel = res.providerLabel;
            for (const src of res.groundingSources) {
              if (!allSources.some((s) => s.url === src.url)) allSources.push(src);
            }
            if (created.length > 0) {
              setProspects((prev) => [...created, ...prev]);
            }
            stepSucceeded = true;
          } catch {
            if (attempt === 0) {
              await sleepAbortable(800, stopBatchRef);
            }
          }
        }
        if (!stepSucceeded && !stopBatchRef.current) {
          failedSteps += 1;
        }
      }

      if (allCreated.length > 0) {
        lastHydratedIdRef.current = null;
        setSelectedId(allCreated[0].id);
        setActiveView('fila');
        setQueueFilter('Todos');
      }

      setLastSearchSummary({
        added: allCreated.length,
        discardedDuplicates: totalDup,
        discardedInvalid: totalInvalid,
        sources: allSources.slice(0, 20),
        providerLabel: lastProviderLabel,
        searchStats: {
          scannedCount: totalScanned,
          websitesEnriched: totalWebsitesEnriched,
          pagesScanned: totalPagesScanned,
          corporateCount: allCreated.filter((p) => isCorporateEmailDomain(p.email)).length,
          sourcesUsed: Array.from(sourcesUsedSet),
          nextPageOffset: 0,
        },
      });

      const wasStopped = stopBatchRef.current;
      setBatchProgress(null);
      stopBatchRef.current = false;

      if (options.autoPrepareDrafts && !wasStopped && allCreated.length > 0) {
        await handleBatchPrepareDrafts(allCreated, 'initial');
        return;
      }

      setFeedback(
        wasStopped
          ? `Campanha interrompida: ${allCreated.length} empresa(s) adicionada(s) até a pausa.`
          : `Campanha "${playbook.titulo}" concluída: ${allCreated.length} nova(s) empresa(s) verificada(s) adicionada(s) à fila${
              failedSteps > 0 ? ` (${failedSteps} etapa(s) sem resposta)` : ''
            }.`,
      );
    } finally {
      setBatchProgress(null);
      stopBatchRef.current = false;
    }
  };

  const toggleCustomCampaignRegion = (item: string) => {
    setCustomCampaignRegions((prev) =>
      prev.includes(item) ? prev.filter((r) => r !== item) : [...prev, item],
    );
  };

  const toggleCustomCampaignNiche = (item: string) => {
    setCustomCampaignNiches((prev) =>
      prev.includes(item) ? prev.filter((n) => n !== item) : [...prev, item],
    );
  };

  const customCampaignPreview = useMemo(
    () =>
      buildCustomB2BCampaignPlaybook({
        regions: customCampaignRegions,
        niches: customCampaignNiches,
        perStepQuantity: customCampaignPerStep,
      }),
    [customCampaignRegions, customCampaignNiches, customCampaignPerStep],
  );

  // Batch Automated Draft Personalization (AI / Executive Spanish Engine)
  const handleBatchPrepareDrafts = async (
    targetProspects: B2BProspect[],
    stageOverride?: B2BDraftStage,
  ) => {
    if (isBatchBusy || targetProspects.length === 0) return;
    setErrorMsg(null);
    setFeedback(null);
    stopBatchRef.current = false;

    const batch = targetProspects.slice(0, 25);
    let succeeded = 0;
    let failed = 0;

    setBatchProgress({
      kind: 'prepare_drafts',
      label: stageOverride ? `Preparando ${STAGE_LABELS[stageOverride]} em lote` : 'Preparando rascunhos em lote',
      current: 0,
      total: batch.length,
      succeeded: 0,
      failed: 0,
      detail: 'Iniciando personalização em espanhol...',
    });

    try {
      for (let i = 0; i < batch.length; i++) {
        if (stopBatchRef.current) break;
        const item = batch[i];
        const intel = analyzeB2BProspect(item, Date.now(), followUpAfterDays);
        const stage = stageOverride || intel.suggestedStage;

        setBatchProgress({
          kind: 'prepare_drafts',
          label: stageOverride ? `Preparando ${STAGE_LABELS[stageOverride]} em lote` : 'Preparando rascunhos em lote',
          current: i + 1,
          total: batch.length,
          succeeded,
          failed,
          detail: `Personalizando proposta para ${item.empresa} (${STAGE_LABELS[stage]})...`,
        });

        try {
          const aiDraft = await generateB2BDraftViaGemini({
            empresa: item.empresa,
            responsavel: item.responsavel,
            regiao: item.regiao,
            nicho: item.nicho,
            siteOuRede: item.siteOuRede,
            stage,
            tone: draftTone,
          });
          const ensuredBody = ensureMandatoryB2BSignature(aiDraft.body);
          const saved = await saveB2BProspect({
            ...item,
            status:
              item.status === 'Enviado' || item.status === 'Respondeu'
                ? item.status
                : 'Rascunho Pronto',
            assuntoRascunho: aiDraft.subject,
            corpoRascunho: ensuredBody,
          });
          setProspects((prev) => prev.map((p) => (p.id === saved.id ? saved : p)));
          if (selectedId === saved.id) {
            setDraftStage(stage);
            setDraftSubject(saved.assuntoRascunho || '');
            setDraftBody(saved.corpoRascunho || '');
          }
          succeeded += 1;
        } catch {
          failed += 1;
        }
      }

      setFeedback(
        stopBatchRef.current
          ? `Preparação pausada: ${succeeded} rascunho(s) atualizado(s).`
          : `Automação concluída: ${succeeded} proposta(s) personalizada(s) e pronta(s) para disparo${
              failed > 0 ? ` (${failed} falha(s))` : ''
            }.`,
      );
    } finally {
      setBatchProgress(null);
      stopBatchRef.current = false;
    }
  };

  // Batch Automated Cadenced Server Dispatch (SMTP / Brevo / Resend with anti-spam delay)
  const handleBatchAutoSend = async (
    targetProspects: B2BProspect[],
    stageOverride?: B2BDraftStage,
  ) => {
    if (isBatchBusy || !mailStatus?.ready) return;
    const validTargets = targetProspects
      .filter((p) => isRealBusinessEmail(p.email))
      .slice(0, 20);
    if (validTargets.length === 0) {
      setErrorMsg('Nenhum contato válido selecionado para disparo automático.');
      return;
    }

    setErrorMsg(null);
    setFeedback(null);
    stopBatchRef.current = false;

    let succeeded = 0;
    let failed = 0;
    let lastErrorReason = '';
    let abortedByConfigError = false;

    setBatchProgress({
      kind: 'auto_send',
      label: 'Disparo Automático Cadenciado',
      current: 0,
      total: validTargets.length,
      succeeded: 0,
      failed: 0,
      detail: `Iniciando envio seguro com intervalo de ${autoSendDelaySec}s entre empresas...`,
    });

    try {
      for (let i = 0; i < validTargets.length; i++) {
        if (stopBatchRef.current) break;
        const item = validTargets[i];
        const intel = analyzeB2BProspect(item, Date.now(), followUpAfterDays);
        const stage = stageOverride || intel.suggestedStage;

        setBatchProgress({
          kind: 'auto_send',
          label: 'Disparo Automático Cadenciado',
          current: i + 1,
          total: validTargets.length,
          succeeded,
          failed,
          detail: `Enviando para ${item.empresa} (${item.email})...`,
        });

        try {
          let subject = item.assuntoRascunho?.trim() || '';
          let body = item.corpoRascunho?.trim() || '';

          if (stageOverride || !subject || !body) {
            const generated = buildB2BDraftByStage({
              empresa: item.empresa,
              responsavel: item.responsavel,
              regiao: item.regiao,
              nicho: item.nicho,
              stage,
            });
            subject = generated.subject;
            body = generated.body;
          }
          body = ensureMandatoryB2BSignature(body);

          const isFollowUp = Boolean(item.enviadoEm);
          const nextStepOrder = isFollowUp ? Math.min(5, (item.followUpCount || 0) + 2) : 1;
          const result = await sendB2BEmailViaServer({
            to: normalizeProspectEmail(item.email),
            cc: item.cc?.trim() || undefined,
            subject,
            body,
            attachPinnedPdf: Boolean(attachPdfEnabled && pinnedAttachment),
            prospectId: item.id,
            prospectName: item.responsavel || 'Equipo Directivo',
            prospectEmpresa: item.empresa,
            stepOrder: nextStepOrder,
            stepTitle: STAGE_LABELS[stage],
          });

          const saved = await saveB2BProspect({
            ...item,
            assuntoRascunho: subject,
            corpoRascunho: body,
            status: item.status === 'Respondeu' ? 'Respondeu' : 'Enviado',
            enviadoEm: result.sentAt,
            enviadoPor: userProfile.email || userProfile.nome || 'admin',
            transportUsado: result.transport,
            messageId: result.messageId,
            anexoNome: result.attachedFilename || undefined,
            followUpCount: isFollowUp ? (item.followUpCount || 0) + 1 : item.followUpCount || 0,
            lastTrackingToken: result.trackingToken || item.lastTrackingToken,
          });
          setProspects((prev) => prev.map((p) => (p.id === saved.id ? saved : p)));
          succeeded += 1;
        } catch (err) {
          failed += 1;
          const reason = err instanceof Error ? err.message : 'Falha desconhecida ao enviar e-mail.';
          lastErrorReason = `${item.empresa}: ${reason}`;
          if (
            /SMTP|Secrets|Autenticação|GMAIL_APP_PASSWORD|Sessão inválida|permissão/i.test(reason)
          ) {
            abortedByConfigError = true;
            break;
          }
        }

        if (i < validTargets.length - 1 && !stopBatchRef.current) {
          setBatchProgress({
            kind: 'auto_send',
            label: 'Disparo Automático Cadenciado',
            current: i + 1,
            total: validTargets.length,
            succeeded,
            failed,
            detail: `Aguardando intervalo anti-spam (${autoSendDelaySec}s) antes do próximo envio...`,
          });
          const keepGoing = await sleepAbortable(autoSendDelaySec * 1000, stopBatchRef);
          if (!keepGoing) break;
        }
      }

      setSelectedIds([]);
      if (abortedByConfigError || (failed > 0 && succeeded === 0)) {
        setErrorMsg(
          `Disparo em lote interrompido (${succeeded} enviado(s), ${failed} falha(s)). Motivo: ${lastErrorReason}`,
        );
      } else {
        setFeedback(
          stopBatchRef.current
            ? `Disparo cadenciado pausado: ${succeeded} enviado(s), ${failed} falha(s).`
            : `Disparo automático concluído: ${succeeded} e-mail(s) enviado(s) com sucesso${
                failed > 0 ? ` e ${failed} falha(s) (${lastErrorReason})` : ''
              }.`,
        );
      }
    } finally {
      setBatchProgress(null);
      stopBatchRef.current = false;
    }
  };

  const handleAddManualLead = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedback(null);
    const cleanEmail = normalizeProspectEmail(manualDraft.email);
    if (!manualDraft.empresa.trim() || manualDraft.empresa.trim().length < 2) {
      setErrorMsg('Informe o nome da empresa.');
      return;
    }
    if (!isRealBusinessEmail(cleanEmail)) {
      setErrorMsg('Informe um e-mail comercial real e válido (endereços genéricos de teste são bloqueados).');
      return;
    }
    if (prospects.some((p) => normalizeProspectEmail(p.email) === cleanEmail)) {
      setErrorMsg('Este e-mail já existe no histórico de prospecção (trava anti-duplicidade).');
      return;
    }

    setSavingManual(true);
    try {
      const now = new Date().toISOString();
      const standard = buildStandardSpanishB2BEmail({
        empresa: manualDraft.empresa.trim(),
        responsavel: manualDraft.responsavel.trim(),
        regiao: manualDraft.regiao.trim() || 'Chile',
        nicho: manualDraft.nicho.trim() || 'Corredoras de Propiedades',
      });
      const saved = await saveB2BProspect({
        id: buildProspectDocumentId(cleanEmail),
        empresa: manualDraft.empresa.trim(),
        responsavel: manualDraft.responsavel.trim() || 'Equipo Directivo',
        regiao: manualDraft.regiao.trim() || 'Chile',
        nicho: manualDraft.nicho.trim() || 'Corredoras de Propiedades',
        email: cleanEmail,
        siteOuRede: manualDraft.siteOuRede.trim(),
        fonteVerificada: manualDraft.siteOuRede.trim() || 'Curadoria manual do administrador',
        status: 'Pendente',
        assuntoRascunho: standard.subject,
        corpoRascunho: standard.body,
        createdAt: now,
        updatedAt: now,
      });
      setProspects((prev) => [saved, ...prev]);
      lastHydratedIdRef.current = null;
      setSelectedId(saved.id);
      setShowManualForm(false);
      setManualDraft({
        empresa: '',
        responsavel: '',
        email: '',
        regiao: regiao || CHILE_REGION_PRESETS[0],
        nicho: nicho || CHILE_NICHE_PRESETS[0],
        siteOuRede: '',
      });
      setFeedback(`Empresa "${saved.empresa}" adicionada à fila sequencial.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao adicionar empresa manualmente.');
    } finally {
      setSavingManual(false);
    }
  };

  const handleBulkImport = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedback(null);
    if (!bulkText.trim()) {
      setErrorMsg('Cole pelo menos uma linha com e-mail comercial para importar.');
      return;
    }

    const existingEmails = prospects.map((p) => normalizeProspectEmail(p.email));
    const parsed = parseBulkProspectText(
      bulkText,
      { regiao: regiao || 'Chile', nicho: nicho || 'Corredoras de Propiedades' },
      existingEmails,
    );

    if (parsed.accepted.length === 0) {
      setErrorMsg(
        parsed.discardedDuplicates > 0
          ? `Todos os ${parsed.discardedDuplicates} e-mail(s) colados já constam no histórico (trava anti-duplicidade).`
          : 'Nenhum e-mail comercial válido foi encontrado no texto colado.',
      );
      return;
    }

    setSavingManual(true);
    try {
      const now = new Date().toISOString();
      const created: B2BProspect[] = [];
      for (const item of parsed.accepted) {
        const standard = buildStandardSpanishB2BEmail({
          empresa: item.empresa,
          responsavel: item.responsavel,
          regiao: item.regiao,
          nicho: item.nicho,
        });
        const saved = await saveB2BProspect({
          id: buildProspectDocumentId(item.email),
          empresa: item.empresa,
          responsavel: item.responsavel,
          regiao: item.regiao,
          nicho: item.nicho,
          email: item.email,
          siteOuRede: item.siteOuRede,
          fonteVerificada: item.fonteVerificada,
          status: 'Pendente',
          assuntoRascunho: standard.subject,
          corpoRascunho: standard.body,
          createdAt: now,
          updatedAt: now,
        });
        created.push(saved);
      }

      if (created.length > 0) {
        setProspects((prev) => [...created, ...prev]);
        lastHydratedIdRef.current = null;
        setSelectedId(created[0].id);
        setActiveView('fila');
      }
      setBulkText('');
      setShowManualForm(false);
      setFeedback(
        `${created.length} empresa(s) importada(s) para a fila (${parsed.discardedDuplicates} duplicada(s), ${parsed.discardedInvalid} inválida(s)).`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao importar lista de empresas.');
    } finally {
      setSavingManual(false);
    }
  };

  const handleUploadPinnedPdf = async (file?: File | null) => {
    if (!file) return;
    setErrorMsg(null);
    setFeedback(null);
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setErrorMsg('Selecione um arquivo PDF institucional válido (.pdf).');
      return;
    }
    setUploadingPdf(true);
    try {
      const cfg = await uploadPinnedB2BPdf(file);
      setPinnedAttachment(cfg);
      setAttachPdfEnabled(true);
      setAttachPdfPreference(true);
      setFeedback(
        `PDF institucional "${cfg.filename}" fixado com persistência em nuvem — permanecerá pronto para todos os envios.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao enviar PDF institucional.');
    } finally {
      setUploadingPdf(false);
      if (pdfInputRef.current) pdfInputRef.current.value = '';
    }
  };

  const handleRemovePinnedPdf = async () => {
    setErrorMsg(null);
    try {
      await removePinnedB2BPdf();
      setPinnedAttachment(null);
      setFeedback('Anexo institucional fixo removido.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao remover anexo fixo.');
    }
  };

  const handleDownloadPinnedPdf = async () => {
    if (!pinnedAttachment) return;
    setErrorMsg(null);
    try {
      await downloadPinnedB2BPdf(pinnedAttachment.filename);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao baixar PDF institucional.');
    }
  };

  const handleTestMailTransport = async () => {
    if (testingMail) return;
    setErrorMsg(null);
    setFeedback(null);
    setTestingMail(true);
    try {
      const res = await sendB2BTestEmailViaServer(userProfile.email || undefined);
      setFeedback(res.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha no teste de envio de e-mail.');
    } finally {
      setTestingMail(false);
    }
  };

  const handleRegenerateDraftAi = async (stageOverride?: B2BDraftStage, toneOverride?: B2BDraftTone) => {
    if (!selectedProspect || generatingDraft) return;
    const stage = stageOverride || draftStage;
    const tone = toneOverride || draftTone;
    setDraftStage(stage);
    setDraftTone(tone);
    setErrorMsg(null);
    setGeneratingDraft(true);
    try {
      const aiDraft = await generateB2BDraftViaGemini({
        empresa: selectedProspect.empresa,
        responsavel: selectedProspect.responsavel,
        regiao: selectedProspect.regiao,
        nicho: selectedProspect.nicho,
        siteOuRede: selectedProspect.siteOuRede,
        stage,
        tone,
      });
      const ensuredBody = ensureMandatoryB2BSignature(aiDraft.body);
      setDraftSubject(aiDraft.subject);
      setDraftBody(ensuredBody);
      const saved = await saveB2BProspect({
        ...selectedProspect,
        status:
          selectedProspect.status === 'Enviado' || selectedProspect.status === 'Respondeu'
            ? selectedProspect.status
            : 'Rascunho Pronto',
        assuntoRascunho: aiDraft.subject,
        corpoRascunho: ensuredBody,
        cc: draftCc.trim() || undefined,
        notasInternas: draftNotes.trim() || undefined,
      });
      setProspects((prev) => prev.map((item) => (item.id === saved.id ? saved : item)));
      setFeedback(
        aiDraft.provider === 'template_es'
          ? `Rascunho (${STAGE_LABELS[stage]}) atualizado pelo motor executivo em espanhol.`
          : `Rascunho personalizado (${STAGE_LABELS[stage]} · ${TONE_LABELS[tone]}) atualizado via ${aiDraft.model}.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao gerar rascunho personalizado em espanhol.');
    } finally {
      setGeneratingDraft(false);
    }
  };

  const handleApplyStageTemplate = (stage: B2BDraftStage) => {
    if (!selectedProspect) return;
    setDraftStage(stage);
    const tpl = buildB2BDraftByStage({
      empresa: selectedProspect.empresa,
      responsavel: selectedProspect.responsavel,
      regiao: selectedProspect.regiao,
      nicho: selectedProspect.nicho,
      stage,
    });
    setDraftSubject(tpl.subject);
    setDraftBody(tpl.body);
    setFeedback(`Modelo "${STAGE_LABELS[stage]}" aplicado com assinatura oficial.`);
  };

  const handleOpenFollowUpInStudio = (prospect: B2BProspect, stage: B2BDraftStage) => {
    const tpl = buildB2BDraftByStage({
      empresa: prospect.empresa,
      responsavel: prospect.responsavel,
      regiao: prospect.regiao,
      nicho: prospect.nicho,
      stage,
    });
    lastHydratedIdRef.current = prospect.id;
    setSelectedId(prospect.id);
    setDraftStage(stage);
    setDraftTo(prospect.email);
    setDraftCc(prospect.cc || '');
    setDraftNotes(prospect.notasInternas || '');
    setDraftSubject(tpl.subject);
    setDraftBody(tpl.body);
    setPreviewMode(false);
    setActiveView('fila');
    setFeedback(`${STAGE_LABELS[stage]} carregado para "${prospect.empresa}". Revise e dispare.`);
  };

  const handleSaveDraftOnly = async () => {
    if (!selectedProspect) return;
    setErrorMsg(null);
    try {
      const bodyWithSig = ensureMandatoryB2BSignature(draftBody);
      setDraftBody(bodyWithSig);
      const saved = await saveB2BProspect({
        ...selectedProspect,
        email: normalizeProspectEmail(draftTo) || selectedProspect.email,
        cc: draftCc.trim() || undefined,
        assuntoRascunho: draftSubject.trim(),
        corpoRascunho: bodyWithSig,
        notasInternas: draftNotes.trim() || undefined,
        status:
          selectedProspect.status === 'Enviado' || selectedProspect.status === 'Respondeu'
            ? selectedProspect.status
            : 'Rascunho Pronto',
      });
      setProspects((prev) => prev.map((item) => (item.id === saved.id ? saved : item)));
      setFeedback('Rascunho e notas salvos.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível salvar o rascunho.');
    }
  };

  const handleSkipProspect = async () => {
    if (!selectedProspect) return;
    setErrorMsg(null);
    try {
      const saved = await saveB2BProspect({
        ...selectedProspect,
        notasInternas: draftNotes.trim() || undefined,
        status: 'Pulado',
      });
      const updated = prospects.map((item) => (item.id === saved.id ? saved : item));
      setProspects(updated);
      selectNextPending(updated, saved.id);
      setFeedback(`"${saved.empresa}" marcada como Pulada.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao pular contato.');
    }
  };

  const handleMarkResponded = async (prospect: B2BProspect) => {
    setErrorMsg(null);
    try {
      const nextStatus: B2BProspectStatus =
        prospect.status === 'Respondeu' ? 'Enviado' : 'Respondeu';
      const saved = await saveB2BProspect({
        ...prospect,
        ...(selectedProspect?.id === prospect.id ? { notasInternas: draftNotes.trim() || undefined } : {}),
        status: nextStatus,
      });
      setProspects((prev) => prev.map((item) => (item.id === saved.id ? saved : item)));
      setFeedback(
        nextStatus === 'Respondeu'
          ? `"${saved.empresa}" marcada como Respondeu! Você já pode convertê-la em Parceiro Oficial.`
          : `Status de "${saved.empresa}" retornado para Enviado.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao atualizar status de resposta.');
    }
  };

  const handleMarkAssistedSent = async (channel: 'gmail_web' | 'mailto') => {
    if (!selectedProspect || sendingEmail) return;
    setErrorMsg(null);
    setFeedback(null);

    const targetEmail = normalizeProspectEmail(draftTo);
    if (!isRealBusinessEmail(targetEmail)) {
      setErrorMsg('Informe um e-mail destinatário comercial válido antes de registrar o envio.');
      return;
    }

    const ensuredBody = ensureMandatoryB2BSignature(draftBody);
    setDraftBody(ensuredBody);
    setSendingEmail(true);
    try {
      const isFollowUp = Boolean(selectedProspect.enviadoEm);
      const saved = await saveB2BProspect({
        ...selectedProspect,
        email: targetEmail,
        cc: draftCc.trim() || undefined,
        assuntoRascunho: draftSubject.trim(),
        corpoRascunho: ensuredBody,
        notasInternas: draftNotes.trim() || undefined,
        status: selectedProspect.status === 'Respondeu' ? 'Respondeu' : 'Enviado',
        enviadoEm: new Date().toISOString(),
        enviadoPor: userProfile.email || userProfile.nome || 'admin',
        transportUsado: channel,
        anexoNome: attachPdfEnabled && pinnedAttachment ? pinnedAttachment.filename : undefined,
        followUpCount: isFollowUp ? (selectedProspect.followUpCount || 0) + 1 : selectedProspect.followUpCount || 0,
      });
      const updated = prospects.map((item) => (item.id === saved.id ? saved : item));
      setProspects(updated);
      setFeedback(
        `Envio via ${TRANSPORT_LABELS[channel]} registrado para ${saved.empresa} (${saved.email}). Avançando para o próximo contato.`,
      );
      selectNextPending(updated, saved.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao registrar envio no histórico.');
    } finally {
      setSendingEmail(false);
    }
  };

  const handleSendProposal = async () => {
    if (!selectedProspect || sendingEmail) return;
    setErrorMsg(null);
    setFeedback(null);

    const targetEmail = normalizeProspectEmail(draftTo);
    if (!isRealBusinessEmail(targetEmail)) {
      setErrorMsg('Informe um e-mail destinatário comercial válido antes de disparar.');
      return;
    }

    const ensuredBody = ensureMandatoryB2BSignature(draftBody);
    setDraftBody(ensuredBody);

    setSendingEmail(true);
    try {
      const isFollowUp = Boolean(selectedProspect.enviadoEm);
      const nextStepOrder = isFollowUp
        ? Math.min(5, (selectedProspect.followUpCount || 0) + 2)
        : 1;
      const result = await sendB2BEmailViaServer({
        to: targetEmail,
        cc: draftCc.trim() || undefined,
        subject: draftSubject.trim(),
        body: ensuredBody,
        attachPinnedPdf: Boolean(attachPdfEnabled && pinnedAttachment),
        prospectId: selectedProspect.id,
        prospectName: selectedProspect.responsavel || 'Equipo Directivo',
        prospectEmpresa: selectedProspect.empresa,
        stepOrder: nextStepOrder,
        stepTitle: STAGE_LABELS[draftStage],
      });

      const saved = await saveB2BProspect({
        ...selectedProspect,
        email: targetEmail,
        cc: draftCc.trim() || undefined,
        assuntoRascunho: draftSubject.trim(),
        corpoRascunho: ensuredBody,
        notasInternas: draftNotes.trim() || undefined,
        status: selectedProspect.status === 'Respondeu' ? 'Respondeu' : 'Enviado',
        enviadoEm: result.sentAt,
        enviadoPor: userProfile.email || userProfile.nome || 'admin',
        transportUsado: result.transport,
        messageId: result.messageId,
        anexoNome: result.attachedFilename || undefined,
        followUpCount: isFollowUp ? (selectedProspect.followUpCount || 0) + 1 : selectedProspect.followUpCount || 0,
        lastTrackingToken: result.trackingToken || selectedProspect.lastTrackingToken,
      });

      const updated = prospects.map((item) => (item.id === saved.id ? saved : item));
      setProspects(updated);
      setFeedback(
        `Proposta enviada automaticamente (${TRANSPORT_LABELS[result.transport]}) para ${saved.empresa} (${saved.email})${
          result.attachedFilename ? ` com anexo ${result.attachedFilename}` : ''
        }. Avançando para o próximo contato.`,
      );
      selectNextPending(updated, saved.id);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha ao enviar proposta B2B.';
      setErrorMsg(msg);
      if (msg.includes('Secrets') || msg.includes('SMTP')) {
        setShowMailSetupGuide(true);
      }
    } finally {
      setSendingEmail(false);
    }
  };

  const handleConvertToPartner = async (prospect: B2BProspect) => {
    if (convertingId) return;
    setErrorMsg(null);
    setFeedback(null);

    const existingPartner = partners.find(
      (p) =>
        !p.deleted &&
        ((p.email && normalizeProspectEmail(p.email) === normalizeProspectEmail(prospect.email)) ||
          p.nome.trim().toLowerCase() === prospect.empresa.trim().toLowerCase()),
    );

    setConvertingId(prospect.id);
    try {
      let partnerId = existingPartner?.id;
      if (!partnerId) {
        partnerId = makeId('par');
        const newPartner = buildPartnerFromB2BProspect(prospect, partnerId);
        await syncPartnerAndPublic(newPartner, true, role);
      }

      const saved = await saveB2BProspect({
        ...prospect,
        status: 'Respondeu',
        partnerIdConvertido: partnerId,
      });
      setProspects((prev) => prev.map((item) => (item.id === saved.id ? saved : item)));
      await Promise.all([onRefresh(), onRefreshPublic()]);
      setFeedback(
        existingPartner
          ? `"${prospect.empresa}" já constava na Rede de Parceiros e foi vinculada ao histórico.`
          : `"${prospect.empresa}" convertida em Parceiro Oficial (Em Análise) na Rede de Parceiros.`,
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Não foi possível converter este lead em Parceiro Oficial.',
      );
    } finally {
      setConvertingId(null);
    }
  };

  const handleDeleteProspect = async (prospect: B2BProspect) => {
    setErrorMsg(null);
    setDeletingId(prospect.id);
    setConfirmBulkDeleteTarget(null);
    try {
      await deleteB2BProspect(prospect.id);
      const nextSelectedId = selectNextProspectAfterRemoval({
        allProspects: prospects,
        visibleQueue: queueFiltered,
        currentSelectedId: selectedId,
        removedIds: [prospect.id],
      });
      const remaining = prospects.filter((p) => p.id !== prospect.id);
      setProspects(remaining);
      setSelectedIds((prev) => prev.filter((id) => id !== prospect.id));
      if (selectedId === prospect.id) {
        lastHydratedIdRef.current = null;
        setSelectedId(nextSelectedId);
      }
      setLastDeletedBatch([prospect]);
      setFeedback(`"${prospect.empresa}" removida da fila de prospecção.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao remover registro.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleBulkDeleteProspects = async (targetIds: string[]) => {
    const { toDelete } = partitionProspectsForDeletion(prospects, targetIds);
    if (toDelete.length === 0) {
      setConfirmBulkDeleteTarget(null);
      return;
    }

    setBulkDeleting(true);
    setErrorMsg(null);
    setConfirmBulkDeleteTarget(null);

    const succeededProspects: B2BProspect[] = [];
    let failedCount = 0;

    try {
      const chunkSize = 8;
      for (let i = 0; i < toDelete.length; i += chunkSize) {
        const chunk = toDelete.slice(i, i + chunkSize);
        const results = await Promise.allSettled(chunk.map((item) => deleteB2BProspect(item.id)));
        results.forEach((res, idx) => {
          if (res.status === 'fulfilled') {
            succeededProspects.push(chunk[idx]);
          } else {
            failedCount += 1;
          }
        });
      }

      if (succeededProspects.length > 0) {
        const removedIds = succeededProspects.map((p) => p.id);
        const removedSet = new Set(removedIds);
        const nextSelectedId = selectNextProspectAfterRemoval({
          allProspects: prospects,
          visibleQueue: queueFiltered,
          currentSelectedId: selectedId,
          removedIds,
        });
        setProspects((prev) => prev.filter((p) => !removedSet.has(p.id)));
        setSelectedIds((prev) => prev.filter((id) => !removedSet.has(id)));
        if (selectedId && removedSet.has(selectedId)) {
          lastHydratedIdRef.current = null;
          setSelectedId(nextSelectedId);
        }
        setLastDeletedBatch(succeededProspects);
        setFeedback(
          `${succeededProspects.length} empresa(s) excluída(s) da prospecção.${
            failedCount > 0 ? ` (${failedCount} falha(s) ignorada(s).)` : ''
          }`,
        );
      } else if (failedCount > 0) {
        setErrorMsg('Não foi possível excluir os registros selecionados. Tente novamente.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao excluir registros em lote.');
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleUndoLastDelete = async () => {
    if (lastDeletedBatch.length === 0 || restoringDeleted) return;
    setRestoringDeleted(true);
    setErrorMsg(null);
    try {
      const restored: B2BProspect[] = [];
      for (const item of lastDeletedBatch) {
        const saved = await saveB2BProspect(item);
        restored.push(saved);
      }
      setProspects((prev) => {
        const existingIds = new Set(prev.map((p) => p.id));
        const fresh = restored.filter((p) => !existingIds.has(p.id));
        return [...fresh, ...prev];
      });
      if (restored[0]) {
        lastHydratedIdRef.current = null;
        setSelectedId(restored[0].id);
      }
      setLastDeletedBatch([]);
      setFeedback(`${restored.length} empresa(s) restaurada(s) na fila com sucesso.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível desfazer a exclusão.');
    } finally {
      setRestoringDeleted(false);
    }
  };

  const handleExportCsv = () => {
    const selectedInView =
      selectedIds.length > 0
        ? historyFiltered.filter((item) => selectedIds.includes(item.id))
        : [];
    const targetList = selectedInView.length > 0 ? selectedInView : historyFiltered;
    if (targetList.length === 0) return;
    const csv = buildB2BHistoryCsv(targetList);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prospeccao-b2b-dm-integra-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    setFeedback(`Exportados ${targetList.length} registro(s) em CSV.`);
  };

  const handleExportExecutivePdf = () => {
    const selectedInView =
      selectedIds.length > 0
        ? historyFiltered.filter((item) => selectedIds.includes(item.id))
        : [];
    const targetList = selectedInView.length > 0 ? selectedInView : historyFiltered;
    if (targetList.length === 0) return;
    setExportingPdf(true);
    setErrorMsg(null);
    try {
      const res = downloadB2BProspectionExecutivePdf({
        prospects: targetList,
        engagementMap,
        criteria: historyCriteria,
        generatedBy: userProfile.nome || userProfile.email || 'Admin D&M Integra Chile',
        selectionOnly: selectedInView.length > 0,
      });
      setFeedback(
        `PDF Executivo gerado com sucesso (${res.filename} · ${res.count} empresa(s) em ${res.totalPages} página(s)).`,
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Não foi possível gerar o PDF executivo da listagem B2B.',
      );
    } finally {
      setExportingPdf(false);
    }
  };

  const selectedProspectObjects = useMemo(() => {
    const idSet = new Set(selectedIds);
    return prospects.filter((p) => idSet.has(p.id));
  }, [prospects, selectedIds]);

  const batchPrepareTargets = useMemo(() => {
    if (selectedProspectObjects.length > 0) return selectedProspectObjects;
    return prospects.filter((p) => p.status === 'Pendente');
  }, [selectedProspectObjects, prospects]);

  const batchSendTargets = useMemo(() => {
    if (selectedProspectObjects.length > 0) return selectedProspectObjects;
    return prospects.filter((p) => p.status === 'Rascunho Pronto' || p.status === 'Pendente');
  }, [selectedProspectObjects, prospects]);

  if (role !== 'admin') {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-8 text-center text-sm text-slate-600 dark:text-slate-300">
        Acesso restrito a Administradores.
      </div>
    );
  }

  return (
    <div className="space-y-4" data-testid="b2b-prospection-workspace">
      {/* Executive Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Prospecção B2B
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Chile · Curadoria verificada · Automação de campanhas, cadência de follow-up e exportação de e-mails
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          <button
            type="button"
            disabled={counts.total === 0}
            onClick={() => openEmailExport(selectedIds.length > 0 ? 'selecionados' : 'todos')}
            data-testid="b2b-open-email-export-btn"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#142338] whitespace-nowrap transition-colors disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5 shrink-0 text-[#8C6D14] dark:text-[#E5C77B]" />
            Exportar E-mails
            <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
              ({selectedIds.length > 0 ? selectedIds.length : counts.total})
            </span>
          </button>

          {/* Sub-view Switcher */}
          <div className="flex items-center gap-1 p-1 rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422]">
            <button
              type="button"
              data-testid="b2b-tab-fila"
              onClick={() => setActiveView('fila')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                activeView === 'fila'
                  ? 'bg-[#0B1F33] text-white dark:bg-[#C9A86A] dark:text-[#070E1C]'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#142338]'
              }`}
            >
              <Send className="w-3.5 h-3.5 shrink-0" />
              Fila &amp; Estúdio
              <span className="font-mono tabular-nums opacity-85">({funnelStats.naFila})</span>
            </button>
            <button
              type="button"
              data-testid="b2b-tab-cadencia"
              onClick={() => setActiveView('cadencia')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                activeView === 'cadencia'
                  ? 'bg-[#0B1F33] text-white dark:bg-[#C9A86A] dark:text-[#070E1C]'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#142338]'
              }`}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              Cadência &amp; Abertura
              <span className="font-mono tabular-nums opacity-85">({funnelStats.followUpDueCount})</span>
            </button>
            <button
              type="button"
              data-testid="b2b-tab-historico"
              onClick={() => setActiveView('historico')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                activeView === 'historico'
                  ? 'bg-[#0B1F33] text-white dark:bg-[#C9A86A] dark:text-[#070E1C]'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#142338]'
              }`}
            >
              <History className="w-3.5 h-3.5 shrink-0" />
              Base &amp; Histórico
              <span className="font-mono tabular-nums opacity-85">({counts.total})</span>
            </button>
          </div>
        </div>
      </div>

      {/* Compact Executive Funnel KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] px-4 py-3">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Na Fila para Envio</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">
              {funnelStats.naFila}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {funnelStats.corporateCount} domínios próprios
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setActiveView('cadencia')}
          className="text-left rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] hover:border-[#C9A86A]/70 px-4 py-3 transition-colors"
        >
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Follow-ups Vencidos ({followUpAfterDays}d+)
          </p>
          <div className="flex items-baseline justify-between mt-1">
            <span
              className={`text-xl font-bold tabular-nums ${
                funnelStats.followUpDueCount > 0
                  ? 'text-amber-700 dark:text-amber-300'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {funnelStats.followUpDueCount}
            </span>
            <span className="text-[11px] font-medium text-[#0B1F33] dark:text-[#E5C77B]">
              Abrir cadência →
            </span>
          </div>
        </button>

        <div className="rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] px-4 py-3">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Enviadas &amp; Retorno</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {funnelStats.enviadosTotal}
            </span>
            <span className="text-[11px] text-violet-700 dark:text-violet-300 tabular-nums">
              {counts.Respondeu} resp. ({funnelStats.responseRate}%)
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] px-4 py-3">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Parceiros Oficiais</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-[#8C6D14] dark:text-[#E5C77B] tabular-nums">
              {counts.convertidos}
            </span>
            {onOpenPartners && (
              <button
                type="button"
                onClick={onOpenPartners}
                className="text-[11px] font-semibold text-[#0B1F33] dark:text-[#E5C77B] hover:underline"
              >
                Abrir rede →
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Live Automation Progress Bar */}
      {batchProgress && (
        <div className="rounded-xl border border-[#C9A86A]/60 bg-amber-50/70 dark:bg-[#131F35] px-4 py-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Loader2 className="w-4 h-4 animate-spin text-[#8C6D14] dark:text-[#E5C77B] shrink-0" />
              <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {batchProgress.label}
              </span>
              <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                {batchProgress.current}/{batchProgress.total}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                stopBatchRef.current = true;
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-red-300 dark:border-red-800 bg-white dark:bg-[#0D1422] text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 whitespace-nowrap"
            >
              <Square className="w-3 h-3 fill-current" />
              Parar automação
            </button>
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-[#1E2E47] overflow-hidden">
            <div
              className="h-full bg-[#0B1F33] dark:bg-[#C9A86A] transition-all duration-200"
              style={{
                width: `${batchProgress.total > 0 ? Math.min(100, Math.round((batchProgress.current / batchProgress.total) * 100)) : 0}%`,
              }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
            <span>{batchProgress.detail}</span>
            <span className="font-mono tabular-nums">
              {batchProgress.succeeded} concluído(s){batchProgress.failed > 0 ? ` · ${batchProgress.failed} falha(s)` : ''}
            </span>
          </div>
        </div>
      )}

      {/* Feedback & Errors */}
      {feedback && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/35 px-4 py-3 text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            {feedback}
          </span>
          <div className="flex items-center gap-2.5 shrink-0">
            {lastDeletedBatch.length > 0 && (
              <button
                type="button"
                disabled={restoringDeleted}
                onClick={() => void handleUndoLastDelete()}
                data-testid="b2b-undo-delete-btn"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-[#0D1422] text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100/60 dark:hover:bg-emerald-950/60 disabled:opacity-50 whitespace-nowrap"
              >
                {restoringDeleted ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <RotateCcw className="w-3 h-3" />
                )}
                Desfazer ({lastDeletedBatch.length})
              </button>
            )}
            {onOpenPartners && feedback.includes('Parceiro') && (
              <button
                type="button"
                onClick={onOpenPartners}
                className="underline font-semibold hover:opacity-80"
              >
                Ver em Parceiros
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setFeedback(null);
                setLastDeletedBatch([]);
              }}
              aria-label="Fechar aviso"
              className="opacity-70 hover:opacity-100"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/35 px-4 py-3 text-xs text-red-800 dark:text-red-300 flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {errorMsg}
          </span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            aria-label="Fechar erro"
            className="opacity-70 hover:opacity-100"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Institutional PDF + Mail Transport Bar */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] overflow-hidden">
        <div className="px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Paperclip className="w-4 h-4 text-[#8C6D14] dark:text-[#E5C77B] shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap text-xs">
                <span className="font-semibold text-slate-900 dark:text-white">
                  Anexo Institucional &amp; Canal de Disparo
                </span>
                <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                {pinnedAttachment ? (
                  <span
                    data-testid="b2b-pinned-pdf-badge"
                    className="inline-flex items-center gap-1.5 font-medium text-[#7A5D10] dark:text-[#E5C77B] truncate max-w-xs sm:max-w-md"
                  >
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{pinnedAttachment.filename}</span>
                    <span className="font-mono text-[11px] opacity-75 shrink-0 tabular-nums">
                      ({formatFileSize(pinnedAttachment.sizeBytes)})
                    </span>
                  </span>
                ) : (
                  <span className="text-slate-500 dark:text-slate-400">
                    Nenhum PDF fixado — envie sua apresentação B2B (.pdf)
                  </span>
                )}
              </div>
              <div className="mt-0.5">
                <span
                  data-testid="b2b-mail-status-label"
                  className={`text-[11px] font-medium ${
                    mailStatus?.ready
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {mailStatus?.ready
                    ? `${mailStatus.hint} Remetente: ${mailStatus.fromLabel}`
                    : 'Envio via Gmail Web pronto agora (1 clique) · Envio automático pelo servidor opcional'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center flex-wrap gap-2 shrink-0">
            <input
              ref={pdfInputRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => void handleUploadPinnedPdf(e.target.files?.[0])}
            />
            <button
              type="button"
              disabled={uploadingPdf}
              onClick={() => pdfInputRef.current?.click()}
              data-testid="b2b-upload-pdf-btn"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-slate-50 dark:bg-[#111C30] text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#172640] whitespace-nowrap disabled:opacity-50"
            >
              {uploadingPdf ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              {pinnedAttachment ? 'Trocar PDF' : 'Fixar PDF'}
            </button>
            {pinnedAttachment && (
              <>
                <button
                  type="button"
                  onClick={() => void handleDownloadPinnedPdf()}
                  title="Baixar PDF institucional"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#24344F] text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#152238] whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Baixar PDF
                </button>
                <button
                  type="button"
                  onClick={() => void handleRemovePinnedPdf()}
                  title="Remover PDF fixo"
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-[#24344F] text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}

            {mailStatus?.ready ? (
              <button
                type="button"
                disabled={testingMail}
                onClick={() => void handleTestMailTransport()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/35 text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 whitespace-nowrap disabled:opacity-50"
              >
                {testingMail ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mail className="w-3.5 h-3.5" />}
                Testar Envio
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={loadingList}
                  onClick={() => void loadWorkspace()}
                  title="Reverificar conexão SMTP e anexo no servidor"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#24344F] text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#152238] whitespace-nowrap disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
                  Reverificar
                </button>
                <button
                  type="button"
                  data-testid="b2b-toggle-mail-guide"
                  onClick={() => setShowMailSetupGuide((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#C9A86A]/50 bg-[#C9A86A]/10 text-xs font-semibold text-[#7A5D10] dark:text-[#E5C77B] hover:bg-[#C9A86A]/20 whitespace-nowrap"
                >
                  <Info className="w-3.5 h-3.5" />
                  Ativar disparo automático
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showMailSetupGuide ? 'rotate-180' : ''}`} />
                </button>
              </>
            )}
          </div>
        </div>

        {showMailSetupGuide && !mailStatus?.ready && (
          <div className="px-4 pb-4 pt-3 border-t border-slate-100 dark:border-[#1A2A42] bg-slate-50/70 dark:bg-[#09111F] text-xs space-y-2.5">
            <p className="text-slate-700 dark:text-slate-200 font-medium">
              Para disparar automaticamente em cadência com o PDF anexado, configure <strong>uma</strong> das opções gratuitas abaixo em <strong>Settings &gt; Secrets</strong>:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              <div className="rounded-lg border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-3 space-y-1">
                <p className="font-semibold text-slate-900 dark:text-white">
                  1. Gmail Direto (Grátis · até 500/dia)
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  Gere uma Senha de App (16 dígitos) em Conta Google &gt; Segurança &gt; Senhas de app e salve estes 2 segredos em <strong>Settings &gt; Secrets</strong> (pode colar com ou sem espaços):
                </p>
                <p className="font-mono text-[11px] text-[#0B1F33] dark:text-[#E5C77B]">
                  GMAIL_USER · GMAIL_APP_PASSWORD
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-3 space-y-1">
                <p className="font-semibold text-slate-900 dark:text-white">
                  2. Brevo API (Grátis · 300/dia)
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  Crie conta gratuita em brevo.com e defina:
                </p>
                <p className="font-mono text-[11px] text-[#0B1F33] dark:text-[#E5C77B]">
                  BREVO_API_KEY · BREVO_FROM
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-3 space-y-1">
                <p className="font-semibold text-slate-900 dark:text-white">
                  3. Resend API (Grátis · 100/dia)
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  Crie conta em resend.com com domínio verificado e defina:
                </p>
                <p className="font-mono text-[11px] text-[#0B1F33] dark:text-[#E5C77B]">
                  RESEND_API_KEY · RESEND_FROM
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Smart Lead Finder + Campaign Playbooks */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Buscador Inteligente &amp; Campanhas Automáticas no Chile
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {engineStatus?.activeSearchLabel ||
                'Motor Chile Multi-Fonte (Amarillas.cl API + Sites Oficiais + OpenStreetMap)'}{' '}
              · Trava anti-duplicidade ({counts.total} registrados)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="b2b-toggle-campaigns-btn"
              onClick={() => setShowPlaybooks((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#C9A86A]/50 bg-[#C9A86A]/10 text-xs font-semibold text-[#7A5D10] dark:text-[#E5C77B] hover:bg-[#C9A86A]/20 whitespace-nowrap"
            >
              <Zap className="w-3.5 h-3.5" />
              {showPlaybooks ? 'Ocultar campanhas' : 'Campanhas automáticas (1 clique)'}
            </button>
            <button
              type="button"
              data-testid="b2b-toggle-manual-btn"
              onClick={() => setShowManualForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#243652] text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#142338] whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              {showManualForm ? 'Fechar importação' : 'Adicionar / Importar lista'}
            </button>
          </div>
        </div>

        <form onSubmit={handleSearchLeads} className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-4 space-y-1">
              <label
                htmlFor="b2b-regiao"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Região / Cidade alvo no Chile
              </label>
              <input
                id="b2b-regiao"
                list="b2b-chile-regions"
                value={regiao}
                onChange={(e) => setRegiao(e.target.value)}
                placeholder="Ex.: Santiago, Viña del Mar, Concepción, Puerto Varas..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#C9A86A]"
              />
              <datalist id="b2b-chile-regions">
                {CHILE_REGION_PRESETS.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </div>

            <div className="md:col-span-4 space-y-1">
              <label
                htmlFor="b2b-nicho"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Nicho / Rubro
              </label>
              <input
                id="b2b-nicho"
                list="b2b-chile-niches"
                value={nicho}
                onChange={(e) => setNicho(e.target.value)}
                placeholder="Ex.: Corredoras de Propiedades, Contabilidad, RR.HH...."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#C9A86A]"
              />
              <datalist id="b2b-chile-niches">
                {CHILE_NICHE_PRESETS.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </div>

            <div className="md:col-span-2 space-y-1">
              <label
                htmlFor="b2b-quantidade"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Empresas por lote
              </label>
              <select
                id="b2b-quantidade"
                value={quantidade}
                onChange={(e) => setQuantidade(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-[#C9A86A]"
              >
                {[5, 8, 10, 15, 20, 25].map((qty) => (
                  <option key={qty} value={qty}>
                    {qty} empresas
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={searching || isBatchBusy}
                data-testid="b2b-search-submit-btn"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#0B1F33] text-white hover:bg-[#132E4A] dark:bg-[#C9A86A] dark:text-[#070E1C] dark:hover:bg-[#D9BA7D] whitespace-nowrap transition-colors disabled:opacity-50"
              >
                {searching ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Pesquisando...
                  </>
                ) : (
                  <>
                    <Search className="w-3.5 h-3.5" />
                    {currentPageOffset > 0 ? 'Buscar Mais' : 'Buscar Lote'}
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Search Quality & Depth Refinement Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={searchMode === 'deep'}
                  onChange={(e) => setSearchMode(e.target.checked ? 'deep' : 'fast')}
                  data-testid="b2b-search-deep-toggle"
                  className="rounded border-slate-300 dark:border-[#2C3F5E] text-[#0B1F33] focus:ring-[#C9A86A]"
                />
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  Busca profunda (múltiplas páginas + sites oficiais .cl)
                </span>
              </label>

              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={corporateOnly}
                  onChange={(e) => setCorporateOnly(e.target.checked)}
                  data-testid="b2b-search-corporate-toggle"
                  className="rounded border-slate-300 dark:border-[#2C3F5E] text-[#0B1F33] focus:ring-[#C9A86A]"
                />
                <span>Somente domínios corporativos próprios (sem Gmail/Hotmail)</span>
              </label>
            </div>

            {currentPageOffset > 0 && (
              <div className="flex items-center gap-2 text-[11px]">
                <span className="font-mono text-slate-500 dark:text-slate-400">
                  Próxima varredura: pág. {currentPageOffset + 1}+
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setPageOffsetByQuery((prev) => {
                      const next = { ...prev };
                      delete next[currentQueryKey];
                      return next;
                    })
                  }
                  className="font-semibold text-[#0B1F33] dark:text-[#E5C77B] hover:underline"
                >
                  Reiniciar paginação
                </button>
              </div>
            )}
          </div>
        </form>

        {/* Automated Multi-Niche Playbooks + Custom Multi-Region Campaign Builder */}
        {showPlaybooks && (
          <div
            data-testid="b2b-campaigns-drawer"
            className="pt-3 border-t border-slate-100 dark:border-[#1B2B44] space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="b2b-campaigns-tab-playbooks"
                  onClick={() => setCampaignDrawerMode('playbooks')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    campaignDrawerMode === 'playbooks'
                      ? 'bg-[#0B1F33] text-white dark:bg-[#C9A86A] dark:text-[#070E1C]'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#142338]'
                  }`}
                >
                  Roteiros Prontos ({B2B_CAMPAIGN_PLAYBOOKS.length})
                </button>
                <button
                  type="button"
                  data-testid="b2b-campaigns-tab-custom"
                  onClick={() => setCampaignDrawerMode('custom')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    campaignDrawerMode === 'custom'
                      ? 'bg-[#0B1F33] text-white dark:bg-[#C9A86A] dark:text-[#070E1C]'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#142338]'
                  }`}
                >
                  Montar Campanha Personalizada (Multi-Região × Nicho)
                </button>
              </div>

              <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={campaignAutoDrafts}
                  onChange={(e) => setCampaignAutoDrafts(e.target.checked)}
                  className="rounded border-slate-300 dark:border-[#2C3F5E] text-[#0B1F33] focus:ring-[#C9A86A]"
                />
                <span>Personalizar rascunhos em espanhol automaticamente ao concluir</span>
              </label>
            </div>

            {campaignDrawerMode === 'playbooks' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {B2B_CAMPAIGN_PLAYBOOKS.map((pb) => {
                  const maxLeads = pb.etapas.reduce((acc, s) => acc + s.quantidade, 0);
                  return (
                    <div
                      key={pb.id}
                      className="rounded-lg border border-slate-200 dark:border-[#243652] bg-slate-50/70 dark:bg-[#09111F] p-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {pb.titulo}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {pb.resumo} · {pb.etapas.length} etapas · até {maxLeads} empresas
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={searching || isBatchBusy}
                        onClick={() =>
                          void handleRunCampaignPlaybook(pb, {
                            autoPrepareDrafts: campaignAutoDrafts,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1F33] text-white dark:bg-[#C9A86A] dark:text-[#070E1C] text-xs font-semibold hover:opacity-90 whitespace-nowrap shrink-0 disabled:opacity-40"
                      >
                        <Play className="w-3 h-3" />
                        Executar
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div
                data-testid="b2b-custom-campaign-builder"
                className="rounded-lg border border-slate-200 dark:border-[#243652] bg-slate-50/70 dark:bg-[#09111F] p-3.5 space-y-3"
              >
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        1. Selecione as regiões no Chile ({customCampaignRegions.length})
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setCustomCampaignRegions(
                            customCampaignRegions.length >= 4
                              ? [CHILE_REGION_PRESETS[2]]
                              : [...CHILE_REGION_PRESETS.slice(0, 6)],
                          )
                        }
                        className="text-[11px] font-semibold text-[#0B1F33] dark:text-[#E5C77B] hover:underline"
                      >
                        {customCampaignRegions.length >= 4 ? 'Limpar seleção' : 'Top 6 regiões'}
                      </button>
                    </div>
                    <div className="max-h-36 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 pr-1">
                      {CHILE_REGION_PRESETS.filter((r) => !r.startsWith('Todo o Chile')).map((item) => {
                        const checked = customCampaignRegions.includes(item);
                        return (
                          <label
                            key={item}
                            className={`flex items-start gap-1.5 px-2 py-1.5 rounded-md border text-[11px] cursor-pointer transition-colors ${
                              checked
                                ? 'border-[#C9A86A] bg-[#C9A86A]/10 text-slate-900 dark:text-white font-medium'
                                : 'border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleCustomCampaignRegion(item)}
                              className="mt-0.5 rounded border-slate-300 text-[#0B1F33]"
                            />
                            <span className="leading-tight">{item}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        2. Selecione os nichos alvo ({customCampaignNiches.length})
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setCustomCampaignNiches(
                            customCampaignNiches.length >= 4
                              ? [CHILE_NICHE_PRESETS[0]]
                              : [...CHILE_NICHE_PRESETS.slice(0, 4)],
                          )
                        }
                        className="text-[11px] font-semibold text-[#0B1F33] dark:text-[#E5C77B] hover:underline"
                      >
                        {customCampaignNiches.length >= 4 ? 'Limpar seleção' : 'Top 4 nichos'}
                      </button>
                    </div>
                    <div className="max-h-36 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 pr-1">
                      {CHILE_NICHE_PRESETS.map((item) => {
                        const checked = customCampaignNiches.includes(item);
                        return (
                          <label
                            key={item}
                            className={`flex items-start gap-1.5 px-2 py-1.5 rounded-md border text-[11px] cursor-pointer transition-colors ${
                              checked
                                ? 'border-[#C9A86A] bg-[#C9A86A]/10 text-slate-900 dark:text-white font-medium'
                                : 'border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleCustomCampaignNiche(item)}
                              className="mt-0.5 rounded border-slate-300 text-[#0B1F33]"
                            />
                            <span className="leading-tight">{item}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-[#1E2E47]">
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300">
                      <span>Empresas por etapa:</span>
                      <select
                        value={customCampaignPerStep}
                        onChange={(e) => setCustomCampaignPerStep(Number(e.target.value))}
                        className="px-2 py-1 rounded-md border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs tabular-nums"
                      >
                        {[5, 8, 10, 15, 20].map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </label>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      Plano gerado: <strong>{customCampaignPreview.etapas.length}</strong> etapa(s)
                      (máx. 12) · até{' '}
                      <strong>
                        {customCampaignPreview.etapas.length * customCampaignPerStep}
                      </strong>{' '}
                      empresas
                    </span>
                  </div>

                  <button
                    type="button"
                    data-testid="b2b-run-custom-campaign-btn"
                    disabled={
                      searching ||
                      isBatchBusy ||
                      customCampaignPreview.etapas.length === 0
                    }
                    onClick={() =>
                      void handleRunCampaignPlaybook(customCampaignPreview, {
                        autoPrepareDrafts: campaignAutoDrafts,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0B1F33] text-white dark:bg-[#C9A86A] dark:text-[#070E1C] text-xs font-semibold hover:opacity-90 whitespace-nowrap disabled:opacity-40"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Executar Campanha Personalizada
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Last Search Summary */}
        {lastSearchSummary && (
          <div className="pt-2.5 border-t border-slate-100 dark:border-[#1B2B44] space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 tabular-nums">
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                  +{lastSearchSummary.added} nova(s) na fila
                </span>
                {lastSearchSummary.searchStats && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      {lastSearchSummary.searchStats.corporateCount} domínio(s) próprio(s)
                    </span>
                    {lastSearchSummary.searchStats.websitesEnriched > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          {lastSearchSummary.searchStats.websitesEnriched} site(s) oficial(is) verificado(s)
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>
                      {lastSearchSummary.searchStats.scannedCount} empresa(s) analisada(s)
                    </span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>{lastSearchSummary.discardedDuplicates} duplicada(s)</span>
              </div>
              <div className="flex items-center gap-3">
                {lastSearchSummary.regiao && lastSearchSummary.nicho && !isBatchBusy && (
                  <button
                    type="button"
                    disabled={searching}
                    onClick={() => void runSingleLotSearch()}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B1F33] dark:text-[#E5C77B] hover:underline whitespace-nowrap disabled:opacity-40"
                  >
                    Buscar mais deste nicho
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
                {lastSearchSummary.sources.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowSources((v) => !v)}
                    className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:underline whitespace-nowrap"
                  >
                    {showSources
                      ? 'Ocultar fontes'
                      : `Ver ${lastSearchSummary.sources.length} fonte(s)`}
                  </button>
                )}
              </div>
            </div>
            {lastSearchSummary.fallbackNotice && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {lastSearchSummary.fallbackNotice}
              </p>
            )}
          </div>
        )}

        {showSources && lastSearchSummary && lastSearchSummary.sources.length > 0 && (
          <div className="flex flex-wrap gap-3 pt-1 text-[11px]">
            {lastSearchSummary.sources.map((src) => (
              <a
                key={src.url}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-300 hover:text-[#0B1F33] dark:hover:text-[#E5C77B] hover:underline"
              >
                <Globe className="w-3 h-3 text-[#B48A3E] shrink-0" />
                <span className="max-w-[220px] truncate">{src.title}</span>
                <ExternalLink className="w-2.5 h-2.5 opacity-60 shrink-0" />
              </a>
            ))}
          </div>
        )}
      </div>

      {/* Manual Single Lead & Bulk CSV/Paste Import Drawer */}
      {showManualForm && (
        <div
          data-testid="b2b-manual-lead-form"
          className="rounded-xl border border-[#C9A86A]/45 bg-amber-50/40 dark:bg-[#111B2E] p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAddDrawerMode('single')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  addDrawerMode === 'single'
                    ? 'bg-[#0B1F33] text-white dark:bg-[#C9A86A] dark:text-[#070E1C]'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-[#182842]'
                }`}
              >
                Adicionar 1 empresa
              </button>
              <button
                type="button"
                data-testid="b2b-bulk-mode-tab"
                onClick={() => setAddDrawerMode('bulk')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  addDrawerMode === 'bulk'
                    ? 'bg-[#0B1F33] text-white dark:bg-[#C9A86A] dark:text-[#070E1C]'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-[#182842]'
                }`}
              >
                Importar lista / CSV em lote
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowManualForm(false)}
              className="text-slate-500 hover:text-slate-700 dark:text-slate-400"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {addDrawerMode === 'single' ? (
            <form onSubmit={handleAddManualLead} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <input
                  required
                  value={manualDraft.empresa}
                  onChange={(e) => setManualDraft((d) => ({ ...d, empresa: e.target.value }))}
                  placeholder="Nome da empresa / corretora *"
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs"
                />
                <input
                  value={manualDraft.responsavel}
                  onChange={(e) => setManualDraft((d) => ({ ...d, responsavel: e.target.value }))}
                  placeholder="Responsável ou equipe"
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs"
                />
                <input
                  required
                  type="email"
                  value={manualDraft.email}
                  onChange={(e) => setManualDraft((d) => ({ ...d, email: e.target.value }))}
                  placeholder="E-mail comercial verificado *"
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs"
                />
                <input
                  value={manualDraft.regiao}
                  onChange={(e) => setManualDraft((d) => ({ ...d, regiao: e.target.value }))}
                  placeholder="Cidade / Região no Chile"
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs"
                />
                <input
                  value={manualDraft.nicho}
                  onChange={(e) => setManualDraft((d) => ({ ...d, nicho: e.target.value }))}
                  placeholder="Nicho / Rubro"
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs"
                />
                <input
                  value={manualDraft.siteOuRede}
                  onChange={(e) => setManualDraft((d) => ({ ...d, siteOuRede: e.target.value }))}
                  placeholder="Site ou rede social verificada (https://...)"
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowManualForm(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingManual}
                  data-testid="b2b-manual-lead-save-btn"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0B1F33] text-white dark:bg-[#C9A86A] dark:text-[#070E1C] text-xs font-semibold disabled:opacity-50"
                >
                  {savingManual ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                  Adicionar à Fila
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleBulkImport} className="space-y-2.5">
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                Cole uma empresa por linha no formato <span className="font-mono">Empresa; email@empresa.cl; Cidade; Nicho; https://site.cl</span> (ou apenas os e-mails). A trava anti-duplicidade remove contatos já abordados automaticamente.
              </p>
              <textarea
                rows={5}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder={'Andes Propiedades; contacto@andespropiedades.cl; Pucón; Corredoras de Propiedades; https://andespropiedades.cl\nSur Contabilidad; info@surcontabilidad.cl; Puerto Varas; Contabilidad'}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs font-mono text-slate-900 dark:text-slate-100"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowManualForm(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingManual}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0B1F33] text-white dark:bg-[#C9A86A] dark:text-[#070E1C] text-xs font-semibold disabled:opacity-50"
                >
                  {savingManual ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileSpreadsheet className="w-3.5 h-3.5" />}
                  Importar para a Fila
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Automation Action Strip (Batch Draft Preparation & Cadenced Dispatch) */}
      {counts.total > 0 && activeView === 'fila' && (
        <div className="rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
            <span className="font-semibold">Automação da Fila</span>
            <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
            <span className="text-slate-500 dark:text-slate-400 tabular-nums">
              {selectedIds.length > 0
                ? `${selectedIds.length} empresa(s) selecionada(s)`
                : `${batchPrepareTargets.length} pendente(s) · ${batchSendTargets.length} pronto(s) na fila`}
            </span>
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="text-[11px] font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white underline"
              >
                Limpar seleção
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isBatchBusy || batchPrepareTargets.length === 0}
              onClick={() => void handleBatchPrepareDrafts(batchPrepareTargets)}
              data-testid="b2b-auto-prepare-btn"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#C9A86A]/60 bg-[#C9A86A]/10 text-xs font-semibold text-[#7A5D10] dark:text-[#E5C77B] hover:bg-[#C9A86A]/20 whitespace-nowrap disabled:opacity-40"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              Preparar Rascunhos em Lote ({batchPrepareTargets.length})
            </button>

            {mailStatus?.ready && (
              <div className="inline-flex items-center gap-1.5">
                <select
                  aria-label="Intervalo anti-spam entre envios"
                  value={autoSendDelaySec}
                  onChange={(e) => setAutoSendDelaySec(Number(e.target.value))}
                  className="px-2 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-[11px] text-slate-700 dark:text-slate-200 tabular-nums"
                >
                  <option value={6}>Intervalo 6s</option>
                  <option value={8}>Intervalo 8s</option>
                  <option value={12}>Intervalo 12s</option>
                  <option value={20}>Intervalo 20s</option>
                </select>
                <button
                  type="button"
                  disabled={isBatchBusy || batchSendTargets.length === 0}
                  onClick={() => void handleBatchAutoSend(batchSendTargets)}
                  data-testid="b2b-auto-send-btn"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1F33] text-white dark:bg-[#C9A86A] dark:text-[#070E1C] text-xs font-semibold hover:opacity-90 whitespace-nowrap disabled:opacity-40"
                >
                  <Play className="w-3.5 h-3.5 shrink-0" />
                  Disparar Lote ({batchSendTargets.length})
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => openEmailExport(selectedIds.length > 0 ? 'selecionados' : 'fila')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#142338] whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              Exportar E-mails {selectedIds.length > 0 ? `(${selectedIds.length})` : 'da Fila'}
            </button>

            {selectedIds.length > 0 &&
              (confirmBulkDeleteTarget === 'selected' ? (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={bulkDeleting}
                    onClick={() => void handleBulkDeleteProspects(selectedIds)}
                    data-testid="b2b-confirm-bulk-delete-btn"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 whitespace-nowrap disabled:opacity-50"
                  >
                    {bulkDeleting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5 shrink-0" />
                    )}
                    Confirmar exclusão ({selectedIds.length})
                  </button>
                  <button
                    type="button"
                    disabled={bulkDeleting}
                    onClick={() => setConfirmBulkDeleteTarget(null)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#142338] whitespace-nowrap"
                  >
                    Cancelar
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isBatchBusy || bulkDeleting}
                  onClick={() => setConfirmBulkDeleteTarget('selected')}
                  data-testid="b2b-bulk-delete-selected-btn"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-100/80 dark:hover:bg-red-950/60 whitespace-nowrap disabled:opacity-40"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  Excluir selecionados ({selectedIds.length})
                </button>
              ))}
          </div>
        </div>
      )}

      {/* SUB-VIEW 1: SEQUENTIAL DISPATCH QUEUE + SMART REVIEW STUDIO */}
      {activeView === 'fila' && (
        <div className="grid grid-cols-1 xl:grid-cols-[360px_minmax(0,1fr)] gap-4 items-start">
          {/* Left Side Queue */}
          <div className="rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] overflow-hidden">
            <div className="p-3.5 border-b border-slate-200 dark:border-[#1E2E47] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    data-testid="b2b-queue-select-all"
                    aria-label="Selecionar todas as empresas visíveis na fila"
                    disabled={queueFiltered.length === 0}
                    checked={
                      queueFiltered.length > 0 &&
                      queueFiltered.every((item) => selectedIds.includes(item.id))
                    }
                    onChange={(e) => {
                      const visibleIds = queueFiltered.map((item) => item.id);
                      if (e.target.checked) {
                        setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
                      } else {
                        const visibleSet = new Set(visibleIds);
                        setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)));
                      }
                    }}
                    className="rounded border-slate-300 text-[#0B1F33] focus:ring-[#C9A86A]"
                  />
                  <span className="text-xs font-semibold text-slate-900 dark:text-white tabular-nums">
                    Fila do Lote ({queueFiltered.length})
                  </span>
                </label>
                <button
                  type="button"
                  onClick={() => selectNextPending(prospects, selectedId || undefined)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B1F33] dark:text-[#E5C77B] hover:underline whitespace-nowrap"
                >
                  Próximo pendente
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Quick search + intelligent sort */}
              <div className="flex items-center gap-2">
                <div className="relative flex-1 min-w-0">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    value={queueSearch}
                    onChange={(e) => setQueueSearch(e.target.value)}
                    placeholder="Filtrar fila..."
                    className="w-full pl-8 pr-7 py-1.5 rounded-lg border border-slate-200 dark:border-[#243652] bg-slate-50 dark:bg-[#08101D] text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#C9A86A]"
                  />
                  {queueSearch && (
                    <button
                      type="button"
                      onClick={() => setQueueSearch('')}
                      aria-label="Limpar filtro da fila"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
                <select
                  aria-label="Ordenação da fila"
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as B2BSortMode)}
                  className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-[#243652] bg-slate-50 dark:bg-[#08101D] text-[11px] text-slate-700 dark:text-slate-200"
                >
                  <option value="inteligente">Prioridade IA</option>
                  <option value="followup">Follow-up</option>
                  <option value="recentes">Recentes</option>
                  <option value="empresa_az">A–Z</option>
                </select>
              </div>

              <div className="flex flex-wrap gap-1">
                {(
                  [
                    { id: 'Todos', label: 'Todos', count: counts.total },
                    { id: 'Pendente', label: 'Pendente', count: counts.Pendente },
                    { id: 'Rascunho Pronto', label: 'Rascunho', count: counts['Rascunho Pronto'] },
                    { id: 'Enviado', label: 'Enviado', count: counts.Enviado },
                    { id: 'Respondeu', label: 'Respondeu', count: counts.Respondeu },
                    { id: 'Pulado', label: 'Pulado', count: counts.Pulado },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setQueueFilter(item.id)}
                    className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors tabular-nums whitespace-nowrap ${
                      queueFilter === item.id
                        ? 'bg-[#0B1F33] text-white dark:bg-[#C9A86A] dark:text-[#070E1C]'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-[#132036] dark:text-slate-300 dark:hover:bg-[#1B2C47]'
                    }`}
                  >
                    {item.label} ({item.count})
                  </button>
                ))}
              </div>
            </div>

            <div className="max-h-[650px] overflow-y-auto divide-y divide-slate-100 dark:divide-[#18263D]">
              {loadingList ? (
                <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400 flex flex-col items-center gap-2">
                  <Loader2 className="w-5 h-5 animate-spin text-[#C9A86A]" />
                  Carregando fila de prospecção...
                </div>
              ) : queueFiltered.length === 0 ? (
                <div className="p-6 text-center space-y-2">
                  <Building2 className="w-7 h-7 mx-auto text-slate-400" />
                  <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Nenhum contato nesta visualização
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Use o buscador ou rode uma campanha pronta acima para descobrir empresas reais no Chile.
                  </p>
                </div>
              ) : (
                queueFiltered.map((item) => {
                  const active = item.id === selectedId;
                  const checked = selectedIds.includes(item.id);
                  const intel = intelligenceMap.get(item.id);
                  const isDeletingRow = deletingId === item.id;
                  return (
                    <div
                      key={item.id}
                      data-testid={`b2b-queue-row-${item.id}`}
                      className={`group flex items-start gap-2 px-3 py-3 transition-colors ${
                        active
                          ? 'bg-amber-50/60 dark:bg-[#142238]'
                          : 'hover:bg-slate-50 dark:hover:bg-[#101B2E]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSelectId(item.id)}
                        aria-label={`Selecionar ${item.empresa}`}
                        className="mt-0.5 rounded border-slate-300 text-[#0B1F33] focus:ring-[#C9A86A] shrink-0"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          lastHydratedIdRef.current = null;
                          setSelectedId(item.id);
                        }}
                        className="flex-1 min-w-0 text-left"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                            {item.empresa}
                          </p>
                          <span
                            className={`shrink-0 text-[11px] font-semibold ${STATUS_TEXT_TONES[item.status]}`}
                          >
                            {item.status}
                          </span>
                        </div>
                        <p className="text-[11px] font-mono text-slate-600 dark:text-slate-300 truncate mt-0.5">
                          {item.email}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {item.regiao} · {intel?.priorityLabel || item.nicho}
                        </p>
                      </button>
                      <button
                        type="button"
                        disabled={isDeletingRow || bulkDeleting}
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleDeleteProspect(item);
                        }}
                        data-testid={`b2b-queue-delete-${item.id}`}
                        aria-label={`Excluir ${item.empresa} da fila`}
                        title={`Excluir ${item.empresa} da fila`}
                        className="mt-0.5 p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 dark:text-slate-500 dark:hover:text-red-400 dark:hover:bg-red-950/40 shrink-0 transition-colors disabled:opacity-40"
                      >
                        {isDeletingRow ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            {queueFiltered.length > 0 && (
              <div className="px-3.5 py-2.5 border-t border-slate-200 dark:border-[#1E2E47] bg-slate-50/70 dark:bg-[#0A111F] flex items-center justify-between gap-2">
                {confirmBulkDeleteTarget === 'filtered' ? (
                  <>
                    <span className="text-[11px] font-medium text-red-700 dark:text-red-300 truncate">
                      Excluir {queueFiltered.length} da fila atual?
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={bulkDeleting}
                        onClick={() => void handleBulkDeleteProspects(queueFiltered.map((p) => p.id))}
                        data-testid="b2b-confirm-clear-queue-btn"
                        className="px-2 py-1 rounded bg-red-600 text-white text-[11px] font-semibold hover:bg-red-700 disabled:opacity-50"
                      >
                        {bulkDeleting ? 'Excluindo...' : 'Confirmar'}
                      </button>
                      <button
                        type="button"
                        disabled={bulkDeleting}
                        onClick={() => setConfirmBulkDeleteTarget(null)}
                        className="px-2 py-1 rounded border border-slate-300 dark:border-[#2C3F5E] text-[11px] text-slate-600 dark:text-slate-300"
                      >
                        Cancelar
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {selectedIds.length > 0
                        ? `${selectedIds.length} selecionada(s)`
                        : `${queueFiltered.length} na visualização`}
                    </span>
                    <button
                      type="button"
                      disabled={isBatchBusy || bulkDeleting}
                      onClick={() => setConfirmBulkDeleteTarget('filtered')}
                      data-testid="b2b-clear-filtered-queue-btn"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 dark:text-red-400 hover:underline disabled:opacity-40 whitespace-nowrap"
                    >
                      <Trash2 className="w-3 h-3" />
                      Limpar fila atual
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Central Review & Send Studio */}
          <div className="rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] overflow-hidden">
            {!selectedProspect ? (
              <div className="p-10 text-center space-y-3">
                <Mail className="w-8 h-8 mx-auto text-[#C9A86A]" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Selecione um contato ou execute uma campanha no Chile
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  Personalize propostas em espanhol com controle de estágio e tom, dispare 1 a 1 ou em cadência automática pelo servidor, ou exporte sua listagem limpa de e-mails.
                </p>
              </div>
            ) : (
              <>
                {/* Prospect Context Header */}
                <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-[#1E2E47] space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-baseline gap-2.5 flex-wrap">
                        <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                          {selectedProspect.empresa}
                        </h3>
                        <span className={`text-xs font-semibold ${STATUS_TEXT_TONES[selectedProspect.status]}`}>
                          {selectedProspect.status}
                        </span>
                        {selectedProspect.transportUsado && (
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            · via {TRANSPORT_LABELS[selectedProspect.transportUsado]}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        {selectedProspect.responsavel || 'Equipo Directivo'} · {selectedProspect.regiao} ·{' '}
                        {selectedProspect.nicho}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                        {selectedIntel && (
                          <span>
                            {selectedIntel.isCorporateDomain ? `Domínio próprio (${selectedIntel.emailDomain})` : 'Webmail'}
                            {' · '}
                            {selectedIntel.recommendedNextAction}
                          </span>
                        )}
                        {sanitizeExternalUrl(selectedProspect.siteOuRede) && (
                          <a
                            href={sanitizeExternalUrl(selectedProspect.siteOuRede)!}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#0B1F33] dark:text-[#E5C77B] hover:underline font-medium"
                          >
                            <Globe className="w-3 h-3" />
                            Site verificado
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setPreviewMode((v) => !v)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        previewMode
                          ? 'border-[#0B1F33] bg-[#0B1F33] text-white dark:border-[#C9A86A] dark:bg-[#C9A86A] dark:text-[#070E1C]'
                          : 'border-slate-300 dark:border-[#2C3F5E] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#142338]'
                      }`}
                    >
                      {previewMode ? <PenLine className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      {previewMode ? 'Voltar ao Editor' : 'Prévia do E-mail'}
                    </button>
                  </div>

                  {/* Smart Cadence Stage + Tone + AI Personalization Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-[#1A2A42]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(['initial', 'followup_1', 'followup_2'] as const).map((stg) => (
                        <button
                          key={stg}
                          type="button"
                          onClick={() => handleApplyStageTemplate(stg)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors ${
                            draftStage === stg
                              ? 'bg-[#0B1F33] text-white dark:bg-[#C9A86A] dark:text-[#070E1C]'
                              : 'border border-slate-200 dark:border-[#243652] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#142338]'
                          }`}
                        >
                          {STAGE_LABELS[stg]}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label="Tom da abordagem"
                        value={draftTone}
                        onChange={(e) => setDraftTone(e.target.value as B2BDraftTone)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs text-slate-700 dark:text-slate-200"
                      >
                        <option value="executivo">Tom: Executivo</option>
                        <option value="consultivo">Tom: Consultivo</option>
                        <option value="direto">Tom: Direto</option>
                      </select>
                      <button
                        type="button"
                        disabled={generatingDraft}
                        onClick={() => void handleRegenerateDraftAi(draftStage, draftTone)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#C9A86A]/60 bg-[#C9A86A]/10 text-xs font-semibold text-[#7A5D10] dark:text-[#E5C77B] hover:bg-[#C9A86A]/20 whitespace-nowrap disabled:opacity-50"
                      >
                        {generatingDraft ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5" />
                        )}
                        {generatingDraft ? 'Personalizando...' : 'Personalizar com IA'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Editable Email Composer OR Formatted Preview */}
                <div className="p-4 sm:p-5 space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                          Para (E-mail comercial verificado)
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            void copyToClipboard(draftTo, 'email', 'E-mail copiado para a área de transferência.')
                          }
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-[#0B1F33] dark:text-slate-400 dark:hover:text-[#E5C77B]"
                        >
                          {copiedKey === 'email' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                          Copiar
                        </button>
                      </div>
                      <input
                        type="email"
                        value={draftTo}
                        onChange={(e) => setDraftTo(e.target.value)}
                        data-testid="b2b-draft-to"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#C9A86A]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        CC (opcional)
                      </label>
                      <input
                        type="text"
                        value={draftCc}
                        onChange={(e) => setDraftCc(e.target.value)}
                        placeholder="copia@empresa.cl (separe múltiplos por vírgula)"
                        data-testid="b2b-draft-cc"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#C9A86A]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Assunto
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          void copyToClipboard(
                            `${draftSubject}\n\n${ensuredBodyPreview}`,
                            'full',
                            'Assunto e corpo da proposta copiados.',
                          )
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-[#0B1F33] dark:text-slate-400 dark:hover:text-[#E5C77B]"
                      >
                        {copiedKey === 'full' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                        Copiar proposta completa
                      </button>
                    </div>
                    <input
                      type="text"
                      value={draftSubject}
                      onChange={(e) => setDraftSubject(e.target.value)}
                      data-testid="b2b-draft-subject"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#C9A86A]"
                    />
                  </div>

                  {previewMode ? (
                    <div className="rounded-xl border border-slate-200 dark:border-[#243652] bg-slate-50 dark:bg-[#08101D] p-4 sm:p-5">
                      <div className="max-w-2xl mx-auto rounded-lg border border-slate-200 bg-white text-slate-900 overflow-hidden shadow-sm">
                        <div className="h-1 bg-gradient-to-r from-[#0B1F33] via-[#C9A86A] to-[#0B1F33]" />
                        <div className="p-5 space-y-3 text-xs leading-relaxed">
                          <p className="font-semibold text-slate-900 border-b border-slate-100 pb-2">
                            {draftSubject}
                          </p>
                          {ensuredBodyPreview.split(/\n{2,}/).map((paragraph, idx) => (
                            <p key={idx} className="whitespace-pre-line text-slate-800">
                              {paragraph}
                            </p>
                          ))}
                          {attachPdfEnabled && pinnedAttachment && (
                            <div className="pt-2 border-t border-slate-100 flex items-center gap-2 text-[11px] text-slate-600">
                              <Paperclip className="w-3.5 h-3.5 text-[#B48A3E]" />
                              <span>Anexo: {pinnedAttachment.filename}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                          Corpo do E-mail (Espanhol · assinatura oficial garantida)
                        </label>
                        {generatingDraft && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-[#B48A3E] dark:text-[#E5C77B]">
                            <Loader2 className="w-3 h-3 animate-spin" />
                            Adaptando saudação, tom e região...
                          </span>
                        )}
                      </div>
                      <textarea
                        rows={12}
                        value={draftBody}
                        onChange={(e) => setDraftBody(e.target.value)}
                        data-testid="b2b-draft-body"
                        className="w-full px-3.5 py-3 rounded-xl border border-slate-300 dark:border-[#2C3F5E] bg-slate-50/70 dark:bg-[#08101D] text-xs leading-relaxed text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#C9A86A]"
                      />
                    </div>
                  )}

                  {/* Internal Notes & Attachment Row */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                        Notas internas / retorno da empresa (opcional)
                      </label>
                      <input
                        type="text"
                        value={draftNotes}
                        onChange={(e) => setDraftNotes(e.target.value)}
                        placeholder="Ex.: Respondeu pedindo reunião na terça às 15h..."
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#243652] bg-white dark:bg-[#08101D] text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#C9A86A]"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-[#1E2E47] bg-slate-50/80 dark:bg-[#0A1220] px-3.5 py-2 text-xs self-end">
                      {pinnedAttachment ? (
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-200 min-w-0">
                            <input
                              type="checkbox"
                              checked={attachPdfEnabled}
                              onChange={(e) => {
                                setAttachPdfEnabled(e.target.checked);
                                setAttachPdfPreference(e.target.checked);
                              }}
                              className="rounded border-slate-300 text-[#0B1F33] focus:ring-[#C9A86A]"
                            />
                            <FileText className="w-3.5 h-3.5 text-[#B48A3E] dark:text-[#E5C77B] shrink-0" />
                            <span className="font-medium truncate">{pinnedAttachment.filename}</span>
                          </label>
                          {!mailStatus?.ready && (
                            <span className="text-[11px] text-amber-700 dark:text-amber-300">
                              (anexo automático requer GMAIL_USER + GMAIL_APP_PASSWORD em Settings &gt; Secrets)
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          Fixe o PDF no topo para anexar automaticamente.
                        </span>
                      )}

                      {selectedProspect.enviadoEm && (
                        <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium tabular-nums shrink-0">
                          Enviado: {formatSentTimestamp(selectedProspect.enviadoEm)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Dual-Mode Review & Dispatch Footer */}
                <div className="px-4 sm:px-5 py-3.5 border-t border-slate-200 dark:border-[#1E2E47] bg-slate-50/60 dark:bg-[#0A111F] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleSkipProspect()}
                      data-testid="b2b-skip-btn"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-[#132036] whitespace-nowrap"
                    >
                      <SkipForward className="w-3.5 h-3.5" />
                      Pular
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === selectedProspect.id || bulkDeleting}
                      onClick={() => void handleDeleteProspect(selectedProspect)}
                      data-testid="b2b-studio-delete-btn"
                      aria-label={`Excluir ${selectedProspect.empresa}`}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-100/80 dark:hover:bg-red-950/60 whitespace-nowrap disabled:opacity-40"
                    >
                      {deletingId === selectedProspect.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                      Excluir
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSaveDraftOnly()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-[#132036] whitespace-nowrap"
                    >
                      Salvar
                    </button>
                    {(selectedProspect.status === 'Enviado' || selectedProspect.status === 'Respondeu') && (
                      <button
                        type="button"
                        onClick={() => void handleMarkResponded(selectedProspect)}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap transition-colors ${
                          selectedProspect.status === 'Respondeu'
                            ? 'border-violet-300 bg-violet-50 text-violet-800 dark:border-violet-700 dark:bg-violet-950/40 dark:text-violet-300'
                            : 'border-slate-300 dark:border-[#2C3F5E] text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-[#132036]'
                        }`}
                      >
                        <MessageSquareReply className="w-3.5 h-3.5" />
                        {selectedProspect.status === 'Respondeu' ? 'Respondeu ✓' : 'Marcar Respondeu'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => selectNextPending(prospects, selectedProspect.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-[#132036] whitespace-nowrap"
                    >
                      Próximo
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Primary Dispatch Controls */}
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={mailtoComposeUrl}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-[#132036] whitespace-nowrap"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      App E-mail
                    </a>

                    {mailStatus?.ready ? (
                      <>
                        <a
                          href={gmailComposeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          data-testid="b2b-open-gmail-link"
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-[#132036] whitespace-nowrap"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Abrir no Gmail
                        </a>
                        <button
                          type="button"
                          disabled={sendingEmail || generatingDraft}
                          onClick={() => void handleSendProposal()}
                          data-testid="b2b-send-proposal-btn"
                          className="inline-flex items-center gap-2 px-5 py-2 rounded-lg text-xs font-bold bg-[#0B1F33] text-white hover:bg-[#132E4A] dark:bg-[#C9A86A] dark:text-[#070E1C] dark:hover:bg-[#DDBF82] whitespace-nowrap transition-colors disabled:opacity-50"
                        >
                          {sendingEmail ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              Enviando...
                            </>
                          ) : (
                            <>
                              <Send className="w-3.5 h-3.5" />
                              Enviar Direto (Send)
                            </>
                          )}
                        </button>
                      </>
                    ) : (
                      <>
                        <a
                          href={gmailComposeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          data-testid="b2b-open-gmail-link"
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold bg-[#0B1F33] text-white hover:bg-[#132E4A] dark:bg-[#C9A86A] dark:text-[#070E1C] dark:hover:bg-[#DDBF82] whitespace-nowrap transition-colors"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Abrir no Gmail (Preenchido)
                          <ExternalLink className="w-3 h-3 opacity-80" />
                        </a>
                        <button
                          type="button"
                          disabled={sendingEmail}
                          onClick={() => void handleMarkAssistedSent('gmail_web')}
                          data-testid="b2b-mark-sent-next-btn"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:text-[#05120D] dark:hover:bg-emerald-400 whitespace-nowrap transition-colors disabled:opacity-50"
                        >
                          {sendingEmail ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          )}
                          Registrar Enviado &amp; Próximo
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* SUB-VIEW 2: AUTOMATED FOLLOW-UP CADENCES, TEMPLATES & OPEN-RATE TRACKING */}
      {activeView === 'cadencia' && (
        <div className="space-y-5">
          <B2BCadenceAutomationPanel
            prospects={prospects}
            userProfile={userProfile}
            mailStatus={mailStatus}
            pinnedAttachment={pinnedAttachment}
            onProspectUpdated={(updated) => {
              setProspects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
            }}
            onShowFeedback={(fb) => {
              if (fb.tone === 'error') {
                setFeedback(null);
                setErrorMsg(fb.message);
              } else {
                setErrorMsg(null);
                setFeedback(fb.message);
              }
            }}
          />

          <div className="rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Radar Rápido de Follow-ups Avulsos
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Identifica empresas sem retorno após o prazo configurado e prepara o 1º seguimento ou o encerramento gentil em espanhol.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                <span>Acionar após:</span>
                <select
                  value={followUpAfterDays}
                  onChange={(e) => setFollowUpAfterDays(Number(e.target.value))}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs font-semibold tabular-nums"
                >
                  <option value={2}>2 dias</option>
                  <option value={3}>3 dias</option>
                  <option value={4}>4 dias</option>
                  <option value={5}>5 dias</option>
                  <option value={7}>7 dias</option>
                </select>
              </label>

              {followUpDueList.length > 0 && (
                <>
                  <button
                    type="button"
                    disabled={isBatchBusy}
                    onClick={() => void handleBatchPrepareDrafts(followUpDueList, 'followup_1')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#C9A86A]/60 bg-[#C9A86A]/10 text-xs font-semibold text-[#7A5D10] dark:text-[#E5C77B] hover:bg-[#C9A86A]/20 whitespace-nowrap disabled:opacity-40"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Preparar Follow-ups ({followUpDueList.length})
                  </button>
                  {mailStatus?.ready && (
                    <button
                      type="button"
                      disabled={isBatchBusy}
                      onClick={() => void handleBatchAutoSend(followUpDueList, 'followup_1')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1F33] text-white dark:bg-[#C9A86A] dark:text-[#070E1C] text-xs font-semibold whitespace-nowrap disabled:opacity-40"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Disparar Follow-ups
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEmailExport('followup_vencido')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#142338] whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Exportar E-mails
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-[#1E2E47] flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                Prontos para Follow-up ({followUpDueList.length})
              </h3>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {awaitingReplyList.length} ainda dentro da janela de espera
              </span>
            </div>

            {followUpDueList.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <CheckCircle2 className="w-7 h-7 mx-auto text-emerald-600 dark:text-emerald-400" />
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                  Nenhum follow-up vencido no momento.
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  Assim que empresas enviadas completarem {followUpAfterDays} dia(s) sem resposta, elas aparecerão aqui prontas para seguimento em 1 clique.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-[#18263D]">
                {followUpDueList.map((item) => {
                  const intel = intelligenceMap.get(item.id)!;
                  const nextStage = intel.suggestedStage;
                  return (
                    <div
                      key={item.id}
                      className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-[#101C30]"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-baseline gap-2 flex-wrap">
                          <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                            {item.empresa}
                          </p>
                          <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 tabular-nums">
                            {intel.daysSinceSent}d sem resposta · {item.followUpCount || 0}/2 toques
                          </span>
                        </div>
                        <p className="text-[11px] font-mono text-slate-600 dark:text-slate-300 truncate">
                          {item.email}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {item.regiao} · {item.nicho} · Sugestão: {STAGE_LABELS[nextStage]}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleOpenFollowUpInStudio(item, nextStage)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1F33] text-white dark:bg-[#C9A86A] dark:text-[#070E1C] text-xs font-semibold whitespace-nowrap"
                        >
                          <RefreshCw className="w-3 h-3" />
                          Abrir {STAGE_LABELS[nextStage]}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleMarkResponded(item)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#243652] text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#172640] whitespace-nowrap"
                        >
                          Marcar Respondeu
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-VIEW 3: FULL BASE, HISTORY, BULK SELECTION & EXPORT */}
      {activeView === 'historico' && (
        <div
          data-testid="b2b-history-panel"
          className="rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] overflow-hidden"
        >
          {/* Search & Filter Toolbar (Engagement, Open Rate, Sector, Status, Region, Niche) */}
          <div className="p-4 border-b border-slate-200 dark:border-[#1E2E47] space-y-3">
            {/* Row 1: Primary search + Engagement + Open Rate + Sector */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
              <div className="md:col-span-4 relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  value={historyQuery}
                  onChange={(e) => setHistoryQuery(e.target.value)}
                  placeholder="Pesquisar empresa, e-mail, setor, nota..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="md:col-span-3">
                <select
                  data-testid="b2b-filter-engagement"
                  aria-label="Filtrar por status de engajamento"
                  value={historyEngagement}
                  onChange={(e) =>
                    setHistoryEngagement(e.target.value as 'Todos' | B2BEngagementStatus)
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="Todos">Engajamento: Todos</option>
                  {(Object.keys(B2B_ENGAGEMENT_LABELS) as B2BEngagementStatus[]).map((key) => (
                    <option key={key} value={key}>
                      {B2B_ENGAGEMENT_LABELS[key]} ({engagementCounts[key] || 0})
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <select
                  data-testid="b2b-filter-open-rate"
                  aria-label="Filtrar por taxa de abertura"
                  value={historyOpenRateBand}
                  onChange={(e) =>
                    setHistoryOpenRateBand(e.target.value as 'Todas' | B2BOpenRateBand)
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="Todas">Abertura: Todas</option>
                  {(Object.keys(B2B_OPEN_RATE_BAND_LABELS) as B2BOpenRateBand[]).map((band) => (
                    <option key={band} value={band}>
                      {B2B_OPEN_RATE_BAND_LABELS[band]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3">
                <select
                  data-testid="b2b-filter-sector"
                  aria-label="Filtrar por setor de atuação"
                  value={historySector}
                  onChange={(e) => setHistorySector(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="Todos">Setor de Atuação: Todos</option>
                  {availableSectors.map((item) => (
                    <option key={item.sector} value={item.sector}>
                      {item.sector} ({item.count})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Row 2: Secondary operational filters */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
              <div className="md:col-span-3">
                <select
                  value={historyStatus}
                  onChange={(e) => setHistoryStatus(e.target.value as 'Todos' | B2BProspectStatus)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="Todos">Status: Todos ({counts.total})</option>
                  <option value="Enviado">Enviado ({counts.Enviado})</option>
                  <option value="Respondeu">Respondeu ({counts.Respondeu})</option>
                  <option value="Rascunho Pronto">Rascunho Pronto ({counts['Rascunho Pronto']})</option>
                  <option value="Pendente">Pendente ({counts.Pendente})</option>
                  <option value="Pulado">Pulado ({counts.Pulado})</option>
                </select>
              </div>

              <div className="md:col-span-3">
                <select
                  value={historyRegion}
                  onChange={(e) => setHistoryRegion(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="Todas">Região: Todas</option>
                  {availableRegions.map((reg) => (
                    <option key={reg} value={reg}>
                      {reg}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3">
                <select
                  value={historyNiche}
                  onChange={(e) => setHistoryNiche(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="Todos">Nicho detalhado: Todos</option>
                  {availableNiches.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3 flex items-center justify-between gap-2 text-xs">
                <label className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={historyCorporateOnly}
                    onChange={(e) => setHistoryCorporateOnly(e.target.checked)}
                    className="rounded border-slate-300 text-[#0B1F33] focus:ring-[#C9A86A]"
                  />
                  <span>Só corporativos</span>
                </label>
                {hasActiveHistoryFilters && (
                  <button
                    type="button"
                    onClick={handleResetHistoryFilters}
                    className="text-[11px] font-semibold text-[#0B1F33] dark:text-[#C9A86A] hover:underline whitespace-nowrap"
                  >
                    Limpar filtros
                  </button>
                )}
              </div>
            </div>

            {/* Row 3: Selection summary + Batch Export Actions (PDF Executive, Email List, CSV) */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                <span>
                  <strong className="text-slate-900 dark:text-white">{historyFiltered.length}</strong>{' '}
                  empresa(s) exibida(s)
                </span>
                {selectedIds.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[#0B1F33] dark:text-[#E5C77B]">
                      {selectedIds.length} selecionada(s) para lote
                    </span>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={historyFiltered.length === 0 || exportingPdf}
                  onClick={handleExportExecutivePdf}
                  data-testid="b2b-export-pdf-btn"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1F33] text-white dark:bg-[#C9A86A] dark:text-[#070E1C] text-xs font-semibold hover:opacity-90 whitespace-nowrap disabled:opacity-40"
                >
                  {exportingPdf ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <FileText className="w-3.5 h-3.5" />
                  )}
                  Exportar PDF Executivo
                </button>
                <button
                  type="button"
                  disabled={historyFiltered.length === 0}
                  onClick={() => openEmailExport(selectedIds.length > 0 ? 'selecionados' : 'todos')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#142338] whitespace-nowrap disabled:opacity-40"
                >
                  <Mail className="w-3.5 h-3.5" />
                  Lista de E-mails
                </button>
                <button
                  type="button"
                  disabled={historyFiltered.length === 0}
                  onClick={handleExportCsv}
                  data-testid="b2b-export-csv-btn"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#142338] disabled:opacity-40 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  CSV
                </button>
                {selectedIds.length > 0 &&
                  (confirmBulkDeleteTarget === 'selected' ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={bulkDeleting}
                        onClick={() => void handleBulkDeleteProspects(selectedIds)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 whitespace-nowrap disabled:opacity-50"
                      >
                        {bulkDeleting ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                        Confirmar ({selectedIds.length})
                      </button>
                      <button
                        type="button"
                        disabled={bulkDeleting}
                        onClick={() => setConfirmBulkDeleteTarget(null)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs text-slate-600 dark:text-slate-300"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={bulkDeleting}
                      onClick={() => setConfirmBulkDeleteTarget('selected')}
                      data-testid="b2b-history-bulk-delete-btn"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-100/80 dark:hover:bg-red-950/60 whitespace-nowrap disabled:opacity-40"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Excluir selecionados ({selectedIds.length})
                    </button>
                  ))}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#1E2E47] bg-slate-50/70 dark:bg-[#09111F] text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-3 w-10">
                    <input
                      type="checkbox"
                      aria-label="Selecionar todos filtrados"
                      checked={
                        historyFiltered.length > 0 &&
                        historyFiltered.every((item) => selectedIds.includes(item.id))
                      }
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedIds(historyFiltered.map((item) => item.id));
                        } else {
                          setSelectedIds([]);
                        }
                      }}
                      className="rounded border-slate-300 text-[#0B1F33] focus:ring-[#C9A86A]"
                    />
                  </th>
                  <th className="py-3 px-4">Empresa / Setor</th>
                  <th className="py-3 px-4">E-mail</th>
                  <th className="py-3 px-4">Região</th>
                  <th className="py-3 px-4">Engajamento / Abertura</th>
                  <th className="py-3 px-4">Envio / Status</th>
                  <th className="py-3 px-4">Fonte</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#18263D] text-xs">
                {historyFiltered.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-500 dark:text-slate-400">
                      Nenhuma empresa registrada para os filtros atuais.
                    </td>
                  </tr>
                ) : (
                  historyFiltered.map((item) => {
                    const sourceUrl = sanitizeExternalUrl(item.fonteVerificada || item.siteOuRede);
                    const checked = selectedIds.includes(item.id);
                    const eng = engagementMap.get(item.id);
                    const engTone =
                      eng?.engagementStatus === 'convertido' ||
                      eng?.engagementStatus === 'alto_engajamento'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : eng?.engagementStatus === 'respondeu'
                          ? 'text-violet-700 dark:text-violet-300'
                          : eng?.engagementStatus === 'abriu_email'
                            ? 'text-[#8C6D14] dark:text-[#E5C77B]'
                            : 'text-slate-500 dark:text-slate-400';
                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-[#101C30] transition-colors"
                      >
                        <td className="py-3 px-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSelectId(item.id)}
                            aria-label={`Selecionar ${item.empresa}`}
                            className="rounded border-slate-300 text-[#0B1F33] focus:ring-[#C9A86A]"
                          />
                        </td>
                        <td className="py-3 px-4 max-w-[230px]">
                          <p className="font-semibold text-slate-900 dark:text-white truncate">
                            {item.empresa}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {eng?.sector || item.nicho} · {item.responsavel || 'Equipo Directivo'}
                          </p>
                          {item.notasInternas && (
                            <p className="text-[11px] text-[#8C6D14] dark:text-[#E5C77B] truncate mt-0.5">
                              Nota: {item.notasInternas}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-700 dark:text-slate-200 max-w-[210px] truncate">
                          <div>{item.email}</div>
                          <div className="font-sans text-[10px] text-slate-400">
                            {isCorporateEmailDomain(item.email) ? 'Domínio corporativo' : 'Webmail'}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 max-w-[150px] truncate">
                          {item.regiao}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className={`text-xs font-semibold ${engTone}`}>
                            {eng?.engagementLabel || 'Ainda Não Enviado'}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {eng && eng.sentCount > 0
                              ? `${eng.openRatePct.toFixed(0)}% abertura · ${eng.totalOpens} leitura(s)`
                              : 'Sem disparos'}
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className={`text-xs font-semibold ${STATUS_TEXT_TONES[item.status]}`}>
                            {item.status}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            {formatSentTimestamp(item.enviadoEm)}
                            {item.transportUsado ? ` · ${TRANSPORT_LABELS[item.transportUsado]}` : ''}
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {sourceUrl ? (
                            <a
                              href={sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[#0B1F33] dark:text-[#E5C77B] hover:underline font-medium"
                            >
                              Fonte
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : (
                            <span className="text-slate-400 text-[11px]">
                              {item.fonteVerificada || '—'}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {(item.status === 'Enviado' || item.status === 'Respondeu') && !item.partnerIdConvertido && (
                              <button
                                type="button"
                                onClick={() => void handleMarkResponded(item)}
                                title={item.status === 'Respondeu' ? 'Desmarcar resposta' : 'Marcar como Respondeu'}
                                className={`px-2 py-1 rounded-lg border text-[11px] font-medium transition-colors ${
                                  item.status === 'Respondeu'
                                    ? 'border-violet-300 bg-violet-50 text-violet-700 dark:border-violet-700 dark:bg-violet-950/40 dark:text-violet-300'
                                    : 'border-slate-200 dark:border-[#243652] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#172640]'
                                }`}
                              >
                                {item.status === 'Respondeu' ? 'Respondeu ✓' : 'Respondeu'}
                              </button>
                            )}
                            {item.partnerIdConvertido ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 px-1.5">
                                <UserCheck className="w-3.5 h-3.5" />
                                Parceiro Oficial
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={convertingId === item.id}
                                onClick={() => void handleConvertToPartner(item)}
                                data-testid={`b2b-convert-partner-${item.id}`}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#C9A86A]/60 bg-[#C9A86A]/15 text-[11px] font-semibold text-[#7A5D10] dark:text-[#E5C77B] hover:bg-[#C9A86A]/25 disabled:opacity-50"
                              >
                                {convertingId === item.id ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <UserCheck className="w-3.5 h-3.5" />
                                )}
                                Converter em Parceiro
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                lastHydratedIdRef.current = null;
                                setSelectedId(item.id);
                                setActiveView('fila');
                              }}
                              className="px-2 py-1 rounded-lg border border-slate-200 dark:border-[#243652] text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#172640]"
                            >
                              Abrir
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteProspect(item)}
                              title="Remover registro"
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-[#243652] text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Smart Email List Export Modal */}
      <B2BEmailExportModal
        open={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        prospects={prospects}
        selectedIds={selectedIds}
        followUpAfterDays={followUpAfterDays}
        initialScope={exportModalScope}
        onExported={(msg) => setFeedback(msg)}
      />
    </div>
  );
};
