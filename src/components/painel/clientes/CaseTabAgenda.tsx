import React from 'react';
import { Trash2 } from 'lucide-react';
import type { Appointment, Deadline, Task, UserRole } from '../../../types/domain';
import { saveDocumentAudited } from '../../../services/firestoreService';
import {
  buildGoogleCalendarUrl,
  downloadIcsFile,
  formatDateBR,
  formatDateTimeBR,
} from '../../../utils/formatters';
import { SafeDateInput } from '../../shared/SafeDateInput';

export interface CaseTabAgendaProps {
  role: UserRole;
  caseTasks: Task[];
  caseDeadlines: Deadline[];
  caseAppointments: Appointment[];
  newTaskTitle: string;
  newTaskPrazo: string;
  newDeadlineTitle: string;
  newDeadlineTipo: Deadline['tipo'];
  newDeadlineDate: string;
  newAptTitle: string;
  newAptTipo: Appointment['tipo'];
  newAptDate: string;
  onChangeNewTaskTitle: (value: string) => void;
  onChangeNewTaskPrazo: (value: string) => void;
  onChangeNewDeadlineTitle: (value: string) => void;
  onChangeNewDeadlineTipo: (value: Deadline['tipo']) => void;
  onChangeNewDeadlineDate: (value: string) => void;
  onChangeNewAptTitle: (value: string) => void;
  onChangeNewAptTipo: (value: Appointment['tipo']) => void;
  onChangeNewAptDate: (value: string) => void;
  onAddTask: (e: React.FormEvent) => void;
  onAddDeadline: (e: React.FormEvent) => void;
  onAddAppointment: (e: React.FormEvent) => void;
  onDeleteTask: (task: Task) => void;
  onDeleteDeadline: (deadline: Deadline) => void;
  onDeleteAppointment: (appointment: Appointment) => void;
  onRefresh: () => Promise<void>;
}

