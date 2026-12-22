import React, { Suspense } from 'react';
import { CornerDownLeft, Keyboard, Search, X } from 'lucide-react';
import type { UserProfile, UserRole } from '../../types/domain';
import { lazyWithRetry } from '../../utils/dynamicImportRecovery';
import {
  COMMAND_PALETTE_SCOPES,
  PANEL_KEYBOARD_SHORTCUTS,
  type CommandPaletteScope,
} from '../../utils/panelWorkspaceState';
import { BrandRibbon } from '../BrandLogo';
import { SkeletonBlock } from '../ui/DesignSystem';

const ProfileIdentityDocumentsCard = lazyWithRetry(() =>
  import('../ProfileIdentityDocumentsCard').then((m) => ({
    default: m.ProfileIdentityDocumentsCard,
  })),
);

export interface PainelCommandItem {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  action: unknown;
}

interface PainelQuickModalsProps {
  role: UserRole;
  userProfile: UserProfile | null;
  globalSearchOpen: boolean;
  setGlobalSearchOpen: (open: boolean) => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  globalQuery: string;
  setGlobalQuery: (q: string) => void;
  handleCommandPaletteKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  commandScope: CommandPaletteScope;
  setCommandScope: (s: CommandPaletteScope) => void;
  commandItems: PainelCommandItem[];
  selectedCommandIndex: number;
  setSelectedCommandIndex: (idx: number) => void;
  executeCommandItem: (item: any) => void;
  shortcutsModalOpen: boolean;
  setShortcutsModalOpen: (open: boolean) => void;
  profileIdModalOpen: boolean;
  setProfileIdModalOpen: (open: boolean) => void;
}

