import { PIPELINE_STAGES } from '../data/seeds';
import type { ConfigSubTab, LegacyPanelSection, PanelHubId } from './panelNavigation';

export type StaffSecondaryToolId =
  | 'presenca'
  | 'parceiros'
  | 'legal'
  | 'ferramentas'
  | 'apostila_apresentacoes'
  | 'simulador';

const SECONDARY_CONFIG_TABS: ReadonlySet<ConfigSubTab> = new Set([
  'presenca',
  'parceiros',
  'legal',
  'ferramentas',
  'apostila_apresentacoes',
]);

/**
 * Indica se a tela ativa na Área da Equipe pertence ao grupo recolhível "Mais ferramentas".
 * Permite abrir o grupo automaticamente quando o usuário navega via atalho, busca (Ctrl+K) ou link.
 */
export function isSecondaryStaffToolActive(
  activeHub: PanelHubId,
  configTab: ConfigSubTab,
): boolean {
  if (activeHub === 'simulador') return true;
  if (activeHub === 'config' && SECONDARY_CONFIG_TABS.has(configTab)) return true;
  return false;
}

/**
 * Soma indicadores pendentes dentro do grupo recolhível "Mais ferramentas"
 * para exibir um contador discreto quando o menu estiver recolhido.
 */
export function countSecondaryToolsAlerts(input: {
  onlinePortalCount?: number;
  pendingPartnersCount?: number;
  pendingLegalCount?: number;
}): number {
  return (
    Math.max(0, input.onlinePortalCount || 0) +
    Math.max(0, input.pendingPartnersCount || 0) +
    Math.max(0, input.pendingLegalCount || 0)
  );
}

export type DashboardSignalTone = 'critical' | 'warning' | 'positive' | 'info';

export interface DashboardSignalItem {
  id: string;
  label: string;
  detail: string;
  ctaLabel: string;
  tone: DashboardSignalTone;
  targetType: 'presence' | 'section' | 'workTab' | 'case';
  targetSection?: LegacyPanelSection;
  targetWorkTab?: 'hoje' | 'documentos' | 'chat' | 'relatorio';
  targetCaseId?: string;
}

/**
 * Consolida todos os avisos operacionais espalhados (clientes online, assinaturas, base legal,
 * casos prontos para protocolo, casos parados e parceiros) em uma única lista priorizada,
 * eliminando múltiplos banners empilhados no topo do Painel da Equipe.
 */
export function buildConsolidatedDashboardSignals(input: {
  isAssistente: boolean;
  onlineInClientPortalCount: number;
  onlineNowCount: number;
  pendingSignaturesCount: number;
  legalPendingCount: number;
  readyToFileCount: number;
  firstReadyCaseId?: string;
  stalledCasesCount: number;
  firstStalledCaseId?: string;
  unreadChatCount: number;
  pendingPartnerProposalsCount: number;
  newLeadsCount: number;
}): DashboardSignalItem[] {
  const signals: DashboardSignalItem[] = [];

  if (!input.isAssistente && input.onlineInClientPortalCount > 0) {
    signals.push({
      id: 'portal_online',
      label: `${input.onlineInClientPortalCount} cliente(s) no Portal agora`,
      detail: 'Acompanhe em tempo real qual aba o cliente está acessando.',
      ctaLabel: 'Ver online',
      tone: 'positive',
      targetType: 'presence',
    });
  }

  if (input.unreadChatCount > 0) {
    signals.push({
      id: 'unread_chat',
      label: `${input.unreadChatCount} dúvida(s) no chat do Portal`,
      detail: 'Clientes aguardando resposta da equipe.',
      ctaLabel: 'Responder',
      tone: 'warning',
      targetType: 'workTab',
      targetWorkTab: 'chat',
    });
  }

  if (!input.isAssistente && input.pendingSignaturesCount > 0) {
    signals.push({
      id: 'pending_signatures',
      label: `${input.pendingSignaturesCount} contrato(s) aguardando assinatura`,
      detail: 'Monitore o envio e a assinatura eletrônica no módulo comercial.',
      ctaLabel: 'Assinaturas',
      tone: 'info',
      targetType: 'section',
      targetSection: 'assinaturas',
    });
  }

  if (input.readyToFileCount > 0 && input.firstReadyCaseId) {
    signals.push({
      id: 'ready_to_file',
      label: `${input.readyToFileCount} caso(s) prontos para protocolo (≥90%)`,
      detail: 'Documentação quase ou totalmente aprovada para protocolo SERMIG.',
      ctaLabel: 'Abrir caso',
      tone: 'positive',
      targetType: 'case',
      targetCaseId: input.firstReadyCaseId,
    });
  }

  if (input.stalledCasesCount > 0 && input.firstStalledCaseId) {
    signals.push({
      id: 'stalled_cases',
      label: `${input.stalledCasesCount} processo(s) sem movimento (+14d)`,
      detail: 'Verifique pendências para manter o SLA da consultoria.',
      ctaLabel: 'Revisar',
      tone: 'warning',
      targetType: 'case',
      targetCaseId: input.firstStalledCaseId,
    });
  }

  if (!input.isAssistente && input.legalPendingCount > 0) {
    signals.push({
      id: 'legal_pending',
      label: `${input.legalPendingCount} norma(s) SERMIG para revisar`,
      detail: 'Confira vigência e atualizações na Base Legal.',
      ctaLabel: 'Base Legal',
      tone: 'warning',
      targetType: 'section',
      targetSection: 'legal',
    });
  }

  if (!input.isAssistente && input.pendingPartnerProposalsCount > 0) {
    signals.push({
      id: 'partner_proposals',
      label: `${input.pendingPartnerProposalsCount} proposta(s) de parceiros B2B`,
      detail: 'Novas empresas interessadas na rede credenciada.',
      ctaLabel: 'Avaliar',
      tone: 'info',
      targetType: 'section',
      targetSection: 'parceiros',
    });
  }

  if (input.newLeadsCount > 0) {
    signals.push({
      id: 'new_leads',
      label: `${input.newLeadsCount} novo(s) diagnóstico(s) sem 1º contato`,
      detail: 'Leads recentes aguardando atendimento comercial.',
      ctaLabel: 'Ver leads',
      tone: 'info',
      targetType: 'section',
      targetSection: 'leads',
    });
  }

  return signals;
}

