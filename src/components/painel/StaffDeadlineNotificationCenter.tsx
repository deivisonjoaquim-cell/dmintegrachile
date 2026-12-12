import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  BellRing,
  CalendarPlus,
  Check,
  CheckCheck,
  Clock,
  ExternalLink,
  MessageCircle,
  Send,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  isStaffNotificationRead,
  isStaffNotificationSnoozed,
  type StaffAlertCategory,
  type StaffAlertSeverity,
  type StaffAutoNotification,
  type StaffDeadlineNotificationSummary,
  type StaffNotifPrefs,
} from '../../utils/staffDeadlineNotifications';

type DrawerFilter =
  | 'todas'
  | 'nao_lidas'
  | 'critico'
  | 'renovacao_visto'
  | 'prazo_sermig'
  | 'documento'
  | 'agenda_leis';

const CATEGORY_LABEL: Record<StaffAlertCategory, string> = {
  renovacao_visto: 'Renovação de Visto',
  prazo_sermig: 'Prazo SERMIG',
  documento: 'Documento / Passaporte',
  operacional: 'Agenda / Tarefa',
  legislacao: 'Base Legal',
};

const SEVERITY_LABEL: Record<StaffAlertSeverity, string> = {
  critico: 'Crítico',
  urgente: 'Urgente',
  atencao: 'Atenção',
};

function severityTextClass(severity: StaffAlertSeverity): string {
  if (severity === 'critico') return 'text-[#C82333] dark:text-red-400';
  if (severity === 'urgente') return 'text-amber-700 dark:text-amber-400';
  return 'text-[#0F3D91] dark:text-sky-400';
}

interface StaffDeadlineAlertsBannerProps {
  summary: StaffDeadlineNotificationSummary;
  unreadCount: number;
  prefs: StaffNotifPrefs;
  onOpenCenter: () => void;
}

