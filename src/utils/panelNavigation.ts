import type {
  Appointment,
  Case,
  CaseDocument,
  Client,
  CommunicationLog,
  Deadline,
  FinancialRecord,
  Lead,
  Task,
  UserRole,
} from '../types/domain';
import { calcularUrgencias } from './caseMetrics';
import { countUnreadChatForStaff } from './documentChat';
import { toIsoDate } from './formatters';

/**
 * Arquitetura orientada ao fluxo real da consultoria D&M Integra Chile:
 * Visão Geral (Hoje + Funil Kanban) · Fluxo Operacional Cadenciado (Etapas 1 → 6) · Base & Sistema.
 */
export type PanelHubId = 'hoje' | 'funil' | 'leads' | 'processos' | 'agenda' | 'financeiro' | 'simulador' | 'config';

export type ProcessosSubTab = 'casos' | 'clientes' | 'checklist' | 'dossies';
export type DocumentacaoSubTab = 'checklist' | 'dossies';
export type FinanceiroSubTab = 'financeiro' | 'contratos' | 'assinaturas';
export type ConfigSubTab =
  | 'presenca'
  | 'ferramentas'
  | 'apostila_apresentacoes'
  | 'legal'
  | 'parceiros'
  | 'prospeccao_b2b'
  | 'admin_lembretes'
  | 'admin_site'
  | 'admin_regras'
  | 'admin_gov';

export type LegacyPanelSection =
  | 'dashboard'
  | 'hoje'
  | 'funil'
  | 'presenca'
  | 'agenda'
  | 'leads'
  | 'clientes'
  | 'casos'
  | 'checklist'
  | 'documentos'
  | 'assinaturas'
  | 'contratos'
  | 'financeiro'
  | 'parceiros'
  | 'prospeccao_b2b'
  | 'legal'
  | 'ferramentas'
  | 'apostila_apresentacoes'
  | 'simulador'
  | 'admin_lembretes'
  | 'admin_site'
  | 'admin_regras'
  | 'admin_gov';

export interface PanelHubDefinition {
  id: PanelHubId;
  label: string;
  shortLabel: string;
  description: string;
  roles: UserRole[];
}

export interface PanelSubTabDefinition<T extends string> {
  id: T;
  label: string;
  description: string;
  roles: UserRole[];
}

/**
 * Etapas canônicas do Fluxo Operacional da Consultoria (em ordem cronológica real):
 * 1. Triagem & Leads (Diagnóstico)
 * 2. Comercial & Contratos (Orçamentos, Contratos A4, Assinaturas e Caixa)
 * 3. Clientes & Portal (Cadastro CRM, Dependentes e Liberação do Portal)
 * 4. Documentação & Dossiê (Checklist por Visto, Validades 60d e Pacote PDF)
 * 5. Processos & SERMIG (Ficha do Caso, Parecer IA, Protocolo, Estampado e RUT)
 * 6. Prazos & Agenda (SLA Legal SERMIG, Tarefas Diárias e Reuniões)
 */
export type OperationalStageId =
  | 'etapa_1_leads'
  | 'etapa_2_comercial'
  | 'etapa_3_clientes'
  | 'etapa_4_documentos'
  | 'etapa_5_processos'
  | 'etapa_6_prazos';

export interface OperationalWorkflowStage {
  id: OperationalStageId;
  stepNumber: number;
  label: string;
  shortLabel: string;
  phaseLabel: string;
  objective: string;
  handoffCriteria: string;
  description: string;
  hub: PanelHubId;
  processosTab?: ProcessosSubTab;
  financeiroTab?: FinanceiroSubTab;
  roles: UserRole[];
}

/**
 * Fluxo Operacional Sequencial do Painel da Equipe (Etapas 1 a 6):
 * Ordena todas as telas operacionais exatamente na cadência real de trabalho da consultoria:
 * Captação → Fechamento Comercial → Onboarding & Portal → Documentação & Dossiê → Protocolo SERMIG → Prazos & Pós-Protocolo.
 */