export interface ClientPortalSimpleSummary {
  stepLabel: string;
  readinessPct: number;
  headlineStatus: string;
  isAllClear: boolean;
  pendingCount: number;
}

/**
 * Resume o estado do processo para a Área do Cliente em linguagem humana, direta e sem jargões.
 */
export function buildClientPortalSimpleSummary(input: {
  pipelineStage: number;
  pipelineTotal: number;
  statusSermig?: string;
  readinessPct: number;
  faltantesObrigatorios: number;
  pendingActionsCount: number;
  isOrientativa: boolean;
}): ClientPortalSimpleSummary {
  const safeTotal = Math.max(1, input.pipelineTotal || PIPELINE_STAGES.length);
  const safeStage = Math.min(safeTotal, Math.max(1, input.pipelineStage || 1));
  const clampedPct = Math.min(100, Math.max(0, Math.round(input.readinessPct || 0)));

  const statusText = input.statusSermig?.trim() || 'Em preparo';
  const stepLabel = `Etapa ${safeStage} de ${safeTotal} · ${statusText}`;

  let headlineStatus: string;
  if (input.faltantesObrigatorios > 0) {
    headlineStatus = `Faltam ${input.faltantesObrigatorios} documento(s) obrigatório(s) para avançar.`;
  } else if (clampedPct === 0) {
    headlineStatus = 'Nossa equipe está preparando a lista inicial de documentos do seu visto.';
  } else if (input.isOrientativa) {
    headlineStatus = 'Documentos obrigatórios conferidos — pronto para seu protocolo no SERMIG.';
  } else {
    headlineStatus = 'Todos os documentos obrigatórios estão em dia.';
  }

  return {
    stepLabel,
    readinessPct: clampedPct,
    headlineStatus,
    isAllClear: input.pendingActionsCount === 0,
    pendingCount: Math.max(0, input.pendingActionsCount),
  };
}

export type ClientWorkflowStepId =
  | 'cadastro_contrato'
  | 'documentos_sermig'
  | 'revisao_protocolo'
  | 'visto_chegada';

export type ClientWorkflowStepStatus = 'done' | 'current' | 'upcoming';

export interface ClientWorkflowStepItem {
  id: ClientWorkflowStepId;
  stepNumber: number;
  title: string;
  shortStatus: string;
  ctaLabel: string;
  status: ClientWorkflowStepStatus;
  targetTab: 'processo' | 'documentos' | 'dados';
  targetDocsSection?: 'checklist' | 'oficiais';
  targetOverviewSection?: 'jornada' | 'chegada90';
}

export interface ClientWorkflowChecklist {
  steps: ClientWorkflowStepItem[];
  currentStep: ClientWorkflowStepItem;
  completedCount: number;
  totalSteps: number;
}

/**
 * Organiza toda a experiência do Portal do Cliente em 4 passos simples e claros:
 * 1. Cadastro & Contrato → 2. Documentos SERMIG → 3. Revisão & Protocolo → 4. Visto & Chegada.
 */
