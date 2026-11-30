import type {
  Appointment,
  Budget,
  Case,
  CaseDocument,
  Client,
  Deadline,
  FinancialRecord,
  GeneratedDocument,
  Lead,
  Task,
  UserRole,
} from '../types/domain';
import { calcularTermometroDocumentos } from './caseMetrics';
import { buildContractSignatureRows, computeContractSignatureMetrics } from './contractSignatureStatus';
import { daysUntilDate, toIsoDate } from './formatters';
import {
  getVisibleWorkflowStages,
  type OperationalStageId,
  type OperationalWorkflowStage,
  type PanelHubId,
} from './panelNavigation';

export type StageHealthTone = 'critical' | 'warning' | 'ok' | 'idle';

export interface StageCadenceItem {
  stage: OperationalWorkflowStage;
  /** Número exibido para o usuário autenticado (1..N sem saltos para assistente) */
  displayStep: number;
  /** Volume principal na etapa (usado em contadores da sidebar e régua) */
  volumeCount: number;
  /** Itens que exigem ação imediata ou estão travados na etapa */
  attentionCount: number;
  /** Resumo curto de status (1 linha, sem pill) */
  statusSummary: string;
  /** Métrica auxiliar para o cabeçalho contextual da etapa */
  detailMetric: string;
  tone: StageHealthTone;
}

export interface PanelStageCadenceSnapshot {
  stages: StageCadenceItem[];
  byStageId: Partial<Record<OperationalStageId, StageCadenceItem>>;
  /** Etapa com maior pressão de pendências no momento (ou null se tudo em dia) */
  priorityStage: StageCadenceItem | null;
  totalAttentionCount: number;
}

export interface ComputeStageCadenceInput {
  role?: UserRole;
  leads: Lead[];
  budgets?: Budget[];
  financialRecords: FinancialRecord[];
  generatedDocuments?: GeneratedDocument[];
  clients: Client[];
  cases: Case[];
  docs: CaseDocument[];
  deadlines: Deadline[];
  tasks: Task[];
  appointments: Appointment[];
  todayIso?: string;
}

/**
 * Calcula o pulso real e cadenciado de cada uma das 6 etapas do fluxo da consultoria:
 * 1. Triagem & Leads -> 2. Comercial & Contratos -> 3. Clientes & Portal
 * -> 4. Documentação & Dossiê -> 5. Processos & SERMIG -> 6. Prazos & Agenda.
 */
