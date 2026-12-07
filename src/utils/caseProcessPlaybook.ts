import { PIPELINE_STAGES } from '../data/seeds';
import type {
  Case,
  CaseDocument,
  Client,
  CommunicationLog,
  Deadline,
  GeneratedDocument,
  Task,
  ViabilityAssessment,
} from '../types/domain';
import { calcularTermometroDocumentos } from './caseMetrics';
import { countUnreadChatForStaff } from './documentChat';
import { daysUntilDate, formatDateBR } from './formatters';
import {
  getMacroStageForCase,
  MACRO_FUNNEL_STAGES,
  type MacroFunnelStage,
} from './funnelModel';

export type ProcessGateId =
  | 'contrato'
  | 'portal'
  | 'checklist'
  | 'parecer'
  | 'protocolo'
  | 'prazos';

export type ProcessGateStatus = 'done' | 'attention' | 'pending';

export interface ProcessReadinessGate {
  id: ProcessGateId;
  label: string;
  detail: string;
  status: ProcessGateStatus;
  targetTab: 'resumo' | 'documentos' | 'financeiro' | 'agenda' | 'comunicacao';
}

export type GuidedActionKind =
  | 'answer_chat'
  | 'generate_checklist'
  | 'review_docs'
  | 'release_portal'
  | 'generate_contract'
  | 'generate_parecer'
  | 'fill_protocol'
  | 'generate_deadlines'
  | 'advance_stage'
  | 'close_case'
  | 'none';

export interface CaseGuidedAction {
  kind: GuidedActionKind;
  severity: 'critical' | 'attention' | 'ready' | 'complete';
  title: string;
  detail: string;
  ctaLabel: string;
  targetStageNumber?: number;
  targetTab?: 'resumo' | 'documentos' | 'financeiro' | 'agenda' | 'comunicacao';
}

export interface MacroSubStageItem {
  numero: number;
  nome: string;
  state: 'done' | 'current' | 'upcoming';
}

export interface CaseProcessPlaybookState {
  currentMacro: MacroFunnelStage;
  nextMacro: MacroFunnelStage | null;
  currentSubStageName: string;
  nextSubStage: { numero: number; nome: string } | null;
  macroSubStages: MacroSubStageItem[];
  gates: ProcessReadinessGate[];
  completedGatesCount: number;
  readinessPct: number;
  docsPct: number;
  pendingDocsCount: number;
  pendingApostillesCount: number;
  overdueDeadlinesCount: number;
  openTasksCount: number;
  unreadChatCount: number;
  hasSignedContract: boolean;
  portalReleased: boolean;
  hasProtocol: boolean;
  protocolBlockedReasons: string[];
  nextAction: CaseGuidedAction;
  rowBadgeLabel: string;
  rowBadgeTone: 'critical' | 'warning' | 'ready' | 'done';
  canQuickAdvance: boolean;
}

export interface EvaluateCaseProcessInput {
  caseItem: Case;
  client?: Client;
  docs: CaseDocument[];
  tasks: Task[];
  deadlines: Deadline[];
  generatedDocuments?: GeneratedDocument[];
  assessments?: ViabilityAssessment[];
  communicationLogs?: CommunicationLog[];
  bloqueioProtocoloMinimo?: number;
}