export function buildClientWorkflowChecklist(input: {
  basicProfileCompletenessPct: number;
  needsLgpdAccept: boolean;
  unsignedDocsCount: number;
  mandatoryDocsCount: number;
  approvedDocsCount: number;
  faltantesObrigatorios: number;
  reprovedDocsCount: number;
  pipelineStage: number;
  statusSermig?: string;
}): ClientWorkflowChecklist {
  const step1Done =
    input.basicProfileCompletenessPct >= 80 &&
    !input.needsLgpdAccept &&
    input.unsignedDocsCount === 0;

  const sermigNormalized = (input.statusSermig || '').toLowerCase();
  const isApprovedOrFinal =
    input.pipelineStage >= 9 ||
    sermigNormalized.includes('aprov') ||
    sermigNormalized.includes('estampado') ||
    sermigNormalized.includes('conclu');

  const isSubmittedOrBeyond =
    isApprovedOrFinal ||
    input.pipelineStage >= 7 ||
    sermigNormalized.includes('trâmite') ||
    sermigNormalized.includes('tramite') ||
    sermigNormalized.includes('protocol');

  const step2Done =
    input.mandatoryDocsCount > 0
      ? input.faltantesObrigatorios === 0 && input.reprovedDocsCount === 0
      : isSubmittedOrBeyond;

  const step3Done = isSubmittedOrBeyond;

  const step4Done = input.pipelineStage >= 12 || sermigNormalized.includes('conclu');

  const step1Status = step1Done
    ? 'Cadastro e contrato em dia'
    : input.unsignedDocsCount > 0
      ? `${input.unsignedDocsCount} contrato(s) p/ assinar`
      : input.needsLgpdAccept
        ? 'Confirmar aceite LGPD'
        : `Cadastro em ${Math.round(input.basicProfileCompletenessPct)}%`;

  const step2Status = step2Done
    ? input.mandatoryDocsCount > 0
      ? `${input.approvedDocsCount}/${input.mandatoryDocsCount} conferidos`
      : 'Documentação enviada'
    : input.reprovedDocsCount > 0
      ? `${input.reprovedDocsCount} doc(s) p/ reenviar`
      : input.faltantesObrigatorios > 0
        ? `Faltam ${input.faltantesObrigatorios} obrigatório(s)`
        : input.mandatoryDocsCount === 0
          ? 'Aguardando lista da equipe'
          : 'Enviar checklist SERMIG';

  const step3Status = step3Done
    ? input.statusSermig?.trim() || 'Protocolado no SERMIG'
    : step2Done
      ? 'Equipe conferindo p/ protocolo'
      : 'Aguardando seus documentos';

  const step4Status = step4Done
    ? 'Visto concluído e guia ativo'
    : isApprovedOrFinal
      ? 'Visto aprovado · Primeiros 90 dias'
      : 'Guia de chegada ao Chile';

  const raw: Array<Omit<ClientWorkflowStepItem, 'status'> & { done: boolean }> = [
    {
      id: 'cadastro_contrato',
      stepNumber: 1,
      title: 'Cadastro & Contrato',
      shortStatus: step1Status,
      ctaLabel: input.unsignedDocsCount > 0 ? 'Assinar contrato' : 'Meus dados',
      targetTab: input.unsignedDocsCount > 0 ? 'documentos' : 'dados',
      targetDocsSection: input.unsignedDocsCount > 0 ? 'oficiais' : undefined,
      done: step1Done,
    },
    {
      id: 'documentos_sermig',
      stepNumber: 2,
      title: 'Documentos SERMIG',
      shortStatus: step2Status,
      ctaLabel: step2Done ? 'Ver documentos' : 'Enviar documentos',
      targetTab: 'documentos',
      targetDocsSection: 'checklist',
      done: step2Done,
    },
    {
      id: 'revisao_protocolo',
      stepNumber: 3,
      title: 'Revisão & Protocolo',
      shortStatus: step3Status,
      ctaLabel: 'Ver linha do tempo',
      targetTab: 'processo',
      targetOverviewSection: 'jornada',
      done: step3Done,
    },
    {
      id: 'visto_chegada',
      stepNumber: 4,
      title: 'Visto & Chegada',
      shortStatus: step4Status,
      ctaLabel: 'Primeiros 90 dias',
      targetTab: 'processo',
      targetOverviewSection: 'chegada90',
      done: step4Done,
    },
  ];

  let assignedCurrent = false;
  const steps: ClientWorkflowStepItem[] = raw.map(({ done, ...rest }) => {
    if (done) return { ...rest, status: 'done' };
    if (!assignedCurrent) {
      assignedCurrent = true;
      return { ...rest, status: 'current' };
    }
    return { ...rest, status: 'upcoming' };
  });

  const completedCount = steps.filter((s) => s.status === 'done').length;
  const currentStep = steps.find((s) => s.status === 'current') || steps[steps.length - 1];

  return {
    steps,
    currentStep,
    completedCount,
    totalSteps: steps.length,
  };
}

