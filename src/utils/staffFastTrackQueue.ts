import type {
  Case,
  CaseDocument,
  Client,
  CommunicationLog,
  Deadline,
  GeneratedDocument,
  Task,
  UserRole,
  ViabilityAssessment,
} from '../types/domain';
import {
  evaluateCaseProcessState,
  type CaseGuidedAction,
} from './caseProcessPlaybook';
import type { OperationalStageId } from './panelNavigation';

export type FastTrackCategory = 'critico' | 'conferencia' | 'pronto_avancar' | 'acompanhamento';

export interface FastTrackCaseItem {
  caseId: string;
  clientId: string;
  clientName: string;
  caseTitle: string;
  tipoServico: string;
  etapaPipeline: number;
  phaseLabel: string;
  subStageLabel: string;
  completedGatesCount: number;
  totalGatesCount: number;
  readinessPct: number;
  nextActionLabel: string;
  nextActionDescription: string;
  nextActionTarget: NonNullable<CaseGuidedAction['targetTab']>;
  severity: CaseGuidedAction['severity'];
  canQuickAdvance: boolean;
  nextSubStage: number | null;
  nextSubStageLabel: string | null;
  blockedReasons: string[];
  unreadChatCount: number;
  pendingReviewDocs: number;
  overdueDeadlines: number;
  category: FastTrackCategory;
  priorityScore: number;
}

export interface StaffFastTrackQueueSnapshot {
  items: FastTrackCaseItem[];
  counts: {
    total: number;
    criticos: number;
    conferencia: number;
    prontosParaAvancar: number;
    emDia: number;
  };
}

export interface BuildStaffFastTrackQueueInput {
  cases: Case[];
  clients: Client[];
  docs: CaseDocument[];
  tasks: Task[];
  deadlines: Deadline[];
  generatedDocuments?: GeneratedDocument[];
  assessments?: ViabilityAssessment[];
  communicationLogs?: CommunicationLog[];
  role: UserRole;
  bloqueioProtocoloMinimo?: number;
  todayIso?: string;
}

export interface StageQuickActionSpec {
  stageId: OperationalStageId;
  label: string;
  hint: string;
  actionKey:
    | 'new_lead'
    | 'open_contracts'
    | 'new_client'
    | 'open_checklist'
    | 'new_case'
    | 'open_deadlines';
}

function isClosedCase(item: Case): boolean {
  const status = (item.statusSermig || '').toLowerCase();
  if (status.includes('arquivado') || status.includes('cancelado') || status.includes('encerrado')) {
    return true;
  }
  return item.etapaPipeline >= 13 && status.includes('aprovado');
}

/**
 * Monta a Esteira de Trâmite Rápido do Painel da Equipe, ordenando processos ativos
 * pela próxima ação operacional concreta (crítico > conferência/chat > pronto p/ avançar > em dia).
 */