export function computeStageCadenceSnapshot(
  input: ComputeStageCadenceInput,
): PanelStageCadenceSnapshot {
  const todayIso = input.todayIso || toIsoDate(new Date());
  const visibleStages = getVisibleWorkflowStages(input.role);
  const budgets = input.budgets || [];
  const generatedDocuments = input.generatedDocuments || [];

  const activeLeads = input.leads.filter(
    (l) => l.statusFunil !== 'Perdido' && l.statusFunil !== 'Fechado' && !l.convertedCaseId,
  );
  const newLeads = activeLeads.filter((l) => l.statusFunil === 'Novo');
  const quotedLeads = activeLeads.filter((l) => l.statusFunil === 'Orçamento Enviado');

  const contractMetrics = computeContractSignatureMetrics(
    buildContractSignatureRows(generatedDocuments, input.clients, input.cases),
  );
  const overduePayments = input.financialRecords.filter((f) => f.status === 'Atrasado');
  const openBudgets = budgets.filter((b) => b.status === 'Enviado ao Cliente' || b.status === 'Rascunho');

  const activeClients = input.clients.filter((c) => !c.arquivado);
  const clientsWithoutPortal = activeClients.filter((c) => !c.portalLiberado);

  const activeCases = input.cases.filter((c) => !c.arquivado);
  const activeCaseIds = new Set(activeCases.map((c) => c.id));
  const activeCaseDocs = input.docs.filter((d) => activeCaseIds.has(d.caseId));
  const docsToReview = activeCaseDocs.filter(
    (d) => d.status === 'Enviado' || d.status === 'Em análise',
  );
  const docsExpiringSoon = activeCaseDocs.filter((d) => {
    if (!d.dataValidadeCalculada || d.status === 'Reprovado') return false;
    const diff = daysUntilDate(d.dataValidadeCalculada);
    return diff !== null && diff <= 15;
  });
  const pendingDocsTotal = activeCaseDocs.filter((d) => d.status !== 'Aprovado').length;

  const avgDocsReadiness =
    activeCases.length > 0
      ? Math.round(
          activeCases
            .map((c) => calcularTermometroDocumentos(input.docs.filter((d) => d.caseId === c.id)).notaGeral)
            .reduce((acc, n) => acc + n, 0) / activeCases.length,
        )
      : 0;

  const readyCasesCount = activeCases.filter((c) => {
    const cDocs = input.docs.filter((d) => d.caseId === c.id);
    return cDocs.length > 0 && calcularTermometroDocumentos(cDocs).notaGeral >= 90;
  }).length;

  const casesWithRequirement = activeCases.filter(
    (c) => c.statusSermig === 'Requerimento de documentos' || c.statusSermig === 'Em recurso',
  );
  const casesInTramite = activeCases.filter((c) => c.statusSermig === 'Em trâmite');

  const openTasks = input.tasks.filter((t) => t.status !== 'Concluída');
  const openDeadlines = input.deadlines.filter((d) => !d.concluido);
  const urgentDeadlines = openDeadlines.filter((d) => {
    const diff = daysUntilDate(d.dataLimite);
    return diff !== null && diff <= 15;
  });
  const criticalDeadlines = openDeadlines.filter((d) => {
    const diff = daysUntilDate(d.dataLimite);
    return diff !== null && diff <= 7;
  });
  const appointmentsToday = input.appointments.filter(
    (a) => a.status !== 'Cancelado' && (a.dataHoraInicio || '').startsWith(todayIso),
  );

  const items: StageCadenceItem[] = visibleStages.map((stage, idx) => {
    const displayStep = idx + 1;

    switch (stage.id) {
      case 'etapa_1_leads': {
        const volumeCount = activeLeads.length;
        const attentionCount = newLeads.length;
        const statusSummary =
          attentionCount > 0
            ? `${attentionCount} novo(s) p/ triagem`
            : volumeCount > 0
              ? `${volumeCount} em qualificação`
              : 'Sem leads pendentes';
        const detailMetric = `${activeLeads.length} ativo(s) · ${newLeads.length} novo(s) · ${quotedLeads.length} com orçamento`;
        const tone: StageHealthTone =
          attentionCount >= 3 ? 'warning' : attentionCount > 0 ? 'warning' : volumeCount > 0 ? 'ok' : 'idle';
        return { stage, displayStep, volumeCount, attentionCount, statusSummary, detailMetric, tone };
      }

      case 'etapa_2_comercial': {
        const attentionCount = contractMetrics.pendentes + overduePayments.length;
        const volumeCount = attentionCount > 0 ? attentionCount : openBudgets.length + quotedLeads.length;
        let statusSummary = 'Contratos e caixa em dia';
        if (overduePayments.length > 0) {
          statusSummary = `${overduePayments.length} parcela(s) atrasada(s)`;
        } else if (contractMetrics.pendentes > 0) {
          statusSummary = `${contractMetrics.pendentes} assinatura(s) pendente(s)`;
        } else if (openBudgets.length > 0) {
          statusSummary = `${openBudgets.length} orçamento(s) em aberto`;
        }
        const detailMetric = `${openBudgets.length} orçamento(s) · ${contractMetrics.pendentes} assinatura(s) pendente(s) · ${overduePayments.length} atraso(s)`;
        const tone: StageHealthTone =
          overduePayments.length > 0
            ? 'critical'
            : contractMetrics.pendentes > 0
              ? 'warning'
              : volumeCount > 0
                ? 'ok'
                : 'idle';
        return { stage, displayStep, volumeCount, attentionCount, statusSummary, detailMetric, tone };
      }

      case 'etapa_3_clientes': {
        const volumeCount = activeClients.length;
        const attentionCount = clientsWithoutPortal.length;
        const statusSummary =
          attentionCount > 0
            ? `${attentionCount} sem portal liberado`
            : volumeCount > 0
              ? `${volumeCount} ativo(s) com portal`
              : 'Nenhum cliente ativo';
        const detailMetric = `${activeClients.length} cliente(s) ativo(s) · ${activeClients.length - clientsWithoutPortal.length} com portal liberado`;
        const tone: StageHealthTone =
          attentionCount > 0 ? 'warning' : volumeCount > 0 ? 'ok' : 'idle';
        return { stage, displayStep, volumeCount, attentionCount, statusSummary, detailMetric, tone };
      }

      case 'etapa_4_documentos': {
        const attentionCount = docsToReview.length + docsExpiringSoon.length;
        const volumeCount = docsToReview.length > 0 ? docsToReview.length : pendingDocsTotal;
        let statusSummary = 'Dossiês em dia';
        if (docsExpiringSoon.length > 0) {
          statusSummary = `${docsExpiringSoon.length} doc(s) vencendo ≤15d`;
        } else if (docsToReview.length > 0) {
          statusSummary = `${docsToReview.length} doc(s) p/ conferir`;
        } else if (activeCases.length > 0) {
          statusSummary = `Prontidão média ${avgDocsReadiness}%`;
        }
        const detailMetric = `${docsToReview.length} p/ conferir · ${readyCasesCount}/${activeCases.length} caso(s) prontos · prontidão ${avgDocsReadiness}%`;
        const tone: StageHealthTone =
          docsExpiringSoon.length > 0
            ? 'critical'
            : docsToReview.length > 0
              ? 'warning'
              : activeCases.length > 0
                ? 'ok'
                : 'idle';
        return { stage, displayStep, volumeCount, attentionCount, statusSummary, detailMetric, tone };
      }

      case 'etapa_5_processos': {
        const volumeCount = activeCases.length;
        const attentionCount = casesWithRequirement.length;
        const statusSummary =
          attentionCount > 0
            ? `${attentionCount} requerimento(s)`
            : casesInTramite.length > 0
              ? `${casesInTramite.length} em trâmite`
              : volumeCount > 0
                ? `${volumeCount} processo(s) ativo(s)`
                : 'Sem processos ativos';
        const detailMetric = `${activeCases.length} ativo(s) · ${casesInTramite.length} em trâmite · ${casesWithRequirement.length} requerimento(s)`;
        const tone: StageHealthTone =
          attentionCount > 0 ? 'critical' : volumeCount > 0 ? 'ok' : 'idle';
        return { stage, displayStep, volumeCount, attentionCount, statusSummary, detailMetric, tone };
      }

      case 'etapa_6_prazos':
      default: {
        const attentionCount = criticalDeadlines.length;
        const volumeCount = openTasks.length + urgentDeadlines.length;
        let statusSummary = 'Prazos sob controle';
        if (criticalDeadlines.length > 0) {
          statusSummary = `${criticalDeadlines.length} prazo(s) crítico(s)`;
        } else if (appointmentsToday.length > 0) {
          statusSummary = `${appointmentsToday.length} reunião(ões) hoje`;
        } else if (openTasks.length > 0) {
          statusSummary = `${openTasks.length} tarefa(s) em aberto`;
        }
        const detailMetric = `${urgentDeadlines.length} prazo(s) ≤15d · ${openTasks.length} tarefa(s) · ${appointmentsToday.length} reunião(ões) hoje`;
        const tone: StageHealthTone =
          criticalDeadlines.length > 0
            ? 'critical'
            : urgentDeadlines.length > 0
              ? 'warning'
              : volumeCount > 0
                ? 'ok'
                : 'idle';
        return { stage, displayStep, volumeCount, attentionCount, statusSummary, detailMetric, tone };
      }
    }
  });

  const byStageId: Partial<Record<OperationalStageId, StageCadenceItem>> = {};
  for (const item of items) {
    byStageId[item.stage.id] = item;
  }

  const totalAttentionCount = items.reduce((acc, item) => acc + item.attentionCount, 0);

  const priorityStage =
    [...items]
      .filter((item) => item.attentionCount > 0)
      .sort((a, b) => {
        const toneWeight = { critical: 3, warning: 2, ok: 1, idle: 0 };
        if (toneWeight[b.tone] !== toneWeight[a.tone]) {
          return toneWeight[b.tone] - toneWeight[a.tone];
        }
        if (b.attentionCount !== a.attentionCount) {
          return b.attentionCount - a.attentionCount;
        }
        return a.displayStep - b.displayStep;
      })[0] || null;

  return {
    stages: items,
    byStageId,
    priorityStage,
    totalAttentionCount,
  };
}

