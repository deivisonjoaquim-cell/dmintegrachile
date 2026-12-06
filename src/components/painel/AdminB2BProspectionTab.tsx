import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  FileText,
  Globe,
  History,
  Loader2,
  Mail,
  Paperclip,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  SkipForward,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import {
  deleteB2BProspect,
  fetchB2BProspects,
  fetchB2BServerStatus,
  generateB2BDraftViaGemini,
  removePinnedB2BPdf,
  saveB2BProspect,
  searchB2BLeadsViaGemini,
  sendB2BEmailViaServer,
  uploadPinnedB2BPdf,
  type B2BEngineStatus,
  type B2BGroundingSource,
  type B2BMailStatus,
} from '../../services/b2bProspectionClient';
import { makeId, syncPartnerAndPublic } from '../../services/firestoreService';
import type {
  B2BProspect,
  B2BProspectStatus,
  B2BProspectionAttachmentConfig,
  Partner,
  UserProfile,
  UserRole,
} from '../../types/domain';
import {
  buildPartnerFromB2BProspect,
  buildProspectDocumentId,
  buildStandardSpanishB2BEmail,
  CHILE_NICHE_PRESETS,
  CHILE_REGION_PRESETS,
  computeB2BQueueCounts,
  ensureMandatoryB2BSignature,
  isRealBusinessEmail,
  normalizeProspectEmail,
} from '../../utils/b2bProspection';

interface AdminB2BProspectionTabProps {
  role: UserRole;
  userProfile: UserProfile;
  partners: Partner[];
  onRefresh: () => Promise<void>;
  onRefreshPublic: () => Promise<void>;
  onOpenPartners?: () => void;
}

type B2BViewTab = 'fila' | 'historico';