export function buildStaffFastTrackQueue(
  input: BuildStaffFastTrackQueueInput,
): StaffFastTrackQueueSnapshot {
  const {
    cases,
    clients,
    docs,
    tasks,
    deadlines,
    generatedDocuments = [],
    assessments = [],
    communicationLogs = [],
    bloqueioProtocoloMinimo = 100,
  } = input;

  const clientMap = new Map<string, Client>(clients.map((c) => [c.id, c]));
  const items: FastTrackCaseItem[] = [];

  for (const c of cases) {
    if (isClosedCase(c)) continue;
    const client = clientMap.get(c.clientId);
    const caseDocs = docs.filter((d) => d.caseId === c.id);
    const caseTasks = tasks.filter((t) => t.caseId === c.id);
    const caseDeadlines = deadlines.filter((d) => d.caseId === c.id);
    const caseGenDocs = generatedDocuments.filter(
      (g) => g.caseId === c.id || (client && g.clientId === client.id),
    );
    const caseComms = communicationLogs.filter(
      (m) => m.caseId === c.id || (client && m.clientId === client.id),
    );
    const caseAssessments = assessments.filter(
      (a) => a.clientId === c.clientId || a.caseId === c.id,
    );

    const evaluation = evaluateCaseProcessState({
      caseItem: c,
      client,
      docs: caseDocs,
      tasks: caseTasks,
      deadlines: caseDeadlines,
      generatedDocuments: caseGenDocs,
      assessments: caseAssessments,
      communicationLogs: caseComms,
      bloqueioProtocoloMinimo,
    });

    const totalGatesCount = evaluation.gates.length;
    const pendingReviewDocs = caseDocs.filter(
      (d) => d.status === 'Enviado' || d.status === 'Em análise',
    ).length;

    let category: FastTrackCategory = 'acompanhamento';
    if (
      evaluation.nextAction.severity === 'critical' ||
      evaluation.overdueDeadlinesCount > 0 ||
      ((c.etapaPipeline || 1) >= 7 && evaluation.protocolBlockedReasons.length > 0)
    ) {
      category = 'critico';
    } else if (
      pendingReviewDocs > 0 ||
      evaluation.unreadChatCount > 0 ||
      evaluation.nextAction.severity === 'attention'
    ) {
      category = 'conferencia';
    } else if (evaluation.canQuickAdvance && evaluation.nextSubStage !== null) {
      category = 'pronto_avancar';
    }

    let priorityScore = 0;
    if (category === 'critico') priorityScore += 400;
    else if (category === 'conferencia') priorityScore += 300;
    else if (category === 'pronto_avancar') priorityScore += 200;
    else priorityScore += 100;

    priorityScore += evaluation.overdueDeadlinesCount * 40;
    priorityScore += evaluation.unreadChatCount * 25;
    priorityScore += pendingReviewDocs * 15;
    if (c.prioridade === 'Alta') priorityScore += 20;
    else if (c.prioridade === 'Média') priorityScore += 10;

    items.push({
      caseId: c.id,
      clientId: c.clientId,
      clientName: client?.nomeCompleto || 'Cliente sem vínculo',
      caseTitle: c.titulo || c.tipoServico || 'Processo migratório',
      tipoServico: c.tipoServico || 'Residência Temporal',
      etapaPipeline: c.etapaPipeline || 1,
      phaseLabel: evaluation.currentMacro.nomeCurto,
      subStageLabel: evaluation.currentSubStageName,
      completedGatesCount: evaluation.completedGatesCount,
      totalGatesCount,
      readinessPct: evaluation.readinessPct,
      nextActionLabel: evaluation.nextAction.ctaLabel || evaluation.nextAction.title,
      nextActionDescription: evaluation.nextAction.detail,
      nextActionTarget: evaluation.nextAction.targetTab || 'resumo',
      severity: evaluation.nextAction.severity,
      canQuickAdvance: evaluation.canQuickAdvance,
      nextSubStage: evaluation.nextSubStage ? evaluation.nextSubStage.numero : null,
      nextSubStageLabel: evaluation.nextSubStage ? evaluation.nextSubStage.nome : null,
      blockedReasons: evaluation.protocolBlockedReasons,
      unreadChatCount: evaluation.unreadChatCount,
      pendingReviewDocs,
      overdueDeadlines: evaluation.overdueDeadlinesCount,
      category,
      priorityScore,
    });
  }

  items.sort((a, b) => {
    if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore;
    return a.clientName.localeCompare(b.clientName, 'pt-BR');
  });

  const counts = {
    total: items.length,
    criticos: items.filter((i) => i.category === 'critico').length,
    conferencia: items.filter((i) => i.category === 'conferencia').length,
    prontosParaAvancar: items.filter((i) => i.category === 'pronto_avancar').length,
    emDia: items.filter((i) => i.category === 'acompanhamento').length,
  };

  return { items, counts };
}

/**
 * Retorna a ação rápida principal (1 clique) correspondente a cada uma das 6 etapas
 * sequenciais do Painel da Equipe, respeitando RBAC.
 */
export function getStageQuickAction(
  stageId: OperationalStageId,
  role: UserRole,
): StageQuickActionSpec | null {
  switch (stageId) {
    case 'etapa_1_leads':
      return {
        stageId,
        label: '+ Novo Lead',
        hint: 'Cadastrar interessado e iniciar triagem',
        actionKey: 'new_lead',
      };
    case 'etapa_2_comercial':
      if (role === 'assistente') return null;
      return {
        stageId,
        label: 'Emitir Contrato',
        hint: 'Abrir gerador de contratos e recibos',
        actionKey: 'open_contracts',
      };
    case 'etapa_3_clientes':
      return {
        stageId,
        label: '+ Novo Cliente',
        hint: 'Cadastrar titular e liberar acesso ao Portal',
        actionKey: 'new_client',
      };
    case 'etapa_4_documentos':
      return {
        stageId,
        label: 'Conferir Fila de Docs',
        hint: 'Validar certidões, apostilas e aprovações',
        actionKey: 'open_checklist',
      };
    case 'etapa_5_processos':
      return {
        stageId,
        label: '+ Novo Processo',
        hint: 'Abrir protocolo migratório na esteira',
        actionKey: 'new_case',
      };
    case 'etapa_6_prazos':
      return {
        stageId,
        label: 'Ver Prazos Críticos',
        hint: 'Monitorar vencimentos, 60d PF, 90d ingresso e RUT',
        actionKey: 'open_deadlines',
      };
    default:
      return null;
  }
}