export const OPERATIONAL_WORKFLOW_STAGES: OperationalWorkflowStage[] = [
  {
    id: 'etapa_1_leads',
    stepNumber: 1,
    label: 'Triagem & Leads',
    shortLabel: 'Leads',
    phaseLabel: 'Captação & Diagnóstico',
    objective: 'Qualificar diagnósticos recebidos, validar enquadramento migratório e conduzir o primeiro contato.',
    handoffCriteria: 'Lead qualificado pronto para envio de orçamento oficial e formalização.',
    description: 'Diagnósticos recebidos, qualificação comercial e primeiro contato',
    hub: 'leads',
    roles: ['admin', 'consultor', 'assistente'],
  },
  {
    id: 'etapa_2_comercial',
    stepNumber: 2,
    label: 'Comercial & Contratos',
    shortLabel: 'Comercial',
    phaseLabel: 'Proposta, Contrato & Caixa',
    objective: 'Enviar orçamento estruturado, gerar contrato A4, monitorar assinatura digital e confirmar honorários.',
    handoffCriteria: 'Proposta aprovada, contrato assinado e entrada financeira confirmada.',
    description: 'Orçamentos comerciais, contratos oficiais A4, status de assinaturas e caixa',
    hub: 'financeiro',
    financeiroTab: 'financeiro',
    roles: ['admin', 'consultor'],
  },
  {
    id: 'etapa_3_clientes',
    stepNumber: 3,
    label: 'Clientes & Portal',
    shortLabel: 'Clientes',
    phaseLabel: 'Onboarding & Acesso',
    objective: 'Completar ficha CRM do titular e dependentes, definir modalidade e liberar o Portal do Cliente.',
    handoffCriteria: 'Cadastro completo, dependentes vinculados e acesso ao Portal liberado.',
    description: 'Cadastro CRM, dependentes, modalidade contratada e liberação do Portal do Cliente',
    hub: 'processos',
    processosTab: 'clientes',
    roles: ['admin', 'consultor', 'assistente'],
  },
  {
    id: 'etapa_4_documentos',
    stepNumber: 4,
    label: 'Documentação & Dossiê',
    shortLabel: 'Documentos',
    phaseLabel: 'Conferência & Montagem PDF',
    objective: 'Conferir checklist por visto, controlar validades de 60 dias, apostila/tradução e consolidar o dossiê PDF.',
    handoffCriteria: 'Termômetro documental pronto para protocolo e pacote PDF conferido.',
    description: 'Checklist por visto, conferência documental, validades de 60 dias e dossiês PDF SERMIG',
    hub: 'processos',
    processosTab: 'checklist',
    roles: ['admin', 'consultor', 'assistente'],
  },
  {
    id: 'etapa_5_processos',
    stepNumber: 5,
    label: 'Processos & SERMIG',
    shortLabel: 'Processos',
    phaseLabel: 'Protocolo & Trâmite',
    objective: 'Emitir parecer técnico com IA, protocolar no SERMIG, responder requerimentos e acompanhar até Estampado e RUT.',
    handoffCriteria: 'Protocolo registrado no SERMIG com prazos legais ativos na agenda.',
    description: 'Ficha do processo, parecer técnico com IA, protocolo SERMIG, Estampado e Cédula/RUT',
    hub: 'processos',
    processosTab: 'casos',
    roles: ['admin', 'consultor', 'assistente'],
  },
  {
    id: 'etapa_6_prazos',
    stepNumber: 6,
    label: 'Prazos & Agenda',
    shortLabel: 'Prazos',
    phaseLabel: 'SLA Legal & Reuniões',
    objective: 'Controlar prazos críticos (entrada 90d, prorrogação, >180d), reuniões com clientes e tarefas diárias.',
    handoffCriteria: 'Prazos legais cumpridos e acompanhamento contínuo até o encerramento do processo.',
    description: 'Prazos legais SERMIG, tarefas diárias da equipe e agenda de reuniões',
    hub: 'agenda',
    roles: ['admin', 'consultor', 'assistente'],
  },
];

