import React from 'react';
import { Download, RotateCcw, Shield } from 'lucide-react';
import type { AuditLog, Client, UserProfile } from '../../../types/domain';
import { formatEntityLabel, type AdminLogOperationType } from '../../../utils/auditClassification';
import { exportToCSV, formatDateTimeBR } from '../../../utils/formatters';
import { AccessDeniedAuditPanel } from '../AccessDeniedAuditPanel';

export interface EnrichedAuditLog extends AuditLog {
  resolvedOp: AdminLogOperationType;
  resolvedSensitive: boolean;
  resolvedResumo: string;
}

interface AdminAuditoriaTabProps {
  auditSubView: 'acessos_negados' | 'trilha_admin';
  setAuditSubView: (v: 'acessos_negados' | 'trilha_admin') => void;
  clients: Client[];
  registeredUsers: UserProfile[];
  auditStats: {
    total: number;
    creates: number;
    updates: number;
    deletes: number;
    permissionsOrSensitive: number;
    fromLogsSubcollection: number;
  };
  auditFilter: string;
  setAuditFilter: (v: string) => void;
  auditOpFilter: 'all' | AdminLogOperationType | 'sensitive_all' | 'role_changes';
  setAuditOpFilter: (v: 'all' | AdminLogOperationType | 'sensitive_all' | 'role_changes') => void;
  filteredLogs: EnrichedAuditLog[];
  expandedAuditId: string | null;
  setExpandedAuditId: (id: string | null) => void;
  refreshingAudit: boolean;
  setRefreshingAudit: (v: boolean) => void;
  onRefresh: () => Promise<void>;
}

