import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Lock,
  RotateCcw,
  Search,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import type {
  AccessDeniedConflictOrigin,
  AccessDeniedLog,
  Client,
  UserProfile,
} from '../../types/domain';
import { fetchAccessDeniedLogsCached } from '../../services/accessDeniedAuditService';
import { fetchRegisteredUsersCached } from '../../services/presenceService';
import {
  crossCheckAccessDeniedWithLiveRecords,
  getConflictOriginMeta,
} from '../../utils/accessDeniedDiagnostics';
import { exportToCSV, formatDateTimeBR } from '../../utils/formatters';
import { translateAppError } from '../../services/errorService';

interface AccessDeniedAuditPanelProps {
  clients?: Client[];
  registeredUsers?: UserProfile[];
}

type OriginFilter = 'todos' | AccessDeniedConflictOrigin;

export const AccessDeniedAuditPanel: React.FC<AccessDeniedAuditPanelProps> = ({
  clients = [],
  registeredUsers = [],
}) => {
  const [logs, setLogs] = useState<AccessDeniedLog[]>([]);
  const [fallbackUsers, setFallbackUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [originFilter, setOriginFilter] = useState<OriginFilter>('todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const effectiveUsers = registeredUsers.length > 0 ? registeredUsers : fallbackUsers;

  const loadLogs = useCallback(
    async (options?: { force?: boolean }) => {
      const isForce = Boolean(options?.force);
      if (isForce) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setErrorMsg(null);
      try {
        const [fetchedLogs, fetchedUsers] = await Promise.all([
          fetchAccessDeniedLogsCached({ force: isForce }),
          registeredUsers.length === 0
            ? fetchRegisteredUsersCached(isForce).catch(() => [] as UserProfile[])
            : Promise.resolve([] as UserProfile[]),
        ]);
        setLogs(fetchedLogs);
        if (registeredUsers.length === 0 && fetchedUsers.length > 0) {
          setFallbackUsers(fetchedUsers);
        }
      } catch (err) {
        setErrorMsg(translateAppError(err, { source: 'access-denied-logs' }).message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [registeredUsers.length],
  );

  useEffect(() => {
    void loadLogs({ force: false });
  }, [loadLogs]);

  const stats = useMemo(() => {
    let usersOrLink = 0;
    let rls = 0;
    let emailOrRole = 0;
    for (const item of logs) {
      if (item.conflictOrigin === 'tabela_usuarios' || item.conflictOrigin === 'vinculo_cliente') {
        usersOrLink += 1;
      } else if (item.conflictOrigin === 'regra_rls') {
        rls += 1;
      } else {
        emailOrRole += 1;
      }
    }
    return {
      total: logs.length,
      usersOrLink,
      rls,
      emailOrRole,
    };
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((item) => {
      if (originFilter !== 'todos' && item.conflictOrigin !== originFilter) {
        return false;
      }
      if (!q) return true;
      return (
        (item.actorEmail || '').toLowerCase().includes(q) ||
        (item.actorUid || '').toLowerCase().includes(q) ||
        (item.targetPath || '').toLowerCase().includes(q) ||
        (item.targetCollection || '').toLowerCase().includes(q) ||
        (item.probableCause || '').toLowerCase().includes(q) ||
        (item.originRoute || '').toLowerCase().includes(q) ||
        (item.operation || '').toLowerCase().includes(q)
      );
    });
  }, [logs, originFilter, searchQuery]);

  const handleExportCsv = () => {
    exportToCSV(
      'acessos-negados-diagnostico-rls',
      [
        'Data',
        'Origem do Conflito',
        'Operação',
        'Caminho',
        'Rota',
        'E-mail',
        'UID',
        'E-mail Verificado',
        'Provedor',
        'Papel (users)',
        'Status (users)',
        'ClientId (users)',
        'Causa Provável',
        'Ação Recomendada',
      ],
      filteredLogs.map((item) => [
        formatDateTimeBR(item.createdAt),
        getConflictOriginMeta(item.conflictOrigin).label,
        item.operation.toUpperCase(),
        item.targetPath,
        item.originRoute || '/',
        item.actorEmail,
        item.actorUid,
        item.emailVerified ? 'Sim' : 'Não',
        item.authProvider,
        item.userRole,
        item.userStatus,
        item.userClientId || '',
        item.probableCause,
        item.recommendedAction,
      ]),
    );
  };

  const filterButtons: Array<{ id: OriginFilter; label: string }> = [
    { id: 'todos', label: 'Todos' },
    { id: 'tabela_usuarios', label: 'Tabela users' },
    { id: 'vinculo_cliente', label: 'Vínculo cliente' },
    { id: 'regra_rls', label: 'Regra RLS' },
    { id: 'sessao_email', label: 'E-mail / Sessão' },
    { id: 'escopo_papel', label: 'Escopo RBAC' },
  ];

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl p-4 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#C82333] dark:text-red-400" />
              Log de Auditoria de Acessos Negados &amp; Diagnóstico RLS
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-2xl">
              Registra automaticamente tentativas bloqueadas com erro de acesso restrito e classifica se o conflito
              veio da tabela <code className="px-1 py-0.5 rounded bg-slate-100 dark:bg-[#162238] text-[11px]">users</code>,
              do vínculo <code className="px-1 py-0.5 rounded bg-slate-100 dark:bg-[#162238] text-[11px]">users ↔ clients</code>{' '}
              ou diretamente de uma regra de segurança (RLS).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={refreshing || loading}
              onClick={() => void loadLogs({ force: true })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238] disabled:opacity-50"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              {refreshing ? 'Atualizando...' : 'Atualizar'}
            </button>
            <button
              type="button"
              disabled={filteredLogs.length === 0}
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#162238] disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar CSV
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47]">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Bloqueios registrados</p>
            <p className="text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">{stats.total}</p>
          </div>
          <div className="p-3 rounded-lg bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-900/60">
            <p className="text-[11px] font-medium text-amber-900 dark:text-amber-300">Conflito users / vínculo</p>
            <p className="text-lg font-bold tabular-nums text-amber-800 dark:text-amber-200">{stats.usersOrLink}</p>
          </div>
          <div className="p-3 rounded-lg bg-red-50/70 dark:bg-red-950/25 border border-red-200 dark:border-red-900/60">
            <p className="text-[11px] font-medium text-red-900 dark:text-red-300">Bloqueio na Regra RLS</p>
            <p className="text-lg font-bold tabular-nums text-[#C82333] dark:text-red-300">{stats.rls}</p>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47]">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">E-mail / Escopo RBAC</p>
            <p className="text-lg font-bold tabular-nums text-slate-700 dark:text-slate-200">{stats.emailOrRole}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por e-mail, UID, coleção, caminho ou causa..."
              className="w-full pl-8 pr-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs text-slate-800 dark:text-slate-100"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {filterButtons.map((btn) => {
              const active = originFilter === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => setOriginFilter(btn.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                    active
                      ? 'bg-[var(--color-primary)] text-white border-[var(--color-primary)]'
                      : 'bg-white dark:bg-[#0D1422] text-slate-700 dark:text-slate-200 border-slate-300 dark:border-[#2C3F5E] hover:bg-slate-50 dark:hover:bg-[#162238]'
                  }`}
                >
                  {btn.label}
                </button>
              );
            })}
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 text-xs text-red-800 dark:text-red-300 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl divide-y divide-slate-100 dark:divide-[#1E2E47] overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
            Carregando trilha de acessos negados...
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="p-8 text-center space-y-1.5">
            <Lock className="w-6 h-6 mx-auto text-slate-400" />
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Nenhuma tentativa de acesso negado encontrada para o filtro atual.
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Quando qualquer conta enfrentar um bloqueio de permissão, o diagnóstico completo será registrado aqui.
            </p>
          </div>
        ) : (
          filteredLogs.map((item) => {
            const originMeta = getConflictOriginMeta(item.conflictOrigin);
            const isExpanded = expandedId === item.id;
            const liveCheck = isExpanded
              ? crossCheckAccessDeniedWithLiveRecords(item, effectiveUsers, clients)
              : null;

            return (
              <div
                key={item.id}
                className="p-3.5 text-xs space-y-2.5 hover:bg-slate-50/60 dark:hover:bg-[#162238]/60 transition-colors"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-bold ${originMeta.toneClass}`}
                      >
                        {originMeta.label}
                      </span>
                      <span className="font-mono font-bold text-[11px] text-slate-700 dark:text-slate-200 uppercase">
                        {item.operation}
                      </span>
                      <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#162238] text-[11px] text-slate-800 dark:text-slate-100 font-mono break-all">
                        {item.targetPath}
                      </code>
                      {item.originRoute && (
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          em {item.originRoute}
                        </span>
                      )}
                    </div>

                    <p className="text-slate-700 dark:text-slate-200 leading-relaxed">{item.probableCause}</p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                      <span>
                        Conta:{' '}
                        <strong className="text-slate-800 dark:text-slate-100">{item.actorEmail}</strong>
                      </span>
                      <span>
                        E-mail:{' '}
                        <strong
                          className={
                            item.emailVerified
                              ? 'text-emerald-700 dark:text-emerald-300'
                              : 'text-amber-700 dark:text-amber-300'
                          }
                        >
                          {item.emailVerified ? 'verificado' : 'não verificado'}
                        </strong>{' '}
                        ({item.authProvider})
                      </span>
                      <span>
                        users: <strong>{item.userRole}</strong> / <strong>{item.userStatus}</strong>
                        {item.userClientId ? ` · clientId=${item.userClientId}` : ' · sem clientId'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right text-slate-500 dark:text-slate-400">
                      <p className="text-[11px] tabular-nums font-medium text-slate-700 dark:text-slate-200">
                        {formatDateTimeBR(item.createdAt)}
                      </p>
                      <p className="text-[10px] font-mono text-slate-400">{item.actorUid.slice(0, 12)}…</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : item.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2E47] whitespace-nowrap"
                    >
                      {isExpanded ? (
                        <>
                          Ocultar diagnóstico
                          <ChevronUp className="w-3.5 h-3.5" />
                        </>
                      ) : (
                        <>
                          Diagnosticar
                          <ChevronDown className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {isExpanded && liveCheck && (
                  <div className="pt-3 mt-2 border-t border-slate-100 dark:border-[#1E2E47] space-y-3">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                      <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47] space-y-2">
                        <p className="text-[11px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                          Ação Recomendada
                        </p>
                        <p className="text-xs text-slate-800 dark:text-slate-100 leading-relaxed">
                          {item.recommendedAction}
                        </p>
                        <div className="pt-2 border-t border-slate-200/70 dark:border-[#1E2E47] text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5 font-mono">
                          <p>UID: {item.actorUid}</p>
                          <p>
                            Erro: {item.errorCode} · Origem: {item.source}
                          </p>
                          <p className="break-all">Detalhe: {item.errorSummary}</p>
                        </div>
                      </div>

                      <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47] space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                            Cruzamento ao Vivo (Tabela users × clients × RLS)
                          </p>
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-bold ${
                              getConflictOriginMeta(liveCheck.liveVerdict.conflictOrigin).toneClass
                            }`}
                          >
                            Atual: {getConflictOriginMeta(liveCheck.liveVerdict.conflictOrigin).shortTag}
                          </span>
                        </div>

                        <div className="space-y-1.5">
                          {liveCheck.liveVerdict.checks.map((chk, idx) => (
                            <div key={idx} className="flex items-start gap-2 text-[11px]">
                              {chk.status === 'ok' ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                              ) : chk.status === 'warn' ? (
                                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                              ) : (
                                <XCircle className="w-3.5 h-3.5 text-[#C82333] dark:text-red-400 shrink-0 mt-0.5" />
                              )}
                              <div>
                                <span className="font-semibold text-slate-800 dark:text-slate-100">
                                  {chk.label}:
                                </span>{' '}
                                <span className="text-slate-600 dark:text-slate-300">{chk.detail}</span>
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="pt-2 border-t border-slate-200/70 dark:border-[#1E2E47] grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                          <div>
                            <p className="font-semibold text-slate-700 dark:text-slate-200">Registro atual em users</p>
                            {liveCheck.liveUser ? (
                              <p className="text-slate-600 dark:text-slate-300 font-mono">
                                role={liveCheck.liveUser.role} · status={liveCheck.liveUser.status || 'ativo'} ·
                                clientId={liveCheck.liveUser.clientId || 'vazio'}
                              </p>
                            ) : (
                              <p className="text-amber-700 dark:text-amber-300">
                                Não localizado nos {effectiveUsers.length} perfis carregados.
                              </p>
                            )}
                          </div>
                          <div>
                            <p className="font-semibold text-slate-700 dark:text-slate-200">Registro atual em clients</p>
                            {liveCheck.liveClient ? (
                              <p className="text-slate-600 dark:text-slate-300 font-mono">
                                id={liveCheck.liveClient.id} · userId={liveCheck.liveClient.userId || 'vazio'} ·
                                portal={liveCheck.liveClient.portalLiberado ? 'liberado' : 'pendente'}
                              </p>
                            ) : (
                              <p className="text-slate-500 dark:text-slate-400">Sem ficha de cliente vinculada.</p>
                            )}
                          </div>
                        </div>

                        {liveCheck.driftNotes.length > 0 && (
                          <div className="p-2 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-[11px] text-amber-900 dark:text-amber-200 space-y-0.5">
                            <p className="font-bold">Diferenças detectadas desde o incidente:</p>
                            {liveCheck.driftNotes.map((note, idx) => (
                              <p key={idx}>• {note}</p>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
