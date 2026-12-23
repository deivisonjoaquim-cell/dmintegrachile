import type { UserRole } from '../../types/domain';

export type PanelTheme = 'light' | 'dark';
export const PANEL_THEME_STORAGE_KEY = 'dm_painel_theme';
export const SIDEBAR_COLLAPSED_STORAGE_KEY = 'dm_painel_sidebar_collapsed';
export const MORE_TOOLS_OPEN_STORAGE_KEY = 'dm_painel_more_tools_open';

export function loadMoreToolsOpen(): boolean {
  try {
    return window.localStorage.getItem(MORE_TOOLS_OPEN_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveMoreToolsOpen(open: boolean): void {
  try {
    window.localStorage.setItem(MORE_TOOLS_OPEN_STORAGE_KEY, open ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

export function loadSidebarCollapsed(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveSidebarCollapsed(collapsed: boolean): void {
  try {
    window.localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, collapsed ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

export function savePanelTheme(theme: PanelTheme): void {
  try {
    window.localStorage.setItem(PANEL_THEME_STORAGE_KEY, theme);
  } catch {
    // ignore storage errors
  }
}

export const ROLE_DISPLAY: Record<UserRole, string> = {
  admin: 'Administrador',
  consultor: 'Consultor',
  assistente: 'Assistente',
  cliente: 'Cliente',
};