export const PainelQuickModals: React.FC<PainelQuickModalsProps> = ({
  role,
  userProfile,
  globalSearchOpen,
  setGlobalSearchOpen,
  searchInputRef,
  globalQuery,
  setGlobalQuery,
  handleCommandPaletteKeyDown,
  commandScope,
  setCommandScope,
  commandItems,
  selectedCommandIndex,
  setSelectedCommandIndex,
  executeCommandItem,
  shortcutsModalOpen,
  setShortcutsModalOpen,
  profileIdModalOpen,
  setProfileIdModalOpen,
}) => {
  return (
    <>
      {/* Paleta de Comandos e Busca Global (Ctrl+K / /) */}
      {globalSearchOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#050B16]/75 dark:bg-slate-950/85 backdrop-blur-[2px] flex items-start justify-center p-3 sm:p-4 pt-10 sm:pt-14 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Paleta de comandos e busca rápida"
          onClick={(e) => {
            if (e.target === e.currentTarget) setGlobalSearchOpen(false);
          }}
        >
          <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            <BrandRibbon className="h-[3px] w-full shrink-0" />
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-[#1E2E47] shrink-0">
              <Search className="w-4 h-4 text-[#8C6D14] dark:text-[#E5C77B] shrink-0" />
              <input
                ref={searchInputRef}
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                onKeyDown={handleCommandPaletteKeyDown}
                placeholder="Buscar cliente, processo, SERMIG, parceiro, tarefa ou executar ação..."
                className="flex-1 min-w-0 text-sm bg-transparent text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
              />
              {globalQuery && (
                <button
                  type="button"
                  onClick={() => setGlobalQuery('')}
                  aria-label="Limpar busca"
                  className="p-1 rounded text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setGlobalSearchOpen(false)}
                className="px-2 py-1 rounded text-xs font-mono text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#142034] shrink-0"
              >
                Esc
              </button>
            </div>
            {/* Filtros de Escopo da Paleta */}
            <div className="flex items-center gap-1 px-3 py-2 border-b border-slate-200 dark:border-[#1E2E47] bg-slate-50/70 dark:bg-[#0A111D]/70 overflow-x-auto shrink-0">
              {COMMAND_PALETTE_SCOPES.filter(
                (s) => s.id !== 'parceiros' || role === 'admin' || role === 'consultor',
              ).map((s) => {
                const active = commandScope === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setCommandScope(s.id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-[#0B1628] dark:bg-[#E5C77B] text-white dark:text-[#070B12]'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-[#142034] hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
            <div className="flex-1 max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-[#1E2E47]">
              {!globalQuery.trim() && commandItems.length > 0 && (
                <div className="px-4 py-2 bg-slate-50/70 dark:bg-[#111C30]/60 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-[#C9A86A]">
                  {commandScope === 'todos'
                    ? 'Recentes, Ações Rápidas & Navegação'
                    : COMMAND_PALETTE_SCOPES.find((s) => s.id === commandScope)?.label}
                </div>
              )}
              {commandItems.length === 0 ? (
                <p className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  {globalQuery.trim()
                    ? `Nenhum resultado encontrado para "${globalQuery}".`
                    : 'Nenhum registro disponível neste filtro.'}
                </p>
              ) : (
                commandItems.map((res, idx) => {
                  const isHighlighted = idx === selectedCommandIndex;
                  return (
                    <button
                      key={res.id}
                      type="button"
                      onMouseEnter={() => setSelectedCommandIndex(idx)}
                      onClick={() => executeCommandItem(res)}
                      className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 transition-colors ${
                        isHighlighted
                          ? 'bg-slate-100/90 dark:bg-[#142034]'
                          : 'hover:bg-slate-50 dark:hover:bg-[#142034]/70'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                          {res.title}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {res.subtitle}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] font-semibold text-[#8C6D14] dark:text-[#E5C77B]">
                          {res.category}
                        </span>
                        {isHighlighted && (
                          <CornerDownLeft
                            className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C77B]"
                            aria-hidden="true"
                          />
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
            <div className="px-4 py-2 border-t border-slate-200 dark:border-[#1E2E47] bg-slate-50 dark:bg-[#0A111D] flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
              <span>Use ↑ ↓ para navegar · Enter para abrir · ? para atalhos</span>
              <span className="font-mono tabular-nums">{commandItems.length} item(ns)</span>
            </div>
          </div>
        </div>
      )}

      {/* Guia de Atalhos de Teclado (?) */}
      {shortcutsModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#050B16]/75 dark:bg-slate-950/85 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Atalhos de teclado do painel administrativo"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShortcutsModalOpen(false);
          }}
        >
          <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden">
            <BrandRibbon className="h-[3px] w-full" />
            <div className="px-5 py-4 border-b border-slate-200 dark:border-[#1E2E47] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Keyboard className="w-4 h-4 text-[#8C6D14] dark:text-[#E5C77B]" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Atalhos de Produtividade do Painel
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShortcutsModalOpen(false)}
                aria-label="Fechar guia de atalhos"
                className="p-1.5 rounded-lg border border-slate-200 dark:border-[#1E2E47] text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#142034]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-5 max-h-[70vh] overflow-y-auto">
              {(['Busca & Ações', 'Navegação Rápida'] as const).map((group) => (
                <div key={group} className="space-y-2">
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 dark:text-[#C9A86A]">
                    {group}
                  </p>
                  <div className="divide-y divide-slate-100 dark:divide-[#1E2E47] rounded-xl border border-slate-200 dark:border-[#1E2E47] overflow-hidden">
                    {PANEL_KEYBOARD_SHORTCUTS.filter((s) => s.group === group).map((s) => (
                      <div
                        key={s.label}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-white dark:bg-[#0D1422] text-xs"
                      >
                        <span className="text-slate-700 dark:text-slate-200">{s.label}</span>
                        <span className="flex items-center gap-1 shrink-0">
                          {s.keys.map((k) => (
                            <kbd
                              key={k}
                              className="px-1.5 py-0.5 font-mono text-[10px] font-semibold rounded border border-slate-300 dark:border-[#263652] bg-slate-100 dark:bg-[#142034] text-slate-700 dark:text-slate-200"
                            >
                              {k}
                            </kbd>
                          ))}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {profileIdModalOpen && userProfile && (
        <div
          className="fixed inset-0 z-50 bg-[#0B1F33]/65 dark:bg-slate-950/80 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Documentos de Identificação no Perfil"
          onClick={(e) => {
            if (e.target === e.currentTarget) setProfileIdModalOpen(false);
          }}
        >
          <div className="relative w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl bg-[#FAF9F6] dark:bg-[#0D1E31] border border-[#E5DFD2] dark:border-[#1C324B] shadow-2xl p-4 sm:p-6">
            <div className="flex items-center justify-between gap-3 mb-4 pb-3 border-b border-[#E5DFD2] dark:border-[#1C324B]">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#8C6D14] dark:text-[#E5C76B]">
                  Perfil no Firestore · Câmera Integrada
                </p>
                <p className="text-sm font-bold text-[#0B1F33] dark:text-slate-100 truncate">
                  {userProfile.nome} ({userProfile.email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProfileIdModalOpen(false)}
                aria-label="Fechar janela de documentos de identificação"
                className="p-2 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] bg-white dark:bg-[#11263D] text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#16304C] shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <Suspense fallback={<SkeletonBlock rows={3} />}>
              <ProfileIdentityDocumentsCard userProfile={userProfile} />
            </Suspense>
          </div>
        </div>
      )}
    </>
  );
};
