import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Globe,
  KeyRound,
  Link2,
  Lock,
  Mail,
  MessageCircle,
  Monitor,
  Radio,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  Tablet,
  Unlock,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { Client, Lead, PaidConsultancyModality, UserPresence, UserProfile, UserRole } from '../../types/domain';
import {
  buildUserActivityDirectory,
  filterUserActivityRows,
  type UserActivityDirectoryRow,
  type UserActivityFilterId,
} from '../../utils/userPresenceModel';

interface PainelPresencaUsuariosProps {
  role: UserRole;
  users: UserProfile[];
  presenceList: UserPresence[];
  clients: Client[];
  leads: Lead[];
  liveSyncedAt: Date | null;
  liveError?: string | null;
  onOpenClientDrawer: (clientId: string) => void;
  onCreateAndUnlockClient: (input: {
    uid: string;
    nome: string;
    email: string;
    whatsapp?: string;
    modalidadeConsultoria?: PaidConsultancyModality;
  }) => Promise<void>;
  onLinkAndUnlockClient: (
    client: Client,
    uid: string,
    modalidadeConsultoria?: PaidConsultancyModality,
  ) => Promise<void>;
  onTogglePortalClient: (client: Client, targetUid?: string) => Promise<void>;
  onRefreshWorkspace: () => Promise<void>;
}

function formatDateTimeBR(iso?: string): string {
  if (!iso) return '—';
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return '—';
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(parsed));
  } catch {
    return iso.slice(0, 16).replace('T', ' ');
  }
}

function getDeviceMeta(deviceType?: UserActivityDirectoryRow['deviceType']) {
  if (deviceType === 'mobile') return { label: 'Celular', Icon: Smartphone };
  if (deviceType === 'tablet') return { label: 'Tablet', Icon: Tablet };
  return { label: 'Computador', Icon: Monitor };
}

function buildWhatsappUrl(rawPhone?: string, nome?: string): string | null {
  const digits = (rawPhone || '').replace(/\D/g, '');
  if (digits.length < 8) return null;
  const text = encodeURIComponent(
    `Olá ${nome ? nome.split(' ')[0] : ''}! Tudo bem? Aqui é da equipe DM Consultoria no Chile. Vi seu cadastro na nossa plataforma e gostaria de ajudar no seu processo.`,
  );
  return `https://wa.me/${digits}?text=${text}`;
}

