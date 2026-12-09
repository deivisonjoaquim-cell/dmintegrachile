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
  const safeTotal = Math.max(1, input.pipelineTotal || 8);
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
