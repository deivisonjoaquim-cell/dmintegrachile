import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  Loader2,
  MailOpen,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Save,
  Send,
  Square,
  Trash2,
  UserCheck,
  Wand2,
} from 'lucide-react';
import {
  deleteB2BFollowUpCampaign,
  fetchB2BFollowUpCampaigns,
  fetchB2BTrackingSummary,
  registerB2BAssistedDelivery,
  saveB2BFollowUpCampaign,
  saveB2BProspect,
  sendB2BEmailViaServer,
  triggerB2BTestOpenEvent,
  type B2BMailStatus,
} from '../../services/b2bProspectionClient';
import type {
  B2BFollowUpCampaign,
  B2BFollowUpStep,
  B2BProspect,
  B2BProspectionAttachmentConfig,
  B2BTrackingSummaryResponse,
  UserProfile,
} from '../../types/domain';
import {
  B2B_CADENCE_PRESETS,
  B2B_TEMPLATE_VARIABLES,
  buildCampaignFromPreset,
  computeOpenRatePercentage,
  evaluateCampaignQueue,
  renderB2BCadenceTemplate,
  resolveCampaignLiveStats,
  type B2BCadencePreset,
  type CampaignProspectQueueEntry,
} from '../../utils/b2bCadenceEngine';
import {
  buildGmailComposeUrl,
  CHILE_NICHE_PRESETS,
  CHILE_REGION_PRESETS,
  MANDATORY_B2B_SIGNATURE,
} from '../../utils/b2bProspection';

interface B2BCadenceAutomationPanelProps {
  prospects: B2BProspect[];
  userProfile: UserProfile;
  mailStatus: B2BMailStatus | null;
  pinnedAttachment: B2BProspectionAttachmentConfig | null;
  onProspectUpdated: (updated: B2BProspect) => void;
  onShowFeedback: (feedback: { tone: 'success' | 'error' | 'info'; message: string }) => void;
}

type CampaignInnerTab = 'templates' | 'fila' | 'abertura';

interface AutomationRunProgress {
  campaignId: string;
  current: number;
  total: number;
  succeeded: number;
  failed: number;
  detail: string;
}

const SAMPLE_PREVIEW_PROSPECT: Pick<
  B2BProspect,
  'empresa' | 'responsavel' | 'regiao' | 'nicho' | 'siteOuRede'
> = {
  empresa: 'Propiedades Villarrica SpA',
  responsavel: 'Camila Soto',
  regiao: 'Villarrica, La Araucanía',
  nicho: 'Corredoras de Propiedades',
  siteOuRede: 'https://propiedadesvillarrica.cl',
};