export const PANEL_HUBS: PanelHubDefinition[] = [
  {
    id: 'hoje',
    label: 'Hoje',
    shortLabel: 'Hoje',
    description: 'Central diária com prioridades, cadência das 6 etapas, urgências e conferência rápida',
    roles: ['admin', 'consultor', 'assistente'],
  },
  {
    id: 'funil',
    label: 'Funil Kanban',
    shortLabel: 'Funil',
    description: 'Quadro visual em 5 marcos (Diagnóstico até Finalização) com progresso de cada cliente',
    roles: ['admin', 'consultor', 'assistente'],
  },
  {
    id: 'leads',
    label: 'Triagem & Leads',
    shortLabel: 'Leads',
    description: 'Etapa 1 — Diagnósticos recebidos, qualificação comercial e primeiro contato',
    roles: ['admin', 'consultor', 'assistente'],
  },
  {
    id: 'financeiro',
    label: 'Comercial & Contratos',
    shortLabel: 'Comercial',
    description: 'Etapa 2 — Orçamentos, contratos oficiais A4, assinaturas e controle financeiro',
    roles: ['admin', 'consultor'],
  },
  {
    id: 'processos',
    label: 'Operação & Processos',
    shortLabel: 'Processos',
    description: 'Etapas 3 a 5 — Clientes & Portal, Documentação & Dossiê e Processos SERMIG',
    roles: ['admin', 'consultor', 'assistente'],
  },
  {
    id: 'agenda',
    label: 'Prazos & Agenda',
    shortLabel: 'Agenda',
    description: 'Etapa 6 — Prazos legais SERMIG, tarefas diárias e reuniões',
    roles: ['admin', 'consultor', 'assistente'],
  },
  {
    id: 'simulador',
    label: 'Simulador SERMIG',
    shortLabel: 'Simulador',
    description: 'Simulador fiel do Portal de Entrada SERMIG (tramites.extranjeria.gob.cl) e liberação por cliente',
    roles: ['admin', 'consultor', 'assistente'],
  },
  {
    id: 'config',
    label: 'Recursos & Config.',
    shortLabel: 'Config.',
    description: 'Calculadoras, base legal, parceiros e administração do sistema',
    roles: ['admin', 'consultor', 'assistente'],
  },
];

export const PROCESSOS_SUBTABS: PanelSubTabDefinition<ProcessosSubTab>[] = [
  {
    id: 'clientes',
    label: 'Clientes & Portal',
    description: 'Cadastro CRM, dependentes e liberação do Portal do Cliente',
    roles: ['admin', 'consultor', 'assistente'],
  },
  {
    id: 'checklist',
    label: 'Checklist por Visto',
    description: 'Conferência documental e validades de 60 dias por categoria migratória',
    roles: ['admin', 'consultor', 'assistente'],
  },
  {
    id: 'dossies',
    label: 'Dossiês & PDFs',
    description: 'Exportação consolidada e pacotes PDF prontos para protocolo SERMIG',
    roles: ['admin', 'consultor', 'assistente'],
  },
  {
    id: 'casos',
    label: 'Processos & SERMIG',
    description: 'Gestão de processos ativos, parecer técnico IA e protocolo SERMIG',
    roles: ['admin', 'consultor', 'assistente'],
  },
];

export const DOCUMENTACAO_SUBTABS: PanelSubTabDefinition<DocumentacaoSubTab>[] = [
  {
    id: 'checklist',
    label: 'Checklist por Visto',
    description: 'Conferência documental, validades de 60 dias, apostila e tradução',
    roles: ['admin', 'consultor', 'assistente'],
  },
  {
    id: 'dossies',
    label: 'Dossiês & PDFs',
    description: 'Montagem e exportação consolidada de pacotes PDF para protocolo SERMIG',
    roles: ['admin', 'consultor', 'assistente'],
  },
];

/**
 * Ordem cronológica comercial correta:
 * 1. Orçamentos & Caixa → 2. Contratos & Recibos → 3. Status de Assinaturas
 */
