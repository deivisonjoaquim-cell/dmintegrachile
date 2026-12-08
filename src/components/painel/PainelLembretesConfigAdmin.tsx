import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CalendarClock,
  CheckCircle2,
  Clock,
  Eye,
  FolderOpen,
  History,
  Loader2,
  Lock,
  Mail,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Send,
  Server,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  fetchEmailAutomationHealth,
  sendExpirationReminderEmails,
  sendTestReminderEmailClient,
  syncEmailReminderScheduleClient,
  verifySmtpConnectionClient,
  type EmailSchedulerStatusResponse,
  type EmailServiceHealth,
} from '../../services/emailReminderClient';
import {
  fetchEmailReminderPolicyAdmin,
  saveEmailReminderPolicyAdmin,
} from '../../services/emailReminderPolicyService';
import type {
  Case,
  CaseDocument,
  Client,
  CommunicationLog,
  Deadline,
  Dependent,
  EmailReminderSchedulePolicy,
  EmpresaConfig,
  UserProfile,
  VisaRequirement,
} from '../../types/domain';
import {
  ALERT_THRESHOLD_PRESETS,
  buildScheduledReminderQueue,
  computeNextReminderRunIso,
  DEFAULT_EMAIL_REMINDER_POLICY,
  EMAIL_REMINDER_FREQUENCY_OPTIONS,
  EMAIL_REMINDER_TIMEZONE_OPTIONS,
  EMAIL_TEMPLATE_PRESETS,
  getMaxAlertWindowDays,
  normalizeAlertThresholds,
  renderEmailTemplatePreview,
  validateEmailReminderPolicy,
} from '../../utils/emailReminderSchedule';
import { formatDateBR } from '../../utils/formatters';

interface PainelLembretesConfigAdminProps {
  userProfile: UserProfile;
  empresa: EmpresaConfig;
  docs: CaseDocument[];
  cases: Case[];
  clients: Client[];
  dependents?: Dependent[];
  visaRequirements?: VisaRequirement[];
  deadlines?: Deadline[];
  communicationLogs: CommunicationLog[];
  onOpenCase: (caseId: string) => void;
  onEmailLogsCreated?: (logs: CommunicationLog[]) => void;
}

type QueueFilter = 'todos' | 'scheduled' | 'cooldown' | 'missing_email';

const TEMPLATE_VARIABLES = [
  { token: '{{documento}}', label: 'Documento' },
  { token: '{{dias}}', label: 'Dias restantes' },
  { token: '{{cliente}}', label: 'Cliente' },
  { token: '{{validade}}', label: 'Data de validade' },
  { token: '{{processo}}', label: 'Processo' },
  { token: '{{empresa}}', label: 'Empresa' },
] as const;

