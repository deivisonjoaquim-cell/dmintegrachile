import type {
  ConfigSubTab,
  FinanceiroSubTab,
  PanelHubId,
  ProcessosSubTab,
} from './panelNavigation';
import type { UserRole } from '../types/domain';

export interface PanelRouteSnapshot {
  activeHub: PanelHubId;
  processosTab: ProcessosSubTab;
  financeiroTab: FinanceiroSubTab;
  configTab: ConfigSubTab;
}

export interface RecentCaseRecord {
  id: string;
  label: string;
  caseId: string;
}

export type CommandPaletteScope =
  | 'todos'
  | 'acoes'
  | 'processos'
  | 'clientes'
  | 'leads'
  | 'parceiros';

export interface PanelKeyboardShortcut {
  keys: string[];
  label: string;
  group: 'Busca & Ações' | 'Navegação Rápida';
}

const ROUTE_STORAGE_KEY = 'dm_painel_last_route_v1';
const RECENTS_STORAGE_KEY = 'dm_painel_recent_cases_v1';

const VALID_HUBS = new Set<PanelHubId>([
  'hoje',
  'funil',
  'leads',
  'processos',
  'agenda',
  'financeiro',
  'simulador',
  'config',
]);

const VALID_PROCESSOS_TABS = new Set<ProcessosSubTab>([
  'casos',
  'clientes',
  'checklist',
  'dossies',
]);

const VALID_FINANCEIRO_TABS = new Set<FinanceiroSubTab>([
  'financeiro',
  'contratos',
  'assinaturas',
]);

const VALID_CONFIG_TABS = new Set<ConfigSubTab>([
  'presenca',
  'ferramentas',
  'apostila_apresentacoes',
  'parceiros',
  'prospeccao_b2b',
  'legal',
  'admin_lembretes',
  'admin_site',
  'admin_regras',
  'admin_gov',
]);

export const DEFAULT_PANEL_ROUTE: PanelRouteSnapshot = {
  activeHub: 'hoje',
  processosTab: 'casos',
  financeiroTab: 'financeiro',
  configTab: 'ferramentas',
};

export const PANEL_KEYBOARD_SHORTCUTS: PanelKeyboardShortcut[] = [
  { keys: ['Ctrl', 'K'], label: 'Abrir paleta de comandos e busca global', group: 'Busca & Ações' },
  { keys: ['/'], label: 'Busca rápida no painel', group: 'Busca & Ações' },
  { keys: ['?'], label: 'Abrir ou fechar guia de atalhos', group: 'Busca & Ações' },
  { keys: ['Esc'], label: 'Fechar paleta, menus ou modais', group: 'Busca & Ações' },
  { keys: ['Alt', '1'], label: 'Ir para Hoje (Resumo Operacional)', group: 'Navegação Rápida' },
  { keys: ['Alt', '2'], label: 'Ir para Funil Kanban (5 Etapas)', group: 'Navegação Rápida' },
  { keys: ['Alt', '3'], label: 'Ir para Leads & Diagnósticos', group: 'Navegação Rápida' },
  { keys: ['Alt', '4'], label: 'Ir para Processos & Clientes', group: 'Navegação Rápida' },
  { keys: ['Alt', '5'], label: 'Ir para Agenda & Prazos', group: 'Navegação Rápida' },
  { keys: ['Alt', '6'], label: 'Ir para Financeiro & Contratos', group: 'Navegação Rápida' },
  { keys: ['Alt', '7'], label: 'Ir para Prospecção B2B Chile (Admin)', group: 'Navegação Rápida' },
  { keys: ['Alt', '8'], label: 'Ir para Configurações & Lembretes (Admin)', group: 'Navegação Rápida' },
];

export const COMMAND_PALETTE_SCOPES: Array<{
  id: CommandPaletteScope;
  label: string;
}> = [
  { id: 'todos', label: 'Todos' },
  { id: 'acoes', label: 'Ações & Navegação' },
  { id: 'processos', label: 'Processos' },
  { id: 'clientes', label: 'Clientes' },
  { id: 'leads', label: 'Leads' },
  { id: 'parceiros', label: 'Parceiros' },
];