export interface TeamDailyFocusItem {
  id: string;
  priority: 'critica' | 'alta' | 'normal';
  category: 'urgencia' | 'chat' | 'documento' | 'lead' | 'contrato';
  title: string;
  detail: string;
  ctaLabel: string;
  targetType: 'workTab' | 'section' | 'case';
  targetWorkTab?: 'hoje' | 'documentos' | 'chat';
  targetSection?: LegacyPanelSection;
  targetCaseId?: string;
}

/**
 * Unifica os avisos concorrentes do Painel da Equipe em até 4 prioridades claras e sem duplicação,
 * substituindo múltiplos banners empilhados por um único ponto de foco diário.
 */
export function buildTeamDailyFocusItems(input: {
  isAssistente: boolean;
  criticalUrgenciesCount: number;
  orphanedClosedLeadsCount?: number;
  unreadChatCount: number;
  docsToReviewCount: number;
  slaBreachedLeadsCount: number;
  newLeadsCount: number;
  pendingSignaturesCount: number;
  readyToFileCount: number;
  firstReadyCaseId?: string;
}): TeamDailyFocusItem[] {
  const items: TeamDailyFocusItem[] = [];

  if (input.criticalUrgenciesCount > 0) {
    items.push({
      id: 'focus_critical_urgencies',
      priority: 'critica',
      category: 'urgencia',
      title: `${input.criticalUrgenciesCount} urgência(s) crítica(s) de prazo`,
      detail: 'Prazos legais SERMIG ou documentos vencendo nos próximos dias.',
      ctaLabel: 'Ver urgências',
      targetType: 'workTab',
      targetWorkTab: 'hoje',
    });
  }

  if (!input.isAssistente && (input.orphanedClosedLeadsCount || 0) > 0) {
    items.push({
      id: 'focus_orphaned_leads',
      priority: 'alta',
      category: 'lead',
      title: `${input.orphanedClosedLeadsCount} lead(s) fechado(s) sem ficha de cliente`,
      detail: 'Converta em Cliente e Processo para liberar o Portal e o checklist.',
      ctaLabel: 'Regularizar',
      targetType: 'section',
      targetSection: 'leads',
    });
  }

  if (input.unreadChatCount > 0) {
    items.push({
      id: 'focus_unread_chat',
      priority: 'alta',
      category: 'chat',
      title: `${input.unreadChatCount} dúvida(s) aguardando no Portal`,
      detail: 'Clientes enviaram mensagens e aguardam retorno da equipe.',
      ctaLabel: 'Responder',
      targetType: 'workTab',
      targetWorkTab: 'chat',
    });
  }

  if (input.docsToReviewCount > 0) {
    items.push({
      id: 'focus_docs_review',
      priority: 'alta',
      category: 'documento',
      title: `${input.docsToReviewCount} documento(s) enviado(s) para conferir`,
      detail: 'Aprove ou solicite ajuste para destravar o dossiê SERMIG.',
      ctaLabel: 'Conferir docs',
      targetType: 'workTab',
      targetWorkTab: 'documentos',
    });
  }

  if (input.slaBreachedLeadsCount > 0 || input.newLeadsCount > 0) {
    const count = input.slaBreachedLeadsCount > 0 ? input.slaBreachedLeadsCount : input.newLeadsCount;
    items.push({
      id: 'focus_leads',
      priority: input.slaBreachedLeadsCount > 0 ? 'alta' : 'normal',
      category: 'lead',
      title:
        input.slaBreachedLeadsCount > 0
          ? `${count} lead(s) acima do SLA de 2h`
          : `${count} novo(s) lead(s) para 1º contato`,
      detail: 'Realize a triagem comercial e avance para proposta.',
      ctaLabel: 'Abrir Leads',
      targetType: 'section',
      targetSection: 'leads',
    });
  }

  if (!input.isAssistente && input.pendingSignaturesCount > 0) {
    items.push({
      id: 'focus_signatures',
      priority: 'normal',
      category: 'contrato',
      title: `${input.pendingSignaturesCount} contrato(s) aguardando assinatura`,
      detail: 'Acompanhe os contratos enviados para formalização.',
      ctaLabel: 'Ver contratos',
      targetType: 'section',
      targetSection: 'assinaturas',
    });
  } else if (input.readyToFileCount > 0 && input.firstReadyCaseId) {
    items.push({
      id: 'focus_ready_to_file',
      priority: 'normal',
      category: 'documento',
      title: `${input.readyToFileCount} caso(s) pronto(s) para protocolo`,
      detail: 'Documentação com ≥90% de prontidão para envio ao SERMIG.',
      ctaLabel: 'Abrir processo',
      targetType: 'case',
      targetCaseId: input.firstReadyCaseId,
    });
  }

  return items.slice(0, 4);
}

