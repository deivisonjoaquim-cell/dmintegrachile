import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { ConfirmActionModal, EmptyState, UiButton } from '../ui/DesignSystem';
import { translateAppError } from '../../services/errorService';
import { deleteDocumentAudited, makeId, saveDocumentAudited } from '../../services/firestoreService';
import type {
  Appointment,
  Case,
  Client,
  Deadline,
  Task,
  UserRole,
} from '../../types/domain';
import {
  buildGoogleCalendarUrl,
  daysUntilDate,
  downloadIcsFile,
  formatDateBR,
  toIsoDate,
} from '../../utils/formatters';
import {
  PRAZOS_SERMIG_PRESETS,
  PRIORIDADE_OPTIONS,
  REUNIOES_PAUTAS_PRESETS,
  TAREFAS_PRESETS,
  addDaysToIsoDate,
} from '../../utils/panelFieldCatalog';
import {
  InlineStatusSelect,
  QuickPresetInput,
  SelectableChipsField,
} from './SmartFieldControls';

interface PainelAgendaTarefasProps {
  role: UserRole;
  clients: Client[];
  cases: Case[];
  tasks: Task[];
  deadlines: Deadline[];
  appointments: Appointment[];
  onRefresh: () => Promise<void>;
  onOpenCase: (caseId: string) => void;
  initialTab?: 'hoje' | 'tarefas' | 'prazos' | 'agenda';
}

type AgendaTab = 'hoje' | 'tarefas' | 'prazos' | 'agenda';