export const FINANCEIRO_SUBTABS: PanelSubTabDefinition<FinanceiroSubTab>[] = [
  {
    id: 'financeiro',
    label: 'Orçamentos & Caixa',
    description: 'Propostas comerciais, parcelas, recebimentos e inadimplência',
    roles: ['admin', 'consultor'],
  },
  {
    id: 'contratos',
    label: 'Contratos & Recibos',
    description: 'Emissão de contratos oficiais A4, procurações e recibos',
    roles: ['admin', 'consultor'],
  },
  {
    id: 'assinaturas',
    label: 'Status de Assinaturas',
    description: 'Monitoramento de contratos enviados, pendentes e assinados pelo cliente',
    roles: ['admin', 'consultor'],
  },
];

export const CONFIG_SUBTABS: PanelSubTabDefinition<ConfigSubTab>[] = [
  {
    id: 'presenca',
    label: 'Acessos & Online',
    description: 'Usuários cadastrados, quem está online agora e quem está usando o Portal do Cliente',
    roles: ['admin', 'consultor'],
  },
  {
    id: 'ferramentas',
    label: 'Calculadoras',
    description: 'Prazos SERMIG, câmbio BRL/CLP e simulador de custos',
    roles: ['admin', 'consultor', 'assistente'],
  },
  {
    id: 'apostila_apresentacoes',
    label: 'Manual de Uso & Apresentações',
    description: 'Manual completo do painel, FAQ operacional e apresentações PDF para clientes e parceiros B2B',
    roles: ['admin', 'consultor', 'assistente'],
  },
  {
    id: 'legal',
    label: 'Base Legal',
    description: 'Normas SERMIG/BCN, vistos e verificação de vigência',
    roles: ['admin', 'consultor'],
  },
  {
    id: 'parceiros',
    label: 'Parceiros',
    description: 'Rede de parceiros credenciados e propostas B2B recebidas',
    roles: ['admin', 'consultor'],
  },
  {
    id: 'prospeccao_b2b',
    label: 'Prospecção B2B',
    description: 'Busca de empresas verificadas no Chile, rascunhos em espanhol e disparo sequencial',
    roles: ['admin'],
  },
  {
    id: 'admin_lembretes',
    label: 'Lembretes & SMTP',
    description: 'Agendamento automático de e-mails de expiração via SMTP (.env)',
    roles: ['admin'],
  },
  {
    id: 'admin_site',
    label: 'Site & Marca',
    description: 'Identidade visual, logos, cores e textos públicos',
    roles: ['admin'],
  },
  {
    id: 'admin_regras',
    label: 'Regras Diagnóstico',
    description: 'Versões e parâmetros do motor de elegibilidade',
    roles: ['admin'],
  },
  {
    id: 'admin_gov',
    label: 'Equipe, Backups & Auditoria',
    description: 'Usuários, dados bancários, backups manuais e trilha de auditoria',
    roles: ['admin'],
  },
];

export function getVisiblePanelHubs(role?: UserRole): PanelHubDefinition[] {
  if (!role) return [];
  return PANEL_HUBS.filter((hub) => hub.roles.includes(role));
}

export function getVisibleProcessosSubTabs(role?: UserRole): PanelSubTabDefinition<ProcessosSubTab>[] {
  if (!role) return [];
  return PROCESSOS_SUBTABS.filter((tab) => tab.roles.includes(role));
}

export function getVisibleDocumentacaoSubTabs(role?: UserRole): PanelSubTabDefinition<DocumentacaoSubTab>[] {
  if (!role) return [];
  return DOCUMENTACAO_SUBTABS.filter((tab) => tab.roles.includes(role));
}

export function getVisibleFinanceiroSubTabs(role?: UserRole): PanelSubTabDefinition<FinanceiroSubTab>[] {
  if (!role) return [];
  return FINANCEIRO_SUBTABS.filter((tab) => tab.roles.includes(role));
}

export function getVisibleConfigSubTabs(role?: UserRole): PanelSubTabDefinition<ConfigSubTab>[] {
  if (!role) return [];
  return CONFIG_SUBTABS.filter((tab) => tab.roles.includes(role));
}