export interface AdjacentWorkflowStages {
  prevStage: StageCadenceItem | null;
  currentStage: StageCadenceItem | null;
  nextStage: StageCadenceItem | null;
  currentIndex: number;
  totalStages: number;
}

export function getAdjacentWorkflowStages(
  stages: StageCadenceItem[],
  activeStageId: OperationalStageId | null,
): AdjacentWorkflowStages {
  if (!activeStageId) {
    return {
      prevStage: null,
      currentStage: null,
      nextStage: null,
      currentIndex: -1,
      totalStages: stages.length,
    };
  }
  const idx = stages.findIndex((item) => item.stage.id === activeStageId);
  if (idx < 0) {
    return {
      prevStage: null,
      currentStage: null,
      nextStage: null,
      currentIndex: -1,
      totalStages: stages.length,
    };
  }
  return {
    prevStage: idx > 0 ? stages[idx - 1] : null,
    currentStage: stages[idx],
    nextStage: idx < stages.length - 1 ? stages[idx + 1] : null,
    currentIndex: idx,
    totalStages: stages.length,
  };
}

export interface PanelBreadcrumbModel {
  sectionLabel: string;
  subLabel: string | null;
  caseLabel: string | null;
}

/**
 * Sincroniza o breadcrumb da barra superior exatamente com a etapa ativa da sidebar,
 * evitando divergências como exibir "Processos / Clientes" quando a etapa é "Etapa 3 · Clientes & Portal".
 */
export function buildStageBreadcrumb(input: {
  activeHub: PanelHubId;
  activeHubLabel: string;
  activeStageItem: StageCadenceItem | null;
  activeSubTabLabel: string | null;
  activeCaseTitle: string | null;
}): PanelBreadcrumbModel {
  if (input.activeStageItem) {
    const stepPrefix = `Etapa ${input.activeStageItem.displayStep} · ${input.activeStageItem.stage.label}`;
    // Evita repetir o rótulo da etapa como sub-aba quando ambos têm o mesmo nome
    const redundantSub =
      !input.activeSubTabLabel ||
      input.activeSubTabLabel.toLowerCase() === input.activeStageItem.stage.label.toLowerCase() ||
      input.activeStageItem.stage.id === 'etapa_3_clientes' ||
      input.activeStageItem.stage.id === 'etapa_5_processos';

    return {
      sectionLabel: stepPrefix,
      subLabel: redundantSub ? null : input.activeSubTabLabel,
      caseLabel: input.activeCaseTitle,
    };
  }

  return {
    sectionLabel: input.activeHubLabel,
    subLabel: input.activeSubTabLabel,
    caseLabel: input.activeCaseTitle,
  };
}
