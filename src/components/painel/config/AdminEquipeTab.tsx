import React from 'react';
import { CheckCircle2, History, Shield, Trash2 } from 'lucide-react';
import { auth } from '../../../firebase';
import { isPrimaryAdminEmail } from '../../../services/adminSecurityService';
import { saveDocumentAudited } from '../../../services/firestoreService';
import type { RoleChangeAuditEvent, UserProfile, UserRole } from '../../../types/domain';
import { formatDateTimeBR } from '../../../utils/formatters';

interface AdminEquipeTabProps {
  role: UserRole;
  effectiveRole: UserRole;
  userProfile: UserProfile;
  usersList: UserProfile[];
  roleChangeEvents: RoleChangeAuditEvent[];
  roleMonitorLoaded: boolean;
  loadUsers: () => Promise<void>;
  onRefresh: () => Promise<void>;
  setFeedback: (msg: string | null) => void;
  setErrorMsg: (msg: string | null) => void;
  setEditingMember: (u: UserProfile) => void;
  setAdminDeleteTarget: (target: {
    kind: 'user' | 'ruleVersion';
    id: string;
    label: string;
    item: any;
  }) => void;
  formatActionError: (err: unknown, fallback: string) => string;
}

export const AdminEquipeTab: React.FC<AdminEquipeTabProps> = ({
  role,
  effectiveRole,
  userProfile,
  usersList,
  roleChangeEvents,
  roleMonitorLoaded,
  loadUsers,
  onRefresh,
  setFeedback,
  setErrorMsg,
  setEditingMember,
  setAdminDeleteTarget,
  formatActionError,
}) => {
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[#1E3349] bg-[#0B1F33] text-white p-5 flex flex-wrap items-center justify-between gap-4 shadow-[0_8px_22px_rgba(11,31,51,0.12)]">
        <div className="space-y-1">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#E6C55A]">
            Governança &amp; Inicialização Segura Firebase Security Rules
          </p>
          <p className="text-sm font-bold text-white flex flex-wrap items-center gap-1.5">
            <Shield className="w-4 h-4 text-[#E6C55A] shrink-0" />
            Administrador Principal (Acesso Total):{' '}
            <span className="font-mono text-[#E6C55A]">deivisonjoaquim@gmail.com</span>
          </p>
          <p className="text-[11px] text-slate-300">
            Sessão Google ativa:{' '}
            <strong className="text-white">{auth.currentUser?.email || userProfile.email}</strong>
            {' · '}Campo <code className="font-mono text-[#E6C55A]">role</code>:{' '}
            <strong className="font-mono text-white">{effectiveRole}</strong>
            {' · '}Status: <strong className="text-emerald-300">{userProfile.status}</strong>
          </p>
        </div>
        <div className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-emerald-400/30 bg-emerald-500/10 text-xs font-semibold text-emerald-200">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
          Permissões sincronizadas automaticamente no login
        </div>
      </div>
      <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl overflow-x-auto">
        <table className="w-full min-w-[820px] text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-[#1E2E47] text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-[#111C30]">
              <th className="py-3 px-4 font-semibold">Usuário</th>
              <th className="py-3 px-4 font-semibold">E-mail</th>
              <th className="py-3 px-4 font-semibold">Papel (Role)</th>
              <th className="py-3 px-4 font-semibold">Status</th>
              <th className="py-3 px-4 font-semibold text-right">Perfil Quem Somos</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-[#1E2E47] text-xs">
            {usersList.map((u) => {
              const isProtectedPrimaryAdmin = isPrimaryAdminEmail(u.email);
              return (
                <tr key={u.uid}>
                  <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100">
                    <div className="flex items-center gap-2">
                      <span>{u.nome}</span>
                      {isProtectedPrimaryAdmin && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                          Admin principal
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{u.email}</td>
                  <td className="py-3 px-4">
                    <select
                      value={u.role}
                      disabled={isProtectedPrimaryAdmin}
                      title={
                        isProtectedPrimaryAdmin
                          ? 'O administrador principal permanece sempre como admin'
                          : undefined
                      }
                      onChange={async (e) => {
                        if (isProtectedPrimaryAdmin) return;
                        const nextRole = e.target.value as UserRole;
                        if (nextRole === u.role) return;
                        setErrorMsg(null);
                        try {
                          await saveDocumentAudited(
                            'users',
                            u.uid,
                            { ...u, role: nextRole },
                            false,
                            effectiveRole,
                            'alterar_permissao_role',
                            {
                              role: u.role,
                              email: u.email,
                              nome: u.nome,
                            },
                          );
                          await loadUsers();
                          void onRefresh();
                          setFeedback(
                            `Papel de ${u.email} alterado de ${u.role} para ${nextRole} e registrado em logs.`,
                          );
                        } catch (err) {
                          setErrorMsg(formatActionError(err, 'Erro ao alterar papel do usuário.'));
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] font-semibold disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                    >
                      <option value="admin">admin</option>
                      <option value="consultor">consultor</option>
                      <option value="assistente">assistente</option>
                      <option value="cliente">cliente</option>
                    </select>
                  </td>
                  <td className="py-3 px-4">
                    <select
                      value={u.status}
                      disabled={isProtectedPrimaryAdmin}
                      title={
                        isProtectedPrimaryAdmin
                          ? 'O administrador principal permanece sempre ativo'
                          : undefined
                      }
                      onChange={async (e) => {
                        if (isProtectedPrimaryAdmin) return;
                        const nextStatus = e.target.value as UserProfile['status'];
                        setErrorMsg(null);
                        try {
                          await saveDocumentAudited(
                            'users',
                            u.uid,
                            { ...u, status: nextStatus },
                            false,
                            role,
                            'alterar_status_usuario',
                            {
                              status: u.status,
                            },
                          );
                          await loadUsers();
                          setFeedback(`Status de ${u.email} atualizado para ${nextStatus}.`);
                        } catch (err) {
                          setErrorMsg(formatActionError(err, 'Erro ao alterar status do usuário.'));
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                    >
                      <option value="ativo">ativo</option>
                      <option value="pendente">pendente</option>
                      <option value="inativo">inativo</option>
                    </select>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex flex-wrap justify-end items-center gap-1.5">
                      {u.role !== 'cliente' && (
                        <button
                          type="button"
                          onClick={() => setEditingMember(u)}
                          className="px-3 py-1 rounded-lg border border-slate-300 dark:border-[#2C3F5E] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238] whitespace-nowrap"
                        >
                          Editar Bio / Credenciais
                        </button>
                      )}
                      {!isProtectedPrimaryAdmin && u.uid !== userProfile.uid && (
                        <button
                          type="button"
                          onClick={() => {
                            setAdminDeleteTarget({
                              kind: 'user',
                              id: u.uid,
                              label: `usuário "${u.nome}" (${u.email})`,
                              item: u,
                            });
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-red-200 dark:border-red-800/60 font-semibold text-[#C82333] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60 whitespace-nowrap"
                        >
                          <Trash2 className="w-3 h-3" />
                          Excluir
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Monitoramento em tempo real das alterações de role na subcoleção `logs` */}
      <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl overflow-hidden">
        <div className="px-4 py-3.5 border-b border-slate-200 dark:border-[#1E2E47] flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 dark:bg-[#111C30]/70">
          <div>
            <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <History className="w-4 h-4 text-[var(--color-primary)]" />
              Monitoramento Automático de Alterações de Permissão (Role)
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Eventos gravados automaticamente em{' '}
              <code className="font-mono text-slate-700 dark:text-slate-200">
                adminAudit/painel/logs
              </code>{' '}
              e{' '}
              <code className="font-mono text-slate-700 dark:text-slate-200">
                users/{'{uid}'}/logs
              </code>{' '}
              com UID do administrador, data e transição de papel.
            </p>
          </div>
          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
            {roleChangeEvents.length}{' '}
            {roleChangeEvents.length === 1 ? 'evento registrado' : 'eventos registrados'}
          </span>
        </div>

        {!roleMonitorLoaded ? (
          <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Conectando monitoramento de permissões...
          </div>
        ) : roleChangeEvents.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Nenhuma alteração de role registrada até o momento. Qualquer mudança de papel na tabela
            acima aparecerá aqui automaticamente.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#1E2E47] text-[11px] text-slate-500 dark:text-slate-400 bg-white dark:bg-[#0D1422]">
                  <th className="py-2.5 px-4 font-semibold">Data da Alteração</th>
                  <th className="py-2.5 px-4 font-semibold">Usuário Alterado</th>
                  <th className="py-2.5 px-4 font-semibold">Permissão Antiga → Nova</th>
                  <th className="py-2.5 px-4 font-semibold">Administrador (UID)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#1E2E47]">
                {roleChangeEvents.slice(0, 25).map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50/70 dark:hover:bg-[#162238]">
                    <td className="py-2.5 px-4 tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {formatDateTimeBR(ev.changedAt || ev.createdAt)}
                    </td>
                    <td className="py-2.5 px-4">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        {ev.targetEmail || ev.targetNome || ev.targetUid}
                      </p>
                      <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                        UID: {ev.targetUid}
                      </p>
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <span className="font-mono font-semibold text-slate-600 dark:text-slate-300">
                        {ev.oldRole}
                      </span>
                      <span className="mx-1.5 text-slate-400">→</span>
                      <span className="font-mono font-bold text-[#0B1F33] dark:text-slate-100">
                        {ev.newRole}
                      </span>
                    </td>
                    <td className="py-2.5 px-4">
                      <p className="text-slate-700 dark:text-slate-200 font-medium">
                        {ev.adminEmail || ev.adminNome}
                      </p>
                      <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                        UID: {ev.adminUid}
                      </p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