function formatDateTimePt(iso?: string): string {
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

export const B2BCadenceAutomationPanel: React.FC<B2BCadenceAutomationPanelProps> = ({
  prospects,
  userProfile,
  mailStatus,
  pinnedAttachment,
  onProspectUpdated,
  onShowFeedback,
}) => {
  const [campaigns, setCampaigns] = useState<B2BFollowUpCampaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [trackingSummary, setTrackingSummary] = useState<B2BTrackingSummaryResponse | null>(null);
  const [loadingTracking, setLoadingTracking] = useState(false);

  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(null);
  const [draftCampaign, setDraftCampaign] = useState<B2BFollowUpCampaign | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [savingCampaign, setSavingCampaign] = useState(false);

  const [innerTab, setInnerTab] = useState<CampaignInnerTab>('templates');
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [previewProspectId, setPreviewProspectId] = useState<string>('__sample__');
  const [showPresetPicker, setShowPresetPicker] = useState(false);
  const [activeFieldTarget, setActiveFieldTarget] = useState<'subject' | 'body'>('body');

  const [runProgress, setRunProgress] = useState<AutomationRunProgress | null>(null);
  const [sendingSingleId, setSendingSingleId] = useState<string | null>(null);
  const [testingPixelToken, setTestingPixelToken] = useState<string | null>(null);
  const stopBatchRef = useRef(false);
  const subjectInputRef = useRef<HTMLInputElement | null>(null);
  const bodyTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [loadedCampaigns, summary] = await Promise.all([
        fetchB2BFollowUpCampaigns(),
        fetchB2BTrackingSummary().catch(() => null),
      ]);
      setCampaigns(loadedCampaigns);
      setTrackingSummary(summary);
      if (loadedCampaigns.length > 0) {
        setSelectedCampaignId((prev) => {
          const exists = prev && loadedCampaigns.some((c) => c.id === prev);
          return exists ? prev : loadedCampaigns[0].id;
        });
      }
    } catch (err) {
      onShowFeedback({
        tone: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Não foi possível carregar as campanhas de cadência B2B.',
      });
    } finally {
      setLoading(false);
    }
  }, [onShowFeedback]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleRefreshTracking = useCallback(async () => {
    setLoadingTracking(true);
    try {
      const summary = await fetchB2BTrackingSummary();
      setTrackingSummary(summary);
      onShowFeedback({
        tone: 'info',
        message: `Métricas de abertura atualizadas (${summary.totals.uniqueOpens}/${summary.totals.sentCount} e-mails abertos · ${summary.totals.openRatePct}%).`,
      });
    } catch (err) {
      onShowFeedback({
        tone: 'error',
        message:
          err instanceof Error ? err.message : 'Falha ao atualizar métricas de abertura.',
      });
    } finally {
      setLoadingTracking(false);
    }
  }, [onShowFeedback]);

  // Keep draftCampaign synced when selection changes
  useEffect(() => {
    if (!selectedCampaignId) {
      setDraftCampaign(null);
      setHasUnsavedChanges(false);
      return;
    }
    const found = campaigns.find((c) => c.id === selectedCampaignId) || null;
    if (found) {
      setDraftCampaign({
        ...found,
        etapas: found.etapas.map((s) => ({ ...s })),
      });
      setActiveStepIdx(0);
      setHasUnsavedChanges(false);
    }
  }, [selectedCampaignId, campaigns]);

  const regionOptions = useMemo(() => {
    const set = new Set<string>(['Todas', ...CHILE_REGION_PRESETS]);
    for (const p of prospects) {
      if (p.regiao?.trim()) set.add(p.regiao.trim());
    }
    return Array.from(set);
  }, [prospects]);

  const nicheOptions = useMemo(() => {
    const set = new Set<string>(['Todos', ...CHILE_NICHE_PRESETS]);
    for (const p of prospects) {
      if (p.nicho?.trim()) set.add(p.nicho.trim());
    }
    return Array.from(set);
  }, [prospects]);

  const campaignEvaluations = useMemo(() => {
    const map = new Map<string, ReturnType<typeof evaluateCampaignQueue>>();
    const nowMs = Date.now();
    for (const c of campaigns) {
      map.set(c.id, evaluateCampaignQueue(c, prospects, nowMs));
    }
    return map;
  }, [campaigns, prospects]);

  const selectedEvaluation = useMemo(() => {
    if (!draftCampaign) return null;
    return evaluateCampaignQueue(draftCampaign, prospects, Date.now());
  }, [draftCampaign, prospects]);

  const selectedStats = useMemo(() => {
    if (!draftCampaign) return null;
    return resolveCampaignLiveStats(draftCampaign, trackingSummary);
  }, [draftCampaign, trackingSummary]);

  const selectedCampaignDeliveries = useMemo(() => {
    if (!draftCampaign || !trackingSummary) return [];
    return trackingSummary.recentDeliveries.filter((r) => r.campaignId === draftCampaign.id);
  }, [draftCampaign, trackingSummary]);

  const globalKpis = useMemo(() => {
    const activeCount = campaigns.filter((c) => c.status === 'ativa').length;
    let totalReadyNow = 0;
    for (const c of campaigns) {
      if (c.status === 'ativa') {
        totalReadyNow += campaignEvaluations.get(c.id)?.readyNow.length || 0;
      }
    }
    const sent = trackingSummary?.totals.sentCount ?? 0;
    const uniqueOpens = trackingSummary?.totals.uniqueOpens ?? 0;
    const totalOpens = trackingSummary?.totals.totalOpens ?? 0;
    const openRatePct = computeOpenRatePercentage(uniqueOpens, sent);

    return {
      activeCount,
      totalCampaigns: campaigns.length,
      sent,
      uniqueOpens,
      totalOpens,
      openRatePct,
      totalReadyNow,
    };
  }, [campaigns, campaignEvaluations, trackingSummary]);

  const previewProspect = useMemo(() => {
    if (previewProspectId !== '__sample__') {
      const found = prospects.find((p) => p.id === previewProspectId);
      if (found) return found;
    }
    return prospects[0] || SAMPLE_PREVIEW_PROSPECT;
  }, [previewProspectId, prospects]);

  const activeStep: B2BFollowUpStep | null = useMemo(() => {
    if (!draftCampaign || draftCampaign.etapas.length === 0) return null;
    return draftCampaign.etapas[Math.min(activeStepIdx, draftCampaign.etapas.length - 1)] || null;
  }, [draftCampaign, activeStepIdx]);

  const renderedPreview = useMemo(() => {
    if (!activeStep) return { subject: '', body: '' };
    return renderB2BCadenceTemplate(activeStep, previewProspect);
  }, [activeStep, previewProspect]);

  const updateDraft = (updater: (prev: B2BFollowUpCampaign) => B2BFollowUpCampaign) => {
    setDraftCampaign((prev) => {
      if (!prev) return prev;
      setHasUnsavedChanges(true);
      return updater(prev);
    });
  };

  const handleCreateFromPreset = async (preset: B2BCadencePreset) => {
    setSavingCampaign(true);
    try {
      const id = `camp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const created = buildCampaignFromPreset(
        preset,
        id,
        userProfile.email || userProfile.uid || 'admin',
      );
      const saved = await saveB2BFollowUpCampaign(created);
      setCampaigns((prev) => [saved, ...prev]);
      setSelectedCampaignId(saved.id);
      setShowPresetPicker(false);
      setInnerTab('templates');
      onShowFeedback({
        tone: 'success',
        message: `Campanha "${saved.nome}" criada com ${saved.etapas.length} etapas prontas para personalizar.`,
      });
    } catch (err) {
      onShowFeedback({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Falha ao criar campanha de cadência.',
      });
    } finally {
      setSavingCampaign(false);
    }
  };

  const handleSaveCampaign = async () => {
    if (!draftCampaign) return;
    if (draftCampaign.nome.trim().length < 2) {
      onShowFeedback({ tone: 'error', message: 'Informe um nome válido para a campanha.' });
      return;
    }
    for (const step of draftCampaign.etapas) {
      if (step.assuntoTemplate.trim().length < 3 || step.corpoTemplate.trim().length < 20) {
        onShowFeedback({
          tone: 'error',
          message: `Preencha assunto e corpo completos na Etapa ${step.ordem} antes de salvar.`,
        });
        return;
      }
    }

    setSavingCampaign(true);
    try {
      const saved = await saveB2BFollowUpCampaign(draftCampaign);
      setCampaigns((prev) => {
        const exists = prev.some((c) => c.id === saved.id);
        return exists ? prev.map((c) => (c.id === saved.id ? saved : c)) : [saved, ...prev];
      });
      setDraftCampaign(saved);
      setHasUnsavedChanges(false);
      onShowFeedback({
        tone: 'success',
        message: `Cadência "${saved.nome}" salva e pronta para automação.`,
      });
    } catch (err) {
      onShowFeedback({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Falha ao salvar a campanha.',
      });
    } finally {
      setSavingCampaign(false);
    }
  };

  const handleToggleCampaignStatus = async () => {
    if (!draftCampaign) return;
    const nextStatus = draftCampaign.status === 'ativa' ? 'pausada' : 'ativa';
    const nextCampaign: B2BFollowUpCampaign = { ...draftCampaign, status: nextStatus };
    setSavingCampaign(true);
    try {
      const saved = await saveB2BFollowUpCampaign(nextCampaign);
      setCampaigns((prev) => prev.map((c) => (c.id === saved.id ? saved : c)));
      setDraftCampaign(saved);
      setHasUnsavedChanges(false);
      onShowFeedback({
        tone: 'info',
        message:
          nextStatus === 'ativa'
            ? `Campanha "${saved.nome}" reativada.`
            : `Campanha "${saved.nome}" pausada.`,
      });
    } catch (err) {
      onShowFeedback({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Não foi possível alterar o status.',
      });
    } finally {
      setSavingCampaign(false);
    }
  };

  const handleDeleteCampaign = async (campaign: B2BFollowUpCampaign) => {
    setSavingCampaign(true);
    try {
      await deleteB2BFollowUpCampaign(campaign.id);
      const remaining = campaigns.filter((c) => c.id !== campaign.id);
      setCampaigns(remaining);
      setSelectedCampaignId(remaining[0]?.id || null);
      onShowFeedback({
        tone: 'info',
        message: `Campanha "${campaign.nome}" removida.`,
      });
    } catch (err) {
      onShowFeedback({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Falha ao excluir campanha.',
      });
    } finally {
      setSavingCampaign(false);
    }
  };

  const handleAddStep = () => {
    if (!draftCampaign || draftCampaign.etapas.length >= 5) return;
    const nextOrder = draftCampaign.etapas.length + 1;
    const newStep: B2BFollowUpStep = {
      ordem: nextOrder,
      titulo: `Follow-up #${nextOrder - 1} · Acompanhamento`,
      diasAposAnterior: 4,
      assuntoTemplate: `Seguimiento #${nextOrder - 1} · Alianza B2B con {{empresa}}`,
      corpoTemplate: [
        '{{saudacao}},',
        '',
        'Retomo brevemente nuestro contacto para saber si {{empresa}} tiene interés en integrar la Red de Aliados de D&M Integra Chile en {{regiao}}.',
        '',
        'Sin costo fijo ni exclusividad: https://dmintegrachile.vercel.app/seja-parceiro',
        '',
        MANDATORY_B2B_SIGNATURE,
      ].join('\n'),
    };
    updateDraft((prev) => ({
      ...prev,
      etapas: [...prev.etapas, newStep],
    }));
    setActiveStepIdx(nextOrder - 1);
  };

  const handleRemoveStep = (idx: number) => {
    if (!draftCampaign || draftCampaign.etapas.length <= 1) return;
    updateDraft((prev) => ({
      ...prev,
      etapas: prev.etapas
        .filter((_, i) => i !== idx)
        .map((step, i) => ({ ...step, ordem: i + 1 })),
    }));
    setActiveStepIdx((prev) => Math.max(0, Math.min(prev, draftCampaign.etapas.length - 2)));
  };

  const handleInsertVariable = (token: string) => {
    if (!activeStep || !draftCampaign) return;
    if (activeFieldTarget === 'subject') {
      const el = subjectInputRef.current;
      const current = activeStep.assuntoTemplate;
      const start = el?.selectionStart ?? current.length;
      const end = el?.selectionEnd ?? current.length;
      const nextValue = `${current.slice(0, start)}${token}${current.slice(end)}`;
      updateDraft((prev) => ({
        ...prev,
        etapas: prev.etapas.map((s, i) =>
          i === activeStepIdx ? { ...s, assuntoTemplate: nextValue } : s,
        ),
      }));
    } else {
      const el = bodyTextareaRef.current;
      const current = activeStep.corpoTemplate;
      const start = el?.selectionStart ?? current.length;
      const end = el?.selectionEnd ?? current.length;
      const nextValue = `${current.slice(0, start)}${token}${current.slice(end)}`;
      updateDraft((prev) => ({
        ...prev,
        etapas: prev.etapas.map((s, i) =>
          i === activeStepIdx ? { ...s, corpoTemplate: nextValue } : s,
        ),
      }));
    }
  };

  const executeSingleQueueEntry = async (
    campaign: B2BFollowUpCampaign,
    entry: CampaignProspectQueueEntry,
  ): Promise<boolean> => {
    if (!entry.nextStep) return false;
    const rendered = renderB2BCadenceTemplate(entry.nextStep, entry.prospect);

    const res = await sendB2BEmailViaServer({
      to: entry.prospect.email,
      cc: entry.prospect.cc || undefined,
      subject: rendered.subject,
      body: rendered.body,
      attachPinnedPdf: campaign.anexarPdfInstitucional && Boolean(pinnedAttachment),
      campaignId: campaign.id,
      campaignName: campaign.nome,
      prospectId: entry.prospect.id,
      prospectName: entry.prospect.responsavel || 'Equipo Directivo',
      prospectEmpresa: entry.prospect.empresa,
      stepOrder: entry.nextStep.ordem,
      stepTitle: entry.nextStep.titulo,
    });

    const isFollowUp = entry.nextStep.ordem > 1 || Boolean(entry.prospect.enviadoEm);
    const updatedProspect = await saveB2BProspect({
      ...entry.prospect,
      status: 'Enviado',
      assuntoRascunho: rendered.subject,
      corpoRascunho: rendered.body,
      anexoNome: res.attachedFilename || undefined,
      enviadoEm: res.sentAt,
      enviadoPor: userProfile.email || userProfile.uid,
      transportUsado: res.transport,
      messageId: res.messageId,
      followUpCount: isFollowUp
        ? (entry.prospect.followUpCount || 0) + 1
        : entry.prospect.followUpCount || 0,
      campaignId: campaign.id,
      campaignName: campaign.nome,
      cadenceStep: entry.nextStep.ordem,
      lastTrackingToken: res.trackingToken || entry.prospect.lastTrackingToken,
    });
    onProspectUpdated(updatedProspect);
    return true;
  };

  const handleSendSingleNow = async (entry: CampaignProspectQueueEntry) => {
    if (!draftCampaign || !entry.nextStep) return;
    if (hasUnsavedChanges) {
      await handleSaveCampaign();
    }
    setSendingSingleId(entry.prospect.id);
    try {
      await executeSingleQueueEntry(draftCampaign, entry);
      const updatedCamp = await saveB2BFollowUpCampaign({
        ...draftCampaign,
        totalEnviados: (draftCampaign.totalEnviados || 0) + 1,
        ultimoDisparoEm: new Date().toISOString(),
      });
      setCampaigns((prev) => prev.map((c) => (c.id === updatedCamp.id ? updatedCamp : c)));
      setDraftCampaign(updatedCamp);
      const summary = await fetchB2BTrackingSummary().catch(() => null);
      if (summary) setTrackingSummary(summary);
      onShowFeedback({
        tone: 'success',
        message: `Etapa ${entry.nextStep.ordem} enviada para ${entry.prospect.empresa} com pixel de abertura ativo.`,
      });
    } catch (err) {
      onShowFeedback({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Falha ao enviar etapa da cadência.',
      });
    } finally {
      setSendingSingleId(null);
    }
  };

  const handleRegisterAssistedGmailSend = async (entry: CampaignProspectQueueEntry) => {
    if (!draftCampaign || !entry.nextStep) return;
    const rendered = renderB2BCadenceTemplate(entry.nextStep, entry.prospect);

    setSendingSingleId(entry.prospect.id);
    try {
      const tracked = await registerB2BAssistedDelivery({
        campaignId: draftCampaign.id,
        campaignName: draftCampaign.nome,
        prospectId: entry.prospect.id,
        prospectName: entry.prospect.responsavel || 'Equipo Directivo',
        prospectEmpresa: entry.prospect.empresa,
        to: entry.prospect.email,
        subject: rendered.subject,
        stepOrder: entry.nextStep.ordem,
        stepTitle: entry.nextStep.titulo,
        transport: 'gmail_web',
      }).catch(() => null);

      const nowIso = new Date().toISOString();
      const isFollowUp = entry.nextStep.ordem > 1 || Boolean(entry.prospect.enviadoEm);
      const updatedProspect = await saveB2BProspect({
        ...entry.prospect,
        status: 'Enviado',
        assuntoRascunho: rendered.subject,
        corpoRascunho: rendered.body,
        enviadoEm: nowIso,
        enviadoPor: userProfile.email || userProfile.uid,
        transportUsado: 'gmail_web',
        followUpCount: isFollowUp
          ? (entry.prospect.followUpCount || 0) + 1
          : entry.prospect.followUpCount || 0,
        campaignId: draftCampaign.id,
        campaignName: draftCampaign.nome,
        cadenceStep: entry.nextStep.ordem,
        lastTrackingToken: tracked?.record.token || entry.prospect.lastTrackingToken,
      });
      onProspectUpdated(updatedProspect);

      const updatedCamp = await saveB2BFollowUpCampaign({
        ...draftCampaign,
        totalEnviados: (draftCampaign.totalEnviados || 0) + 1,
        ultimoDisparoEm: nowIso,
      });
      setCampaigns((prev) => prev.map((c) => (c.id === updatedCamp.id ? updatedCamp : c)));
      setDraftCampaign(updatedCamp);
      const summary = await fetchB2BTrackingSummary().catch(() => null);
      if (summary) setTrackingSummary(summary);
      onShowFeedback({
        tone: 'info',
        message: `Rascunho personalizado aberto no Gmail para ${entry.prospect.empresa} e etapa ${entry.nextStep.ordem} registrada na campanha.`,
      });
    } catch (err) {
      onShowFeedback({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Falha ao registrar envio assistido.',
      });
    } finally {
      setSendingSingleId(null);
    }
  };

  const handleRunAutomatedBatch = async () => {
    if (!draftCampaign || !selectedEvaluation) return;
    if (!mailStatus?.ready) {
      onShowFeedback({
        tone: 'error',
        message:
          'Configure SMTP (Senha de App do Gmail), Brevo ou Resend nos Secrets para disparos automáticos em lote com rastreamento de abertura.',
      });
      return;
    }

    const queue = selectedEvaluation.readyNow;
    if (queue.length === 0) {
      onShowFeedback({
        tone: 'info',
        message: 'Nenhum prospect pronto para envio agora nesta campanha.',
      });
      return;
    }

    let activeCampaign = draftCampaign;
    if (hasUnsavedChanges) {
      activeCampaign = await saveB2BFollowUpCampaign(draftCampaign);
      setCampaigns((prev) => prev.map((c) => (c.id === activeCampaign.id ? activeCampaign : c)));
      setDraftCampaign(activeCampaign);
      setHasUnsavedChanges(false);
    }

    stopBatchRef.current = false;
    let succeeded = 0;
    let failed = 0;
    let lastErrorReason = '';
    let abortedByConfigError = false;
    const delayMs = Math.max(5, activeCampaign.intervaloEntreEnviosSeg || 10) * 1000;

    setRunProgress({
      campaignId: activeCampaign.id,
      current: 0,
      total: queue.length,
      succeeded: 0,
      failed: 0,
      detail: `Iniciando cadência "${activeCampaign.nome}"...`,
    });

    for (let i = 0; i < queue.length; i++) {
      if (stopBatchRef.current) break;
      const entry = queue[i];
      setRunProgress({
        campaignId: activeCampaign.id,
        current: i + 1,
        total: queue.length,
        succeeded,
        failed,
        detail: `Enviando Etapa ${entry.nextStep?.ordem} para ${entry.prospect.empresa}...`,
      });

      try {
        await executeSingleQueueEntry(activeCampaign, entry);
        succeeded += 1;
      } catch (err) {
        failed += 1;
        const reason = err instanceof Error ? err.message : 'Falha ao enviar e-mail da cadência.';
        lastErrorReason = `${entry.prospect.empresa}: ${reason}`;
        if (/SMTP|Secrets|Autenticação|GMAIL_APP_PASSWORD|Sessão inválida|permissão/i.test(reason)) {
          abortedByConfigError = true;
          break;
        }
      }

      if (i < queue.length - 1 && !stopBatchRef.current) {
        setRunProgress({
          campaignId: activeCampaign.id,
          current: i + 1,
          total: queue.length,
          succeeded,
          failed,
          detail: `Pausa anti-spam de ${Math.round(delayMs / 1000)}s antes do próximo contato...`,
        });
        const keepGoing = await sleepAbortable(delayMs, stopBatchRef);
        if (!keepGoing) break;
      }
    }

    if (succeeded > 0) {
      const updatedCamp = await saveB2BFollowUpCampaign({
        ...activeCampaign,
        totalEnviados: (activeCampaign.totalEnviados || 0) + succeeded,
        ultimoDisparoEm: new Date().toISOString(),
      });
      setCampaigns((prev) => prev.map((c) => (c.id === updatedCamp.id ? updatedCamp : c)));
      setDraftCampaign(updatedCamp);
    }

    const summary = await fetchB2BTrackingSummary().catch(() => null);
    if (summary) setTrackingSummary(summary);
    setRunProgress(null);

    onShowFeedback({
      tone: abortedByConfigError || (failed > 0 && succeeded === 0) ? 'error' : 'success',
      message:
        abortedByConfigError || (failed > 0 && succeeded === 0)
          ? `Cadência interrompida (${succeeded} enviado(s), ${failed} falha(s)). Motivo: ${lastErrorReason}`
          : stopBatchRef.current
            ? `Automação pausada: ${succeeded} envio(s) concluído(s), ${failed} falha(s).`
            : `Cadência executada: ${succeeded} e-mail(s) personalizado(s) enviado(s) com rastreamento de abertura${
                failed > 0 ? ` (${failed} falha(s) · ${lastErrorReason})` : ''
              }.`,
    });
  };

  const handleTestPixelOpen = async (token: string) => {
    setTestingPixelToken(token);
    try {
      await triggerB2BTestOpenEvent(token);
      const summary = await fetchB2BTrackingSummary();
      setTrackingSummary(summary);
      onShowFeedback({
        tone: 'success',
        message: 'Leitura de teste registrada pelo pixel 1×1. Taxa de abertura atualizada em tempo real.',
      });
    } catch (err) {
      onShowFeedback({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Falha ao testar pixel de abertura.',
      });
    } finally {
      setTestingPixelToken(null);
    }
  };

  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] p-8 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <Loader2 className="w-4 h-4 animate-spin" />
        Carregando campanhas de cadência e métricas de abertura...
      </div>
    );
  }

  return (
    <div data-testid="b2b-cadence-automation-panel" className="space-y-4">
      {/* KPI Strip: Real Campaign & Open-Rate Telemetry */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] px-4 py-3">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Campanhas Ativas
          </p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">
              {globalKpis.activeCount}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              de {globalKpis.totalCampaigns} criada(s)
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] px-4 py-3">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Disparos Rastreados
          </p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">
              {globalKpis.sent}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {globalKpis.totalOpens} leitura(s) total
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] px-4 py-3">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Taxa Média de Abertura
          </p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {globalKpis.openRatePct.toFixed(1)}%
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {globalKpis.uniqueOpens} aberto(s)
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] px-4 py-3">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Prontos para Próximo Toque
          </p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-amber-700 dark:text-amber-300 tabular-nums">
              {globalKpis.totalReadyNow}
            </span>
            <button
              type="button"
              onClick={() => void handleRefreshTracking()}
              disabled={loadingTracking}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0B1F33] dark:text-[#C9A86A] hover:underline whitespace-nowrap"
            >
              <RefreshCw className={`w-3 h-3 ${loadingTracking ? 'animate-spin' : ''}`} />
              Atualizar
            </button>
          </div>
        </div>
      </div>

      {/* Live Batch Automation Progress Bar */}
      {runProgress && (
        <div className="rounded-xl border border-[#C9A86A]/60 bg-[#C9A86A]/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 text-[#8A6A1D] dark:text-[#E5C77B]" />
              <span className="truncate">{runProgress.detail}</span>
              <span className="font-mono tabular-nums text-[11px] text-slate-600 dark:text-slate-300 shrink-0">
                {runProgress.current}/{runProgress.total} · {runProgress.succeeded} ok
                {runProgress.failed > 0 ? ` · ${runProgress.failed} falha(s)` : ''}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-200 dark:bg-[#1E2E47] overflow-hidden">
              <div
                className="h-full bg-[#0B1F33] dark:bg-[#C9A86A] transition-all duration-300"
                style={{
                  width: `${Math.max(5, Math.round((runProgress.current / Math.max(1, runProgress.total)) * 100))}%`,
                }}
              />
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopBatchRef.current = true;
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-300 dark:border-rose-800 bg-white dark:bg-[#0D1422] text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-50 whitespace-nowrap"
          >
            <Square className="w-3 h-3 fill-current" />
            Parar disparo
          </button>
        </div>
      )}

      {/* Main 2-Column Campaign Builder & Analytics Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Sidebar: Campaigns List & Creation */}
        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-[#1E2E47] flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-bold text-slate-900 dark:text-white">
                Fluxos de Cadência B2B
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Configure etapas, prazos e abertura
              </p>
            </div>
            <button
              type="button"
              data-testid="b2b-new-campaign-btn"
              onClick={() => setShowPresetPicker((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0B1F33] text-white dark:bg-[#C9A86A] dark:text-[#070E1C] text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Nova Campanha
            </button>
          </div>

          {showPresetPicker && (
            <div className="p-3 border-b border-slate-200 dark:border-[#1E2E47] bg-slate-50/80 dark:bg-[#0A1322] space-y-2">
              <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                Escolha um modelo inicial (100% editável):
              </p>
              {B2B_CADENCE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  data-testid={`b2b-create-preset-${preset.id}`}
                  disabled={savingCampaign}
                  onClick={() => void handleCreateFromPreset(preset)}
                  className="w-full text-left p-2.5 rounded-lg border border-slate-200 dark:border-[#243652] bg-white dark:bg-[#0D1422] hover:border-[#C9A86A] transition-colors space-y-0.5"
                >
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    {preset.nome}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {preset.etapas.length} etapas · {preset.descricao}
                  </p>
                </button>
              ))}
            </div>
          )}

          {campaigns.length === 0 ? (
            <div className="p-6 text-center space-y-3">
              <MailOpen className="w-7 h-7 mx-auto text-slate-400" />
              <div className="space-y-1">
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                  Nenhuma cadência criada ainda
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Crie seu primeiro fluxo automatizado com templates personalizados com o nome do prospect e rastreamento de taxa de abertura.
                </p>
              </div>
              <button
                type="button"
                disabled={savingCampaign}
                onClick={() => void handleCreateFromPreset(B2B_CADENCE_PRESETS[0])}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B1F33] text-white dark:bg-[#C9A86A] dark:text-[#070E1C] text-xs font-semibold"
              >
                <Wand2 className="w-3.5 h-3.5" />
                Criar Fluxo Padrão (3 Etapas)
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-[#18263D]">
              {campaigns.map((camp) => {
                const isSelected = camp.id === selectedCampaignId;
                const evalInfo = campaignEvaluations.get(camp.id);
                const liveStats = resolveCampaignLiveStats(camp, trackingSummary);
                return (
                  <button
                    key={camp.id}
                    type="button"
                    onClick={() => setSelectedCampaignId(camp.id)}
                    className={`w-full text-left px-4 py-3 transition-colors ${
                      isSelected
                        ? 'bg-slate-100/90 dark:bg-[#132238]'
                        : 'hover:bg-slate-50/70 dark:hover:bg-[#101C30]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {camp.nome}
                      </p>
                      <span
                        className={`text-[11px] font-semibold shrink-0 ${
                          camp.status === 'ativa'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : camp.status === 'pausada'
                              ? 'text-amber-700 dark:text-amber-300'
                              : 'text-slate-500'
                        }`}
                      >
                        {camp.status === 'ativa'
                          ? 'Ativa'
                          : camp.status === 'pausada'
                            ? 'Pausada'
                            : 'Concluída'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {camp.etapas.length} etapa(s) · {camp.regiaoAlvo} · {camp.nichoAlvo}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] tabular-nums">
                      <span className="text-slate-600 dark:text-slate-300">
                        Abertura:{' '}
                        <strong className="text-slate-900 dark:text-white">
                          {liveStats.openRatePct.toFixed(1)}%
                        </strong>{' '}
                        ({liveStats.uniqueOpens}/{liveStats.sentCount})
                      </span>
                      <span className="font-semibold text-amber-700 dark:text-amber-300">
                        {evalInfo?.readyNow.length || 0} pronto(s)
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Workspace: Selected Campaign Editor, Execution & Open Rate */}
        <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] overflow-hidden">
          {!draftCampaign || !selectedEvaluation || !selectedStats ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                Selecione ou crie uma campanha de cadência à esquerda
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Você poderá configurar o intervalo em dias entre os toques, personalizar templates com variáveis dinâmicas como {'{{nome}}'} e {'{{empresa}}'}, disparar automaticamente e acompanhar a taxa de abertura real.
              </p>
            </div>
          ) : (
            <div>
              {/* Campaign Header Bar */}
              <div className="px-4 py-3 border-b border-slate-200 dark:border-[#1E2E47] flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {draftCampaign.nome}
                    </h3>
                    {hasUnsavedChanges && (
                      <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                        · Alterações não salvas
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {selectedEvaluation.matchedTotal} prospect(s) compatível(is) ·{' '}
                    {selectedEvaluation.readyNow.length} pronto(s) agora · Taxa de abertura{' '}
                    {selectedStats.openRatePct.toFixed(1)}%
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleToggleCampaignStatus()}
                    disabled={savingCampaign}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#243652] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#142338] whitespace-nowrap"
                  >
                    {draftCampaign.status === 'ativa' ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        Pausar
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        Reativar
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    data-testid="b2b-save-campaign-btn"
                    onClick={() => void handleSaveCampaign()}
                    disabled={savingCampaign}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1F33] text-white dark:bg-[#C9A86A] dark:text-[#070E1C] text-xs font-semibold whitespace-nowrap disabled:opacity-50"
                  >
                    {savingCampaign ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Save className="w-3.5 h-3.5" />
                    )}
                    Salvar Campanha
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteCampaign(draftCampaign)}
                    disabled={savingCampaign}
                    title="Excluir campanha"
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-[#243652] text-slate-500 hover:text-rose-600 dark:hover:text-rose-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Inner Sub-Tabs */}
              <div className="px-4 py-2 border-b border-slate-200 dark:border-[#1E2E47] bg-slate-50/70 dark:bg-[#0A1322] flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  data-testid="b2b-camp-tab-templates"
                  onClick={() => setInnerTab('templates')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    innerTab === 'templates'
                      ? 'bg-white dark:bg-[#142338] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  Cadência &amp; Templates
                </button>
                <button
                  type="button"
                  data-testid="b2b-camp-tab-fila"
                  onClick={() => setInnerTab('fila')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    innerTab === 'fila'
                      ? 'bg-white dark:bg-[#142338] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  Fila &amp; Execução
                  <span className="font-mono tabular-nums opacity-80">
                    ({selectedEvaluation.readyNow.length})
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="b2b-camp-tab-abertura"
                  onClick={() => setInnerTab('abertura')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    innerTab === 'abertura'
                      ? 'bg-white dark:bg-[#142338] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  Taxa de Abertura
                  <span className="font-mono tabular-nums opacity-80">
                    ({selectedStats.openRatePct.toFixed(1)}%)
                  </span>
                </button>
              </div>

              {/* TAB 1: CADENCE CONFIG & PERSONALIZED TEMPLATES */}
              {innerTab === 'templates' && activeStep && (
                <div className="p-4 space-y-5">
                  {/* Campaign Audience & Anti-Spam Rules */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        Nome da Campanha
                      </span>
                      <input
                        type="text"
                        value={draftCampaign.nome}
                        onChange={(e) =>
                          updateDraft((prev) => ({ ...prev, nome: e.target.value }))
                        }
                        maxLength={180}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs text-slate-900 dark:text-white"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        Intervalo anti-spam entre envios
                      </span>
                      <select
                        value={draftCampaign.intervaloEntreEnviosSeg}
                        onChange={(e) =>
                          updateDraft((prev) => ({
                            ...prev,
                            intervaloEntreEnviosSeg: Number(e.target.value),
                          }))
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs text-slate-900 dark:text-white tabular-nums"
                      >
                        <option value={6}>6 segundos (lote rápido)</option>
                        <option value={10}>10 segundos (recomendado)</option>
                        <option value={15}>15 segundos (conservador)</option>
                        <option value={25}>25 segundos (alta entregabilidade)</option>
                        <option value={45}>45 segundos (ultra seguro)</option>
                      </select>
                    </label>

                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        Região-alvo no Chile
                      </span>
                      <select
                        value={draftCampaign.regiaoAlvo}
                        onChange={(e) =>
                          updateDraft((prev) => ({ ...prev, regiaoAlvo: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs text-slate-900 dark:text-white"
                      >
                        {regionOptions.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        Nicho / Segmento-alvo
                      </span>
                      <select
                        value={draftCampaign.nichoAlvo}
                        onChange={(e) =>
                          updateDraft((prev) => ({ ...prev, nichoAlvo: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs text-slate-900 dark:text-white"
                      >
                        {nicheOptions.map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-5 pt-1 text-xs text-slate-700 dark:text-slate-300">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draftCampaign.pararAoResponder}
                        onChange={(e) =>
                          updateDraft((prev) => ({ ...prev, pararAoResponder: e.target.checked }))
                        }
                        className="rounded border-slate-300"
                      />
                      <span>Interromper cadência automaticamente quando o prospect responder</span>
                    </label>

                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draftCampaign.anexarPdfInstitucional}
                        onChange={(e) =>
                          updateDraft((prev) => ({
                            ...prev,
                            anexarPdfInstitucional: e.target.checked,
                          }))
                        }
                        className="rounded border-slate-300"
                      />
                      <span>
                        Anexar PDF institucional fixo
                        {pinnedAttachment ? ` (${pinnedAttachment.filename})` : ' (nenhum fixado)'}
                      </span>
                    </label>
                  </div>

                  {/* Step Timeline Bar */}
                  <div className="pt-3 border-t border-slate-200 dark:border-[#1E2E47] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        Sequência de Etapas ({draftCampaign.etapas.length}/5)
                      </p>
                      {draftCampaign.etapas.length < 5 && (
                        <button
                          type="button"
                          onClick={handleAddStep}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#142338] whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Adicionar Etapa
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {draftCampaign.etapas.map((step, idx) => (
                        <button
                          key={step.ordem}
                          type="button"
                          onClick={() => setActiveStepIdx(idx)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                            idx === activeStepIdx
                              ? 'bg-[#0B1F33] text-white dark:bg-[#C9A86A] dark:text-[#070E1C]'
                              : 'border border-slate-200 dark:border-[#243652] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#142338]'
                          }`}
                        >
                          <span>Etapa {step.ordem}</span>
                          <span className="font-mono tabular-nums opacity-80">
                            · {step.diasAposAnterior === 0 ? 'Imediato' : `D+${step.diasAposAnterior}`}
                          </span>
                        </button>
                      ))}
                    </div>

                    {/* Active Step Editor */}
                    <div className="pt-2 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <label className="sm:col-span-2 block space-y-1">
                          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                            Título da Etapa {activeStep.ordem}
                          </span>
                          <input
                            type="text"
                            value={activeStep.titulo}
                            onChange={(e) =>
                              updateDraft((prev) => ({
                                ...prev,
                                etapas: prev.etapas.map((s, i) =>
                                  i === activeStepIdx ? { ...s, titulo: e.target.value } : s,
                                ),
                              }))
                            }
                            maxLength={120}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs text-slate-900 dark:text-white"
                          />
                        </label>

                        <label className="block space-y-1">
                          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                            Aguardar (dias após anterior)
                          </span>
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min={0}
                              max={60}
                              value={activeStep.diasAposAnterior}
                              onChange={(e) =>
                                updateDraft((prev) => ({
                                  ...prev,
                                  etapas: prev.etapas.map((s, i) =>
                                    i === activeStepIdx
                                      ? {
                                          ...s,
                                          diasAposAnterior: Math.max(
                                            0,
                                            Math.min(60, Number(e.target.value) || 0),
                                          ),
                                        }
                                      : s,
                                  ),
                                }))
                              }
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs font-mono tabular-nums text-slate-900 dark:text-white"
                            />
                            {draftCampaign.etapas.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveStep(activeStepIdx)}
                                title="Remover esta etapa"
                                className="p-2 rounded-lg border border-slate-200 dark:border-[#243652] text-slate-500 hover:text-rose-600"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </label>
                      </div>

                      {/* Personalization Merge Variables Toolbar */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                            Inserir variável dinâmica ({activeFieldTarget === 'subject' ? 'no Assunto' : 'no Corpo'}):
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            Substituída automaticamente pelo nome e empresa de cada prospect
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {B2B_TEMPLATE_VARIABLES.map((v) => (
                            <button
                              key={v.token}
                              type="button"
                              title={`${v.label}: ${v.description}`}
                              onClick={() => handleInsertVariable(v.token)}
                              className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-[#243652] bg-slate-50 dark:bg-[#101C30] hover:border-[#C9A86A] text-[11px] font-mono text-slate-800 dark:text-slate-200 whitespace-nowrap"
                            >
                              {v.token}
                            </button>
                          ))}
                        </div>
                      </div>

                      <label className="block space-y-1">
                        <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          Assunto do Template
                        </span>
                        <input
                          ref={subjectInputRef}
                          type="text"
                          value={activeStep.assuntoTemplate}
                          onFocus={() => setActiveFieldTarget('subject')}
                          onChange={(e) =>
                            updateDraft((prev) => ({
                              ...prev,
                              etapas: prev.etapas.map((s, i) =>
                                i === activeStepIdx ? { ...s, assuntoTemplate: e.target.value } : s,
                              ),
                            }))
                          }
                          maxLength={260}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs text-slate-900 dark:text-white"
                        />
                      </label>

                      <label className="block space-y-1">
                        <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          Corpo do E-mail (com assinatura D&amp;M Integra Chile garantida)
                        </span>
                        <textarea
                          ref={bodyTextareaRef}
                          rows={9}
                          value={activeStep.corpoTemplate}
                          onFocus={() => setActiveFieldTarget('body')}
                          onChange={(e) =>
                            updateDraft((prev) => ({
                              ...prev,
                              etapas: prev.etapas.map((s, i) =>
                                i === activeStepIdx ? { ...s, corpoTemplate: e.target.value } : s,
                              ),
                            }))
                          }
                          maxLength={12000}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs leading-relaxed text-slate-900 dark:text-white font-sans"
                        />
                      </label>

                      {/* Live Personalized Preview */}
                      <div className="pt-3 border-t border-slate-200 dark:border-[#1E2E47] space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                            <Eye className="w-3.5 h-3.5 text-[#8A6A1D] dark:text-[#C9A86A]" />
                            Pré-visualização Personalizada
                          </div>
                          <select
                            value={previewProspectId}
                            onChange={(e) => setPreviewProspectId(e.target.value)}
                            className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-[11px] text-slate-800 dark:text-slate-200 max-w-xs"
                          >
                            <option value="__sample__">
                              Exemplo: {SAMPLE_PREVIEW_PROSPECT.responsavel} ({SAMPLE_PREVIEW_PROSPECT.empresa})
                            </option>
                            {prospects.slice(0, 40).map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.responsavel || 'Equipo'} · {p.empresa}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="rounded-lg bg-slate-50 dark:bg-[#08101D] border border-slate-200 dark:border-[#1E2E47] p-3.5 space-y-2">
                          <p className="text-xs font-semibold text-slate-900 dark:text-white">
                            <span className="text-slate-500 dark:text-slate-400 font-normal">
                              Assunto:{' '}
                            </span>
                            {renderedPreview.subject}
                          </p>
                          <pre className="text-xs leading-relaxed text-slate-700 dark:text-slate-200 whitespace-pre-wrap font-sans">
                            {renderedPreview.body}
                          </pre>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: EXECUTION QUEUE & AUTOMATION */}
              {innerTab === 'fila' && (
                <div className="p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-[#1E2E47]">
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                        Prontos para disparo imediato ({selectedEvaluation.readyNow.length})
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Cada e-mail recebe o nome do prospect personalizado e um pixel 1×1 exclusivo para rastrear aberturas.
                      </p>
                    </div>
                    <button
                      type="button"
                      data-testid="b2b-run-cadence-batch-btn"
                      disabled={
                        Boolean(runProgress) ||
                        draftCampaign.status !== 'ativa' ||
                        selectedEvaluation.readyNow.length === 0
                      }
                      onClick={() => void handleRunAutomatedBatch()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B1F33] text-white dark:bg-[#C9A86A] dark:text-[#070E1C] text-xs font-semibold whitespace-nowrap disabled:opacity-40"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Executar Cadência Automática ({selectedEvaluation.readyNow.length})
                    </button>
                  </div>

                  {!mailStatus?.ready && (
                    <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/20 px-3.5 py-2.5 flex items-start gap-2 text-[11px] text-amber-900 dark:text-amber-200">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        Envio automático direto ainda não configurado nos Secrets (SMTP Gmail, Brevo ou Resend). Você pode enviar etapa por etapa via Gmail Web abaixo ou ativar o envio automático para disparos cadenciados com pixel de abertura real.
                      </span>
                    </div>
                  )}

                  {selectedEvaluation.readyNow.length === 0 ? (
                    <div className="py-8 text-center space-y-1.5">
                      <CheckCircle2 className="w-6 h-6 mx-auto text-emerald-600 dark:text-emerald-400" />
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                        Nenhum prospect vencido para disparo agora nesta campanha.
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {selectedEvaluation.scheduled.length} agendado(s) para os próximos dias ·{' '}
                        {selectedEvaluation.completed.length} concluído(s) ·{' '}
                        {selectedEvaluation.pausedByReply.length} pausado(s) por resposta.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-[#18263D] border border-slate-200 dark:border-[#1E2E47] rounded-lg overflow-hidden">
                      {selectedEvaluation.readyNow.map((entry) => {
                        const isBusy = sendingSingleId === entry.prospect.id;
                        return (
                          <div
                            key={entry.prospect.id}
                            className="px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-[#101C30]"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex items-baseline gap-2 flex-wrap">
                                <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                  {entry.prospect.empresa}
                                </p>
                                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                  · {entry.prospect.responsavel || 'Equipo Directivo'}
                                </span>
                              </div>
                              <p className="text-[11px] font-mono text-slate-600 dark:text-slate-300 truncate">
                                {entry.prospect.email}
                              </p>
                              <p className="text-[11px] text-amber-700 dark:text-amber-300">
                                {entry.reason}
                              </p>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {mailStatus?.ready ? (
                                <button
                                  type="button"
                                  disabled={isBusy || Boolean(runProgress)}
                                  onClick={() => void handleSendSingleNow(entry)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1F33] text-white dark:bg-[#C9A86A] dark:text-[#070E1C] text-xs font-semibold whitespace-nowrap disabled:opacity-40"
                                >
                                  {isBusy ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <Send className="w-3.5 h-3.5" />
                                  )}
                                  Disparar Etapa {entry.nextStep?.ordem}
                                </button>
                              ) : (
                                (() => {
                                  const rendered = entry.nextStep
                                    ? renderB2BCadenceTemplate(entry.nextStep, entry.prospect)
                                    : { subject: '', body: '' };
                                  const gmailHref = buildGmailComposeUrl({
                                    to: entry.prospect.email,
                                    cc: entry.prospect.cc,
                                    subject: rendered.subject,
                                    body: rendered.body,
                                  });
                                  return (
                                    <a
                                      href={gmailHref}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={() => void handleRegisterAssistedGmailSend(entry)}
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#142338] whitespace-nowrap"
                                    >
                                      <ExternalLink className="w-3.5 h-3.5" />
                                      Abrir no Gmail &amp; Registrar
                                    </a>
                                  );
                                })()
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Upcoming Scheduled & Paused Summary */}
                  {selectedEvaluation.scheduled.length > 0 && (
                    <div className="pt-2 space-y-2">
                      <p className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                        Agendados na janela da cadência ({selectedEvaluation.scheduled.length})
                      </p>
                      <div className="divide-y divide-slate-100 dark:divide-[#18263D] border border-slate-200 dark:border-[#1E2E47] rounded-lg overflow-hidden">
                        {selectedEvaluation.scheduled.slice(0, 12).map((entry) => (
                          <div
                            key={entry.prospect.id}
                            className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <span className="font-semibold text-slate-800 dark:text-slate-100">
                                {entry.prospect.empresa}
                              </span>{' '}
                              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                · {entry.prospect.email}
                              </span>
                            </div>
                            <span className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                              em {entry.daysRemaining}d · Etapa {entry.nextStep?.ordem}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedEvaluation.pausedByReply.length > 0 && (
                    <div className="pt-1 flex items-center gap-2 text-[11px] text-emerald-700 dark:text-emerald-400">
                      <UserCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {selectedEvaluation.pausedByReply.length} prospect(s) já responderam ou foram convertidos e foram removidos automaticamente dos próximos follow-ups.
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: OPEN RATE TRACKING & PER-STEP ANALYTICS */}
              {innerTab === 'abertura' && (
                <div className="p-4 space-y-5">
                  {/* Overall Campaign Open Rate Bar */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                          Desempenho de Abertura da Campanha
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Rastreamento automático via pixel transparente 1×1 incorporado em cada envio SMTP, Brevo ou Resend.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleRefreshTracking()}
                        disabled={loadingTracking}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#243652] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#142338] whitespace-nowrap"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${loadingTracking ? 'animate-spin' : ''}`} />
                        Atualizar Aberturas
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-3 pt-1">
                      <div className="py-2.5 px-3 rounded-lg bg-slate-50 dark:bg-[#0A1322] border border-slate-200 dark:border-[#1E2E47]">
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">Enviados</p>
                        <p className="text-lg font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                          {selectedStats.sentCount}
                        </p>
                      </div>
                      <div className="py-2.5 px-3 rounded-lg bg-slate-50 dark:bg-[#0A1322] border border-slate-200 dark:border-[#1E2E47]">
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Aberturas Únicas
                        </p>
                        <p className="text-lg font-bold text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5">
                          {selectedStats.uniqueOpens}{' '}
                          <span className="text-[11px] font-normal text-slate-500">
                            ({selectedStats.totalOpens} total)
                          </span>
                        </p>
                      </div>
                      <div className="py-2.5 px-3 rounded-lg bg-slate-50 dark:bg-[#0A1322] border border-slate-200 dark:border-[#1E2E47]">
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Taxa de Abertura
                        </p>
                        <p className="text-lg font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                          {selectedStats.openRatePct.toFixed(1)}%
                        </p>
                      </div>
                    </div>

                    <div className="h-2 rounded-full bg-slate-100 dark:bg-[#142338] overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 dark:bg-emerald-400 transition-all duration-300"
                        style={{ width: `${Math.min(100, selectedStats.openRatePct)}%` }}
                      />
                    </div>
                  </div>

                  {/* Per-Step Breakdown Table */}
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                      Taxa de Abertura por Etapa da Cadência
                    </h4>
                    <div className="overflow-x-auto border border-slate-200 dark:border-[#1E2E47] rounded-lg">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-[#1E2E47] bg-slate-50 dark:bg-[#0A1322] text-[11px] text-slate-500 dark:text-slate-400">
                            <th className="py-2 px-3 font-semibold">Etapa</th>
                            <th className="py-2 px-3 font-semibold text-right">Enviados</th>
                            <th className="py-2 px-3 font-semibold text-right">Únicos</th>
                            <th className="py-2 px-3 font-semibold text-right">Leituras</th>
                            <th className="py-2 px-3 font-semibold text-right">Abertura</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-[#18263D]">
                          {draftCampaign.etapas.map((step) => {
                            const stat = selectedStats.byStep.find(
                              (b) => b.stepOrder === step.ordem,
                            );
                            const sent = stat?.sentCount || 0;
                            const unique = stat?.uniqueOpens || 0;
                            const total = stat?.totalOpens || 0;
                            const pct = stat?.openRatePct || 0;
                            return (
                              <tr key={step.ordem}>
                                <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-white">
                                  Etapa {step.ordem} · {step.titulo}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                                  {sent}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                                  {unique}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                                  {total}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                                  {pct.toFixed(1)}%
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Individual Recipient Open Tracking Log */}
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                      Histórico Individual de Disparos &amp; Leituras ({selectedCampaignDeliveries.length})
                    </h4>

                    {selectedCampaignDeliveries.length === 0 ? (
                      <div className="rounded-lg border border-slate-200 dark:border-[#1E2E47] p-6 text-center text-[11px] text-slate-500 dark:text-slate-400">
                        Nenhum disparo rastreado ainda nesta campanha. Execute a cadência na aba &ldquo;Fila &amp; Execução&rdquo; para acompanhar aberturas por destinatário em tempo real.
                      </div>
                    ) : (
                      <div className="overflow-x-auto border border-slate-200 dark:border-[#1E2E47] rounded-lg">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-slate-200 dark:border-[#1E2E47] bg-slate-50 dark:bg-[#0A1322] text-[11px] text-slate-500 dark:text-slate-400">
                              <th className="py-2 px-3 font-semibold">Prospect / Empresa</th>
                              <th className="py-2 px-3 font-semibold">Etapa</th>
                              <th className="py-2 px-3 font-semibold">Enviado em</th>
                              <th className="py-2 px-3 font-semibold">Status de Abertura</th>
                              <th className="py-2 px-3 font-semibold text-right">Ação</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-[#18263D]">
                            {selectedCampaignDeliveries.map((rec) => {
                              const opened = rec.openCount > 0;
                              return (
                                <tr key={rec.token}>
                                  <td className="py-2.5 px-3">
                                    <p className="font-semibold text-slate-900 dark:text-white">
                                      {rec.prospectEmpresa || rec.to}
                                    </p>
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                                      {rec.prospectName} · {rec.to}
                                    </p>
                                  </td>
                                  <td className="py-2.5 px-3 text-[11px] text-slate-700 dark:text-slate-300 whitespace-nowrap">
                                    Etapa {rec.stepOrder}
                                  </td>
                                  <td className="py-2.5 px-3 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                                    {formatDateTimePt(rec.sentAt)}
                                  </td>
                                  <td className="py-2.5 px-3 text-[11px]">
                                    {opened ? (
                                      <div className="space-y-0.5">
                                        <span className="font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                                          Aberto ({rec.openCount}x)
                                        </span>
                                        <p className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                                          {formatDateTimePt(rec.lastOpenedAt)}
                                          {rec.lastClientFamily ? ` · ${rec.lastClientFamily}` : ''}
                                        </p>
                                      </div>
                                    ) : (
                                      <span className="text-slate-500 dark:text-slate-400">
                                        Aguardando abertura
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                    <button
                                      type="button"
                                      disabled={testingPixelToken === rec.token}
                                      onClick={() => void handleTestPixelOpen(rec.token)}
                                      className="text-[11px] font-semibold text-[#0B1F33] dark:text-[#C9A86A] hover:underline disabled:opacity-40"
                                    >
                                      {testingPixelToken === rec.token
                                        ? 'Testando...'
                                        : 'Testar pixel'}
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
