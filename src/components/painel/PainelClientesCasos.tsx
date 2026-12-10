import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bell,
  BookOpen,
  Calendar,
  Camera,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Eye,
  FileSignature,
  FolderArchive,
  Lock,
  MessageCircle,
  MoreHorizontal,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Send,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { AiServiceHealthMonitor } from '../AiServiceHealthMonitor';
import { CameraDocumentScannerModal } from '../CameraDocumentScannerModal';
import { ProfileIdentityDocumentsCard } from '../ProfileIdentityDocumentsCard';
import { LegalBaseModal } from '../LegalBaseModal';
import { ConfirmActionModal, UiButton } from '../ui/DesignSystem';
import { ClientDossierModal } from './ClientDossierModal';
import { ContractGeneratorModal } from './ContractGeneratorModal';
import { ChatQuickSnippetsBar } from './ChatQuickSnippetsBar';
import {
  clearAiDraftCache,
  compactCaseForAi,
  compactClientForAi,
  compactDependentsForAi,
  compactLegalSourcesForAi,
  loadAiDraftCache,
  sanitizeClientAiError,
  saveAiDraftCache,
  type AiResponseMeta,
} from '../../utils/aiClient';
import { formatCacheExpiryTimeBR } from '../../utils/aiIndexedDbCache';
import { PIPELINE_STAGES } from '../../data/seeds';
import { NewCaseWizardModal } from './NewCaseWizardModal';
import {
  callAiEndpoint,
  deleteCaseCascadeAudited,
  deleteCaseDocumentAudited,
  deleteClientCascadeAudited,
  deleteDocumentAudited,
  logSensitiveDocumentAccess,
  makeId,
  saveDocumentAudited,
  setClientPortalAccessAudited,
  subscribeCaseDocumentsForCase,
  uploadFileToServer,
} from '../../services/firestoreService';
import {
  dataUrlToBlob,
  inferDownloadFilename,
  isPreviewableImageDoc,
  triggerDocumentDownload,
  useResolvedDocumentPreviewUrl,
} from '../../utils/documentViewerUrl';
import { CONSULTANCY_PLANS, normalizePaidModality } from '../../utils/portalAccess';
import {
  buildClientPortalInviteMessage,
  classifyClientEmailProvider,
  describeClientPortalLinkState,
} from '../../utils/clientEmailAuth';
import { translateAppError } from '../../services/errorService';
import { formatFileSizeBytes, formatReviewTagLabel } from '../../utils/documentUploadMetadata';
import { markStaffChatQuestionsRead, sendStaffDocumentChatReply } from '../../services/chatService';
import { notifyClientProcessUpdate } from '../../services/notificationService';
import type {
  Appointment,
  AuditLog,
  Budget,
  Case,
  CaseDocument,
  CaseFinancialSummary,
  Client,
  ClientNotificationType,
  CommunicationLog,
  CurrencyCode,
  Deadline,
  Dependent,
  DocCategory,
  DocumentStep,
  DocumentTemplate,
  EmpresaConfig,
  FinancialRecord,
  GeneratedDocument,
  LegalSource,
  MessageTemplate,
  PaidConsultancyModality,
  PartnerPublic,
  Task,
  UserProfile,
  UserRole,
  ViabilityAssessment,
  VisaCategory,
  VisaRequirement,
} from '../../types/domain';
import { calcularTermometroDocumentos, gerarCronogramaEmissao } from '../../utils/caseMetrics';
import {
  applyTemplateVariables,
  buildGoogleCalendarUrl,
  buildWhatsAppUrl,
  daysUntilDate,
  downloadIcsFile,
  exportToCSV,
  formatCurrency,
  formatDateBR,
  formatDateTimeBR,
  formatStandardDocFilename,
  isValidCPF,
  maskCPF,
  maskPhoneBR,
  normalizeDigits,
  openExternalSafe,
  parseFlexibleDate,
  toIsoDate,
} from '../../utils/formatters';
import {
  countUnreadChatForStaff,
  inferChatSenderRole,
  sortChatMessagesChronologically,
} from '../../utils/documentChat';
import {
  MACRO_FUNNEL_STAGES,
  formatCaseStageSummary,
  getMacroStageForCase,
  getNextMacroStage,
  resolveTargetPipelineStep,
  type MacroFunnelStageId,
} from '../../utils/funnelModel';
import {
  buildCaseWhatsAppSummary,
  evaluateCaseProcessState,
} from '../../utils/caseProcessPlaybook';
import {
  countActiveCaseListFilters,
  getDocsReadinessColorClass,
  partitionCaseDetailTabs,
  type CaseDetailTabItem,
} from '../../utils/staffProcessFlow';
import { detectSermigDocumentProfile } from '../../utils/sermigDocumentStandardizer';
import { standardizeFileForSermigDocument } from '../../utils/sermigDocumentProcessor';
import { reportAppError } from '../../services/errorService';
import { buildZipBlob, type ZipEntryInput } from '../../utils/zipBuilder';
import {
  DESPACHOS_SERMIG_PRESETS,
  DOCUMENTOS_EXTRAS_OPTIONS,
  MOTIVOS_ENCERRAMENTO_OPTIONS,
  MOTIVOS_REPROVACAO_DOC_OPTIONS,
  NOTIFICACOES_PORTAL_PRESETS,
  ORGAOS_EMISSORES_OPTIONS,
  PRIORIDADE_OPTIONS,
  STATUS_SERMIG_OPTIONS,
} from '../../utils/panelFieldCatalog';
import { InlineStatusSelect, QuickPresetInput, SmartCombobox } from './SmartFieldControls';
import { CaseQuickDrawer, ClientQuickDrawer } from './PanelQuickDrawers';

interface PainelClientesCasosProps {
  role: UserRole;
  userProfile: UserProfile;
  empresa: EmpresaConfig;
  clients: Client[];
  dependents: Dependent[];
  cases: Case[];
  caseFinancials: CaseFinancialSummary[];
  docs: CaseDocument[];
  tasks: Task[];
  deadlines: Deadline[];
  appointments: Appointment[];
  communicationLogs: CommunicationLog[];
  viabilityAssessments: ViabilityAssessment[];
  budgets: Budget[];
  financialRecords: FinancialRecord[];
  documentTemplates?: DocumentTemplate[];
  generatedDocuments?: GeneratedDocument[];
  auditLogs: AuditLog[];
  staffUsers?: UserProfile[];
  visaCategories: VisaCategory[];
  visaRequirements: VisaRequirement[];
  legalSources: LegalSource[];
  messageTemplates: MessageTemplate[];
  partnersPublic: PartnerPublic[];
  selectedCaseId: string | null;
  requestedCaseTab?: { caseId: string; tab: CaseTab; seq: number } | null;
  requestedMacroStageFilter?: { stageId: MacroFunnelStageId | 'all'; seq: number } | null;
  requestedQuickAction?: { action: 'new_case' | 'new_client'; seq: number } | null;
  onSelectCase: (caseId: string | null) => void;
  onOpenOnboardingWizard?: () => void;
  onRefresh: () => Promise<void>;
  onLogWhatsApp: (clientId: string | undefined, caseId: string | undefined, assunto: string, msg: string) => Promise<void>;
  mode?: 'casos' | 'clientes' | 'ambos';
}

type CaseTab = 'resumo' | 'dependentes' | 'documentos' | 'financeiro' | 'agenda' | 'comunicacao' | 'relocation' | 'historico';

const DOCUMENT_STEPS: DocumentStep[] = [
  '1 Aguardando Envio',
  '2 Recebido/Triagem',
  '3 Em Conferência',
  '4 Pendência/Reprovado',
  '5 Pronto para Apostila/Tradução',
  '6 Aprovado para Protocolo',
];

const SERMIG_STATUSES: Case['statusSermig'][] = [
  'Não protocolado',
  'Em trâmite',
  'Requerimento de documentos',
  'Aprovado',
  'Rejeitado',
  'Em recurso',
];

const RELOCATION_DEFAULT_ITEMS = [
  '[Relocation] Baixar Estampado Electrónico no portal SERMIG',
  '[Pós-Aprovação] Conferir entrada no Chile e agendar Cédula (RUT)',
  '[Relocation] Agendar e emitir Cédula de Identidade no Registro Civil',
  '[Relocation] Ativar ClaveÚnica (Registro Civil / ChileAtiende)',
  '[Relocation] Obter RUT provisório / abrir conta bancária no Chile',
  '[Relocation] Conectar com imobiliária/parceiro para contrato de locação',
];