export function getVisibleWorkflowStages(role?: UserRole): OperationalWorkflowStage[] {
  if (!role) return [];
  return OPERATIONAL_WORKFLOW_STAGES.filter((stage) => stage.roles.includes(role));
}

export function resolveActiveWorkflowStage(
  activeHub: PanelHubId,
  processosTab: ProcessosSubTab,
): OperationalStageId | null {
  if (activeHub === 'leads') return 'etapa_1_leads';
  if (activeHub === 'financeiro') return 'etapa_2_comercial';
  if (activeHub === 'processos') {
    if (processosTab === 'clientes') return 'etapa_3_clientes';
    if (processosTab === 'casos') return 'etapa_5_processos';
    return 'etapa_4_documentos';
  }
  if (activeHub === 'agenda') return 'etapa_6_prazos';
  return null;
}

export interface ResolvedPanelRoute {
  hub: PanelHubId;
  processosTab?: ProcessosSubTab;
  financeiroTab?: FinanceiroSubTab;
  configTab?: ConfigSubTab;
}

/**
 * Converte qualquer seção legada (rotas antigas) na rota estruturada do painel,
 * respeitando estritamente o RBAC do papel autenticado.
 */
export function resolveLegacyPanelRoute(
  legacySection: LegacyPanelSection,
  role?: UserRole,
): ResolvedPanelRoute {
  const canCommercial = role === 'admin' || role === 'consultor';
  const isAdmin = role === 'admin';

  switch (legacySection) {
    case 'dashboard':
    case 'hoje':
      return { hub: 'hoje' };
    case 'funil':
      return { hub: 'funil' };
    case 'leads':
      return { hub: 'leads' };
    case 'agenda':
      return { hub: 'agenda' };
    case 'casos':
      return { hub: 'processos', processosTab: 'casos' };
    case 'clientes':
      return { hub: 'processos', processosTab: 'clientes' };
    case 'checklist':
      return { hub: 'processos', processosTab: 'checklist' };
    case 'documentos':
      return { hub: 'processos', processosTab: 'dossies' };
    case 'financeiro':
      return canCommercial
        ? { hub: 'financeiro', financeiroTab: 'financeiro' }
        : { hub: 'hoje' };
    case 'assinaturas':
      return canCommercial
        ? { hub: 'financeiro', financeiroTab: 'assinaturas' }
        : { hub: 'hoje' };
    case 'contratos':
      return canCommercial
        ? { hub: 'financeiro', financeiroTab: 'contratos' }
        : { hub: 'hoje' };
    case 'presenca':
      return canCommercial
        ? { hub: 'config', configTab: 'presenca' }
        : { hub: 'hoje' };
    case 'simulador':
      return { hub: 'simulador' };
    case 'ferramentas':
      return { hub: 'config', configTab: 'ferramentas' };
    case 'apostila_apresentacoes':
      return { hub: 'config', configTab: 'apostila_apresentacoes' };
    case 'legal':
      return canCommercial
        ? { hub: 'config', configTab: 'legal' }
        : { hub: 'config', configTab: 'ferramentas' };
    case 'parceiros':
      return canCommercial
        ? { hub: 'config', configTab: 'parceiros' }
        : { hub: 'config', configTab: 'ferramentas' };
    case 'prospeccao_b2b':
      return isAdmin
        ? { hub: 'config', configTab: 'prospeccao_b2b' }
        : { hub: 'config', configTab: 'ferramentas' };
    case 'admin_lembretes':
      return isAdmin
        ? { hub: 'config', configTab: 'admin_lembretes' }
        : { hub: 'config', configTab: 'ferramentas' };
    case 'admin_site':
      return isAdmin
        ? { hub: 'config', configTab: 'admin_site' }
        : { hub: 'config', configTab: 'ferramentas' };
    case 'admin_regras':
      return isAdmin
        ? { hub: 'config', configTab: 'admin_regras' }
        : { hub: 'config', configTab: 'ferramentas' };
    case 'admin_gov':
      return isAdmin
        ? { hub: 'config', configTab: 'admin_gov' }
        : { hub: 'config', configTab: 'ferramentas' };
    default:
      return { hub: 'hoje' };
  }
}