export function evaluateCaseProcessState(
  input: EvaluateCaseProcessInput,
): CaseProcessPlaybookState {
  const {
    caseItem,
    client,
    docs,
    tasks,
    deadlines,
    generatedDocuments = [],
    assessments = [],
    communicationLogs = [],
    bloqueioProtocoloMinimo = 100,
  } = input;

  const currentStep = Math.max(1, Math.min(15, Number(caseItem.etapaPipeline) || 1));
  const currentMacro = getMacroStageForCase(caseItem);
  const macroIdx = MACRO_FUNNEL_STAGES.findIndex((m) => m.id === currentMacro.id);
  const nextMacro =
    macroIdx >= 0 && macroIdx < MACRO_FUNNEL_STAGES.length - 1
      ? MACRO_FUNNEL_STAGES[macroIdx + 1]
      : null;

  const currentStageMeta = PIPELINE_STAGES.find((s) => s.numero === currentStep);
  const currentSubStageName = currentStageMeta?.nome || `Etapa ${currentStep}`;
  const nextStageMeta = currentStep < 15 ? PIPELINE_STAGES.find((s) => s.numero === currentStep + 1) : undefined;
  const nextSubStage = nextStageMeta ? { numero: nextStageMeta.numero, nome: nextStageMeta.nome } : null;

  const macroSubStages: MacroSubStageItem[] = currentMacro.legacyPipelineSteps.map((num) => {
    const meta = PIPELINE_STAGES.find((s) => s.numero === num);
    return {
      numero: num,
      nome: meta?.nome || `Etapa ${num}`,
      state: num < currentStep ? 'done' : num === currentStep ? 'current' : 'upcoming',
    };
  });

  const caseDocs = docs.filter((d) => d.caseId === caseItem.id);
  const caseTasks = tasks.filter((t) => t.caseId === caseItem.id);
  const caseDeadlines = deadlines.filter((d) => d.caseId === caseItem.id);
  const caseAssessments = assessments.filter((a) => a.caseId === caseItem.id);
  const caseCommLogs = communicationLogs.filter((l) => l.caseId === caseItem.id);

  const thermo = calcularTermometroDocumentos(caseDocs, bloqueioProtocoloMinimo);
  const docsPct = thermo.notaGeral;
  const pendingDocsCount = caseDocs.filter((d) => d.status !== 'Aprovado').length;
  const docsToReviewCount = caseDocs.filter(
    (d) => d.status === 'Enviado' || d.status === 'Em análise',
  ).length;
  const rejectedDocsCount = caseDocs.filter((d) => d.status === 'Reprovado').length;
  const pendingApostillesCount = caseDocs.filter(
    (d) => d.obrigatorio && d.exigeApostila && !d.apostilado,
  ).length;

  const openTasksCount = caseTasks.filter((t) => t.status !== 'Concluída').length;
  const overdueDeadlinesCount = caseDeadlines.filter((d) => {
    if (d.concluido) return false;
    const diff = daysUntilDate(d.dataLimite);
    return diff !== null && diff < 0;
  }).length;
  const activeDeadlinesCount = caseDeadlines.filter((d) => !d.concluido).length;
  const unreadChatCount = countUnreadChatForStaff(caseCommLogs);

  const hasSignedContract =
    Boolean(caseItem.dataContrato) ||
    generatedDocuments.some(
      (g) =>
        g.clientId === caseItem.clientId &&
        (!g.caseId || g.caseId === caseItem.id) &&
        (g.tipo === 'contrato' || g.tipo === 'procuracao') &&
        (g.status === 'Assinado' || Boolean(g.assinadoEm)) &&
        !g.canceladoEm,
    );

  const portalReleased = Boolean(client ? client.portalLiberado : caseItem.portalLiberado);
  const hasProtocol = Boolean(caseItem.numeroPedidoSermig?.trim() && caseItem.dataProtocolo);
  const hasParecer = caseAssessments.length > 0;

  const protocolBlockedReasons: string[] = [];
  if (!caseItem.overrideProtocoloMinimo) {
    if (thermo.bloqueadoProtocolo) {
      protocolBlockedReasons.push(`Docs em ${docsPct}% (mín. ${bloqueioProtocoloMinimo}%)`);
    }
    if (!hasSignedContract) {
      protocolBlockedReasons.push('Contrato pendente');
    }
    if (pendingApostillesCount > 0) {
      protocolBlockedReasons.push(`${pendingApostillesCount} apostila(s) pendente(s)`);
    }
  }

  const gates: ProcessReadinessGate[] = [
    {
      id: 'contrato',
      label: 'Contrato',
      detail: hasSignedContract ? 'Formalizado' : 'Pendente de assinatura',
      status: hasSignedContract ? 'done' : currentStep >= 2 ? 'attention' : 'pending',
      targetTab: 'financeiro',
    },
    {
      id: 'portal',
      label: 'Portal',
      detail: portalReleased ? 'Liberado ao cliente' : 'Aguardando liberação',
      status: portalReleased ? 'done' : currentStep >= 2 ? 'attention' : 'pending',
      targetTab: 'resumo',
    },
    {
      id: 'checklist',
      label: 'Documentação',
      detail:
        caseDocs.length === 0
          ? 'Checklist não gerado'
          : docsPct >= bloqueioProtocoloMinimo && pendingApostillesCount === 0
            ? `${docsPct}% aprovado`
            : `${docsPct}% · ${pendingDocsCount} pendente(s)`,
      status:
        caseDocs.length > 0 && docsPct >= bloqueioProtocoloMinimo && pendingApostillesCount === 0
          ? 'done'
          : rejectedDocsCount > 0 || docsToReviewCount > 0 || (currentStep >= 3 && caseDocs.length === 0)
            ? 'attention'
            : 'pending',
      targetTab: 'documentos',
    },
    {
      id: 'parecer',
      label: 'Parecer Técnico',
      detail: hasParecer
        ? caseItem.relatorioViabilidadeLiberado
          ? 'Liberado ao cliente'
          : 'Emitido (interno)'
        : 'Ainda não emitido',
      status: hasParecer ? 'done' : 'pending',
      targetTab: 'resumo',
    },
    {
      id: 'protocolo',
      label: 'Protocolo SERMIG',
      detail: hasProtocol
        ? `${caseItem.numeroPedidoSermig}`
        : caseItem.statusSermig === 'Requerimento de documentos'
          ? 'Requerimento aberto'
          : 'Aguardando protocolo',
      status:
        hasProtocol && caseItem.statusSermig !== 'Requerimento de documentos'
          ? 'done'
          : caseItem.statusSermig === 'Requerimento de documentos' || (currentStep >= 7 && !hasProtocol)
            ? 'attention'
            : 'pending',
      targetTab: 'resumo',
    },
    {
      id: 'prazos',
      label: 'Prazos & Tarefas',
      detail:
        overdueDeadlinesCount > 0
          ? `${overdueDeadlinesCount} prazo(s) vencido(s)`
          : activeDeadlinesCount > 0
            ? `${activeDeadlinesCount} prazo(s) · ${openTasksCount} tarefa(s)`
            : openTasksCount > 0
              ? `${openTasksCount} tarefa(s) em aberto`
              : 'Em dia',
      status:
        overdueDeadlinesCount > 0
          ? 'attention'
          : activeDeadlinesCount > 0 || currentStep >= 15
            ? 'done'
            : 'pending',
      targetTab: 'agenda',
    },
  ];

  const completedGatesCount = gates.filter((g) => g.status === 'done').length;
  const readinessPct = Math.round((completedGatesCount / gates.length) * 100);

  // Determina a próxima ação prioritária de forma determinística e prática
  let nextAction: CaseGuidedAction;
  const isClosed = Boolean(caseItem.encerradoEm) || currentStep >= 15;

  if (isClosed) {
    nextAction = {
      kind: 'none',
      severity: 'complete',
      title: 'Processo concluído e arquivado no histórico',
      detail: 'Dossiê preservado para auditoria e consultas futuras do cliente.',
      ctaLabel: 'Ver Histórico',
      targetTab: 'resumo',
    };
  } else if (overdueDeadlinesCount > 0) {
    nextAction = {
      kind: 'generate_deadlines',
      severity: 'critical',
      title: `${overdueDeadlinesCount} prazo(s) legal(is) vencido(s)`,
      detail: 'Revise imediatamente a aba Agenda & Prazos para regularizar e registrar evidência.',
      ctaLabel: 'Abrir Prazos',
      targetTab: 'agenda',
    };
  } else if (caseItem.statusSermig === 'Requerimento de documentos') {
    nextAction = {
      kind: 'review_docs',
      severity: 'critical',
      title: 'Requerimento SERMIG aguardando resposta',
      detail: caseItem.prazoRequerimento
        ? `Prazo limite: ${formatDateBR(caseItem.prazoRequerimento)}. Confira os documentos solicitados e protocole a resposta.`
        : 'Confira os documentos solicitados pelo SERMIG e registre a data limite do requerimento.',
      ctaLabel: 'Conferir Documentos',
      targetTab: 'documentos',
    };
  } else if (unreadChatCount > 0) {
    nextAction = {
      kind: 'answer_chat',
      severity: 'attention',
      title: `${unreadChatCount} mensagem(ns) não lida(s) do cliente`,
      detail: 'Responda o cliente diretamente na aba Comunicação para destravar o andamento.',
      ctaLabel: 'Responder Cliente',
      targetTab: 'comunicacao',
    };
  } else if (!hasSignedContract && currentStep >= 2) {
    nextAction = {
      kind: 'generate_contract',
      severity: 'attention',
      title: 'Formalizar contrato / procuração do cliente',
      detail: 'Gere o contrato oficial A4 e acompanhe a assinatura para liberar o protocolo SERMIG.',
      ctaLabel: 'Emitir Contrato / PDF',
      targetTab: 'financeiro',
    };
  } else if (!portalReleased && currentStep >= 2) {
    nextAction = {
      kind: 'release_portal',
      severity: 'attention',
      title: 'Liberar acesso ao Portal do Cliente',
      detail: 'Com o portal liberado, o titular envia documentos e acompanha cada etapa em tempo real.',
      ctaLabel: 'Liberar Portal Agora',
      targetTab: 'resumo',
    };
  } else if (caseDocs.length === 0) {
    nextAction = {
      kind: 'generate_checklist',
      severity: 'attention',
      title: 'Gerar checklist documental do visto',
      detail: 'Crie automaticamente a lista oficial de documentos obrigatórios para titular e dependentes.',
      ctaLabel: 'Gerar Checklist',
      targetTab: 'documentos',
    };
  } else if (docsToReviewCount > 0 || rejectedDocsCount > 0) {
    nextAction = {
      kind: 'review_docs',
      severity: 'attention',
      title:
        docsToReviewCount > 0
          ? `Conferir ${docsToReviewCount} documento(s) enviado(s)`
          : `Ajustar ${rejectedDocsCount} documento(s) reprovado(s)`,
      detail: `Prontidão documental atual em ${docsPct}%. Aprovar itens destrava o protocolo SERMIG.`,
      ctaLabel: 'Abrir Documentos',
      targetTab: 'documentos',
    };
  } else if (currentStep === 6 && protocolBlockedReasons.length > 0) {
    nextAction = {
      kind: 'review_docs',
      severity: 'attention',
      title: 'Pendências impedindo o Protocolo SERMIG',
      detail: protocolBlockedReasons.join(' · '),
      ctaLabel: 'Resolver Pendências',
      targetTab: 'documentos',
    };
  } else if (currentStep >= 7 && !hasProtocol) {
    nextAction = {
      kind: 'fill_protocol',
      severity: 'attention',
      title: 'Registrar nº do pedido e data do protocolo SERMIG',
      detail: 'Preencha o número do pedido e anexe o comprovante oficial para acionar os prazos automáticos.',
      ctaLabel: 'Preencher Protocolo',
      targetTab: 'resumo',
    };
  } else if (hasProtocol && activeDeadlinesCount === 0 && currentStep < 14) {
    nextAction = {
      kind: 'generate_deadlines',
      severity: 'ready',
      title: 'Gerar prazos automáticos do SERMIG',
      detail: 'Crie automaticamente os marcos de 180 dias, entrada 90 dias e janela de prorrogação.',
      ctaLabel: 'Gerar Prazos',
      targetTab: 'resumo',
    };
  } else if (nextSubStage) {
    nextAction = {
      kind: 'advance_stage',
      severity: 'ready',
      title: `Pronto para avançar para Etapa ${nextSubStage.numero}: ${nextSubStage.nome}`,
      detail: `Requisitos da sub-etapa atual ("${currentSubStageName}") atendidos.`,
      ctaLabel: `Avançar para Et. ${nextSubStage.numero}`,
      targetStageNumber: nextSubStage.numero,
      targetTab: 'resumo',
    };
  } else {
    nextAction = {
      kind: 'close_case',
      severity: 'ready',
      title: 'Concluir e encerrar processo',
      detail: 'Todas as etapas operacionais foram cumpridas.',
      ctaLabel: 'Encerrar Caso',
      targetTab: 'resumo',
    };
  }

  const nextTargetBlocked =
    Boolean(nextSubStage && nextSubStage.numero >= 7 && protocolBlockedReasons.length > 0);
  const canQuickAdvance = Boolean(!isClosed && nextSubStage && !nextTargetBlocked);

  let rowBadgeLabel = '';
  let rowBadgeTone: CaseProcessPlaybookState['rowBadgeTone'] = 'ready';
  if (isClosed) {
    rowBadgeLabel = 'Encerrado';
    rowBadgeTone = 'done';
  } else if (overdueDeadlinesCount > 0) {
    rowBadgeLabel = `${overdueDeadlinesCount} prazo(s) vencido(s)`;
    rowBadgeTone = 'critical';
  } else if (caseItem.statusSermig === 'Requerimento de documentos') {
    rowBadgeLabel = 'Requerimento SERMIG';
    rowBadgeTone = 'critical';
  } else if (unreadChatCount > 0) {
    rowBadgeLabel = `${unreadChatCount} msg(s) no Portal`;
    rowBadgeTone = 'warning';
  } else if (docsToReviewCount > 0) {
    rowBadgeLabel = `Conferir ${docsToReviewCount} doc(s)`;
    rowBadgeTone = 'warning';
  } else if (caseDocs.length === 0) {
    rowBadgeLabel = 'Gerar checklist';
    rowBadgeTone = 'warning';
  } else if (!hasSignedContract && currentStep >= 2) {
    rowBadgeLabel = 'Contrato pendente';
    rowBadgeTone = 'warning';
  } else if (currentStep >= 7 && !hasProtocol) {
    rowBadgeLabel = 'Falta nº protocolo';
    rowBadgeTone = 'warning';
  } else if (canQuickAdvance && nextSubStage) {
    rowBadgeLabel = `Pronto → Et. ${nextSubStage.numero}`;
    rowBadgeTone = 'ready';
  } else {
    rowBadgeLabel = `${docsPct}% docs · Em curso`;
    rowBadgeTone = 'ready';
  }

  return {
    currentMacro,
    nextMacro,
    currentSubStageName,
    nextSubStage,
    macroSubStages,
    gates,
    completedGatesCount,
    readinessPct,
    docsPct,
    pendingDocsCount,
    pendingApostillesCount,
    overdueDeadlinesCount,
    openTasksCount,
    unreadChatCount,
    hasSignedContract,
    portalReleased,
    hasProtocol,
    protocolBlockedReasons,
    nextAction,
    rowBadgeLabel,
    rowBadgeTone,
    canQuickAdvance,
  };
}