export const PainelClientesCasos: React.FC<PainelClientesCasosProps> = ({
  role,
  userProfile,
  empresa,
  clients,
  dependents,
  cases,
  caseFinancials,
  docs,
  tasks,
  deadlines,
  appointments,
  communicationLogs,
  viabilityAssessments,
  budgets,
  financialRecords,
  documentTemplates = [],
  generatedDocuments = [],
  auditLogs,
  staffUsers = [],
  visaCategories,
  visaRequirements,
  legalSources,
  messageTemplates,
  partnersPublic,
  selectedCaseId,
  requestedCaseTab,
  requestedMacroStageFilter,
  requestedQuickAction,
  onSelectCase,
  onOpenOnboardingWizard,
  onRefresh,
  onLogWhatsApp,
  mode = 'ambos',
}) => {
  const isAssistente = role === 'assistente';
  const isAdmin = role === 'admin';
  const canManageClients = role === 'admin' || role === 'consultor';

  const [subView, setSubView] = useState<'casos' | 'clientes'>(mode === 'clientes' ? 'clientes' : 'casos');
  useEffect(() => {
    if (mode === 'clientes') setSubView('clientes');
    else if (mode === 'casos') setSubView('casos');
  }, [mode]);
  const [casesLayout, setCasesLayout] = useState<'lista' | 'kanban'>('lista');
  const [quickDrawerClientId, setQuickDrawerClientId] = useState<string | null>(null);
  const [quickDrawerCaseId, setQuickDrawerCaseId] = useState<string | null>(null);
  const [inlineSavingCaseId, setInlineSavingCaseId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [caseTab, setCaseTab] = useState<CaseTab>('resumo');
  const [showCaseHeaderDetails, setShowCaseHeaderDetails] = useState(false);
  const [showCaseMoreActions, setShowCaseMoreActions] = useState(false);
  const [showMoreCaseTabs, setShowMoreCaseTabs] = useState(false);
  const [showCaseListFilters, setShowCaseListFilters] = useState(false);
  useEffect(() => {
    setShowCaseHeaderDetails(false);
    setShowCaseMoreActions(false);
    setShowMoreCaseTabs(false);
  }, [selectedCaseId]);
  useEffect(() => {
    if (requestedCaseTab && requestedCaseTab.caseId === selectedCaseId) {
      setCaseTab(requestedCaseTab.tab);
    }
  }, [requestedCaseTab, selectedCaseId]);

  const quickDrawerClient = useMemo(
    () => (quickDrawerClientId ? clients.find((c) => c.id === quickDrawerClientId) || null : null),
    [clients, quickDrawerClientId],
  );
  const quickDrawerCase = useMemo(
    () => (quickDrawerCaseId ? cases.find((c) => c.id === quickDrawerCaseId) || null : null),
    [cases, quickDrawerCaseId],
  );

  const handleInlineCasePatch = async (
    targetCase: Case,
    patch: Partial<Pick<Case, 'statusSermig' | 'etapaPipeline' | 'prioridade'>>,
    campoLabel: string,
  ) => {
    setInlineSavingCaseId(targetCase.id);
    try {
      await saveDocumentAudited(
        'cases',
        targetCase.id,
        {
          ...targetCase,
          ...patch,
          updatedAt: new Date().toISOString(),
        },
        false,
        role,
        campoLabel,
        (targetCase as unknown as Record<string, unknown>)[campoLabel],
      );
      setFeedback(`Processo "${targetCase.titulo}" atualizado rapidamente.`);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível atualizar o processo.');
    } finally {
      setInlineSavingCaseId(null);
    }
  };
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pushTipo, setPushTipo] = useState<ClientNotificationType>('geral');
  const [pushTitle, setPushTitle] = useState('');
  const [pushMessage, setPushMessage] = useState('');
  const [pushSending, setPushSending] = useState(false);
  const [chatReplyMsg, setChatReplyMsg] = useState('');
  const [chatReplyDocId, setChatReplyDocId] = useState('');
  const [chatReplySendPush, setChatReplySendPush] = useState(true);
  const [chatReplySending, setChatReplySending] = useState(false);

  // Filtros de Clientes e Casos
  const [clientPortalFilter, setClientPortalFilter] = useState<'all' | 'liberado' | 'pendente' | 'sem_gmail'>('all');
  const [clientPassportFilter, setClientPassportFilter] = useState<'all' | 'expiring_12m'>('all');
  const [clientPendingFilter, setClientPendingFilter] = useState<'all' | 'com_pendencias'>('all');
  const [showArchivedClients, setShowArchivedClients] = useState(false);

  const [caseStageFilter, setCaseStageFilter] = useState<string>('all');
  const [casePriorityFilter, setCasePriorityFilter] = useState<string>('all');
  const [caseSermigFilter, setCaseSermigFilter] = useState<string>('all');
  const [caseVisaFilter, setCaseVisaFilter] = useState<string>('all');
  const [caseCriticalOnly, setCaseCriticalOnly] = useState(false);

  // Modais de criação e dossiê
  const [clientModalOpen, setClientModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Partial<Client> | null>(null);
  const [dossierClientId, setDossierClientId] = useState<string | null>(null);
  const [contractModalOpen, setContractModalOpen] = useState(false);
  const [contractModalInit, setContractModalInit] = useState<{ clientId?: string; caseId?: string }>({});
  const [legalModalOpen, setLegalModalOpen] = useState(false);
  const [csvImportOpen, setCsvImportOpen] = useState(false);
  const [csvRawText, setCsvRawText] = useState('');
  const [csvImporting, setCsvImporting] = useState(false);

  const [caseModalOpen, setCaseModalOpen] = useState(false);

  useEffect(() => {
    if (!requestedMacroStageFilter) return;
    setSubView('casos');
    if (requestedMacroStageFilter.stageId === 'all') {
      setCaseStageFilter('all');
    } else {
      setCaseStageFilter(`macro:${requestedMacroStageFilter.stageId}`);
    }
  }, [requestedMacroStageFilter]);

  useEffect(() => {
    if (!requestedQuickAction) return;
    if (requestedQuickAction.action === 'new_case') {
      setSubView('casos');
      setCaseModalOpen(true);
    } else if (requestedQuickAction.action === 'new_client' && canManageClients) {
      setSubView('clientes');
      setEditingClient({
        nomeCompleto: '',
        cpf: '',
        email: '',
        whatsapp: '',
        portalLiberado: false,
        statusAcessoPortal: 'Pendente liberação',
      });
      setClientModalOpen(true);
    }
  }, [requestedQuickAction, canManageClients]);

  // Override de bloqueio mínimo de protocolo & Encerramento de caso
  const [overrideModal, setOverrideModal] = useState<{ targetStage: number; reasons: string[]; justificativa: string } | null>(null);
  const [closeCaseModalOpen, setCloseCaseModalOpen] = useState(false);
  const [closeCaseReason, setCloseCaseReason] = useState('');
  const [sermigStatusNote, setSermigStatusNote] = useState('');
  const [uploadingProtocolo, setUploadingProtocolo] = useState(false);

  // IA e Cronograma na ficha do caso
  const [aiParecerLoading, setAiParecerLoading] = useState(false);
  const [aiParecerProgress, setAiParecerProgress] = useState<string | null>(null);
  const [aiParecerError, setAiParecerError] = useState<string | null>(null);
  const [savingParecer, setSavingParecer] = useState(false);
  const [parecerFoco, setParecerFoco] = useState('');
  const [copiedParecerId, setCopiedParecerId] = useState<string | null>(null);
  const [parecerDraft, setParecerDraft] = useState<(AiResponseMeta & {
    enquadramentoLegal: string;
    elegibilidadeRiscos: string;
    fundamentacaoNormativa: string;
    recomendacoes: string;
    notaGeral: number;
    liberadoAoCliente: boolean;
  }) | null>(null);

  const [dataAlvoProtocolo, setDataAlvoProtocolo] = useState(() => {
    const d = new Date(Date.now() + 45 * 86400000);
    return toIsoDate(d);
  });
  const [printMode, setPrintMode] = useState<'relacao' | 'apostila' | 'pacote' | 'dossie_caso' | null>(null);
  const [casePdfBusy, setCasePdfBusy] = useState(false);
  const [aiDocLoadingId, setAiDocLoadingId] = useState<string | null>(null);
  const [aiDocProgress, setAiDocProgress] = useState<string | null>(null);
  const [aiDocError, setAiDocError] = useState<string | null>(null);
  const [uploadingDocId, setUploadingDocId] = useState<string | null>(null);

  // Filtros, seleção em lote, modal completo e preview na aba Documentos
  const [docPersonFilter, setDocPersonFilter] = useState<string>('Todos');
  const [docStatusFilter, setDocStatusFilter] = useState<string>('Todos');
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [zipBusy, setZipBusy] = useState(false);
  const [previewDocModal, setPreviewDocModal] = useState<CaseDocument | null>(null);
  const resolvedPreviewModalUrl = useResolvedDocumentPreviewUrl(previewDocModal?.arquivoUrl);
  const [liveCaseDocsState, setLiveCaseDocsState] = useState<{ caseId: string; docs: CaseDocument[] } | null>(null);
  const [docModalOpen, setDocModalOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<Partial<CaseDocument> | null>(null);
  const [staffScannerTargetDoc, setStaffScannerTargetDoc] = useState<CaseDocument | null>(null);

  useEffect(() => {
    if (!selectedCaseId) {
      setParecerDraft(null);
      return;
    }
    const cached = loadAiDraftCache<
      AiResponseMeta & {
        enquadramentoLegal: string;
        elegibilidadeRiscos: string;
        fundamentacaoNormativa: string;
        recomendacoes: string;
        notaGeral: number;
        liberadoAoCliente: boolean;
      }
    >(`parecer_${selectedCaseId}`);
    setParecerDraft(cached);
    setAiParecerError(null);
    setAiDocError(null);
    setSelectedDocIds([]);
    setDocPersonFilter('Todos');
    setDocStatusFilter('Todos');
    setChatReplyMsg('');
    setChatReplyDocId('');
  }, [selectedCaseId]);

  const updateParecerDraft = (
    next:
      | (AiResponseMeta & {
          enquadramentoLegal: string;
          elegibilidadeRiscos: string;
          fundamentacaoNormativa: string;
          recomendacoes: string;
          notaGeral: number;
          liberadoAoCliente: boolean;
        })
      | null,
  ) => {
    setParecerDraft(next);
    if (selectedCaseId) {
      if (next) saveAiDraftCache(`parecer_${selectedCaseId}`, next);
      else clearAiDraftCache(`parecer_${selectedCaseId}`);
    }
  };

  // Formulários internos da Ficha do Caso
  const [depForm, setDepForm] = useState({
    nomeCompleto: '',
    parentesco: 'Cônjuge' as Dependent['parentesco'],
    idade: '',
    estudante: false,
    passaporteNumero: '',
    passaporteValidade: '',
  });
  const [newDocName, setNewDocName] = useState('');
  const [newDocPessoa, setNewDocPessoa] = useState('Titular');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskPrazo, setNewTaskPrazo] = useState('');
  const [newDeadlineTitle, setNewDeadlineTitle] = useState('');
  const [newDeadlineTipo, setNewDeadlineTipo] = useState<Deadline['tipo']>('Validade Documento');
  const [newDeadlineDate, setNewDeadlineDate] = useState('');
  const [newAptTitle, setNewAptTitle] = useState('');
  const [newAptDate, setNewAptDate] = useState('');
  const [newAptTipo, setNewAptTipo] = useState<Appointment['tipo']>('Conferência Documental');

  // Comunicação
  const [commTplId, setCommTplId] = useState(messageTemplates[0]?.id || '');
  const [commMsg, setCommMsg] = useState('');
  const [commCanal, setCommCanal] = useState<CommunicationLog['canal']>('WhatsApp');

  // Financeiro do caso (Admin/Consultor)
  const [finContractValor, setFinContractValor] = useState<string>('');
  const [finContractMoeda, setFinContractMoeda] = useState<CurrencyCode>('BRL');
  const [finContractLiberado, setFinContractLiberado] = useState(false);

  // Modal unificado de confirmação para exclusões em todas as etapas/abas
  type DeleteTarget =
    | { kind: 'case'; item: Case; label: string }
    | { kind: 'client'; item: Client; label: string }
    | { kind: 'dependent'; item: Dependent; label: string }
    | { kind: 'document'; item: CaseDocument; label: string }
    | { kind: 'assessment'; item: ViabilityAssessment; label: string }
    | { kind: 'budget'; item: Budget; label: string }
    | { kind: 'financialRecord'; item: FinancialRecord; label: string }
    | { kind: 'task'; item: Task; label: string }
    | { kind: 'deadline'; item: Deadline; label: string }
    | { kind: 'appointment'; item: Appointment; label: string }
    | { kind: 'communication'; item: CommunicationLog; label: string };

  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);

  const clientMap = useMemo(() => new Map(clients.map((c) => [c.id, c])), [clients]);
  const dossierClient = useMemo(
    () => clients.find((c) => c.id === dossierClientId) || null,
    [clients, dossierClientId],
  );
  const activeCase = useMemo(() => cases.find((c) => c.id === selectedCaseId) || null, [cases, selectedCaseId]);
  const activeClient = useMemo(() => (activeCase ? clientMap.get(activeCase.clientId) || null : null), [activeCase, clientMap]);

  const handleConfirmDeleteTarget = async () => {
    if (!deleteTarget) return;
    setErrorMsg(null);
    try {
      switch (deleteTarget.kind) {
        case 'case': {
          const removed = await deleteCaseCascadeAudited({
            caseItem: deleteTarget.item,
            caseFinancials,
            caseDocuments: docs,
            tasks,
            deadlines,
            appointments,
            communicationLogs,
            viabilityAssessments,
            budgets,
            financialRecords,
            generatedDocuments,
            role,
          });
          if (selectedCaseId === deleteTarget.item.id) {
            onSelectCase(null);
          }
          setFeedback(`Processo "${deleteTarget.label}" excluído (${removed} registro(s) vinculado(s) removido(s)) com auditoria.`);
          break;
        }
        case 'client': {
          const removed = await deleteClientCascadeAudited({
            client: deleteTarget.item,
            dependents,
            cases,
            caseFinancials,
            caseDocuments: docs,
            tasks,
            deadlines,
            appointments,
            communicationLogs,
            viabilityAssessments,
            budgets,
            financialRecords,
            generatedDocuments: generatedDocuments || [],
            role,
          });
          if (activeCase?.clientId === deleteTarget.item.id) {
            onSelectCase(null);
          }
          if (dossierClientId === deleteTarget.item.id) {
            setDossierClientId(null);
          }
          setFeedback(`Cliente "${deleteTarget.label}" excluído (${removed} registro(s) vinculado(s) removido(s)) com auditoria.`);
          break;
        }
        case 'dependent': {
          await deleteDocumentAudited('dependents', deleteTarget.item.id, role, deleteTarget.item);
          setFeedback(`Dependente "${deleteTarget.label}" excluído com auditoria.`);
          break;
        }
        case 'document': {
          await deleteCaseDocumentAudited(deleteTarget.item, role);
          setFeedback(`Documento "${deleteTarget.label}" excluído com auditoria.`);
          break;
        }
        case 'assessment': {
          await deleteDocumentAudited('viabilityAssessments', deleteTarget.item.id, role, deleteTarget.item);
          setFeedback(`Parecer "${deleteTarget.label}" excluído com auditoria.`);
          break;
        }
        case 'budget': {
          await deleteDocumentAudited('budgets', deleteTarget.item.id, role, deleteTarget.item);
          setFeedback(`Orçamento "${deleteTarget.label}" excluído com auditoria.`);
          break;
        }
        case 'financialRecord': {
          await deleteDocumentAudited('financialRecords', deleteTarget.item.id, role, deleteTarget.item);
          setFeedback(`Lançamento "${deleteTarget.label}" excluído com auditoria.`);
          break;
        }
        case 'task': {
          await deleteDocumentAudited('tasks', deleteTarget.item.id, role, deleteTarget.item);
          setFeedback(`Tarefa "${deleteTarget.label}" excluída com auditoria.`);
          break;
        }
        case 'deadline': {
          await deleteDocumentAudited('deadlines', deleteTarget.item.id, role, deleteTarget.item);
          setFeedback(`Prazo "${deleteTarget.label}" excluído com auditoria.`);
          break;
        }
        case 'appointment': {
          await deleteDocumentAudited('appointments', deleteTarget.item.id, role, deleteTarget.item);
          setFeedback(`Reunião "${deleteTarget.label}" excluída com auditoria.`);
          break;
        }
        case 'communication': {
          await deleteDocumentAudited('communicationLogs', deleteTarget.item.id, role, deleteTarget.item);
          setFeedback(`Registro de comunicação "${deleteTarget.label}" excluído com auditoria.`);
          break;
        }
      }
      setDeleteTarget(null);
      await onRefresh();
    } catch (err) {
      throw new Error(
        translateAppError(err, {
          source: 'painel-clientes-delete',
          operation: 'delete',
        }).message,
      );
    }
  };

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      if (!showArchivedClients && c.arquivado) return false;
      if (clientPortalFilter === 'liberado' && !c.portalLiberado) return false;
      if (clientPortalFilter === 'pendente' && c.portalLiberado) return false;
      if (clientPortalFilter === 'sem_gmail') {
        const provider = classifyClientEmailProvider(c.email);
        if (!provider.isValid || provider.isGoogleDomain) return false;
      }
      if (clientPassportFilter === 'expiring_12m') {
        const days = daysUntilDate(c.passaporte?.validade);
        if (days === null || days > 365) return false;
      }
      if (clientPendingFilter === 'com_pendencias') {
        const hasPendingDoc = docs.some((d) => d.clientId === c.id && d.status !== 'Aprovado');
        if (!hasPendingDoc) return false;
      }
      if (!q) return true;
      return (
        c.nomeCompleto.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.cpf || '').includes(q) ||
        normalizeDigits(c.whatsapp).includes(normalizeDigits(q) || '__none__')
      );
    });
  }, [clients, search, showArchivedClients, clientPortalFilter, clientPassportFilter, clientPendingFilter, docs]);

  const filteredCases = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cases.filter((c) => {
      if (caseStageFilter !== 'all') {
        if (caseStageFilter.startsWith('macro:')) {
          const macroId = caseStageFilter.slice(6);
          if (getMacroStageForCase(c).id !== macroId) return false;
        } else if (String(c.etapaPipeline) !== caseStageFilter) {
          return false;
        }
      }
      if (casePriorityFilter !== 'all' && c.prioridade !== casePriorityFilter) return false;
      if (caseSermigFilter !== 'all' && c.statusSermig !== caseSermigFilter) return false;
      if (caseVisaFilter !== 'all' && c.visaCategoryId !== caseVisaFilter) return false;
      if (caseCriticalOnly) {
        const hasCritical = deadlines.some((d) => {
          if (d.caseId !== c.id || d.concluido) return false;
          const rem = daysUntilDate(d.dataLimite);
          return rem !== null && rem <= 30;
        });
        if (!hasCritical) return false;
      }
      if (!q) return true;
      const cl = clientMap.get(c.clientId);
      return (
        c.titulo.toLowerCase().includes(q) ||
        (cl?.nomeCompleto || '').toLowerCase().includes(q) ||
        (c.numeroPedidoSermig || '').toLowerCase().includes(q)
      );
    });
  }, [
    cases,
    clientMap,
    search,
    caseStageFilter,
    casePriorityFilter,
    caseSermigFilter,
    caseVisaFilter,
    caseCriticalOnly,
    deadlines,
  ]);

  // ===========================================================================
  // Handlers de Cliente
  // ===========================================================================
  const openNewClientModal = () => {
    setEditingClient({
      id: makeId('cli'),
      nomeCompleto: '',
      cpf: '',
      email: '',
      whatsapp: '',
      nacionalidade: 'Brasileira',
      profissao: '',
      enderecoCompleto: '',
      portalLiberado: false,
      statusAcessoPortal: 'Não solicitado',
      modalidadeConsultoria: 'completa',
      createdAt: new Date().toISOString(),
    });
    setClientModalOpen(true);
  };

  const handleSaveClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClient || !canManageClients) return;
    setErrorMsg(null);
    const trimmedName = (editingClient.nomeCompleto || '').trim();
    const trimmedEmail = (editingClient.email || '').trim().toLowerCase();
    if (trimmedName.length < 2) {
      setErrorMsg('Informe o nome completo do cliente (mínimo 2 caracteres).');
      return;
    }
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setErrorMsg('Informe um e-mail válido para o cliente.');
      return;
    }
    const cpfDigits = normalizeDigits(editingClient.cpf);
    if (cpfDigits && !isValidCPF(cpfDigits)) {
      setErrorMsg('CPF inválido pelos dígitos verificadores. Corrija ou deixe em branco.');
      return;
    }
    const isNew = !clients.some((c) => c.id === editingClient.id);
    const chosenModality: PaidConsultancyModality = normalizePaidModality(editingClient.modalidadeConsultoria);
    const payload: Client = {
      ...editingClient,
      id: editingClient.id || makeId('cli'),
      nomeCompleto: trimmedName,
      cpf: editingClient.cpf || '',
      email: trimmedEmail,
      whatsapp: (editingClient.whatsapp || '').trim(),
      nacionalidade: editingClient.nacionalidade || 'Brasileira',
      profissao: editingClient.profissao || '',
      enderecoCompleto: editingClient.enderecoCompleto || '',
      estadoCivil: editingClient.estadoCivil || '',
      objetivoChile: editingClient.objetivoChile || '',
      portalLiberado: Boolean(editingClient.portalLiberado),
      statusAcessoPortal: editingClient.portalLiberado ? 'Liberado' : editingClient.statusAcessoPortal || 'Não solicitado',
      modalidadeConsultoria: chosenModality,
      simuladorSermigLiberado: Boolean(editingClient.simuladorSermigLiberado),
      observacoes: editingClient.observacoes || '',
      createdAt: editingClient.createdAt || new Date().toISOString(),
    };
    try {
      await saveDocumentAudited('clients', payload.id, payload as unknown as Record<string, unknown>, isNew, role, 'cliente');
      const syncRes = await setClientPortalAccessAudited({
        client: payload,
        portalLiberado: payload.portalLiberado,
        modalidadeConsultoria: chosenModality,
        role,
      });
      const emailProvider = classifyClientEmailProvider(payload.email);
      setClientModalOpen(false);
      setEditingClient(null);
      setFeedback(
        `Cliente "${payload.nomeCompleto}" salvo (${CONSULTANCY_PLANS[chosenModality].nome}). ${
          payload.portalLiberado
            ? syncRes.userLinked
              ? 'Portal liberado e conta do cliente sincronizada!'
              : !emailProvider.isGoogleDomain && emailProvider.isValid
                ? 'Portal liberado! Como o e-mail não é Gmail, oriente o cliente a clicar em "Criar cadastro" em /acompanhar com este mesmo e-mail.'
                : 'Portal liberado! Ativará automaticamente no 1º acesso do cliente (Google ou cadastro com senha).'
            : 'Portal mantido como pendente.'
        }`,
      );
      await onRefresh();
    } catch (err) {
      const translated = translateAppError(err, { path: `clients/${payload.id}` });
      setErrorMsg(
        translated.actionHint
          ? `${translated.title}: ${translated.message} ${translated.actionHint}`
          : translated.message,
      );
    }
  };

  const handleTogglePortalCliente = async (cl: Client) => {
    if (!canManageClients) return;
    const nextLib = !cl.portalLiberado;
    const modality = normalizePaidModality(cl.modalidadeConsultoria);
    const res = await setClientPortalAccessAudited({
      client: cl,
      portalLiberado: nextLib,
      modalidadeConsultoria: modality,
      role,
    });
    const emailProvider = classifyClientEmailProvider(cl.email);
    setFeedback(
      nextLib
        ? `Portal LIBERADO para ${cl.nomeCompleto} (${CONSULTANCY_PLANS[modality].nome}). ${
            res.userLinked
              ? 'Conta do cliente sincronizada imediatamente.'
              : !emailProvider.isGoogleDomain && emailProvider.isValid
                ? 'Cliente sem Gmail: basta criar senha em /acompanhar com este e-mail e confirmar o link recebido.'
                : 'Será ativado automaticamente assim que o cliente entrar com este e-mail (Google ou senha).'
          }`
        : `Acesso ao Portal bloqueado para ${cl.nomeCompleto}.`,
    );
    await onRefresh();
  };

  const handleChangeClientModality = async (cl: Client, nextModality: PaidConsultancyModality) => {
    if (!canManageClients) return;
    await setClientPortalAccessAudited({
      client: cl,
      portalLiberado: cl.portalLiberado,
      modalidadeConsultoria: nextModality,
      role,
    });
    setFeedback(`Modalidade de ${cl.nomeCompleto} alterada para ${CONSULTANCY_PLANS[nextModality].nome}.`);
    await onRefresh();
  };

  const handleSendPortalInvite = async (cl: Client) => {
    const portalUrl = `${window.location.origin}/acompanhar`;
    const modality = normalizePaidModality(cl.modalidadeConsultoria);
    const msg = buildClientPortalInviteMessage({
      clientName: cl.nomeCompleto,
      clientEmail: cl.email,
      modalityName: CONSULTANCY_PLANS[modality].nome,
      portalUrl,
    });
    if (cl.whatsapp) {
      openExternalSafe(buildWhatsAppUrl(cl.whatsapp, msg));
    }
    const nowIso = new Date().toISOString();
    await setClientPortalAccessAudited({
      client: cl,
      portalLiberado: true,
      modalidadeConsultoria: modality,
      role,
      extraClientFields: { conviteEnviadoEm: nowIso },
    });
    await onLogWhatsApp(cl.id, undefined, 'Convite Portal do Cliente', msg);
    const provider = classifyClientEmailProvider(cl.email);
    setFeedback(
      `Convite enviado e Portal LIBERADO para ${cl.nomeCompleto} (${CONSULTANCY_PLANS[modality].nome}).${
        !provider.isGoogleDomain && provider.isValid
          ? ' Instrução passo a passo de acesso sem Gmail incluída na mensagem.'
          : ''
      }`,
    );
    await onRefresh();
  };

  const handleCopyPortalInstructions = async (cl: Client) => {
    const portalUrl = `${window.location.origin}/acompanhar`;
    const modality = normalizePaidModality(cl.modalidadeConsultoria);
    const msg = buildClientPortalInviteMessage({
      clientName: cl.nomeCompleto,
      clientEmail: cl.email,
      modalityName: CONSULTANCY_PLANS[modality].nome,
      portalUrl,
    });
    try {
      await navigator.clipboard.writeText(msg);
      setFeedback(`Instruções de acesso de ${cl.nomeCompleto} copiadas para a área de transferência.`);
    } catch {
      setErrorMsg('Não foi possível copiar automaticamente. Use o botão Convite ou o Dossiê do cliente.');
    }
  };

  // CSV Import Parsing & Bulk Creation
  const parsedCsvPreview = useMemo(() => {
    const lines = csvRawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return [];
    const startIdx = lines[0].toLowerCase().includes('nome') && lines[0].toLowerCase().includes('email') ? 1 : 0;
    const rows: {
      rowNum: number;
      nomeCompleto: string;
      email: string;
      whatsapp: string;
      cpf: string;
      status: 'valido' | 'duplicado' | 'invalido';
      motivo?: string;
    }[] = [];

    for (let i = startIdx; i < lines.length; i += 1) {
      const sep = lines[i].includes(';') ? ';' : ',';
      const cols = lines[i].split(sep).map((c) => c.replace(/^"|"$/g, '').trim());
      const nomeCompleto = cols[0] || '';
      const email = (cols[1] || '').toLowerCase();
      const whatsapp = cols[2] || '';
      const cpf = cols[3] ? maskCPF(cols[3]) : '';
      if (!nomeCompleto || !email.includes('@')) {
        rows.push({ rowNum: i + 1, nomeCompleto, email, whatsapp, cpf, status: 'invalido', motivo: 'Nome ou e-mail inválido' });
        continue;
      }
      if (cpf && !isValidCPF(cpf)) {
        rows.push({ rowNum: i + 1, nomeCompleto, email, whatsapp, cpf, status: 'invalido', motivo: 'CPF inválido' });
        continue;
      }
      const dup = clients.find(
        (c) =>
          c.email.toLowerCase() === email ||
          (cpf && normalizeDigits(c.cpf) === normalizeDigits(cpf)) ||
          (whatsapp && normalizeDigits(c.whatsapp) && normalizeDigits(c.whatsapp) === normalizeDigits(whatsapp)),
      );
      if (dup) {
        rows.push({ rowNum: i + 1, nomeCompleto, email, whatsapp, cpf, status: 'duplicado', motivo: `Já existe: ${dup.nomeCompleto}` });
        continue;
      }
      rows.push({ rowNum: i + 1, nomeCompleto, email, whatsapp: maskPhoneBR(whatsapp) || whatsapp, cpf, status: 'valido' });
    }
    return rows;
  }, [csvRawText, clients]);

  const handleConfirmCsvImport = async () => {
    const validRows = parsedCsvPreview.filter((r) => r.status === 'valido');
    if (validRows.length === 0 || !canManageClients) return;
    setCsvImporting(true);
    try {
      for (const r of validRows) {
        const id = makeId('cli');
        const payload: Client = {
          id,
          nomeCompleto: r.nomeCompleto,
          email: r.email,
          whatsapp: r.whatsapp || '+55 (00) 00000-0000',
          cpf: r.cpf,
          nacionalidade: 'Brasileira',
          portalLiberado: false,
          statusAcessoPortal: 'Não solicitado',
          createdAt: new Date().toISOString(),
        };
        await saveDocumentAudited('clients', id, payload as unknown as Record<string, unknown>, true, role, 'importar_csv');
      }
      setCsvImportOpen(false);
      setCsvRawText('');
      setFeedback(`${validRows.length} cliente(s) importado(s) com sucesso!`);
      await onRefresh();
    } finally {
      setCsvImporting(false);
    }
  };

  // ===========================================================================
  // Handlers de Caso
  // ===========================================================================
  const createChecklistForCase = async (caseId: string, clientId: string, visaCatId: string) => {
    const reqs = visaRequirements.filter((r) => r.visaCategoryId === visaCatId);
    const deps = dependents.filter((d) => d.clientId === clientId);
    const pessoas = ['Titular', ...deps.map((d) => d.nomeCompleto)];
    const sched = gerarCronogramaEmissao(reqs, dataAlvoProtocolo);
    let created = 0;

    for (const pessoa of pessoas) {
      const targetReqs =
        pessoa === 'Titular'
          ? sched
          : gerarCronogramaEmissao(
              visaRequirements.filter((r) => r.visaCategoryId === 'fluxo_dependente'),
              dataAlvoProtocolo,
            );
      const listToUse = targetReqs.length > 0 ? targetReqs : sched;
      for (const item of listToUse) {
        const docId = makeId('doc');
        const newDoc: CaseDocument = {
          id: docId,
          caseId,
          clientId,
          pessoa,
          visaRequirementId: item.requirement.id,
          nomeDocumento: item.requirement.nomeDocumento,
          categoriaDoc: item.requirement.categoriaDoc,
          etapaEsteira: '1 Aguardando Envio',
          ordemEmissao: item.ordem,
          prazoSugeridoEmissao: item.dataSugeridaIso,
          status: 'Pendente',
          validadeDias: item.requirement.validadeDias,
          apostilado: false,
          traduzido: false,
          exigeApostila: item.requirement.exigeApostila,
          exigeTraducao: item.requirement.exigeTraducao,
          obrigatorio: item.requirement.obrigatorio,
          peso: item.requirement.peso,
          versao: 1,
        };
        await saveDocumentAudited('caseDocuments', docId, newDoc as unknown as Record<string, unknown>, true, role, 'gerar_checklist');
        created += 1;
      }
    }
    return created;
  };

  const emitClientProcessAlert = async (params: {
    caseObj: Case;
    tipo: ClientNotificationType;
    titulo: string;
    mensagem: string;
    etapaPipeline?: number;
    statusSermig?: string;
  }) => {
    try {
      return await notifyClientProcessUpdate({
        clientId: params.caseObj.clientId,
        caseId: params.caseObj.id,
        tipo: params.tipo,
        titulo: params.titulo,
        mensagem: params.mensagem,
        etapaPipeline: params.etapaPipeline,
        statusSermig: params.statusSermig,
        linkDestino: '/portal',
        criadoPorUid: userProfile.uid,
        criadoPorNome: userProfile.nome || userProfile.email,
      });
    } catch {
      return null;
    }
  };

  const handleSaveCaseField = async (patch: Partial<Case>, fieldLabel = 'atualizacao_caso') => {
    if (!activeCase) return;
    const prevStage = activeCase.etapaPipeline;
    const prevViabReleased = Boolean(activeCase.relatorioViabilidadeLiberado);
    const updated: Case = { ...activeCase, ...patch };
    delete (updated as unknown as Record<string, unknown>).valorContrato;
    await saveDocumentAudited('cases', activeCase.id, updated as unknown as Record<string, unknown>, false, role, fieldLabel, activeCase);

    let extraNotice = '';
    if (typeof patch.etapaPipeline === 'number' && patch.etapaPipeline !== prevStage) {
      const stageMeta = PIPELINE_STAGES.find((s) => s.numero === patch.etapaPipeline);
      const res = await emitClientProcessAlert({
        caseObj: updated,
        tipo: 'etapa_pipeline',
        titulo: `Processo avançou para Etapa ${patch.etapaPipeline}: ${stageMeta?.nome || 'Atualização'}`,
        mensagem: `Seu processo "${updated.titulo}" avançou para a Etapa ${patch.etapaPipeline} (${stageMeta?.nome || 'Nova etapa'}). Acesse o Portal do Cliente para acompanhar os próximos passos.`,
        etapaPipeline: patch.etapaPipeline,
      });
      if (res?.pushResult.sentCount) {
        extraNotice = ` (Alerta enviado ao Portal e via Push para ${res.pushResult.sentCount} dispositivo(s)).`;
      } else if (res) {
        extraNotice = ' (Alerta registrado no Portal do Cliente).';
      }
    } else if (patch.relatorioViabilidadeLiberado === true && !prevViabReleased) {
      await emitClientProcessAlert({
        caseObj: updated,
        tipo: 'parecer',
        titulo: 'Parecer Técnico de Viabilidade disponível',
        mensagem: `O Parecer Técnico do seu processo "${updated.titulo}" foi liberado para consulta e exportação em PDF no Portal do Cliente.`,
      });
      extraNotice = ' (Cliente notificado no Portal).';
    }

    setFeedback(`Dados do caso atualizados.${extraNotice}`);
    await onRefresh();
  };

  const handleSermigStatusChange = async (nextStatus: Case['statusSermig'], note?: string) => {
    if (!activeCase) return;
    const statusChanged = nextStatus !== activeCase.statusSermig;
    const cleanNote = note?.trim();
    const entry = {
      status: nextStatus,
      data: new Date().toISOString(),
      nota: cleanNote || undefined,
      autor: userProfile.nome || userProfile.email,
    };
    const nextHist = [...(activeCase.historicoStatusSermig || []), entry];
    await handleSaveCaseField({ statusSermig: nextStatus, historicoStatusSermig: nextHist }, 'statusSermig');
    if (statusChanged || cleanNote) {
      await emitClientProcessAlert({
        caseObj: { ...activeCase, statusSermig: nextStatus },
        tipo: 'status_sermig',
        titulo: `Status SERMIG atualizado: ${nextStatus}`,
        mensagem: cleanNote
          ? `Nova atualização do SERMIG no processo "${activeCase.titulo}" (${nextStatus}): ${cleanNote}`
          : `O status do seu processo "${activeCase.titulo}" no SERMIG foi atualizado para "${nextStatus}".`,
        statusSermig: nextStatus,
      });
    }
    setSermigStatusNote('');
  };

  // Assinatura em tempo real dos documentos do processo aberto (evita atraso de cache para envios do cliente)
  useEffect(() => {
    if (!activeCase?.id) {
      setLiveCaseDocsState(null);
      return;
    }
    const targetCaseId = activeCase.id;
    const unsub = subscribeCaseDocumentsForCase(targetCaseId, (liveItems) => {
      setLiveCaseDocsState({ caseId: targetCaseId, docs: liveItems });
    });
    return () => {
      unsub();
    };
  }, [activeCase?.id]);

  // Dados filtrados do caso ativo (prioriza snapshot em tempo real do Firestore quando disponível)
  const caseDocs = useMemo(() => {
    if (!activeCase) return [];
    if (liveCaseDocsState && liveCaseDocsState.caseId === activeCase.id) {
      return liveCaseDocsState.docs;
    }
    return docs.filter((d) => d.caseId === activeCase.id);
  }, [docs, activeCase, liveCaseDocsState]);
  const caseDependents = useMemo(
    () => (activeCase ? dependents.filter((d) => d.clientId === activeCase.clientId) : []),
    [dependents, activeCase],
  );
  const caseTasks = useMemo(() => (activeCase ? tasks.filter((t) => t.caseId === activeCase.id) : []), [tasks, activeCase]);
  const caseDeadlines = useMemo(
    () => (activeCase ? deadlines.filter((d) => d.caseId === activeCase.id) : []),
    [deadlines, activeCase],
  );
  const caseAppointments = useMemo(
    () => (activeCase ? appointments.filter((a) => a.caseId === activeCase.id) : []),
    [appointments, activeCase],
  );
  const caseComms = useMemo(
    () => (activeCase ? communicationLogs.filter((l) => l.caseId === activeCase.id || l.clientId === activeCase.clientId) : []),
    [communicationLogs, activeCase],
  );
  const caseChatLogs = useMemo(() => sortChatMessagesChronologically(caseComms), [caseComms]);
  const caseUnreadChatCount = useMemo(() => countUnreadChatForStaff(caseChatLogs), [caseChatLogs]);

  useEffect(() => {
    if (activeCase && caseTab === 'comunicacao' && caseUnreadChatCount > 0) {
      void markStaffChatQuestionsRead(caseChatLogs).catch(() => undefined);
    }
  }, [activeCase, caseTab, caseUnreadChatCount, caseChatLogs]);
  const caseAssessments = useMemo(
    () => (activeCase ? viabilityAssessments.filter((v) => v.caseId === activeCase.id).sort((a, b) => b.versao - a.versao) : []),
    [viabilityAssessments, activeCase],
  );
  const caseFinancial = useMemo(
    () => (activeCase && !isAssistente ? caseFinancials.find((f) => f.caseId === activeCase.id) || null : null),
    [caseFinancials, activeCase, isAssistente],
  );
  const caseBudgets = useMemo(
    () => (activeCase && !isAssistente ? budgets.filter((b) => b.caseId === activeCase.id || b.clientId === activeCase.clientId) : []),
    [budgets, activeCase, isAssistente],
  );
  const caseFinRecords = useMemo(
    () => (activeCase && !isAssistente ? financialRecords.filter((f) => f.caseId === activeCase.id || f.clientId === activeCase.clientId) : []),
    [financialRecords, activeCase, isAssistente],
  );
  const caseLogs = useMemo(
    () => (activeCase ? auditLogs.filter((l) => l.entidadeId === activeCase.id || l.depois?.includes(activeCase.id)) : []),
    [auditLogs, activeCase],
  );

  const thermo = useMemo(
    () => calcularTermometroDocumentos(caseDocs, empresa.bloqueioProtocoloMinimo || 100),
    [caseDocs, empresa.bloqueioProtocoloMinimo],
  );

  const activeVisaCategory = useMemo(
    () => visaCategories.find((v) => v.id === activeCase?.visaCategoryId) || null,
    [visaCategories, activeCase],
  );

  const activeCaseLegalSources = useMemo(() => {
    const ids = activeVisaCategory?.legalSourceIds || [];
    if (ids.length > 0) {
      const matched = legalSources.filter((s) => ids.includes(s.id));
      if (matched.length > 0) return matched;
    }
    return legalSources;
  }, [activeVisaCategory, legalSources]);

  const activeVisaReqs = useMemo(() => {
    if (!activeCase?.visaCategoryId) return [];
    return visaRequirements.filter((r) => r.visaCategoryId === activeCase.visaCategoryId);
  }, [visaRequirements, activeCase]);

  const schedulePreview = useMemo(
    () => gerarCronogramaEmissao(activeVisaReqs, dataAlvoProtocolo),
    [activeVisaReqs, dataAlvoProtocolo],
  );

  // ===========================================================================
  // Mudança de etapa com verificação de bloqueio mínimo + contrato + apostilas + tarefas padrão
  // ===========================================================================
  const createDefaultStageTasks = async (targetStage: number, caseObj: Case) => {
    const stageMeta = PIPELINE_STAGES.find((p) => p.numero === targetStage);
    if (!stageMeta) return;
    for (const tarefaNome of stageMeta.tarefasPadrao) {
      if (caseTasks.some((t) => t.titulo === tarefaNome)) continue;
      const tId = makeId('task');
      await saveDocumentAudited(
        'tasks',
        tId,
        {
          id: tId,
          titulo: tarefaNome,
          caseId: caseObj.id,
          clientId: caseObj.clientId,
          prioridade: 'Média',
          status: 'Pendente',
          createdAt: new Date().toISOString(),
        },
        true,
        role,
        'tarefa_etapa',
      );
    }
  };

  const handleStageChange = async (targetStage: number) => {
    if (!activeCase) return;
    setErrorMsg(null);
    if (targetStage >= 7 && !activeCase.overrideProtocoloMinimo) {
      const reasons: string[] = [];
      if (thermo.bloqueadoProtocolo) {
        reasons.push(`Termômetro documental em ${thermo.notaGeral}% (mínimo exigido: ${empresa.bloqueioProtocoloMinimo || 100}%).`);
      }
      const hasSignedContract =
        Boolean(activeCase.dataContrato) ||
        generatedDocuments.some(
          (g) =>
            g.clientId === activeCase.clientId &&
            (!g.caseId || g.caseId === activeCase.id) &&
            (g.tipo === 'contrato' || g.tipo === 'procuracao') &&
            (g.status === 'Assinado' || Boolean(g.assinadoEm)) &&
            !g.canceladoEm,
        );
      if (!hasSignedContract) {
        reasons.push('Nenhum contrato assinado ou data de contrato registrada para o caso.');
      }
      const pendingApostilles = caseDocs.filter((d) => d.obrigatorio && d.exigeApostila && !d.apostilado);
      if (pendingApostilles.length > 0) {
        reasons.push(`${pendingApostilles.length} documento(s) obrigatório(s) ainda aguardam Apostila de Haia.`);
      }
      if (reasons.length > 0) {
        if (!isAdmin) {
          setErrorMsg(
            `Protocolo bloqueado na Etapa ${targetStage}: ${reasons.join(' ')} Somente um Administrador pode autorizar override.`,
          );
          return;
        }
        setOverrideModal({ targetStage, reasons, justificativa: '' });
        return;
      }
    }
    await handleSaveCaseField({ etapaPipeline: targetStage }, 'etapaPipeline');
    await createDefaultStageTasks(targetStage, activeCase);
  };

  const handleConfirmOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!overrideModal || !overrideModal.justificativa.trim() || !activeCase || !isAdmin) return;
    await handleSaveCaseField(
      {
        etapaPipeline: overrideModal.targetStage,
        overrideProtocoloMinimo: {
          autorizadoPor: userProfile.nome || userProfile.email,
          justificativa: overrideModal.justificativa.trim(),
          data: new Date().toISOString(),
        },
      },
      'override_protocolo_minimo',
    );
    await createDefaultStageTasks(overrideModal.targetStage, activeCase);
    setOverrideModal(null);
  };

  const handleGenerateAutomaticDeadlines = async () => {
    if (!activeCase) return;
    let created = 0;
    const ensureDeadline = async (titulo: string, tipo: Deadline['tipo'], dataLimite: string) => {
      if (!dataLimite) return;
      if (deadlines.some((d) => d.caseId === activeCase.id && d.titulo === titulo && d.dataLimite === dataLimite)) return;
      const dlId = makeId('dl');
      await saveDocumentAudited(
        'deadlines',
        dlId,
        {
          id: dlId,
          titulo,
          tipo,
          dataLimite,
          caseId: activeCase.id,
          clientId: activeCase.clientId,
          concluido: false,
        },
        true,
        role,
        'prazo_automatico',
      );
      created += 1;
    };

    for (const d of caseDocs) {
      if (d.dataValidadeCalculada) {
        await ensureDeadline(`Vencimento: ${d.nomeDocumento} (${d.pessoa})`, 'Validade Documento', d.dataValidadeCalculada);
      }
    }
    if (activeClient?.passaporte?.validade) {
      await ensureDeadline(`Validade Passaporte — ${activeClient.nomeCompleto}`, 'Validade Passaporte', activeClient.passaporte.validade);
    }
    for (const dep of caseDependents) {
      if (dep.passaporteValidade) {
        await ensureDeadline(`Validade Passaporte — ${dep.nomeCompleto}`, 'Validade Passaporte', dep.passaporteValidade);
      }
    }
    if (activeCase.dataLimiteEntrada) {
      await ensureDeadline('Data limite de entrada no Chile (90 dias do Estampado)', 'Entrada no Chile 90d', activeCase.dataLimiteEntrada);
    }
    if (activeCase.dataVencimentoResidencia) {
      const dt = parseFlexibleDate(activeCase.dataVencimentoResidencia);
      if (dt) {
        await ensureDeadline('Início janela Prorrogação/Definitiva (90 dias antes)', 'Janela Prorrogação', toIsoDate(new Date(dt.getTime() - 90 * 86400000)));
        await ensureDeadline('Fim janela Prorrogação/Definitiva (10 dias antes)', 'Janela Prorrogação', toIsoDate(new Date(dt.getTime() - 10 * 86400000)));
      }
    }
    if (activeCase.dataProtocolo) {
      const dt = parseFlexibleDate(activeCase.dataProtocolo);
      if (dt) {
        await ensureDeadline('Prazo legal 180 dias SERMIG (Ley 19.880)', 'Prazo Legal 6 Meses SERMIG', toIsoDate(new Date(dt.getTime() + 180 * 86400000)));
      }
    }
    if (activeCase.prazoRequerimento) {
      await ensureDeadline('Prazo Requerimento / Descargos SERMIG', 'Resposta Requerimento/Recurso', activeCase.prazoRequerimento);
    }
    setFeedback(created > 0 ? `${created} prazo(s) automático(s) gerado(s) com sucesso!` : 'Todos os prazos calculáveis já estão cadastrados.');
    await onRefresh();
  };

  const handleDuplicateCaseStructure = async () => {
    if (!activeCase) return;
    const id = makeId('case');
    const clone: Case = {
      id,
      titulo: `${activeCase.titulo} (Cópia estrutura)`,
      clientId: activeCase.clientId,
      consultorId: userProfile.uid,
      tipoServico: activeCase.tipoServico,
      visaCategoryId: activeCase.visaCategoryId,
      etapaPipeline: 2,
      statusSermig: 'Não protocolado',
      portalLiberado: activeCase.portalLiberado,
      relatorioViabilidadeLiberado: false,
      prioridade: activeCase.prioridade,
      createdAt: new Date().toISOString(),
    };
    await saveDocumentAudited('cases', id, clone as unknown as Record<string, unknown>, true, role, 'duplicar_caso');
    for (const d of caseDocs) {
      const dId = makeId('doc');
      const docCopy: CaseDocument = {
        id: dId,
        caseId: id,
        clientId: activeCase.clientId,
        pessoa: d.pessoa,
        visaRequirementId: d.visaRequirementId,
        nomeDocumento: d.nomeDocumento,
        categoriaDoc: d.categoriaDoc,
        etapaEsteira: '1 Aguardando Envio',
        ordemEmissao: d.ordemEmissao,
        status: 'Pendente',
        validadeDias: d.validadeDias,
        apostilado: false,
        traduzido: false,
        exigeApostila: d.exigeApostila,
        exigeTraducao: d.exigeTraducao,
        obrigatorio: d.obrigatorio,
        peso: d.peso,
        versao: 1,
      };
      await saveDocumentAudited('caseDocuments', dId, docCopy as unknown as Record<string, unknown>, true, role, 'duplicar_doc_checklist');
    }
    setFeedback('Estrutura do caso e checklist duplicados sem arquivos pessoais.');
    await onRefresh();
    onSelectCase(id);
  };

  const handleCloseCaseConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCase || !closeCaseReason.trim()) return;
    await handleSaveCaseField(
      {
        etapaPipeline: 15,
        motivoEncerramento: closeCaseReason.trim(),
        encerradoEm: new Date().toISOString(),
      },
      'encerrar_caso',
    );
    setCloseCaseModalOpen(false);
    setCloseCaseReason('');
  };

  // ===========================================================================
  // Parecer Técnico IA (Admin/Consultor)
  // ===========================================================================
  const buildLocalParecerDraft = () => {
    if (!activeCase) return null;
    const activeSources = legalSources.filter((s) => s.statusVigencia !== 'Revogada').slice(0, 6);
    const fundamentacao =
      activeSources.length > 0
        ? activeSources
            .map((s) => `• ${s.titulo}${s.numeroAno ? ` (${s.numeroAno})` : ''}${s.artigos ? ` — ${s.artigos}` : ''}`)
            .join('\n')
        : 'fonte a cadastrar (nenhuma norma vigente vinculada na Base Legal).';
    const nomeCliente = activeClient?.nomeCompleto || 'o(a) requerente';
    const subcat = activeCase.subcategoriaIa || activeCase.tipoServico || 'Residencia Temporal';
    const nota = activeCase.notaViabilidadeGeral || thermo.notaGeral || 85;
    const depCount = caseDependents.length;
    return {
      fallback: true,
      origem: 'regras' as const,
      origemLabel: 'Rascunho estruturado pelas regras locais SERMIG/BCN',
      modeloUsado: 'regras-locais',
      mensagemUsuario:
        'Rascunho preenchido automaticamente com os dados do caso e da Base Legal cadastrada. Revise e edite antes de aprovar.',
      enquadramentoLegal: `Análise preliminar do caso "${activeCase.titulo}" para ${nomeCliente}, enquadrado em ${subcat} (${activeCase.tipoServico || 'Consultoria Migratória'}). Etapa atual: ${activeCase.etapaPipeline}/15 (${activeCase.statusSermig || 'A preparar'}).`,
      elegibilidadeRiscos: `Índice de prontidão documental atual: ${thermo.notaGeral}% (${caseDocs.filter((d) => d.status !== 'Aprovado').length} pendência(s) no checklist). ${
        depCount > 0 ? `Grupo familiar com ${depCount} dependente(s) cadastrado(s) — conferir validade de passaportes e vínculos apostilados.` : 'Processo individual — verificar validade mínima do passaporte (12+ meses) e antecedentes federais apostilados.'
      }`,
      fundamentacaoNormativa: fundamentacao,
      recomendacoes: `1. Conferir todas as pendências do checklist documental antes do protocolo no Portal SERMIG.\n2. Validar apostilamento de Haia e prazos de validade das certidões (especialmente antecedentes PF — 60 dias).\n3. Revisar manualmente este parecer técnico e ajustar os pontos específicos do caso antes de liberar ao cliente.`,
      notaGeral: nota,
      liberadoAoCliente: false,
    };
  };

  const handleApplyLocalParecerFallback = () => {
    const draft = buildLocalParecerDraft();
    if (!draft) return;
    setAiParecerError(null);
    setErrorMsg(null);
    updateParecerDraft(draft);
  };

  const handleGenerateAiParecer = async (forceRefresh = false) => {
    if (!activeCase || isAssistente || aiParecerLoading) return;
    setAiParecerLoading(true);
    setAiParecerProgress(forceRefresh ? 'Consultando IA (atualização forçada)...' : 'Analisando caso, checklist e Base Legal...');
    setAiParecerError(null);
    setErrorMsg(null);
    try {
      const compactClient = activeClient
        ? {
            nomeCompleto: activeClient.nomeCompleto,
            ...compactClientForAi(activeClient as unknown as Record<string, unknown>),
          }
        : {};
      const prioritizedSources = activeCaseLegalSources.length > 0 ? activeCaseLegalSources : legalSources;
      const aprovadosCount = caseDocs.filter((d) => d.status === 'Aprovado').length;
      const pendentesDocs = caseDocs.filter((d) => d.status !== 'Aprovado');
      const checklistResumo = {
        total: caseDocs.length,
        aprovados: aprovadosCount,
        pendentes: pendentesDocs.length,
        percentualProntidao: thermo.notaGeral,
        pendenciasPrincipais: pendentesDocs.slice(0, 5).map((d) => `${d.nomeDocumento} (${d.pessoa} · ${d.status})`),
      };
      const resp = await callAiEndpoint<
        AiResponseMeta & {
          enquadramentoLegal: string;
          elegibilidadeRiscos: string;
          fundamentacaoNormativa: string;
          recomendacoes: string;
        }
      >(
        '/api/ai/parecer',
        {
          caseData: compactCaseForAi(activeCase as unknown as Record<string, unknown>),
          subcategoria: activeVisaCategory?.nomePortugues || activeCase.subcategoriaIa || activeCase.tipoServico,
          clientData: compactClient,
          dependents: compactDependentsForAi(caseDependents as unknown as Array<Record<string, unknown>>),
          legalSources: compactLegalSourcesForAi(prioritizedSources),
          checklistResumo,
          focoConsultor: parecerFoco.trim() || undefined,
        },
        {
          streamProgress: false,
          onProgress: (msg) => setAiParecerProgress(msg),
          bypassCache: forceRefresh || Boolean(parecerFoco.trim()),
        },
      );
      updateParecerDraft({
        fallback: resp.fallback,
        modoGratuitoLocal: resp.modoGratuitoLocal,
        origem: resp.origem,
        origemLabel: resp.origemLabel,
        modeloUsado: resp.modeloUsado,
        mensagemUsuario: resp.mensagemUsuario,
        fromCache: resp.fromCache,
        cachedAt: resp.cachedAt,
        cacheExpiresAt: resp.cacheExpiresAt,
        enquadramentoLegal: resp.enquadramentoLegal || '',
        elegibilidadeRiscos: resp.elegibilidadeRiscos || '',
        fundamentacaoNormativa: resp.fundamentacaoNormativa || '',
        recomendacoes: resp.recomendacoes || '',
        notaGeral: activeCase.notaViabilidadeGeral || thermo.notaGeral || 85,
        liberadoAoCliente: false,
      });
    } catch (err) {
      const msg = sanitizeClientAiError(err);
      setAiParecerError(msg);
      setErrorMsg(msg);
    } finally {
      setAiParecerLoading(false);
      setAiParecerProgress(null);
    }
  };

  const handleCopyParecerText = async (
    idKey: string,
    data: {
      enquadramentoLegal: string;
      elegibilidadeRiscos: string;
      fundamentacaoNormativa: string;
      recomendacoes: string;
      notaGeral?: number;
    },
  ) => {
    const text = [
      `PARECER TÉCNICO & VIABILIDADE — ${activeCase?.titulo || 'Caso Migratório'}`,
      activeClient?.nomeCompleto ? `Cliente: ${activeClient.nomeCompleto}` : '',
      typeof data.notaGeral === 'number' ? `Índice de Viabilidade: ${data.notaGeral}/100` : '',
      '',
      '1. ENQUADRAMENTO LEGAL',
      data.enquadramentoLegal,
      '',
      '2. ELEGIBILIDADE E RISCOS',
      data.elegibilidadeRiscos,
      '',
      '3. FUNDAMENTAÇÃO NORMATIVA',
      data.fundamentacaoNormativa,
      '',
      '4. RECOMENDAÇÕES AO CLIENTE',
      data.recomendacoes,
    ]
      .filter((line, idx, arr) => line !== '' || (idx > 0 && arr[idx - 1] !== ''))
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedParecerId(idKey);
      setTimeout(() => setCopiedParecerId((prev) => (prev === idKey ? null : prev)), 2500);
    } catch {
      setErrorMsg('Não foi possível copiar o parecer automaticamente.');
    }
  };

  const handleSaveParecerDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCase || !parecerDraft || isAssistente || savingParecer) return;
    const hasText = Boolean(
      parecerDraft.enquadramentoLegal.trim() ||
        parecerDraft.elegibilidadeRiscos.trim() ||
        parecerDraft.fundamentacaoNormativa.trim() ||
        parecerDraft.recomendacoes.trim(),
    );
    if (!hasText) {
      setAiParecerError('Preencha ao menos uma seção do parecer técnico antes de salvar.');
      return;
    }
    const resolvedClientId = activeCase.clientId || activeClient?.id || '';
    if (!resolvedClientId) {
      setAiParecerError('Este caso não possui cliente vinculado. Vincule um cliente antes de salvar o parecer.');
      return;
    }
    setSavingParecer(true);
    setAiParecerError(null);
    setErrorMsg(null);
    try {
      const id = makeId('viab');
      const nextVersion = (caseAssessments[0]?.versao || 0) + 1;
      const notaNormalizada = Math.max(0, Math.min(100, Math.round(Number(parecerDraft.notaGeral) || 85)));
      const record: ViabilityAssessment = {
        id,
        caseId: activeCase.id,
        clientId: resolvedClientId,
        versao: nextVersion,
        enquadramentoLegal: parecerDraft.enquadramentoLegal.trim(),
        elegibilidadeRiscos: parecerDraft.elegibilidadeRiscos.trim(),
        fundamentacaoNormativa: parecerDraft.fundamentacaoNormativa.trim(),
        recomendacoes: parecerDraft.recomendacoes.trim(),
        notaGeral: notaNormalizada,
        rascunhoIa: parecerDraft.origem !== 'regras',
        liberadoAoCliente: Boolean(parecerDraft.liberadoAoCliente),
        autorNome: userProfile.nome || userProfile.email,
        createdAt: new Date().toISOString(),
      };
      await saveDocumentAudited('viabilityAssessments', id, record as unknown as Record<string, unknown>, true, role, 'parecer_tecnico');
      if (parecerDraft.liberadoAoCliente) {
        await handleSaveCaseField(
          {
            relatorioViabilidadeLiberado: true,
            notaViabilidadeGeral: notaNormalizada,
            parecerConsultor: record.recomendacoes,
          },
          'liberar_parecer',
        );
      } else {
        await handleSaveCaseField({ notaViabilidadeGeral: notaNormalizada }, 'atualizar_nota_parecer');
      }
      updateParecerDraft(null);
      setParecerFoco('');
      setFeedback(`Parecer Técnico v${nextVersion} aprovado e salvo.`);
    } catch (err) {
      const translated = translateAppError(err, { path: 'viabilityAssessments' });
      const msg = translated.actionHint ? `${translated.title}: ${translated.message} ${translated.actionHint}` : translated.message;
      setAiParecerError(msg);
      setErrorMsg(msg);
    } finally {
      setSavingParecer(false);
    }
  };

  // ===========================================================================
  // Documentos do Caso & Cronograma
  // ===========================================================================
  const handleGenerateChecklistDocs = async () => {
    if (!activeCase) return;
    const reqs = visaRequirements.filter((r) => r.visaCategoryId === (activeCase.visaCategoryId || 'visa_15_mercosul'));
    if (reqs.length === 0) {
      setErrorMsg('Esta subcategoria não possui requisitos padrão cadastrados ainda.');
      return;
    }
    const pessoas = ['Titular', ...caseDependents.map((d) => d.nomeCompleto)];
    const sched = gerarCronogramaEmissao(reqs, dataAlvoProtocolo);
    let created = 0;

    for (const pessoa of pessoas) {
      const targetReqs =
        pessoa === 'Titular'
          ? sched
          : gerarCronogramaEmissao(
              visaRequirements.filter((r) => r.visaCategoryId === 'fluxo_dependente'),
              dataAlvoProtocolo,
            );
      const listToUse = targetReqs.length > 0 ? targetReqs : sched;
      for (const item of listToUse) {
        const exists = caseDocs.some(
          (d) => d.pessoa === pessoa && d.nomeDocumento === item.requirement.nomeDocumento,
        );
        if (exists) continue;
        const id = makeId('doc');
        const newDoc: CaseDocument = {
          id,
          caseId: activeCase.id,
          clientId: activeCase.clientId,
          pessoa,
          visaRequirementId: item.requirement.id,
          nomeDocumento: item.requirement.nomeDocumento,
          categoriaDoc: item.requirement.categoriaDoc,
          etapaEsteira: '1 Aguardando Envio',
          ordemEmissao: item.ordem,
          prazoSugeridoEmissao: item.dataSugeridaIso,
          status: 'Pendente',
          validadeDias: item.requirement.validadeDias,
          apostilado: false,
          traduzido: false,
          exigeApostila: item.requirement.exigeApostila,
          exigeTraducao: item.requirement.exigeTraducao,
          obrigatorio: item.requirement.obrigatorio,
          peso: item.requirement.peso,
          versao: 1,
        };
        await saveDocumentAudited('caseDocuments', id, newDoc as unknown as Record<string, unknown>, true, role, 'gerar_checklist');
        created++;
      }
    }
    setFeedback(created > 0 ? `${created} item(ns) documental(is) adicionados ao checklist.` : 'Checklist já completo para titular e dependentes.');
    await onRefresh();
  };

  const handleApplyCronogramaDatas = async () => {
    for (const item of schedulePreview) {
      const matching = caseDocs.filter((d) => d.visaRequirementId === item.requirement.id || d.nomeDocumento === item.requirement.nomeDocumento);
      for (const d of matching) {
        await saveDocumentAudited(
          'caseDocuments',
          d.id,
          { ...d, ordemEmissao: item.ordem, prazoSugeridoEmissao: item.dataSugeridaIso },
          false,
          role,
          'cronograma_emissao',
        );
      }
    }
    setFeedback('Datas sugeridas do cronograma reverso aplicadas ao checklist!');
    await onRefresh();
  };

  const handleAddManualDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCase || !newDocName.trim()) return;
    const id = makeId('doc');
    const newDoc: CaseDocument = {
      id,
      caseId: activeCase.id,
      clientId: activeCase.clientId,
      pessoa: newDocPessoa || 'Titular',
      nomeDocumento: newDocName.trim(),
      categoriaDoc: 'Identidade',
      etapaEsteira: '1 Aguardando Envio',
      ordemEmissao: caseDocs.length + 1,
      status: 'Pendente',
      validadeDias: 0,
      apostilado: false,
      traduzido: false,
      exigeApostila: false,
      exigeTraducao: false,
      obrigatorio: true,
      peso: 3,
      versao: 1,
    };
    await saveDocumentAudited('caseDocuments', id, newDoc as unknown as Record<string, unknown>, true, role, 'doc_manual');
    setNewDocName('');
    await onRefresh();
  };

  const handleUpdateDoc = async (docItem: CaseDocument, patch: Partial<CaseDocument>) => {
    const next: CaseDocument = {
      ...docItem,
      ...patch,
      analisadoPor: userProfile.nome || userProfile.email,
      analisadoEm: new Date().toISOString(),
    };
    if ((patch.dataEmissao !== undefined || patch.validadeDias !== undefined) && next.validadeDias > 0 && next.dataEmissao) {
      const dt = parseFlexibleDate(next.dataEmissao);
      if (dt) {
        next.dataValidadeCalculada = toIsoDate(new Date(dt.getTime() + next.validadeDias * 86400000));
      }
    }
    if (patch.status === 'Aprovado') {
      const needsApostilleOrTranslation =
        (next.exigeApostila && !next.apostilado) || (next.exigeTraducao && !next.traduzido);
      if (needsApostilleOrTranslation) {
        next.etapaEsteira = '5 Pronto para Apostila/Tradução';
        if (activeCase) {
          const pendItems: string[] = [];
          if (next.exigeApostila && !next.apostilado) pendItems.push('Apostila de Haia');
          if (next.exigeTraducao && !next.traduzido) pendItems.push('Tradução Juramentada');
          const taskTitle = `Providenciar ${pendItems.join(' e ')}: ${next.nomeDocumento} (${next.pessoa})`;
          if (!caseTasks.some((t) => t.titulo === taskTitle)) {
            const tId = makeId('task');
            await saveDocumentAudited(
              'tasks',
              tId,
              {
                id: tId,
                titulo: taskTitle,
                caseId: activeCase.id,
                clientId: activeCase.clientId,
                prioridade: 'Alta',
                status: 'Pendente',
                createdAt: new Date().toISOString(),
              },
              true,
              role,
              'auto_rota_apostila',
            );
          }
        }
      } else {
        next.etapaEsteira = '6 Aprovado para Protocolo';
      }
      next.motivoReprovacao = '';
    } else if (patch.status === 'Reprovado') {
      next.etapaEsteira = '4 Pendência/Reprovado';
    }
    await saveDocumentAudited('caseDocuments', docItem.id, next as unknown as Record<string, unknown>, false, role, 'documento_caso', docItem);
    if (activeCase && patch.status && patch.status !== docItem.status && (patch.status === 'Aprovado' || patch.status === 'Reprovado')) {
      await emitClientProcessAlert({
        caseObj: activeCase,
        tipo: 'documento',
        titulo:
          patch.status === 'Aprovado'
            ? `Documento aprovado: ${next.nomeDocumento}`
            : `Documento com pendência: ${next.nomeDocumento}`,
        mensagem:
          patch.status === 'Aprovado'
            ? `O documento "${next.nomeDocumento}" (${next.pessoa}) foi conferido e aprovado pela equipe.`
            : `O documento "${next.nomeDocumento}" (${next.pessoa}) precisa de atenção${next.motivoReprovacao ? `: ${next.motivoReprovacao}` : '. Acesse o Portal do Cliente para reenviar.'}`,
      });
    }
    await onRefresh();
  };

  const handleSaveFullDocModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCase || !editingDoc || !editingDoc.nomeDocumento?.trim()) return;
    const isNew = !caseDocs.some((d) => d.id === editingDoc.id);
    const validadeDias = Number(editingDoc.validadeDias || 0);
    let dataValidadeCalculada = editingDoc.dataValidadeCalculada || '';
    if (editingDoc.dataEmissao && validadeDias > 0) {
      const dt = parseFlexibleDate(editingDoc.dataEmissao);
      if (dt) dataValidadeCalculada = toIsoDate(new Date(dt.getTime() + validadeDias * 86400000));
    }
    const docId = editingDoc.id || makeId('doc');
    const payload: CaseDocument = {
      id: docId,
      caseId: activeCase.id,
      clientId: activeCase.clientId,
      pessoa: editingDoc.pessoa || 'Titular',
      visaRequirementId: editingDoc.visaRequirementId,
      nomeDocumento: editingDoc.nomeDocumento.trim(),
      categoriaDoc: (editingDoc.categoriaDoc as DocCategory) || 'Identidade',
      etapaEsteira: (editingDoc.etapaEsteira as DocumentStep) || '1 Aguardando Envio',
      ordemEmissao: Number(editingDoc.ordemEmissao || caseDocs.length + 1),
      prazoSugeridoEmissao: editingDoc.prazoSugeridoEmissao || '',
      arquivoUrl: editingDoc.arquivoUrl,
      arquivoNome: editingDoc.arquivoNome,
      anexos: editingDoc.anexos || [],
      status: editingDoc.status || 'Pendente',
      dataEmissao: editingDoc.dataEmissao || '',
      validadeDias,
      dataValidadeCalculada,
      orgaoEmissor: editingDoc.orgaoEmissor || '',
      apostilado: Boolean(editingDoc.apostilado),
      traduzido: Boolean(editingDoc.traduzido),
      exigeApostila: Boolean(editingDoc.exigeApostila),
      exigeTraducao: Boolean(editingDoc.exigeTraducao),
      obrigatorio: editingDoc.obrigatorio ?? true,
      peso: Number(editingDoc.peso || 3),
      motivoReprovacao: editingDoc.motivoReprovacao || '',
      observacoes: editingDoc.observacoes || '',
      versao: editingDoc.versao || 1,
      historicoVersoes: editingDoc.historicoVersoes || [],
    };
    const prevDoc = caseDocs.find((d) => d.id === docId);
    await saveDocumentAudited('caseDocuments', docId, payload as unknown as Record<string, unknown>, isNew, role, 'documento_modal');
    if (payload.status !== prevDoc?.status && (payload.status === 'Aprovado' || payload.status === 'Reprovado')) {
      await emitClientProcessAlert({
        caseObj: activeCase,
        tipo: 'documento',
        titulo:
          payload.status === 'Aprovado'
            ? `Documento aprovado: ${payload.nomeDocumento}`
            : `Documento com pendência: ${payload.nomeDocumento}`,
        mensagem:
          payload.status === 'Aprovado'
            ? `O documento "${payload.nomeDocumento}" (${payload.pessoa}) foi aprovado pela consultoria.`
            : `O documento "${payload.nomeDocumento}" (${payload.pessoa}) apresentou pendência${payload.motivoReprovacao ? `: ${payload.motivoReprovacao}` : '. Confira no Portal do Cliente.'}`,
      });
    }
    setDocModalOpen(false);
    setEditingDoc(null);
    setFeedback(`Documento "${payload.nomeDocumento}" salvo.`);
    await onRefresh();
  };

  const handleUploadDocStaff = async (
    docItem: CaseDocument,
    files: FileList | File[],
    options?: { alreadyStandardized?: boolean },
  ) => {
    const fileArr = Array.from(files);
    if (fileArr.length === 0) return;
    setUploadingDocId(docItem.id);
    setErrorMsg(null);
    try {
      const sermigProfile = detectSermigDocumentProfile(docItem);
      const uploadedItems: {
        nome: string;
        url: string;
        data: string;
        tamanhoBytes?: number;
        mimeType?: string;
      }[] = [];
      for (const f of fileArr) {
        if (f.size > 10 * 1024 * 1024) {
          throw new Error(`O arquivo "${f.name}" excede 10 MB.`);
        }
        let preparedFile = f;
        const isPdf = f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf');
        if (!options?.alreadyStandardized && !isPdf) {
          const std = await standardizeFileForSermigDocument(f, docItem);
          preparedFile = std.standardizedFile;
        }
        const uploaded = await uploadFileToServer(preparedFile, {
          preserveFormat: sermigProfile === 'foto_sermig' || preparedFile.type === 'application/pdf',
          persistInline: true,
        });
        uploadedItems.push({
          nome: uploaded.filename || preparedFile.name,
          url: uploaded.url,
          data: new Date().toISOString(),
          tamanhoBytes: uploaded.size || preparedFile.size,
          mimeType: uploaded.mimeType || preparedFile.type,
        });
      }
      const primary = uploadedItems[0];
      const prevHist = docItem.historicoVersoes || [];
      const nextHist = docItem.arquivoUrl
        ? [...prevHist, { versao: docItem.versao, arquivoUrl: docItem.arquivoUrl, data: new Date().toISOString() }]
        : prevHist;
      const mergedAnexos = [...(docItem.anexos || []), ...uploadedItems];
      await handleUpdateDoc(docItem, {
        arquivoUrl: primary.url,
        arquivoNome: primary.nome,
        arquivoMimeType: primary.mimeType,
        arquivoTamanhoBytes: primary.tamanhoBytes,
        anexos: mergedAnexos,
        status: 'Em análise',
        etapaEsteira: '3 Em Conferência',
        versao: docItem.arquivoUrl ? docItem.versao + 1 : docItem.versao,
        historicoVersoes: nextHist,
      });
      const formatLabel = sermigProfile === 'foto_sermig' ? 'JPG 600×750 padrão SERMIG' : 'PDF A4 padrão SERMIG';
      setFeedback(`${uploadedItems.length} arquivo(s) padronizado(s) (${formatLabel}) e anexado(s) em "${docItem.nomeDocumento}".`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro no upload.');
    } finally {
      setUploadingDocId(null);
    }
  };

  const handleBatchDocAction = async (
    action: 'aprovar' | 'apostilado' | 'traduzido' | 'complementacao',
  ) => {
    const targets = caseDocs.filter((d) => selectedDocIds.includes(d.id));
    if (targets.length === 0) return;
    for (const d of targets) {
      if (action === 'aprovar') await handleUpdateDoc(d, { status: 'Aprovado' });
      if (action === 'apostilado') await handleUpdateDoc(d, { apostilado: true });
      if (action === 'traduzido') await handleUpdateDoc(d, { traduzido: true });
      if (action === 'complementacao') {
        await handleUpdateDoc(d, {
          status: 'Reprovado',
          motivoReprovacao: d.motivoReprovacao || 'Solicitada complementação ou novo arquivo legível.',
        });
      }
    }
    setSelectedDocIds([]);
    setFeedback(`Ação em lote aplicada em ${targets.length} documento(s).`);
  };

  const handleDownloadCaseZip = async (subsetPessoa?: string) => {
    if (!activeCase) return;
    setZipBusy(true);
    try {
      const docsToPack = subsetPessoa && subsetPessoa !== 'Todos' ? caseDocs.filter((d) => d.pessoa === subsetPessoa) : caseDocs;
      const entries: ZipEntryInput[] = [];
      const indexLines = [
        `D&M Integra Chile — Pacote Documental`,
        `Caso: ${activeCase.titulo}`,
        `Cliente: ${activeClient?.nomeCompleto || ''}`,
        `Filtro Pessoa: ${subsetPessoa || 'Todos'}`,
        `Gerado em: ${new Date().toISOString()}`,
        '',
      ];
      for (const d of docsToPack) {
        indexLines.push(`- [${d.pessoa}] ${d.nomeDocumento} | Status: ${d.status} | Emissao: ${formatDateBR(d.dataEmissao)}`);
        if (d.arquivoUrl) {
          void logSensitiveDocumentAccess(d, 'baixar', role);
          const inferredName = inferDownloadFilename(d);
          const ext = inferredName.split('.').pop() || 'pdf';
          const stdName = formatStandardDocFilename(d.pessoa, d.nomeDocumento, d.dataEmissao, ext);
          try {
            if (d.arquivoUrl.startsWith('data:')) {
              const blob = dataUrlToBlob(d.arquivoUrl);
              if (blob) {
                const buf = new Uint8Array(await blob.arrayBuffer());
                entries.push({ name: `${d.pessoa}/${stdName}`, data: buf });
                continue;
              }
            }
            const resp = await fetch(d.arquivoUrl);
            if (resp.ok) {
              const buf = new Uint8Array(await resp.arrayBuffer());
              entries.push({ name: `${d.pessoa}/${stdName}`, data: buf });
            }
          } catch {
            entries.push({ name: `${d.pessoa}/${stdName}.url.txt`, data: d.arquivoUrl });
          }
        }
      }
      entries.unshift({ name: '00_INDICE_DOSSIE.txt', data: indexLines.join('\n') });
      const blob = buildZipBlob(entries);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${formatStandardDocFilename(activeClient?.nomeCompleto || 'Caso', subsetPessoa || 'Dossie', toIsoDate(new Date()), 'zip')}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setFeedback('Pacote ZIP gerado com índice e nomes padronizados.');
    } finally {
      setZipBusy(false);
    }
  };

  const handleAnalyzeDocIa = async (docItem: CaseDocument, forceRefresh = false) => {
    if (aiDocLoadingId) return;
    setAiDocLoadingId(docItem.id);
    setAiDocProgress('Analisando anexo...');
    setAiDocError(null);
    setErrorMsg(null);
    try {
      const resp = await callAiEndpoint<
        AiResponseMeta & {
          nomeIdentificado: string;
          dataEmissao: string;
          orgaoEmissor: string;
          idioma: string;
          possuiApostila: boolean;
          legibilidade: string;
          sugestao: string;
          justificativa: string;
        }
      >(
        '/api/ai/analisar-documento',
        {
          nomeEsperado: docItem.nomeDocumento,
          arquivoUrl: docItem.arquivoUrl || '',
          textoObservacao: `Arquivo: ${docItem.arquivoNome || 'Não informado'} | Apostilado marcado: ${docItem.apostilado} | Emissão informada: ${docItem.dataEmissao || 'Não informada'}`,
        },
        {
          onProgress: (msg) => setAiDocProgress(msg),
          bypassCache: forceRefresh,
        },
      );
      const tag =
        resp.fallback || resp.origem === 'regras'
          ? `[${resp.origemLabel || 'Assistente de Regras SERMIG/BCN'} · Sugestão: ${resp.sugestao}]`
          : `[Sugestão IA: ${resp.sugestao}]`;
      const resumo = `${tag} Órgão: ${resp.orgaoEmissor} · Emissão: ${resp.dataEmissao} · Apostila: ${resp.possuiApostila ? 'Sim' : 'Não'} · ${resp.justificativa}`;
      await handleUpdateDoc(docItem, { analiseIaSugestao: resumo });
      setFeedback(
        resp.fallback || resp.origem === 'regras'
          ? `${resp.origemLabel || 'Assistente de Regras SERMIG/BCN'}. ${resp.mensagemUsuario || 'A decisão final permanece com o analista.'}`
          : resp.fromCache
            ? 'Pré-análise recuperada do cache local (sem custo adicional de API). A decisão final permanece com o analista.'
            : 'Pré-análise sugestiva da IA concluída. A decisão final permanece com o analista.',
      );
    } catch (err) {
      const msg = sanitizeClientAiError(err);
      setAiDocError(msg);
      setErrorMsg(msg);
    } finally {
      setAiDocLoadingId(null);
      setAiDocProgress(null);
    }
  };

  // ===========================================================================
  // Dependentes, Agenda, Comunicação, Relocation e Financeiro do Caso
  // ===========================================================================
  const handleAddDependent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCase || !depForm.nomeCompleto.trim() || isAssistente) return;
    const id = makeId('dep');
    const payload: Dependent = {
      id,
      clientId: activeCase.clientId,
      nomeCompleto: depForm.nomeCompleto.trim(),
      parentesco: depForm.parentesco,
      idade: depForm.idade ? Number(depForm.idade) : undefined,
      estudante: depForm.estudante,
      passaporteNumero: depForm.passaporteNumero,
      passaporteValidade: depForm.passaporteValidade || undefined,
    };
    await saveDocumentAudited('dependents', id, payload as unknown as Record<string, unknown>, true, role, 'dependente');
    setDepForm({ nomeCompleto: '', parentesco: 'Cônjuge', idade: '', estudante: false, passaporteNumero: '', passaporteValidade: '' });
    await onRefresh();
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCase || !newTaskTitle.trim()) return;
    const id = makeId('task');
    const payload: Task = {
      id,
      titulo: newTaskTitle.trim(),
      caseId: activeCase.id,
      clientId: activeCase.clientId,
      prazo: newTaskPrazo,
      prioridade: 'Alta',
      status: 'Pendente',
      createdAt: new Date().toISOString(),
    };
    await saveDocumentAudited('tasks', id, payload as unknown as Record<string, unknown>, true, role, 'tarefa');
    setNewTaskTitle('');
    setNewTaskPrazo('');
    await onRefresh();
  };

  const handleGenerateRelocationTasks = async () => {
    if (!activeCase) return;
    for (const titulo of RELOCATION_DEFAULT_ITEMS) {
      if (caseTasks.some((t) => t.titulo === titulo)) continue;
      const id = makeId('task');
      const payload: Task = {
        id,
        titulo,
        caseId: activeCase.id,
        clientId: activeCase.clientId,
        prioridade: 'Média',
        status: 'Pendente',
        createdAt: new Date().toISOString(),
      };
      await saveDocumentAudited('tasks', id, payload as unknown as Record<string, unknown>, true, role, 'relocation_task');
    }
    setFeedback('Checklist operacional de Relocation gerado.');
    await onRefresh();
  };

  const handleAddDeadline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCase || !newDeadlineTitle.trim() || !newDeadlineDate) return;
    const id = makeId('dl');
    const payload: Deadline = {
      id,
      titulo: newDeadlineTitle.trim(),
      tipo: newDeadlineTipo,
      dataLimite: newDeadlineDate,
      caseId: activeCase.id,
      clientId: activeCase.clientId,
      concluido: false,
    };
    await saveDocumentAudited('deadlines', id, payload as unknown as Record<string, unknown>, true, role, 'prazo');
    setNewDeadlineTitle('');
    setNewDeadlineDate('');
    await onRefresh();
  };

  const handleAddAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCase || !newAptTitle.trim() || !newAptDate) return;
    const id = makeId('apt');
    const payload: Appointment = {
      id,
      titulo: newAptTitle.trim(),
      dataHoraInicio: newAptDate,
      tipo: newAptTipo,
      caseId: activeCase.id,
      clientId: activeCase.clientId,
      status: 'Agendado',
      createdAt: new Date().toISOString(),
    };
    await saveDocumentAudited('appointments', id, payload as unknown as Record<string, unknown>, true, role, 'agendamento');
    setNewAptTitle('');
    setNewAptDate('');
    await onRefresh();
  };

  const handleApplyMsgTemplate = (tplId: string) => {
    setCommTplId(tplId);
    const tpl = messageTemplates.find((t) => t.id === tplId);
    if (!tpl || !activeClient || !activeCase) return;
    const filled = applyTemplateVariables(tpl.corpo, {
      nome_cliente: activeClient.nomeCompleto,
      subcategoria_visto: activeCase.titulo,
      documento_nome: caseDocs.find((d) => d.status !== 'Aprovado')?.nomeDocumento || 'Checklist do processo',
      motivo_reprovacao: caseDocs.find((d) => d.status === 'Reprovado')?.motivoReprovacao || '',
      prazo_data: formatDateBR(activeCase.prazoRequerimento || activeCase.dataLimiteEntrada || new Date()),
      valor: caseFinancial ? formatCurrency(caseFinancial.valorContrato, caseFinancial.moeda) : '',
      chave_pix: empresa.chavePix || '',
    });
    setCommMsg(filled);
  };

  const handleSendComm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCase || !activeClient || !commMsg.trim()) return;
    if (commCanal === 'WhatsApp' && activeClient.whatsapp) {
      openExternalSafe(buildWhatsAppUrl(activeClient.whatsapp, commMsg));
    }
    await onLogWhatsApp(activeClient.id, activeCase.id, `${commCanal}: ${activeCase.titulo}`, commMsg);
    setCommMsg('');
    setFeedback('Comunicação registrada no histórico do caso.');
  };

  const handleSaveCaseFinancial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCase || isAssistente) return;
    const valor = Number(finContractValor || 0);
    const payload: CaseFinancialSummary = {
      caseId: activeCase.id,
      clientId: activeCase.clientId,
      valorContrato: Number.isNaN(valor) ? 0 : valor,
      moeda: finContractMoeda,
      liberadoAoCliente: finContractLiberado,
    };
    await saveDocumentAudited('caseFinancials', activeCase.id, payload as unknown as Record<string, unknown>, !caseFinancial, role, 'contrato_caso');
    setFeedback('Resumo financeiro do contrato atualizado.');
    await onRefresh();
  };

  // ===========================================================================
  // Renderização: Ficha do Caso (8 Abas)
  // ===========================================================================
  if (activeCase) {
    const allTabs: CaseDetailTabItem[] = [
      { id: 'resumo', label: 'Resumo' },
      { id: 'documentos', label: `Documentos (${caseDocs.length})` },
      { id: 'agenda', label: 'Prazos & Agenda' },
      {
        id: 'comunicacao',
        label: caseUnreadChatCount > 0 ? `Comunicação (${caseUnreadChatCount})` : 'Comunicação',
      },
      { id: 'dependentes', label: `Dependentes (${caseDependents.length})` },
      { id: 'financeiro', label: 'Financeiro', hidden: isAssistente },
      { id: 'relocation', label: 'Pós-Chegada' },
      { id: 'historico', label: 'Histórico' },
    ];

    const { primaryTabs, secondaryTabs, activeIsSecondary, activeSecondaryTab } =
      partitionCaseDetailTabs(allTabs, caseTab);
    const filteredCaseDocs = caseDocs
      .filter((d) => (docPersonFilter === 'Todos' ? true : d.pessoa === docPersonFilter))
      .filter((d) => (docStatusFilter === 'Todos' ? true : d.status === docStatusFilter))
      .sort((a, b) => a.ordemEmissao - b.ordemEmissao);
    const allDocPessoas = Array.from(new Set(['Titular', ...caseDependents.map((d) => d.nomeCompleto), ...caseDocs.map((d) => d.pessoa)]));

    const casePlaybook = evaluateCaseProcessState({
      caseItem: activeCase,
      client: activeClient ?? undefined,
      docs,
      tasks,
      deadlines,
      generatedDocuments,
      assessments: viabilityAssessments,
      communicationLogs,
      bloqueioProtocoloMinimo: empresa.bloqueioProtocoloMinimo || 100,
    });

    const handleExecuteGuidedAction = async () => {
      const act = casePlaybook.nextAction;
      switch (act.kind) {
        case 'answer_chat':
          setCaseTab('comunicacao');
          break;
        case 'generate_checklist':
          setCaseTab('documentos');
          await handleGenerateChecklistDocs();
          break;
        case 'review_docs':
          setCaseTab('documentos');
          break;
        case 'release_portal':
          if (activeClient && canManageClients) {
            await handleTogglePortalCliente(activeClient);
          } else {
            await handleSaveCaseField({ portalLiberado: true }, 'portalLiberado');
          }
          break;
        case 'generate_contract':
          setContractModalInit({ clientId: activeCase.clientId, caseId: activeCase.id });
          setContractModalOpen(true);
          break;
        case 'generate_parecer':
          setCaseTab('resumo');
          await handleGenerateAiParecer(false);
          break;
        case 'fill_protocol':
          setCaseTab('resumo');
          break;
        case 'generate_deadlines':
          if (casePlaybook.overdueDeadlinesCount > 0) {
            setCaseTab('agenda');
          } else {
            await handleGenerateAutomaticDeadlines();
          }
          break;
        case 'advance_stage':
          if (act.targetStageNumber) {
            await handleStageChange(act.targetStageNumber);
          }
          break;
        case 'close_case':
          setCloseCaseModalOpen(true);
          break;
        default:
          setCaseTab('historico');
      }
    };

    const handleCopyCaseSummary = () => {
      const text = buildCaseWhatsAppSummary({
        caseItem: activeCase,
        clientName: activeClient?.nomeCompleto || 'Cliente',
        brandName: empresa.nome_empresa,
        playbook: casePlaybook,
      });
      void navigator.clipboard?.writeText(text);
      setFeedback('Resumo atualizado do processo copiado para a área de transferência.');
    };

    const handleSendWhatsAppStatus = () => {
      if (!activeClient?.whatsapp) return;
      const text = buildCaseWhatsAppSummary({
        caseItem: activeCase,
        clientName: activeClient.nomeCompleto,
        brandName: empresa.nome_empresa,
        playbook: casePlaybook,
      });
      openExternalSafe(buildWhatsAppUrl(activeClient.whatsapp, text));
      void onLogWhatsApp(
        activeClient.id,
        activeCase.id,
        `Atualização do Processo — ${casePlaybook.currentMacro.nome}`,
        text,
      );
    };

    const portalIsReleased = Boolean(activeClient ? activeClient.portalLiberado : activeCase.portalLiberado);

    return (
      <div className="space-y-4">
        {/* Cabeçalho Unificado e Enxuto do Processo */}
        <section
          aria-label="Resumo operacional e comando do processo"
          className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl p-4 sm:p-5 space-y-4 no-print"
        >
          {/* Linha 1: Voltar + Título/Cliente + Ações Principais */}
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <button
                type="button"
                onClick={() => onSelectCase(null)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#263652] bg-slate-50 dark:bg-[#111C30] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#192842] shrink-0 mt-0.5 whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Voltar
              </button>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight break-words">
                    {activeCase.titulo}
                  </h1>
                  <span
                    className={`text-xs font-semibold tabular-nums ${getDocsReadinessColorClass(thermo.notaGeral)}`}
                  >
                    Docs {thermo.notaGeral}%
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {activeClient && (
                    <button
                      type="button"
                      onClick={() => setDossierClientId(activeClient.id)}
                      className="font-semibold text-[#0F3D91] dark:text-[#E5C77B] hover:underline"
                    >
                      {activeClient.nomeCompleto}
                    </button>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    Etapa {activeCase.etapaPipeline}/15 ({casePlaybook.currentSubStageName})
                  </span>
                  {activeCase.numeroPedidoSermig && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{activeCase.numeroPedidoSermig}</span>
                    </>
                  )}
                  {activeCase.encerradoEm && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                        Encerrado em {formatDateTimeBR(activeCase.encerradoEm)}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {activeClient?.whatsapp && (
                <button
                  type="button"
                  onClick={handleSendWhatsAppStatus}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/35 text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100/80 dark:hover:bg-emerald-950/55 whitespace-nowrap"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  WhatsApp Status
                </button>
              )}
              {casePlaybook.nextSubStage && !activeCase.encerradoEm && (
                <button
                  type="button"
                  onClick={() => void handleStageChange(casePlaybook.nextSubStage!.numero)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0B1F33] dark:bg-[#E5C77B] text-white dark:text-[#070E1C] text-xs font-semibold hover:opacity-95 whitespace-nowrap"
                >
                  <span>Avançar p/ Et. {casePlaybook.nextSubStage.numero}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                aria-expanded={showCaseMoreActions}
                onClick={() => setShowCaseMoreActions((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap transition-colors ${
                  showCaseMoreActions
                    ? 'border-[#C9A86A] bg-[#C9A86A]/10 text-[#0B1F33] dark:text-[#E5C77B]'
                    : 'border-slate-200 dark:border-[#263652] bg-white dark:bg-[#111C30] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#192842]'
                }`}
              >
                <MoreHorizontal className="w-3.5 h-3.5" />
                Ações
              </button>
            </div>
          </div>

          {/* Barra Secundária de Ações (sob demanda) */}
          {showCaseMoreActions && (
            <div className="pt-3 border-t border-slate-100 dark:border-[#1E2E47] flex flex-wrap items-center gap-2">
              {canManageClients && activeClient && (
                <select
                  aria-label="Modalidade de consultoria"
                  value={normalizePaidModality(activeClient.modalidadeConsultoria || activeCase.modalidadeConsultoria)}
                  onChange={(e) => void handleChangeClientModality(activeClient, e.target.value as PaidConsultancyModality)}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-[#263652] bg-slate-50 dark:bg-[#111C30] text-slate-800 dark:text-slate-100"
                >
                  <option value="orientativa">Modalidade: Orientativa</option>
                  <option value="completa">Modalidade: Completa</option>
                </select>
              )}
              <button
                type="button"
                onClick={async () => {
                  if (activeClient && canManageClients) {
                    await handleTogglePortalCliente(activeClient);
                  } else {
                    await handleSaveCaseField({ portalLiberado: !activeCase.portalLiberado }, 'portalLiberado');
                  }
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                  portalIsReleased
                    ? 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-300'
                    : 'bg-slate-50 dark:bg-[#111C30] border-slate-200 dark:border-[#263652] text-slate-700 dark:text-slate-200'
                }`}
              >
                {portalIsReleased ? 'Portal: Liberado' : 'Liberar Portal'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  const nextVisible = !activeCase.relatorioViabilidadeLiberado;
                  await handleSaveCaseField({ relatorioViabilidadeLiberado: nextVisible }, 'relatorioViabilidadeLiberado');
                  if (canManageClients && caseAssessments.length > 0) {
                    const latestAssessment = caseAssessments[0];
                    if (latestAssessment && latestAssessment.liberadoAoCliente !== nextVisible) {
                      await saveDocumentAudited(
                        'viabilityAssessments',
                        latestAssessment.id,
                        { ...latestAssessment, liberadoAoCliente: nextVisible },
                        false,
                        role,
                        'liberar_parecer',
                        latestAssessment,
                      );
                      await onRefresh();
                    }
                  }
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                  activeCase.relatorioViabilidadeLiberado
                    ? 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-300'
                    : 'bg-slate-50 dark:bg-[#111C30] border-slate-200 dark:border-[#263652] text-slate-700 dark:text-slate-200'
                }`}
              >
                {activeCase.relatorioViabilidadeLiberado ? 'Parecer: Visível' : 'Liberar Parecer'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setContractModalInit({ clientId: activeCase.clientId, caseId: activeCase.id });
                  setContractModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#263652] bg-white dark:bg-[#111C30] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#192842] whitespace-nowrap"
              >
                <FileSignature className="w-3.5 h-3.5" />
                Contrato / PDF
              </button>
              <button
                type="button"
                onClick={handleCopyCaseSummary}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#263652] bg-white dark:bg-[#111C30] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#192842] whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5" />
                Copiar Resumo
              </button>
              <button
                type="button"
                onClick={() => setLegalModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#263652] bg-white dark:bg-[#111C30] text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:bg-slate-50 dark:hover:bg-[#192842] whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5" />
                Base Legal
              </button>
              {canManageClients && (
                <button
                  type="button"
                  onClick={() =>
                    setDeleteTarget({
                      kind: 'case',
                      item: activeCase,
                      label: activeCase.titulo,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-800/60 text-[#C82333] dark:text-red-400 bg-white dark:bg-[#111C30] hover:bg-red-50 dark:hover:bg-red-950/50 text-xs font-semibold whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Excluir
                </button>
              )}
            </div>
          )}

          {/* Linha 2: 5 Marcos do Processo */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-3 border-t border-slate-100 dark:border-[#1E2E47]">
            {MACRO_FUNNEL_STAGES.map((stage) => {
              const isCurrent = casePlaybook.currentMacro.id === stage.id;
              const isDone = stage.ordem < casePlaybook.currentMacro.ordem;
              return (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => {
                    const targetStep = resolveTargetPipelineStep(stage.id, activeCase.etapaPipeline);
                    if (targetStep !== activeCase.etapaPipeline) {
                      void handleStageChange(targetStep);
                    }
                  }}
                  title={stage.marcoConversao}
                  className={`px-3 py-2 rounded-lg text-left transition-colors border text-xs min-w-0 ${
                    stage.ordem === 5 ? 'col-span-2 sm:col-span-1 ' : ''
                  }${
                    isCurrent
                      ? 'bg-[#0B1F33] dark:bg-[#E5C77B] text-white dark:text-[#070E1C] border-[#0B1F33] dark:border-[#E5C77B] font-semibold'
                      : isDone
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-300 hover:bg-emerald-100/70 dark:hover:bg-emerald-950/55'
                        : 'bg-slate-50 dark:bg-[#111C30] border-slate-200 dark:border-[#1E2E47] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#192842]'
                  }`}
                >
                  <span className="block leading-snug font-semibold truncate">
                    {stage.ordem}. {stage.nome}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Linha 3: Próximo Passo Recomendado + Status SERMIG + Detalhes sob demanda */}
          <div className="pt-3 border-t border-slate-100 dark:border-[#1E2E47] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              {casePlaybook.nextAction.severity === 'critical' || casePlaybook.nextAction.severity === 'attention' ? (
                <AlertCircle
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    casePlaybook.nextAction.severity === 'critical'
                      ? 'text-[#C82333] dark:text-red-400'
                      : 'text-amber-700 dark:text-amber-400'
                  }`}
                />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700 dark:text-emerald-400" />
              )}
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                  Próximo passo: {casePlaybook.nextAction.title}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">
                  {casePlaybook.nextAction.detail}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <select
                value={activeCase.statusSermig}
                onChange={(e) => void handleSermigStatusChange(e.target.value as Case['statusSermig'])}
                aria-label="Status SERMIG"
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#263652] bg-slate-50 dark:bg-[#111C30] text-xs font-medium text-slate-800 dark:text-slate-100"
              >
                {SERMIG_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    SERMIG: {s}
                  </option>
                ))}
              </select>

              {casePlaybook.nextAction.kind !== 'advance_stage' && casePlaybook.nextAction.kind !== 'none' && (
                <button
                  type="button"
                  onClick={() => void handleExecuteGuidedAction()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#111C30] text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#192842] whitespace-nowrap"
                >
                  <span>{casePlaybook.nextAction.ctaLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                aria-expanded={showCaseHeaderDetails}
                onClick={() => setShowCaseHeaderDetails((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#192842] whitespace-nowrap tabular-nums"
              >
                <span>Prontidão {casePlaybook.completedGatesCount}/{casePlaybook.gates.length}</span>
                {showCaseHeaderDetails ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {/* Detalhes Avançados Sob Demanda: Sub-etapas 1-15 + 6 Marcos de Prontidão */}
          {showCaseHeaderDetails && (
            <div className="pt-3 border-t border-slate-100 dark:border-[#1E2E47] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mr-1">
                    Sub-etapas de {casePlaybook.currentMacro.nome}:
                  </span>
                  {casePlaybook.macroSubStages.map((sub) => (
                    <button
                      key={sub.numero}
                      type="button"
                      onClick={() => {
                        if (sub.numero !== activeCase.etapaPipeline) {
                          void handleStageChange(sub.numero);
                        }
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap tabular-nums ${
                        sub.state === 'current'
                          ? 'border-[#C9A86A] bg-[#C9A86A]/15 text-[#0B1F33] dark:text-[#E5C77B]'
                          : sub.state === 'done'
                            ? 'border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/60 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
                            : 'border-slate-200 dark:border-[#263652] bg-slate-50 dark:bg-[#111C30] text-slate-600 dark:text-slate-300 hover:border-[#C9A86A]/60'
                      }`}
                    >
                      {sub.numero}. {sub.nome}
                    </button>
                  ))}
                </div>
                <select
                  value={activeCase.etapaPipeline}
                  onChange={(e) => void handleStageChange(Number(e.target.value))}
                  aria-label="Sub-etapa operacional completa"
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#263652] bg-slate-50 dark:bg-[#111C30] text-xs font-medium text-slate-800 dark:text-slate-100 max-w-[220px]"
                >
                  {PIPELINE_STAGES.map((st) => (
                    <option key={st.numero} value={st.numero}>
                      Et. {st.numero}: {st.nome}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                {casePlaybook.gates.map((gate) => {
                  const hiddenForAssistente = gate.targetTab === 'financeiro' && isAssistente;
                  return (
                    <button
                      key={gate.id}
                      type="button"
                      disabled={hiddenForAssistente}
                      onClick={() => {
                        if (gate.id === 'contrato' && gate.status !== 'done') {
                          setContractModalInit({ clientId: activeCase.clientId, caseId: activeCase.id });
                          setContractModalOpen(true);
                        } else if (!hiddenForAssistente) {
                          setCaseTab(gate.targetTab);
                        }
                      }}
                      className={`text-left rounded-lg border p-2.5 transition-colors disabled:opacity-60 ${
                        gate.status === 'done'
                          ? 'border-emerald-200 dark:border-emerald-800/50 bg-emerald-50/40 dark:bg-emerald-950/20 hover:border-emerald-300'
                          : gate.status === 'attention'
                            ? 'border-amber-200 dark:border-amber-800/60 bg-amber-50/40 dark:bg-amber-950/20 hover:border-amber-300'
                            : 'border-slate-200 dark:border-[#1E2E47] bg-slate-50/60 dark:bg-[#111C30] hover:border-[#C9A86A]/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-bold text-slate-900 dark:text-slate-100 truncate">
                          {gate.label}
                        </span>
                        <span
                          className={`text-[10px] font-semibold shrink-0 ${
                            gate.status === 'done'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : gate.status === 'attention'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {gate.status === 'done' ? 'OK' : gate.status === 'attention' ? 'Ação' : 'Pend.'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 truncate" title={gate.detail}>
                        {gate.detail}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Área de Trabalho das Abas do Processo (4 Diárias + Mais) */}
        <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl p-4 sm:p-6 space-y-4 overflow-hidden">
          <div className="space-y-2 border-b border-slate-200 dark:border-[#1E2E47] pb-0 no-print">
            <div className="flex items-center justify-between gap-2 overflow-x-auto">
              <div className="flex items-center gap-1">
                {primaryTabs.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setCaseTab(t.id)}
                    className={`px-3 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap shrink-0 transition-colors ${
                      caseTab === t.id
                        ? 'border-[#0B1F33] dark:border-[#E5C77B] text-[#0B1F33] dark:text-[#E5C77B]'
                        : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
                {activeSecondaryTab && !showMoreCaseTabs && (
                  <button
                    type="button"
                    onClick={() => setShowMoreCaseTabs(true)}
                    className="px-3 py-2.5 text-xs font-semibold border-b-2 border-[#0B1F33] dark:border-[#E5C77B] text-[#0B1F33] dark:text-[#E5C77B] whitespace-nowrap shrink-0"
                  >
                    {activeSecondaryTab.label}
                  </button>
                )}
              </div>

              {secondaryTabs.length > 0 && (
                <button
                  type="button"
                  aria-expanded={showMoreCaseTabs}
                  onClick={() => setShowMoreCaseTabs((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 mb-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    showMoreCaseTabs || activeIsSecondary
                      ? 'bg-slate-100 dark:bg-[#162238] text-[#0B1F33] dark:text-[#E5C77B]'
                      : 'text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-[#111C30]'
                  }`}
                >
                  <span>Mais ({secondaryTabs.length})</span>
                  {showMoreCaseTabs ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              )}
            </div>

            {showMoreCaseTabs && secondaryTabs.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pb-2.5 pt-0.5">
                {secondaryTabs.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setCaseTab(t.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap transition-colors ${
                      caseTab === t.id
                        ? 'bg-[#0B1F33] dark:bg-[#E5C77B] text-white dark:text-[#070E1C] border-[#0B1F33] dark:border-[#E5C77B]'
                        : 'bg-slate-50 dark:bg-[#111C30] border-slate-200 dark:border-[#263652] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {feedback && (
            <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-900 dark:text-emerald-300 font-medium flex items-center justify-between gap-2 no-print">
              <span>{feedback}</span>
              <button type="button" onClick={() => setFeedback(null)} className="text-[11px] font-semibold underline shrink-0">
                Fechar
              </button>
            </div>
          )}
          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 text-xs text-[#C82333] dark:text-red-400 font-medium flex items-center justify-between gap-2 no-print">
              <span>{errorMsg}</span>
              <button type="button" onClick={() => setErrorMsg(null)} className="text-[11px] font-semibold underline shrink-0">
                Fechar
              </button>
            </div>
          )}

          {/* ABA 1: RESUMO & VIABILIDADE */}
          {caseTab === 'resumo' && (
            <div className="space-y-6 pt-2">
              {/* Ações operacionais rápidas do caso */}
              <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-xl bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47] no-print">
                <div className="flex flex-wrap gap-2">
                  <UiButton type="button" size="sm" variant="outline" onClick={() => void handleGenerateAutomaticDeadlines()}>
                    <Calendar className="w-3.5 h-3.5" />
                    Gerar Prazos Automáticos
                  </UiButton>
                  <UiButton type="button" size="sm" variant="outline" onClick={() => void handleDuplicateCaseStructure()}>
                    <Copy className="w-3.5 h-3.5" />
                    Duplicar Estrutura do Caso
                  </UiButton>
                  <UiButton type="button" size="sm" variant="outline" onClick={() => setPrintMode('dossie_caso')}>
                    <Printer className="w-3.5 h-3.5" />
                    Imprimir Dossiê A4
                  </UiButton>
                  <UiButton
                    type="button"
                    size="sm"
                    variant="primary"
                    disabled={casePdfBusy}
                    onClick={async () => {
                      if (!activeCase || casePdfBusy) return;
                      setCasePdfBusy(true);
                      try {
                        const { exportDossieCasoPdf } = await import('../pdf/ClientPortalPdfDocuments');
                        const thermo = calcularTermometroDocumentos(caseDocs, empresa.bloqueioProtocoloMinimo || 100);
                        const fn = await exportDossieCasoPdf({
                          empresa,
                          client: activeClient,
                          activeCase,
                          dependents: caseDependents,
                          docs: caseDocs,
                          deadlines: caseDeadlines,
                          thermo,
                          assessments: caseAssessments,
                        });
                        setFeedback(`Dossiê PDF gerado (${fn}).`);
                      } catch (err) {
                        setErrorMsg(err instanceof Error ? err.message : 'Erro ao gerar PDF do dossiê.');
                      } finally {
                        setCasePdfBusy(false);
                      }
                    }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    {casePdfBusy ? 'Gerando PDF...' : 'Baixar Dossiê (PDF)'}
                  </UiButton>
                </div>
                {!activeCase.encerradoEm && (
                  <UiButton type="button" size="sm" variant="danger" onClick={() => setCloseCaseModalOpen(true)}>
                    Encerrar Caso
                  </UiButton>
                )}
              </div>

              {/* Blocos Organizados: Identificação SERMIG vs. Prazos-Chave */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="space-y-3">
                  <p className="text-xs font-bold text-slate-900 dark:text-white border-b border-slate-100 dark:border-[#1E2E47] pb-1.5">
                    1. Enquadramento &amp; Protocolo SERMIG
                  </p>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                        Subcategoria SERMIG
                      </label>
                      <select
                        value={activeCase.visaCategoryId || 'visa_15_mercosul'}
                        onChange={(e) => void handleSaveCaseField({ visaCategoryId: e.target.value }, 'visaCategoryId')}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#263652] text-xs bg-white dark:bg-[#0A111D] text-slate-900 dark:text-slate-100"
                      >
                        {visaCategories.map((v) => (
                          <option key={v.id} value={v.id}>
                            Cód. {v.codigo} — {v.nomePortugues}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                          Número do Pedido SERMIG
                        </label>
                        <input
                          defaultValue={activeCase.numeroPedidoSermig || ''}
                          onBlur={(e) => {
                            if (e.target.value !== (activeCase.numeroPedidoSermig || '')) {
                              void handleSaveCaseField({ numeroPedidoSermig: e.target.value }, 'numeroPedidoSermig');
                            }
                          }}
                          placeholder="Ex.: SOL-2026-000123"
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#263652] bg-white dark:bg-[#0A111D] text-slate-900 dark:text-slate-100 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                          Data do Protocolo
                        </label>
                        <input
                          type="date"
                          defaultValue={activeCase.dataProtocolo || ''}
                          onBlur={(e) => {
                            if (e.target.value !== (activeCase.dataProtocolo || '')) {
                              void handleSaveCaseField({ dataProtocolo: e.target.value }, 'dataProtocolo');
                            }
                          }}
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#263652] bg-white dark:bg-[#0A111D] text-slate-900 dark:text-slate-100 font-mono tabular-nums text-xs"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <p className="text-xs font-bold text-slate-900 dark:text-white border-b border-slate-100 dark:border-[#1E2E47] pb-1.5">
                    2. Prazos Legais &amp; Janelas Críticas
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                        Entrada (90d Estampado)
                      </label>
                      <input
                        type="date"
                        defaultValue={activeCase.dataLimiteEntrada || ''}
                        onBlur={(e) => {
                          if (e.target.value !== (activeCase.dataLimiteEntrada || '')) {
                            void handleSaveCaseField({ dataLimiteEntrada: e.target.value }, 'dataLimiteEntrada');
                          }
                        }}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#263652] bg-white dark:bg-[#0A111D] text-slate-900 dark:text-slate-100 font-mono tabular-nums text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                        Vencimento Residência
                      </label>
                      <input
                        type="date"
                        defaultValue={activeCase.dataVencimentoResidencia || ''}
                        onBlur={(e) => {
                          if (e.target.value !== (activeCase.dataVencimentoResidencia || '')) {
                            void handleSaveCaseField({ dataVencimentoResidencia: e.target.value }, 'dataVencimentoResidencia');
                          }
                        }}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#263652] bg-white dark:bg-[#0A111D] text-slate-900 dark:text-slate-100 font-mono tabular-nums text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                        Prazo Requerimento
                      </label>
                      <input
                        type="date"
                        defaultValue={activeCase.prazoRequerimento || ''}
                        onBlur={(e) => {
                          if (e.target.value !== (activeCase.prazoRequerimento || '')) {
                            void handleSaveCaseField({ prazoRequerimento: e.target.value }, 'prazoRequerimento');
                          }
                        }}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#263652] bg-white dark:bg-[#0A111D] text-slate-900 dark:text-slate-100 font-mono tabular-nums text-xs"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Comprovante de protocolo SERMIG & Histórico de mudanças de status */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 no-print">
                <div className="p-4 rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] space-y-2.5">
                  <p className="text-xs font-bold text-slate-900 dark:text-slate-100">Comprovante Oficial de Protocolo SERMIG</p>
                  <div className="flex flex-wrap items-center gap-2">
                    {activeCase.comprovanteProtocoloUrl && (
                      <a
                        href={activeCase.comprovanteProtocoloUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238]"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Ver Comprovante
                      </a>
                    )}
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-slate-50 dark:bg-[#111C30] text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer hover:bg-slate-100 dark:hover:bg-[#1E2E47]">
                      <Upload className="w-3.5 h-3.5" />
                      {uploadingProtocolo ? 'Enviando...' : activeCase.comprovanteProtocoloUrl ? 'Substituir PDF/Comprovante' : 'Anexar Comprovante SERMIG'}
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png"
                        className="hidden"
                        disabled={uploadingProtocolo}
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          setUploadingProtocolo(true);
                          try {
                            const up = await uploadFileToServer(file);
                            await handleSaveCaseField({ comprovanteProtocoloUrl: up.url }, 'comprovanteProtocoloUrl');
                          } finally {
                            setUploadingProtocolo(false);
                          }
                        }}
                      />
                    </label>
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 dark:border-[#1C324B] bg-white dark:bg-[#0D1E31] space-y-2.5">
                  <p className="text-xs font-bold text-slate-900 dark:text-slate-100">Registrar Mudança / Nota SERMIG</p>
                  <QuickPresetInput
                    value={sermigStatusNote}
                    onChange={setSermigStatusNote}
                    presets={DESPACHOS_SERMIG_PRESETS}
                    placeholder="Selecione um despacho frequente ou escreva uma nota SERMIG..."
                  />
                  <div className="flex justify-end">
                    <UiButton
                      type="button"
                      size="sm"
                      variant="primary"
                      onClick={() => void handleSermigStatusChange(activeCase.statusSermig, sermigStatusNote)}
                    >
                      Registrar Nota SERMIG
                    </UiButton>
                  </div>
                  {(activeCase.historicoStatusSermig || []).length > 0 && (
                    <div className="max-h-28 overflow-y-auto space-y-1 pt-1 border-t border-slate-100 dark:border-[#1E2E47] text-[11px] text-slate-600 dark:text-slate-300">
                      {[...(activeCase.historicoStatusSermig || [])].reverse().map((h, idx) => (
                        <p key={idx}>
                          <strong>{h.status}</strong> ({formatDateTimeBR(h.data)} · {h.autor}){h.nota ? ` — ${h.nota}` : ''}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {activeCase.overrideProtocoloMinimo && (
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-300">
                  <p className="font-semibold">Override de Protocolo Mínimo Registrado</p>
                  <p>
                    Autorizado por {activeCase.overrideProtocoloMinimo.autorizadoPor} em{' '}
                    {formatDateTimeBR(activeCase.overrideProtocoloMinimo.data)}: {activeCase.overrideProtocoloMinimo.justificativa}
                  </p>
                </div>
              )}

              {!isAssistente && (
                <div className="p-5 rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-slate-50 dark:bg-[#111C30] space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Parecer Técnico &amp; Viabilidade (Confrontado com Base Legal)</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        A IA gera um rascunho citando exclusivamente a Base Legal cadastrada. Edite e aprove antes de liberar ao cliente.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={aiParecerLoading}
                        onClick={() => void handleGenerateAiParecer(false)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white disabled:opacity-50 max-w-full"
                        style={{ backgroundColor: 'var(--color-primary)' }}
                      >
                        <Sparkles className="w-3.5 h-3.5 shrink-0" />
                        <span>{aiParecerLoading ? aiParecerProgress || 'Gerando rascunho...' : 'Gerar Parecer com IA'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Direcionamento opcional do consultor */}
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={parecerFoco}
                      onChange={(e) => setParecerFoco(e.target.value)}
                      placeholder="Foco opcional para a IA (ex.: destacar dependente menor, prazo de entrada em 90 dias, contrato remoto)..."
                      className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs text-slate-800 dark:text-slate-100"
                    />
                  </div>

                  <AiServiceHealthMonitor variant="inline" audience="staff" />

                  {aiParecerLoading && aiParecerProgress && (
                    <p className="text-xs font-medium text-slate-600 dark:text-slate-300" role="status" aria-live="polite">
                      {aiParecerProgress}
                    </p>
                  )}

                  {aiParecerError && (
                    <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 text-xs text-[#C82333] dark:text-red-400 font-medium flex flex-wrap items-center justify-between gap-2">
                      <span className="min-w-0 flex-1 break-words">{aiParecerError}</span>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={aiParecerLoading}
                          onClick={() => void handleGenerateAiParecer(true)}
                          className="px-2.5 py-1 rounded border border-red-300 dark:border-red-800/60 bg-white dark:bg-[#0D1422] text-[#C82333] dark:text-red-400 font-semibold hover:bg-red-50 dark:hover:bg-red-950/60 disabled:opacity-50"
                        >
                          Tentar novamente com IA
                        </button>
                        <button
                          type="button"
                          disabled={aiParecerLoading}
                          onClick={handleApplyLocalParecerFallback}
                          className="px-2.5 py-1 rounded border border-amber-300 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-300 font-semibold hover:bg-amber-100 dark:hover:bg-amber-950/60 disabled:opacity-50"
                        >
                          Preencher pelas regras locais
                        </button>
                      </div>
                    </div>
                  )}

                  {parecerDraft && (
                    <form onSubmit={handleSaveParecerDraft} className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="space-y-1 min-w-0">
                          {parecerDraft.modoGratuitoLocal ? (
                            <>
                              <p className="text-xs font-semibold text-sky-900 dark:text-sky-200">
                                Motor Local Gratuito · {parecerDraft.origemLabel || 'Assistente de Regras SERMIG/BCN'}
                              </p>
                              {parecerDraft.mensagemUsuario && (
                                <p className="text-xs text-slate-600 dark:text-slate-300">{parecerDraft.mensagemUsuario}</p>
                              )}
                            </>
                          ) : parecerDraft.fallback || parecerDraft.origem === 'regras' ? (
                            <>
                              <p className="text-xs font-semibold text-amber-950 dark:text-amber-300">
                                {parecerDraft.origemLabel || 'Rascunho estruturado pelas regras SERMIG/BCN'}
                              </p>
                              {parecerDraft.mensagemUsuario && (
                                <p className="text-xs text-amber-900 dark:text-amber-300">{parecerDraft.mensagemUsuario}</p>
                              )}
                            </>
                          ) : (
                            <p className="text-xs font-semibold text-emerald-900 dark:text-emerald-300">
                              {parecerDraft.origemLabel || 'Rascunho editável gerado pela IA'} — revise e ajuste antes de aprovar.
                              {parecerDraft.fromCache && (
                                <span className="ml-1.5 font-normal text-emerald-800 dark:text-emerald-300">
                                  (Cache local{parecerDraft.cacheExpiresAt ? ` · válido até ${formatCacheExpiryTimeBR(parecerDraft.cacheExpiresAt)}` : ''})
                                </span>
                              )}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleCopyParecerText('draft', parecerDraft)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238]"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            {copiedParecerId === 'draft' ? 'Copiado!' : 'Copiar'}
                          </button>
                          <button
                            type="button"
                            disabled={aiParecerLoading || savingParecer}
                            onClick={() => void handleGenerateAiParecer(true)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#162238] disabled:opacity-50"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            {aiParecerLoading ? aiParecerProgress || 'Atualizando...' : 'Regerar com IA'}
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Enquadramento Legal</label>
                          <textarea
                            rows={4}
                            value={parecerDraft.enquadramentoLegal}
                            onChange={(e) => updateParecerDraft({ ...parecerDraft, enquadramentoLegal: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Elegibilidade &amp; Riscos</label>
                          <textarea
                            rows={4}
                            value={parecerDraft.elegibilidadeRiscos}
                            onChange={(e) => updateParecerDraft({ ...parecerDraft, elegibilidadeRiscos: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Fundamentação Normativa</label>
                          <textarea
                            rows={3}
                            value={parecerDraft.fundamentacaoNormativa}
                            onChange={(e) => updateParecerDraft({ ...parecerDraft, fundamentacaoNormativa: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Recomendações ao Cliente</label>
                          <textarea
                            rows={3}
                            value={parecerDraft.recomendacoes}
                            onChange={(e) => updateParecerDraft({ ...parecerDraft, recomendacoes: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs"
                          />
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-100 dark:border-[#1E2E47]">
                        <div className="flex flex-wrap items-center gap-4">
                          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                            <span>Nota de Viabilidade (0–100):</span>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={parecerDraft.notaGeral}
                              onChange={(e) =>
                                updateParecerDraft({
                                  ...parecerDraft,
                                  notaGeral: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                                })
                              }
                              className="w-20 px-2 py-1 rounded border border-slate-300 dark:border-[#2C3F5E] font-mono tabular-nums text-xs"
                            />
                          </label>
                          <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
                            <input
                              type="checkbox"
                              checked={parecerDraft.liberadoAoCliente}
                              onChange={(e) => updateParecerDraft({ ...parecerDraft, liberadoAoCliente: e.target.checked })}
                            />
                            Liberar versão aprovada no Portal do Cliente
                          </label>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={savingParecer}
                            onClick={() => updateParecerDraft(null)}
                            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-medium disabled:opacity-50"
                          >
                            Descartar
                          </button>
                          <button
                            type="submit"
                            disabled={savingParecer}
                            className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#1E7E34] disabled:opacity-50"
                          >
                            {savingParecer ? 'Salvando...' : 'Aprovar e Salvar Versão'}
                          </button>
                        </div>
                      </div>
                    </form>
                  )}

                  {caseAssessments.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">Versões Salvas:</p>
                      {caseAssessments.map((va) => (
                        <div key={va.id} className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-lg p-3.5 text-xs space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-slate-900 dark:text-slate-100">
                              Versão {va.versao} · Nota {va.notaGeral}/100 · {formatDateTimeBR(va.createdAt)} · {va.autorNome}
                            </span>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={va.liberadoAoCliente ? 'text-[#1E7E34] font-semibold' : 'text-slate-500 dark:text-slate-400'}>
                                {va.liberadoAoCliente ? 'Liberado ao cliente' : 'Uso interno'}
                              </span>
                              <button
                                type="button"
                                onClick={() => void handleCopyParecerText(va.id, va)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238] text-[11px] font-semibold whitespace-nowrap shrink-0"
                              >
                                <Copy className="w-3 h-3" />
                                {copiedParecerId === va.id ? 'Copiado!' : 'Copiar'}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateParecerDraft({
                                    origem: va.rascunhoIa ? 'principal' : 'regras',
                                    origemLabel: `Editando a partir da Versão ${va.versao}`,
                                    enquadramentoLegal: va.enquadramentoLegal,
                                    elegibilidadeRiscos: va.elegibilidadeRiscos,
                                    fundamentacaoNormativa: va.fundamentacaoNormativa,
                                    recomendacoes: va.recomendacoes,
                                    notaGeral: va.notaGeral || 85,
                                    liberadoAoCliente: va.liberadoAoCliente,
                                  })
                                }
                                className="px-2 py-1 rounded border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238] text-[11px] font-semibold whitespace-nowrap shrink-0"
                              >
                                Nova versão desta
                              </button>
                              {canManageClients && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const nextLib = !va.liberadoAoCliente;
                                    await saveDocumentAudited(
                                      'viabilityAssessments',
                                      va.id,
                                      { ...va, liberadoAoCliente: nextLib },
                                      false,
                                      role,
                                      'liberar_parecer',
                                      va,
                                    );
                                    if (nextLib && !activeCase.relatorioViabilidadeLiberado) {
                                      await handleSaveCaseField({ relatorioViabilidadeLiberado: true }, 'liberar_parecer');
                                    } else {
                                      await onRefresh();
                                    }
                                    setFeedback(
                                      nextLib
                                        ? `Parecer v${va.versao} liberado para visualização no Portal do Cliente.`
                                        : `Parecer v${va.versao} ocultado do Portal do Cliente.`,
                                    );
                                  }}
                                  className="px-2 py-1 rounded border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238] text-[11px] font-semibold whitespace-nowrap shrink-0"
                                >
                                  {va.liberadoAoCliente ? 'Ocultar do Portal' : 'Liberar no Portal'}
                                </button>
                              )}
                              {canManageClients && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeleteTarget({
                                      kind: 'assessment',
                                      item: va,
                                      label: `Versão ${va.versao}`,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-red-200 dark:border-red-800/60 text-[#C82333] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60 text-[11px] font-semibold whitespace-nowrap shrink-0"
                                  aria-label={`Excluir parecer versão ${va.versao}`}
                                >
                                  <Trash2 className="w-3 h-3" />
                                  Excluir
                                </button>
                              )}
                            </div>
                          </div>
                          <p className="text-slate-700 dark:text-slate-200 whitespace-pre-wrap">{va.enquadramentoLegal}</p>
                          <p className="text-slate-600 dark:text-slate-300 whitespace-pre-wrap">{va.recomendacoes}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ABA 2: DEPENDENTES */}
          {caseTab === 'dependentes' && (
            <div className="space-y-5 pt-2">
              {canManageClients && (
                <form onSubmit={handleAddDependent} className="p-4 rounded-xl bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47] grid grid-cols-1 sm:grid-cols-6 gap-3 items-end">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Nome completo do dependente</label>
                    <input
                      required
                      value={depForm.nomeCompleto}
                      onChange={(e) => setDepForm({ ...depForm, nomeCompleto: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Parentesco</label>
                    <select
                      value={depForm.parentesco}
                      onChange={(e) => setDepForm({ ...depForm, parentesco: e.target.value as Dependent['parentesco'] })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422]"
                    >
                      <option value="Cônjuge">Cônjuge</option>
                      <option value="Companheiro(a)">Companheiro(a)</option>
                      <option value="Filho(a)">Filho(a)</option>
                      <option value="Enteado(a)">Enteado(a)</option>
                      <option value="Pai/Mãe">Pai/Mãe</option>
                      <option value="Outro">Outro</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Idade</label>
                    <input
                      type="number"
                      min={0}
                      max={110}
                      value={depForm.idade}
                      onChange={(e) => setDepForm({ ...depForm, idade: e.target.value })}
                      placeholder="Ex.: 12"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Passaporte</label>
                    <input
                      value={depForm.passaporteNumero}
                      onChange={(e) => setDepForm({ ...depForm, passaporteNumero: e.target.value })}
                      placeholder="Nº passaporte"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Validade Passaporte</label>
                    <input
                      type="date"
                      value={depForm.passaporteValidade}
                      onChange={(e) => setDepForm({ ...depForm, passaporteValidade: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422]"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
                      <input
                        type="checkbox"
                        checked={depForm.estudante}
                        onChange={(e) => setDepForm({ ...depForm, estudante: e.target.checked })}
                      />
                      Dependente estudante (aplicável prorrogação até 24 anos, Art. 74 Ley 21.325)
                    </label>
                  </div>
                  <div className="sm:col-span-2 flex justify-end">
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-lg text-xs font-semibold text-white"
                      style={{ backgroundColor: 'var(--color-primary)' }}
                    >
                      + Adicionar Dependente
                    </button>
                  </div>
                </form>
              )}

              {caseDependents.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400 py-4">Nenhum dependente vinculado a este cliente.</p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-[#1E2E47] border border-slate-200 dark:border-[#1E2E47] rounded-xl">
                  {caseDependents.map((dep) => {
                    const passDays = daysUntilDate(dep.passaporteValidade);
                    const depDocsCount = caseDocs.filter((d) => d.pessoa === dep.nomeCompleto).length;
                    return (
                      <div key={dep.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div>
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {dep.nomeCompleto}
                            {dep.idade !== undefined ? ` (${dep.idade} anos)` : ''}
                            {dep.estudante ? ' · Estudante' : ''}
                          </p>
                          <p className="text-slate-500 dark:text-slate-400">
                            {dep.parentesco}
                            {dep.passaporteNumero ? ` · Passaporte ${dep.passaporteNumero}` : ''}
                            {dep.passaporteValidade ? ` · Val. ${formatDateBR(dep.passaporteValidade)}` : ''}
                          </p>
                          {passDays !== null && passDays < 365 && (
                            <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 mt-0.5">
                              Alerta: passaporte com menos de 12 meses de validade ({passDays} dias).
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setDocPersonFilter(dep.nomeCompleto);
                              setCaseTab('documentos');
                            }}
                            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238]"
                          >
                            Ver Documentos ({depDocsCount})
                          </button>
                          {canManageClients && (
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  kind: 'dependent',
                                  item: dep,
                                  label: dep.nomeCompleto,
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-800/60 text-[#C82333] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60 text-xs font-semibold whitespace-nowrap shrink-0"
                              aria-label={`Remover ${dep.nomeCompleto}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Excluir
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

          {/* ABA 3: DOCUMENTOS (Checklist, Esteira, Termômetro, Cronograma, IA, Lote, ZIP, Preview) */}
          {caseTab === 'documentos' && (
            <div className="space-y-6 pt-2">
              {/* Termômetro e ações em lote */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 no-print">
                <div className="lg:col-span-2 p-4 rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-slate-50 dark:bg-[#111C30] space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      Termômetro Ponderado (mínimo para protocolo: {empresa.bloqueioProtocoloMinimo || 100}%)
                    </p>
                    <span
                      className={`text-base font-bold tabular-nums ${getDocsReadinessColorClass(thermo.notaGeral)}`}
                    >
                      {thermo.notaGeral}% · {thermo.faixa}
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-200 dark:bg-[#1E2E47] overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${thermo.notaGeral}%`, backgroundColor: thermo.corHex }} />
                  </div>
                  {thermo.porPessoa.length > 0 && (
                    <div className="flex flex-wrap gap-3 text-[11px] text-slate-600 dark:text-slate-300">
                      {thermo.porPessoa.map((p) => (
                        <span key={p.pessoa}>
                          <strong>{p.pessoa}:</strong> {p.nota}% ({p.aprovados}/{p.totalObrigatorios} obrig.)
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="p-4 rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] flex flex-col justify-center gap-2">
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={handleGenerateChecklistDocs}
                      className="px-3 py-2 rounded-lg text-xs font-semibold text-white"
                      style={{ backgroundColor: 'var(--color-primary)' }}
                    >
                      Gerar Checklist
                    </button>
                    <button
                      type="button"
                      disabled={zipBusy || caseDocs.length === 0}
                      onClick={() => void handleDownloadCaseZip(docPersonFilter)}
                      className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#162238] disabled:opacity-50"
                    >
                      <FolderArchive className="w-3.5 h-3.5" />
                      {zipBusy ? 'Gerando...' : 'Baixar ZIP'}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPrintMode('relacao')}
                      className="px-2 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238]"
                    >
                      Relação A4
                    </button>
                    <button
                      type="button"
                      onClick={() => setPrintMode('apostila')}
                      className="px-2 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238]"
                    >
                      Checklist Haia
                    </button>
                    <button
                      type="button"
                      onClick={() => setPrintMode('pacote')}
                      className="px-2 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238]"
                    >
                      Pacote SERMIG
                    </button>
                  </div>
                </div>
              </div>

              {/* Cronograma Reverso de Emissões */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] space-y-3 no-print">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Cronograma Inteligente de Emissão Reversa</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Calcula datas sugeridas a partir da data-alvo do protocolo para evitar vencimento de certidões (ex.: Antecedentes PF 60d).
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="date"
                      value={dataAlvoProtocolo}
                      onChange={(e) => setDataAlvoProtocolo(e.target.value)}
                      aria-label="Data alvo do protocolo"
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleApplyCronogramaDatas}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#162238]"
                    >
                      Aplicar datas ao checklist
                    </button>
                  </div>
                </div>
                {schedulePreview.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {schedulePreview.map((item) => (
                      <div key={item.requirement.id} className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47] text-xs">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          #{item.ordem} {item.requirement.nomeDocumento}
                        </p>
                        <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                          Emitir até <strong className="tabular-nums">{item.dataSugeridaBR}</strong> · {item.janelaObservacao}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Filtros por Pessoa/Status + Modal Documento Completo + Adição rápida */}
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47] no-print">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={docPersonFilter}
                    onChange={(e) => setDocPersonFilter(e.target.value)}
                    aria-label="Filtrar documentos por pessoa"
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs font-semibold"
                  >
                    <option value="Todos">Pessoa: Todos ({caseDocs.length})</option>
                    {allDocPessoas.map((p) => (
                      <option key={p} value={p}>
                        {p} ({caseDocs.filter((d) => d.pessoa === p).length})
                      </option>
                    ))}
                  </select>
                  <select
                    value={docStatusFilter}
                    onChange={(e) => setDocStatusFilter(e.target.value)}
                    aria-label="Filtrar documentos por status"
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs font-semibold"
                  >
                    <option value="Todos">Status: Todos</option>
                    <option value="Pendente">Pendente</option>
                    <option value="Enviado">Enviado</option>
                    <option value="Em análise">Em análise</option>
                    <option value="Aprovado">Aprovado</option>
                    <option value="Reprovado">Reprovado</option>
                    <option value="Vencido">Vencido</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setLegalModalOpen(true)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs font-semibold text-[var(--color-primary)]"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    Ver Base Legal
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setEditingDoc({
                      id: makeId('doc'),
                      pessoa: docPersonFilter === 'Todos' ? 'Titular' : docPersonFilter,
                      categoriaDoc: 'Identidade',
                      etapaEsteira: '1 Aguardando Envio',
                      ordemEmissao: caseDocs.length + 1,
                      status: 'Pendente',
                      validadeDias: 0,
                      exigeApostila: false,
                      exigeTraducao: false,
                      obrigatorio: true,
                      peso: 3,
                      versao: 1,
                    });
                    setDocModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-white"
                  style={{ backgroundColor: 'var(--color-primary)' }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  Novo Documento Completo
                </button>
              </div>

              {aiDocError && (
                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 text-xs text-[#C82333] dark:text-red-400 font-medium flex items-center justify-between gap-2 no-print">
                  <span>{aiDocError}</span>
                  <button
                    type="button"
                    onClick={() => setAiDocError(null)}
                    className="p-1 rounded hover:bg-red-100 dark:hover:bg-red-950/60"
                    aria-label="Fechar aviso"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Barra de ações em lote */}
              {selectedDocIds.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-900 text-white text-xs no-print">
                  <span className="font-semibold inline-flex items-center gap-1.5">
                    <CheckSquare className="w-4 h-4" />
                    {selectedDocIds.length} documento(s) selecionado(s)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleBatchDocAction('aprovar')}
                      className="px-2.5 py-1 rounded bg-[#1E7E34] font-semibold"
                    >
                      Aprovar em lote
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleBatchDocAction('apostilado')}
                      className="px-2.5 py-1 rounded bg-white dark:bg-[#0D1422] text-slate-900 dark:text-slate-100 font-semibold"
                    >
                      Marcar Apostilado
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleBatchDocAction('traduzido')}
                      className="px-2.5 py-1 rounded bg-white dark:bg-[#0D1422] text-slate-900 dark:text-slate-100 font-semibold"
                    >
                      Marcar Traduzido
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleBatchDocAction('complementacao')}
                      className="px-2.5 py-1 rounded bg-[#C82333] font-semibold"
                    >
                      Solicitar Complementação
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedDocIds([])}
                      className="px-2.5 py-1 rounded border border-slate-500"
                    >
                      Limpar
                    </button>
                  </div>
                </div>
              )}

              {/* Adicionar documento rápido */}
              <form onSubmit={handleAddManualDoc} className="flex flex-wrap gap-2 items-center no-print">
                <input
                  value={newDocName}
                  onChange={(e) => setNewDocName(e.target.value)}
                  placeholder="Adicionar documento extra rápido ao checklist..."
                  className="flex-1 min-w-[220px] px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs"
                />
                <select
                  value={newDocPessoa}
                  onChange={(e) => setNewDocPessoa(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422]"
                >
                  <option value="Titular">Titular</option>
                  {caseDependents.map((d) => (
                    <option key={d.id} value={d.nomeCompleto}>
                      {d.nomeCompleto}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#162238]"
                >
                  + Incluir rápido
                </button>
              </form>

              {/* Lista de documentos na esteira */}
              {filteredCaseDocs.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400 py-4 text-center">
                  Nenhum documento correspondente aos filtros. Clique em &ldquo;Gerar Checklist&rdquo; ou &ldquo;Novo Documento Completo&rdquo;.
                </p>
              ) : (
                <div className="space-y-3">
                  {filteredCaseDocs.map((d) => {
                    const expDays = daysUntilDate(d.dataValidadeCalculada);
                    const expiresBeforeProtocol =
                      Boolean(d.dataValidadeCalculada) && Boolean(dataAlvoProtocolo) && d.dataValidadeCalculada! < dataAlvoProtocolo;
                    const isSelected = selectedDocIds.includes(d.id);
                    const stdFilename = formatStandardDocFilename(
                      d.pessoa,
                      d.nomeDocumento,
                      d.dataEmissao,
                      d.arquivoNome?.split('.').pop() || 'pdf',
                    );
                    const whatsDocMsg = `Olá ${activeClient?.nomeCompleto || ''}, sobre o documento "${d.nomeDocumento}" (${d.pessoa}): ${
                      d.motivoReprovacao
                        ? `precisamos de ajuste/reenvio por: ${d.motivoReprovacao}.`
                        : 'aguardamos o envio pelo Portal do Cliente.'
                    }`;

                    return (
                      <div key={d.id} className={`border rounded-xl p-4 space-y-3 ${isSelected ? 'border-[var(--color-primary)] bg-slate-50/70 dark:bg-[#111C30]/70' : 'border-slate-200 dark:border-[#1E2E47]'}`}>
                        <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                          <div className="flex items-start gap-2.5">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={(e) =>
                                setSelectedDocIds((prev) =>
                                  e.target.checked ? [...prev, d.id] : prev.filter((id) => id !== d.id),
                                )
                              }
                              aria-label={`Selecionar ${d.nomeDocumento}`}
                              className="mt-1"
                            />
                            <div>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                Ordem #{d.ordemEmissao} · {d.pessoa} · {d.categoriaDoc} · Peso {d.peso}/5 ·{' '}
                                {d.obrigatorio ? 'Obrigatório' : 'Opcional'}
                                {d.prazoSugeridoEmissao ? ` · Emitir até ${formatDateBR(d.prazoSugeridoEmissao)}` : ''}
                              </p>
                              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{d.nomeDocumento}</p>
                              <div className="flex flex-wrap gap-2 mt-1 text-[11px]">
                                {d.dataValidadeCalculada && (
                                  <span
                                    className={`font-semibold ${
                                      expDays !== null && expDays <= 0
                                        ? 'text-[#C82333] dark:text-red-400'
                                        : expDays !== null && expDays <= 7
                                          ? 'text-[#C82333] dark:text-red-400'
                                          : expDays !== null && expDays <= 30
                                            ? 'text-amber-700 dark:text-amber-300'
                                            : 'text-slate-600 dark:text-slate-300'
                                    }`}
                                  >
                                    {expDays !== null && expDays <= 0
                                      ? `Vencido (${formatDateBR(d.dataValidadeCalculada)})`
                                      : expDays !== null && expDays <= 7
                                        ? `Vence em ${expDays}d`
                                        : expDays !== null && expDays <= 15
                                          ? `Vence em ${expDays}d`
                                          : expDays !== null && expDays <= 30
                                            ? `Vence em ${expDays}d`
                                            : `Válido até ${formatDateBR(d.dataValidadeCalculada)}`}
                                  </span>
                                )}
                                {expiresBeforeProtocol && (
                                  <span className="font-semibold text-[#C82333] dark:text-red-400">
                                    Vence antes do protocolo estimado ({formatDateBR(dataAlvoProtocolo)})
                                  </span>
                                )}
                                {d.orgaoEmissor && <span className="text-slate-500 dark:text-slate-400">Órgão: {d.orgaoEmissor}</span>}
                                {(d.anexos?.length || 0) > 1 && (
                                  <span className="text-slate-500 dark:text-slate-400">{d.anexos!.length} anexo(s)</span>
                                )}
                                {d.arquivoTamanhoBytes && (
                                  <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                                    {formatFileSizeBytes(d.arquivoTamanhoBytes)}
                                  </span>
                                )}
                                {d.storageBackend === 'firebase_storage' && (
                                  <span className="text-emerald-700 dark:text-emerald-300 font-medium">Firebase Storage</span>
                                )}
                              </div>
                              {d.metadataTags && d.metadataTags.length > 0 && (
                                <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1">
                                  <span className="font-semibold text-slate-700 dark:text-slate-200">Triagem automática:</span>{' '}
                                  {d.metadataTags.map((tag) => formatReviewTagLabel(tag)).join(' · ')}
                                  {d.reviewMetadata?.uploadedByEmail ? ` · Enviado por ${d.reviewMetadata.uploadedByEmail}` : ''}
                                </p>
                              )}
                              {d.analiseIaSugestao && (
                                <p className="text-xs text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47] rounded-lg px-2.5 py-1.5 mt-1.5">
                                  {d.analiseIaSugestao}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 min-w-0 no-print">
                            {d.arquivoUrl && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    void logSensitiveDocumentAccess(d, 'visualizar', role);
                                    setPreviewDocModal(d);
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238]"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  Preview v{d.versao}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    void logSensitiveDocumentAccess(d, 'baixar', role);
                                    triggerDocumentDownload(
                                      d.arquivoUrl!,
                                      inferDownloadFilename(d, stdFilename),
                                    );
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238]"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  Baixar
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              disabled={uploadingDocId !== null}
                              onClick={() => setStaffScannerTargetDoc(d)}
                              title={
                                detectSermigDocumentProfile(d) === 'foto_sermig'
                                  ? 'Tirar ou padronizar foto no padrão SERMIG (fundo branco 4:5 JPG)'
                                  : 'Escanear ou padronizar imagem em PDF A4 padrão SERMIG'
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238] disabled:opacity-50"
                            >
                              <Camera className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C76B]" />
                              {detectSermigDocumentProfile(d) === 'foto_sermig' ? 'Foto SERMIG' : 'Câmera'}
                            </button>
                            <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer hover:bg-slate-50 dark:hover:bg-[#162238]">
                              <Upload className="w-3.5 h-3.5" />
                              {uploadingDocId === d.id ? 'Padronizando...' : 'Anexar'}
                              <input
                                type="file"
                                multiple
                                accept=".pdf,.jpg,.jpeg,.png,.webp"
                                className="hidden"
                                onChange={(e) => {
                                  if (e.target.files?.length) void handleUploadDocStaff(d, e.target.files);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingDoc(d);
                                setDocModalOpen(true);
                              }}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238]"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              disabled={aiDocLoadingId !== null}
                              onClick={() => void handleAnalyzeDocIa(d)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#162238] disabled:opacity-50"
                            >
                              <Sparkles className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                              {aiDocLoadingId === d.id ? aiDocProgress || 'Analisando...' : 'Sugestão IA'}
                            </button>
                            {activeClient?.whatsapp && (
                              <button
                                type="button"
                                onClick={async () => {
                                  openExternalSafe(buildWhatsAppUrl(activeClient.whatsapp, whatsDocMsg));
                                  await onLogWhatsApp(activeClient.id, activeCase.id, `Cobrança Doc: ${d.nomeDocumento}`, whatsDocMsg);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#1E7E34]"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                Cobrar
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 text-xs pt-2 border-t border-slate-100 dark:border-[#1E2E47] no-print">
                          <select
                            value={d.status}
                            onChange={(e) => {
                              const nextSt = e.target.value as CaseDocument['status'];
                              if (nextSt === 'Reprovado' && !d.motivoReprovacao) {
                                void handleUpdateDoc(d, {
                                  status: 'Reprovado',
                                  motivoReprovacao: 'Documento pendente de ajuste — informe o detalhe específico abaixo.',
                                });
                              } else {
                                void handleUpdateDoc(d, { status: nextSt });
                              }
                            }}
                            aria-label="Status do documento"
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] font-semibold"
                          >
                            <option value="Pendente">Pendente</option>
                            <option value="Enviado">Enviado</option>
                            <option value="Em análise">Em análise</option>
                            <option value="Aprovado">Aprovado</option>
                            <option value="Reprovado">Reprovado</option>
                            <option value="Vencido">Vencido</option>
                          </select>
                          <select
                            value={d.etapaEsteira}
                            onChange={(e) => void handleUpdateDoc(d, { etapaEsteira: e.target.value as DocumentStep })}
                            aria-label="Etapa da esteira"
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422]"
                          >
                            {DOCUMENT_STEPS.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                          <input
                            type="date"
                            value={d.dataEmissao || ''}
                            onChange={(e) => void handleUpdateDoc(d, { dataEmissao: e.target.value })}
                            title="Data de emissão"
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422]"
                          />
                          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#1E2E47] bg-slate-50 dark:bg-[#111C30]">
                            <input
                              type="checkbox"
                              checked={d.apostilado}
                              onChange={(e) => void handleUpdateDoc(d, { apostilado: e.target.checked })}
                            />
                            Apostilado{d.exigeApostila && !d.apostilado ? ' (obrig.)' : ''}
                          </label>
                          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#1E2E47] bg-slate-50 dark:bg-[#111C30]">
                            <input
                              type="checkbox"
                              checked={d.traduzido}
                              onChange={(e) => void handleUpdateDoc(d, { traduzido: e.target.checked })}
                            />
                            Traduzido{d.exigeTraducao && !d.traduzido ? ' (obrig.)' : ''}
                          </label>
                          {canManageClients && (
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  kind: 'document',
                                  item: d,
                                  label: `${d.nomeDocumento} (${d.pessoa})`,
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-800/60 text-[#C82333] dark:text-red-400 bg-white dark:bg-[#0D1422] hover:bg-red-50 dark:hover:bg-red-950/60 font-semibold whitespace-nowrap shrink-0"
                              aria-label={`Excluir documento ${d.nomeDocumento}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Excluir
                            </button>
                          )}
                        </div>

                        {d.status === 'Reprovado' && (
                          <div className="space-y-1.5">
                            <label className="block text-[11px] font-bold text-[#C82333] dark:text-red-400">
                              Motivo da reprovação (obrigatório — exibido ao cliente no Portal):
                            </label>
                            <div className="flex flex-wrap gap-1">
                              {MOTIVOS_REPROVACAO_DOC_OPTIONS.map((opt) => (
                                <button
                                  key={opt.value}
                                  type="button"
                                  onClick={() => void handleUpdateDoc(d, { motivoReprovacao: opt.value })}
                                  className={`px-2 py-0.5 rounded-md border text-[11px] transition-colors ${
                                    d.motivoReprovacao === opt.value
                                      ? 'border-[#C82333] bg-[#C82333] text-white font-semibold'
                                      : 'border-red-200 dark:border-red-800/60 bg-white dark:bg-[#0D1422] text-[#C82333] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                            <input
                              required
                              key={`${d.id}-${d.motivoReprovacao || ''}`}
                              defaultValue={d.motivoReprovacao || ''}
                              onBlur={(e) => {
                                if (e.target.value !== (d.motivoReprovacao || '')) {
                                  void handleUpdateDoc(d, { motivoReprovacao: e.target.value });
                                }
                              }}
                              placeholder="Ou digite um motivo personalizado..."
                              className="w-full px-3 py-1.5 rounded-lg border border-red-300 dark:border-red-800/60 bg-red-50 dark:bg-red-950/40 text-xs text-[#C82333] dark:text-red-400"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {activeClient?.userId && (
                <div className="pt-2">
                  <ProfileIdentityDocumentsCard
                    userProfile={userProfile}
                    targetUid={activeClient.userId}
                    readOnly
                    compact
                    title="Fotos e Documentos no Cofre do Perfil do Cliente"
                    subtitle="Capturas salvas pelo cliente no perfil pessoal (sincronizadas em tempo real para conferência do consultor)."
                  />
                </div>
              )}

              {/* Área de impressão A4 / Checklist Haia / Pacote SERMIG / Dossiê Caso */}
              {printMode && (
                <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4" role="dialog" aria-modal="true">
                  <div className="bg-white dark:bg-[#0D1422] rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#1E2E47] pb-3 no-print">
                      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                        {printMode === 'relacao'
                          ? 'Relação Priorizada de Documentos (A4)'
                          : printMode === 'apostila'
                            ? 'Checklist Apostila de Haia & Traduções'
                            : printMode === 'dossie_caso'
                              ? 'Dossiê Consolidado do Caso (A4)'
                              : 'Pacote Consolidado SERMIG (Somente Aprovados)'}
                      </h3>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={casePdfBusy}
                          onClick={async () => {
                            if (!activeCase || casePdfBusy) return;
                            setCasePdfBusy(true);
                            try {
                              const { exportDossieCasoPdf } = await import('../pdf/ClientPortalPdfDocuments');
                              const thermo = calcularTermometroDocumentos(caseDocs, empresa.bloqueioProtocoloMinimo || 100);
                              const modeFilter =
                                printMode === 'apostila' ? 'apostila' : printMode === 'pacote' ? 'pacote' : 'all';
                              const fn = await exportDossieCasoPdf({
                                empresa,
                                client: activeClient,
                                activeCase,
                                dependents: caseDependents,
                                docs: caseDocs,
                                deadlines: caseDeadlines,
                                thermo,
                                assessments: caseAssessments,
                                filterMode: modeFilter,
                              });
                              setFeedback(`PDF exportado com sucesso (${fn}).`);
                            } catch (err) {
                              setErrorMsg(err instanceof Error ? err.message : 'Erro ao exportar PDF.');
                            } finally {
                              setCasePdfBusy(false);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white disabled:opacity-50"
                          style={{ backgroundColor: 'var(--color-primary)' }}
                        >
                          <Download className="w-3.5 h-3.5" />
                          {casePdfBusy ? 'Gerando PDF...' : 'Baixar PDF A4'}
                        </button>
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#162238]"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Imprimir
                        </button>
                        <button
                          type="button"
                          onClick={() => setPrintMode(null)}
                          className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-medium"
                        >
                          Fechar
                        </button>
                      </div>
                    </div>

                    <div className="space-y-3 text-xs">
                      <p className="font-bold text-sm text-slate-900 dark:text-slate-100">{empresa.nome_empresa}</p>
                      <p>
                        <strong>Cliente:</strong> {activeClient?.nomeCompleto} · <strong>Processo:</strong> {activeCase.titulo} ·{' '}
                        <strong>SERMIG:</strong> {activeCase.statusSermig} ({activeCase.numeroPedidoSermig || 'S/Nº'})
                      </p>
                      <div className="overflow-x-auto max-w-full">
                        <table className="w-full min-w-[600px] border-collapse border border-slate-300 dark:border-[#2C3F5E] text-left">
                          <thead>
                            <tr className="bg-slate-100 dark:bg-[#162238]">
                              <th className="p-2 border border-slate-300 dark:border-[#2C3F5E]">Ordem</th>
                              <th className="p-2 border border-slate-300 dark:border-[#2C3F5E]">Pessoa</th>
                              <th className="p-2 border border-slate-300 dark:border-[#2C3F5E]">Documento</th>
                              <th className="p-2 border border-slate-300 dark:border-[#2C3F5E]">Prazo Sugerido</th>
                              <th className="p-2 border border-slate-300 dark:border-[#2C3F5E]">Apostila / Tradução</th>
                              <th className="p-2 border border-slate-300 dark:border-[#2C3F5E]">Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {caseDocs
                              .filter((d) => {
                                if (printMode === 'apostila') return d.exigeApostila || d.exigeTraducao;
                                if (printMode === 'pacote') return d.status === 'Aprovado';
                                return true;
                              })
                              .sort((a, b) => a.ordemEmissao - b.ordemEmissao)
                              .map((d) => (
                                <tr key={d.id}>
                                  <td className="p-2 border border-slate-300 dark:border-[#2C3F5E] tabular-nums">#{d.ordemEmissao}</td>
                                  <td className="p-2 border border-slate-300 dark:border-[#2C3F5E]">{d.pessoa}</td>
                                  <td className="p-2 border border-slate-300 dark:border-[#2C3F5E]">{d.nomeDocumento}</td>
                                  <td className="p-2 border border-slate-300 dark:border-[#2C3F5E] tabular-nums">{formatDateBR(d.prazoSugeridoEmissao)}</td>
                                  <td className="p-2 border border-slate-300 dark:border-[#2C3F5E]">
                                    {d.exigeApostila ? (d.apostilado ? 'Apostilado' : 'Pendente Apostila') : 'Não exige'} /{' '}
                                    {d.exigeTraducao ? (d.traduzido ? 'Traduzido' : 'Pendente Trad.') : 'Não exige'}
                                  </td>
                                  <td className="p-2 border border-slate-300 dark:border-[#2C3F5E]">{d.status}</td>
                                </tr>
                              ))}
                          </tbody>
                        </table>
                      </div>
                      {printMode === 'dossie_caso' && caseDeadlines.length > 0 && (
                        <div className="pt-2">
                          <p className="font-bold mb-1">Prazos do Processo:</p>
                          {caseDeadlines.map((dl) => (
                            <p key={dl.id}>• {dl.titulo} — {formatDateBR(dl.dataLimite)} ({dl.concluido ? 'Concluído' : 'Ativo'})</p>
                          ))}
                        </div>
                      )}
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-2">{empresa.avisoLegal}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ABA 4: ORÇAMENTO & FINANCEIRO (OCULTO PARA ASSISTENTE) */}
          {caseTab === 'financeiro' && !isAssistente && (
            <div className="space-y-6 pt-2">
              <form onSubmit={handleSaveCaseFinancial} className="p-4 rounded-xl bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47] grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Valor do Contrato</label>
                  <input
                    type="number"
                    step="0.01"
                    value={finContractValor || (caseFinancial ? String(caseFinancial.valorContrato) : '')}
                    onChange={(e) => setFinContractValor(e.target.value)}
                    placeholder="0,00"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Moeda</label>
                  <select
                    value={finContractMoeda}
                    onChange={(e) => setFinContractMoeda(e.target.value as CurrencyCode)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422]"
                  >
                    <option value="BRL">BRL (R$)</option>
                    <option value="CLP">CLP</option>
                    <option value="USD">USD</option>
                  </select>
                </div>
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 pb-2">
                  <input
                    type="checkbox"
                    checked={finContractLiberado}
                    onChange={(e) => setFinContractLiberado(e.target.checked)}
                  />
                  Visível ao cliente no Portal
                </label>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-white"
                  style={{ backgroundColor: 'var(--color-primary)' }}
                >
                  Salvar Valor do Contrato
                </button>
              </form>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="border border-slate-200 dark:border-[#1E2E47] rounded-xl p-4 space-y-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Orçamentos do Cliente ({caseBudgets.length})</h3>
                  {caseBudgets.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">Crie ou envie orçamentos na aba Financeiro do menu lateral.</p>
                  ) : (
                    caseBudgets.map((b) => (
                      <div key={b.id} className="p-3 rounded-lg bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47] text-xs flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 dark:text-slate-100 break-words">{b.titulo}</p>
                          <p className="text-slate-500 dark:text-slate-400">Nº {b.numeroOrcamento} · {b.status}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold tabular-nums">{formatCurrency(b.totalGeral, b.moedaPrincipal)}</span>
                          {canManageClients && (
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  kind: 'budget',
                                  item: b,
                                  label: `${b.titulo} (Nº ${b.numeroOrcamento})`,
                                })
                              }
                              aria-label={`Excluir orçamento ${b.titulo}`}
                              className="p-1.5 rounded border border-red-200 dark:border-red-800/60 text-[#C82333] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="border border-slate-200 dark:border-[#1E2E47] rounded-xl p-4 space-y-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Parcelas &amp; Lançamentos ({caseFinRecords.length})</h3>
                  {caseFinRecords.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">Nenhum lançamento financeiro vinculado.</p>
                  ) : (
                    caseFinRecords.map((f) => (
                      <div key={f.id} className="p-3 rounded-lg bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47] text-xs flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 dark:text-slate-100 break-words">{f.descricao}</p>
                          <p className="text-slate-500 dark:text-slate-400">Venc. {formatDateBR(f.vencimento)} · {f.status}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold tabular-nums">{formatCurrency(f.valor, f.moeda)}</span>
                          {canManageClients && (
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  kind: 'financialRecord',
                                  item: f,
                                  label: f.descricao,
                                })
                              }
                              aria-label={`Excluir lançamento ${f.descricao}`}
                              className="p-1.5 rounded border border-red-200 dark:border-red-800/60 text-[#C82333] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ABA 5: AGENDA & PRAZOS */}
          {caseTab === 'agenda' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 pt-2">
              {/* Tarefas */}
              <div className="border border-slate-200 dark:border-[#1E2E47] rounded-xl p-4 space-y-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Tarefas Operacionais</h3>
                <form onSubmit={handleAddTask} className="space-y-2">
                  <input
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    placeholder="Nova tarefa..."
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="date"
                      value={newTaskPrazo}
                      onChange={(e) => setNewTaskPrazo(e.target.value)}
                      className="flex-1 min-w-0 w-full sm:w-auto px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs"
                    />
                    <button type="submit" className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white whitespace-nowrap shrink-0" style={{ backgroundColor: 'var(--color-primary)' }}>
                      Criar
                    </button>
                  </div>
                </form>
                <div className="space-y-2">
                  {caseTasks.map((t) => (
                    <div key={t.id} className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47] text-xs flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className={t.status === 'Concluída' ? 'line-through text-slate-400 break-words' : 'font-semibold text-slate-800 dark:text-slate-100 break-words'}>{t.titulo}</p>
                        {t.prazo && <p className="text-[11px] text-slate-500 dark:text-slate-400">Prazo: {formatDateBR(t.prazo)}</p>}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            await saveDocumentAudited(
                              'tasks',
                              t.id,
                              { ...t, status: t.status === 'Concluída' ? 'Pendente' : 'Concluída' },
                              false,
                              role,
                              'status_tarefa',
                            );
                            await onRefresh();
                          }}
                          className="px-2 py-1 rounded border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-[11px] font-medium"
                        >
                          {t.status === 'Concluída' ? 'Reabrir' : 'Concluir'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              kind: 'task',
                              item: t,
                              label: t.titulo,
                            })
                          }
                          aria-label={`Excluir tarefa ${t.titulo}`}
                          className="p-1 rounded border border-red-200 dark:border-red-800/60 text-[#C82333] dark:text-red-400 bg-white dark:bg-[#0D1422] hover:bg-red-50 dark:hover:bg-red-950/60"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Prazos */}
              <div className="border border-slate-200 dark:border-[#1E2E47] rounded-xl p-4 space-y-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Prazos Legais</h3>
                <form onSubmit={handleAddDeadline} className="space-y-2">
                  <input
                    value={newDeadlineTitle}
                    onChange={(e) => setNewDeadlineTitle(e.target.value)}
                    placeholder="Título do prazo..."
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs"
                  />
                  <select
                    value={newDeadlineTipo}
                    onChange={(e) => setNewDeadlineTipo(e.target.value as Deadline['tipo'])}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422]"
                  >
                    <option value="Validade Documento">Validade Documento</option>
                    <option value="Entrada no Chile 90d">Entrada no Chile 90d</option>
                    <option value="Janela Prorrogação">Janela Prorrogação</option>
                    <option value="Prazo Legal 6 Meses SERMIG">Prazo Legal 6 Meses SERMIG</option>
                    <option value="Resposta Requerimento/Recurso">Resposta Requerimento/Recurso</option>
                    <option value="Vencimento Cédula">Vencimento Cédula</option>
                  </select>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="date"
                      value={newDeadlineDate}
                      onChange={(e) => setNewDeadlineDate(e.target.value)}
                      className="flex-1 min-w-0 w-full sm:w-auto px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs"
                    />
                    <button type="submit" className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white whitespace-nowrap shrink-0" style={{ backgroundColor: 'var(--color-primary)' }}>
                      Criar
                    </button>
                  </div>
                </form>
                <div className="space-y-2">
                  {caseDeadlines.map((dl) => (
                    <div key={dl.id} className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47] text-xs space-y-1">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{dl.titulo}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {dl.tipo} · {formatDateBR(dl.dataLimite)}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => downloadIcsFile({ title: dl.titulo, startIso: dl.dataLimite })}
                            className="text-[11px] underline text-[var(--color-primary)]"
                          >
                            Baixar .ics
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await saveDocumentAudited('deadlines', dl.id, { ...dl, concluido: !dl.concluido }, false, role, 'prazo');
                              await onRefresh();
                            }}
                            className="text-[11px] underline text-slate-600 dark:text-slate-300"
                          >
                            {dl.concluido ? 'Concluído' : 'Marcar concluído'}
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              kind: 'deadline',
                              item: dl,
                              label: dl.titulo,
                            })
                          }
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C82333] dark:text-red-400 hover:underline"
                          aria-label={`Excluir prazo ${dl.titulo}`}
                        >
                          <Trash2 className="w-3 h-3" />
                          Excluir
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Reuniões */}
              <div className="border border-slate-200 dark:border-[#1E2E47] rounded-xl p-4 space-y-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Reuniões &amp; Agenda</h3>
                <form onSubmit={handleAddAppointment} className="space-y-2">
                  <input
                    value={newAptTitle}
                    onChange={(e) => setNewAptTitle(e.target.value)}
                    placeholder="Assunto da reunião..."
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs"
                  />
                  <select
                    value={newAptTipo}
                    onChange={(e) => setNewAptTipo(e.target.value as Appointment['tipo'])}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422]"
                  >
                    <option value="Diagnóstico">Diagnóstico</option>
                    <option value="Reunião de Onboarding">Reunião de Onboarding</option>
                    <option value="Conferência Documental">Conferência Documental</option>
                    <option value="Acompanhamento">Acompanhamento</option>
                  </select>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="datetime-local"
                      value={newAptDate}
                      onChange={(e) => setNewAptDate(e.target.value)}
                      className="flex-1 min-w-0 w-full sm:w-auto px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs"
                    />
                    <button type="submit" className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white whitespace-nowrap shrink-0" style={{ backgroundColor: 'var(--color-primary)' }}>
                      Agendar
                    </button>
                  </div>
                </form>
                <div className="space-y-2">
                  {caseAppointments.map((apt) => (
                    <div key={apt.id} className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47] text-xs space-y-1">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{apt.titulo}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{formatDateTimeBR(apt.dataHoraInicio)} · {apt.status}</p>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex flex-wrap gap-2">
                          <a
                            href={buildGoogleCalendarUrl({ title: apt.titulo, startIso: apt.dataHoraInicio })}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[11px] underline text-[var(--color-primary)]"
                          >
                            Google Agenda
                          </a>
                          <button
                            type="button"
                            onClick={() => downloadIcsFile({ title: apt.titulo, startIso: apt.dataHoraInicio })}
                            className="text-[11px] underline text-slate-600 dark:text-slate-300"
                          >
                            Baixar .ics
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              kind: 'appointment',
                              item: apt,
                              label: apt.titulo,
                            })
                          }
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C82333] dark:text-red-400 hover:underline"
                          aria-label={`Excluir reunião ${apt.titulo}`}
                        >
                          <Trash2 className="w-3 h-3" />
                          Excluir
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ABA 6: COMUNICAÇÃO */}
          {caseTab === 'comunicacao' && (
            <div className="space-y-5 pt-2">
              {/* Chat de Dúvidas sobre Documentos (Portal do Cliente) */}
              <div className="p-4 rounded-xl bg-white dark:bg-[#0D1E31] border border-slate-200 dark:border-[#1C324B] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <MessageCircle className="w-4 h-4 text-[var(--color-primary)] dark:text-[#60A5FA]" />
                      Chat de Dúvidas sobre Documentos (Portal do Cliente)
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      As dúvidas enviadas pelo cliente no widget do Portal aparecem aqui em tempo real e ficam salvas no histórico do processo.
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                    {caseChatLogs.length} mensagem(ns)
                  </span>
                </div>

                {caseChatLogs.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 p-3 rounded-lg bg-slate-50 dark:bg-[#0A1726] border border-slate-200 dark:border-[#1C324B]">
                    Nenhuma dúvida enviada pelo cliente neste processo pelo chat do Portal. Você também pode iniciar uma orientação rápida abaixo.
                  </p>
                ) : (
                  <div className="max-h-72 overflow-y-auto space-y-2.5 p-3 rounded-lg bg-slate-50 dark:bg-[#0A1726] border border-slate-200 dark:border-[#1C324B]">
                    {caseChatLogs.map((msg) => {
                      const isClientMsg = inferChatSenderRole(msg) === 'cliente';
                      return (
                        <div
                          key={msg.id}
                          className={`p-3 rounded-lg border text-xs space-y-1 ${
                            isClientMsg
                              ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/70'
                              : 'bg-white dark:bg-[#0D1E31] border-slate-200 dark:border-[#1C324B]'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="font-bold text-slate-900 dark:text-slate-100">
                              {isClientMsg ? `Cliente · ${msg.autorNome || activeClient?.nomeCompleto || 'Cliente'}` : `Equipe · ${msg.autorNome}`}
                            </span>
                            <div className="flex items-center gap-2">
                              <span className="tabular-nums">{formatDateTimeBR(msg.createdAt)}</span>
                              {canManageClients && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeleteTarget({
                                      kind: 'communication',
                                      item: msg,
                                      label: msg.assunto || 'Mensagem do chat',
                                    })
                                  }
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C82333] dark:text-red-400 hover:underline"
                                  aria-label="Excluir mensagem do chat"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  Excluir
                                </button>
                              )}
                            </div>
                          </div>
                          {msg.documentNome && (
                            <p className="text-[11px] font-semibold text-[var(--color-primary)] dark:text-[#60A5FA]">
                              Doc: {msg.documentNome}
                            </p>
                          )}
                          <p className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">{msg.mensagem}</p>
                        </div>
                      );
                    })}
                  </div>
                )}

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!activeCase || !chatReplyMsg.trim() || chatReplySending) return;
                    setChatReplySending(true);
                    setErrorMsg(null);
                    try {
                      const refDoc = caseDocs.find((d) => d.id === chatReplyDocId);
                      await sendStaffDocumentChatReply({
                        clientId: activeCase.clientId,
                        caseId: activeCase.id,
                        remetenteUid: userProfile.uid,
                        autorNome: userProfile.nome || userProfile.email,
                        mensagem: chatReplyMsg.trim(),
                        documentId: refDoc?.id,
                        documentNome: refDoc
                          ? `${refDoc.nomeDocumento}${refDoc.pessoa && refDoc.pessoa !== 'Titular' ? ` (${refDoc.pessoa})` : ''}`
                          : undefined,
                        role,
                        existingCaseChatLogs: caseChatLogs,
                        sendPushAlert: chatReplySendPush,
                      });
                      setChatReplyMsg('');
                      setChatReplyDocId('');
                      setFeedback(
                        chatReplySendPush
                          ? 'Resposta enviada ao Chat do Portal, registrada no histórico e notificada ao cliente.'
                          : 'Resposta enviada ao Chat do Portal e registrada no histórico do processo.',
                      );
                      await onRefresh();
                    } catch (err) {
                      const translated = translateAppError(err, {
                        source: 'painel-chat',
                        path: 'communicationLogs',
                        operation: 'create',
                      });
                      setErrorMsg(
                        translated.actionHint
                          ? `${translated.message} ${translated.actionHint}`
                          : translated.message,
                      );
                    } finally {
                      setChatReplySending(false);
                    }
                  }}
                  className="space-y-2.5 pt-1"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
                    <select
                      value={chatReplyDocId}
                      onChange={(e) => setChatReplyDocId(e.target.value)}
                      aria-label="Documento de referência da resposta"
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] text-xs bg-white dark:bg-[#0A1726] text-slate-900 dark:text-slate-100"
                    >
                      <option value="">Resposta geral (ou vincular documento...)</option>
                      {caseDocs.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.nomeDocumento}
                          {d.pessoa && d.pessoa !== 'Titular' ? ` (${d.pessoa})` : ''}
                        </option>
                      ))}
                    </select>
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={chatReplySendPush}
                        onChange={(e) => setChatReplySendPush(e.target.checked)}
                        className="rounded border-slate-300 dark:border-[#24324A]"
                      />
                      <span>Alertar cliente via Push/Portal ao responder</span>
                    </label>
                  </div>

                  <ChatQuickSnippetsBar
                    messageTemplates={messageTemplates}
                    currentMessage={chatReplyMsg}
                    onChangeMessage={setChatReplyMsg}
                    role={role}
                    actorUid={userProfile.uid}
                    contextVars={{
                      nomeCliente: activeClient?.nomeCompleto || '',
                      subcategoriaVisto: activeCase?.subcategoriaIa || activeCase?.titulo || '',
                      documentoNome: caseDocs.find((d) => d.id === chatReplyDocId)?.nomeDocumento || '',
                      prazoData: (() => {
                        const nextDl = deadlines.find(
                          (dl) => dl.caseId === activeCase?.id && !dl.concluido && dl.dataLimite,
                        );
                        return nextDl?.dataLimite ? formatDateBR(nextDl.dataLimite) : '';
                      })(),
                    }}
                    onTemplatesChanged={onRefresh}
                  />

                  <textarea
                    required
                    rows={3}
                    value={chatReplyMsg}
                    onChange={(e) => setChatReplyMsg(e.target.value)}
                    placeholder="Escreva sua resposta ou digite /atalho (ex.: /apostila, /sermig, /rut) para inserir um template rápido..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] text-xs bg-white dark:bg-[#0A1726] text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                  />
                  <button
                    type="submit"
                    disabled={chatReplySending || !chatReplyMsg.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white disabled:opacity-50"
                    style={{ backgroundColor: 'var(--color-primary)' }}
                  >
                    <Send className="w-3.5 h-3.5" />
                    {chatReplySending ? 'Enviando resposta...' : 'Responder no Chat do Portal'}
                  </button>
                </form>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!activeCase || !pushTitle.trim() || !pushMessage.trim() || pushSending) return;
                  setPushSending(true);
                  setErrorMsg(null);
                  try {
                    const res = await notifyClientProcessUpdate({
                      clientId: activeCase.clientId,
                      caseId: activeCase.id,
                      tipo: pushTipo,
                      titulo: pushTitle.trim(),
                      mensagem: pushMessage.trim(),
                      etapaPipeline: activeCase.etapaPipeline,
                      statusSermig: activeCase.statusSermig,
                      linkDestino: '/portal',
                      criadoPorUid: userProfile.uid,
                      criadoPorNome: userProfile.nome || userProfile.email,
                    });
                    setPushTitle('');
                    setPushMessage('');
                    if (res.pushResult.sentCount > 0) {
                      setFeedback(
                        `Notificação registrada no Portal e push enviado para ${res.pushResult.sentCount} dispositivo(s).`,
                      );
                    } else {
                      setFeedback(
                        res.pushResult.warning ||
                          'Alerta registrado no Portal do Cliente em tempo real.',
                      );
                    }
                  } catch (err) {
                    setErrorMsg(err instanceof Error ? err.message : 'Erro ao enviar notificação.');
                  } finally {
                    setPushSending(false);
                  }
                }}
                className="p-4 rounded-xl bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47] space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <Bell className="w-4 h-4 text-[var(--color-primary)]" />
                      Enviar Notificação Push &amp; Alerta no Portal (FCM)
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Envia push via Firebase Cloud Messaging (se ativado pelo cliente) e registra alerta em tempo real no Portal.
                    </p>
                  </div>
                  <select
                    value={pushTipo}
                    onChange={(e) => setPushTipo(e.target.value as ClientNotificationType)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422] font-semibold"
                  >
                    <option value="geral">Comunicado Geral</option>
                    <option value="etapa_pipeline">Atualização de Etapa</option>
                    <option value="status_sermig">Status SERMIG</option>
                    <option value="documento">Análise de Documento</option>
                    <option value="prazo">Alerta de Prazo</option>
                    <option value="parecer">Parecer Técnico</option>
                  </select>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {NOTIFICACOES_PORTAL_PRESETS.map((preset) => (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => {
                        setPushTitle(preset.label);
                        setPushMessage(preset.value);
                      }}
                      className="px-2.5 py-1 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] bg-white dark:bg-[#11263D] text-[11px] font-medium text-[#0B1F33] dark:text-slate-200 hover:border-[#C8A236] transition-colors"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <input
                  required
                  value={pushTitle}
                  onChange={(e) => setPushTitle(e.target.value)}
                  placeholder="Título da notificação (ou escolha um modelo pronto acima)"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422]"
                />
                <textarea
                  required
                  rows={2}
                  value={pushMessage}
                  onChange={(e) => setPushMessage(e.target.value)}
                  placeholder="Mensagem objetiva para o cliente visualizar no dispositivo e no Portal..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422]"
                />
                <button
                  type="submit"
                  disabled={pushSending}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white disabled:opacity-50"
                  style={{ backgroundColor: 'var(--color-primary)' }}
                >
                  <Send className="w-3.5 h-3.5" />
                  {pushSending ? 'Enviando notificação...' : 'Disparar Push & Registrar no Portal'}
                </button>
              </form>

              <form onSubmit={handleSendComm} className="p-4 rounded-xl bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47] space-y-3">
                <div className="flex flex-wrap gap-3">
                  <select
                    value={commTplId}
                    onChange={(e) => handleApplyMsgTemplate(e.target.value)}
                    className="flex-1 min-w-[220px] px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422]"
                  >
                    <option value="">Selecionar modelo pronto...</option>
                    {messageTemplates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.titulo}
                      </option>
                    ))}
                  </select>
                  <select
                    value={commCanal}
                    onChange={(e) => setCommCanal(e.target.value as CommunicationLog['canal'])}
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422]"
                  >
                    <option value="WhatsApp">WhatsApp</option>
                    <option value="E-mail">E-mail</option>
                    <option value="Ligação">Ligação</option>
                    <option value="Sistema">Registro Interno</option>
                  </select>
                </div>
                <textarea
                  rows={3}
                  value={commMsg}
                  onChange={(e) => setCommMsg(e.target.value)}
                  placeholder="Escreva a mensagem ou selecione um modelo acima..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422]"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#1E7E34]"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  {commCanal === 'WhatsApp' ? 'Enviar no WhatsApp & Registrar' : 'Registrar Comunicação'}
                </button>
              </form>

              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-700 dark:text-slate-200">Histórico Completo de Comunicações ({caseComms.length})</h4>
                {caseComms.map((log) => (
                  <div key={log.id} className="p-3 rounded-lg border border-slate-200 dark:border-[#1E2E47] text-xs space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        {log.canal === 'Chat Portal'
                          ? `Chat Portal (${log.origem === 'cliente' ? 'Cliente' : 'Equipe'})`
                          : log.canal}{' '}
                        · {log.assunto}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="tabular-nums">{formatDateTimeBR(log.createdAt)} · {log.autorNome}</span>
                        {canManageClients && (
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteTarget({
                                kind: 'communication',
                                item: log,
                                label: log.assunto || log.canal,
                              })
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C82333] dark:text-red-400 hover:underline"
                            aria-label={`Excluir comunicação ${log.assunto}`}
                          >
                            <Trash2 className="w-3 h-3" />
                            Excluir
                          </button>
                        )}
                      </div>
                    </div>
                    {log.documentNome && (
                      <p className="text-[11px] font-semibold text-[var(--color-primary)]">
                        Documento: {log.documentNome}
                      </p>
                    )}
                    <p className="text-slate-700 dark:text-slate-200 whitespace-pre-wrap">{log.mensagem}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ABA 7: RELOCATION */}
          {caseTab === 'relocation' && (
            <div className="space-y-5 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Trilha Pós-Chegada no Chile</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Estampado Electrónico, Cédula de Identidade (RUT), ClaveÚnica e Rede de Parceiros</p>
                </div>
                <button
                  type="button"
                  onClick={handleGenerateRelocationTasks}
                  className="px-3.5 py-2 rounded-lg text-xs font-semibold text-white"
                  style={{ backgroundColor: 'var(--color-primary)' }}
                >
                  Gerar Checklist Relocation
                </button>
              </div>
              <div className="space-y-2">
                {caseTasks
                  .filter((t) => t.titulo.startsWith('[Relocation]'))
                  .map((t) => (
                    <div key={t.id} className="p-3 rounded-lg border border-slate-200 dark:border-[#1E2E47] flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className={`min-w-0 flex-1 break-words ${t.status === 'Concluída' ? 'line-through text-slate-400' : 'font-medium text-slate-800 dark:text-slate-100'}`}>
                        {t.titulo.replace('[Relocation] ', '')}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            await saveDocumentAudited(
                              'tasks',
                              t.id,
                              { ...t, status: t.status === 'Concluída' ? 'Pendente' : 'Concluída' },
                              false,
                              role,
                              'relocation_status',
                            );
                            await onRefresh();
                          }}
                          className="px-3 py-1 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] font-semibold"
                        >
                          {t.status === 'Concluída' ? 'Concluído' : 'Concluir'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              kind: 'task',
                              item: t,
                              label: t.titulo.replace('[Relocation] ', ''),
                            })
                          }
                          aria-label={`Excluir etapa relocation ${t.titulo}`}
                          className="p-1.5 rounded-lg border border-red-200 dark:border-red-800/60 text-[#C82333] dark:text-red-400 bg-white dark:bg-[#0D1422] hover:bg-red-50 dark:hover:bg-red-950/60"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
              <div className="pt-2 border-t border-slate-200 dark:border-[#1E2E47]">
                <p className="text-xs font-bold text-slate-900 dark:text-slate-100 mb-2">Parceiros Recomendados para Indicação ao Cliente</p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {partnersPublic.map((p) => (
                    <div key={p.id} className="p-3 rounded-lg bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47] text-xs">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{p.nome}</p>
                      <p className="text-slate-500 dark:text-slate-400">{p.categoria} · {p.pais}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ABA 8: HISTÓRICO */}
          {caseTab === 'historico' && (
            <div className="space-y-2 pt-2">
              {caseLogs.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">Nenhuma alteração auditada vinculada diretamente ainda.</p>
              ) : (
                caseLogs.map((log) => (
                  <div key={log.id} className="p-3 rounded-lg border border-slate-200 dark:border-[#1E2E47] text-xs">
                    <div className="flex justify-between text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        {log.acao} · {log.entidade} ({log.campo || 'registro'})
                      </span>
                      <span>{formatDateTimeBR(log.createdAt)} · {log.actorEmail}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Modal de Override do Bloqueio Mínimo de Protocolo */}
        {overrideModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <form onSubmit={handleConfirmOverride} className="bg-white dark:bg-[#0D1422] rounded-xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
              <div className="flex items-center gap-2 text-[#C82333] dark:text-red-400">
                <Lock className="w-5 h-5" />
                <h3 className="text-base font-bold">Bloqueio de Protocolo Mínimo ({empresa.bloqueioProtocoloMinimo || 100}%)</h3>
              </div>
              <div className="text-xs text-slate-700 dark:text-slate-200 space-y-1 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-lg p-3">
                <p className="font-semibold text-[#C82333] dark:text-red-400">Pendências impeditivas para Etapa {overrideModal.targetStage}:</p>
                {overrideModal.reasons.map((r, i) => (
                  <p key={i}>• {r}</p>
                ))}
              </div>
              <textarea
                required
                rows={3}
                value={overrideModal.justificativa}
                onChange={(e) => setOverrideModal({ ...overrideModal, justificativa: e.target.value })}
                placeholder="Justificativa técnica do administrador..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs"
              />
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOverrideModal(null)}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button type="submit" className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#C82333]">
                  Autorizar Override &amp; Avançar
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Modal Encerrar Caso */}
        {closeCaseModalOpen && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <form onSubmit={handleCloseCaseConfirm} className="bg-white dark:bg-[#0D1422] rounded-xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Encerrar Caso Migratório</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                O caso avançará para a Etapa 15 (Encerrado) mantendo todo o dossiê, documentos e auditoria preservados.
              </p>
              <QuickPresetInput
                label="Motivo do encerramento *"
                value={closeCaseReason}
                onChange={setCloseCaseReason}
                presets={MOTIVOS_ENCERRAMENTO_OPTIONS}
                multiline
                rows={3}
                placeholder="Selecione um motivo frequente acima ou descreva..."
              />
              <div className="flex flex-wrap justify-end gap-2">
                <button type="button" onClick={() => setCloseCaseModalOpen(false)} className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold">
                  Cancelar
                </button>
                <button type="submit" className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#C82333]">
                  Confirmar Encerramento
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Modal Preview Documento (PDF/Imagem) */}
        {previewDocModal && previewDocModal.arquivoUrl && (
          <div
            className="fixed inset-0 z-50 bg-slate-900/75 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            onClick={() => setPreviewDocModal(null)}
          >
            <div
              className="bg-white dark:bg-[#0D1422] rounded-xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-3 border-b border-slate-200 dark:border-[#1E2E47] flex items-center justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">{previewDocModal.nomeDocumento}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {previewDocModal.pessoa} · Versão {previewDocModal.versao}
                    {previewDocModal.arquivoNome ? ` · ${previewDocModal.arquivoNome}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      void logSensitiveDocumentAccess(previewDocModal, 'baixar', role);
                      triggerDocumentDownload(
                        previewDocModal.arquivoUrl!,
                        inferDownloadFilename(previewDocModal),
                      );
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1F33] dark:bg-[#C8A236] text-white dark:text-[#0B1523] text-xs font-bold hover:opacity-90"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Baixar arquivo
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewDocModal(null)}
                    aria-label="Fechar pré-visualização"
                    className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1E2E47] shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="flex-1 bg-slate-100 dark:bg-[#162238] p-4 overflow-auto flex items-center justify-center min-h-[380px]">
                {isPreviewableImageDoc(previewDocModal) ? (
                  <img
                    src={previewDocModal.arquivoUrl}
                    alt={previewDocModal.nomeDocumento}
                    className="max-h-[70vh] w-auto object-contain rounded shadow-md bg-white"
                  />
                ) : resolvedPreviewModalUrl ? (
                  <iframe
                    src={resolvedPreviewModalUrl}
                    title={previewDocModal.nomeDocumento}
                    className="w-full h-[70vh] bg-white dark:bg-[#0D1422] rounded border border-slate-200 dark:border-[#1E2E47]"
                  />
                ) : null}
              </div>
            </div>
          </div>
        )}

        {/* Modal Completo de Documento */}
        {docModalOpen && editingDoc && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <form onSubmit={handleSaveFullDocModal} className="bg-white dark:bg-[#0D1422] rounded-xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Detalhes do Documento</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="sm:col-span-2">
                  <SmartCombobox
                    label="Nome do documento *"
                    value={editingDoc.nomeDocumento || ''}
                    onChange={(val) => setEditingDoc({ ...editingDoc, nomeDocumento: val })}
                    options={DOCUMENTOS_EXTRAS_OPTIONS}
                    allowCustom
                    placeholder="Buscar documento padrão ou digitar outro..."
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Pessoa</label>
                  <select
                    value={editingDoc.pessoa || 'Titular'}
                    onChange={(e) => setEditingDoc({ ...editingDoc, pessoa: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422]"
                  >
                    <option value="Titular">Titular</option>
                    {caseDependents.map((dep) => (
                      <option key={dep.id} value={dep.nomeCompleto}>{dep.nomeCompleto}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Categoria</label>
                  <select
                    value={editingDoc.categoriaDoc || 'Identidade'}
                    onChange={(e) => setEditingDoc({ ...editingDoc, categoriaDoc: e.target.value as DocCategory })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422]"
                  >
                    {['Identidade', 'Antecedentes', 'Familiares', 'Profissional/Financeiro', 'Apostilas', 'Traduções', 'Fotos', 'Taxas'].map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Data de emissão</label>
                  <input
                    type="date"
                    value={editingDoc.dataEmissao || ''}
                    onChange={(e) => setEditingDoc({ ...editingDoc, dataEmissao: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Validade (dias, 0 = não vence)</label>
                  <input
                    type="number"
                    min={0}
                    value={editingDoc.validadeDias ?? 0}
                    onChange={(e) => setEditingDoc({ ...editingDoc, validadeDias: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] tabular-nums"
                  />
                </div>
                <div className="sm:col-span-2">
                  <SmartCombobox
                    label="Órgão emissor"
                    value={editingDoc.orgaoEmissor || ''}
                    onChange={(val) => setEditingDoc({ ...editingDoc, orgaoEmissor: val })}
                    options={ORGAOS_EMISSORES_OPTIONS}
                    allowCustom
                    placeholder="Selecionar órgão emissor (PF, Cartório, SERMIG...) ou Outro"
                  />
                </div>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(editingDoc.exigeApostila)}
                    onChange={(e) => setEditingDoc({ ...editingDoc, exigeApostila: e.target.checked })}
                  />
                  Exige Apostila de Haia
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(editingDoc.exigeTraducao)}
                    onChange={(e) => setEditingDoc({ ...editingDoc, exigeTraducao: e.target.checked })}
                  />
                  Exige Tradução Juramentada
                </label>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Observações</label>
                  <textarea
                    rows={2}
                    value={editingDoc.observacoes || ''}
                    onChange={(e) => setEditingDoc({ ...editingDoc, observacoes: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E]"
                  />
                </div>
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <button type="button" onClick={() => setDocModalOpen(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold">
                  Cancelar
                </button>
                <button type="submit" className="px-4 py-2 rounded-lg text-xs font-semibold text-white" style={{ backgroundColor: 'var(--color-primary)' }}>
                  Salvar Documento
                </button>
              </div>
            </form>
          </div>
        )}

        <LegalBaseModal
          open={legalModalOpen}
          onClose={() => setLegalModalOpen(false)}
          title={`Base Legal — ${activeVisaCategory?.nomePortugues || activeCase.tipoServico}`}
          sources={activeCaseLegalSources}
        />

        <ClientDossierModal
          open={Boolean(dossierClient)}
          onClose={() => setDossierClientId(null)}
          client={dossierClient}
          allClients={clients}
          role={role}
          userName={userProfile.nome || userProfile.email}
          dependents={dependents}
          cases={cases}
          caseFinancials={caseFinancials}
          caseDocuments={docs}
          tasks={tasks}
          deadlines={deadlines}
          appointments={appointments}
          communicationLogs={communicationLogs}
          viabilityAssessments={viabilityAssessments}
          budgets={budgets}
          financialRecords={financialRecords}
          generatedDocuments={generatedDocuments}
          auditLogs={auditLogs}
          messageTemplates={messageTemplates}
          onRefresh={onRefresh}
          onOpenCase={(cId) => {
            setDossierClientId(null);
            onSelectCase(cId);
          }}
          onLogWhatsApp={onLogWhatsApp}
          onOpenContractModal={(clId, csId) => {
            setDossierClientId(null);
            setContractModalInit({ clientId: clId, caseId: csId });
            setContractModalOpen(true);
          }}
        />

        <ContractGeneratorModal
          open={contractModalOpen}
          onClose={() => setContractModalOpen(false)}
          role={role}
          userProfile={userProfile}
          empresa={empresa}
          clients={clients}
          cases={cases}
          dependents={dependents}
          documentTemplates={documentTemplates}
          generatedDocuments={generatedDocuments}
          initialClientId={contractModalInit.clientId}
          initialCaseId={contractModalInit.caseId}
          onRefresh={onRefresh}
          onLogWhatsApp={onLogWhatsApp}
        />
      </div>
    );
  }

  // ===========================================================================
  // Renderização: Lista / Kanban de Casos & Gestão de Clientes
  // ===========================================================================
  const editingClientDuplicate =
    clientModalOpen && editingClient
      ? clients.find(
          (c) =>
            c.id !== editingClient.id &&
            ((editingClient.email && c.email.toLowerCase() === editingClient.email.trim().toLowerCase()) ||
              (editingClient.cpf && normalizeDigits(editingClient.cpf) && normalizeDigits(c.cpf) === normalizeDigits(editingClient.cpf)) ||
              (editingClient.whatsapp && normalizeDigits(editingClient.whatsapp) && normalizeDigits(c.whatsapp) === normalizeDigits(editingClient.whatsapp))),
        ) || null
      : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            {mode === 'clientes'
              ? 'Clientes'
              : mode === 'casos'
                ? 'Processos'
                : 'Clientes & Processos'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {mode === 'clientes'
              ? 'Gerencie cadastros, acesso ao Portal do Cliente e dependentes.'
              : mode === 'casos'
                ? 'Acompanhe cada processo por fase, confira documentos e avance etapas em um clique.'
                : 'Gerencie clientes e acompanhe cada processo do início à conclusão.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {mode === 'ambos' && (
            <div className="flex flex-wrap items-center p-1 bg-slate-200/70 dark:bg-[#1E2E47] rounded-lg max-w-full">
              <button
                type="button"
                onClick={() => setSubView('casos')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold ${subView === 'casos' ? 'bg-white dark:bg-[#0D1422] text-slate-900 dark:text-slate-100 shadow-xs' : 'text-slate-600 dark:text-slate-300'}`}
              >
                Processos ({cases.length})
              </button>
              <button
                type="button"
                onClick={() => setSubView('clientes')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold ${subView === 'clientes' ? 'bg-white dark:bg-[#0D1422] text-slate-900 dark:text-slate-100 shadow-xs' : 'text-slate-600 dark:text-slate-300'}`}
              >
                Clientes ({clients.filter((c) => !c.arquivado).length})
              </button>
            </div>
          )}

          {canManageClients && (mode === 'ambos' || mode === 'clientes') && (
            <>
              <button
                type="button"
                onClick={() => setCsvImportOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] bg-white dark:bg-[#0D1E31] text-xs font-semibold text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#142942] whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                Importar CSV
              </button>
              <button
                type="button"
                onClick={() => (onOpenOnboardingWizard ? onOpenOnboardingWizard() : openNewClientModal())}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap ${
                  mode === 'clientes'
                    ? 'text-white'
                    : 'border border-[#DDD6C7] dark:border-[#1C324B] bg-white dark:bg-[#0D1E31] text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#162238]'
                }`}
                style={mode === 'clientes' ? { backgroundColor: 'var(--color-primary)' } : undefined}
              >
                <UserPlus className="w-3.5 h-3.5" />
                Novo Cliente
              </button>
            </>
          )}
          {(mode === 'ambos' || mode === 'casos') && (
            <button
              type="button"
              onClick={() => setCaseModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white whitespace-nowrap"
              style={{ backgroundColor: 'var(--color-primary)' }}
            >
              <Plus className="w-3.5 h-3.5" />
              Novo Processo
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 text-xs text-emerald-900 dark:text-emerald-300 font-medium">
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/70 text-xs text-[#C82333] dark:text-red-300 font-medium">
          {errorMsg}
        </div>
      )}

      {/* Faixa Executiva: KPIs para Clientes OU 5 Marcos Unificados para Processos */}
      {subView === 'clientes' ? (
        (() => {
          const activeList = clients.filter((c) => !c.arquivado);
          const portalLiberadoCount = activeList.filter((c) => c.portalLiberado).length;
          const lgpdCount = activeList.filter((c) => c.lgpdAceito).length;
          const portalPct = activeList.length > 0 ? Math.round((portalLiberadoCount / activeList.length) * 100) : 0;
          const lgpdPct = activeList.length > 0 ? Math.round((lgpdCount / activeList.length) * 100) : 0;
          const pendentesPortal = activeList.length - portalLiberadoCount;
          return (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <button
                type="button"
                onClick={() => {
                  setClientPortalFilter('all');
                  setClientPassportFilter('all');
                  setClientPendingFilter('all');
                  setSearch('');
                }}
                className="text-left rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-3.5 hover:border-[#C9A86A]/75 transition-colors"
              >
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Clientes Ativos</p>
                <p className="text-xl font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">{activeList.length}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                  {clients.length - activeList.length} arquivado(s)
                </p>
              </button>
              <button
                type="button"
                onClick={() => setClientPortalFilter('liberado')}
                className="text-left rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-3.5 hover:border-[#C9A86A]/75 transition-colors"
              >
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Portal Liberado</p>
                <p className="text-xl font-bold text-[#1E7E34] dark:text-emerald-400 mt-0.5 tabular-nums">
                  {portalLiberadoCount} <span className="text-xs font-semibold opacity-80">({portalPct}%)</span>
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Acesso ativo ao Portal
                </p>
              </button>
              <button
                type="button"
                onClick={() => setClientPortalFilter('pendente')}
                className="text-left rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-3.5 hover:border-[#C9A86A]/75 transition-colors"
              >
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Portal Pendente</p>
                <p className="text-xl font-bold text-[#8C6D14] dark:text-[#E5C77B] mt-0.5 tabular-nums">{pendentesPortal}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Clique para filtrar pendentes
                </p>
              </button>
              <button
                type="button"
                onClick={() => setClientPendingFilter('com_pendencias')}
                className="text-left rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-3.5 hover:border-[#C9A86A]/75 transition-colors"
              >
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Conformidade LGPD</p>
                <p className="text-xl font-bold text-[#0F3D91] dark:text-[#60A5FA] mt-0.5 tabular-nums">{lgpdPct}%</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                  {lgpdCount}/{activeList.length} termo(s) aceito(s)
                </p>
              </button>
            </div>
          );
        })()
      ) : (
        (() => {
          const activeList = cases.filter((c) => !c.arquivado);
          const criticalCount = activeList.filter(
            (c) =>
              c.prioridade === 'Urgente' ||
              c.statusSermig === 'Requerimento de documentos' ||
              c.statusSermig === 'Em recurso',
          ).length;
          const sermigFiledCount = activeList.filter(
            (c) =>
              c.statusSermig === 'Em trâmite' ||
              c.statusSermig === 'Requerimento de documentos' ||
              c.statusSermig === 'Em recurso' ||
              c.statusSermig === 'Aprovado',
          ).length;
          const approvedDocs = docs.filter((d) => d.status === 'Aprovado').length;
          const docsPct = docs.length > 0 ? Math.round((approvedDocs / docs.length) * 100) : 0;

          return (
            <div className="space-y-2.5">
              {/* Resumo limpo em 1 linha (substitui 4 cards redundantes) */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      setCaseStageFilter('all');
                      setCaseSermigFilter('all');
                      setCasePriorityFilter('all');
                      setCaseVisaFilter('all');
                      setCaseCriticalOnly(false);
                      setSearch('');
                    }}
                    className="hover:underline"
                  >
                    <strong className="text-slate-900 dark:text-white">{activeList.length}</strong> processo(s) ativo(s)
                  </button>
                  <span aria-hidden="true">·</span>
                  <span>
                    <strong className="text-slate-900 dark:text-white">{sermigFiledCount}</strong> no SERMIG
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Docs <strong className="text-slate-900 dark:text-white">{docsPct}%</strong>
                  </span>
                  {criticalCount > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={() => setCaseCriticalOnly((prev) => !prev)}
                        className="font-semibold text-[#C82333] dark:text-red-400 hover:underline"
                      >
                        {criticalCount} crítico(s) / requerimento
                      </button>
                    </>
                  )}
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Exibindo <strong className="text-slate-900 dark:text-white">{filteredCases.length}</strong>
                </span>
              </div>

              {/* Faixa Interativa dos 5 Marcos (Filtro em 1 Clique) */}
              <div
                aria-label="Filtrar processos por fase"
                className="grid grid-cols-2 sm:grid-cols-5 gap-2"
              >
                {MACRO_FUNNEL_STAGES.map((macro) => {
                  const count = activeList.filter((c) => getMacroStageForCase(c).id === macro.id).length;
                  const filterKey = `macro:${macro.id}`;
                  const isSelected = caseStageFilter === filterKey;
                  const pct = activeList.length > 0 ? Math.round((count / activeList.length) * 100) : 0;
                  return (
                    <button
                      key={macro.id}
                      type="button"
                      onClick={() => setCaseStageFilter(isSelected ? 'all' : filterKey)}
                      className={`text-left rounded-xl border px-3 py-2.5 transition-colors ${
                        macro.ordem === 5 ? 'col-span-2 sm:col-span-1 ' : ''
                      }${
                        isSelected
                          ? 'border-[#C9A86A] bg-[#0B1F33] text-white dark:bg-[#14233C]'
                          : 'border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] hover:border-[#C9A86A]/75'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs font-semibold truncate ${
                            isSelected ? 'text-[#E5C77B]' : 'text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {macro.ordem}. {macro.nome}
                        </span>
                        <span
                          className={`font-mono text-sm font-bold tabular-nums shrink-0 ${
                            isSelected ? 'text-white' : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {count}
                        </span>
                      </div>
                      <div className="h-1 rounded-full bg-slate-100 dark:bg-[#1E2E47] mt-2 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${pct}%`, backgroundColor: isSelected ? '#E5C77B' : macro.corHex }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })()
      )}

      {/* Barra Limpa de Busca e Filtros (avançados sob demanda em Processos) */}
      <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl p-3 space-y-2.5">
        <div className="flex flex-wrap items-center gap-2 text-xs min-w-0">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C77B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                subView === 'clientes'
                  ? 'Buscar cliente por nome, e-mail, CPF ou WhatsApp...'
                  : 'Buscar processo, cliente, CPF ou nº SERMIG...'
              }
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#263652] bg-slate-50/70 dark:bg-[#111C30] text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#C9A86A]"
            />
          </div>

          {subView === 'clientes' ? (
            <>
              <select
                value={clientPortalFilter}
                onChange={(e) => setClientPortalFilter(e.target.value as 'all' | 'liberado' | 'pendente' | 'sem_gmail')}
                aria-label="Filtrar por status do portal"
                className="px-2.5 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] bg-white dark:bg-[#11263D] text-xs text-[#0B1F33] dark:text-slate-100 shrink-0"
              >
                <option value="all">Portal: Todos</option>
                <option value="liberado">Portal Liberado</option>
                <option value="pendente">Portal Pendente</option>
                <option value="sem_gmail">Sem Gmail (e-mail e senha)</option>
              </select>
              <select
                value={clientPassportFilter}
                onChange={(e) => setClientPassportFilter(e.target.value as 'all' | 'expiring_12m')}
                aria-label="Filtrar por validade de passaporte"
                className="px-2.5 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] bg-white dark:bg-[#11263D] text-xs text-[#0B1F33] dark:text-slate-100 shrink-0"
              >
                <option value="all">Passaporte: Todos</option>
                <option value="expiring_12m">Passaporte &lt; 12m</option>
              </select>
              <select
                value={clientPendingFilter}
                onChange={(e) => setClientPendingFilter(e.target.value as 'all' | 'com_pendencias')}
                aria-label="Filtrar por pendências documentais"
                className="px-2.5 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] bg-white dark:bg-[#11263D] text-xs text-[#0B1F33] dark:text-slate-100 shrink-0"
              >
                <option value="all">Docs: Todos</option>
                <option value="com_pendencias">Com pendências</option>
              </select>
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E5DFD2] dark:border-[#1C324B] bg-[#FAF9F6] dark:bg-[#11263D] text-[#0B1F33] dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showArchivedClients}
                  onChange={(e) => setShowArchivedClients(e.target.checked)}
                />
                Arquivados
              </label>
              <button
                type="button"
                onClick={() =>
                  exportToCSV(
                    'clientes-dm-integra',
                    ['Nome', 'E-mail', 'WhatsApp', 'CPF', 'Portal', 'LGPD'],
                    filteredClients.map((cl) => [
                      cl.nomeCompleto,
                      cl.email,
                      cl.whatsapp,
                      cl.cpf || '',
                      cl.portalLiberado ? 'Liberado' : cl.statusAcessoPortal,
                      cl.lgpdAceito ? `v${cl.lgpdVersao || '1.0'}` : 'Pendente',
                    ]),
                  )
                }
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] bg-white dark:bg-[#11263D] text-xs font-semibold text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#162238] whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                CSV
              </button>
            </>
          ) : (
            (() => {
              const hiddenFiltersCount = countActiveCaseListFilters({
                stageFilter: caseStageFilter,
                sermigFilter: caseSermigFilter,
                priorityFilter: casePriorityFilter,
                visaFilter: caseVisaFilter,
              });
              return (
                <>
                  <button
                    type="button"
                    onClick={() => setCaseCriticalOnly((prev) => !prev)}
                    className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      caseCriticalOnly
                        ? 'border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-[#C82333] dark:text-red-300'
                        : 'border-slate-200 dark:border-[#263652] bg-white dark:bg-[#111C30] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#192842]'
                    }`}
                  >
                    Apenas críticos
                  </button>

                  <button
                    type="button"
                    aria-expanded={showCaseListFilters}
                    onClick={() => setShowCaseListFilters((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      showCaseListFilters || hiddenFiltersCount > 0
                        ? 'border-[#C9A86A] bg-[#C9A86A]/10 text-[#0B1F33] dark:text-[#E5C77B]'
                        : 'border-slate-200 dark:border-[#263652] bg-white dark:bg-[#111C30] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#192842]'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>Filtros{hiddenFiltersCount > 0 ? ` (${hiddenFiltersCount})` : ''}</span>
                  </button>

                  <div className="inline-flex items-center p-0.5 rounded-lg bg-[#EFECE4] dark:bg-[#11263D] border border-[#E5DFD2] dark:border-[#1C324B] shrink-0">
                    <button
                      type="button"
                      onClick={() => setCasesLayout('lista')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                        casesLayout === 'lista'
                          ? 'bg-white dark:bg-[#0D1E31] text-[#0B1F33] dark:text-slate-100 shadow-xs'
                          : 'text-[#4A5A6D] dark:text-slate-400'
                      }`}
                    >
                      Lista
                    </button>
                    <button
                      type="button"
                      onClick={() => setCasesLayout('kanban')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                        casesLayout === 'kanban'
                          ? 'bg-white dark:bg-[#0D1E31] text-[#0B1F33] dark:text-slate-100 shadow-xs'
                          : 'text-[#4A5A6D] dark:text-slate-400'
                      }`}
                    >
                      Kanban
                    </button>
                  </div>
                </>
              );
            })()
          )}
        </div>

        {/* Filtros Avançados de Processos (revelados sob demanda) */}
        {subView === 'casos' && showCaseListFilters && (
          <div className="pt-2.5 border-t border-slate-100 dark:border-[#1E2E47] flex flex-wrap items-center gap-2 text-xs">
            <select
              value={caseStageFilter}
              onChange={(e) => setCaseStageFilter(e.target.value)}
              aria-label="Filtrar por etapa do funil"
              className="px-2.5 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] bg-white dark:bg-[#11263D] text-xs text-[#0B1F33] dark:text-slate-100"
            >
              <option value="all">Etapa: Todas</option>
              <optgroup label="Fases (5 Marcos)">
                {MACRO_FUNNEL_STAGES.map((m) => (
                  <option key={m.id} value={`macro:${m.id}`}>
                    {m.ordem}. {m.nome}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Sub-etapas (1-15)">
                {PIPELINE_STAGES.map((st) => (
                  <option key={st.numero} value={String(st.numero)}>
                    Et. {st.numero}: {st.nome}
                  </option>
                ))}
              </optgroup>
            </select>
            <select
              value={caseSermigFilter}
              onChange={(e) => setCaseSermigFilter(e.target.value)}
              aria-label="Filtrar por status SERMIG"
              className="px-2.5 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] bg-white dark:bg-[#11263D] text-xs text-[#0B1F33] dark:text-slate-100"
            >
              <option value="all">SERMIG: Todos</option>
              {SERMIG_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <select
              value={casePriorityFilter}
              onChange={(e) => setCasePriorityFilter(e.target.value)}
              aria-label="Filtrar por prioridade"
              className="px-2.5 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] bg-white dark:bg-[#11263D] text-xs text-[#0B1F33] dark:text-slate-100"
            >
              <option value="all">Prioridade: Todas</option>
              <option value="Urgente">Urgente</option>
              <option value="Alta">Alta</option>
              <option value="Média">Média</option>
              <option value="Baixa">Baixa</option>
            </select>
            <select
              value={caseVisaFilter}
              onChange={(e) => setCaseVisaFilter(e.target.value)}
              aria-label="Filtrar por subcategoria de visto"
              className="px-2.5 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] bg-white dark:bg-[#11263D] text-xs text-[#0B1F33] dark:text-slate-100 max-w-[220px]"
            >
              <option value="all">Visto: Todos</option>
              {visaCategories.map((v) => (
                <option key={v.id} value={v.id}>{v.codigo} — {v.nomePortugues}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() =>
                exportToCSV(
                  'casos-dm-integra',
                  ['Título', 'Cliente', 'Serviço', 'Etapa', 'Status SERMIG', 'Prioridade'],
                  filteredCases.map((c) => [
                    c.titulo,
                    clientMap.get(c.clientId)?.nomeCompleto || '',
                    c.tipoServico,
                    `Etapa ${c.etapaPipeline}`,
                    c.statusSermig,
                    c.prioridade,
                  ]),
                )
              }
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] bg-white dark:bg-[#11263D] text-xs font-semibold text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#162238] whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar CSV
            </button>
            {(caseStageFilter !== 'all' ||
              caseSermigFilter !== 'all' ||
              casePriorityFilter !== 'all' ||
              caseVisaFilter !== 'all' ||
              caseCriticalOnly) && (
              <button
                type="button"
                onClick={() => {
                  setCaseStageFilter('all');
                  setCaseSermigFilter('all');
                  setCasePriorityFilter('all');
                  setCaseVisaFilter('all');
                  setCaseCriticalOnly(false);
                }}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:underline whitespace-nowrap"
              >
                Limpar filtros
              </button>
            )}
          </div>
        )}
      </div>

      {subView === 'clientes' ? (
        <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl overflow-x-auto max-w-full">
          {filteredClients.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">Nenhum cliente encontrado com os filtros atuais.</div>
          ) : (
            <table className="w-full min-w-[920px] text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#1E2E47] text-xs text-slate-500 dark:text-slate-400 bg-slate-50/80 dark:bg-[#0A111D]">
                  <th className="py-3 px-4 font-semibold">Cliente</th>
                  <th className="py-3 px-4 font-semibold">CPF / WhatsApp</th>
                  <th className="py-3 px-4 font-semibold">Modalidade</th>
                  <th className="py-3 px-4 font-semibold">Portal do Cliente</th>
                  <th className="py-3 px-4 font-semibold">LGPD</th>
                  <th className="py-3 px-4 font-semibold text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1E2E47]">
                {filteredClients.map((cl) => {
                  const modality = normalizePaidModality(cl.modalidadeConsultoria);
                  const emailProvider = classifyClientEmailProvider(cl.email);
                  const portalLink = describeClientPortalLinkState(cl);
                  return (
                  <tr key={cl.id} className={`hover:bg-slate-50/80 dark:hover:bg-[#142034]/60 transition-colors ${cl.arquivado ? 'opacity-60' : ''}`}>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => setQuickDrawerClientId(cl.id)}
                        className="font-semibold text-[#0B1F33] dark:text-slate-100 hover:text-[#8C6D14] dark:hover:text-[#E5C76B] hover:underline text-left"
                      >
                        {cl.nomeCompleto}
                        {cl.arquivado ? ' (Arquivado)' : ''}
                      </button>
                      <p className="text-xs text-[#4A5A6D] dark:text-slate-400 break-all">
                        {cl.email}
                        {emailProvider.isValid && !emailProvider.isGoogleDomain && (
                          <span className="ml-1.5 text-[10px] font-semibold text-[#8C6D14] dark:text-[#E5C77B]">
                            · {emailProvider.shortTag}
                          </span>
                        )}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#4A5A6D] dark:text-slate-300 tabular-nums">
                      {cl.cpf || 'CPF pendente'} · {cl.whatsapp}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      {canManageClients ? (
                        <InlineStatusSelect
                          ariaLabel={`Modalidade de ${cl.nomeCompleto}`}
                          value={modality}
                          tone={modality === 'completa' ? 'info' : 'neutral'}
                          options={[
                            { value: 'completa', label: 'Completa' },
                            { value: 'orientativa', label: 'Orientativa' },
                          ]}
                          onChange={(val) => void handleChangeClientModality(cl, val as PaidConsultancyModality)}
                        />
                      ) : (
                        <span className="font-semibold text-slate-700 dark:text-slate-200">{CONSULTANCY_PLANS[modality].nomeCurto}</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <span className={cl.portalLiberado ? 'text-[#1E7E34] dark:text-emerald-400 font-semibold' : 'text-slate-600 dark:text-slate-400'}>
                        {cl.portalLiberado ? 'Liberado' : cl.statusAcessoPortal}
                      </span>
                      <p className={`text-[11px] ${portalLink.isNonGoogle && !portalLink.isLinked ? 'text-[#8C6D14] dark:text-[#E5C77B]' : 'text-slate-400'}`}>
                        {portalLink.statusText}
                      </p>
                      {cl.conviteEnviadoEm && (
                        <p className="text-[11px] text-slate-400 tabular-nums">Convite: {formatDateBR(cl.conviteEnviadoEm)}</p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                      {cl.lgpdAceito ? `Aceito v${cl.lgpdVersao || '1.0'}` : 'Pendente'}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap justify-end items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setQuickDrawerClientId(cl.id)}
                          className="px-2.5 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] bg-white dark:bg-[#11263D] text-xs font-semibold text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#16304C] whitespace-nowrap"
                        >
                          Edição Rápida
                        </button>
                        <button
                          type="button"
                          onClick={() => setDossierClientId(cl.id)}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-white whitespace-nowrap"
                          style={{ backgroundColor: 'var(--color-primary)' }}
                        >
                          Dossiê
                        </button>
                        {canManageClients && (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleSendPortalInvite(cl)}
                              title={emailProvider.isValid && !emailProvider.isGoogleDomain ? 'Envia passo a passo para criar senha (sem Gmail) via WhatsApp e libera o Portal' : 'Envia convite via WhatsApp e libera o Portal'}
                              className="px-2.5 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] text-xs font-medium text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#142942] whitespace-nowrap"
                            >
                              Convite
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleCopyPortalInstructions(cl)}
                              title="Copiar instruções de acesso ao Portal (Google ou e-mail e senha)"
                              aria-label={`Copiar instruções de acesso de ${cl.nomeCompleto}`}
                              className="p-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#142942]"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleTogglePortalCliente(cl)}
                              className="px-2.5 py-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] text-xs font-medium text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#142942] whitespace-nowrap"
                            >
                              {cl.portalLiberado ? 'Bloquear' : 'Liberar'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  kind: 'client',
                                  item: cl,
                                  label: cl.nomeCompleto,
                                })
                              }
                              className="p-1.5 rounded-lg border border-red-200 dark:border-red-800/70 text-[#C82333] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 shrink-0"
                              aria-label={`Excluir cliente ${cl.nomeCompleto}`}
                              title="Excluir cliente"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      ) : casesLayout === 'lista' ? (
        <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl overflow-x-auto max-w-full">
          {filteredCases.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">Nenhum processo encontrado.</div>
          ) : (
            <table className="w-full min-w-[780px] text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#1E2E47] text-xs text-slate-500 dark:text-slate-400 bg-slate-50/80 dark:bg-[#0A111D]">
                  <th className="py-3 px-4 font-semibold">Cliente &amp; Próximo Passo</th>
                  <th className="py-3 px-4 font-semibold">Fase &amp; SERMIG</th>
                  <th className="py-3 px-4 font-semibold">Dossiê &amp; Prazo</th>
                  <th className="py-3 px-4 font-semibold text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1E2E47]">
                {filteredCases.map((c) => {
                  const cl = clientMap.get(c.clientId);
                  const cDocs = docs.filter((d) => d.caseId === c.id);
                  const pendingDocs = cDocs.filter((d) => d.status !== 'Aprovado').length;
                  const t = calcularTermometroDocumentos(cDocs);
                  const stageSummary = formatCaseStageSummary(c.etapaPipeline);
                  const rowPlaybook = evaluateCaseProcessState({
                    caseItem: c,
                    client: cl,
                    docs,
                    tasks,
                    deadlines,
                    generatedDocuments,
                    assessments: viabilityAssessments,
                    communicationLogs,
                    bloqueioProtocoloMinimo: empresa.bloqueioProtocoloMinimo || 100,
                  });
                  const nextDl = deadlines
                    .filter((d) => d.caseId === c.id && !d.concluido)
                    .sort((a, b) => a.dataLimite.localeCompare(b.dataLimite))[0];

                  return (
                    <tr key={c.id} className="hover:bg-slate-50/80 dark:hover:bg-[#142034]/60 transition-colors">
                      <td className="py-3.5 px-4">
                        <button
                          type="button"
                          onClick={() => onSelectCase(c.id)}
                          className="font-semibold text-slate-900 dark:text-slate-100 hover:text-[#8C6D14] dark:hover:text-[#E5C77B] hover:underline text-left"
                        >
                          {c.titulo}
                        </button>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {cl?.nomeCompleto || '—'} · {c.tipoServico}
                          {c.prioridade === 'Urgente' || c.prioridade === 'Alta' ? ` · ${c.prioridade}` : ''}
                        </p>
                        <p
                          className={`mt-1 text-[11px] font-semibold ${
                            rowPlaybook.rowBadgeTone === 'critical'
                              ? 'text-[#C82333] dark:text-red-400'
                              : rowPlaybook.rowBadgeTone === 'warning'
                                ? 'text-amber-700 dark:text-amber-400'
                                : rowPlaybook.rowBadgeTone === 'done'
                                  ? 'text-slate-500 dark:text-slate-400'
                                  : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {rowPlaybook.rowBadgeLabel}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-700 dark:text-slate-200 space-y-1.5">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-900 dark:text-slate-100">
                              {stageSummary.macro.ordem}. {stageSummary.macro.nome}
                            </span>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                              Et. {c.etapaPipeline}/15
                            </span>
                          </div>
                          <div className="h-1 w-28 rounded-full bg-slate-100 dark:bg-[#1E2E47] overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.round((stageSummary.macro.ordem / 5) * 100)}%`,
                                backgroundColor: stageSummary.macro.corHex,
                              }}
                            />
                          </div>
                        </div>
                        <InlineStatusSelect
                          value={c.statusSermig}
                          options={STATUS_SERMIG_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
                          tone={
                            c.statusSermig === 'Aprovado'
                              ? 'success'
                              : c.statusSermig === 'Rejeitado' || c.statusSermig === 'Requerimento de documentos'
                                ? 'danger'
                                : c.statusSermig === 'Em trâmite'
                                  ? 'info'
                                  : 'neutral'
                          }
                          saving={inlineSavingCaseId === c.id}
                          ariaLabel={`Status SERMIG de ${c.titulo}`}
                          onChange={(val) =>
                            void handleInlineCasePatch(
                              c,
                              { statusSermig: val as Case['statusSermig'] },
                              'statusSermig',
                            )
                          }
                        />
                      </td>
                      <td className="py-3.5 px-4 text-xs space-y-0.5">
                        <p className={`font-bold tabular-nums ${getDocsReadinessColorClass(t.notaGeral)}`}>
                          {t.notaGeral}% docs
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {pendingDocs === 0 ? 'Dossiê completo' : `${pendingDocs} pendência(s)`}
                        </p>
                        {nextDl && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            Prazo: {formatDateBR(nextDl.dataLimite)}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap justify-end items-center gap-1.5">
                          {rowPlaybook.canQuickAdvance && rowPlaybook.nextSubStage && (
                            <button
                              type="button"
                              disabled={inlineSavingCaseId === c.id}
                              onClick={() =>
                                void handleInlineCasePatch(
                                  c,
                                  { etapaPipeline: rowPlaybook.nextSubStage!.numero },
                                  'etapaPipeline',
                                )
                              }
                              title={`Avançar para Etapa ${rowPlaybook.nextSubStage.numero}: ${rowPlaybook.nextSubStage.nome}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/35 text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100/80 dark:hover:bg-emerald-950/55 whitespace-nowrap disabled:opacity-50"
                            >
                              <span>Avançar</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setQuickDrawerCaseId(c.id)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#263652] bg-slate-50 dark:bg-[#111C30] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#192842] whitespace-nowrap"
                          >
                            Acompanhar
                          </button>
                          <button
                            type="button"
                            onClick={() => onSelectCase(c.id)}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white whitespace-nowrap"
                            style={{ backgroundColor: 'var(--color-primary)' }}
                          >
                            Abrir Ficha
                          </button>
                          {canManageClients && (
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  kind: 'case',
                                  item: c,
                                  label: c.titulo,
                                })
                              }
                              className="p-1.5 rounded-lg border border-red-200 dark:border-red-800/70 text-[#C82333] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 shrink-0"
                              aria-label={`Excluir processo ${c.titulo}`}
                              title="Excluir processo"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
            <p>
              <strong>Funil Simplificado (5 Marcos de Conversão):</strong> etapas operacionais consolidadas para visão executiva sem excesso de colunas.
            </p>
            <span className="tabular-nums font-semibold text-slate-800 dark:text-slate-100">
              {filteredCases.length} caso(s) no quadro
            </span>
          </div>
          <div className="flex gap-3.5 overflow-x-auto pb-3 items-start -mx-1 px-1">
            {MACRO_FUNNEL_STAGES.map((macro) => {
              const colCases = filteredCases.filter((c) => getMacroStageForCase(c).id === macro.id);
              const nextMacro = getNextMacroStage(macro.id);
              return (
                <div
                  key={macro.id}
                  className="w-[295px] sm:w-[308px] max-w-[calc(100vw-2rem)] 2xl:flex-1 2xl:min-w-[274px] shrink-0 bg-slate-100/80 dark:bg-[#162238]/80 border border-slate-200 dark:border-[#1E2E47] rounded-xl overflow-hidden flex flex-col"
                >
                  <div className="h-1.5 w-full" style={{ backgroundColor: macro.corHex }} />
                  <div className="p-3 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-snug break-words">
                          {macro.ordem}. {macro.nome}
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5 break-words">
                          {macro.marcoConversao}
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] text-xs font-bold tabular-nums text-slate-800 dark:text-slate-100 shrink-0">
                        {colCases.length}
                      </span>
                    </div>

                    {colCases.length === 0 ? (
                      <div className="py-6 text-center text-[11px] text-slate-400 border border-dashed border-slate-300 dark:border-[#2C3F5E] rounded-lg bg-white/50 dark:bg-[#0D1422]/50">
                        Nenhum caso neste marco
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {colCases.map((c) => {
                          const cDocs = docs.filter((d) => d.caseId === c.id);
                          const pendingDocs = cDocs.filter((d) => d.status !== 'Aprovado').length;
                          const t = calcularTermometroDocumentos(cDocs, empresa.bloqueioProtocoloMinimo || 100);
                          const cFin = !isAssistente ? caseFinancials.find((f) => f.caseId === c.id) : null;
                          const nextDl = deadlines
                            .filter((d) => d.caseId === c.id && !d.concluido)
                            .sort((a, b) => a.dataLimite.localeCompare(b.dataLimite))[0];
                          const subSummary = formatCaseStageSummary(c.etapaPipeline);
                          const blockedForTramite =
                            nextMacro?.id === 'tramite' && t.notaGeral < (empresa.bloqueioProtocoloMinimo || 100);

                          return (
                            <div
                              key={c.id}
                              className="bg-white dark:bg-[#0D1E31] border border-slate-200 dark:border-[#1C324B] rounded-lg p-3 hover:border-[var(--color-primary)] transition-colors space-y-2"
                            >
                              <button
                                type="button"
                                onClick={() => setQuickDrawerCaseId(c.id)}
                                className="w-full text-left space-y-1 group"
                              >
                                <p className="text-xs font-bold text-slate-900 dark:text-slate-100 group-hover:text-[#8C6D14] dark:group-hover:text-[#E5C76B] leading-snug break-words line-clamp-2">{c.titulo}</p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug break-words">
                                  {clientMap.get(c.clientId)?.nomeCompleto || 'Cliente'}
                                </p>
                                <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300 leading-snug break-words">
                                  Sub-etapa: {subSummary.subStageName}
                                </p>
                              </button>
                              <div className="flex items-start justify-between gap-2 text-[11px]">
                                <span className="font-semibold text-[var(--color-primary)] dark:text-[#E5C76B] leading-snug break-words min-w-0">
                                  {c.statusSermig}
                                </span>
                                <span
                                  className={`font-bold tabular-nums shrink-0 ${getDocsReadinessColorClass(t.notaGeral)}`}
                                >
                                  {t.notaGeral}%
                                </span>
                              </div>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums leading-relaxed break-words">
                                {pendingDocs} doc(s) pend.
                                {nextDl ? ` · Próx. ${formatDateBR(nextDl.dataLimite)}` : ''}
                                {!isAssistente && cFin ? ` · ${formatCurrency(cFin.valorContrato, cFin.moeda)}` : ''}
                              </p>
                              <div className="pt-2 border-t border-slate-100 dark:border-[#1C324B] flex flex-wrap items-center justify-between gap-1.5">
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setQuickDrawerCaseId(c.id)}
                                    className="text-[10px] font-semibold text-[#8C6D14] dark:text-[#E5C76B] hover:underline whitespace-nowrap"
                                  >
                                    Editar rápido
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onSelectCase(c.id)}
                                    className="text-[10px] font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white whitespace-nowrap"
                                  >
                                    Ficha
                                  </button>
                                </div>
                                <div className="flex flex-wrap items-center gap-1">
                                  {nextMacro && (
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        if (blockedForTramite) {
                                          onSelectCase(c.id);
                                          return;
                                        }
                                        const targetStep = resolveTargetPipelineStep(nextMacro.id, c.etapaPipeline);
                                        try {
                                          await saveDocumentAudited(
                                            'cases',
                                            c.id,
                                            { ...c, etapaPipeline: targetStep },
                                            false,
                                            role,
                                            `avanco_funil_${nextMacro.id}`,
                                            { etapaPipeline: c.etapaPipeline },
                                          );
                                          await onRefresh();
                                        } catch (err) {
                                          reportAppError(err, { source: 'case-kanban-advance', path: `cases/${c.id}` });
                                        }
                                      }}
                                      title={
                                        blockedForTramite
                                          ? `Termômetro em ${t.notaGeral}%. Abra a ficha para conferir pendências ou aplicar override.`
                                          : `Avançar caso para ${nextMacro.nome}`
                                      }
                                      className={`text-[10px] font-semibold px-2 py-1 rounded border transition-colors whitespace-nowrap ${
                                        blockedForTramite
                                          ? 'border-amber-300 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/60'
                                          : 'border-slate-200 dark:border-[#1E2E47] bg-slate-50 dark:bg-[#111C30] text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#1E2E47]'
                                      }`}
                                    >
                                      {blockedForTramite ? 'Validar p/ Trâmite' : `→ ${nextMacro.nomeCurto}`}
                                    </button>
                                  )}
                                  {canManageClients && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDeleteTarget({
                                          kind: 'case',
                                          item: c,
                                          label: c.titulo,
                                        })
                                      }
                                      title="Excluir processo desta etapa"
                                      aria-label={`Excluir processo ${c.titulo}`}
                                      className="p-1 rounded border border-red-200 dark:border-red-800/60 text-[#C82333] dark:text-red-400 bg-white dark:bg-[#0D1422] hover:bg-red-50 dark:hover:bg-red-950/60 shrink-0"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Modal Novo/Editar Cliente */}
      {clientModalOpen && editingClient && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleSaveClient} className="bg-white dark:bg-[#0D1422] rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Cadastro de Cliente</h2>
            {editingClientDuplicate && (
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800/60 text-xs text-amber-950 dark:text-amber-300 flex flex-wrap items-center justify-between gap-2">
                <span>
                  Possível duplicado encontrado: <strong>{editingClientDuplicate.nomeCompleto}</strong> ({editingClientDuplicate.email}).
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setClientModalOpen(false);
                    setDossierClientId(editingClientDuplicate.id);
                  }}
                  className="underline font-semibold shrink-0"
                >
                  Abrir Dossiê
                </button>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Nome completo *</label>
                <input
                  required
                  value={editingClient.nomeCompleto || ''}
                  onChange={(e) => setEditingClient({ ...editingClient, nomeCompleto: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">E-mail de acesso ao Portal *</label>
                <input
                  required
                  type="email"
                  value={editingClient.email || ''}
                  onChange={(e) => setEditingClient({ ...editingClient, email: e.target.value })}
                  placeholder="cliente@email.com (Gmail, Outlook, iCloud, corporativo...)"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-sm"
                />
                {(() => {
                  const providerInfo = classifyClientEmailProvider(editingClient.email);
                  return (
                    <p
                      className={`mt-1 text-[11px] leading-snug ${
                        providerInfo.isValid && !providerInfo.isGoogleDomain
                          ? 'text-[#8C6D14] dark:text-[#E5C77B]'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {providerInfo.adminHint}
                    </p>
                  );
                })()}
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">WhatsApp *</label>
                <input
                  required
                  value={editingClient.whatsapp || ''}
                  onChange={(e) => setEditingClient({ ...editingClient, whatsapp: maskPhoneBR(e.target.value) })}
                  placeholder="+55 (00) 00000-0000"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">CPF</label>
                <input
                  value={editingClient.cpf || ''}
                  onChange={(e) => setEditingClient({ ...editingClient, cpf: maskCPF(e.target.value) })}
                  placeholder="000.000.000-00"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Profissão</label>
                <input
                  value={editingClient.profissao || ''}
                  onChange={(e) => setEditingClient({ ...editingClient, profissao: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Modalidade de Consultoria *</label>
                <select
                  value={normalizePaidModality(editingClient.modalidadeConsultoria)}
                  onChange={(e) =>
                    setEditingClient({
                      ...editingClient,
                      modalidadeConsultoria: e.target.value as PaidConsultancyModality,
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-sm bg-white dark:bg-[#0D1422]"
                >
                  <option value="orientativa">Consultoria Orientativa (cliente protocola com nossa orientação e revisão)</option>
                  <option value="completa">Consultoria Completa (nossa equipe executa todo o processo SERMIG)</option>
                </select>
              </div>
            </div>
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={Boolean(editingClient.portalLiberado)}
                  onChange={(e) => setEditingClient({ ...editingClient, portalLiberado: e.target.checked })}
                />
                Liberar acesso ao Portal do Cliente imediatamente (sincroniza com Google ou cadastro por e-mail e senha)
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={Boolean(editingClient.simuladorSermigLiberado)}
                  onChange={(e) => setEditingClient({ ...editingClient, simuladorSermigLiberado: e.target.checked })}
                />
                Liberar Simulador SERMIG interativo no Portal deste cliente
              </label>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setClientModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-xs font-semibold text-white"
                style={{ backgroundColor: 'var(--color-primary)' }}
              >
                Salvar Cliente
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Importar Clientes CSV */}
      {csvImportOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white dark:bg-[#0D1422] rounded-xl max-w-2xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Importar Clientes via CSV</h2>
              <button type="button" onClick={() => setCsvImportOpen(false)} className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1E2E47]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Formato esperado (separado por ponto e vírgula ou vírgula): <code>Nome;Email;WhatsApp;CPF</code>
            </p>
            <input
              type="file"
              accept=".csv,.txt"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                void f.text().then((txt) => setCsvRawText(txt));
              }}
              className="text-xs"
            />
            <textarea
              rows={5}
              value={csvRawText}
              onChange={(e) => setCsvRawText(e.target.value)}
              placeholder="Maria Silva;maria@email.com;+55 11 99999-0000;000.000.000-00"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-mono"
            />
            {parsedCsvPreview.length > 0 && (
              <div className="border border-slate-200 dark:border-[#1E2E47] rounded-lg max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-[#1E2E47] text-xs">
                {parsedCsvPreview.map((r) => (
                  <div key={r.rowNum} className="px-3 py-2 flex items-center justify-between gap-2">
                    <span className="truncate">
                      Linha {r.rowNum}: <strong>{r.nomeCompleto || '—'}</strong> ({r.email || 'sem email'})
                    </span>
                    <span className={r.status === 'valido' ? 'text-[#1E7E34] font-semibold' : 'text-[#C82333] font-semibold'}>
                      {r.status === 'valido' ? 'Válido' : r.motivo}
                    </span>
                  </div>
                ))}
              </div>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" onClick={() => setCsvImportOpen(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold">
                Cancelar
              </button>
              <button
                type="button"
                disabled={csvImporting || parsedCsvPreview.filter((r) => r.status === 'valido').length === 0}
                onClick={() => void handleConfirmCsvImport()}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-white disabled:opacity-50"
                style={{ backgroundColor: 'var(--color-primary)' }}
              >
                {csvImporting
                  ? 'Importando...'
                  : `Importar ${parsedCsvPreview.filter((r) => r.status === 'valido').length} válido(s)`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Assistente Guiado de Novo Caso Migratório (3 passos com chips e busca inteligente) */}
      <NewCaseWizardModal
        open={caseModalOpen}
        onClose={() => setCaseModalOpen(false)}
        role={role}
        userProfile={userProfile}
        clients={clients}
        dependents={dependents}
        staffUsers={staffUsers}
        visaCategories={visaCategories}
        visaRequirements={visaRequirements}
        onRefresh={onRefresh}
        onCreated={() => {
          setFeedback('Caso criado com sucesso pelo Assistente Guiado!');
          setSubView('casos');
        }}
        onSwitchToClientOnboarding={onOpenOnboardingWizard}
      />

      <ClientDossierModal
        open={Boolean(dossierClient)}
        onClose={() => setDossierClientId(null)}
        client={dossierClient}
        allClients={clients}
        role={role}
        userName={userProfile.nome || userProfile.email}
        dependents={dependents}
        cases={cases}
        caseFinancials={caseFinancials}
        caseDocuments={docs}
        tasks={tasks}
        deadlines={deadlines}
        appointments={appointments}
        communicationLogs={communicationLogs}
        viabilityAssessments={viabilityAssessments}
        budgets={budgets}
        financialRecords={financialRecords}
        generatedDocuments={generatedDocuments}
        auditLogs={auditLogs}
        messageTemplates={messageTemplates}
        onRefresh={onRefresh}
        onOpenCase={(cId) => {
          setDossierClientId(null);
          onSelectCase(cId);
        }}
        onLogWhatsApp={onLogWhatsApp}
        onOpenContractModal={(clId, csId) => {
          setDossierClientId(null);
          setContractModalInit({ clientId: clId, caseId: csId });
          setContractModalOpen(true);
        }}
      />

      <ContractGeneratorModal
        open={contractModalOpen}
        onClose={() => setContractModalOpen(false)}
        role={role}
        userProfile={userProfile}
        empresa={empresa}
        clients={clients}
        cases={cases}
        dependents={dependents}
        documentTemplates={documentTemplates}
        generatedDocuments={generatedDocuments}
        initialClientId={contractModalInit.clientId}
        initialCaseId={contractModalInit.caseId}
        onRefresh={onRefresh}
        onLogWhatsApp={onLogWhatsApp}
      />

      <ConfirmActionModal
        open={Boolean(deleteTarget)}
        title={
          deleteTarget?.kind === 'case'
            ? 'Excluir processo permanentemente'
            : deleteTarget?.kind === 'client'
              ? 'Excluir cliente permanentemente'
              : 'Confirmar exclusão'
        }
        description={
          deleteTarget
            ? deleteTarget.kind === 'case'
              ? `Tem certeza que deseja excluir o processo "${deleteTarget.label}"? Todos os documentos, tarefas, prazos, pareceres e comunicações vinculados também serão removidos.`
              : deleteTarget.kind === 'client'
                ? `Tem certeza que deseja excluir o cliente "${deleteTarget.label}" e todos os processos, dependentes e documentos vinculados?`
                : `Tem certeza que deseja excluir permanentemente "${deleteTarget.label}"? Esta ação não pode ser desfeita.`
            : ''
        }
        details={['A exclusão é gravada na subcoleção imutável de auditoria (adminAudit/painel/logs).']}
        confirmLabel="Excluir permanentemente"
        tone="danger"
        onConfirm={handleConfirmDeleteTarget}
        onClose={() => setDeleteTarget(null)}
      />

      {/* Gaveta Lateral Rápida de Cliente (Perfil, Dependentes, Processos, Portal) */}
      <ClientQuickDrawer
        client={quickDrawerClient}
        onClose={() => setQuickDrawerClientId(null)}
        role={role}
        dependents={dependents}
        cases={cases}
        onRefresh={onRefresh}
        onOpenCase={(caseId) => {
          setQuickDrawerClientId(null);
          onSelectCase(caseId);
        }}
        onOpenCaseInDrawer={(caseId) => {
          setQuickDrawerClientId(null);
          setQuickDrawerCaseId(caseId);
        }}
      />

      {/* Gaveta Lateral Rápida de Processo SERMIG (sem sair da lista) */}
      <CaseQuickDrawer
        caseItem={quickDrawerCase}
        client={quickDrawerCase ? clientMap.get(quickDrawerCase.clientId) : undefined}
        docs={docs}
        tasks={tasks}
        deadlines={deadlines}
        generatedDocuments={generatedDocuments}
        assessments={viabilityAssessments}
        communicationLogs={communicationLogs}
        bloqueioProtocoloMinimo={empresa.bloqueioProtocoloMinimo || 100}
        brandName={empresa.nome_empresa}
        onClose={() => setQuickDrawerCaseId(null)}
        role={role}
        userName={userProfile.nome || userProfile.email}
        staffUsers={staffUsers}
        visaCategories={visaCategories}
        onRefresh={onRefresh}
        onOpenFullCase={(caseId) => {
          setQuickDrawerCaseId(null);
          onSelectCase(caseId);
        }}
        onOpenClientInDrawer={(clientId) => {
          setQuickDrawerCaseId(null);
          setQuickDrawerClientId(clientId);
        }}
      />

      {/* Scanner / Estúdio de Padronização SERMIG (Foto Fundo Branco JPG & Documentos PDF A4) */}
      <CameraDocumentScannerModal
        open={Boolean(staffScannerTargetDoc)}
        onClose={() => setStaffScannerTargetDoc(null)}
        userProfile={userProfile}
        initialMode="camera"
        caseDocumentTargetName={staffScannerTargetDoc?.nomeDocumento}
        caseDocumentTargetCategory={staffScannerTargetDoc?.categoriaDoc}
        caseDocumentTargetPerson={staffScannerTargetDoc?.pessoa}
        caseDocumentTargetDateIso={staffScannerTargetDoc?.dataEmissao}
        skipProfileSave
        onSaved={async (_savedDoc, scannedFile) => {
          const target = staffScannerTargetDoc;
          setStaffScannerTargetDoc(null);
          if (target && scannedFile) {
            await handleUploadDocStaff(target, [scannedFile], { alreadyStandardized: true });
          }
        }}
      />
    </div>
  );
};