export interface DailyPrioritySummary {
  criticalUrgenciesCount: number;
  totalUrgenciesCount: number;
  openTasksCount: number;
  docsToReviewCount: number;
  appointmentsTodayCount: number;
  newLeadsCount: number;
  unreadChatsCount: number;
  recommendedAction: {
    label: string;
    detail: string;
    target: LegacyPanelSection;
    tone: 'critical' | 'warning' | 'normal';
  };
}

/**
 * Resume o foco imediato do dia para a equipe saber exatamente por onde começar em segundos.
 */
export function computeDailyPrioritySummary(input: {
  role: UserRole;
  leads: Lead[];
  clients: Client[];
  cases: Case[];
  docs: CaseDocument[];
  deadlines: Deadline[];
  tasks: Task[];
  appointments: Appointment[];
  financialRecords: FinancialRecord[];
  communicationLogs: CommunicationLog[];
  todayIso?: string;
}): DailyPrioritySummary {
  const todayIso = input.todayIso || toIsoDate(new Date());
  const isAssistente = input.role === 'assistente';

  const urgencias = calcularUrgencias({
    cases: input.cases,
    clients: input.clients,
    docs: input.docs,
    deadlines: input.deadlines,
    financialRecords: isAssistente ? [] : input.financialRecords,
    role: input.role,
  });

  const criticalUrgenciesCount = urgencias.filter((u) => u.severidade === 'Critica').length;
  const openTasksCount = input.tasks.filter((t) => t.status !== 'Concluída').length;
  const docsToReviewCount = input.docs.filter(
    (d) => d.status === 'Enviado' || d.status === 'Em análise',
  ).length;
  const appointmentsTodayCount = input.appointments.filter(
    (a) => a.status !== 'Cancelado' && (a.dataHoraInicio || '').startsWith(todayIso),
  ).length;
  const newLeadsCount = input.leads.filter((l) => l.statusFunil === 'Novo').length;
  const unreadChatsCount = countUnreadChatForStaff(input.communicationLogs);

  let recommendedAction: DailyPrioritySummary['recommendedAction'];
  if (criticalUrgenciesCount > 0) {
    recommendedAction = {
      label: `Resolver ${criticalUrgenciesCount} urgência(s) crítica(s)`,
      detail: 'Existem prazos legais ou vencimentos críticos exigindo ação imediata.',
      target: 'hoje',
      tone: 'critical',
    };
  } else if (unreadChatsCount > 0) {
    recommendedAction = {
      label: `Responder ${unreadChatsCount} dúvida(s) no Portal`,
      detail: 'Clientes enviaram perguntas sobre documentos aguardando retorno.',
      target: 'hoje',
      tone: 'warning',
    };
  } else if (docsToReviewCount > 0) {
    recommendedAction = {
      label: `Conferir ${docsToReviewCount} documento(s) enviado(s)`,
      detail: 'Aprovar ou solicitar ajuste para destravar o protocolo SERMIG.',
      target: 'checklist',
      tone: 'warning',
    };
  } else if (newLeadsCount > 0) {
    recommendedAction = {
      label: `Atender ${newLeadsCount} novo(s) lead(s)`,
      detail: 'Solicitantes recém-chegados aguardando primeiro contato comercial.',
      target: 'leads',
      tone: 'normal',
    };
  } else if (openTasksCount > 0) {
    recommendedAction = {
      label: `Avançar nas ${openTasksCount} tarefa(s) em aberto`,
      detail: 'Operação em dia — acompanhe a lista priorizada na Agenda.',
      target: 'agenda',
      tone: 'normal',
    };
  } else {
    recommendedAction = {
      label: 'Operação em dia',
      detail: 'Nenhuma pendência crítica agora. Revise o funil de processos ativos.',
      target: 'casos',
      tone: 'normal',
    };
  }

  return {
    criticalUrgenciesCount,
    totalUrgenciesCount: urgencias.length,
    openTasksCount,
    docsToReviewCount,
    appointmentsTodayCount,
    newLeadsCount,
    unreadChatsCount,
    recommendedAction,
  };
}