export const AdminAuditoriaTab: React.FC<AdminAuditoriaTabProps> = ({
  auditSubView,
  setAuditSubView,
  clients,
  registeredUsers,
  auditStats,
  auditFilter,
  setAuditFilter,
  auditOpFilter,
  setAuditOpFilter,
  filteredLogs,
  expandedAuditId,
  setExpandedAuditId,
  refreshingAudit,
  setRefreshingAudit,
  onRefresh,
}) => {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl p-2">
        <button
          type="button"
          onClick={() => setAuditSubView('acessos_negados')}
          className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
            auditSubView === 'acessos_negados'
              ? 'bg-[var(--color-primary)] text-white'
              : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#162238]'
          }`}
        >
          Acessos Negados &amp; Diagnóstico RLS
        </button>
        <button
          type="button"
          onClick={() => setAuditSubView('trilha_admin')}
          className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
            auditSubView === 'trilha_admin'
              ? 'bg-[var(--color-primary)] text-white'
              : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#162238]'
          }`}
        >
          Trilha de Alterações Administrativas ({auditStats.total})
        </button>
      </div>

      {auditSubView === 'acessos_negados' ? (
        <AccessDeniedAuditPanel clients={clients} registeredUsers={registeredUsers} />
      ) : (
        <div className="space-y-4">
          <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Shield className="w-4 h-4 text-[var(--color-primary)]" />
                  Trilha Imutável de Auditoria Administrativa
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Registra criações, edições, exclusões e alterações de permissões/dados sensíveis na
                  coleção imutável{' '}
                  <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#162238] text-slate-800 dark:text-slate-100 text-[11px]">
                    auditLogs
                  </code>
                  .
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={refreshingAudit}
                  onClick={async () => {
                    setRefreshingAudit(true);
                    try {
                      await onRefresh();
                    } finally {
                      setRefreshingAudit(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238] disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {refreshingAudit ? 'Atualizando...' : 'Atualizar'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    exportToCSV(
                      'auditoria-dm-integra',
                      [
                        'Data',
                        'Tipo',
                        'Sensível',
                        'Ator',
                        'Papel',
                        'Ação',
                        'Entidade',
                        'ID',
                        'Campo',
                        'Resumo',
                      ],
                      filteredLogs.map((l) => [
                        formatDateTimeBR(l.createdAt),
                        l.resolvedOp,
                        l.resolvedSensitive ? 'Sim' : 'Não',
                        l.actorEmail,
                        l.actorRole,
                        l.acao,
                        formatEntityLabel(l.entidade),
                        l.entidadeId,
                        l.campo || '',
                        l.resolvedResumo,
                      ]),
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#162238]"
                >
                  <Download className="w-3.5 h-3.5" />
                  Exportar CSV
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-1">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47]">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Total de registros
                </p>
                <p className="text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {auditStats.total}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47]">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Permissões &amp; Sensíveis
                </p>
                <p className="text-lg font-bold tabular-nums text-amber-800 dark:text-amber-300">
                  {auditStats.permissionsOrSensitive}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47]">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Exclusões registradas
                </p>
                <p className="text-lg font-bold tabular-nums text-[#C82333] dark:text-red-400">
                  {auditStats.deletes}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47]">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Subcoleção logs
                </p>
                <p className="text-lg font-bold tabular-nums text-[var(--color-primary)]">
                  {auditStats.fromLogsSubcollection}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <input
                value={auditFilter}
                onChange={(e) => setAuditFilter(e.target.value)}
                placeholder="Buscar por usuário, entidade, ID, ação ou resumo..."
                className="flex-1 min-w-[220px] px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs"
              />
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: 'Todos' },
                    { id: 'role_changes', label: 'Alterações de Role' },
                    { id: 'create', label: 'Criação' },
                    { id: 'update', label: 'Edição' },
                    { id: 'delete', label: 'Exclusão' },
                    { id: 'sensitive_all', label: 'Permissões & Sensíveis' },
                  ] as const
                ).map((op) => (
                  <button
                    key={op.id}
                    type="button"
                    onClick={() => setAuditOpFilter(op.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap shrink-0 transition-colors ${
                      auditOpFilter === op.id
                        ? 'border-[var(--color-primary)] bg-slate-900 text-white'
                        : 'border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238]'
                    }`}
                  >
                    {op.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl divide-y divide-slate-200 dark:divide-[#1E2E47] overflow-hidden">
            {filteredLogs.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                Nenhum registro de auditoria encontrado para os filtros atuais.
              </div>
            ) : (
              filteredLogs.slice(0, 120).map((l) => {
                const isExpanded = expandedAuditId === l.id;
                const opLabel =
                  l.resolvedOp === 'create'
                    ? 'CRIAÇÃO'
                    : l.resolvedOp === 'delete'
                      ? 'EXCLUSÃO'
                      : l.resolvedOp === 'permission'
                        ? 'PERMISSÃO'
                        : l.resolvedOp === 'sensitive'
                          ? 'SENSÍVEL'
                          : 'EDIÇÃO';
                const opTone =
                  l.resolvedOp === 'delete'
                    ? 'text-[#C82333]'
                    : l.resolvedOp === 'permission' || l.resolvedOp === 'sensitive'
                      ? 'text-amber-800 dark:text-amber-300'
                      : l.resolvedOp === 'create'
                        ? 'text-emerald-800 dark:text-emerald-300'
                        : 'text-slate-700 dark:text-slate-200';
                const hasDiff = l.antes !== undefined || l.depois !== undefined;
                return (
                  <div
                    key={l.id}
                    className="p-3.5 text-xs space-y-2 hover:bg-slate-50/60 dark:hover:bg-[#162238] transition-colors"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className={`font-bold tracking-wide text-[11px] ${opTone}`}>
                            {opLabel}
                          </span>
                          {l.resolvedSensitive && (
                            <span className="text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                              · Dado sensível
                            </span>
                          )}
                          <span className="font-bold text-slate-900 dark:text-slate-100">
                            {formatEntityLabel(l.entidade)}
                          </span>
                          <span className="text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                            ({l.entidadeId})
                          </span>
                        </div>
                        <p className="text-slate-700 dark:text-slate-200">{l.resolvedResumo}</p>
                        {(l.oldRole || l.newRole) && (
                          <p className="text-[11px] text-slate-600 dark:text-slate-300 font-mono pt-0.5">
                            Permissão:{' '}
                            <span className="text-slate-500 dark:text-slate-400">
                              {l.oldRole || 'nenhuma'}
                            </span>{' '}
                            →{' '}
                            <strong className="text-[#0B1F33] dark:text-slate-100">
                              {l.newRole}
                            </strong>
                            {' · '}Admin UID:{' '}
                            <span className="text-slate-700 dark:text-slate-200">
                              {l.adminUid || l.actorUid}
                            </span>
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right text-slate-500 dark:text-slate-400">
                          <p className="font-medium text-slate-700 dark:text-slate-200">
                            {l.actorNome ? `${l.actorNome} · ` : ''}
                            {l.actorEmail} ({l.actorRole})
                          </p>
                          <p className="text-[11px] tabular-nums">
                            {formatDateTimeBR(l.createdAt)}
                            {l.sourceSubcollection ? ' · logs' : ''}
                          </p>
                        </div>
                        {hasDiff && (
                          <button
                            type="button"
                            onClick={() => setExpandedAuditId(isExpanded ? null : l.id)}
                            className="px-2.5 py-1 rounded border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2E47] whitespace-nowrap"
                          >
                            {isExpanded ? 'Ocultar detalhes' : 'Ver detalhes'}
                          </button>
                        )}
                      </div>
                    </div>
                    {isExpanded && hasDiff && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-[#1E2E47]">
                        <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47] overflow-x-auto">
                          <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                            Antes
                          </p>
                          <pre className="text-[11px] text-slate-700 dark:text-slate-200 whitespace-pre-wrap break-all font-mono">
                            {l.antes !== undefined
                              ? JSON.stringify(l.antes, null, 2)
                              : '— (novo registro)'}
                          </pre>
                        </div>
                        <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47] overflow-x-auto">
                          <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                            Depois
                          </p>
                          <pre className="text-[11px] text-slate-700 dark:text-slate-200 whitespace-pre-wrap break-all font-mono">
                            {l.depois !== undefined
                              ? JSON.stringify(l.depois, null, 2)
                              : '— (registro excluído)'}
                          </pre>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