const STATUS_BADGE_STYLES: Record<B2BProspectStatus, string> = {
  Pendente:
    'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60',
  'Rascunho Pronto':
    'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800/60',
  Enviado:
    'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60',
  Pulado:
    'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800/70 dark:text-slate-300 dark:border-slate-700',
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
  const val = (raw || '').trim();
  if (!val) return null;
  if (/^https?:\/\//i.test(val)) return val;
  if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(val)) return `https://${val}`;
  return null;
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
  const pdfInputRef = useRef<HTMLInputElement | null>(null);

  // Search form state
  const [regiao, setRegiao] = useState<string>(CHILE_REGION_PRESETS[0]);
  const [nicho, setNicho] = useState<string>(CHILE_NICHE_PRESETS[0]);
  const [quantidade, setQuantidade] = useState<number>(5);
  const [searching, setSearching] = useState(false);
  const [lastSearchSummary, setLastSearchSummary] = useState<{
    added: number;
    discardedDuplicates: number;
    discardedInvalid: number;
    sources: B2BGroundingSource[];
    providerLabel?: string;
    fallbackNotice?: string;
  } | null>(null);
  const [showSources, setShowSources] = useState(false);

  // Manual lead drawer
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualDraft, setManualDraft] = useState({
    empresa: '',
    responsavel: '',
    email: '',
    regiao: CHILE_REGION_PRESETS[0],
    nicho: CHILE_NICHE_PRESETS[0],
    siteOuRede: '',
  });
  const [savingManual, setSavingManual] = useState(false);

  // Queue & Review Studio state
  const [queueFilter, setQueueFilter] = useState<'Todos' | B2BProspectStatus>('Todos');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draftTo, setDraftTo] = useState('');
  const [draftCc, setDraftCc] = useState('');
  const [draftSubject, setDraftSubject] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const [attachPdfEnabled, setAttachPdfEnabled] = useState(true);
  const [generatingDraft, setGeneratingDraft] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [convertingId, setConvertingId] = useState<string | null>(null);

  // History filters
  const [historyQuery, setHistoryQuery] = useState('');
  const [historyStatus, setHistoryStatus] = useState<'Todos' | B2BProspectStatus>('Todos');
  const [historyRegion, setHistoryRegion] = useState('Todas');

  // Notifications
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadWorkspace = useCallback(async () => {
    setLoadingList(true);
    setErrorMsg(null);
    try {
      const [loadedProspects, statusRes] = await Promise.all([
        fetchB2BProspects(),
        fetchB2BServerStatus().catch(() => null),
      ]);
      setProspects(loadedProspects);
      if (statusRes) {
        setMailStatus(statusRes.mail);
        setEngineStatus(statusRes.engine || null);
        setPinnedAttachment(statusRes.pinnedAttachment);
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

  const counts = useMemo(() => computeB2BQueueCounts(prospects), [prospects]);

  const selectedProspect = useMemo(
    () => prospects.find((p) => p.id === selectedId) || null,
    [prospects, selectedId],
  );

  const queueFiltered = useMemo(() => {
    if (queueFilter === 'Todos') return prospects;
    return prospects.filter((p) => p.status === queueFilter);
  }, [prospects, queueFilter]);

  const availableRegions = useMemo(() => {
    const set = new Set<string>();
    for (const p of prospects) {
      if (p.regiao?.trim()) set.add(p.regiao.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [prospects]);

  const historyFiltered = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    return prospects.filter((p) => {
      if (historyStatus !== 'Todos' && p.status !== historyStatus) return false;
      if (historyRegion !== 'Todas' && p.regiao !== historyRegion) return false;
      if (!q) return true;
      return (
        p.empresa.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        p.regiao.toLowerCase().includes(q) ||
        p.nicho.toLowerCase().includes(q) ||
        (p.responsavel || '').toLowerCase().includes(q)
      );
    });
  }, [prospects, historyQuery, historyStatus, historyRegion]);

  // Populate editor when selecting a prospect; auto-generate Spanish draft if pending and empty
  const hydrateEditorForProspect = useCallback(
    async (prospect: B2BProspect, autoAiIfEmpty: boolean) => {
      setDraftTo(prospect.email);
      setDraftCc(prospect.cc || '');

      if (prospect.assuntoRascunho && prospect.corpoRascunho) {
        setDraftSubject(prospect.assuntoRascunho);
        setDraftBody(ensureMandatoryB2BSignature(prospect.corpoRascunho));
        return;
      }

      const fallback = buildStandardSpanishB2BEmail({
        empresa: prospect.empresa,
        responsavel: prospect.responsavel,
        regiao: prospect.regiao,
        nicho: prospect.nicho,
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
    [engineStatus],
  );

  const lastHydratedIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!selectedProspect) {
      lastHydratedIdRef.current = null;
      setDraftTo('');
      setDraftCc('');
      setDraftSubject('');
      setDraftBody('');
      return;
    }
    if (lastHydratedIdRef.current === selectedProspect.id) return;
    lastHydratedIdRef.current = selectedProspect.id;
    void hydrateEditorForProspect(selectedProspect, true);
  }, [selectedProspect, hydrateEditorForProspect]);

  const selectNextPending = useCallback(
    (list: B2BProspect[], excludeId?: string) => {
      const next = list.find(
        (item) =>
          item.id !== excludeId &&
          (item.status === 'Pendente' || item.status === 'Rascunho Pronto'),
      );
      if (next) {
        lastHydratedIdRef.current = null;
        setSelectedId(next.id);
      }
    },
    [],
  );

  // Smart Lead Search via Gemini + Google Search Grounding
  const handleSearchLeads = async (e: React.FormEvent) => {
    e.preventDefault();
    if (searching) return;
    setErrorMsg(null);
    setFeedback(null);
    setSearching(true);
    try {
      const existingEmails = prospects.map((p) => normalizeProspectEmail(p.email));
      const res = await searchB2BLeadsViaGemini({
        regiao,
        nicho,
        quantidade,
        existingEmails,
      });

      const created: B2BProspect[] = [];
      const now = new Date().toISOString();
      for (const candidate of res.leads) {
        const id = buildProspectDocumentId(candidate.email);
        const alreadyExists = prospects.some(
          (p) => p.id === id || normalizeProspectEmail(p.email) === candidate.email,
        );
        if (alreadyExists) continue;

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
          email: candidate.email,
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
      });

      setFeedback(
        created.length > 0
          ? `${created.length} empresa(s) real(is) verificada(s) adicionada(s) à fila de disparo${
              res.providerLabel ? ` (${res.providerLabel})` : ''
            }.`
          : 'Nenhuma nova empresa inédita com e-mail comercial verificado foi encontrada nesse lote. Tente ajustar a cidade ou nicho.',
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
        nicho: manualDraft.nicho.trim() || 'Corredora de Propiedades',
      });
      const saved = await saveB2BProspect({
        id: buildProspectDocumentId(cleanEmail),
        empresa: manualDraft.empresa.trim(),
        responsavel: manualDraft.responsavel.trim() || 'Equipo Directivo',
        regiao: manualDraft.regiao.trim() || 'Chile',
        nicho: manualDraft.nicho.trim() || 'Corredora de Propiedades',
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
      setFeedback(`PDF institucional "${cfg.filename}" fixado e pronto para anexo automático nos disparos.`);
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

  const handleRegenerateDraftAi = async () => {
    if (!selectedProspect || generatingDraft) return;
    setErrorMsg(null);
    setGeneratingDraft(true);
    try {
      const aiDraft = await generateB2BDraftViaGemini({
        empresa: selectedProspect.empresa,
        responsavel: selectedProspect.responsavel,
        regiao: selectedProspect.regiao,
        nicho: selectedProspect.nicho,
        siteOuRede: selectedProspect.siteOuRede,
      });
      const ensuredBody = ensureMandatoryB2BSignature(aiDraft.body);
      setDraftSubject(aiDraft.subject);
      setDraftBody(ensuredBody);
      const saved = await saveB2BProspect({
        ...selectedProspect,
        status: selectedProspect.status === 'Enviado' ? 'Enviado' : 'Rascunho Pronto',
        assuntoRascunho: aiDraft.subject,
        corpoRascunho: ensuredBody,
        cc: draftCc.trim() || undefined,
      });
      setProspects((prev) => prev.map((item) => (item.id === saved.id ? saved : item)));
      setFeedback(
        aiDraft.provider === 'template_es'
          ? 'Rascunho executivo em espanhol atualizado pelo motor gratuito com assinatura fixa.'
          : `Rascunho personalizado em espanhol atualizado (${aiDraft.model}).`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao gerar rascunho personalizado em espanhol.');
    } finally {
      setGeneratingDraft(false);
    }
  };

  const handleApplyStandardTemplate = () => {
    if (!selectedProspect) return;
    const tpl = buildStandardSpanishB2BEmail({
      empresa: selectedProspect.empresa,
      responsavel: selectedProspect.responsavel,
      regiao: selectedProspect.regiao,
      nicho: selectedProspect.nicho,
    });
    setDraftSubject(tpl.subject);
    setDraftBody(tpl.body);
    setFeedback('Modelo institucional padrão em espanhol aplicado com assinatura fixa.');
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
        status: selectedProspect.status === 'Enviado' ? 'Enviado' : 'Rascunho Pronto',
      });
      setProspects((prev) => prev.map((item) => (item.id === saved.id ? saved : item)));
      setFeedback('Rascunho salvo.');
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
      const result = await sendB2BEmailViaServer({
        to: targetEmail,
        cc: draftCc.trim() || undefined,
        subject: draftSubject.trim(),
        body: ensuredBody,
        attachPinnedPdf: Boolean(attachPdfEnabled && pinnedAttachment),
      });

      const saved = await saveB2BProspect({
        ...selectedProspect,
        email: targetEmail,
        cc: draftCc.trim() || undefined,
        assuntoRascunho: draftSubject.trim(),
        corpoRascunho: ensuredBody,
        status: 'Enviado',
        enviadoEm: result.sentAt,
        enviadoPor: userProfile.email || userProfile.nome || 'admin',
        transportUsado: result.transport,
        messageId: result.messageId,
        anexoNome: result.attachedFilename || undefined,
      });

      const updated = prospects.map((item) => (item.id === saved.id ? saved : item));
      setProspects(updated);
      setFeedback(
        `Proposta enviada para ${saved.empresa} (${saved.email})${
          result.attachedFilename ? ` com anexo ${result.attachedFilename}` : ''
        }. Avançando para o próximo contato.`,
      );
      selectNextPending(updated, saved.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao enviar proposta B2B.');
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
    try {
      await deleteB2BProspect(prospect.id);
      const remaining = prospects.filter((p) => p.id !== prospect.id);
      setProspects(remaining);
      if (selectedId === prospect.id) {
        lastHydratedIdRef.current = null;
        setSelectedId(remaining[0]?.id || null);
      }
      setFeedback(`Registro de "${prospect.empresa}" removido.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao remover registro.');
    }
  };

  if (role !== 'admin') {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-8 text-center text-sm text-slate-600 dark:text-slate-300">
        Acesso restrito a Administradores.
      </div>
    );
  }

  return (
    <div className="space-y-5" data-testid="b2b-prospection-workspace">
      {/* Executive Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Prospecção B2B
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-medium border border-[#C9A86A]/40 bg-[#C9A86A]/10 text-[#8C6D14] dark:text-[#E5C77B]">
              <ShieldCheck className="w-3.5 h-3.5" />
              Chile · Curadoria + Aprovação Humana
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Busque empresas reais no Chile (Gemini ou busca pública gratuita), revise propostas em espanhol uma a uma e envie com o PDF institucional anexado.
          </p>
        </div>

        {/* Sub-view Switcher */}
        <div className="flex items-center gap-1 p-1 rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] self-start lg:self-auto">
          <button
            type="button"
            data-testid="b2b-tab-fila"
            onClick={() => setActiveView('fila')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              activeView === 'fila'
                ? 'bg-[#0B1F33] text-white dark:bg-[#C9A86A] dark:text-[#070E1C]'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#142338]'
            }`}
          >
            <Send className="w-3.5 h-3.5 shrink-0" />
            Fila de Disparo
            <span className="font-mono tabular-nums opacity-85">
              ({counts.Pendente + counts['Rascunho Pronto']})
            </span>
          </button>
          <button
            type="button"
            data-testid="b2b-tab-historico"
            onClick={() => setActiveView('historico')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              activeView === 'historico'
                ? 'bg-[#0B1F33] text-white dark:bg-[#C9A86A] dark:text-[#070E1C]'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#142338]'
            }`}
          >
            <History className="w-3.5 h-3.5 shrink-0" />
            Histórico de Envios
            <span className="font-mono tabular-nums opacity-85">({counts.total})</span>
          </button>
        </div>
      </div>

      {/* Feedback & Errors */}
      {feedback && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/35 px-4 py-3 text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            {feedback}
          </span>
          <div className="flex items-center gap-2 shrink-0">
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
              onClick={() => setFeedback(null)}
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

      {/* Compact Institutional PDF + Mail Transport Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] px-4 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl border border-[#C9A86A]/40 bg-[#C9A86A]/10 flex items-center justify-center text-[#8C6D14] dark:text-[#E5C77B] shrink-0">
            <Paperclip className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold text-slate-900 dark:text-white">
                Anexo Institucional Fixo
              </span>
              {pinnedAttachment ? (
                <span
                  data-testid="b2b-pinned-pdf-badge"
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-medium border border-[#C9A86A]/50 bg-[#C9A86A]/15 text-[#7A5D10] dark:text-[#E5C77B] truncate max-w-xs sm:max-w-md"
                >
                  <FileText className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{pinnedAttachment.filename}</span>
                  <span className="font-mono text-[11px] opacity-75 shrink-0">
                    ({formatFileSize(pinnedAttachment.sizeBytes)})
                  </span>
                </span>
              ) : (
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Nenhum PDF fixado — envie DM Integra Chile - Alianza B2B (ES).pdf
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              {mailStatus?.ready
                ? `${mailStatus.hint} Remetente: ${mailStatus.fromLabel}`
                : mailStatus?.hint || 'Envio real configurado via SMTP (Gmail App Password) ou Resend.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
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
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-slate-50 dark:bg-[#111C30] text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#172640] disabled:opacity-50"
          >
            {uploadingPdf ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
            {pinnedAttachment ? 'Trocar PDF' : 'Fixar PDF Institucional'}
          </button>
          {pinnedAttachment && (
            <button
              type="button"
              onClick={() => void handleRemovePinnedPdf()}
              title="Remover PDF fixo"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-[#24344F] text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Smart Lead Finder (Gemini API + Google Search Grounding) */}
      <form
        onSubmit={handleSearchLeads}
        className="rounded-2xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-4 sm:p-5 space-y-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#B48A3E] dark:text-[#E5C77B]" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Buscador Inteligente de Empresas no Chile
            </h2>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {engineStatus?.activeSearchLabel ||
                'Busca Pública Gratuita (Diretórios Chile + OpenStreetMap)'}{' '}
              · Trava anti-duplicidade ativa ({counts.total} registrados)
            </span>
          </div>
          <button
            type="button"
            data-testid="b2b-toggle-manual-btn"
            onClick={() => setShowManualForm((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#0B1F33] dark:hover:text-[#E5C77B]"
          >
            <Plus className="w-3.5 h-3.5" />
            {showManualForm ? 'Fechar cadastro manual' : 'Adicionar lead manual'}
          </button>
        </div>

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
              placeholder="Ex.: Villarrica / Pucón, Puerto Varas, Santiago..."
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
              placeholder="Ex.: Corredoras de Propiedades, Contabilidad..."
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
              {[3, 5, 8, 10].map((qty) => (
                <option key={qty} value={qty}>
                  {qty} empresas
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={searching}
              data-testid="b2b-search-submit-btn"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#0B1F33] text-white hover:bg-[#132E4A] dark:bg-[#C9A86A] dark:text-[#070E1C] dark:hover:bg-[#D9BA7D] transition-colors disabled:opacity-50"
            >
              {searching ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Pesquisando...
                </>
              ) : (
                <>
                  <Search className="w-3.5 h-3.5" />
                  Buscar Lote
                </>
              )}
            </button>
          </div>
        </div>

        {/* Last Search Grounding Summary */}
        {lastSearchSummary && (
          <div className="pt-2.5 border-t border-slate-100 dark:border-[#1B2B44] space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-3 tabular-nums">
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                  +{lastSearchSummary.added} novo(s) na fila
                </span>
                <span>{lastSearchSummary.discardedDuplicates} duplicado(s) descartado(s)</span>
                <span>{lastSearchSummary.discardedInvalid} sem e-mail público válido</span>
              </div>
              {lastSearchSummary.sources.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowSources((v) => !v)}
                  className="text-xs font-semibold text-[#0B1F33] dark:text-[#E5C77B] hover:underline"
                >
                  {showSources
                    ? 'Ocultar fontes consultadas'
                    : `Ver ${lastSearchSummary.sources.length} fonte(s) consultada(s)`}
                </button>
              )}
            </div>
            {lastSearchSummary.fallbackNotice && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {lastSearchSummary.fallbackNotice}
              </p>
            )}
          </div>
        )}

        {showSources && lastSearchSummary && lastSearchSummary.sources.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {lastSearchSummary.sources.map((src) => (
              <a
                key={src.url}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-[#243652] bg-slate-50 dark:bg-[#0A1322] text-[11px] text-slate-700 dark:text-slate-300 hover:border-[#C9A86A]"
              >
                <Globe className="w-3 h-3 text-[#B48A3E]" />
                <span className="max-w-[220px] truncate">{src.title}</span>
                <ExternalLink className="w-2.5 h-2.5 opacity-60" />
              </a>
            ))}
          </div>
        )}
      </form>

      {/* Manual Lead Quick Drawer */}
      {showManualForm && (
        <form
          onSubmit={handleAddManualLead}
          data-testid="b2b-manual-lead-form"
          className="rounded-2xl border border-[#C9A86A]/45 bg-amber-50/40 dark:bg-[#111B2E] p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
              Inserir Empresa Verificada Manualmente na Fila
            </h3>
            <button
              type="button"
              onClick={() => setShowManualForm(false)}
              className="text-slate-500 hover:text-slate-700 dark:text-slate-400"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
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
      )}

      {/* MAIN SUB-VIEW 1: SEQUENTIAL DISPATCH QUEUE + REVIEW STUDIO */}
      {activeView === 'fila' && (
        <div className="grid grid-cols-1 xl:grid-cols-[340px_minmax(0,1fr)] gap-4 items-start">
          {/* Left Side Queue */}
          <div className="rounded-2xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] overflow-hidden">
            <div className="p-3.5 border-b border-slate-200 dark:border-[#1E2E47] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900 dark:text-white">
                  Fila do Lote ({queueFiltered.length})
                </span>
                <button
                  type="button"
                  onClick={() => selectNextPending(prospects, selectedId || undefined)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B1F33] dark:text-[#E5C77B] hover:underline"
                >
                  Próximo pendente
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex flex-wrap gap-1">
                {(
                  [
                    { id: 'Todos', label: 'Todos', count: counts.total },
                    { id: 'Pendente', label: 'Pendente', count: counts.Pendente },
                    { id: 'Rascunho Pronto', label: 'Rascunho', count: counts['Rascunho Pronto'] },
                    { id: 'Enviado', label: 'Enviado', count: counts.Enviado },
                    { id: 'Pulado', label: 'Pulado', count: counts.Pulado },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setQueueFilter(item.id)}
                    className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors tabular-nums ${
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

            <div className="max-h-[600px] overflow-y-auto divide-y divide-slate-100 dark:divide-[#18263D]">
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
                    Use o buscador acima para descobrir empresas reais no Chile ou adicione um lead manual.
                  </p>
                </div>
              ) : (
                queueFiltered.map((item) => {
                  const active = item.id === selectedId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        lastHydratedIdRef.current = null;
                        setSelectedId(item.id);
                      }}
                      className={`w-full text-left px-3.5 py-3 transition-colors border-l-2 ${
                        active
                          ? 'border-l-[#C9A86A] bg-amber-50/50 dark:bg-[#142238]'
                          : 'border-l-transparent hover:bg-slate-50 dark:hover:bg-[#101B2E]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {item.empresa}
                        </p>
                        <span
                          className={`shrink-0 px-1.5 py-0.5 rounded border text-[10px] font-semibold ${STATUS_BADGE_STYLES[item.status]}`}
                        >
                          {item.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate mt-0.5">
                        {item.email}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {item.regiao} · {item.nicho}
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Central Review & Send Studio (1 Contact at a Time) */}
          <div className="rounded-2xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] overflow-hidden">
            {!selectedProspect ? (
              <div className="p-10 text-center space-y-3">
                <Mail className="w-8 h-8 mx-auto text-[#C9A86A]" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Selecione um contato ou busque um novo lote no Chile
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  No modo sequencial, a IA personaliza a proposta em espanhol para cada empresa da fila e você revisa, ajusta e aprova antes de disparar.
                </p>
              </div>
            ) : (
              <>
                {/* Prospect Context Header */}
                <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-[#1E2E47] flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                        {selectedProspect.empresa}
                      </h3>
                      <span
                        className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${STATUS_BADGE_STYLES[selectedProspect.status]}`}
                      >
                        {selectedProspect.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {selectedProspect.responsavel || 'Equipo Directivo'} · {selectedProspect.regiao} ·{' '}
                      {selectedProspect.nicho}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 text-[11px]">
                      {sanitizeExternalUrl(selectedProspect.siteOuRede) && (
                        <a
                          href={sanitizeExternalUrl(selectedProspect.siteOuRede)!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#0B1F33] dark:text-[#E5C77B] hover:underline font-medium"
                        >
                          <Globe className="w-3 h-3" />
                          Site / Rede verificada
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      )}
                      {sanitizeExternalUrl(selectedProspect.fonteVerificada) &&
                        selectedProspect.fonteVerificada !== selectedProspect.siteOuRede && (
                          <a
                            href={sanitizeExternalUrl(selectedProspect.fonteVerificada)!}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:underline"
                          >
                            Fonte do e-mail
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={generatingDraft}
                      onClick={() => void handleRegenerateDraftAi()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#C9A86A]/50 bg-[#C9A86A]/10 text-xs font-semibold text-[#7A5D10] dark:text-[#E5C77B] hover:bg-[#C9A86A]/20 disabled:opacity-50"
                    >
                      {generatingDraft ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      {generatingDraft ? 'Gerando em espanhol...' : 'Personalizar com IA'}
                    </button>
                    <button
                      type="button"
                      onClick={handleApplyStandardTemplate}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#142338]"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Modelo padrão
                    </button>
                  </div>
                </div>

                {/* Editable Email Composer */}
                <div className="p-4 sm:p-5 space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Para (E-mail comercial verificado)
                      </label>
                      <input
                        type="email"
                        value={draftTo}
                        onChange={(e) => setDraftTo(e.target.value)}
                        data-testid="b2b-draft-to"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#C9A86A]"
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
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Assunto
                    </label>
                    <input
                      type="text"
                      value={draftSubject}
                      onChange={(e) => setDraftSubject(e.target.value)}
                      data-testid="b2b-draft-subject"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#C9A86A]"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Corpo do E-mail (Espanhol · assinatura oficial garantida)
                      </label>
                      {generatingDraft && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#B48A3E] dark:text-[#E5C77B]">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          Adaptando saudação e região...
                        </span>
                      )}
                    </div>
                    <textarea
                      rows={15}
                      value={draftBody}
                      onChange={(e) => setDraftBody(e.target.value)}
                      data-testid="b2b-draft-body"
                      className="w-full px-3.5 py-3 rounded-xl border border-slate-300 dark:border-[#2C3F5E] bg-slate-50/70 dark:bg-[#08101D] text-xs leading-relaxed text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#C9A86A]"
                    />
                  </div>

                  {/* Attachment Toggle Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-slate-50/80 dark:bg-[#0A1220] px-3.5 py-2.5 text-xs">
                    {pinnedAttachment ? (
                      <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-200">
                        <input
                          type="checkbox"
                          checked={attachPdfEnabled}
                          onChange={(e) => setAttachPdfEnabled(e.target.checked)}
                          className="rounded border-slate-300 text-[#0B1F33] focus:ring-[#C9A86A]"
                        />
                        <FileText className="w-3.5 h-3.5 text-[#B48A3E] dark:text-[#E5C77B]" />
                        <span className="font-medium">
                          Anexar automaticamente: {pinnedAttachment.filename}
                        </span>
                      </label>
                    ) : (
                      <span className="text-slate-500 dark:text-slate-400">
                        Nenhum PDF institucional fixado ainda. Fixe o PDF no topo para anexar automaticamente.
                      </span>
                    )}

                    {selectedProspect.enviadoEm && (
                      <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium tabular-nums">
                        Último envio: {formatSentTimestamp(selectedProspect.enviadoEm)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Review & Dispatch Action Footer */}
                <div className="px-4 sm:px-5 py-3.5 border-t border-slate-200 dark:border-[#1E2E47] bg-slate-50/60 dark:bg-[#0A111F] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleSkipProspect()}
                      data-testid="b2b-skip-btn"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-[#132036]"
                    >
                      <SkipForward className="w-3.5 h-3.5" />
                      Pular
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSaveDraftOnly()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-[#132036]"
                    >
                      Salvar rascunho
                    </button>
                    <button
                      type="button"
                      onClick={() => selectNextPending(prospects, selectedProspect.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-[#132036]"
                    >
                      Próximo
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={sendingEmail || generatingDraft}
                    onClick={() => void handleSendProposal()}
                    data-testid="b2b-send-proposal-btn"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-bold bg-[#0B1F33] text-white hover:bg-[#132E4A] dark:bg-[#C9A86A] dark:text-[#070E1C] dark:hover:bg-[#DDBF82] shadow-sm transition-colors disabled:opacity-50"
                  >
                    {sendingEmail ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Enviando proposta...
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        Enviar Proposta (Send)
                      </>
                    )}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* MAIN SUB-VIEW 2: DISPATCH HISTORY & CONVERT TO OFFICIAL PARTNER */}
      {activeView === 'historico' && (
        <div
          data-testid="b2b-history-panel"
          className="rounded-2xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] overflow-hidden"
        >
          {/* Search & Filter Toolbar */}
          <div className="p-4 border-b border-slate-200 dark:border-[#1E2E47] grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
            <div className="md:col-span-5 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={historyQuery}
                onChange={(e) => setHistoryQuery(e.target.value)}
                placeholder="Pesquisar empresa, e-mail, responsável ou nicho..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="md:col-span-3">
              <select
                value={historyStatus}
                onChange={(e) => setHistoryStatus(e.target.value as 'Todos' | B2BProspectStatus)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="Todos">Status: Todos ({counts.total})</option>
                <option value="Enviado">Enviado ({counts.Enviado})</option>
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

            <div className="md:col-span-1 text-right text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {historyFiltered.length} item(ns)
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#1E2E47] bg-slate-50/70 dark:bg-[#09111F] text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Empresa</th>
                  <th className="py-3 px-4">E-mail</th>
                  <th className="py-3 px-4">Região</th>
                  <th className="py-3 px-4">Data de Envio</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Fonte Verificada</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#18263D] text-xs">
                {historyFiltered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-500 dark:text-slate-400">
                      Nenhuma empresa registrada para os filtros atuais.
                    </td>
                  </tr>
                ) : (
                  historyFiltered.map((item) => {
                    const sourceUrl = sanitizeExternalUrl(item.fonteVerificada || item.siteOuRede);
                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-[#101C30] transition-colors"
                      >
                        <td className="py-3 px-4">
                          <p className="font-semibold text-slate-900 dark:text-white">
                            {item.empresa}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {item.responsavel || 'Equipo Directivo'} · {item.nicho}
                          </p>
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-700 dark:text-slate-200">
                          {item.email}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300">
                          {item.regiao}
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                          {formatSentTimestamp(item.enviadoEm)}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded border text-[11px] font-semibold ${STATUS_BADGE_STYLES[item.status]}`}
                          >
                            {item.status}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          {sourceUrl ? (
                            <a
                              href={sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[#0B1F33] dark:text-[#E5C77B] hover:underline font-medium"
                            >
                              Abrir fonte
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
                            {item.partnerIdConvertido ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/35 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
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
                                Converter em Parceiro Oficial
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
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400"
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
    </div>
  );
};