export const StaffDeadlineAlertsBanner: React.FC<StaffDeadlineAlertsBannerProps> = ({
  summary,
  unreadCount,
  prefs,
  onOpenCenter,
}) => {
  if (summary.counts.total === 0) return null;

  const topAlert =
    summary.items.find(
      (item) => !isStaffNotificationRead(item, prefs) && !isStaffNotificationSnoozed(item, prefs),
    ) || summary.items[0];

  const hasCritical = summary.counts.criticos > 0;

  return (
    <section
      aria-label="Monitor automático de prazos críticos e renovações de vistos"
      data-testid="dashboard-deadline-alerts-banner"
      className={`rounded-xl border px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
        hasCritical
          ? 'border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/25'
          : 'border-amber-200 dark:border-amber-900/50 bg-amber-50/60 dark:bg-amber-950/20'
      }`}
    >
      <div className="flex items-start gap-3 min-w-0 flex-1">
        <div
          className={`mt-0.5 shrink-0 ${
            hasCritical ? 'text-[#C82333] dark:text-red-400' : 'text-amber-700 dark:text-amber-400'
          }`}
        >
          {hasCritical ? <ShieldAlert className="w-5 h-5" /> : <BellRing className="w-5 h-5" />}
        </div>
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
            <span className="font-bold text-[#0B1F33] dark:text-slate-100">
              Alertas Automáticos de Prazos &amp; Renovações
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
            <span className={`font-semibold tabular-nums ${hasCritical ? 'text-[#C82333] dark:text-red-400' : 'text-amber-800 dark:text-amber-300'}`}>
              {summary.counts.criticos} crítico{summary.counts.criticos === 1 ? '' : 's'}
            </span>
            {summary.counts.renovacoes > 0 && (
              <>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                <span className="font-semibold text-[#0B1F33] dark:text-slate-200 tabular-nums">
                  {summary.counts.renovacoes} renovação{summary.counts.renovacoes === 1 ? '' : 'ões'} ({prefs.renewalWindowDays}d)
                </span>
              </>
            )}
            {summary.counts.prazosSermig > 0 && (
              <>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                <span className="text-slate-700 dark:text-slate-300 tabular-nums">
                  {summary.counts.prazosSermig} prazo{summary.counts.prazosSermig === 1 ? '' : 's'} SERMIG
                </span>
              </>
            )}
            {summary.counts.documentos > 0 && (
              <>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                <span className="text-slate-700 dark:text-slate-300 tabular-nums">
                  {summary.counts.documentos} doc{summary.counts.documentos === 1 ? '' : 's'}/passaporte
                </span>
              </>
            )}
          </div>
          {topAlert && (
            <p className="text-xs text-slate-700 dark:text-slate-300 truncate">
              <span className={`font-semibold ${severityTextClass(topAlert.severity)}`}>
                {topAlert.countdownLabel}:
              </span>{' '}
              <span className="font-medium text-slate-900 dark:text-slate-100">{topAlert.titulo}</span>
              {topAlert.clientName ? ` — ${topAlert.clientName}` : ''}
              <span className="hidden md:inline text-slate-500 dark:text-slate-400">
                {' '}({topAlert.legalBasis})
              </span>
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {unreadCount > 0 && (
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
            {unreadCount} não lido{unreadCount === 1 ? '' : 's'}
          </span>
        )}
        <button
          type="button"
          onClick={onOpenCenter}
          data-testid="dashboard-open-deadline-center-btn"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-opacity hover:opacity-95"
          style={{ backgroundColor: hasCritical ? '#C82333' : 'var(--color-primary)' }}
        >
          <Bell className="w-3.5 h-3.5 shrink-0" />
          <span>Abrir Central de Prazos</span>
        </button>
      </div>
    </section>
  );
};

interface StaffDeadlineNotificationDrawerProps {
  open: boolean;
  onClose: () => void;
  summary: StaffDeadlineNotificationSummary;
  prefs: StaffNotifPrefs;
  onUpdatePrefs: (next: StaffNotifPrefs) => void;
  onOpenCase: (caseId: string, targetTab?: 'resumo' | 'comunicacao') => void;
  onOpenLeads: () => void;
  onOpenAgenda: () => void;
  onOpenLegalBase: () => void;
  onNotifyClientPortal: (item: StaffAutoNotification) => Promise<void>;
  onSendWhatsApp: (item: StaffAutoNotification) => Promise<void>;
  onCreateDeadline: (item: StaffAutoNotification) => Promise<void>;
}

export const StaffDeadlineNotificationDrawer: React.FC<StaffDeadlineNotificationDrawerProps> = ({
  open,
  onClose,
  summary,
  prefs,
  onUpdatePrefs,
  onOpenCase,
  onOpenLeads,
  onOpenAgenda,
  onOpenLegalBase,
  onNotifyClientPortal,
  onSendWhatsApp,
  onCreateDeadline,
}) => {
  const [activeFilter, setActiveFilter] = useState<DrawerFilter>('todas');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [itemFeedback, setItemFeedback] = useState<Record<string, string>>({});
  const [browserPushNote, setBrowserPushNote] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const nowMs = Date.now();

  const unreadCount = useMemo(
    () =>
      summary.items.filter(
        (item) => !isStaffNotificationRead(item, prefs) && !isStaffNotificationSnoozed(item, prefs, nowMs),
      ).length,
    [summary.items, prefs, nowMs],
  );

  const filteredItems = useMemo(() => {
    return summary.items.filter((item) => {
      const snoozed = isStaffNotificationSnoozed(item, prefs, nowMs);
      const read = isStaffNotificationRead(item, prefs);
      if (activeFilter === 'nao_lidas') return !read && !snoozed;
      if (activeFilter === 'critico') return item.severity === 'critico';
      if (activeFilter === 'renovacao_visto') return item.category === 'renovacao_visto';
      if (activeFilter === 'prazo_sermig') return item.category === 'prazo_sermig';
      if (activeFilter === 'documento') return item.category === 'documento';
      if (activeFilter === 'agenda_leis') {
        return item.category === 'operacional' || item.category === 'legislacao';
      }
      return true;
    });
  }, [summary.items, prefs, activeFilter, nowMs]);

  if (!open) return null;

  const markRead = (item: StaffAutoNotification) => {
    if (prefs.readFingerprints.includes(item.fingerprint)) return;
    onUpdatePrefs({
      ...prefs,
      readFingerprints: [...prefs.readFingerprints, item.fingerprint],
    });
  };

  const toggleRead = (item: StaffAutoNotification) => {
    const alreadyRead = prefs.readFingerprints.includes(item.fingerprint);
    onUpdatePrefs({
      ...prefs,
      readFingerprints: alreadyRead
        ? prefs.readFingerprints.filter((fp) => fp !== item.fingerprint)
        : [...prefs.readFingerprints, item.fingerprint],
    });
  };

  const snooze24h = (item: StaffAutoNotification) => {
    onUpdatePrefs({
      ...prefs,
      snoozedUntilByFingerprint: {
        ...prefs.snoozedUntilByFingerprint,
        [item.fingerprint]: Date.now() + 24 * 60 * 60 * 1000,
      },
    });
    setItemFeedback((prev) => ({ ...prev, [item.id]: 'Adiado por 24 horas.' }));
  };

  const markAllRead = () => {
    const allFps = summary.items.map((item) => item.fingerprint);
    onUpdatePrefs({
      ...prefs,
      readFingerprints: Array.from(new Set([...prefs.readFingerprints, ...allFps])),
    });
  };

  const handleToggleBrowserPush = async () => {
    setBrowserPushNote(null);
    if (prefs.browserPushEnabled) {
      onUpdatePrefs({ ...prefs, browserPushEnabled: false });
      return;
    }
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setBrowserPushNote('Este navegador não suporta notificações nativas.');
      return;
    }
    if (Notification.permission === 'denied') {
      setBrowserPushNote('Permissão bloqueada no navegador. Libere notificações nas configurações do site.');
      return;
    }
    const perm =
      Notification.permission === 'granted'
        ? 'granted'
        : await Notification.requestPermission();
    if (perm === 'granted') {
      onUpdatePrefs({ ...prefs, browserPushEnabled: true });
      setBrowserPushNote('Alertas críticos nativos ativados para este navegador.');
    } else {
      setBrowserPushNote('Permissão não concedida pelo navegador.');
    }
  };

  const handlePortalAlert = async (item: StaffAutoNotification) => {
    const actionKey = `portal:${item.id}`;
    setBusyKey(actionKey);
    try {
      await onNotifyClientPortal(item);
      markRead(item);
      setItemFeedback((prev) => ({
        ...prev,
        [item.id]: 'Notificação enviada ao Portal do Cliente.',
      }));
    } catch (err) {
      setItemFeedback((prev) => ({
        ...prev,
        [item.id]: err instanceof Error ? err.message : 'Erro ao notificar cliente.',
      }));
    } finally {
      setBusyKey(null);
    }
  };

  const handleWhatsAppAction = async (item: StaffAutoNotification) => {
    const actionKey = `wa:${item.id}`;
    setBusyKey(actionKey);
    try {
      await onSendWhatsApp(item);
      markRead(item);
      setItemFeedback((prev) => ({
        ...prev,
        [item.id]: 'WhatsApp aberto e registrado no histórico.',
      }));
    } catch (err) {
      setItemFeedback((prev) => ({
        ...prev,
        [item.id]: err instanceof Error ? err.message : 'Erro ao registrar contato WhatsApp.',
      }));
    } finally {
      setBusyKey(null);
    }
  };

  const handleCreateDeadlineAction = async (item: StaffAutoNotification) => {
    const actionKey = `dl:${item.id}`;
    setBusyKey(actionKey);
    try {
      await onCreateDeadline(item);
      setItemFeedback((prev) => ({
        ...prev,
        [item.id]: 'Prazo criado na Agenda de Prazos.',
      }));
    } catch (err) {
      setItemFeedback((prev) => ({
        ...prev,
        [item.id]: err instanceof Error ? err.message : 'Erro ao criar prazo na agenda.',
      }));
    } finally {
      setBusyKey(null);
    }
  };

  const handlePrimaryNavigation = (item: StaffAutoNotification) => {
    markRead(item);
    onClose();
    if (item.caseId) {
      onOpenCase(item.caseId, 'resumo');
      return;
    }
    if (item.leadId) {
      onOpenLeads();
      return;
    }
    if (item.category === 'legislacao') {
      onOpenLegalBase();
      return;
    }
    onOpenAgenda();
  };

  const filterTabs: Array<{ id: DrawerFilter; label: string; count: number }> = [
    { id: 'todas', label: 'Todas', count: summary.counts.total },
    { id: 'nao_lidas', label: 'Não lidas', count: unreadCount },
    { id: 'critico', label: 'Críticos', count: summary.counts.criticos },
    { id: 'renovacao_visto', label: 'Renovações', count: summary.counts.renovacoes },
    { id: 'prazo_sermig', label: 'SERMIG', count: summary.counts.prazosSermig },
    { id: 'documento', label: 'Documentos', count: summary.counts.documentos },
    {
      id: 'agenda_leis',
      label: 'Agenda/Leis',
      count: summary.counts.operacionais + summary.counts.legislacao,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0B1F33]/50 backdrop-blur-[1px] no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Central Automática de Notificações de Prazos e Renovações"
      data-testid="staff-deadline-notification-drawer"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="w-full max-w-2xl h-full bg-white dark:bg-[#0D1422] border-l border-[#E5DFD2] dark:border-[#1E2E47] shadow-2xl flex flex-col overflow-hidden">
        {/* Cabeçalho */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#1E2E47] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2">
              <BellRing className="w-4 h-4 text-[#8C6D14] dark:text-[#E5C76B] shrink-0" />
              <h2 className="font-display text-base font-bold text-[#0B1F33] dark:text-slate-100 truncate">
                Central de Prazos Críticos &amp; Renovações
              </h2>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
              <span className={summary.counts.criticos > 0 ? 'font-semibold text-[#C82333] dark:text-red-400' : ''}>
                {summary.counts.criticos} crítico{summary.counts.criticos === 1 ? '' : 's'}
              </span>
              <span className="mx-1.5 text-slate-300 dark:text-slate-600">·</span>
              <span>{summary.counts.renovacoes} renovação{summary.counts.renovacoes === 1 ? '' : 'ões'}</span>
              <span className="mx-1.5 text-slate-300 dark:text-slate-600">·</span>
              <span>{summary.counts.prazosSermig} SERMIG</span>
              <span className="mx-1.5 text-slate-300 dark:text-slate-600">·</span>
              <span>{summary.counts.documentos} docs</span>
              <span className="mx-1.5 text-slate-300 dark:text-slate-600">·</span>
              <span>{unreadCount} não lido{unreadCount === 1 ? '' : 's'}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar central de notificações"
            className="p-2 rounded-lg border border-slate-200 dark:border-[#263652] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#162238] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Controles: Janela de Renovação + Push Navegador + Marcar Todas */}
        <div className="px-5 py-3 border-b border-slate-200 dark:border-[#1E2E47] bg-[#FAF9F6] dark:bg-[#0A101C] space-y-2 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-slate-600 dark:text-slate-400 font-medium whitespace-nowrap">
                Janela de renovação:
              </span>
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-[#263652] bg-white dark:bg-[#111C30] p-0.5">
                {([30, 60, 90] as const).map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => onUpdatePrefs({ ...prefs, renewalWindowDays: days })}
                    className={`px-2 py-1 rounded-md text-[11px] font-semibold tabular-nums whitespace-nowrap transition-colors ${
                      prefs.renewalWindowDays === days
                        ? 'bg-[#0B1F33] dark:bg-[#E5C76B] text-white dark:text-[#070E1C]'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {days}d
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleToggleBrowserPush()}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  prefs.browserPushEnabled
                    ? 'border-emerald-300 dark:border-emerald-700/70 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-[#263652] bg-white dark:bg-[#111C30] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#16243A]'
                }`}
              >
                {prefs.browserPushEnabled ? (
                  <BellRing className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <BellOff className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{prefs.browserPushEnabled ? 'Alertas nativos ativos' : 'Ativar no navegador'}</span>
              </button>

              <button
                type="button"
                onClick={markAllRead}
                disabled={unreadCount === 0}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#263652] bg-white dark:bg-[#111C30] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#16243A] disabled:opacity-45 whitespace-nowrap shrink-0"
              >
                <CheckCheck className="w-3.5 h-3.5 shrink-0" />
                <span>Marcar todas lidas</span>
              </button>
            </div>
          </div>

          {browserPushNote && (
            <p className="text-[11px] text-[#0F3D91] dark:text-[#E5C76B]">{browserPushNote}</p>
          )}
        </div>

        {/* Filtros por Categoria */}
        <div
          className="px-4 border-b border-slate-200 dark:border-[#1E2E47] flex flex-wrap items-center gap-x-1 gap-y-0.5 shrink-0"
          role="tablist"
          aria-label="Filtrar notificações da equipe"
        >
          {filterTabs.map((tab) => {
            const active = activeFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveFilter(tab.id)}
                className={`px-2.5 py-2 text-[11px] font-semibold border-b-2 whitespace-nowrap shrink-0 tabular-nums transition-colors ${
                  active
                    ? 'border-[#0B1F33] dark:border-[#E5C76B] text-[#0B1F33] dark:text-[#E5C76B]'
                    : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            );
          })}
        </div>

        {/* Lista de Notificações */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-200 dark:divide-[#1E2E47]">
          {filteredItems.length === 0 ? (
            <div className="px-6 py-14 text-center space-y-2">
              <Bell className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Nenhum alerta nesta visualização
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                Os prazos legais SERMIG, renovações de visto ({prefs.renewalWindowDays} dias), Cédula Art. 43, documentos e tarefas estão monitorados continuamente.
              </p>
            </div>
          ) : (
            filteredItems.map((item) => {
              const isRead = isStaffNotificationRead(item, prefs);
              const isSnoozed = isStaffNotificationSnoozed(item, prefs, nowMs);
              const feedback = itemFeedback[item.id];
              const primaryLabel = item.caseId
                ? 'Abrir Caso'
                : item.leadId
                  ? 'Abrir Lead'
                  : item.category === 'legislacao'
                    ? 'Base Legal'
                    : 'Abrir Agenda';

              return (
                <article
                  key={item.id}
                  data-testid={`staff-notif-item-${item.category}`}
                  className={`px-5 py-4 space-y-2.5 transition-colors ${
                    isRead || isSnoozed
                      ? 'bg-slate-50/60 dark:bg-[#0A101C]/60 opacity-80'
                      : 'bg-white dark:bg-[#0D1422]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
                      <span className={`font-bold uppercase tracking-wide ${severityTextClass(item.severity)}`}>
                        {SEVERITY_LABEL[item.severity]}
                      </span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        {item.countdownLabel}
                      </span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                      <span className="text-slate-600 dark:text-slate-400 tabular-nums">
                        Ref.: {item.targetDateBR}
                      </span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {CATEGORY_LABEL[item.category]}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {isSnoozed && (
                        <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
                          Adiado 24h
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => toggleRead(item)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap"
                      >
                        <Check className="w-3 h-3" />
                        <span>{isRead ? 'Marcar não lida' : 'Lida'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-[#0B1F33] dark:text-slate-100 leading-snug">
                      {item.titulo}
                    </h3>
                    {(item.clientName || item.caseTitle) && (
                      <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        {item.clientName}
                        {item.clientName && item.caseTitle ? ' · ' : ''}
                        {item.caseTitle}
                      </p>
                    )}
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {item.descricao}
                    </p>
                    <p className="text-[11px] text-[#8C6D14] dark:text-[#E5C76B] font-medium">
                      Base legal: {item.legalBasis}
                    </p>
                  </div>

                  {feedback && (
                    <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                      {feedback}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => handlePrimaryNavigation(item)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-white whitespace-nowrap shrink-0 hover:opacity-95"
                      style={{ backgroundColor: 'var(--color-primary)' }}
                    >
                      <ExternalLink className="w-3 h-3 shrink-0" />
                      <span>{primaryLabel}</span>
                    </button>

                    {item.clientId && item.portalTitle && item.portalMessage && (
                      <button
                        type="button"
                        disabled={busyKey === `portal:${item.id}`}
                        onClick={() => void handlePortalAlert(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-blue-200 dark:border-blue-800/70 bg-blue-50 dark:bg-blue-950/40 text-blue-900 dark:text-blue-200 text-[11px] font-semibold hover:bg-blue-100 dark:hover:bg-blue-950/70 disabled:opacity-50 whitespace-nowrap shrink-0"
                      >
                        <Send className="w-3 h-3 shrink-0" />
                        <span>{busyKey === `portal:${item.id}` ? 'Enviando...' : 'Alertar Portal'}</span>
                      </button>
                    )}

                    {item.clientWhatsapp && item.whatsappMessage && (
                      <button
                        type="button"
                        disabled={busyKey === `wa:${item.id}`}
                        onClick={() => void handleWhatsAppAction(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-800 dark:text-emerald-300 text-[11px] font-semibold hover:bg-emerald-100 dark:hover:bg-emerald-950/60 disabled:opacity-50 whitespace-nowrap shrink-0"
                      >
                        <MessageCircle className="w-3 h-3 shrink-0" />
                        <span>WhatsApp</span>
                      </button>
                    )}

                    {item.targetDateIso && !item.hasExistingDeadline && item.deadlineTypeSuggestion && (
                      <button
                        type="button"
                        disabled={busyKey === `dl:${item.id}`}
                        onClick={() => void handleCreateDeadlineAction(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#263652] bg-white dark:bg-[#111C30] text-slate-700 dark:text-slate-200 text-[11px] font-semibold hover:bg-slate-50 dark:hover:bg-[#16243A] disabled:opacity-50 whitespace-nowrap shrink-0"
                      >
                        <CalendarPlus className="w-3 h-3 shrink-0" />
                        <span>{busyKey === `dl:${item.id}` ? 'Criando...' : 'Criar Prazo'}</span>
                      </button>
                    )}

                    {!isSnoozed && (
                      <button
                        type="button"
                        onClick={() => snooze24h(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#263652] bg-white dark:bg-[#111C30] text-slate-600 dark:text-slate-300 text-[11px] font-medium hover:bg-slate-50 dark:hover:bg-[#16243A] whitespace-nowrap shrink-0"
                      >
                        <Clock className="w-3 h-3 shrink-0" />
                        <span>Adiar 24h</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* Rodapé legal */}
        <div className="px-5 py-2.5 border-t border-slate-200 dark:border-[#1E2E47] bg-[#FAF9F6] dark:bg-[#0A101C] text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2 shrink-0">
          <AlertTriangle className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C76B] shrink-0" />
          <span className="truncate">
            Monitoramento automático: D.S. Nº 296/2022 (90d–10d renovação) · Art. 43 (30d Cédula) · Art. 50/107 · Ley 19.880 (180d).
          </span>
        </div>
      </aside>
    </div>
  );
};