export const CaseTabAgenda: React.FC<CaseTabAgendaProps> = ({
  role,
  caseTasks,
  caseDeadlines,
  caseAppointments,
  newTaskTitle,
  newTaskPrazo,
  newDeadlineTitle,
  newDeadlineTipo,
  newDeadlineDate,
  newAptTitle,
  newAptTipo,
  newAptDate,
  onChangeNewTaskTitle,
  onChangeNewTaskPrazo,
  onChangeNewDeadlineTitle,
  onChangeNewDeadlineTipo,
  onChangeNewDeadlineDate,
  onChangeNewAptTitle,
  onChangeNewAptTipo,
  onChangeNewAptDate,
  onAddTask,
  onAddDeadline,
  onAddAppointment,
  onDeleteTask,
  onDeleteDeadline,
  onDeleteAppointment,
  onRefresh,
}) => (
  <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 pt-2">
    {/* Tarefas */}
    <div className="border border-slate-200 dark:border-[#1E2E47] rounded-xl p-4 space-y-3">
      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Tarefas Operacionais</h3>
      <form onSubmit={onAddTask} className="space-y-2">
        <input
          value={newTaskTitle}
          onChange={(e) => onChangeNewTaskTitle(e.target.value)}
          placeholder="Nova tarefa..."
          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs"
        />
        <div className="flex flex-wrap items-center gap-2">
          <SafeDateInput
            value={newTaskPrazo}
            onChange={onChangeNewTaskPrazo}
            aria-label="Prazo da tarefa"
            className="flex-1 min-w-0 w-full sm:w-auto px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-slate-900 dark:text-slate-100 text-xs font-mono tabular-nums"
          />
          <button
            type="submit"
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white whitespace-nowrap shrink-0"
            style={{ backgroundColor: 'var(--color-primary)' }}
          >
            Criar
          </button>
        </div>
      </form>
      <div className="space-y-2">
        {caseTasks.map((t) => (
          <div
            key={t.id}
            className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47] text-xs flex flex-wrap items-center justify-between gap-2"
          >
            <div className="min-w-0 flex-1">
              <p className={t.status === 'Concluída' ? 'line-through text-slate-400 break-words' : 'font-semibold text-slate-800 dark:text-slate-100 break-words'}>
                {t.titulo}
              </p>
              {t.prazo && <p className="text-[11px] text-slate-500 dark:text-slate-400">Prazo: {formatDateBR(t.prazo)}</p>}
            </div>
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
                    'status_tarefa',
                  );
                  await onRefresh();
                }}
                className="px-2 py-1 rounded border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-[11px] font-medium"
              >
                {t.status === 'Concluída' ? 'Reabrir' : 'Concluir'}
              </button>
              <button
                type="button"
                onClick={() => onDeleteTask(t)}
                aria-label={`Excluir tarefa ${t.titulo}`}
                className="p-1 rounded border border-red-200 dark:border-red-800/60 text-[#C82333] dark:text-red-400 bg-white dark:bg-[#0D1422] hover:bg-red-50 dark:hover:bg-red-950/60"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>

    {/* Prazos */}
    <div className="border border-slate-200 dark:border-[#1E2E47] rounded-xl p-4 space-y-3">
      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Prazos Legais</h3>
      <form onSubmit={onAddDeadline} className="space-y-2">
        <input
          value={newDeadlineTitle}
          onChange={(e) => onChangeNewDeadlineTitle(e.target.value)}
          placeholder="Título do prazo..."
          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs"
        />
        <select
          value={newDeadlineTipo}
          onChange={(e) => onChangeNewDeadlineTipo(e.target.value as Deadline['tipo'])}
          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422]"
        >
          <option value="Validade Documento">Validade Documento</option>
          <option value="Entrada no Chile 90d">Entrada no Chile 90d</option>
          <option value="Janela Prorrogação">Janela Prorrogação</option>
          <option value="Prazo Legal 6 Meses SERMIG">Prazo Legal 6 Meses SERMIG</option>
          <option value="Resposta Requerimento/Recurso">Resposta Requerimento/Recurso</option>
          <option value="Vencimento Cédula">Vencimento Cédula</option>
        </select>
        <div className="flex flex-wrap items-center gap-2">
          <SafeDateInput
            value={newDeadlineDate}
            onChange={onChangeNewDeadlineDate}
            aria-label="Data limite do prazo legal"
            className="flex-1 min-w-0 w-full sm:w-auto px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-slate-900 dark:text-slate-100 text-xs font-mono tabular-nums"
          />
          <button
            type="submit"
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white whitespace-nowrap shrink-0"
            style={{ backgroundColor: 'var(--color-primary)' }}
          >
            Criar
          </button>
        </div>
      </form>
      <div className="space-y-2">
        {caseDeadlines.map((dl) => (
          <div key={dl.id} className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47] text-xs space-y-1">
            <p className="font-semibold text-slate-900 dark:text-slate-100">{dl.titulo}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {dl.tipo} · {formatDateBR(dl.dataLimite)}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => downloadIcsFile({ title: dl.titulo, startIso: dl.dataLimite })}
                  className="text-[11px] underline text-[var(--color-primary)]"
                >
                  Baixar .ics
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await saveDocumentAudited('deadlines', dl.id, { ...dl, concluido: !dl.concluido }, false, role, 'prazo');
                    await onRefresh();
                  }}
                  className="text-[11px] underline text-slate-600 dark:text-slate-300"
                >
                  {dl.concluido ? 'Concluído' : 'Marcar concluído'}
                </button>
              </div>
              <button
                type="button"
                onClick={() => onDeleteDeadline(dl)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C82333] dark:text-red-400 hover:underline"
                aria-label={`Excluir prazo ${dl.titulo}`}
              >
                <Trash2 className="w-3 h-3" />
                Excluir
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>

    {/* Reuniões */}
    <div className="border border-slate-200 dark:border-[#1E2E47] rounded-xl p-4 space-y-3">
      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Reuniões &amp; Agenda</h3>
      <form onSubmit={onAddAppointment} className="space-y-2">
        <input
          value={newAptTitle}
          onChange={(e) => onChangeNewAptTitle(e.target.value)}
          placeholder="Assunto da reunião..."
          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs"
        />
        <select
          value={newAptTipo}
          onChange={(e) => onChangeNewAptTipo(e.target.value as Appointment['tipo'])}
          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422]"
        >
          <option value="Diagnóstico">Diagnóstico</option>
          <option value="Reunião de Onboarding">Reunião de Onboarding</option>
          <option value="Conferência Documental">Conferência Documental</option>
          <option value="Acompanhamento">Acompanhamento</option>
        </select>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="datetime-local"
            value={newAptDate}
            onChange={(e) => onChangeNewAptDate(e.target.value)}
            className="flex-1 min-w-0 w-full sm:w-auto px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs"
          />
          <button
            type="submit"
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white whitespace-nowrap shrink-0"
            style={{ backgroundColor: 'var(--color-primary)' }}
          >
            Agendar
          </button>
        </div>
      </form>
      <div className="space-y-2">
        {caseAppointments.map((apt) => (
          <div key={apt.id} className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47] text-xs space-y-1">
            <p className="font-semibold text-slate-900 dark:text-slate-100">{apt.titulo}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{formatDateTimeBR(apt.dataHoraInicio)} · {apt.status}</p>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap gap-2">
                <a
                  href={buildGoogleCalendarUrl({ title: apt.titulo, startIso: apt.dataHoraInicio })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] underline text-[var(--color-primary)]"
                >
                  Google Agenda
                </a>
                <button
                  type="button"
                  onClick={() => downloadIcsFile({ title: apt.titulo, startIso: apt.dataHoraInicio })}
                  className="text-[11px] underline text-slate-600 dark:text-slate-300"
                >
                  Baixar .ics
                </button>
              </div>
              <button
                type="button"
                onClick={() => onDeleteAppointment(apt)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C82333] dark:text-red-400 hover:underline"
                aria-label={`Excluir reunião ${apt.titulo}`}
              >
                <Trash2 className="w-3 h-3" />
                Excluir
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  </div>
);