export const PainelAgendaTarefas: React.FC<PainelAgendaTarefasProps> = ({
  role,
  clients,
  cases,
  tasks,
  deadlines,
  appointments,
  onRefresh,
  onOpenCase,
  initialTab = 'hoje',
}) => {
  const canDelete = role === 'admin' || role === 'consultor';
  const [tab, setTab] = useState<AgendaTab>(initialTab);
  const [search, setSearch] = useState('');
  const [showCompleted, setShowCompleted] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    col: 'tasks' | 'deadlines' | 'appointments';
    id: string;
    label: string;
    item: Task | Deadline | Appointment;
  } | null>(null);

  // Quick creation state
  const [createType, setCreateType] = useState<'none' | 'task' | 'deadline' | 'appointment'>('none');
  const [targetCaseId, setTargetCaseId] = useState<string>('');
  const [title, setTitle] = useState('');
  const [dateValue, setDateValue] = useState(() => toIsoDate(new Date(Date.now() + 3 * 86400000)));
  const [timeValue, setTimeValue] = useState('10:00');
  const [priority, setPriority] = useState<Task['prioridade']>('Alta');
  const [deadlineType, setDeadlineType] = useState<Deadline['tipo']>('Prazo Legal 6 Meses SERMIG');
  const [aptType, setAptType] = useState<Appointment['tipo']>('Conferência Documental');
  const [description, setDescription] = useState('');

  const clientMap = useMemo(() => new Map(clients.map((c) => [c.id, c])), [clients]);
  const caseMap = useMemo(() => new Map(cases.map((c) => [c.id, c])), [cases]);
  const activeCases = useMemo(() => cases.filter((c) => !c.arquivado), [cases]);

  const [dateWindow, setDateWindow] = useState<'todos' | 'atrasados' | 'hoje' | '7d'>('todos');

  const matchesDateWindow = (isoDate?: string | null) => {
    if (dateWindow === 'todos') return true;
    const days = daysUntilDate(isoDate || undefined);
    if (days === null) return false;
    if (dateWindow === 'atrasados') return days < 0;
    if (dateWindow === 'hoje') return days === 0;
    if (dateWindow === '7d') return days >= 0 && days <= 7;
    return true;
  };

  const q = search.trim().toLowerCase();

  const sortedTasks = useMemo(() => {
    return tasks
      .filter((t) => (showCompleted ? true : t.status !== 'Concluída'))
      .filter((t) => matchesDateWindow(t.prazo))
      .filter((t) => {
        if (!q) return true;
        const c = t.caseId ? caseMap.get(t.caseId) : undefined;
        return (
          t.titulo.toLowerCase().includes(q) ||
          (t.descricao || '').toLowerCase().includes(q) ||
          (c?.titulo || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.status === 'Concluída' && b.status !== 'Concluída') return 1;
        if (a.status !== 'Concluída' && b.status === 'Concluída') return -1;
        return (a.prazo || '9999-12-31').localeCompare(b.prazo || '9999-12-31');
      });
  }, [tasks, showCompleted, q, caseMap, dateWindow]);

  const sortedDeadlines = useMemo(() => {
    return deadlines
      .filter((d) => (showCompleted ? true : !d.concluido))
      .filter((d) => matchesDateWindow(d.dataLimite))
      .filter((d) => {
        if (!q) return true;
        const c = d.caseId ? caseMap.get(d.caseId) : undefined;
        return (
          d.titulo.toLowerCase().includes(q) ||
          d.tipo.toLowerCase().includes(q) ||
          (c?.titulo || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.concluido && !b.concluido) return 1;
        if (!a.concluido && b.concluido) return -1;
        return (a.dataLimite || '9999-12-31').localeCompare(b.dataLimite || '9999-12-31');
      });
  }, [deadlines, showCompleted, q, caseMap, dateWindow]);

  const sortedAppointments = useMemo(() => {
    return appointments
      .filter((a) => (showCompleted ? true : a.status !== 'Cancelado' && a.status !== 'Realizado'))
      .filter((a) => matchesDateWindow(a.dataHoraInicio?.slice(0, 10)))
      .filter((a) => {
        if (!q) return true;
        const c = a.caseId ? caseMap.get(a.caseId) : undefined;
        return (
          a.titulo.toLowerCase().includes(q) ||
          a.tipo.toLowerCase().includes(q) ||
          (c?.titulo || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (a.dataHoraInicio || '').localeCompare(b.dataHoraInicio || ''));
  }, [appointments, showCompleted, q, caseMap, dateWindow]);

  const stats = useMemo(() => {
    const openTasks = tasks.filter((t) => t.status !== 'Concluída').length;
    const criticalDeadlines = deadlines.filter((d) => {
      if (d.concluido) return false;
      const days = daysUntilDate(d.dataLimite);
      return days !== null && days <= 15;
    }).length;
    const upcomingApts = appointments.filter(
      (a) => a.status === 'Agendado' || a.status === 'Confirmado',
    ).length;
    const doneTotal =
      tasks.filter((t) => t.status === 'Concluída').length +
      deadlines.filter((d) => d.concluido).length;
    return { openTasks, criticalDeadlines, upcomingApts, doneTotal };
  }, [tasks, deadlines, appointments]);

  const toggleTask = async (task: Task) => {
    setBusyId(task.id);
    try {
      const nextStatus: Task['status'] = task.status === 'Concluída' ? 'Pendente' : 'Concluída';
      await saveDocumentAudited(
        'tasks',
        task.id,
        { ...task, status: nextStatus },
        false,
        role,
        'status_tarefa',
        { status: task.status },
      );
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const toggleDeadline = async (dl: Deadline) => {
    setBusyId(dl.id);
    try {
      await saveDocumentAudited(
        'deadlines',
        dl.id,
        { ...dl, concluido: !dl.concluido },
        false,
        role,
        'status_prazo',
        { concluido: dl.concluido },
      );
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const updateAppointmentStatus = async (apt: Appointment, status: Appointment['status']) => {
    setBusyId(apt.id);
    try {
      await saveDocumentAudited(
        'appointments',
        apt.id,
        { ...apt, status },
        false,
        role,
        'status_agendamento',
        { status: apt.status },
      );
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const postponeTask = async (task: Task, days: number) => {
    setBusyId(task.id);
    try {
      const baseDate = task.prazo || toIsoDate(new Date());
      const nextDate = addDaysToIsoDate(baseDate, days);
      await saveDocumentAudited(
        'tasks',
        task.id,
        { ...task, prazo: nextDate },
        false,
        role,
        'adiar_tarefa',
        { prazo: task.prazo },
      );
      setFeedback(`Tarefa "${task.titulo}" adiada em +${days}d (para ${formatDateBR(nextDate)}).`);
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const updateTaskPriority = async (task: Task, nextPriority: Task['prioridade']) => {
    setBusyId(task.id);
    try {
      await saveDocumentAudited(
        'tasks',
        task.id,
        { ...task, prioridade: nextPriority },
        false,
        role,
        'prioridade_tarefa',
        { prioridade: task.prioridade },
      );
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const postponeDeadline = async (dl: Deadline, days: number) => {
    setBusyId(dl.id);
    try {
      const nextDate = addDaysToIsoDate(dl.dataLimite || toIsoDate(new Date()), days);
      await saveDocumentAudited(
        'deadlines',
        dl.id,
        { ...dl, dataLimite: nextDate },
        false,
        role,
        'adiar_prazo',
        { dataLimite: dl.dataLimite },
      );
      setFeedback(`Prazo "${dl.titulo}" movido em +${days}d (para ${formatDateBR(nextDate)}).`);
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || createType === 'none') return;
    const linkedCase = targetCaseId ? caseMap.get(targetCaseId) : undefined;
    const clientId = linkedCase?.clientId;

    if (createType === 'task') {
      const id = makeId('task');
      const payload: Task = {
        id,
        titulo: title.trim(),
        descricao: description.trim() || undefined,
        caseId: linkedCase?.id,
        clientId,
        prazo: dateValue || undefined,
        prioridade: priority,
        status: 'Pendente',
        createdAt: new Date().toISOString(),
      };
      await saveDocumentAudited('tasks', id, payload as unknown as Record<string, unknown>, true, role, 'nova_tarefa');
      setFeedback('Tarefa adicionada com sucesso.');
    } else if (createType === 'deadline') {
      const id = makeId('dl');
      const payload: Deadline = {
        id,
        titulo: title.trim(),
        tipo: deadlineType,
        dataLimite: dateValue,
        caseId: linkedCase?.id,
        clientId,
        concluido: false,
      };
      await saveDocumentAudited('deadlines', id, payload as unknown as Record<string, unknown>, true, role, 'novo_prazo');
      setFeedback('Prazo migratório registrado.');
    } else if (createType === 'appointment') {
      const id = makeId('apt');
      const isoStart = `${dateValue}T${timeValue || '10:00'}:00`;
      const payload: Appointment = {
        id,
        titulo: title.trim(),
        tipo: aptType,
        dataHoraInicio: isoStart,
        caseId: linkedCase?.id,
        clientId,
        status: 'Agendado',
        observacoes: description.trim() || undefined,
        createdAt: new Date().toISOString(),
      };
      await saveDocumentAudited('appointments', id, payload as unknown as Record<string, unknown>, true, role, 'novo_agendamento');
      setFeedback('Agendamento criado com sucesso.');
    }

    setTitle('');
    setDescription('');
    setCreateType('none');
    await onRefresh();
  };

  const renderCaseBadge = (caseId?: string, clientId?: string) => {
    const c = caseId ? caseMap.get(caseId) : undefined;
    const cl = clientId ? clientMap.get(clientId) : c ? clientMap.get(c.clientId) : undefined;
    if (!c && !cl) return <span className="text-slate-400">Geral da equipe</span>;
    return (
      <span className="text-slate-600 dark:text-slate-300">
        {cl?.nomeCompleto || 'Cliente'}
        {c ? ` · ${c.titulo}` : ''}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Agenda, Tarefas &amp; Prazos</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Controle centralizado de prazos SERMIG, entregas da equipe e agendamentos com clientes
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <UiButton
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setCreateType(createType === 'task' ? 'none' : 'task')}
          >
            <Plus className="w-3.5 h-3.5" /> Nova Tarefa
          </UiButton>
          <UiButton
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setCreateType(createType === 'deadline' ? 'none' : 'deadline')}
          >
            <AlertTriangle className="w-3.5 h-3.5" /> Novo Prazo
          </UiButton>
          <UiButton
            type="button"
            variant="primary"
            size="sm"
            onClick={() => setCreateType(createType === 'appointment' ? 'none' : 'appointment')}
          >
            <Calendar className="w-3.5 h-3.5" /> Novo Agendamento
          </UiButton>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center justify-between">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="underline">
            Fechar
          </button>
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-red-200 dark:border-red-800/60 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-xs font-medium text-[#C82333] dark:text-red-400 flex items-center justify-between">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg(null)} className="underline">
            Fechar
          </button>
        </div>
      )}

      {/* KPI Summary (clique para filtrar) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => {
            setTab('tarefas');
            setDateWindow('todos');
          }}
          className="text-left bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] hover:border-[#C9A86A]/75 rounded-xl p-4 transition-colors"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Tarefas em Aberto</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">{stats.openTasks}</p>
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('prazos');
            setDateWindow('7d');
          }}
          className="text-left bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] hover:border-[#C9A86A]/75 rounded-xl p-4 transition-colors"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Prazos Críticos (&le; 15d)</p>
          <p
            className={`text-2xl font-bold mt-1 tabular-nums ${
              stats.criticalDeadlines > 0 ? 'text-[#C82333] dark:text-red-400' : 'text-[#1E7E34] dark:text-emerald-400'
            }`}
          >
            {stats.criticalDeadlines}
          </p>
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('agenda');
            setDateWindow('todos');
          }}
          className="text-left bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] hover:border-[#C9A86A]/75 rounded-xl p-4 transition-colors"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Agendamentos Ativos</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">{stats.upcomingApts}</p>
        </button>
        <button
          type="button"
          onClick={() => setShowCompleted((prev) => !prev)}
          className="text-left bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] hover:border-[#C9A86A]/75 rounded-xl p-4 transition-colors"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Itens Concluídos</p>
          <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">{stats.doneTotal}</p>
        </button>
      </div>

      {/* Inline Creation Drawer */}
      {createType !== 'none' && (
        <form
          onSubmit={handleCreateSubmit}
          className="bg-[var(--color-surface)] border border-slate-200 dark:border-[#1E2E47] card-radius p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {createType === 'task'
                ? 'Nova Tarefa Operacional'
                : createType === 'deadline'
                  ? 'Novo Prazo Legal / Migratório'
                  : 'Novo Agendamento / Reunião'}
            </h2>
            <button
              type="button"
              onClick={() => setCreateType('none')}
              className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900"
            >
              Cancelar
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2">
              <QuickPresetInput
                label="Título *"
                value={title}
                onChange={setTitle}
                presets={
                  createType === 'task'
                    ? TAREFAS_PRESETS
                    : createType === 'deadline'
                      ? PRAZOS_SERMIG_PRESETS
                      : REUNIOES_PAUTAS_PRESETS
                }
                placeholder={
                  createType === 'task'
                    ? 'Escolha uma tarefa rápida acima ou digite...'
                    : createType === 'deadline'
                      ? 'Escolha um prazo SERMIG acima ou digite...'
                      : 'Escolha uma pauta frequente acima ou digite...'
                }
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Vincular a um Caso</label>
              <select
                value={targetCaseId}
                onChange={(e) => setTargetCaseId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422]"
              >
                <option value="">Sem vínculo específico</option>
                {activeCases.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.titulo}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Data</label>
              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  required
                  value={dateValue}
                  onChange={(e) => setDateValue(e.target.value)}
                  className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs"
                />
                <button
                  type="button"
                  onClick={() => setDateValue(addDaysToIsoDate(toIsoDate(new Date()), 1))}
                  className="px-2 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238] whitespace-nowrap"
                >
                  Amanhã
                </button>
                <button
                  type="button"
                  onClick={() => setDateValue(addDaysToIsoDate(toIsoDate(new Date()), 7))}
                  className="px-2 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238] whitespace-nowrap"
                >
                  +7d
                </button>
              </div>
            </div>

            {createType === 'task' && (
              <div className="md:col-span-2">
                <SelectableChipsField
                  label="Prioridade"
                  value={priority}
                  onChange={(v) => setPriority(v as Task['prioridade'])}
                  options={PRIORIDADE_OPTIONS}
                />
              </div>
            )}

            {createType === 'deadline' && (
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Categoria do Prazo</label>
                <select
                  value={deadlineType}
                  onChange={(e) => setDeadlineType(e.target.value as Deadline['tipo'])}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422]"
                >
                  <option value="Prazo Legal 6 Meses SERMIG">Prazo Legal 6 Meses SERMIG</option>
                  <option value="Entrada no Chile 90d">Entrada no Chile 90d</option>
                  <option value="Janela Prorrogação">Janela Prorrogação</option>
                  <option value="Elegibilidade Definitiva">Elegibilidade Definitiva</option>
                  <option value="Validade Documento">Validade Documento</option>
                  <option value="Validade Passaporte">Validade Passaporte</option>
                  <option value="Resposta Requerimento/Recurso">Resposta Requerimento/Recurso</option>
                  <option value="Vencimento Cédula">Vencimento Cédula</option>
                  <option value="Parcela/Reunião">Parcela/Reunião</option>
                </select>
              </div>
            )}

            {createType === 'appointment' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Horário</label>
                  <input
                    type="time"
                    value={timeValue}
                    onChange={(e) => setTimeValue(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Tipo</label>
                  <select
                    value={aptType}
                    onChange={(e) => setAptType(e.target.value as Appointment['tipo'])}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422]"
                  >
                    <option value="Diagnóstico">Diagnóstico</option>
                    <option value="Reunião de Onboarding">Reunião de Onboarding</option>
                    <option value="Conferência Documental">Conferência Documental</option>
                    <option value="Acompanhamento">Acompanhamento</option>
                    <option value="Outro">Outro</option>
                  </select>
                </div>
              </>
            )}

            {(createType === 'task' || createType === 'appointment') && (
              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Observações / Detalhes</label>
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Instruções rápidas ou pauta da reunião..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs"
                />
              </div>
            )}
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <UiButton type="submit" variant="primary" size="sm">
              Salvar Registro
            </UiButton>
          </div>
        </form>
      )}

      {/* Filter & View Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-[#162238] rounded-lg border border-slate-200 dark:border-[#1E2E47]">
          {(
            [
              { id: 'hoje', label: 'Visão Geral' },
              { id: 'tarefas', label: `Tarefas (${sortedTasks.length})` },
              { id: 'prazos', label: `Prazos (${sortedDeadlines.length})` },
              { id: 'agenda', label: `Agendamentos (${sortedAppointments.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                tab === t.id ? 'bg-white dark:bg-[#0D1422] text-slate-900 dark:text-slate-100 shadow-xs' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-[#111C30] rounded-lg border border-slate-200 dark:border-[#1E2E47]">
            {(
              [
                { id: 'todos', label: 'Todos' },
                { id: 'atrasados', label: 'Atrasados' },
                { id: 'hoje', label: 'Hoje' },
                { id: '7d', label: 'Próx. 7d' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDateWindow(opt.id)}
                className={`px-2.5 py-1.5 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  dateWindow === opt.id
                    ? 'bg-white dark:bg-[#0D1422] text-slate-900 dark:text-[#E5C77B] shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <div className="relative flex-1 sm:flex-none min-w-0 max-w-full">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar tarefa, prazo ou cliente..."
              className="pl-8 pr-3 py-2 rounded-lg border border-slate-200 dark:border-[#263652] bg-white dark:bg-[#0D1422] text-xs w-full sm:w-56 max-w-full"
            />
          </div>
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] cursor-pointer whitespace-nowrap">
            <input
              type="checkbox"
              checked={showCompleted}
              onChange={(e) => setShowCompleted(e.target.checked)}
            />
            Concluídos
          </label>
        </div>
      </div>

      {/* Tarefas Section */}
      {(tab === 'hoje' || tab === 'tarefas') && (
        <section className="bg-[var(--color-surface)] border border-slate-200 dark:border-[#1E2E47] card-radius overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#1E2E47] flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Tarefas Operacionais</h2>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">{sortedTasks.length} item(ns)</span>
          </div>
          {sortedTasks.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<CheckCircle2 className="w-5 h-5" />}
                title="Nenhuma tarefa nesta visão"
                description="Adicione uma nova tarefa ou sincronize follow-ups de diagnósticos na aba de Leads."
                actionLabel="Nova Tarefa"
                onAction={() => setCreateType('task')}
              />
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-[#1E2E47]">
              {(tab === 'hoje' ? sortedTasks.slice(0, 8) : sortedTasks).map((t) => {
                const days = daysUntilDate(t.prazo);
                const overdue = days !== null && days < 0 && t.status !== 'Concluída';
                return (
                  <div
                    key={t.id}
                    className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-[#162238]"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={t.status === 'Concluída'}
                        disabled={busyId === t.id}
                        onChange={() => void toggleTask(t)}
                        aria-label={`Marcar tarefa ${t.titulo} como concluída`}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 dark:border-[#2C3F5E]"
                      />
                      <div className="min-w-0">
                        <p
                          className={`text-xs font-semibold ${
                            t.status === 'Concluída' ? 'line-through text-slate-400' : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {t.titulo}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          <span
                            className={
                              t.prioridade === 'Urgente' || overdue
                                ? 'font-semibold text-[#C82333]'
                                : t.prioridade === 'Alta'
                                  ? 'font-semibold text-amber-700 dark:text-amber-300'
                                  : ''
                            }
                          >
                            {t.prioridade}
                          </span>
                          <span aria-hidden="true">·</span>
                          {renderCaseBadge(t.caseId, t.clientId)}
                          {t.prazo && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className={`tabular-nums ${overdue ? 'text-[#C82333] dark:text-red-400 font-semibold' : ''}`}>
                                Até {formatDateBR(t.prazo)}
                                {overdue ? ` (${Math.abs(days!)}d em atraso)` : ''}
                              </span>
                            </>
                          )}
                        </div>
                        {t.descricao && <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate max-w-2xl">{t.descricao}</p>}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {t.status !== 'Concluída' && (
                        <>
                          <InlineStatusSelect
                            value={t.prioridade}
                            options={PRIORIDADE_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
                            tone={
                              t.prioridade === 'Urgente'
                                ? 'danger'
                                : t.prioridade === 'Alta'
                                  ? 'warning'
                                  : 'neutral'
                            }
                            saving={busyId === t.id}
                            ariaLabel={`Prioridade da tarefa ${t.titulo}`}
                            onChange={(val) => void updateTaskPriority(t, val as Task['prioridade'])}
                          />
                          {[1, 3, 7].map((d) => (
                            <button
                              key={d}
                              type="button"
                              disabled={busyId === t.id}
                              onClick={() => void postponeTask(t, d)}
                              title={`Adiar tarefa em ${d} dia(s)`}
                              className="px-2 py-1 rounded border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#162238] tabular-nums disabled:opacity-50"
                            >
                              +{d}d
                            </button>
                          ))}
                        </>
                      )}
                      {t.caseId && (
                        <button
                          type="button"
                          onClick={() => onOpenCase(t.caseId!)}
                          className="px-2.5 py-1 rounded border border-slate-300 dark:border-[#2C3F5E] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238]"
                        >
                          Abrir Caso
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              col: 'tasks',
                              id: t.id,
                              label: `tarefa "${t.titulo}"`,
                              item: t,
                            })
                          }
                          aria-label="Excluir tarefa"
                          className="p-1.5 rounded text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Prazos Section */}
      {(tab === 'hoje' || tab === 'prazos') && (
        <section className="bg-[var(--color-surface)] border border-slate-200 dark:border-[#1E2E47] card-radius overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#1E2E47] flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Prazos Legais &amp; Migratórios</h2>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">{sortedDeadlines.length} prazo(s)</span>
          </div>
          {sortedDeadlines.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<Clock className="w-5 h-5" />}
                title="Nenhum prazo pendente"
                description="Use o botão Novo Prazo ou a Calculadora de Prazos Migratórios para registrar datas SERMIG."
                actionLabel="Registrar Prazo"
                onAction={() => setCreateType('deadline')}
              />
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-[#1E2E47]">
              {(tab === 'hoje' ? sortedDeadlines.slice(0, 8) : sortedDeadlines).map((dl) => {
                const days = daysUntilDate(dl.dataLimite);
                const isUrgent = !dl.concluido && days !== null && days <= 15;
                return (
                  <div
                    key={dl.id}
                    className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-[#162238]"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={dl.concluido}
                        disabled={busyId === dl.id}
                        onChange={() => void toggleDeadline(dl)}
                        aria-label={`Marcar prazo ${dl.titulo} como cumprido`}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 dark:border-[#2C3F5E]"
                      />
                      <div className="min-w-0">
                        <p className={`text-xs font-semibold ${dl.concluido ? 'line-through text-slate-400' : 'text-slate-900 dark:text-slate-100'}`}>
                          {dl.titulo}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          <span className="font-medium text-slate-700 dark:text-slate-200">{dl.tipo}</span>
                          <span aria-hidden="true">·</span>
                          {renderCaseBadge(dl.caseId, dl.clientId)}
                          <span aria-hidden="true">·</span>
                          <span className={`tabular-nums font-semibold ${isUrgent ? 'text-[#C82333] dark:text-red-400' : 'text-slate-700 dark:text-slate-200'}`}>
                            {formatDateBR(dl.dataLimite)}
                            {days !== null && !dl.concluido
                              ? days < 0
                                ? ` (vencido há ${Math.abs(days)}d)`
                                : ` (em ${days}d)`
                              : ''}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {!dl.concluido &&
                        [1, 3, 7].map((d) => (
                          <button
                            key={d}
                            type="button"
                            disabled={busyId === dl.id}
                            onClick={() => void postponeDeadline(dl, d)}
                            title={`Reagendar prazo em +${d} dia(s)`}
                            className="px-2 py-1 rounded border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#162238] tabular-nums disabled:opacity-50"
                          >
                            +{d}d
                          </button>
                        ))}
                      <button
                        type="button"
                        onClick={() =>
                          downloadIcsFile({
                            title: `[Prazo ${dl.tipo}] ${dl.titulo}`,
                            startIso: `${dl.dataLimite}T09:00:00`,
                            description: 'Prazo acompanhado no painel D&M Integra Chile',
                          })
                        }
                        title="Baixar lembrete de calendário (.ics)"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-[#2C3F5E] text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238]"
                      >
                        <Download className="w-3 h-3" /> .ics
                      </button>
                      {dl.caseId && (
                        <button
                          type="button"
                          onClick={() => onOpenCase(dl.caseId!)}
                          className="px-2.5 py-1 rounded border border-slate-300 dark:border-[#2C3F5E] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238]"
                        >
                          Abrir Caso
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              col: 'deadlines',
                              id: dl.id,
                              label: `prazo "${dl.titulo}"`,
                              item: dl,
                            })
                          }
                          aria-label="Excluir prazo"
                          className="p-1.5 rounded text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Agendamentos Section */}
      {(tab === 'hoje' || tab === 'agenda') && (
        <section className="bg-[var(--color-surface)] border border-slate-200 dark:border-[#1E2E47] card-radius overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#1E2E47] flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Agenda &amp; Reuniões</h2>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">{sortedAppointments.length} evento(s)</span>
          </div>
          {sortedAppointments.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<Calendar className="w-5 h-5" />}
                title="Nenhum agendamento ativo"
                description="Agende conferências documentais, protocolos ou diagnósticos vinculados aos casos."
                actionLabel="Novo Agendamento"
                onAction={() => setCreateType('appointment')}
              />
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-[#1E2E47]">
              {sortedAppointments.map((apt) => (
                <div
                  key={apt.id}
                  className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-[#162238]"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{apt.titulo}</p>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      <span className="font-medium text-slate-700 dark:text-slate-200">{apt.tipo}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {formatDateBR(apt.dataHoraInicio)} {apt.dataHoraInicio.slice(11, 16)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Status: {apt.status}</span>
                      <span aria-hidden="true">·</span>
                      {renderCaseBadge(apt.caseId, apt.clientId)}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <InlineStatusSelect
                      value={apt.status}
                      saving={busyId === apt.id}
                      tone={
                        apt.status === 'Realizado' || apt.status === 'Confirmado'
                          ? 'success'
                          : apt.status === 'Cancelado'
                            ? 'danger'
                            : 'info'
                      }
                      ariaLabel={`Status de ${apt.titulo}`}
                      options={[
                        { value: 'Agendado', label: 'Agendado' },
                        { value: 'Confirmado', label: 'Confirmado' },
                        { value: 'Realizado', label: 'Realizado' },
                        { value: 'Cancelado', label: 'Cancelado' },
                      ]}
                      onChange={(val) => void updateAppointmentStatus(apt, val as Appointment['status'])}
                    />
                    <a
                      href={buildGoogleCalendarUrl({
                        title: apt.titulo,
                        startIso: apt.dataHoraInicio,
                        details: apt.observacoes || `${apt.tipo} — D&M Integra Chile`,
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-[#2C3F5E] text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238]"
                    >
                      <ExternalLink className="w-3 h-3" /> Google Agenda
                    </a>
                    {apt.caseId && (
                      <button
                        type="button"
                        onClick={() => onOpenCase(apt.caseId!)}
                        className="px-2.5 py-1 rounded border border-slate-300 dark:border-[#2C3F5E] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238]"
                      >
                        Abrir Caso
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteTarget({
                            col: 'appointments',
                            id: apt.id,
                            label: `agendamento "${apt.titulo}"`,
                            item: apt,
                          })
                        }
                        aria-label="Excluir agendamento"
                        className="p-1.5 rounded text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <ConfirmActionModal
        open={Boolean(deleteTarget)}
        title="Confirmar Exclusão"
        description={`Tem certeza que deseja excluir permanentemente ${deleteTarget?.label || 'este registro'}? Esta ação será registrada na auditoria.`}
        confirmLabel="Excluir"
        tone="danger"
        onConfirm={async () => {
          if (!deleteTarget) return;
          setErrorMsg(null);
          try {
            await deleteDocumentAudited(deleteTarget.col, deleteTarget.id, role, deleteTarget.item);
            setFeedback(`Registro removido com sucesso (${deleteTarget.label}).`);
            setDeleteTarget(null);
            await onRefresh();
          } catch (err) {
            throw new Error(translateAppError(err).message || 'Não foi possível excluir este item.');
          }
        }}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
};