export function buildCaseWhatsAppSummary(input: {
  caseItem: Case;
  clientName: string;
  brandName: string;
  playbook: CaseProcessPlaybookState;
}): string {
  const { caseItem, clientName, brandName, playbook } = input;
  const firstName = (clientName || 'Cliente').trim().split(/\s+/)[0];
  const lines = [
    `Olá, ${firstName}! Segue a atualização do seu processo na ${brandName}:`,
    `• Processo: ${caseItem.titulo}`,
    `• Fase atual: ${playbook.currentMacro.ordem}. ${playbook.currentMacro.nome} (${playbook.currentSubStageName})`,
    `• Status SERMIG: ${caseItem.statusSermig}${caseItem.numeroPedidoSermig ? ` · Pedido ${caseItem.numeroPedidoSermig}` : ''}`,
    `• Documentação: ${playbook.docsPct}% concluída${playbook.pendingDocsCount > 0 ? ` (${playbook.pendingDocsCount} item(ns) pendente(s))` : ' (completa)'}`,
  ];

  if (playbook.nextAction.kind !== 'none') {
    lines.push(`• Próximo passo: ${playbook.nextAction.title}`);
  }

  lines.push('Qualquer dúvida, seguimos à disposição por aqui e no seu Portal do Cliente.');
  return lines.join('\n');
}
