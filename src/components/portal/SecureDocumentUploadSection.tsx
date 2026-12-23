import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  CloudUpload,
  Download,
  Eye,
  FileCheck2,
  FileText,
  Loader2,
  Printer,
  Search,
  ShieldCheck,
  Sparkles,
  Tag,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { CameraDocumentScannerModal } from '../CameraDocumentScannerModal';
import { SafeDateInput } from '../shared/SafeDateInput';
import { auth, OperationType } from '../../firebase';
import { translateAppError } from '../../services/errorService';
import { updateClientPortalDocAudited } from '../../services/firestoreService';
import { uploadClientDocumentSecure } from '../../services/storageService';
import type {
  Case,
  CaseDocument,
  Client,
  Dependent,
  UserProfile,
  VisaRequirement,
} from '../../types/domain';
import {
  buildDocumentReviewMetadata,
  formatFileSizeBytes,
  formatReviewTagLabel,
  validateClientUploadFile,
} from '../../utils/documentUploadMetadata';
import { resolveDocumentExpiration } from '../../utils/documentExpiration';
import { sanitizeFirestoreData } from '../../utils/firestoreUtils';
import {
  formatDateBR,
  formatDateTimeBR,
  formatStandardDocFilename,
} from '../../utils/formatters';
import { preValidateClientDocumentUpload } from '../../utils/strategicUpgradesEngine';
import { buildCartorioPreparationGuide } from '../../utils/nextLevelUpgradesEngine';
import {
  EXTRA_DOC_STATUS_LABELS,
  evaluateClientExtraDocumentsPlan,
} from '../../utils/documentLegalizationCatalog';
import {
  detectSermigDocumentProfile,
  getSermigProfileSpec,
  type SermigComplianceReport,
  type SermigDocumentProfile,
} from '../../utils/sermigDocumentStandardizer';
import { standardizeFileForSermigDocument } from '../../utils/sermigDocumentProcessor';
import {
  inferDownloadFilename,
  isPreviewableImageDoc,
  triggerDocumentDownload,
  useResolvedDocumentPreviewUrl,
} from '../../utils/documentViewerUrl';

function addDaysIso(isoDate: string, days: number): string {
  const base = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(base.getTime())) return isoDate;
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

