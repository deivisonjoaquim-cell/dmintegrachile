import React, { useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import type { UserProfile } from '../../types/domain';
import type { MacroFunnelStageId } from '../../utils/funnelModel';
import type {
  FunnelKanbanAssigneeOption,
  FunnelKanbanFilterKind,
  FunnelKanbanSortBy,
} from '../../utils/funnelKanbanModel';
import type { FunnelPerformancePeriod } from '../../utils/funnelPerformanceModel';
import { countActiveKanbanAdvancedFilters } from '../../utils/staffProcessFlow';

interface PainelKanbanFilterBarProps {
  query: string;
  onChangeQuery: (value: string) => void;
  kindFilter: FunnelKanbanFilterKind;
  onChangeKindFilter: (value: FunnelKanbanFilterKind) => void;
  priorityFilter: 'all' | 'Urgente' | 'Alta' | 'Média' | 'Baixa';
  onChangePriorityFilter: (value: 'all' | 'Urgente' | 'Alta' | 'Média' | 'Baixa') => void;
  priorityCounts: Record<'Urgente' | 'Alta' | 'Média' | 'Baixa', number>;
  assigneeFilter: string;
  onChangeAssigneeFilter: (value: string) => void;
  assigneeOptions: FunnelKanbanAssigneeOption[];
  unassignedCount: number;
  currentUser?: UserProfile | null;
  datePreset: FunnelPerformancePeriod;
  onChangeDatePreset: (value: FunnelPerformancePeriod) => void;
  createdFrom: string;
  onChangeCreatedFrom: (value: string) => void;
  createdTo: string;
  onChangeCreatedTo: (value: string) => void;
  sortBy: FunnelKanbanSortBy;
  onChangeSortBy: (value: FunnelKanbanSortBy) => void;
  focusedStageId: MacroFunnelStageId | null;
  onClearFocusedStage: () => void;
  totalVisibleCards: number;
  totalAllCards: number;
  attentionCardsCount: number;
  hasActiveFilters: boolean;
  onClearAll: () => void;
}

export const PainelKanbanFilterBar: React.FC<PainelKanbanFilterBarProps> = ({
  query,
  onChangeQuery,
  kindFilter,
  onChangeKindFilter,
  priorityFilter,
  onChangePriorityFilter,
  assigneeFilter,
  onChangeAssigneeFilter,
  assigneeOptions,
  unassignedCount,
  currentUser,
  datePreset,
  onChangeDatePreset,
  createdFrom,
  onChangeCreatedFrom,
  createdTo,
  onChangeCreatedTo,
  sortBy,
  onChangeSortBy,
  focusedStageId,
  onClearFocusedStage,
  totalVisibleCards,
  totalAllCards,
  attentionCardsCount,
  hasActiveFilters,
  onClearAll,
}) => {
  const [showAdvanced, setShowAdvanced] = useState(false);

  const isOwnSelected = Boolean(currentUser?.uid) && assigneeFilter === currentUser?.uid;
  const advancedCount = countActiveKanbanAdvancedFilters({
    kindFilter,
    priorityFilter,
    assigneeFilter,
    currentUserId: currentUser?.uid,
    datePreset,
    sortBy,
  });

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 space-y-2.5">
      {/* Linha única principal: Busca + Atalhos Rápidos + Mais Filtros */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <div className="relative flex-1 min-w-[210px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            value={query}
            onChange={(e) => onChangeQuery(e.target.value)}
            placeholder="Buscar cliente, lead ou nº SERMIG..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
          />
        </div>

        {/* Atalhos rápidos de visualização */}
        <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0">
          <button
            type="button"
            onClick={() => onChangeKindFilter('all')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap tabular-nums ${
              kindFilter === 'all'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Todos ({totalAllCards})
          </button>
          <button
            type="button"
            onClick={() => onChangeKindFilter(kindFilter === 'attention' ? 'all' : 'attention')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap tabular-nums ${
              kindFilter === 'attention'
                ? 'bg-white dark:bg-slate-900 text-[#C82333] dark:text-red-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Atenção ({attentionCardsCount})
          </button>
        </div>

        {currentUser?.uid && (
          <button
            type="button"
            onClick={() => onChangeAssigneeFilter(isOwnSelected ? 'all' : currentUser.uid)}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              isOwnSelected
                ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/10 text-[var(--color-primary)] dark:text-sky-300'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            Meus casos
          </button>
        )}

        <button
          type="button"
          aria-expanded={showAdvanced}
          onClick={() => setShowAdvanced((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
            showAdvanced || advancedCount > 0
              ? 'border-[#C9A86A] bg-[#C9A86A]/10 text-[#0B1F33] dark:text-[#E5C77B]'
              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>Mais filtros{advancedCount > 0 ? ` (${advancedCount})` : ''}</span>
        </button>

        {focusedStageId && (
          <button
            type="button"
            onClick={onClearFocusedStage}
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238] whitespace-nowrap"
          >
            Limpar etapa
            <X className="w-3 h-3" />
          </button>
        )}

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onClearAll}
            className="px-2 py-1.5 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:underline whitespace-nowrap"
          >
            Limpar
          </button>
        )}
      </div>

      {/* Filtros avançados sob demanda */}
      {showAdvanced && (
        <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
            <select
              value={kindFilter}
              onChange={(e) => onChangeKindFilter(e.target.value as FunnelKanbanFilterKind)}
              aria-label="Filtrar por tipo de registro"
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-800 dark:text-slate-100"
            >
              <option value="all">Tipo: Todos ({totalAllCards})</option>
              <option value="cases">Apenas processos</option>
              <option value="leads">Apenas leads</option>
              <option value="attention">Requer atenção ({attentionCardsCount})</option>
            </select>

            <select
              value={priorityFilter}
              onChange={(e) =>
                onChangePriorityFilter(
                  e.target.value as 'all' | 'Urgente' | 'Alta' | 'Média' | 'Baixa',
                )
              }
              aria-label="Filtrar por prioridade"
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-800 dark:text-slate-100"
            >
              <option value="all">Prioridade: Todas</option>
              <option value="Urgente">Urgente</option>
              <option value="Alta">Alta</option>
              <option value="Média">Média</option>
              <option value="Baixa">Baixa</option>
            </select>

            <select
              value={assigneeFilter}
              onChange={(e) => onChangeAssigneeFilter(e.target.value)}
              aria-label="Filtrar por responsável"
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-800 dark:text-slate-100"
            >
              <option value="all">Responsável: Todos</option>
              <option value="unassigned">Sem responsável ({unassignedCount})</option>
              {assigneeOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label} ({opt.count})
                </option>
              ))}
            </select>

            <select
              value={datePreset}
              onChange={(e) => onChangeDatePreset(e.target.value as FunnelPerformancePeriod)}
              aria-label="Filtrar por período"
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-800 dark:text-slate-100"
            >
              <option value="all">Período: Todo</option>
              <option value="7d">Últimos 7 dias</option>
              <option value="30d">Últimos 30 dias</option>
              <option value="90d">Últimos 90 dias</option>
              <option value="custom">Personalizado</option>
            </select>

            {datePreset === 'custom' && (
              <>
                <input
                  type="date"
                  value={createdFrom}
                  onChange={(e) => onChangeCreatedFrom(e.target.value)}
                  className="px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                />
                <input
                  type="date"
                  value={createdTo}
                  onChange={(e) => onChangeCreatedTo(e.target.value)}
                  className="px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                />
              </>
            )}

            <select
              value={sortBy}
              onChange={(e) => onChangeSortBy(e.target.value as FunnelKanbanSortBy)}
              aria-label="Ordenar cartões"
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-800 dark:text-slate-100"
            >
              <option value="urgency_date">Ordem: Urgência + Data</option>
              <option value="created_desc">Mais recentes</option>
              <option value="created_asc">Mais antigos</option>
              <option value="progress_desc">Maior progresso</option>
              <option value="name_asc">Nome (A–Z)</option>
            </select>
          </div>

          <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
            Exibindo <strong className="text-slate-900 dark:text-white">{totalVisibleCards}</strong> de {totalAllCards}
          </span>
        </div>
      )}
    </div>
  );
};