export function sanitizePanelRouteForRole(
  snapshot: Partial<PanelRouteSnapshot> | null | undefined,
  role: UserRole | undefined,
): PanelRouteSnapshot {
  let activeHub: PanelHubId =
    snapshot?.activeHub && VALID_HUBS.has(snapshot.activeHub)
      ? snapshot.activeHub
      : DEFAULT_PANEL_ROUTE.activeHub;
  const processosTab: ProcessosSubTab =
    snapshot?.processosTab && VALID_PROCESSOS_TABS.has(snapshot.processosTab)
      ? snapshot.processosTab
      : DEFAULT_PANEL_ROUTE.processosTab;
  const financeiroTab: FinanceiroSubTab =
    snapshot?.financeiroTab && VALID_FINANCEIRO_TABS.has(snapshot.financeiroTab)
      ? snapshot.financeiroTab
      : DEFAULT_PANEL_ROUTE.financeiroTab;
  let configTab: ConfigSubTab =
    snapshot?.configTab && VALID_CONFIG_TABS.has(snapshot.configTab)
      ? snapshot.configTab
      : DEFAULT_PANEL_ROUTE.configTab;

  const isAdmin = role === 'admin';
  const canManageBusiness = role === 'admin' || role === 'consultor';

  if (activeHub === 'financeiro' && !canManageBusiness) {
    activeHub = 'hoje';
  }
  if (
    !isAdmin &&
    (configTab === 'prospeccao_b2b' || configTab.startsWith('admin_'))
  ) {
    configTab = 'ferramentas';
  }
  if (!canManageBusiness && (configTab === 'presenca' || configTab === 'parceiros' || configTab === 'legal')) {
    configTab = 'ferramentas';
  }

  return {
    activeHub,
    processosTab,
    financeiroTab,
    configTab,
  };
}

export function loadPanelRouteSnapshot(storage?: Storage): PanelRouteSnapshot {
  try {
    const target = storage ?? (typeof window !== 'undefined' ? window.sessionStorage : undefined);
    if (!target) return DEFAULT_PANEL_ROUTE;
    const raw = target.getItem(ROUTE_STORAGE_KEY);
    if (!raw) return DEFAULT_PANEL_ROUTE;
    const parsed = JSON.parse(raw) as Partial<PanelRouteSnapshot>;
    return {
      activeHub:
        parsed.activeHub && VALID_HUBS.has(parsed.activeHub)
          ? parsed.activeHub
          : DEFAULT_PANEL_ROUTE.activeHub,
      processosTab:
        parsed.processosTab && VALID_PROCESSOS_TABS.has(parsed.processosTab)
          ? parsed.processosTab
          : DEFAULT_PANEL_ROUTE.processosTab,
      financeiroTab:
        parsed.financeiroTab && VALID_FINANCEIRO_TABS.has(parsed.financeiroTab)
          ? parsed.financeiroTab
          : DEFAULT_PANEL_ROUTE.financeiroTab,
      configTab:
        parsed.configTab && VALID_CONFIG_TABS.has(parsed.configTab)
          ? parsed.configTab
          : DEFAULT_PANEL_ROUTE.configTab,
    };
  } catch {
    return DEFAULT_PANEL_ROUTE;
  }
}

export function savePanelRouteSnapshot(snapshot: PanelRouteSnapshot, storage?: Storage): void {
  try {
    const target = storage ?? (typeof window !== 'undefined' ? window.sessionStorage : undefined);
    if (!target) return;
    target.setItem(ROUTE_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore quota/private-mode storage errors
  }
}

export function loadRecentCases(storage?: Storage): RecentCaseRecord[] {
  try {
    const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!target) return [];
    const raw = target.getItem(RECENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is RecentCaseRecord =>
          Boolean(item) &&
          typeof item.id === 'string' &&
          typeof item.caseId === 'string' &&
          typeof item.label === 'string' &&
          item.caseId.trim().length > 0,
      )
      .slice(0, 6);
  } catch {
    return [];
  }
}

export function saveRecentCases(items: RecentCaseRecord[], storage?: Storage): void {
  try {
    const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!target) return;
    target.setItem(RECENTS_STORAGE_KEY, JSON.stringify(items.slice(0, 6)));
  } catch {
    // ignore storage errors
  }
}

export function pushRecentCase(
  current: RecentCaseRecord[],
  entry: RecentCaseRecord,
  limit = 5,
): RecentCaseRecord[] {
  const deduped = current.filter((item) => item.caseId !== entry.caseId);
  return [entry, ...deduped].slice(0, limit);
}

export function pruneDeletedRecentCases(
  current: RecentCaseRecord[],
  validCaseIds: Set<string>,
): RecentCaseRecord[] {
  const filtered = current.filter((item) => validCaseIds.has(item.caseId));
  return filtered.length === current.length ? current : filtered;
}

export function matchesCommandScope(category: string, scope: CommandPaletteScope): boolean {
  if (scope === 'todos') return true;
  if (scope === 'acoes') {
    return (
      category === 'Ação Rápida' ||
      category === 'Navegação' ||
      category === 'Ferramenta' ||
      category === 'Manual' ||
      category === 'Base Legal'
    );
  }
  if (scope === 'processos') {
    return category === 'Processo' || category === 'Documento' || category === 'Tarefa';
  }
  if (scope === 'clientes') return category === 'Cliente';
  if (scope === 'leads') return category === 'Lead';
  if (scope === 'parceiros') return category === 'Parceiro';
  return true;
}