function isImageCaseDoc(d: Pick<CaseDocument, 'arquivoUrl' | 'arquivoMimeType' | 'arquivoNome'>): boolean {
  const url = (d.arquivoUrl || '').trim().toLowerCase();
  const mime = (d.arquivoMimeType || '').trim().toLowerCase();
  const name = (d.arquivoNome || '').trim().toLowerCase();
  if (mime.startsWith('image/')) return true;
  if (url.startsWith('data:image/')) return true;
  return /\.(webp|png|jpe?g|gif)(\?|#|$)/i.test(url) || /\.(webp|png|jpe?g|gif)$/i.test(name);
}

interface SecureDocumentUploadSectionProps {
  client: Client | null;
  activeCase: Case | null;
  docs: CaseDocument[];
  dependents: Dependent[];
  visaRequirements: VisaRequirement[];
  userProfile: UserProfile | null;
  onDocumentUploaded: () => Promise<void>;
  onOpenBiblioteca: () => void;
  onOpenLaw: () => void;
  onExportPdf: () => Promise<void>;
  pdfBusy: string | null;
}

type DocFilterKey = 'todos' | 'pendentes' | 'em_analise' | 'aprovados';

function getDocStatusMeta(status: CaseDocument['status']) {
  switch (status) {
    case 'Aprovado':
      return {
        label: 'Aprovado',
        colorClass: 'text-emerald-700 dark:text-emerald-300',
        icon: CheckCircle2,
      };
    case 'Reprovado':
      return {
        label: 'Reprovado · Reenvio necessário',
        colorClass: 'text-red-700 dark:text-red-300',
        icon: XCircle,
      };
    case 'Vencido':
      return {
        label: 'Vencido · Atualizar documento',
        colorClass: 'text-red-700 dark:text-red-300',
        icon: AlertTriangle,
      };
    case 'Enviado':
      return {
        label: 'Enviado · Aguardando conferência',
        colorClass: 'text-sky-800 dark:text-blue-300',
        icon: Clock,
      };
    case 'Em análise':
      return {
        label: 'Em análise técnica',
        colorClass: 'text-amber-800 dark:text-amber-300',
        icon: Clock,
      };
    default:
      return {
        label: 'Pendente de envio',
        colorClass: 'text-slate-700 dark:text-slate-200',
        icon: Upload,
      };
  }
}

export const SecureDocumentUploadSection: React.FC<SecureDocumentUploadSectionProps> = ({
  client,
  activeCase,
  docs,
  dependents,
  visaRequirements,
  userProfile,
  onDocumentUploaded,
  onOpenBiblioteca,
  onOpenLaw,
  onExportPdf,
  pdfBusy,
}) => {
  const sortedDocs = useMemo(
    () => [...docs].sort((a, b) => a.ordemEmissao - b.ordemEmissao),
    [docs],
  );

  const defaultSelectedId = useMemo(() => {
    const priorityDoc = sortedDocs.find(
      (d) => d.status === 'Reprovado' || d.status === 'Vencido' || d.status === 'Pendente',
    );
    return priorityDoc?.id || sortedDocs[0]?.id || '';
  }, [sortedDocs]);

  const [selectedDocId, setSelectedDocId] = useState<string>('');
  const [issueDate, setIssueDate] = useState<string>('');
  const [stagedFile, setStagedFile] = useState<File | null>(null);
  const [stagedOriginalUrl, setStagedOriginalUrl] = useState<string | null>(null);
  const [stagedShowOriginal, setStagedShowOriginal] = useState(false);
  const [stagedStandardized, setStagedStandardized] = useState<{
    file: File;
    profile: SermigDocumentProfile;
    wasTransformed: boolean;
    previewDataUrl?: string;
    backgroundRemovalMode?: 'studio_ai' | 'ai_person_cutout' | 'wall_whitening' | 'original';
    borderWhitenessPct?: number;
    compliance: SermigComplianceReport;
  } | null>(null);
  const [standardizingStaged, setStandardizingStaged] = useState(false);
  const [stagedWhitenBg, setStagedWhitenBg] = useState(true);
  const [stagedWhitenStrength, setStagedWhitenStrength] = useState(92);
  const [stagedZoom, setStagedZoom] = useState(1);
  const [stagedOffsetY, setStagedOffsetY] = useState(0);
  const [stagedEnhanceDoc, setStagedEnhanceDoc] = useState(true);
  const [dragActive, setDragActive] = useState(false);
  const [uploadingDocId, setUploadingDocId] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadFeedback, setUploadFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [statusFilter, setStatusFilter] = useState<DocFilterKey>('todos');
  const [searchTerm, setSearchTerm] = useState('');
  const [cameraModalOpen, setCameraModalOpen] = useState(false);
  const [cameraTargetDoc, setCameraTargetDoc] = useState<CaseDocument | null>(null);
  const [previewDoc, setPreviewDoc] = useState<CaseDocument | null>(null);
  const resolvedPreviewDocUrl = useResolvedDocumentPreviewUrl(previewDoc?.arquivoUrl);
  const [cartorioGuideOpen, setCartorioGuideOpen] = useState(false);
  const dropInputRef = useRef<HTMLInputElement | null>(null);
  const mobileCameraInputRef = useRef<HTMLInputElement | null>(null);
  const uploadZoneRef = useRef<HTMLDivElement | null>(null);

  const cartorioGuide = useMemo(
    () => buildCartorioPreparationGuide(sortedDocs),
    [sortedDocs],
  );

  const isMercosulRoute = useMemo(() => {
    if (!activeCase) return true;
    const hay = `${activeCase.visaCategoryId || ''} ${activeCase.subcategoriaIa || ''} ${activeCase.titulo || ''}`.toLowerCase();
    return !activeCase.visaCategoryId || hay.includes('mercosul') || hay.includes('15');
  }, [activeCase]);

  const extraLegalizationPlan = useMemo(
    () => evaluateClientExtraDocumentsPlan(client?.documentosExtrasPlanejados || [], isMercosulRoute),
    [client?.documentosExtrasPlanejados, isMercosulRoute],
  );

  const pendingExtraCartorioItems = useMemo(() => {
    const rawMap = new Map((client?.documentosExtrasPlanejados || []).map((x) => [x.id, x]));
    return extraLegalizationPlan.itens
      .map((item) => ({ item, raw: rawMap.get(item.id) }))
      .filter(({ raw }) => !raw || raw.statusPreparo !== 'pronto');
  }, [client?.documentosExtrasPlanejados, extraLegalizationPlan]);

  const effectiveSelectedId =
    selectedDocId && sortedDocs.some((d) => d.id === selectedDocId)
      ? selectedDocId
      : defaultSelectedId;

  const selectedDoc = useMemo(
    () => sortedDocs.find((d) => d.id === effectiveSelectedId) || null,
    [sortedDocs, effectiveSelectedId],
  );

  const evalByDocId = useMemo(
    () =>
      new Map(
        sortedDocs.map((d) => [
          d.id,
          resolveDocumentExpiration({
            doc: d,
            visaRequirements,
            client: client || undefined,
            dependents,
          }),
        ]),
      ),
    [sortedDocs, visaRequirements, client, dependents],
  );

  const expiringClientDocs = useMemo(
    () => sortedDocs.filter((d) => evalByDocId.get(d.id)?.isExpiringUnder30Days),
    [sortedDocs, evalByDocId],
  );

  const summaryCounts = useMemo(() => {
    const total = sortedDocs.length;
    const approved = sortedDocs.filter((d) => d.status === 'Aprovado').length;
    const inReview = sortedDocs.filter((d) => d.status === 'Enviado' || d.status === 'Em análise').length;
    const pending = sortedDocs.filter(
      (d) => d.status === 'Pendente' || d.status === 'Reprovado' || d.status === 'Vencido',
    ).length;
    return { total, approved, inReview, pending };
  }, [sortedDocs]);

  const filteredDocs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return sortedDocs.filter((d) => {
      if (statusFilter === 'pendentes' && !['Pendente', 'Reprovado', 'Vencido'].includes(d.status)) {
        return false;
      }
      if (statusFilter === 'em_analise' && !['Enviado', 'Em análise'].includes(d.status)) {
        return false;
      }
      if (statusFilter === 'aprovados' && d.status !== 'Aprovado') {
        return false;
      }
      if (q) {
        const hay = `${d.nomeDocumento} ${d.categoriaDoc} ${d.pessoa} ${(d.metadataTags || []).join(' ')}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [sortedDocs, statusFilter, searchTerm]);

  const previewAutoTags = useMemo(() => {
    if (!selectedDoc) return [];
    const nextVersion = selectedDoc.arquivoUrl ? Math.max(1, selectedDoc.versao || 1) + 1 : Math.max(1, selectedDoc.versao || 1);
    const preview = buildDocumentReviewMetadata({
      doc: selectedDoc,
      file: { name: 'documento.pdf', type: 'application/pdf', size: 1024 },
      mimeType: 'application/pdf',
      nextVersion,
      uploadedByUid: userProfile?.uid || 'client',
      uploadedByEmail: userProfile?.email || client?.email || '',
    });
    return preview.metadataTags;
  }, [selectedDoc, userProfile, client]);

  const selectedDocProfile = useMemo(
    () => (selectedDoc ? detectSermigDocumentProfile(selectedDoc) : 'documento_a4'),
    [selectedDoc],
  );
  const selectedDocSpec = useMemo(
    () => getSermigProfileSpec(selectedDocProfile),
    [selectedDocProfile],
  );

  // Mantém URL local do arquivo original para comparação Antes / Depois na foto SERMIG
  useEffect(() => {
    setStagedShowOriginal(false);
    setStagedZoom(1);
    setStagedOffsetY(0);
    if (!stagedFile || !stagedFile.type.startsWith('image/')) {
      setStagedOriginalUrl(null);
      return;
    }
    const url = URL.createObjectURL(stagedFile);
    setStagedOriginalUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [stagedFile]);

  // Padroniza automaticamente qualquer arquivo selecionado/arrastado para o padrão SERMIG
  useEffect(() => {
    if (!stagedFile || !selectedDoc) {
      setStagedStandardized(null);
      setStandardizingStaged(false);
      return;
    }
    let cancelled = false;
    setStandardizingStaged(true);
    void standardizeFileForSermigDocument(stagedFile, selectedDoc, {
      whitenBackground: stagedWhitenBg,
      whitenStrength: stagedWhitenStrength / 100,
      zoom: stagedZoom,
      offsetY: stagedOffsetY,
      enhancedScan: stagedEnhanceDoc,
      issueDateIso: issueDate || selectedDoc.dataEmissao || undefined,
    })
      .then((res) => {
        if (!cancelled) {
          setStagedStandardized({
            file: res.standardizedFile,
            profile: res.profile,
            wasTransformed: res.wasTransformed,
            previewDataUrl: res.previewDataUrl,
            backgroundRemovalMode: res.photoResult?.backgroundRemovalMode,
            borderWhitenessPct: res.photoResult?.borderWhitenessPct,
            compliance: res.compliance,
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setStagedStandardized(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setStandardizingStaged(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [stagedFile, selectedDoc, stagedWhitenBg, stagedWhitenStrength, stagedZoom, stagedOffsetY, stagedEnhanceDoc, issueDate]);

  const effectiveStagedFile = stagedStandardized?.file || stagedFile;

  const stagedPreValidation = useMemo(() => {
    if (!effectiveStagedFile || !selectedDoc) return null;
    return preValidateClientDocumentUpload({
      fileName: effectiveStagedFile.name,
      fileSizeBytes: effectiveStagedFile.size,
      mimeType: effectiveStagedFile.type,
      issueDateIso: issueDate || selectedDoc.dataEmissao || undefined,
      validityDays: selectedDoc.validadeDias || undefined,
      docName: selectedDoc.nomeDocumento,
    });
  }, [effectiveStagedFile, selectedDoc, issueDate]);

  const executeSecureUpload = async (
    targetDoc: CaseDocument,
    file: File,
    explicitIssueDate?: string,
    alreadyStandardized = false,
  ) => {
    setUploadFeedback(null);
    const check = validateClientUploadFile({
      name: file.name,
      type: file.type,
      size: file.size,
    });
    if (!check.valid) {
      setUploadFeedback({ type: 'error', text: check.error || 'Arquivo inválido.' });
      return;
    }

    setUploadingDocId(targetDoc.id);
    setUploadProgress(5);

    try {
      const uploadRes = await uploadClientDocumentSecure({
        file,
        docItem: targetDoc,
        uploadedByUid: userProfile?.uid || client?.userId || 'cliente',
        uploadedByEmail: userProfile?.email || client?.email || '',
        alreadyStandardized,
        onProgress: (pct) => setUploadProgress(pct),
      });

      const prevHist = (targetDoc.historicoVersoes || []).slice(-6);
      const safePrevUrl =
        targetDoc.arquivoUrl && !targetDoc.arquivoUrl.startsWith('data:')
          ? targetDoc.arquivoUrl
          : '';
      const nextHist = targetDoc.arquivoUrl
        ? [
            ...prevHist,
            {
              versao: targetDoc.versao || 1,
              arquivoUrl: safePrevUrl,
              data: uploadRes.uploadedAt,
              motivo: targetDoc.motivoReprovacao || 'Substituído pelo cliente',
            },
          ]
        : prevHist;

      const resolvedIssueDate = (explicitIssueDate || targetDoc.dataEmissao || '').trim();
      const resolvedExpirationDate =
        resolvedIssueDate && targetDoc.validadeDias > 0
          ? addDaysIso(resolvedIssueDate, targetDoc.validadeDias)
          : targetDoc.dataValidadeCalculada;

      const signedInUid = auth.currentUser?.uid || userProfile?.uid || undefined;

      const firestorePatch = sanitizeFirestoreData({
        arquivoUrl: uploadRes.downloadUrl,
        arquivoNome: uploadRes.arquivoNome,
        storagePath: uploadRes.storagePath,
        arquivoMimeType: uploadRes.arquivoMimeType,
        arquivoTamanhoBytes: uploadRes.arquivoTamanhoBytes,
        storageBackend: uploadRes.storageBackend,
        metadataTags: uploadRes.metadataTags,
        reviewMetadata: uploadRes.reviewMetadata,
        enviadoPorUid: signedInUid,
        enviadoEm: uploadRes.uploadedAt,
        status: 'Enviado' as const,
        etapaEsteira: '2 Recebido/Triagem' as const,
        dataEmissao: resolvedIssueDate || undefined,
        dataValidadeCalculada: resolvedExpirationDate || undefined,
        versao: uploadRes.nextVersion,
        historicoVersoes: nextHist,
        updatedAt: uploadRes.uploadedAt,
      });

      await updateClientPortalDocAudited(
        'caseDocuments',
        targetDoc.id,
        firestorePatch,
        'upload_documento_cliente',
        { status: targetDoc.status, versao: targetDoc.versao },
      );

      setIssueDate('');
      setStagedFile(null);
      setUploadFeedback({
        type: 'success',
        text: `Documento "${targetDoc.nomeDocumento}" enviado com sucesso (v${uploadRes.nextVersion}, ${formatFileSizeBytes(uploadRes.arquivoTamanhoBytes)}) e marcado automaticamente para revisão técnica.`,
      });
      await onDocumentUploaded();
    } catch (err) {
      const translated = translateAppError(err, {
        source: 'client-document-upload',
        path: `caseDocuments/${targetDoc.id}`,
        operation: OperationType.UPDATE,
      });
      setUploadFeedback({
        type: 'error',
        text: `${translated.title}: ${translated.message}`,
      });
    } finally {
      setUploadingDocId(null);
      setUploadProgress(0);
    }
  };

  const stageSelectedFile = (file: File) => {
    setUploadFeedback(null);
    const check = validateClientUploadFile({
      name: file.name,
      type: file.type,
      size: file.size,
    });
    if (!check.valid) {
      setStagedFile(null);
      setUploadFeedback({
        type: 'error',
        text: check.error || 'Arquivo inválido. Use PDF, JPG, PNG ou WEBP de até 10 MB.',
      });
      return;
    }
    setStagedFile(file);
  };

  const handleDropFile = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile && selectedDoc) {
      stageSelectedFile(droppedFile);
    }
  };

  return (
    <div className="space-y-5">
      {/* Cabeçalho e métricas rápidas */}
      <section className="bg-white dark:bg-[#0D1422] border border-[#E5DFD2] dark:border-[#1E2E47] rounded-2xl p-5 sm:p-6 space-y-5 shadow-[0_2px_10px_rgba(11,31,51,0.03)]">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div>
            <p className="brand-kicker">
              Envio seguro · Cofre Documental · Revisão técnica automatizada
            </p>
            <h2 className="text-lg sm:text-xl font-bold text-[#0B1F33] dark:text-slate-100 font-brand-sans mt-0.5">
              Central de Documentos do Processo
            </h2>
            <p className="text-xs text-[#4A5A6D] dark:text-slate-300 mt-1 max-w-2xl leading-relaxed">
              Envie arquivos PDF, JPG, PNG ou WEBP de até 10 MB. Cada documento recebe metadados automáticos de prioridade, categoria, versão e requisitos de apostila/tradução para agilizar a conferência da equipe.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 no-print shrink-0">
            <button
              type="button"
              onClick={() => setCartorioGuideOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 min-h-[44px] rounded-lg border border-[#DDD6C7] dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs font-semibold text-[#0B1F33] dark:text-slate-100 hover:bg-[#FAF9F6] dark:hover:bg-[#162238] whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" aria-hidden="true" />
              Guia de Cartório ({cartorioGuide.items.length + pendingExtraCartorioItems.length})
            </button>
            <button
              type="button"
              disabled={pdfBusy !== null}
              onClick={() => void onExportPdf()}
              className="inline-flex items-center gap-1.5 px-3.5 min-h-[44px] rounded-lg border border-[#DDD6C7] dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs font-semibold text-[#0B1F33] dark:text-slate-100 hover:bg-[#FAF9F6] dark:hover:bg-[#162238] whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C76B]" aria-hidden="true" />
              {pdfBusy === 'progresso' ? 'Gerando PDF...' : 'Exportar Relatório (PDF)'}
            </button>
          </div>
        </div>

        {/* Faixa interativa de resumo e filtro rápido */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1 border-t border-[#F1EDE4] dark:border-[#1E2E47]">
          {(
            [
              {
                key: 'todos' as const,
                label: 'Total do checklist',
                value: summaryCounts.total,
                valueClass: 'text-[#0B1F33] dark:text-slate-100',
              },
              {
                key: 'pendentes' as const,
                label: 'Faltando enviar',
                value: summaryCounts.pending,
                valueClass: 'text-[#8C6D14] dark:text-[#E5C76B]',
              },
              {
                key: 'em_analise' as const,
                label: 'Em conferência',
                value: summaryCounts.inReview,
                valueClass: 'text-[#0F3D91] dark:text-[#60A5FA]',
              },
              {
                key: 'aprovados' as const,
                label: 'Aprovados',
                value: summaryCounts.approved,
                valueClass: 'text-[#146B43] dark:text-emerald-400',
              },
            ] as const
          ).map((card) => {
            const active = statusFilter === card.key;
            return (
              <button
                key={card.key}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(card.key)}
                className={`p-3.5 rounded-xl text-left border transition-colors ${
                  active
                    ? 'bg-white dark:bg-[#16243A] border-[#0F3D91] dark:border-[#C9A86A]'
                    : 'bg-[#FAF9F6] dark:bg-[#111C30] border-[#E5DFD2] dark:border-[#1E2E47] hover:border-slate-400 dark:hover:border-[#334C70]'
                }`}
              >
                <p className="text-xs text-[#4A5A6D] dark:text-slate-300">{card.label}</p>
                <p className={`text-xl font-bold font-mono tabular-nums mt-0.5 ${card.valueClass}`}>
                  {card.value}
                </p>
              </button>
            );
          })}
        </div>

        {/* Alerta de vencimentos curtos (< 30 dias) */}
        {expiringClientDocs.length > 0 && (
          <div
            role="region"
            aria-label="Lembretes de vencimento dos documentos"
            className="rounded-xl border border-amber-300 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 flex items-start gap-2.5"
          >
            <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-xs space-y-0.5">
              <p className="font-semibold text-[#0B1F33] dark:text-slate-100">
                Atenção de validade: {expiringClientDocs.length} documento(s) vence(m) em menos de 30 dias
              </p>
              <p className="text-slate-700 dark:text-slate-200">
                {expiringClientDocs
                  .map((d) => `${d.nomeDocumento} (${evalByDocId.get(d.id)?.statusLabel})`)
                  .join(' · ')}
              </p>
            </div>
          </div>
        )}

        {/* Área dedicada de envio seguro (Drag & Drop) */}
        {sortedDocs.length > 0 && (
          <div
            ref={uploadZoneRef}
            className="rounded-xl border border-[#E5DFD2] dark:border-[#1E2E47] bg-[#FAF9F6] dark:bg-[#111C30] p-4 sm:p-5 space-y-4 no-print"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#146B43] dark:text-emerald-400 shrink-0" aria-hidden="true" />
                <h3 className="text-sm font-bold text-[#0B1F33] dark:text-slate-100">
                  Enviar documento com validação e etiquetagem automática
                </h3>
              </div>
              {activeCase?.titulo && (
                <span className="text-xs text-slate-500 dark:text-slate-400">Processo: {activeCase.titulo}</span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="md:col-span-2">
                <label
                  htmlFor="portal-upload-doc-select"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                >
                  1. Selecione o documento do checklist
                </label>
                <select
                  id="portal-upload-doc-select"
                  value={effectiveSelectedId}
                  onChange={(e) => {
                    setSelectedDocId(e.target.value);
                    setStagedFile(null);
                    setUploadFeedback(null);
                  }}
                  disabled={uploadingDocId !== null}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
                >
                  {sortedDocs.map((d) => (
                    <option key={d.id} value={d.id}>
                      #{d.ordemEmissao} · {d.nomeDocumento} ({d.pessoa}) — {d.status}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="portal-upload-issue-date"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                >
                  2. Data de emissão (opcional)
                </label>
                <SafeDateInput
                  id="portal-upload-issue-date"
                  value={issueDate}
                  onChange={setIssueDate}
                  disabled={uploadingDocId !== null}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
                />
              </div>
            </div>

            {selectedDoc && (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDropFile}
                className={`rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
                  dragActive
                    ? 'border-[var(--color-primary)] bg-sky-50/60 dark:bg-blue-950/40'
                    : 'border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] hover:border-slate-400'
                }`}
              >
                <CloudUpload className="w-7 h-7 mx-auto text-slate-500 dark:text-slate-400 mb-2" aria-hidden="true" />
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {selectedDocProfile === 'foto_sermig'
                    ? 'Tire sua foto no padrão SERMIG ou selecione uma imagem'
                    : 'Arraste o arquivo aqui, selecione do dispositivo ou escaneie pela câmera'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Destino: <strong>{selectedDoc.nomeDocumento}</strong> ({selectedDoc.pessoa})
                </p>
                <p className="text-[11px] font-semibold text-[#0F3D91] dark:text-[#60A5FA] mt-1">
                  Padrão SERMIG automático: {selectedDocSpec.requiredFormatLabel} (máx. {selectedDocSpec.maxSizeLabel})
                </p>

                <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                  {userProfile && (
                    <button
                      type="button"
                      disabled={uploadingDocId !== null}
                      onClick={() => {
                        setCameraTargetDoc(selectedDoc);
                        setCameraModalOpen(true);
                      }}
                      className={`inline-flex items-center gap-2 px-4 min-h-[44px] rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-50 ${
                        selectedDocProfile === 'foto_sermig'
                          ? 'text-white'
                          : 'border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#162238]'
                      }`}
                      style={selectedDocProfile === 'foto_sermig' ? { backgroundColor: 'var(--color-primary)' } : undefined}
                    >
                      <Camera
                        className={`w-4 h-4 ${selectedDocProfile === 'foto_sermig' ? 'text-[#E5C76B]' : 'text-[#8C6D14] dark:text-[#E5C76B]'}`}
                        aria-hidden="true"
                      />
                      {selectedDocProfile === 'foto_sermig'
                        ? 'Tirar Foto Padrão SERMIG'
                        : 'Escanear no Padrão SERMIG'}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={uploadingDocId !== null}
                    onClick={() => dropInputRef.current?.click()}
                    className={`inline-flex items-center gap-2 px-4 min-h-[44px] rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-50 ${
                      selectedDocProfile === 'foto_sermig'
                        ? 'border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#162238]'
                        : 'text-white'
                    }`}
                    style={selectedDocProfile !== 'foto_sermig' ? { backgroundColor: 'var(--color-primary)' } : undefined}
                  >
                    <Upload className="w-4 h-4" aria-hidden="true" />
                    {uploadingDocId === selectedDoc.id
                      ? `Enviando... ${uploadProgress}%`
                      : selectedDoc.arquivoUrl
                        ? 'Substituir arquivo enviado'
                        : selectedDocProfile === 'foto_sermig'
                          ? 'Escolher foto da galeria'
                          : 'Escolher arquivo para envio'}
                  </button>
                  <input
                    id="portal-upload-file-input"
                    ref={dropInputRef}
                    type="file"
                    accept={selectedDocProfile === 'foto_sermig' ? '.jpg,.jpeg,.png,.webp' : '.pdf,.jpg,.jpeg,.png,.webp'}
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file && selectedDoc) {
                        stageSelectedFile(file);
                      }
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    disabled={uploadingDocId !== null}
                    data-testid="portal-upload-mobile-camera-btn"
                    onClick={() => mobileCameraInputRef.current?.click()}
                    className="md:hidden inline-flex items-center gap-2 px-4 min-h-[44px] rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#162238] whitespace-nowrap shrink-0 disabled:opacity-50"
                  >
                    <Camera className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA]" aria-hidden="true" />
                    Câmera do celular
                  </button>
                  <input
                    ref={mobileCameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file && selectedDoc) {
                        stageSelectedFile(file);
                      }
                      e.target.value = '';
                    }}
                  />
                </div>

                {/* Pré-validação e Padronização Automática SERMIG antes do Envio */}
                {stagedFile && (standardizingStaged || stagedPreValidation) && (
                  <div
                    role="region"
                    aria-label="Pré-validação inteligente do documento antes do envio"
                    className={`mt-4 rounded-xl border p-4 text-left space-y-3 ${
                      standardizingStaged
                        ? 'border-slate-300 dark:border-[#2C3F5E] bg-slate-50/70 dark:bg-[#0B1424]'
                        : stagedPreValidation?.severity === 'blocker'
                          ? 'border-red-300 dark:border-red-800/70 bg-red-50/70 dark:bg-red-950/35'
                          : stagedPreValidation?.severity === 'warning'
                            ? 'border-amber-300 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/30'
                            : 'border-emerald-300 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/30'
                    }`}
                  >
                    {standardizingStaged ? (
                      <div className="flex items-center gap-2.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                        <Loader2 className="w-4 h-4 animate-spin text-[#0F3D91] dark:text-[#60A5FA]" />
                        <span>
                          {selectedDocProfile === 'foto_sermig'
                            ? 'Removendo fundo por IA e aplicando fundo branco puro (#FFFFFF) 600×750 padrão SERMIG...'
                            : 'Padronizando documento e convertendo para PDF A4 colorido SERMIG...'}
                        </span>
                      </div>
                    ) : stagedPreValidation && effectiveStagedFile ? (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#0B1F33] dark:text-slate-100 truncate">
                              Padronização SERMIG: {effectiveStagedFile.name}
                            </p>
                            <p className="text-[11px] text-slate-600 dark:text-slate-300">
                              {stagedStandardized?.wasTransformed
                                ? stagedStandardized.profile === 'foto_sermig'
                                  ? stagedStandardized.backgroundRemovalMode === 'studio_ai'
                                    ? 'Fundo removido com IA de Estúdio (alta precisão) e foto padronizada em 600×750 px (4:5 JPG, #FFFFFF).'
                                    : stagedStandardized.backgroundRemovalMode === 'ai_person_cutout'
                                      ? 'Fundo removido automaticamente por IA e foto padronizada em 600×750 px (4:5 JPG, #FFFFFF).'
                                      : stagedStandardized.backgroundRemovalMode === 'original'
                                        ? 'Foto enquadrada em 600×750 px (4:5 JPG) mantendo o fundo original.'
                                        : 'Ajuste de fundo claro aplicado em 600×750 px (4:5 JPG). Revise a prévia ou use a câmera com fundo neutro.'
                                  : 'Imagem convertida automaticamente para PDF A4 colorido padrão SERMIG.'
                                : stagedPreValidation.canUpload
                                  ? stagedPreValidation.severity === 'warning'
                                    ? 'Arquivo apto com observações — revise antes de confirmar o envio.'
                                    : 'Aprovado em todas as checagens automáticas. Pronto para enviar.'
                                  : 'Envio bloqueado para evitar reprovação no SERMIG — corrija o(s) item(ns) em vermelho.'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setStagedFile(null)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                            aria-label="Cancelar arquivo selecionado"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        {/* Prévia visual da padronização + controles rápidos */}
                        {stagedStandardized?.wasTransformed && stagedStandardized.previewDataUrl && (
                          <div className="flex flex-col sm:flex-row items-start gap-4 p-3.5 rounded-lg bg-white/85 dark:bg-[#0D1422]/85 border border-slate-200 dark:border-[#1E2E47]">
                            {stagedStandardized.profile === 'foto_sermig' ? (
                              <div className="shrink-0 space-y-1.5">
                                <div className="p-1.5 rounded-lg bg-[#071422] border border-slate-300 dark:border-[#2C3F5E] shadow-sm">
                                  <img
                                    src={
                                      stagedShowOriginal && stagedOriginalUrl
                                        ? stagedOriginalUrl
                                        : stagedStandardized.previewDataUrl
                                    }
                                    alt={
                                      stagedShowOriginal
                                        ? 'Foto original enviada pelo cliente'
                                        : 'Prévia da fotografia padronizada com fundo branco SERMIG'
                                    }
                                    data-sermig-preview={stagedShowOriginal ? 'original' : 'standardized'}
                                    data-bg-mode={stagedStandardized.backgroundRemovalMode || 'original'}
                                    className="w-36 h-[180px] object-cover rounded bg-white"
                                  />
                                </div>
                                {stagedOriginalUrl && (
                                  <button
                                    type="button"
                                    onClick={() => setStagedShowOriginal((v) => !v)}
                                    className="w-full px-2 py-1 rounded border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#111C30] text-[11px] font-semibold text-[#0B1F33] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238] transition-colors"
                                  >
                                    {stagedShowOriginal ? 'Ver Fundo Branco (#FFFFFF)' : 'Comparar Original'}
                                  </button>
                                )}
                              </div>
                            ) : (
                              <img
                                src={stagedStandardized.previewDataUrl}
                                alt="Prévia padronizada no formato SERMIG"
                                className="w-24 h-32 object-contain rounded border border-slate-300 dark:border-[#2C3F5E] bg-white p-1 shrink-0"
                              />
                            )}
                            <div className="flex-1 min-w-0 space-y-2.5 text-xs">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="font-semibold text-[#0B1F33] dark:text-slate-100">
                                  {stagedStandardized.profile === 'foto_sermig'
                                    ? 'Prévia Foto SERMIG (600×750 px · JPG)'
                                    : 'Prévia PDF A4 SERMIG (colorido e legível)'}
                                </p>
                                {stagedStandardized.profile === 'foto_sermig' && (
                                  <span
                                    data-bg-mode={stagedStandardized.backgroundRemovalMode || 'original'}
                                    className="text-[11px] font-mono font-semibold text-emerald-700 dark:text-emerald-400"
                                  >
                                    {stagedStandardized.backgroundRemovalMode === 'studio_ai'
                                      ? 'IA Estúdio · #FFFFFF'
                                      : stagedStandardized.backgroundRemovalMode === 'ai_person_cutout'
                                        ? 'IA Local · #FFFFFF'
                                        : stagedStandardized.backgroundRemovalMode === 'original'
                                          ? 'Fundo Original'
                                          : 'Ajuste de Fundo'}
                                    {typeof stagedStandardized.borderWhitenessPct === 'number'
                                      ? ` (${stagedStandardized.borderWhitenessPct}%)`
                                      : ''}
                                  </span>
                                )}
                              </div>
                              {stagedStandardized.profile === 'foto_sermig' ? (
                                <div className="space-y-2.5">
                                  <div className="flex flex-wrap items-center gap-3">
                                    <button
                                      type="button"
                                      aria-pressed={stagedWhitenBg}
                                      onClick={() => {
                                        setStagedShowOriginal(false);
                                        setStagedWhitenBg((v) => !v);
                                      }}
                                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold ${
                                        stagedWhitenBg
                                          ? 'bg-[#0B1F33] dark:bg-[#C8A236] text-white dark:text-[#0B1523] border-[#0B1F33] dark:border-[#C8A236]'
                                          : 'bg-white dark:bg-[#111C30] text-slate-700 dark:text-slate-200 border-slate-300 dark:border-[#2C3F5E]'
                                      }`}
                                    >
                                      <Sparkles className="w-3 h-3" />
                                      {stagedWhitenBg ? 'Remover Fundo (#FFFFFF): Ativo' : 'Ativar Remoção de Fundo'}
                                    </button>
                                    {stagedWhitenBg && (
                                      <label className="inline-flex items-center gap-2 text-[11px] text-slate-700 dark:text-slate-300">
                                        <span>Fundo branco:</span>
                                        <input
                                          type="range"
                                          min={50}
                                          max={100}
                                          step={5}
                                          value={stagedWhitenStrength}
                                          onChange={(e) => {
                                            setStagedShowOriginal(false);
                                            setStagedWhitenStrength(Number(e.target.value));
                                          }}
                                          className="w-24 accent-[#0F3D91] dark:accent-[#C8A236]"
                                        />
                                        <span className="font-mono tabular-nums">{stagedWhitenStrength}%</span>
                                      </label>
                                    )}
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 border-t border-slate-100 dark:border-[#1E2E47]">
                                    <label className="space-y-1 text-[11px] text-slate-700 dark:text-slate-300">
                                      <span className="flex justify-between font-medium">
                                        <span>Zoom no rosto/ombros</span>
                                        <span className="font-mono tabular-nums">{stagedZoom.toFixed(2)}×</span>
                                      </span>
                                      <input
                                        type="range"
                                        min={1}
                                        max={1.8}
                                        step={0.05}
                                        value={stagedZoom}
                                        onChange={(e) => {
                                          setStagedShowOriginal(false);
                                          setStagedZoom(Number(e.target.value));
                                        }}
                                        className="w-full accent-[#0F3D91] dark:accent-[#C8A236]"
                                      />
                                    </label>
                                    <label className="space-y-1 text-[11px] text-slate-700 dark:text-slate-300">
                                      <span className="flex justify-between font-medium">
                                        <span>Altura do rosto</span>
                                        <span className="font-mono tabular-nums">
                                          {stagedOffsetY === 0 ? 'Centro' : `${stagedOffsetY > 0 ? '+' : ''}${Math.round(stagedOffsetY * 100)}%`}
                                        </span>
                                      </span>
                                      <input
                                        type="range"
                                        min={-0.5}
                                        max={0.5}
                                        step={0.05}
                                        value={stagedOffsetY}
                                        onChange={(e) => {
                                          setStagedShowOriginal(false);
                                          setStagedOffsetY(Number(e.target.value));
                                        }}
                                        className="w-full accent-[#0F3D91] dark:accent-[#C8A236]"
                                      />
                                    </label>
                                  </div>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  aria-pressed={stagedEnhanceDoc}
                                  onClick={() => setStagedEnhanceDoc((v) => !v)}
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold ${
                                    stagedEnhanceDoc
                                      ? 'bg-[#0B1F33] dark:bg-[#C8A236] text-white dark:text-[#0B1523] border-[#0B1F33] dark:border-[#C8A236]'
                                      : 'bg-white dark:bg-[#111C30] text-slate-700 dark:text-slate-200 border-slate-300 dark:border-[#2C3F5E]'
                                  }`}
                                >
                                  <Sparkles className="w-3 h-3" />
                                  {stagedEnhanceDoc ? 'Limpeza de Papel & Nitidez: Ativa' : 'Aplicar Nitidez Papel'}
                                </button>
                              )}
                            </div>
                          </div>
                        )}

                        <ul className="space-y-1.5">
                          {(stagedStandardized?.wasTransformed
                            ? [
                                ...stagedStandardized.compliance.checks,
                                ...stagedPreValidation.checks.filter((c) => c.id === 'validity'),
                              ]
                            : stagedPreValidation.checks
                          ).map((item) => (
                            <li key={item.id} className="flex items-start gap-2 text-xs">
                              {item.status === 'ok' ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                              ) : item.status === 'warning' ? (
                                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                              ) : (
                                <XCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                              )}
                              <div>
                                <span className="font-semibold text-[#0B1F33] dark:text-slate-100">{item.label}: </span>
                                <span className="text-slate-700 dark:text-slate-300">{item.detail}</span>
                              </div>
                            </li>
                          ))}
                        </ul>

                        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setStagedFile(null)}
                            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238]"
                          >
                            Trocar arquivo
                          </button>
                          <button
                            type="button"
                            disabled={!stagedPreValidation.canUpload || uploadingDocId !== null}
                            onClick={() => {
                              if (effectiveStagedFile && selectedDoc) {
                                void executeSecureUpload(
                                  selectedDoc,
                                  effectiveStagedFile,
                                  issueDate,
                                  Boolean(stagedStandardized?.wasTransformed),
                                );
                              }
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F3D91] dark:bg-[#3B82F6] text-white text-xs font-semibold hover:opacity-95 disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <Upload className="w-3.5 h-3.5" />
                            {stagedStandardized?.wasTransformed
                              ? stagedStandardized.profile === 'foto_sermig'
                                ? 'Confirmar e enviar Foto SERMIG (JPG)'
                                : 'Confirmar e enviar PDF A4 SERMIG'
                              : 'Confirmar e enviar ao cofre'}
                          </button>
                        </div>
                      </>
                    ) : null}
                  </div>
                )}

                {/* Barra de progresso ao vivo */}
                {uploadingDocId !== null && (
                  <div className="mt-4 max-w-md mx-auto space-y-1.5" role="status" aria-live="polite">
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                      <span>Enviando arquivo e gravando metadados de revisão...</span>
                      <span className="tabular-nums">{uploadProgress}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 dark:bg-[#1E2E47] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-200"
                        style={{
                          width: `${Math.max(5, uploadProgress)}%`,
                          backgroundColor: 'var(--color-primary)',
                        }}
                      />
                    </div>
                  </div>
                )}

                {/* Prévia dos metadados automáticos aplicados ao envio */}
                {previewAutoTags.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-[#1E2E47] text-left flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200">
                      <Tag className="w-3 h-3 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                      Etiquetas automáticas para revisão interna:
                    </span>
                    <span>
                      {previewAutoTags.map((tag) => formatReviewTagLabel(tag)).join(' · ')}
                    </span>
                  </div>
                )}
              </div>
            )}

            {uploadFeedback && (
              <div
                role={uploadFeedback.type === 'error' ? 'alert' : 'status'}
                className={`rounded-lg border px-4 py-3 text-xs flex items-start gap-2 ${
                  uploadFeedback.type === 'success'
                    ? 'border-emerald-300 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-300'
                    : 'border-red-300 dark:border-red-800/60 bg-red-50 dark:bg-red-950/40 text-red-950 dark:text-red-300'
                }`}
              >
                {uploadFeedback.type === 'success' ? (
                  <FileCheck2 className="w-4 h-4 text-emerald-700 dark:text-emerald-300 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-red-700 dark:text-red-300 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <span className="leading-relaxed">{uploadFeedback.text}</span>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Lista estruturada do checklist com busca, filtro e envio direto por linha */}
      <section className="bg-white dark:bg-[#0D1422] border border-[#E5DFD2] dark:border-[#1E2E47] rounded-2xl p-5 sm:p-6 space-y-4 shadow-[0_2px_10px_rgba(11,31,51,0.03)]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#0B1F33] dark:text-slate-100">Relação Priorizada de Documentos</h3>
            <p className="text-xs text-[#4A5A6D] dark:text-slate-300">
              Siga a ordem sugerida para preservar documentos com validade curta (ex.: Antecedentes de 60 dias).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 no-print">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Filtrar documento..."
                aria-label="Filtrar documentos"
                className="pl-8 pr-3 min-h-[40px] rounded-lg border border-[#DDD6C7] dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs text-[#0B1F33] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
              />
            </div>
            {(
              [
                { key: 'todos', label: `Todos (${summaryCounts.total})` },
                { key: 'pendentes', label: `Pendentes (${summaryCounts.pending})` },
                { key: 'em_analise', label: `Em análise (${summaryCounts.inReview})` },
                { key: 'aprovados', label: `Aprovados (${summaryCounts.approved})` },
              ] as { key: DocFilterKey; label: string }[]
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setStatusFilter(opt.key)}
                className={`px-3 min-h-[40px] rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 tabular-nums transition-colors ${
                  statusFilter === opt.key
                    ? 'bg-[#0B1F33] text-white border-[#0B1F33]'
                    : 'bg-white dark:bg-[#0D1422] text-[#0B1F33] dark:text-slate-100 border-[#DDD6C7] dark:border-[#2C3F5E] hover:bg-[#FAF9F6] dark:hover:bg-[#162238]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {sortedDocs.length === 0 ? (
          <p className="text-sm text-slate-600 dark:text-slate-300 py-8 text-center">
            Nenhum item documental gerado ainda para este processo.
          </p>
        ) : filteredDocs.length === 0 ? (
          <p className="text-sm text-slate-600 dark:text-slate-300 py-8 text-center">
            Nenhum documento encontrado para o filtro aplicado.
          </p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-[#1E2E47]">
            {filteredDocs.map((d) => {
              const statusMeta = getDocStatusMeta(d.status);
              const StatusIcon = statusMeta.icon;
              const expEval = evalByDocId.get(d.id);
              const isExpiring = Boolean(expEval?.isExpiringUnder30Days);
              const isCritical = expEval?.severity === 'vencido' || expEval?.severity === 'critico';
              const suggestedName = formatStandardDocFilename(d.pessoa, d.nomeDocumento, d.dataEmissao, 'pdf');
              const isUploadingThis = uploadingDocId === d.id;

              const isImgDoc = Boolean(d.arquivoUrl && isImageCaseDoc(d));

              return (
                <div key={d.id} className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    {isImgDoc && d.arquivoUrl && (
                      <button
                        type="button"
                        onClick={() => setPreviewDoc(d)}
                        title={`Visualizar ${d.nomeDocumento}`}
                        className="w-20 h-16 sm:w-24 sm:h-20 rounded-lg overflow-hidden border border-slate-200 dark:border-[#1E2E47] bg-slate-900 shrink-0 group relative focus:outline-none focus:ring-2 focus:ring-[#C8A236]"
                      >
                        <img
                          src={d.arquivoUrl}
                          alt={d.nomeDocumento}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        />
                        <span className="absolute inset-0 bg-slate-950/0 group-hover:bg-slate-950/35 transition-colors flex items-center justify-center">
                          <Eye className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                        </span>
                      </button>
                    )}
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        Ordem #{d.ordemEmissao} · {d.pessoa} · {d.categoriaDoc}
                        {d.obrigatorio ? ' · Obrigatório' : ' · Opcional'}
                        {d.prazoSugeridoEmissao ? ` · Emitir até ${formatDateBR(d.prazoSugeridoEmissao)}` : ''}
                      </p>
                      <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{d.nomeDocumento}</p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                      <span className={`inline-flex items-center gap-1.5 font-semibold ${statusMeta.colorClass}`}>
                        <StatusIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{statusMeta.label}</span>
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                        Etapa: {d.etapaEsteira} · Versão {d.versao}
                      </span>
                      {d.arquivoTamanhoBytes && (
                        <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                          {formatFileSizeBytes(d.arquivoTamanhoBytes)}
                        </span>
                      )}
                      {d.enviadoEm && (
                        <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                          Enviado em {formatDateTimeBR(d.enviadoEm)}
                        </span>
                      )}
                    </div>

                    {isExpiring && expEval && (
                      <p
                        className="inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums"
                        style={{ color: isCritical ? '#DC2626' : '#D97706' }}
                      >
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {expEval.statusLabel}
                          {expEval.dataValidadeEfetiva ? ` (${expEval.dataValidadeBR})` : ''}
                        </span>
                      </p>
                    )}

                    {d.metadataTags && d.metadataTags.length > 0 && (
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1.5 flex-wrap">
                        <Tag className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
                        <span>
                          {d.metadataTags.map((t) => formatReviewTagLabel(t)).join(' · ')}
                        </span>
                      </p>
                    )}

                    <p className="text-[11px] text-slate-400 truncate">
                      {d.arquivoNome ? `Arquivo enviado: ${d.arquivoNome}` : `Nome sugerido: ${suggestedName}`}
                    </p>

                    {d.motivoReprovacao && (
                      <p className="text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-lg px-3 py-1.5">
                        Motivo da pendência: {d.motivoReprovacao}
                      </p>
                    )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
                    {d.arquivoUrl && (
                      <button
                        type="button"
                        onClick={() => setPreviewDoc(d)}
                        className="inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238] whitespace-nowrap shrink-0"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#0B1F33] dark:text-slate-100" aria-hidden="true" />
                        Ver enviado
                      </button>
                    )}
                    {userProfile && (
                      <button
                        type="button"
                        disabled={uploadingDocId !== null}
                        onClick={() => {
                          setSelectedDocId(d.id);
                          setCameraTargetDoc(d);
                          setCameraModalOpen(true);
                        }}
                        title={
                          detectSermigDocumentProfile(d) === 'foto_sermig'
                            ? 'Tirar fotografia no padrão SERMIG (fundo branco 4:5 JPG)'
                            : 'Escanear documento com a câmera e converter para PDF A4 padrão SERMIG'
                        }
                        className="inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#162238] whitespace-nowrap shrink-0 disabled:opacity-50"
                      >
                        <Camera className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C76B]" aria-hidden="true" />
                        {detectSermigDocumentProfile(d) === 'foto_sermig' ? 'Foto SERMIG' : 'Câmera'}
                      </button>
                    )}
                    <label className="inline-flex items-center gap-1.5 px-3.5 min-h-[44px] rounded-lg text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0" style={{ backgroundColor: 'var(--color-primary)' }}>
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      {isUploadingThis
                        ? `Enviando ${uploadProgress}%`
                        : d.arquivoUrl
                          ? 'Enviar nova versão'
                          : 'Enviar arquivo'}
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,.webp"
                        className="hidden"
                        disabled={uploadingDocId !== null}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            setSelectedDocId(d.id);
                            if (detectSermigDocumentProfile(d) === 'foto_sermig') {
                              // Sempre mostra a prévia com remoção de fundo de estúdio (#FFFFFF) antes de enviar
                              setUploadFeedback(null);
                              setStagedFile(file);
                              window.setTimeout(() => {
                                uploadZoneRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                              }, 60);
                            } else {
                              void executeSecureUpload(d, file);
                            }
                          }
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {previewDoc && previewDoc.arquivoUrl && (
        <div
          className="fixed inset-0 z-50 bg-[#071422]/85 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewDoc(null)}
        >
          <div
            className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-[#0B1F33] text-white flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#E5C76B]">
                  {previewDoc.pessoa} · {previewDoc.categoriaDoc} · v{previewDoc.versao}
                </p>
                <h4 className="font-display text-base font-bold text-white truncate mt-0.5">
                  {previewDoc.nomeDocumento}
                </h4>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    triggerDocumentDownload(
                      previewDoc.arquivoUrl!,
                      inferDownloadFilename(
                        previewDoc,
                        formatStandardDocFilename(
                          previewDoc.pessoa,
                          previewDoc.nomeDocumento,
                          previewDoc.dataEmissao,
                          isPreviewableImageDoc(previewDoc) ? 'jpg' : 'pdf',
                        ),
                      ),
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C8A236] hover:bg-[#B89228] text-xs font-bold text-[#0B1523] whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Baixar arquivo
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  aria-label="Fechar visualização"
                  className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 dark:hover:bg-[#162238] hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-4 sm:p-6 bg-[#071422] flex-1 overflow-auto flex items-center justify-center min-h-[300px]">
              {isPreviewableImageDoc(previewDoc) ? (
                <img
                  src={previewDoc.arquivoUrl}
                  alt={previewDoc.nomeDocumento}
                  className="max-h-[66vh] w-auto object-contain rounded-lg border border-white/15 shadow-xl bg-white"
                />
              ) : resolvedPreviewDocUrl ? (
                <iframe
                  src={resolvedPreviewDocUrl}
                  title={previewDoc.nomeDocumento}
                  className="w-full h-[66vh] rounded-lg bg-white dark:bg-[#0D1422] border border-white/15"
                />
              ) : null}
            </div>
            <div className="px-5 py-3 bg-[#FAF9F6] dark:bg-[#111C30] border-t border-slate-200 dark:border-[#1E2E47] flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300 font-mono">
              <span className="truncate">{previewDoc.arquivoNome || previewDoc.nomeDocumento}</span>
              <span className="tabular-nums">
                {previewDoc.arquivoTamanhoBytes ? `${formatFileSizeBytes(previewDoc.arquivoTamanhoBytes)} · ` : ''}
                {previewDoc.enviadoEm ? `Enviado em ${formatDateTimeBR(previewDoc.enviadoEm)}` : `Status: ${previewDoc.status}`}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Modal Guia Imprimível para Cartório & Tradutor (Despachante) */}
      {cartorioGuideOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#071422]/80 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cartorio-guide-title"
          onClick={() => setCartorioGuideOpen(false)}
        >
          <div
            className="bg-white dark:bg-[#0D1422] border border-[#E5DFD2] dark:border-[#1E2E47] rounded-2xl max-w-3xl w-full my-6 overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-[#0B1F33] text-white flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#E5C76B]">
                  Checklist de Despachante · Ordem Oficial de Emissão
                </p>
                <h3 id="cartorio-guide-title" className="text-base font-bold truncate mt-0.5">
                  Guia para Cartório, Apostila de Haia &amp; Tradutor
                </h3>
                <p className="text-xs text-slate-300 mt-0.5 truncate">
                  {client?.nomeCompleto || 'Titular'}
                  {activeCase?.titulo ? ` · ${activeCase.titulo}` : ''} · Emitido em {formatDateBR(new Date())}
                </p>
              </div>
              <div className="flex items-center gap-2 no-print shrink-0">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#C8A236] hover:bg-[#B89228] text-xs font-bold text-[#0B1523] whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                  Imprimir Guia
                </button>
                <button
                  type="button"
                  onClick={() => setCartorioGuideOpen(false)}
                  aria-label="Fechar guia de cartório"
                  className="p-2 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              {/* Resumo tipográfico sem pílulas */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#4A5A6D] dark:text-slate-300 pb-4 border-b border-[#ECE6DA] dark:border-[#1E2E47]">
                <span className="font-mono font-semibold text-[#0B1F33] dark:text-slate-100 tabular-nums">
                  {cartorioGuide.items.length} documento(s) pendente(s)
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {cartorioGuide.apostilaCount} exigem Apostila de Haia
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {cartorioGuide.traducaoCount} exigem Tradução Juramentada
                </span>
                {cartorioGuide.shortValidityCount > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-amber-700 dark:text-amber-300 font-mono tabular-nums">
                      {cartorioGuide.shortValidityCount} com regra crítica de 60 dias
                    </span>
                  </>
                )}
              </div>

              {cartorioGuide.items.length === 0 ? (
                <div className="py-8 text-center space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-[#146B43] dark:text-emerald-400 mx-auto" aria-hidden="true" />
                  <p className="text-sm font-bold text-[#0B1F33] dark:text-slate-100">
                    Todos os documentos do checklist já estão aprovados!
                  </p>
                  <p className="text-xs text-[#4A5A6D] dark:text-slate-400">
                    Não há nenhuma pendência de cartório, apostilamento ou tradução neste momento.
                  </p>
                </div>
              ) : (
                <ol className="divide-y divide-[#ECE6DA] dark:divide-[#1E2E47]">
                  {cartorioGuide.items.map((item, idx) => (
                    <li key={item.id} className="py-3.5 first:pt-0 last:pb-0 flex items-start gap-3">
                      <span className="w-7 h-7 rounded-lg border border-[#DDD6C7] dark:border-[#2C3F5E] bg-[#FAF9F6] dark:bg-[#111C30] flex items-center justify-center text-xs font-bold font-mono text-[#0B1F33] dark:text-slate-100 shrink-0 tabular-nums mt-0.5">
                        {item.ordem || idx + 1}
                      </span>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="text-sm font-bold text-[#0B1F33] dark:text-slate-100">
                            {item.nomeDocumento}
                          </p>
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            {item.pessoa} · Status: {item.status}
                          </span>
                        </div>
                        <p className="text-xs text-[#4A5A6D] dark:text-slate-300 leading-relaxed">
                          {item.instruction}
                        </p>
                        <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          {item.precisaApostila ? 'Apostila de Haia: Obrigatória' : 'Apostila de Haia: Não exigida'}
                          {' · '}
                          {item.precisaTraducao ? 'Tradução Juramentada: Obrigatória' : 'Tradução: Não exigida'}
                          {item.validadeDias > 0 ? ` · Validade: ${item.validadeDias} dias` : ''}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              )}

              {pendingExtraCartorioItems.length > 0 && (
                <div className="pt-4 border-t border-[#ECE6DA] dark:border-[#1E2E47] space-y-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8C6D14] dark:text-[#E5C76B]">
                      Diplomas, Certificados &amp; Outros Documentos ({pendingExtraCartorioItems.length})
                    </p>
                    <p className="text-xs text-[#4A5A6D] dark:text-slate-300 mt-0.5 leading-relaxed">
                      {extraLegalizationPlan.resumoLegalTraducao}
                    </p>
                  </div>
                  <ul className="divide-y divide-[#ECE6DA] dark:divide-[#1E2E47]">
                    {pendingExtraCartorioItems.map(({ item, raw }) => (
                      <li key={item.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="text-sm font-bold text-[#0B1F33] dark:text-slate-100">
                            {raw?.pessoa ? `[${raw.pessoa}] ` : ''}
                            {item.nome}
                          </p>
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            Preparo: {raw ? EXTRA_DOC_STATUS_LABELS[raw.statusPreparo] : 'Planejado'}
                          </span>
                        </div>
                        <p className="text-[11px] font-medium text-[#0B1F33] dark:text-slate-200">
                          {item.apostilaLabel} · {item.traducaoLabel}
                          {item.validadeResumo ? ` · Validade: ${item.validadeResumo}` : ''}
                        </p>
                        <p className="text-[11px] text-[#4A5A6D] dark:text-slate-400 leading-relaxed">
                          {item.orgaoEmissor} · Base legal: {item.fundamentoLegal}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="pt-3 border-t border-[#ECE6DA] dark:border-[#1E2E47] text-[11px] text-[#4A5A6D] dark:text-slate-400 leading-relaxed">
                Dica de ouro: apresente esta folha ao cartório para solicitar todas as Apostilas de Haia (Res. CNJ 228/2016) de uma única vez. Na rota Mercosul (Decreto Nº 5.852/2006), documentos civis/administrativos em português para o SERMIG dispensam tradução, mas diplomas (revalidação) e conselhos profissionais exigem tradução oficial. Só emita Antecedentes da PF (validade 60 dias) após o sinal verde da consultoria.
              </div>
            </div>
          </div>
        </div>
      )}

      {userProfile && (
        <CameraDocumentScannerModal
          open={cameraModalOpen}
          onClose={() => {
            setCameraModalOpen(false);
            setCameraTargetDoc(null);
          }}
          userProfile={userProfile}
          initialMode="camera"
          caseDocumentTargetName={cameraTargetDoc?.nomeDocumento}
          caseDocumentTargetCategory={cameraTargetDoc?.categoriaDoc}
          caseDocumentTargetPerson={cameraTargetDoc?.pessoa}
          caseDocumentTargetDateIso={issueDate || cameraTargetDoc?.dataEmissao}
          onSaved={async (savedDoc, scannedFile, alsoAttachToCase) => {
            const targetDoc = cameraTargetDoc;
            setCameraModalOpen(false);
            setCameraTargetDoc(null);
            if (alsoAttachToCase && scannedFile && targetDoc) {
              await executeSecureUpload(targetDoc, scannedFile, issueDate, true);
            } else {
              setUploadFeedback({
                type: 'success',
                text: `Documento "${savedDoc.title}" padronizado no formato SERMIG e salvo diretamente no seu perfil no Firestore.`,
              });
            }
          }}
        />
      )}
    </div>
  );
};