function formatDateTimeShortBR(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const PainelLembretesConfigAdmin: React.FC<PainelLembretesConfigAdminProps> = ({
  userProfile,
  empresa,
  docs,
  cases,
  clients,
  dependents = [],
  visaRequirements = [],
  deadlines = [],
  communicationLogs,
  onOpenCase,
  onEmailLogsCreated,
}) => {
  const [policy, setPolicy] = useState<EmailReminderSchedulePolicy>(DEFAULT_EMAIL_REMINDER_POLICY);
  const [loadingPolicy, setLoadingPolicy] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const [emailHealth, setEmailHealth] = useState<EmailServiceHealth | null>(null);
  const [loadingHealth, setLoadingHealth] = useState(true);
  const [schedulerState, setSchedulerState] = useState<EmailSchedulerStatusResponse | null>(null);

  const [verifyingSmtp, setVerifyingSmtp] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [testEmailTarget, setTestEmailTarget] = useState(userProfile.email || empresa.email || '');

  const [customThresholdInput, setCustomThresholdInput] = useState('');
  const [queueFilter, setQueueFilter] = useState<QueueFilter>('todos');
  const [queueSearch, setQueueSearch] = useState('');
  const [batchBusy, setBatchBusy] = useState(false);
  const [sendingSingleId, setSendingSingleId] = useState<string | null>(null);
  const [previewBusy, setPreviewBusy] = useState(false);

  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'warning' | 'error';
    text: string;
  } | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [previewModal, setPreviewModal] = useState<{
    subject: string;
    to: string;
    html: string;
  } | null>(null);

  const brandName = empresa.nome_empresa || 'D&M Integra Chile – Relocation & Assessoria';

  const loadHealth = useCallback(async () => {
    setLoadingHealth(true);
    try {
      const health = await fetchEmailAutomationHealth();
      setEmailHealth(health);
      if (health.scheduler) {
        setSchedulerState(health.scheduler);
      }
    } finally {
      setLoadingHealth(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    setLoadingPolicy(true);
    void Promise.all([
      fetchEmailReminderPolicyAdmin().catch(() => DEFAULT_EMAIL_REMINDER_POLICY),
      fetchEmailAutomationHealth().catch(() => null),
    ]).then(([loadedPolicy, health]) => {
      if (!active) return;
      setPolicy(loadedPolicy);
      setLoadingPolicy(false);
      if (health) {
        setEmailHealth(health);
        if (health.scheduler) {
          setSchedulerState(health.scheduler);
        }
      }
      setLoadingHealth(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const updatePolicy = useCallback(
    (updater: (prev: EmailReminderSchedulePolicy) => EmailReminderSchedulePolicy) => {
      setPolicy((prev) => updater(prev));
      setDirty(true);
      setValidationErrors([]);
    },
    [],
  );

  const queueSummary = useMemo(
    () =>
      buildScheduledReminderQueue({
        policy,
        docs,
        cases,
        clients,
        dependents,
        visaRequirements,
        deadlines,
        communicationLogs,
      }),
    [policy, docs, cases, clients, dependents, visaRequirements, deadlines, communicationLogs],
  );

  const maxAlertWindow = useMemo(() => getMaxAlertWindowDays(policy), [policy]);

  const computedNextRunIso = useMemo(
    () => (policy.enabled ? computeNextReminderRunIso(policy) : null),
    [policy],
  );

  const effectiveNextRunIso = schedulerState?.nextRunAt || computedNextRunIso;

  const filteredQueueItems = useMemo(() => {
    const base =
      queueFilter === 'scheduled'
        ? queueSummary.readyToSend
        : queueFilter === 'cooldown'
          ? queueSummary.inCooldown
          : queueFilter === 'missing_email'
            ? queueSummary.missingEmail
            : queueSummary.items;

    const q = queueSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter((entry) => {
      const hay = `${entry.item.doc.nomeDocumento} ${entry.item.client?.nomeCompleto || ''} ${entry.recipientEmail} ${entry.item.caseObj.titulo}`.toLowerCase();
      return hay.includes(q);
    });
  }, [queueSummary, queueFilter, queueSearch]);

  const recentEmailLogs = useMemo(
    () =>
      communicationLogs
        .filter((log) => log.canal === 'E-mail')
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
        .slice(0, 6),
    [communicationLogs],
  );

  const livePreviewSample = useMemo(() => {
    const sample = queueSummary.readyToSend[0] || queueSummary.items[0];
    if (sample) {
      return {
        clientName: sample.item.client?.nomeCompleto || 'Cliente',
        clientEmail: sample.recipientEmail || 'cliente@exemplo.com',
        documentName: sample.item.doc.nomeDocumento,
        daysRemaining: sample.item.daysRemaining,
        expirationDateBR: sample.item.dataValidadeBR,
        caseTitle: sample.item.caseObj.titulo,
        statusLabel: sample.item.statusLabel,
        isRealData: true,
      };
    }
    return {
      clientName: 'Mariana Costa',
      clientEmail: 'mariana.costa@exemplo.com',
      documentName: 'Certidão de Antecedentes Criminais (Polícia Federal)',
      daysRemaining: policy.alertThresholdsDays[0] ?? 30,
      expirationDateBR: formatDateBR(new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10)),
      caseTitle: 'Residência Temporal Mercosul — Chile',
      statusLabel: `Expira em ${policy.alertThresholdsDays[0] ?? 30} dias`,
      isRealData: false,
    };
  }, [queueSummary, policy.alertThresholdsDays]);

  const liveRenderedPreview = useMemo(
    () =>
      renderEmailTemplatePreview({
        subjectTemplate: policy.subjectTemplate,
        introTemplate: policy.introTemplate,
        clientName: livePreviewSample.clientName,
        documentName: livePreviewSample.documentName,
        daysRemaining: livePreviewSample.daysRemaining,
        expirationDateBR: livePreviewSample.expirationDateBR,
        caseTitle: livePreviewSample.caseTitle,
        brandName,
      }),
    [policy.subjectTemplate, policy.introTemplate, livePreviewSample, brandName],
  );

  const handleToggleThreshold = (days: number) => {
    updatePolicy((prev) => {
      const exists = prev.alertThresholdsDays.includes(days);
      const next = exists
        ? prev.alertThresholdsDays.filter((d) => d !== days)
        : [...prev.alertThresholdsDays, days];
      return {
        ...prev,
        alertThresholdsDays: next.length > 0 ? normalizeAlertThresholds(next) : [days],
      };
    });
  };

  const handleAddCustomThreshold = () => {
    const parsed = Math.round(Number(customThresholdInput));
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 180) {
      setFeedback({
        tone: 'warning',
        text: 'Informe um número entre 1 e 180 dias para adicionar uma janela de alerta.',
      });
      return;
    }
    updatePolicy((prev) => ({
      ...prev,
      alertThresholdsDays: normalizeAlertThresholds([...prev.alertThresholdsDays, parsed]),
    }));
    setCustomThresholdInput('');
    setFeedback(null);
  };

  const handleInsertVariable = (field: 'subjectTemplate' | 'introTemplate', token: string) => {
    updatePolicy((prev) => {
      const current = prev[field] || '';
      const sep = current.endsWith(' ') || current.length === 0 ? '' : ' ';
      return {
        ...prev,
        [field]: `${current}${sep}${token}`,
      };
    });
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = EMAIL_TEMPLATE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    updatePolicy((prev) => ({
      ...prev,
      subjectTemplate: preset.subjectTemplate,
      introTemplate: preset.introTemplate,
    }));
  };

  const handleResetDefaults = () => {
    setPolicy({
      ...DEFAULT_EMAIL_REMINDER_POLICY,
      updatedAt: new Date().toISOString(),
    });
    setDirty(true);
    setValidationErrors([]);
    setFeedback({
      tone: 'warning',
      text: 'Valores padrão restaurados no formulário. Clique em "Salvar & Agendar" para aplicar.',
    });
  };

  const handleSaveAndSchedule = async () => {
    if (saving) return;
    const errors = validateEmailReminderPolicy(policy);
    if (errors.length > 0) {
      setValidationErrors(errors);
      setFeedback({ tone: 'error', text: errors[0] });
      return;
    }

    setSaving(true);
    setFeedback(null);
    setValidationErrors([]);
    try {
      const saved = await saveEmailReminderPolicyAdmin(policy, userProfile);
      setPolicy(saved);
      setDirty(false);

      let syncNote = '';
      try {
        const synced = await syncEmailReminderScheduleClient({
          policy: saved,
          items: queueSummary.readyToSend.map((q) => q.item),
          communicationLogs,
          brandName,
        });
        setSchedulerState(synced.scheduler);
        setEmailHealth((prev) =>
          prev
            ? { ...prev, smtpConfigured: synced.smtpConfigured, scheduler: synced.scheduler }
            : prev,
        );
        syncNote = saved.enabled
          ? synced.smtpConfigured
            ? ` Agendador SMTP sincronizado no servidor (${queueSummary.readyToSend.length} item(ns) na fila · próximo ciclo ${formatDateTimeShortBR(synced.scheduler.nextRunAt)}).`
            : ' Agendamento salvo e sincronizado, aguardando GMAIL_USER + GMAIL_APP_PASSWORD (ou SMTP_HOST, SMTP_USER e SMTP_PASS) nas variáveis do servidor para disparar.'
          : ' Agendamento salvo e pausado no servidor.';
      } catch (syncErr) {
        syncNote =
          syncErr instanceof Error
            ? ` Política salva no Firestore; aviso ao sincronizar agendador: ${syncErr.message}`
            : ' Política salva no Firestore.';
      }

      setFeedback({
        tone: saved.enabled && emailHealth?.smtpConfigured === false ? 'warning' : 'success',
        text: `Configuração de lembretes automáticos salva com sucesso.${syncNote}`,
      });
    } catch (err) {
      setFeedback({
        tone: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Não foi possível salvar a configuração de lembretes.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleVerifySmtp = async () => {
    if (verifyingSmtp) return;
    setVerifyingSmtp(true);
    setFeedback(null);
    try {
      const res = await verifySmtpConnectionClient();
      setEmailHealth((prev) => ({
        ok: res.ok,
        smtpConfigured: res.smtpConfigured,
        hostConfigured: prev?.hostConfigured ?? res.smtpConfigured,
        host: prev?.host || (res.hostLabel !== 'Não configurado' ? res.hostLabel.split(':')[0] : ''),
        port: res.port,
        secure: res.secure,
        from: prev?.from,
        replyTo: prev?.replyTo,
        missingVars: res.smtpConfigured ? [] : prev?.missingVars,
        alertDays: res.alertDays,
        cooldownDays: res.cooldownDays,
        scheduler: prev?.scheduler,
      }));
      setFeedback({
        tone: res.ok ? 'success' : res.smtpConfigured ? 'error' : 'warning',
        text: res.message,
      });
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Erro ao testar conexão SMTP.',
      });
    } finally {
      setVerifyingSmtp(false);
    }
  };

  const handleSendTestEmail = async () => {
    if (sendingTest) return;
    const target = testEmailTarget.trim();
    if (!target || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(target)) {
      setFeedback({
        tone: 'error',
        text: 'Informe um endereço de e-mail válido para enviar o teste SMTP.',
      });
      return;
    }
    setSendingTest(true);
    setFeedback(null);
    try {
      const res = await sendTestReminderEmailClient({
        toEmail: target,
        brandName,
        subjectTemplate: policy.subjectTemplate,
        introTemplate: policy.introTemplate,
        alertDays: maxAlertWindow,
      });
      setFeedback({
        tone: res.ok ? 'success' : res.smtpConfigured ? 'error' : 'warning',
        text: res.message,
      });
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Falha ao enviar e-mail de teste SMTP.',
      });
    } finally {
      setSendingTest(false);
    }
  };

  const handleOpenHtmlPreview = async () => {
    if (previewBusy) return;
    const sourceItems =
      queueSummary.readyToSend.length > 0
        ? queueSummary.readyToSend.map((q) => q.item)
        : queueSummary.items.map((q) => q.item);
    if (sourceItems.length === 0) {
      setFeedback({
        tone: 'warning',
        text: `Nenhum documento com vencimento dentro de ${maxAlertWindow} dias para gerar a prévia HTML completa.`,
      });
      return;
    }
    setPreviewBusy(true);
    setFeedback(null);
    try {
      const res = await sendExpirationReminderEmails({
        items: sourceItems,
        communicationLogs,
        brandName,
        previewOnly: true,
        alertDaysOverride: maxAlertWindow,
        cooldownDaysOverride: policy.cooldownDays,
        subjectTemplate: policy.subjectTemplate,
        introTemplate: policy.introTemplate,
      });
      if (res.previewHtml) {
        setPreviewModal({
          subject: res.previewSubject || liveRenderedPreview.subject,
          to: res.previewTo || livePreviewSample.clientEmail,
          html: res.previewHtml,
        });
      } else {
        setFeedback({
          tone: 'warning',
          text: res.warning || 'Não foi possível gerar a prévia HTML completa.',
        });
      }
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Erro ao gerar prévia HTML do e-mail.',
      });
    } finally {
      setPreviewBusy(false);
    }
  };

  const handleDispatchNow = async (singleItemId?: string) => {
    if (batchBusy || sendingSingleId) return;
    const targets = singleItemId
      ? queueSummary.items.filter((q) => q.item.doc.id === singleItemId).map((q) => q.item)
      : queueSummary.readyToSend.map((q) => q.item);

    if (targets.length === 0) {
      setFeedback({
        tone: 'warning',
        text: 'Nenhum documento elegível fora do intervalo anti-spam para disparo neste momento.',
      });
      return;
    }

    if (singleItemId) {
      setSendingSingleId(singleItemId);
    } else {
      setBatchBusy(true);
    }
    setFeedback(null);

    try {
      const res = await sendExpirationReminderEmails({
        items: targets,
        communicationLogs,
        brandName,
        copyConsultant: policy.copyConsultant,
        copyCustomEmail: policy.copyCustomEmail,
        forceSend: Boolean(singleItemId),
        alertDaysOverride: maxAlertWindow,
        cooldownDaysOverride: policy.cooldownDays,
        subjectTemplate: policy.subjectTemplate,
        introTemplate: policy.introTemplate,
      });

      if (res.createdLogs.length > 0) {
        onEmailLogsCreated?.(res.createdLogs);
        setFeedback({
          tone: 'success',
          text: `Disparo SMTP concluído: ${res.sentEmails} e-mail(s) enviado(s) cobrindo ${res.coveredDocs} documento(s)/visto(s).`,
        });
      } else if (!res.smtpConfigured) {
        setFeedback({
          tone: 'warning',
          text:
            res.warning ||
            'Credenciais de e-mail pendentes neste servidor (defina GMAIL_USER e GMAIL_APP_PASSWORD ou SMTP_HOST, SMTP_USER e SMTP_PASS).',
        });
      } else {
        setFeedback({
          tone: res.failedCount > 0 ? 'error' : 'warning',
          text:
            res.outcomes[0]?.reason ||
            res.warning ||
            'Nenhum e-mail elegível enviado neste disparo.',
        });
      }
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Falha ao disparar lembretes via SMTP.',
      });
    } finally {
      setBatchBusy(false);
      setSendingSingleId(null);
    }
  };

  const allThresholdOptions = useMemo(() => {
    const merged = new Set<number>([...ALERT_THRESHOLD_PRESETS, ...policy.alertThresholdsDays]);
    return Array.from(merged).sort((a, b) => b - a);
  }, [policy.alertThresholdsDays]);

  const smtpConfigured = Boolean(emailHealth?.smtpConfigured);
  const missingVars = emailHealth?.missingVars || [];

  return (
    <div className="space-y-6">
      {/* Cabeçalho Editorial + Strip de Status Inline (sem pills estáticas) */}
      <section className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#8C6D14] dark:text-[#E5C77B]">
              <BellRing className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Automação Administrativa · Nodemailer SMTP (.env)</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Configuração de Lembretes Automáticos de Expiração
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-3xl">
              Defina as janelas de antecedência, horário de disparo e modelo de mensagem para alertar clientes sobre vencimento de documentos, passaportes e vistos usando as credenciais SMTP protegidas no arquivo <code className="font-mono text-xs text-slate-900 dark:text-[#E5C77B]">.env</code> do servidor.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={batchBusy || queueSummary.readyToSend.length === 0}
              onClick={() => void handleDispatchNow()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-[#1E2E47] bg-slate-50 dark:bg-[#142034] text-xs font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#1B2B46] disabled:opacity-50 whitespace-nowrap transition-colors"
            >
              {batchBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              Disparar Fila Agora ({queueSummary.readyToSend.length})
            </button>
            <button
              type="button"
              disabled={saving || loadingPolicy}
              onClick={() => void handleSaveAndSchedule()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50 whitespace-nowrap"
              style={{ backgroundColor: 'var(--color-primary)' }}
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              {saving ? 'Salvando...' : 'Salvar & Agendar Automação'}
            </button>
          </div>
        </div>

        {/* KPI Strip com tipografia tabular e separadores limpos */}
        <div className="pt-4 border-t border-slate-200 dark:border-[#1E2E47] grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-0.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400">
              Agendador
            </p>
            <p
              className={`text-sm font-bold ${
                policy.enabled
                  ? 'text-[#146B43] dark:text-emerald-400'
                  : 'text-[#8C6D14] dark:text-amber-400'
              }`}
            >
              {policy.enabled ? 'Ativo' : 'Pausado'}
              {dirty && (
                <span className="ml-1.5 text-xs font-medium text-[#8C6D14] dark:text-[#E5C76B]">
                  · alterações pendentes
                </span>
              )}
            </p>
          </div>

          <div className="space-y-0.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4A5A6D] dark:text-slate-400">
              Próximo Disparo
            </p>
            <p className="text-sm font-bold text-[#0B1F33] dark:text-white tabular-nums">
              {policy.enabled ? formatDateTimeShortBR(effectiveNextRunIso) : 'Desativado'}
            </p>
          </div>

          <div className="space-y-0.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4A5A6D] dark:text-slate-400">
              Fila Elegível (≤ {maxAlertWindow}d)
            </p>
            <p className="text-sm font-bold text-[#0B1F33] dark:text-white tabular-nums">
              {queueSummary.readyToSend.length} pronto(s){' '}
              <span className="font-normal text-xs text-[#4A5A6D] dark:text-slate-400">
                · {queueSummary.inCooldown.length} em cooldown
              </span>
            </p>
          </div>

          <div className="space-y-0.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4A5A6D] dark:text-slate-400">
              Servidor SMTP (.env)
            </p>
            <p
              className={`text-sm font-bold ${
                loadingHealth
                  ? 'text-[#4A5A6D] dark:text-slate-400'
                  : smtpConfigured
                    ? 'text-[#146B43] dark:text-emerald-400'
                    : 'text-[#B45309] dark:text-amber-400'
              }`}
            >
              {loadingHealth
                ? 'Verificando...'
                : smtpConfigured
                  ? `Conectável (${emailHealth?.host || 'SMTP'}:${emailHealth?.port || 587})`
                  : emailHealth?.error
                    ? 'Erro ao consultar servidor'
                    : 'Variáveis .env pendentes'}
            </p>
          </div>
        </div>

        {feedback && (
          <div
            role={feedback.tone === 'error' ? 'alert' : 'status'}
            className={`rounded-lg border px-3.5 py-2.5 text-xs flex items-center justify-between gap-3 ${
              feedback.tone === 'success'
                ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'
                : feedback.tone === 'warning'
                  ? 'border-amber-200 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200'
                  : 'border-red-200 dark:border-red-800 bg-red-50/80 dark:bg-red-950/40 text-red-900 dark:text-red-200'
            }`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="font-semibold underline shrink-0"
            >
              Fechar
            </button>
          </div>
        )}

        {validationErrors.length > 1 && (
          <ul className="list-disc pl-5 text-xs text-red-700 dark:text-red-300 space-y-0.5">
            {validationErrors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        )}
      </section>

      {/* Grid Principal: Esquerda (SMTP .env + Regras) · Direita (Modelo + Prévia) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Coluna Esquerda (7 cols) */}
        <div className="xl:col-span-7 space-y-6">
          {/* Card 1: Credenciais SMTP do Servidor (.env) */}
          <section className="bg-white dark:bg-[#0D1E31] border border-[#E5DFD2] dark:border-[#1C324B] rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Server className="w-4 h-4 text-[var(--color-primary)] dark:text-[#E5C76B] shrink-0" aria-hidden="true" />
                <div>
                  <h2 className="text-base font-bold text-[#0B1F33] dark:text-white">
                    Credenciais SMTP do Servidor (.env)
                  </h2>
                  <p className="text-xs text-[#4A5A6D] dark:text-slate-400">
                    Leitura exclusiva no backend — senhas nunca são expostas ou editadas no navegador.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void loadHealth()}
                disabled={loadingHealth}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E5DFD2] dark:border-[#1C324B] text-xs font-semibold text-[#4A5A6D] dark:text-slate-300 hover:bg-[#FAF9F6] dark:hover:bg-[#142942] self-start sm:self-auto whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${loadingHealth ? 'animate-spin' : ''}`} />
                Atualizar Status
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs border-y border-[#E5DFD2] dark:border-[#1C324B] py-3.5">
              <div>
                <span className="text-[#4A5A6D] dark:text-slate-400 block">Servidor (SMTP_HOST)</span>
                <span className="font-mono font-semibold text-[#0B1F33] dark:text-slate-100">
                  {emailHealth?.host || 'Não definido no .env'}
                </span>
              </div>
              <div>
                <span className="text-[#4A5A6D] dark:text-slate-400 block">Porta &amp; Criptografia</span>
                <span className="font-mono font-semibold text-[#0B1F33] dark:text-slate-100 tabular-nums">
                  {emailHealth?.port || 587} · {emailHealth?.secure ? 'SSL/TLS direto' : 'STARTTLS'}
                </span>
              </div>
              <div>
                <span className="text-[#4A5A6D] dark:text-slate-400 block">Remetente (SMTP_FROM)</span>
                <span className="font-medium text-[#0B1F33] dark:text-slate-100 break-all">
                  {emailHealth?.from || 'D&M Integra Chile <noreply@dmintegrachile.com>'}
                </span>
              </div>
              <div>
                <span className="text-[#4A5A6D] dark:text-slate-400 block">Autenticação (SMTP_USER / SMTP_PASS)</span>
                <span className="inline-flex items-center gap-1 font-semibold text-[#0B1F33] dark:text-slate-100">
                  <Lock className="w-3 h-3 text-[#8C6D14] dark:text-[#E5C76B]" aria-hidden="true" />
                  {smtpConfigured ? 'Protegidas no .env do servidor' : 'Aguardando definição no .env'}
                </span>
              </div>
            </div>

            {!loadingHealth && !smtpConfigured && emailHealth?.error && (
              <div className="rounded-lg border border-red-200 dark:border-red-800/70 bg-red-50/70 dark:bg-red-950/30 px-3.5 py-2.5 text-xs text-red-900 dark:text-red-200 space-y-1">
                <p className="font-semibold">Não foi possível consultar o servidor SMTP</p>
                <p>{emailHealth.error}</p>
              </div>
            )}

            {!loadingHealth && !smtpConfigured && !emailHealth?.error && (
              <div className="rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200 space-y-1">
                <p className="font-semibold">
                  Credenciais de e-mail pendentes neste servidor:{' '}
                  <code className="font-mono">
                    {missingVars.length > 0 ? missingVars.join(', ') : 'GMAIL_USER + GMAIL_APP_PASSWORD (ou SMTP_HOST, SMTP_USER, SMTP_PASS)'}
                  </code>
                </p>
                <p className="text-amber-800/90 dark:text-amber-300/90">
                  Se você já salvou <code className="font-mono">GMAIL_USER</code> e <code className="font-mono">GMAIL_APP_PASSWORD</code> nos Secrets do AI Studio, lembre-se de republicar o app publicado (ou adicionar as mesmas variáveis em Settings &gt; Environment Variables na Vercel, se estiver acessando pelo domínio publicado).
                </p>
              </div>
            )}

            {/* Barra de Diagnóstico & E-mail de Teste */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-1">
              <div className="relative flex-1 min-w-0">
                <Mail className="w-3.5 h-3.5 text-[#4A5A6D] dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  value={testEmailTarget}
                  onChange={(e) => setTestEmailTarget(e.target.value)}
                  placeholder="Destinatário para e-mail de teste..."
                  aria-label="E-mail de destino para teste SMTP"
                  className="w-full pl-8 pr-3 py-2 rounded-lg border border-[#E5DFD2] dark:border-[#1C324B] bg-[#FAF9F6] dark:bg-[#091524] text-xs text-[#0B1F33] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]/30"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={verifyingSmtp}
                  onClick={() => void handleVerifySmtp()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5DFD2] dark:border-[#1C324B] bg-white dark:bg-[#142942] text-xs font-semibold text-[#0B1F33] dark:text-slate-100 hover:bg-[#FAF9F6] dark:hover:bg-[#1B3554] disabled:opacity-50 whitespace-nowrap"
                >
                  {verifyingSmtp ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <ShieldCheck className="w-3.5 h-3.5 text-[#146B43] dark:text-emerald-400" />
                  )}
                  Testar Conexão SMTP
                </button>
                <button
                  type="button"
                  disabled={sendingTest}
                  onClick={() => void handleSendTestEmail()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5DFD2] dark:border-[#1C324B] bg-white dark:bg-[#142942] text-xs font-semibold text-[#0B1F33] dark:text-slate-100 hover:bg-[#FAF9F6] dark:hover:bg-[#1B3554] disabled:opacity-50 whitespace-nowrap"
                >
                  {sendingTest ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  Enviar E-mail de Teste
                </button>
              </div>
            </div>
          </section>

          {/* Card 2: Regras de Agendamento Automático */}
          <section className="bg-white dark:bg-[#0D1E31] border border-[#E5DFD2] dark:border-[#1C324B] rounded-xl p-5 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-[var(--color-primary)] dark:text-[#E5C76B] shrink-0" aria-hidden="true" />
                <div>
                  <h2 className="text-base font-bold text-[#0B1F33] dark:text-white">
                    Regras de Agendamento Automático
                  </h2>
                  <p className="text-xs text-[#4A5A6D] dark:text-slate-400">
                    Controle quando e para quais categorias o agendador dispara os avisos de vencimento.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleResetDefaults}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#4A5A6D] dark:text-slate-400 hover:text-[#0B1F33] dark:hover:text-white shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Padrão
              </button>
            </div>

            {/* Switch Ativar/Pausar */}
            <div className="flex items-center justify-between gap-4 py-3 px-3.5 rounded-lg bg-[#FAF9F6] dark:bg-[#091524] border border-[#E5DFD2] dark:border-[#1C324B]">
              <div>
                <p className="text-sm font-semibold text-[#0B1F33] dark:text-white">
                  Ativar agendamento automático de e-mails
                </p>
                <p className="text-xs text-[#4A5A6D] dark:text-slate-400">
                  Quando ativo, o servidor executa os envios automaticamente no horário e frequência definidos.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={policy.enabled}
                aria-label="Ativar agendamento automático de e-mails"
                onClick={() => updatePolicy((prev) => ({ ...prev, enabled: !prev.enabled }))}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  policy.enabled ? 'bg-[#146B43]' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white dark:bg-[#0D1422] shadow transition ${
                    policy.enabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Janelas de Antecedência (Chips selecionáveis + custom) */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold uppercase tracking-[0.06em] text-[#0B1F33] dark:text-slate-200">
                  Janelas de Antecedência (dias antes da expiração)
                </label>
                <span className="text-[11px] text-[#4A5A6D] dark:text-slate-400 tabular-nums">
                  Janela máxima ativa: ≤ {maxAlertWindow} dias
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {allThresholdOptions.map((days) => {
                  const selected = policy.alertThresholdsDays.includes(days);
                  return (
                    <button
                      key={days}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => handleToggleThreshold(days)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold tabular-nums border transition-colors ${
                        selected
                          ? 'bg-[#0B1F33] dark:bg-[#E5C76B] text-white dark:text-[#0B1F33] border-[#0B1F33] dark:border-[#E5C76B]'
                          : 'bg-white dark:bg-[#091524] text-[#4A5A6D] dark:text-slate-300 border-[#E5DFD2] dark:border-[#1C324B] hover:border-[#8C6D14]'
                      }`}
                    >
                      {days} dias
                    </button>
                  );
                })}
                <div className="inline-flex items-center gap-1 ml-1">
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={customThresholdInput}
                    onChange={(e) => setCustomThresholdInput(e.target.value)}
                    placeholder="Ex.: 90"
                    aria-label="Adicionar janela personalizada em dias"
                    className="w-20 px-2.5 py-1.5 rounded-lg border border-[#E5DFD2] dark:border-[#1C324B] bg-[#FAF9F6] dark:bg-[#091524] text-xs tabular-nums text-[#0B1F33] dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomThreshold}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5DFD2] dark:border-[#1C324B] text-xs font-semibold text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#142942]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Adicionar
                  </button>
                </div>
              </div>
            </div>

            {/* Frequência */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-[0.06em] text-[#0B1F33] dark:text-slate-200 block">
                Frequência de Execução
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {EMAIL_REMINDER_FREQUENCY_OPTIONS.map((opt) => {
                  const active = policy.frequency === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => updatePolicy((prev) => ({ ...prev, frequency: opt.id }))}
                      className={`text-left p-3 rounded-lg border transition-colors ${
                        active
                          ? 'border-[#0B1F33] dark:border-[#E5C76B] bg-[#FAF9F6] dark:bg-[#142942]'
                          : 'border-[#E5DFD2] dark:border-[#1C324B] bg-white dark:bg-[#091524] hover:border-[#8C6D14]/60'
                      }`}
                    >
                      <p className="text-xs font-bold text-[#0B1F33] dark:text-white">{opt.label}</p>
                      <p className="text-[11px] text-[#4A5A6D] dark:text-slate-400 mt-0.5 leading-snug">
                        {opt.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Horário, Fuso Horário & Cooldown */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="space-y-1 block">
                <span className="text-xs font-semibold text-[#0B1F33] dark:text-slate-200 block">
                  Horário do Disparo
                </span>
                <div className="relative">
                  <Clock className="w-3.5 h-3.5 text-[#4A5A6D] dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="time"
                    value={policy.scheduleTime}
                    onChange={(e) => updatePolicy((prev) => ({ ...prev, scheduleTime: e.target.value }))}
                    className="w-full pl-8 pr-3 py-2 rounded-lg border border-[#E5DFD2] dark:border-[#1C324B] bg-[#FAF9F6] dark:bg-[#091524] text-xs font-semibold tabular-nums text-[#0B1F33] dark:text-slate-100"
                  />
                </div>
              </label>

              <label className="space-y-1 block">
                <span className="text-xs font-semibold text-[#0B1F33] dark:text-slate-200 block">
                  Fuso Horário
                </span>
                <select
                  value={policy.timezone}
                  onChange={(e) =>
                    updatePolicy((prev) => ({
                      ...prev,
                      timezone: e.target.value as EmailReminderSchedulePolicy['timezone'],
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#E5DFD2] dark:border-[#1C324B] bg-[#FAF9F6] dark:bg-[#091524] text-xs font-medium text-[#0B1F33] dark:text-slate-100"
                >
                  {EMAIL_REMINDER_TIMEZONE_OPTIONS.map((tz) => (
                    <option key={tz.id} value={tz.id}>
                      {tz.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 block">
                <span className="text-xs font-semibold text-[#0B1F33] dark:text-slate-200 block">
                  Cooldown Anti-Spam (dias)
                </span>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={policy.cooldownDays}
                  onChange={(e) =>
                    updatePolicy((prev) => ({
                      ...prev,
                      cooldownDays: Math.min(60, Math.max(1, Number(e.target.value) || 1)),
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#E5DFD2] dark:border-[#1C324B] bg-[#FAF9F6] dark:bg-[#091524] text-xs font-semibold tabular-nums text-[#0B1F33] dark:text-slate-100"
                />
              </label>
            </div>

            {/* Escopo Monitorado + Cópia (CC) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#E5DFD2] dark:border-[#1C324B]">
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-[0.06em] text-[#0B1F33] dark:text-slate-200">
                  Categorias Monitoradas
                </p>
                <label className="flex items-center gap-2 text-xs text-[#0B1F33] dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={policy.includeCaseDocuments}
                    onChange={(e) =>
                      updatePolicy((prev) => ({ ...prev, includeCaseDocuments: e.target.checked }))
                    }
                    className="rounded border-slate-300 dark:border-[#2C3F5E]"
                  />
                  Documentos do Checklist (certidões, antecedentes, etc.)
                </label>
                <label className="flex items-center gap-2 text-xs text-[#0B1F33] dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={policy.includePassports}
                    onChange={(e) =>
                      updatePolicy((prev) => ({ ...prev, includePassports: e.target.checked }))
                    }
                    className="rounded border-slate-300 dark:border-[#2C3F5E]"
                  />
                  Passaportes (titular e dependentes)
                </label>
                <label className="flex items-center gap-2 text-xs text-[#0B1F33] dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={policy.includeVisaAndResidence}
                    onChange={(e) =>
                      updatePolicy((prev) => ({ ...prev, includeVisaAndResidence: e.target.checked }))
                    }
                    className="rounded border-slate-300 dark:border-[#2C3F5E]"
                  />
                  Vistos, Residências &amp; Prazos SERMIG
                </label>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-[0.06em] text-[#0B1F33] dark:text-slate-200">
                  Cópias &amp; Acompanhamento (CC)
                </p>
                <label className="flex items-center gap-2 text-xs text-[#0B1F33] dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={policy.copyConsultant}
                    onChange={(e) =>
                      updatePolicy((prev) => ({ ...prev, copyConsultant: e.target.checked }))
                    }
                    className="rounded border-slate-300 dark:border-[#2C3F5E]"
                  />
                  Enviar cópia (CC) para o administrador ({userProfile.email})
                </label>
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[#4A5A6D] dark:text-slate-400">
                      Cópia adicional (opcional)
                    </span>
                    {empresa.diretorTecnicoEmail && (
                      <button
                        type="button"
                        onClick={() =>
                          updatePolicy((prev) => ({
                            ...prev,
                            copyCustomEmail: empresa.diretorTecnicoEmail || '',
                          }))
                        }
                        className="text-[11px] font-semibold text-[var(--color-primary)] dark:text-[#E5C76B] hover:underline"
                      >
                        Usar e-mail do Contratado / Representante (PF)
                      </button>
                    )}
                  </div>
                  <input
                    type="email"
                    value={policy.copyCustomEmail || ''}
                    onChange={(e) =>
                      updatePolicy((prev) => ({ ...prev, copyCustomEmail: e.target.value }))
                    }
                    placeholder="ex.: diretoria@dmintegrachile.com"
                    aria-label="E-mail adicional em cópia (CC)"
                    className="w-full px-3 py-1.5 rounded-lg border border-[#E5DFD2] dark:border-[#1C324B] bg-[#FAF9F6] dark:bg-[#091524] text-xs text-[#0B1F33] dark:text-slate-100"
                  />
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Coluna Direita (5 cols): Modelo de E-mail & Prévia ao Vivo */}
        <section className="xl:col-span-5 bg-white dark:bg-[#0D1E31] border border-[#E5DFD2] dark:border-[#1C324B] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#8C6D14] dark:text-[#E5C76B] shrink-0" aria-hidden="true" />
              <div>
                <h2 className="text-base font-bold text-[#0B1F33] dark:text-white">
                  Modelo de E-mail &amp; Prévia ao Vivo
                </h2>
                <p className="text-xs text-[#4A5A6D] dark:text-slate-400">
                  Personalize assunto e mensagem com variáveis automáticas.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={previewBusy}
              onClick={() => void handleOpenHtmlPreview()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5DFD2] dark:border-[#1C324B] text-xs font-semibold text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#142942] shrink-0"
            >
              {previewBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Eye className="w-3.5 h-3.5" />}
              HTML
            </button>
          </div>

          {/* Presets de Mensagem */}
          <div className="flex flex-wrap items-center gap-1.5">
            {EMAIL_TEMPLATE_PRESETS.map((preset) => {
              const isCurrent =
                policy.subjectTemplate === preset.subjectTemplate &&
                policy.introTemplate === preset.introTemplate;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleApplyPreset(preset.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors ${
                    isCurrent
                      ? 'bg-[#0B1F33] dark:bg-[#E5C76B] text-white dark:text-[#0B1F33] border-[#0B1F33] dark:border-[#E5C76B]'
                      : 'bg-[#FAF9F6] dark:bg-[#091524] text-[#4A5A6D] dark:text-slate-300 border-[#E5DFD2] dark:border-[#1C324B] hover:border-[#8C6D14]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {/* Assunto */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#0B1F33] dark:text-slate-200 block">
              Assunto do E-mail
            </label>
            <input
              type="text"
              maxLength={200}
              value={policy.subjectTemplate}
              onChange={(e) =>
                updatePolicy((prev) => ({ ...prev, subjectTemplate: e.target.value }))
              }
              className="w-full px-3 py-2 rounded-lg border border-[#E5DFD2] dark:border-[#1C324B] bg-[#FAF9F6] dark:bg-[#091524] text-xs text-[#0B1F33] dark:text-slate-100"
            />
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[11px] text-[#4A5A6D] dark:text-slate-400 mr-1">Inserir:</span>
              {TEMPLATE_VARIABLES.slice(0, 4).map((v) => (
                <button
                  key={v.token}
                  type="button"
                  onClick={() => handleInsertVariable('subjectTemplate', v.token)}
                  className="px-1.5 py-0.5 rounded border border-[#E5DFD2] dark:border-[#1C324B] text-[11px] font-mono text-[#4A5A6D] dark:text-slate-300 hover:bg-[#FAF9F6] dark:hover:bg-[#142942]"
                >
                  {v.token}
                </button>
              ))}
            </div>
          </div>

          {/* Introdução */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#0B1F33] dark:text-slate-200 block">
              Texto Introdutório da Mensagem
            </label>
            <textarea
              rows={4}
              maxLength={1500}
              value={policy.introTemplate}
              onChange={(e) => updatePolicy((prev) => ({ ...prev, introTemplate: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg border border-[#E5DFD2] dark:border-[#1C324B] bg-[#FAF9F6] dark:bg-[#091524] text-xs text-[#0B1F33] dark:text-slate-100 leading-relaxed"
            />
          </div>

          {/* Pré-visualização ao Vivo */}
          <div className="rounded-xl border border-[#E5DFD2] dark:border-[#1C324B] overflow-hidden bg-[#FAF9F6] dark:bg-[#091524]">
            <div className="px-4 py-2.5 bg-[#0B1F33] text-white border-b border-[#1C324B]">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#E5C76B]">
                Prévia do E-mail · {livePreviewSample.isRealData ? 'Dados reais da fila' : 'Exemplo ilustrativo'}
              </p>
              <p className="text-xs font-semibold mt-0.5 truncate">{liveRenderedPreview.subject}</p>
            </div>
            <div className="p-4 space-y-3 text-xs">
              <div className="text-[#4A5A6D] dark:text-slate-400 space-y-0.5 pb-2.5 border-b border-[#E5DFD2] dark:border-[#1C324B]">
                <p>
                  <span className="font-semibold text-[#0B1F33] dark:text-slate-200">Para:</span>{' '}
                  {livePreviewSample.clientName} &lt;{livePreviewSample.clientEmail}&gt;
                </p>
                {(policy.copyConsultant || policy.copyCustomEmail) && (
                  <p>
                    <span className="font-semibold text-[#0B1F33] dark:text-slate-200">CC:</span>{' '}
                    {[
                      policy.copyConsultant ? userProfile.email : '',
                      policy.copyCustomEmail || '',
                    ]
                      .filter(Boolean)
                      .join(', ')}
                  </p>
                )}
              </div>

              <p className="text-[#0B1F33] dark:text-slate-100">
                Olá, <strong>{livePreviewSample.clientName}</strong>,
              </p>
              <p className="text-[#4A5A6D] dark:text-slate-300 leading-relaxed whitespace-pre-line">
                {liveRenderedPreview.intro}
              </p>

              <div className="rounded-lg border border-[#E5DFD2] dark:border-[#1C324B] bg-white dark:bg-[#0D1E31] px-3 py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-[#0B1F33] dark:text-white truncate">
                    {livePreviewSample.documentName}
                  </p>
                  <p className="text-[11px] text-[#4A5A6D] dark:text-slate-400 tabular-nums">
                    Validade: {livePreviewSample.expirationDateBR} · {livePreviewSample.caseTitle}
                  </p>
                </div>
                <span className="text-[11px] font-bold text-[#B45309] dark:text-amber-400 whitespace-nowrap tabular-nums">
                  {livePreviewSample.statusLabel}
                </span>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Bloco Inferior: Fila Agendada de Expiração + Histórico */}
      <section className="bg-white dark:bg-[#0D1E31] border border-[#E5DFD2] dark:border-[#1C324B] rounded-xl p-5 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-[#0B1F33] dark:text-white">
              Fila de Expiração Agendada (Janela ≤ {maxAlertWindow} dias)
            </h2>
            <p className="text-xs text-[#4A5A6D] dark:text-slate-400 tabular-nums">
              {queueSummary.monitoredTotal} item(ns) com validade monitorada · {queueSummary.items.length} dentro das regras ativas · próximo ciclo: {policy.enabled ? formatDateTimeShortBR(effectiveNextRunIso) : 'pausado'}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2 shrink-0">
            <div
              className="inline-flex flex-nowrap items-center gap-1 p-1 bg-[#FAF9F6] dark:bg-[#091524] border border-[#E5DFD2] dark:border-[#1C324B] rounded-lg text-xs font-semibold overflow-x-auto max-w-full shrink-0"
              role="tablist"
              aria-label="Filtrar fila agendada"
            >
              {(
                [
                  { id: 'todos', label: `Todos (${queueSummary.items.length})` },
                  { id: 'scheduled', label: `Prontos (${queueSummary.readyToSend.length})` },
                  { id: 'cooldown', label: `Cooldown (${queueSummary.inCooldown.length})` },
                  { id: 'missing_email', label: `Sem e-mail (${queueSummary.missingEmail.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={queueFilter === tab.id}
                  onClick={() => setQueueFilter(tab.id)}
                  className={`px-2 py-1 rounded-md whitespace-nowrap tabular-nums transition-colors ${
                    queueFilter === tab.id
                      ? 'bg-white dark:bg-[#142942] text-[#0B1F33] dark:text-white border border-[#E5DFD2] dark:border-[#1C324B]'
                      : 'text-[#4A5A6D] dark:text-slate-400 hover:text-[#0B1F33] dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-52 shrink-0">
              <Search className="w-3.5 h-3.5 text-[#4A5A6D] dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={queueSearch}
                onChange={(e) => setQueueSearch(e.target.value)}
                placeholder="Buscar documento, cliente..."
                aria-label="Buscar na fila agendada"
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#E5DFD2] dark:border-[#1C324B] bg-[#FAF9F6] dark:bg-[#091524] text-xs text-[#0B1F33] dark:text-slate-100"
              />
            </div>
          </div>
        </div>

        {filteredQueueItems.length === 0 ? (
          <div className="py-6 px-4 rounded-lg bg-[#FAF9F6] dark:bg-[#091524] border border-[#E5DFD2] dark:border-[#1C324B] flex items-center gap-3 text-xs">
            <CheckCircle2 className="w-4 h-4 text-[#146B43] dark:text-emerald-400 shrink-0" />
            <div>
              <p className="font-semibold text-[#0B1F33] dark:text-white">
                Nenhum documento nesta visualização da fila agendada.
              </p>
              <p className="text-[#4A5A6D] dark:text-slate-400">
                Ajuste as janelas de antecedência acima ou registre datas de validade nos documentos e processos para monitorar novos vencimentos.
              </p>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E5DFD2] dark:border-[#1C324B] text-[11px] uppercase tracking-[0.06em] text-[#4A5A6D] dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-semibold">Cliente &amp; Destinatário</th>
                  <th className="py-2.5 pr-4 font-semibold">Documento / Visto</th>
                  <th className="py-2.5 pr-4 font-semibold">Validade &amp; Prazo</th>
                  <th className="py-2.5 pr-4 font-semibold">Status na Fila</th>
                  <th className="py-2.5 text-right font-semibold">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5DFD2]/80 dark:divide-[#1C324B]">
                {filteredQueueItems.map((entry) => {
                  const isCritical =
                    entry.item.severity === 'vencido' || entry.item.severity === 'critico';
                  const isSending = sendingSingleId === entry.item.doc.id;
                  return (
                    <tr
                      key={entry.item.doc.id}
                      className="hover:bg-[#FAF9F6]/70 dark:hover:bg-[#142942]/40 transition-colors"
                    >
                      <td className="py-3 pr-4 align-top">
                        <p className="font-semibold text-[#0B1F33] dark:text-white">
                          {entry.item.client?.nomeCompleto || 'Cliente sem vínculo'}
                        </p>
                        <p className="text-[11px] text-[#4A5A6D] dark:text-slate-400">
                          {entry.recipientEmail || 'Sem e-mail válido'}
                        </p>
                      </td>
                      <td className="py-3 pr-4 align-top">
                        <p className="font-semibold text-[#0B1F33] dark:text-slate-100">
                          {entry.item.doc.nomeDocumento}
                        </p>
                        <p className="text-[11px] text-[#4A5A6D] dark:text-slate-400 truncate max-w-[260px]">
                          {entry.item.caseObj.titulo} · {entry.item.doc.pessoa}
                        </p>
                      </td>
                      <td className="py-3 pr-4 align-top tabular-nums whitespace-nowrap">
                        <p className="font-semibold text-[#0B1F33] dark:text-slate-100">
                          {entry.item.dataValidadeBR}
                        </p>
                        <p
                          className={`text-[11px] font-semibold ${
                            isCritical
                              ? 'text-[#DC2626] dark:text-red-400'
                              : 'text-[#B45309] dark:text-amber-400'
                          }`}
                        >
                          {entry.item.statusLabel}
                        </p>
                      </td>
                      <td className="py-3 pr-4 align-top">
                        <p
                          className={`font-semibold ${
                            entry.queueStatus === 'scheduled'
                              ? 'text-[#146B43] dark:text-emerald-400'
                              : entry.queueStatus === 'cooldown'
                                ? 'text-[#8C6D14] dark:text-[#E5C76B]'
                                : 'text-[#DC2626] dark:text-red-400'
                          }`}
                        >
                          {entry.queueStatus === 'scheduled'
                            ? policy.enabled
                              ? `Agendado · ≤ ${entry.matchedThresholdDays}d`
                              : `Elegível (pausado) · ≤ ${entry.matchedThresholdDays}d`
                            : entry.queueStatus === 'cooldown'
                              ? 'Em cooldown'
                              : 'Sem e-mail'}
                        </p>
                        <p className="text-[11px] text-[#4A5A6D] dark:text-slate-400">
                          {entry.reason}
                        </p>
                      </td>
                      <td className="py-3 text-right align-top whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenCase(entry.item.caseObj.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#E5DFD2] dark:border-[#1C324B] text-[11px] font-semibold text-[#4A5A6D] dark:text-slate-300 hover:bg-[#FAF9F6] dark:hover:bg-[#142942]"
                          >
                            <FolderOpen className="w-3 h-3" />
                            Caso
                          </button>
                          <button
                            type="button"
                            disabled={
                              entry.queueStatus === 'missing_email' ||
                              isSending ||
                              batchBusy
                            }
                            onClick={() => void handleDispatchNow(entry.item.doc.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#E5DFD2] dark:border-[#1C324B] text-[11px] font-semibold text-[#0B1F33] dark:text-slate-100 hover:bg-[#FAF9F6] dark:hover:bg-[#142942] disabled:opacity-45"
                          >
                            {isSending ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Send className="w-3 h-3 text-[var(--color-primary)] dark:text-[#E5C76B]" />
                            )}
                            Enviar agora
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Histórico recente (Logs de e-mail + Ciclos do Agendador) */}
        <div className="pt-4 border-t border-[#E5DFD2] dark:border-[#1C324B] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-[#4A5A6D] dark:text-slate-400 flex items-center gap-1.5">
              <History className="w-3.5 h-3.5" aria-hidden="true" />
              Histórico Recente de Envios &amp; Agendador
            </h3>
            {schedulerState?.lastRunSummary && (
              <span className="text-[11px] text-[#4A5A6D] dark:text-slate-400">
                Servidor: {schedulerState.lastRunSummary}
              </span>
            )}
          </div>

          {recentEmailLogs.length === 0 && (!schedulerState?.recentRuns || schedulerState.recentRuns.length === 0) ? (
            <p className="text-xs text-[#4A5A6D] dark:text-slate-400">
              Nenhum envio automático de e-mail registrado ainda.
            </p>
          ) : (
            <div className="divide-y divide-[#E5DFD2]/70 dark:divide-[#1C324B] text-xs">
              {recentEmailLogs.map((log) => (
                <div
                  key={log.id}
                  className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-[#0B1F33] dark:text-slate-100">
                      {log.assunto}
                    </span>
                    <span className="mx-1.5 text-slate-300 dark:text-slate-700" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-[#4A5A6D] dark:text-slate-400">{log.mensagem}</span>
                  </div>
                  <span className="text-[11px] text-[#4A5A6D] dark:text-slate-400 tabular-nums shrink-0">
                    {formatDateTimeShortBR(log.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Modal Seguro de Pré-visualização HTML (iframe sandboxed) */}
      {previewModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Pré-visualização HTML do e-mail de lembrete"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewModal(null);
          }}
        >
          <div className="bg-white dark:bg-[#0D1E31] rounded-xl border border-[#E5DFD2] dark:border-[#1C324B] max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-[#E5DFD2] dark:border-[#1C324B] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs text-[#4A5A6D] dark:text-slate-400 truncate">
                  Para: {previewModal.to}
                </p>
                <h3 className="text-sm font-bold text-[#0B1F33] dark:text-white truncate">
                  {previewModal.subject}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewModal(null)}
                aria-label="Fechar pré-visualização HTML"
                className="p-1.5 rounded-lg text-[#4A5A6D] dark:text-slate-300 hover:bg-[#FAF9F6] dark:hover:bg-[#142942] shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 bg-[#F7F5F0] dark:bg-[#091524] overflow-auto flex-1">
              <iframe
                title="Pré-visualização HTML do lembrete SMTP"
                srcDoc={previewModal.html}
                sandbox=""
                className="w-full min-h-[460px] bg-white dark:bg-[#0D1422] rounded-lg border border-[#E5DFD2] dark:border-[#1E2E47]"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