export const PainelPresencaUsuarios: React.FC<PainelPresencaUsuariosProps> = ({
  role,
  users,
  presenceList,
  clients,
  leads,
  liveSyncedAt,
  liveError,
  onOpenClientDrawer,
  onCreateAndUnlockClient,
  onLinkAndUnlockClient,
  onTogglePortalClient,
  onRefreshWorkspace,
}) => {
  const [filter, setFilter] = useState<UserActivityFilterId>('todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [linkModalRow, setLinkModalRow] = useState<UserActivityDirectoryRow | null>(null);
  const [linkClientSearch, setLinkClientSearch] = useState('');
  const [linkModality, setLinkModality] = useState<PaidConsultancyModality>('completa');

  // Atualiza rótulos relativos ("há 2 min", "Online agora") a cada 30s sem nenhuma leitura no Firestore
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const directory = useMemo(
    () =>
      buildUserActivityDirectory({
        users,
        presenceList,
        clients,
        leads,
        nowMs,
      }),
    [users, presenceList, clients, leads, nowMs],
  );

  const filteredRows = useMemo(
    () => filterUserActivityRows(directory.rows, filter, searchQuery),
    [directory.rows, filter, searchQuery],
  );

  const onlineOutsidePortalRows = useMemo(
    () => directory.rows.filter((r) => r.presenceStatus === 'online_site'),
    [directory.rows],
  );

  const linkableClients = useMemo(() => {
    const activeClients = clients.filter((c) => !c.arquivado);
    const term = linkClientSearch.trim().toLowerCase();
    if (!term) return activeClients.slice(0, 40);
    return activeClients
      .filter((c) => {
        const hay = `${c.nomeCompleto || ''} ${c.email || ''} ${c.cpf || ''} ${c.whatsapp || ''}`.toLowerCase();
        return hay.includes(term);
      })
      .slice(0, 40);
  }, [clients, linkClientSearch]);

  const canManageAccess = role === 'admin' || role === 'consultor';

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefreshWorkspace();
      setNowMs(Date.now());
    } finally {
      setRefreshing(false);
    }
  };

  const handleCreateAndUnlock = async (
    row: UserActivityDirectoryRow,
    modalidade: PaidConsultancyModality = 'completa',
  ) => {
    setBusyUid(row.uid);
    setActionFeedback(null);
    try {
      await onCreateAndUnlockClient({
        uid: row.uid,
        nome: row.nome,
        email: row.email,
        whatsapp: row.linkedLead?.whatsapp || '',
        modalidadeConsultoria: modalidade,
      });
      setActionFeedback(`Ficha criada e Portal do Cliente liberado manualmente para ${row.nome} (${row.email}).`);
    } finally {
      setBusyUid(null);
    }
  };

  const handleLinkAndUnlock = async (
    row: UserActivityDirectoryRow,
    targetClient: Client,
    modalidade?: PaidConsultancyModality,
  ) => {
    setBusyUid(row.uid);
    setActionFeedback(null);
    try {
      await onLinkAndUnlockClient(
        targetClient,
        row.uid,
        modalidade || targetClient.modalidadeConsultoria || 'completa',
      );
      setLinkModalRow(null);
      setLinkClientSearch('');
      setActionFeedback(
        `Conta ${row.email} vinculada manualmente à ficha de ${targetClient.nomeCompleto} com Portal do Cliente liberado.`,
      );
    } finally {
      setBusyUid(null);
    }
  };

  const handleTogglePortal = async (row: UserActivityDirectoryRow) => {
    if (!row.linkedClient) return;
    setBusyUid(row.uid);
    setActionFeedback(null);
    try {
      const willUnlock = !row.linkedClient.portalLiberado;
      await onTogglePortalClient(row.linkedClient, willUnlock ? row.uid : undefined);
      setActionFeedback(
        willUnlock
          ? `Portal do Cliente liberado manualmente para ${row.nome} (${row.email}).`
          : `Portal do Cliente bloqueado para ${row.nome}.`,
      );
    } finally {
      setBusyUid(null);
    }
  };

  const filterButtons: Array<{ id: UserActivityFilterId; label: string; count: number }> = [
    { id: 'todos', label: 'Todos', count: directory.kpis.totalRegistered },
    { id: 'no_portal', label: 'No Portal agora', count: directory.kpis.onlineInClientPortalCount },
    { id: 'online', label: 'Online agora', count: directory.kpis.onlineNowCount },
    { id: 'clientes', label: 'Clientes', count: directory.kpis.totalClientsRegistered },
    { id: 'sem_crm', label: 'Sem ficha CRM', count: directory.kpis.unlinkedClientsCount },
    { id: 'sem_gmail', label: 'Sem Gmail', count: directory.kpis.nonGmailClientsCount },
    { id: 'novos_7d', label: 'Novos (7d)', count: directory.kpis.newLast7DaysCount },
    { id: 'equipe', label: 'Equipe', count: directory.kpis.totalStaffRegistered },
  ];

  const syncedTimeLabel = liveSyncedAt
    ? liveSyncedAt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : null;

  return (
    <div className="space-y-6">
      {/* Cabeçalho executivo */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-white/[0.08]">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-xl sm:text-2xl font-display font-bold tracking-tight text-[#0A192F] dark:text-[#F8FAFC]">
              Acessos, Cadastros &amp; Online ao Vivo
            </h2>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-semibold uppercase tracking-wider bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              Tempo real
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-[#94A3B8] mt-1">
            Visualize todos os usuários cadastrados (Google ou E-mail/senha), acompanhe quem está online agora e qual tela do Portal do Cliente está acessando.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {syncedTimeLabel && (
            <span className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8] tabular-nums">
              Atualizado às {syncedTimeLabel}
            </span>
          )}
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1A2B] text-[#0A192F] dark:text-[#E2E8F0] hover:border-[#C9A86A]/60 transition-colors disabled:opacity-60"
          >
            <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
            Atualizar CRM
          </button>
        </div>
      </div>

      {liveError && (
        <div className="rounded-xl border border-amber-300/60 dark:border-amber-500/30 bg-amber-50/90 dark:bg-amber-950/25 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
          Aviso na escuta em tempo real: {liveError}
        </div>
      )}

      {actionFeedback && (
        <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 size={14} className="shrink-0" />
            {actionFeedback}
          </span>
          <button
            type="button"
            onClick={() => setActionFeedback(null)}
            className="text-emerald-700 dark:text-emerald-300 hover:opacity-75"
            aria-label="Fechar aviso"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div
          className={`rounded-xl border p-4 transition-colors ${
            directory.kpis.onlineInClientPortalCount > 0
              ? 'border-emerald-500/40 bg-emerald-500/[0.06] dark:bg-emerald-500/[0.08]'
              : 'border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0D1A2B]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
              No Portal do Cliente Agora
            </span>
            <Radio
              size={15}
              className={
                directory.kpis.onlineInClientPortalCount > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-400 dark:text-[#64748B]'
              }
            />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-display font-bold tabular-nums text-[#0A192F] dark:text-white">
              {directory.kpis.onlineInClientPortalCount}
            </span>
            <span className="text-xs text-slate-500 dark:text-[#94A3B8]">
              {directory.kpis.onlineInClientPortalCount === 1 ? 'cliente conectado' : 'clientes conectados'}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0D1A2B] p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
              Total Online Agora
            </span>
            <Globe size={15} className="text-[#0F3D91] dark:text-[#60A5FA]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-display font-bold tabular-nums text-[#0A192F] dark:text-white">
              {directory.kpis.onlineNowCount}
            </span>
            <span className="text-xs text-slate-500 dark:text-[#94A3B8] tabular-nums">
              {directory.kpis.onlineInSiteOrPanelCount} no site / painel
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0D1A2B] p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
              Usuários Cadastrados
            </span>
            <Users size={15} className="text-[#C9A86A]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-display font-bold tabular-nums text-[#0A192F] dark:text-white">
              {directory.kpis.totalRegistered}
            </span>
            <span className="text-xs text-slate-500 dark:text-[#94A3B8] tabular-nums">
              {directory.kpis.totalClientsRegistered} clientes · {directory.kpis.totalStaffRegistered} equipe
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0D1A2B] p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
              Novos Cadastros (7 dias)
            </span>
            <UserCheck size={15} className="text-amber-600 dark:text-amber-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-display font-bold tabular-nums text-[#0A192F] dark:text-white">
              {directory.kpis.newLast7DaysCount}
            </span>
            <span className="text-xs text-slate-500 dark:text-[#94A3B8] tabular-nums">
              {directory.kpis.unlinkedClientsCount} sem ficha CRM · {directory.kpis.nonGmailClientsCount} sem Gmail
            </span>
          </div>
        </div>
      </div>

      {/* Bloco Destaque: Usando o Portal do Cliente Agora */}
      <section className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0D1A2B] overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 dark:bg-white/[0.02]">
          <div className="flex items-center gap-2.5">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                directory.onlineInPortalRows.length > 0
                  ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.65)]'
                  : 'bg-slate-300 dark:bg-slate-600'
              }`}
            />
            <h3 className="text-sm font-bold text-[#0A192F] dark:text-white">
              Usando o Portal do Cliente Agora
            </h3>
            <span className="text-xs font-semibold tabular-nums text-slate-500 dark:text-[#94A3B8]">
              ({directory.onlineInPortalRows.length})
            </span>
          </div>
          {onlineOutsidePortalRows.length > 0 && (
            <span className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
              +{onlineOutsidePortalRows.length} online em outras páginas do site ou painel
            </span>
          )}
        </div>

        <div className="p-4 sm:p-5">
          {directory.onlineInPortalRows.length === 0 ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3 px-4 rounded-lg border border-dashed border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-white/[0.015]">
              <div>
                <p className="text-sm font-semibold text-[#0A192F] dark:text-[#E2E8F0]">
                  Nenhum cliente navegando no Portal do Cliente neste instante.
                </p>
                <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5">
                  Assim que um cliente entrar no Portal do Cliente (por Google ou E-mail/senha), ele aparecerá aqui automaticamente com a aba exata em uso.
                </p>
              </div>
              {onlineOutsidePortalRows.length > 0 && (
                <button
                  type="button"
                  onClick={() => setFilter('online')}
                  className="shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#0F3D91]/25 dark:border-[#60A5FA]/30 text-[#0F3D91] dark:text-[#60A5FA] hover:bg-[#0F3D91]/5 transition-colors"
                >
                  Ver {onlineOutsidePortalRows.length} online no site/painel
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {directory.onlineInPortalRows.map((row) => {
                const { label: deviceLabel, Icon: DeviceIcon } = getDeviceMeta(row.deviceType);
                const whatsappHref = buildWhatsappUrl(
                  row.linkedClient?.whatsapp || row.linkedLead?.whatsapp,
                  row.nome,
                );
                const isBusy = busyUid === row.uid;
                return (
                  <div
                    key={row.uid}
                    className="rounded-xl border border-emerald-500/30 bg-emerald-500/[0.04] dark:bg-emerald-500/[0.06] p-4 flex flex-col justify-between gap-3.5"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
                            <p className="text-sm font-bold text-[#0A192F] dark:text-white truncate">
                              {row.nome}
                            </p>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-[#94A3B8] truncate mt-0.5">
                            {row.email}
                          </p>
                        </div>
                        <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-white/80 dark:bg-[#0B1726] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-[#CBD5E1]">
                          {row.authProvider === 'password' ? <KeyRound size={10} /> : <Mail size={10} />}
                          {row.authProviderLabel}
                        </span>
                      </div>

                      <div className="rounded-lg bg-white/90 dark:bg-[#081322] border border-slate-200/80 dark:border-white/[0.08] px-3 py-2 space-y-1">
                        <div className="text-xs font-semibold text-[#0A192F] dark:text-[#E5C77B]">
                          {row.currentSection}
                        </div>
                        <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-[#94A3B8]">
                          <span className="inline-flex items-center gap-1">
                            <DeviceIcon size={11} />
                            {deviceLabel}
                          </span>
                          {row.sessionDurationLabel && (
                            <span className="inline-flex items-center gap-1">
                              <Clock size={11} />
                              {row.sessionDurationLabel}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap pt-1">
                      {row.linkedClient ? (
                        <>
                          <button
                            type="button"
                            onClick={() => onOpenClientDrawer(row.linkedClient!.id)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#0A192F] dark:bg-[#C9A86A] text-white dark:text-[#081322] hover:opacity-90 transition-opacity"
                          >
                            <ExternalLink size={12} />
                            Abrir Ficha
                          </button>
                          {canManageAccess &&
                            (!row.linkedClient.portalLiberado || row.linkedClient.userId !== row.uid) && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleLinkAndUnlock(row, row.linkedClient!)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition-colors disabled:opacity-60"
                              >
                                <Unlock size={12} />
                                {isBusy
                                  ? 'Liberando...'
                                  : row.linkedClient.userId !== row.uid
                                    ? 'Vincular & Liberar'
                                    : 'Liberar Portal'}
                              </button>
                            )}
                        </>
                      ) : canManageAccess && row.role === 'cliente' ? (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleCreateAndUnlock(row)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition-colors disabled:opacity-60"
                          >
                            <UserPlus size={12} />
                            {isBusy ? 'Criando ficha...' : 'Criar & Liberar Portal'}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setLinkModalRow(row);
                              setLinkClientSearch(row.nome || '');
                              setLinkModality('completa');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1726] text-[#0A192F] dark:text-[#E2E8F0] hover:border-[#C9A86A] transition-colors disabled:opacity-60"
                          >
                            <Link2 size={12} />
                            Vincular ficha
                          </button>
                        </>
                      ) : null}

                      {whatsappHref && (
                        <a
                          href={whatsappHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1726] text-emerald-700 dark:text-emerald-400 hover:border-emerald-500/40 transition-colors"
                        >
                          <MessageCircle size={12} />
                          WhatsApp
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Diretório Completo: Todos os Usuários Cadastrados */}
      <section className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0D1A2B] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-white/[0.08] space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#0A192F] dark:text-white">
                Todos os Usuários Cadastrados &amp; Presença
              </h3>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5">
                Ordenado automaticamente por atividade ao vivo (Portal do Cliente primeiro, depois online no site, recentes e histórico).
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-[#64748B]"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar nome, e-mail, tela..."
                className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#081322] text-[#0A192F] dark:text-white placeholder:text-slate-400 dark:placeholder:text-[#64748B] focus:outline-none focus:border-[#C9A86A]"
              />
            </div>
          </div>

          {/* Barra de filtros limpa */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {filterButtons.map((btn) => {
              const active = filter === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => setFilter(btn.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors border ${
                    active
                      ? 'bg-[#0A192F] dark:bg-[#C9A86A] text-white dark:text-[#081322] border-transparent'
                      : 'bg-white dark:bg-[#081322] text-slate-600 dark:text-[#CBD5E1] border-slate-200 dark:border-white/10 hover:border-[#C9A86A]/50'
                  }`}
                >
                  <span>{btn.label}</span>
                  <span
                    className={`tabular-nums text-[11px] ${
                      active ? 'opacity-85' : 'text-slate-400 dark:text-[#64748B]'
                    }`}
                  >
                    {btn.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Tabela Responsiva */}
        {filteredRows.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-[#94A3B8]">
            Nenhum usuário encontrado para o filtro selecionado.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/[0.08] bg-slate-50/80 dark:bg-white/[0.02] text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
                  <th className="py-3 px-4">Usuário &amp; Método</th>
                  <th className="py-3 px-4">Status ao Vivo</th>
                  <th className="py-3 px-4">Tela Atual / Última Atividade</th>
                  <th className="py-3 px-4">Cadastro &amp; CRM</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 dark:divide-white/[0.06] text-xs">
                {filteredRows.map((row) => {
                  const { label: deviceLabel, Icon: DeviceIcon } = getDeviceMeta(row.deviceType);
                  const whatsappHref = buildWhatsappUrl(
                    row.linkedClient?.whatsapp || row.linkedLead?.whatsapp,
                    row.nome,
                  );
                  const isBusy = busyUid === row.uid;

                  return (
                    <tr
                      key={row.uid}
                      className={`hover:bg-slate-50/70 dark:hover:bg-white/[0.02] transition-colors ${
                        row.isInClientPortalNow ? 'bg-emerald-500/[0.03] dark:bg-emerald-500/[0.04]' : ''
                      }`}
                    >
                      {/* Coluna 1: Usuário & Método */}
                      <td className="py-3.5 px-4 align-top">
                        <div className="flex items-start gap-2.5 min-w-[210px]">
                          <div className="h-8 w-8 rounded-lg bg-[#0A192F]/10 dark:bg-white/10 text-[#0A192F] dark:text-[#E5C77B] flex items-center justify-center font-bold text-xs shrink-0 uppercase">
                            {(row.nome || row.email || 'U').slice(0, 2)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-semibold text-[#0A192F] dark:text-white truncate max-w-[210px]">
                                {row.nome}
                              </span>
                              {row.role !== 'cliente' && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#0F3D91]/10 dark:bg-[#60A5FA]/15 text-[#0F3D91] dark:text-[#60A5FA] uppercase">
                                  <ShieldCheck size={10} />
                                  {row.role}
                                </span>
                              )}
                              {row.isNewLast7Days && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#C9A86A]/18 text-[#8C6A29] dark:text-[#E5C77B]">
                                  Novo
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] truncate max-w-[240px]">
                              {row.email}
                            </p>
                            <div className="flex items-center gap-2 mt-1 flex-wrap text-[10px] text-slate-500 dark:text-[#94A3B8]">
                              <span className="inline-flex items-center gap-1">
                                {row.authProvider === 'password' ? <KeyRound size={10} /> : <Mail size={10} />}
                                {row.authProviderLabel}
                              </span>
                              {row.isNonGmail && row.role === 'cliente' && (
                                <span className="px-1.5 py-0.2 rounded border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 font-medium">
                                  Sem Gmail ({row.emailProviderLabel})
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Coluna 2: Status ao Vivo */}
                      <td className="py-3.5 px-4 align-top whitespace-nowrap">
                        {row.presenceStatus === 'online_portal' ? (
                          <div className="space-y-0.5">
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                              <span className="h-2 w-2 rounded-full bg-emerald-500" />
                              Online no Portal
                            </span>
                            {row.sessionDurationLabel && (
                              <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                                {row.sessionDurationLabel}
                              </p>
                            )}
                          </div>
                        ) : row.presenceStatus === 'online_site' ? (
                          <div className="space-y-0.5">
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#0F3D91]/12 dark:bg-[#60A5FA]/15 text-[#0F3D91] dark:text-[#93C5FD] border border-[#0F3D91]/25 dark:border-[#60A5FA]/25">
                              <span className="h-2 w-2 rounded-full bg-[#0F3D91] dark:bg-[#60A5FA]" />
                              {row.role === 'cliente' ? 'Online no Site' : 'Online no Painel'}
                            </span>
                            {row.sessionDurationLabel && (
                              <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                                {row.sessionDurationLabel}
                              </p>
                            )}
                          </div>
                        ) : row.presenceStatus === 'recent' ? (
                          <div className="space-y-0.5">
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-500/12 text-amber-700 dark:text-amber-300 border border-amber-500/25">
                              <span className="h-2 w-2 rounded-full bg-amber-500" />
                              Ativo recentemente
                            </span>
                            <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                              {row.relativeLastSeen}
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-0.5">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
                              <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-slate-600" />
                              Offline
                            </span>
                            <p className="text-[11px] text-slate-400 dark:text-[#64748B]">
                              {row.relativeLastSeen}
                            </p>
                          </div>
                        )}
                      </td>

                      {/* Coluna 3: Tela Atual / Última Atividade */}
                      <td className="py-3.5 px-4 align-top min-w-[190px]">
                        <p className="font-medium text-[#0A192F] dark:text-[#E2E8F0]">
                          {row.currentSection}
                        </p>
                        <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500 dark:text-[#94A3B8]">
                          {row.deviceType && (
                            <span className="inline-flex items-center gap-1">
                              <DeviceIcon size={11} />
                              {deviceLabel}
                            </span>
                          )}
                          {row.lastSeenAt && (
                            <span className="tabular-nums text-slate-400 dark:text-[#64748B]">
                              {formatDateTimeBR(row.lastSeenAt)}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Coluna 4: Cadastro & CRM */}
                      <td className="py-3.5 px-4 align-top whitespace-nowrap">
                        <div className="space-y-1">
                          {row.linkedClient && row.linkedClient.userId !== row.uid ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                              <Link2 size={12} />
                              Vínculo manual pendente
                            </span>
                          ) : row.crmLinkStatus === 'portal_liberado' ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 size={12} />
                              Portal Liberado
                            </span>
                          ) : row.crmLinkStatus === 'portal_pendente' ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                              <Lock size={12} />
                              CRM pendente de liberação
                            </span>
                          ) : row.crmLinkStatus === 'sem_ficha_crm' ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-[#CBD5E1]">
                              <UserPlus size={12} className="text-[#C9A86A]" />
                              Cadastrado · Sem ficha CRM
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
                              <ShieldCheck size={12} />
                              Equipe Interna
                            </span>
                          )}
                          <p className="text-[11px] text-slate-400 dark:text-[#64748B] tabular-nums">
                            Cadastro: {formatDateTimeBR(row.createdAt)}
                          </p>
                        </div>
                      </td>

                      {/* Coluna 5: Ações */}
                      <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5 flex-wrap">
                          {row.linkedClient ? (
                            <>
                              <button
                                type="button"
                                onClick={() => onOpenClientDrawer(row.linkedClient!.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-slate-200 dark:border-white/10 bg-white dark:bg-[#081322] text-[#0A192F] dark:text-[#E2E8F0] hover:border-[#C9A86A] transition-colors"
                              >
                                <ExternalLink size={11} />
                                Ficha
                              </button>
                              {canManageAccess && row.linkedClient.userId !== row.uid ? (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleLinkAndUnlock(row, row.linkedClient!)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition-colors disabled:opacity-60"
                                >
                                  <Link2 size={11} />
                                  {isBusy ? 'Vinculando...' : 'Vincular & Liberar'}
                                </button>
                              ) : canManageAccess ? (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleTogglePortal(row)}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors disabled:opacity-60 ${
                                    row.linkedClient.portalLiberado
                                      ? 'border border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#94A3B8] hover:border-red-400 hover:text-red-600 dark:hover:text-red-400'
                                      : 'bg-emerald-600 text-white hover:bg-emerald-700'
                                  }`}
                                >
                                  {row.linkedClient.portalLiberado ? (
                                    <>
                                      <Lock size={11} />
                                      Bloquear
                                    </>
                                  ) : (
                                    <>
                                      <Unlock size={11} />
                                      {isBusy ? '...' : 'Liberar'}
                                    </>
                                  )}
                                </button>
                              ) : null}
                            </>
                          ) : canManageAccess && row.role === 'cliente' ? (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleCreateAndUnlock(row)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#0A192F] dark:bg-[#C9A86A] text-white dark:text-[#081322] hover:opacity-90 transition-opacity disabled:opacity-60"
                              >
                                <UserPlus size={11} />
                                {isBusy ? 'Criando...' : 'Criar & Liberar'}
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setLinkModalRow(row);
                                  setLinkClientSearch(row.nome || '');
                                  setLinkModality('completa');
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-slate-200 dark:border-white/10 bg-white dark:bg-[#081322] text-[#0A192F] dark:text-[#E2E8F0] hover:border-[#C9A86A] transition-colors disabled:opacity-60"
                              >
                                <Link2 size={11} />
                                Vincular ficha
                              </button>
                            </>
                          ) : null}

                          {whatsappHref && (
                            <a
                              href={whatsappHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Chamar no WhatsApp"
                              className="inline-flex items-center justify-center h-7 w-7 rounded-lg border border-slate-200 dark:border-white/10 text-emerald-700 dark:text-emerald-400 hover:border-emerald-500/50 transition-colors"
                            >
                              <MessageCircle size={13} />
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modal: Vincular conta cadastrada a uma ficha CRM existente e liberar manualmente */}
      {linkModalRow && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="link-client-modal-title"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1A2B] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-white/[0.08] flex items-start justify-between gap-3">
              <div>
                <h3 id="link-client-modal-title" className="text-base font-bold text-[#0A192F] dark:text-white">
                  Liberar &amp; Vincular Conta Manualmente
                </h3>
                <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5">
                  Conta selecionada: <strong className="text-[#0A192F] dark:text-[#E2E8F0]">{linkModalRow.nome}</strong> ({linkModalRow.email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLinkModalRow(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white"
                aria-label="Fechar"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#0A192F] dark:text-[#E2E8F0]">
                  Modalidade a liberar
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'completa', label: 'Consultoria Completa' },
                      { id: 'orientativa', label: 'Consultoria Orientativa' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setLinkModality(opt.id)}
                      className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                        linkModality === opt.id
                          ? 'bg-[#0A192F] dark:bg-[#C9A86A] text-white dark:text-[#081322] border-transparent'
                          : 'bg-white dark:bg-[#081322] text-slate-700 dark:text-[#CBD5E1] border-slate-200 dark:border-white/10'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#0A192F] dark:text-[#E2E8F0]">
                  Escolha uma ficha existente no CRM (mesmo com outro e-mail)
                </label>
                <div className="relative">
                  <Search
                    size={14}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-[#64748B]"
                  />
                  <input
                    type="text"
                    value={linkClientSearch}
                    onChange={(e) => setLinkClientSearch(e.target.value)}
                    placeholder="Buscar cliente por nome, e-mail ou CPF..."
                    className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-[#081322] text-[#0A192F] dark:text-white focus:outline-none focus:border-[#C9A86A]"
                  />
                </div>
              </div>

              <div className="max-h-60 overflow-y-auto divide-y divide-slate-200/80 dark:divide-white/[0.06] rounded-xl border border-slate-200 dark:border-white/[0.08]">
                {linkableClients.length === 0 ? (
                  <div className="p-4 text-center text-xs text-slate-500 dark:text-[#94A3B8]">
                    Nenhuma ficha CRM encontrada para essa busca.
                  </div>
                ) : (
                  linkableClients.map((client) => {
                    const isBusy = busyUid === linkModalRow.uid;
                    return (
                      <div
                        key={client.id}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-white/[0.03]"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#0A192F] dark:text-white truncate">
                            {client.nomeCompleto}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] truncate">
                            {client.email || 'Sem e-mail'} {client.cpf ? `· CPF ${client.cpf}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleLinkAndUnlock(linkModalRow, client, linkModality)}
                          className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition-colors disabled:opacity-60"
                        >
                          <Unlock size={11} />
                          {isBusy ? 'Liberando...' : 'Vincular & Liberar'}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-white/[0.08] flex items-center justify-between gap-3 flex-wrap">
                <span className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                  Ou crie uma ficha nova direto para este usuário:
                </span>
                <button
                  type="button"
                  disabled={busyUid === linkModalRow.uid}
                  onClick={async () => {
                    const target = linkModalRow;
                    setLinkModalRow(null);
                    await handleCreateAndUnlock(target, linkModality);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#0A192F] dark:bg-[#C9A86A] text-white dark:text-[#081322] hover:opacity-90 disabled:opacity-60"
                >
                  <UserPlus size={12} />
                  Criar ficha nova &amp; Liberar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

