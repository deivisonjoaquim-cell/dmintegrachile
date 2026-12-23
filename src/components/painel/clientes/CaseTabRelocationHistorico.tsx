import React from 'react';
import { Trash2 } from 'lucide-react';
import type { AuditLog, PartnerPublic, Task, UserRole } from '../../../types/domain';
import { saveDocumentAudited } from '../../../services/firestoreService';
import { formatDateTimeBR } from '../../../utils/formatters';

export interface CaseTabRelocationProps {
  role: UserRole;
  caseTasks: Task[];
  partnersPublic: PartnerPublic[];
  onGenerateRelocationTasks: () => void;
  onDeleteTask: (task: Task) => void;
  onRefresh: () => Promise<void>;
}

export const CaseTabRelocation: React.FC<CaseTabRelocationProps> = ({
  role,
  caseTasks,
  partnersPublic,
  onGenerateRelocationTasks,
  onDeleteTask,
  onRefresh,
}) => (
  <div className="space-y-5 pt-2">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Trilha Pós-Chegada no Chile</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Estampado Electrónico, Cédula de Identidade (RUT), ClaveÚnica e Rede de Parceiros
        </p>
      </div>
      <button
        type="button"
        onClick={onGenerateRelocationTasks}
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
          <div
            key={t.id}
            className="p-3 rounded-lg border border-slate-200 dark:border-[#1E2E47] flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <span
              className={`min-w-0 flex-1 break-words ${
                t.status === 'Concluída' ? 'line-through text-slate-400' : 'font-medium text-slate-800 dark:text-slate-100'
              }`}
            >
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
                onClick={() => onDeleteTask(t)}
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
);

export const CaseTabHistorico: React.FC<{ caseLogs: AuditLog[] }> = ({ caseLogs }) => (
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
);
