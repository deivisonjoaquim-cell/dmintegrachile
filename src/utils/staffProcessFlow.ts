import type { Case, CaseDocument, Client } from '../types/domain';
import { getMacroStageForCase } from './funnelModel';

export type CaseDetailTabId =
  | 'resumo'
  | 'dependentes'
  | 'documentos'
  | 'financeiro'
  | 'agenda'
  | 'comunicacao'
  | 'relocation'
  | 'historico';

export interface CaseDetailTabItem {
  id: CaseDetailTabId;
  label: string;
  badgeCount?: number;
  hidden?: boolean;
}

export interface PartitionedCaseTabs {
  primaryTabs: CaseDetailTabItem[];
  secondaryTabs: CaseDetailTabItem[];
  activeIsSecondary: boolean;
  activeSecondaryTab: CaseDetailTabItem | null;
}

const PRIMARY_TAB_ORDER: CaseDetailTabId[] = [
  'resumo',
  'documentos',
  'agenda',
  'comunicacao',
];

const SECONDARY_TAB_ORDER: CaseDetailTabId[] = [
  'dependentes',
  'financeiro',
  'relocation',
  'historico',
];

/**
 * Organizes the 8 case detail tabs into 4 daily operational tabs
 * (`Resumo`, `Documentos`, `Prazos`, `Comunicação`) and 4 secondary tabs
 * (`Dependentes`, `Financeiro`, `Pós-Chegada`, `Histórico`), preserving RBAC visibility.
 */
export function partitionCaseDetailTabs(
  tabs: CaseDetailTabItem[],
  activeTab: CaseDetailTabId,
): PartitionedCaseTabs {
  const visible = tabs.filter((t) => !t.hidden);
  const byId = new Map(visible.map((t) => [t.id, t]));

  const primaryTabs = PRIMARY_TAB_ORDER.map((id) => byId.get(id)).filter(
    (t): t is CaseDetailTabItem => Boolean(t),
  );
  const secondaryTabs = SECONDARY_TAB_ORDER.map((id) => byId.get(id)).filter(
    (t): t is CaseDetailTabItem => Boolean(t),
  );

  const activeSecondaryTab =
    secondaryTabs.find((t) => t.id === activeTab) ?? null;

  return {
    primaryTabs,
    secondaryTabs,
    activeIsSecondary: Boolean(activeSecondaryTab),
    activeSecondaryTab,
  };
}

export interface CaseListAdvancedFiltersInput {
  stageFilter: string;
  sermigFilter: string;
  priorityFilter: string;
  visaFilter: string;
}

/**
 * Counts active secondary filters in the Cases list toolbar
 * (macro-stage filters selected directly in the top 5-stage bar are excluded
 * when `excludeMacroStage` is true so the "Filtros" button reflects hidden dropdowns).
 */
export function countActiveCaseListFilters(
  input: CaseListAdvancedFiltersInput,
  excludeMacroStage = true,
): number {
  let count = 0;
  const isMacroStage = input.stageFilter.startsWith('macro:');
  if (input.stageFilter !== 'all' && !(excludeMacroStage && isMacroStage)) {
    count += 1;
  }
  if (input.sermigFilter !== 'all') count += 1;
  if (input.priorityFilter !== 'all') count += 1;
  if (input.visaFilter !== 'all') count += 1;
  return count;
}

export interface KanbanAdvancedFiltersInput {
  kindFilter: 'all' | 'cases' | 'leads' | 'attention';
  priorityFilter: string;
  assigneeFilter: string;
  currentUserId?: string;
  datePreset: string;
  sortBy: string;
}

/**
 * Counts how many advanced (collapsed) Kanban filters are currently active.
 * Quick-access toggles ("Todos", "Atenção", "Meus") are excluded from this badge count.
 */
export function countActiveKanbanAdvancedFilters(
  input: KanbanAdvancedFiltersInput,
): number {
  let count = 0;
  if (input.kindFilter === 'cases' || input.kindFilter === 'leads') count += 1;
  if (input.priorityFilter !== 'all') count += 1;
  const isOwnShortcut =
    Boolean(input.currentUserId) && input.assigneeFilter === input.currentUserId;
  if (input.assigneeFilter !== 'all' && !isOwnShortcut) count += 1;
  if (input.datePreset !== 'all') count += 1;
  if (input.sortBy !== 'urgency_date') count += 1;
  return count;
}

export interface DocumentReviewQueueItem {
  doc: CaseDocument;
  caseId: string;
  caseTitle: string;
  clientName: string;
  macroStageName: string;
  isUrgentStatus: boolean;
}

/**
 * Builds a prioritized cross-case review queue of uploaded documents waiting for
 * staff verification (`Enviado` or `Em análise`) across active (non-archived) cases.
 */
export function buildDocumentReviewQueue(
  cases: Case[],
  clients: Client[],
  docs: CaseDocument[],
): DocumentReviewQueueItem[] {
  const activeCaseMap = new Map(
    cases.filter((c) => !c.arquivado).map((c) => [c.id, c]),
  );
  const clientMap = new Map(clients.map((cl) => [cl.id, cl]));

  const items: DocumentReviewQueueItem[] = [];
  for (const doc of docs) {
    if (doc.status !== 'Enviado' && doc.status !== 'Em análise') continue;
    const c = activeCaseMap.get(doc.caseId);
    if (!c) continue;
    const cl = clientMap.get(c.clientId);
    const macro = getMacroStageForCase(c);
    items.push({
      doc,
      caseId: c.id,
      caseTitle: c.titulo,
      clientName: cl?.nomeCompleto || 'Cliente',
      macroStageName: macro.nome,
      isUrgentStatus: doc.status === 'Enviado',
    });
  }

  return items.sort((a, b) => {
    if (a.isUrgentStatus !== b.isUrgentStatus) {
      return a.isUrgentStatus ? -1 : 1;
    }
    const aDate = a.doc.updatedAt || '';
    const bDate = b.doc.updatedAt || '';
    return bDate.localeCompare(aDate);
  });
}

export interface DrawerSecondarySummaryInput {
  prioridade: string;
  consultorNome?: string;
  dates: Array<string | undefined>;
}

/**
 * Generates a concise single-line summary for collapsed secondary fields inside CaseQuickDrawer.
 */
export function summarizeQuickDrawerSecondaryState(
  input: DrawerSecondarySummaryInput,
): string {
  const parts: string[] = [];
  if (input.prioridade) {
    parts.push(`Prioridade ${input.prioridade}`);
  }
  if (input.consultorNome) {
    parts.push(input.consultorNome);
  }
  const filledDates = input.dates.filter((d) => Boolean(d && d.trim())).length;
  if (filledDates > 0) {
    parts.push(`${filledDates} data(s)`);
  }
  return parts.join(' · ') || 'Título, tipo, datas e observações';
}

/**
 * Returns WCAG AA compliant light & dark Tailwind text classes for document
 * readiness percentages (avoiding dark-navy hex values on dark surfaces).
 */
export function getDocsReadinessColorClass(pct: number): string {
  if (pct >= 90) return 'text-[#1E7E34] dark:text-emerald-400';
  if (pct >= 60) return 'text-[#0F3D91] dark:text-sky-400';
  if (pct >= 30) return 'text-amber-700 dark:text-amber-400';
  return 'text-[#C82333] dark:text-red-400';
}

