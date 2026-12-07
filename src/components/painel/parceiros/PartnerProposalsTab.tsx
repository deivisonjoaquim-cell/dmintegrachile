import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Kanban,
  List,
  MessageSquare,
  Search,
  Sparkles,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import type { PartnerProposal, PartnerProposalStatus, UserRole } from '../../../types/domain';
import { formatDateBR } from '../../../utils/formatters';
import {
  getPartnerMacroGroupLabel,
  normalizePartnerExternalUrl,
  type PartnerMacroGroupId,
} from '../../../utils/partnerHelpers';
import {
  getProposalWaitingDays,
  normalizePartnerProposalStatus,
  PARTNER_PROPOSAL_STATUS_META,
  PROPOSAL_PIPELINE_ORDER,
  type PartnerProposalSortBy,
  type ProposalPipelineCounts,
} from '../../../utils/partnerAdminMetrics';

export interface PartnerProposalsTabProps {
  role: UserRole;
  totalCount: number;
  filteredProposals: PartnerProposal[];
  pipelineCounts: ProposalPipelineCounts;
  urgentSlaCount: number;
  urgentSlaOnly: boolean;
  selectedProposalIds: string[];
  bulkActionLoading: boolean;
  viewMode: 'lista' | 'kanban';
  search: string;
  statusFilter: 'Todas' | PartnerProposal['status'];
  paisFilter: 'Todos' | 'Brasil' | 'Chile' | 'Ambos';
  macroFilter: PartnerMacroGroupId;
  sortBy: PartnerProposalSortBy;
  aiPropLoadingId: string | null;
  aiPropProgress: string | null;
  approvingPropId: string | null;
  updatingProposalId: string | null;
  onViewModeChange: (mode: 'lista' | 'kanban') => void;
  onSearchChange: (val: string) => void;
  onStatusFilterChange: (status: 'Todas' | PartnerProposal['status']) => void;
  onPaisFilterChange: (pais: 'Todos' | 'Brasil' | 'Chile' | 'Ambos') => void;
  onToggleUrgentSlaOnly: () => void;
  onClearMacroFilter: () => void;
  onSortByChange: (sortBy: PartnerProposalSortBy) => void;
  onClearFilters: () => void;
  onToggleSelectProposal: (id: string) => void;
  onToggleSelectAllFiltered: () => void;
  onClearSelection: () => void;
  onBulkChangeStatus: (nextStatus: 'Em Análise' | 'Arquivado') => void;
  onExportProposalsCsv: () => void;
  onInspectProposal: (prop: PartnerProposal) => void;
  onChangeStatus: (prop: PartnerProposal, nextStatus: PartnerProposalStatus) => void;
  onAnalyzeAi: (prop: PartnerProposal) => void;
  onApproveImmediate: (prop: PartnerProposal) => void;
  onConvertAndEdit: (prop: PartnerProposal) => void;
  onArchive: (prop: PartnerProposal) => void;
  onDelete: (prop: PartnerProposal) => void;
}

function getStatusAccent(status: PartnerProposalStatus): {
  text: string;
  activeBtn: string;
  columnBar: string;
} {
  if (status === 'Pendente') {
    return {
      text: 'text-[#0F3D91] dark:text-[#60A5FA]',
      activeBtn: 'bg-[#0F3D91] text-white border-[#0F3D91]',
      columnBar: 'border-t-2 border-t-[#0F3D91] dark:border-t-[#60A5FA]',
    };
  }
  if (status === 'Em Análise') {
    return {
      text: 'text-amber-700 dark:text-amber-300',
      activeBtn: 'bg-amber-600 text-white border-amber-600',
      columnBar: 'border-t-2 border-t-amber-500',
    };
  }
  if (status === 'Aprovado') {
    return {
      text: 'text-[#146B43] dark:text-emerald-400',
      activeBtn: 'bg-[#146B43] text-white border-[#146B43]',
      columnBar: 'border-t-2 border-t-[#146B43] dark:border-t-emerald-500',
    };
  }
  return {
    text: 'text-slate-600 dark:text-slate-400',
    activeBtn: 'bg-slate-700 text-white border-slate-700',
    columnBar: 'border-t-2 border-t-slate-400 dark:border-t-slate-600',
  };
}

function buildWhatsappUrl(whatsapp?: string): string | null {
  const digits = String(whatsapp || '').replace(/\D/g, '');
  if (digits.length < 8) return null;
  return `https://wa.me/${digits}`;
}

export const PartnerProposalsTab: React.FC<PartnerProposalsTabProps> = ({
  role,
  totalCount,
  filteredProposals,
  pipelineCounts,
  urgentSlaCount,
  urgentSlaOnly,
  selectedProposalIds,
  bulkActionLoading,
  viewMode,
  search,
  statusFilter,
  paisFilter,
  macroFilter,
  sortBy,
  aiPropLoadingId,
  aiPropProgress,
  approvingPropId,
  updatingProposalId,
  onViewModeChange,
  onSearchChange,
  onStatusFilterChange,
  onPaisFilterChange,
  onToggleUrgentSlaOnly,
  onClearMacroFilter,
  onSortByChange,
  onClearFilters,
  onToggleSelectProposal,
  onToggleSelectAllFiltered,
  onClearSelection,
  onBulkChangeStatus,
  onExportProposalsCsv,
  onInspectProposal,
  onChangeStatus,
  onAnalyzeAi,
  onConvertAndEdit,
  onDelete,
}) => {
  const [copiedEmailId, setCopiedEmailId] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyProposalEmail = async (propId: string, email: string) => {
    if (!email.trim()) return;
    try {
      await navigator.clipboard.writeText(email.trim());
      setCopiedEmailId(propId);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedEmailId((prev) => (prev === propId ? null : prev));
        copyTimerRef.current = null;
      }, 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const canDelete = role === 'admin' || role === 'consultor';
  const hasFilters = Boolean(
    search.trim() ||
      statusFilter !== 'Todas' ||
      paisFilter !== 'Todos' ||
      macroFilter !== 'Todos' ||
      urgentSlaOnly,
  );
  const allFilteredSelected =
    filteredProposals.length > 0 &&
    filteredProposals.every((p) => selectedProposalIds.includes(p.id));

  const groupedByStatus = PROPOSAL_PIPELINE_ORDER.map((status) => ({
    status,
    items: filteredProposals.filter((p) => normalizePartnerProposalStatus(p.status) === status),
  }));

  return (
    <div className="space-y-4">
      {/* Resumo do Funil B2B (superfície única com divisórias hairline) */}
      <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E293B] rounded-xl overflow-hidden grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-[#1E293B]">
        {PROPOSAL_PIPELINE_ORDER.map((status) => {
          const active = statusFilter === status;
          const accent = getStatusAccent(status);
          const count = pipelineCounts[status];
          return (
            <button
              key={status}
              type="button"
              onClick={() => onStatusFilterChange(active ? 'Todas' : status)}
              className={`text-left px-4 py-3.5 transition-colors ${
                active
                  ? 'bg-[#0F3D91]/5 dark:bg-[#0F3D91]/20'
                  : 'hover:bg-slate-50 dark:hover:bg-[#111C30]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`text-xs font-semibold ${accent.text}`}>
                  {PARTNER_PROPOSAL_STATUS_META[status].label}
                </span>
                {active && (
                  <span className="text-[10px] font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
                    Filtro ativo
                  </span>
                )}
              </div>
              <p className="text-xl font-bold text-slate-900 dark:text-white font-mono tabular-nums mt-1">
                {count}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {PARTNER_PROPOSAL_STATUS_META[status].description}
              </p>
            </button>
          );
        })}
      </div>

      {/* Barra de Busca e Controles */}
      <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E293B] rounded-xl divide-y divide-slate-100 dark:divide-[#1E293B]">
        <div className="p-3.5 flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Buscar por empresa, responsável, categoria, e-mail ou proposta..."
              aria-label="Buscar propostas B2B"
              className="w-full pl-9 pr-8 py-2 rounded-lg border border-slate-200 dark:border-[#24324A] bg-slate-50/50 dark:bg-[#0B1220] text-xs text-slate-900 dark:text-white focus:outline-none focus:bg-white dark:focus:bg-[#0D1422] focus:border-[#0F3D91]"
            />
            {search && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Limpar busca de propostas"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={paisFilter}
            onChange={(e) => onPaisFilterChange(e.target.value as 'Todos' | 'Brasil' | 'Chile' | 'Ambos')}
            aria-label="Filtrar propostas por país"
            className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-xs text-slate-800 dark:text-slate-200"
          >
            <option value="Todos">País: Todos</option>
            <option value="Chile">Chile</option>
            <option value="Brasil">Brasil</option>
            <option value="Ambos">Brasil &amp; Chile</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => onSortByChange(e.target.value as PartnerProposalSortBy)}
            aria-label="Ordenar propostas"
            className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-xs text-slate-800 dark:text-slate-200"
          >
            <option value="prioridade">Ordem: Prioridade</option>
            <option value="sla_urgencia">Mais urgentes (SLA)</option>
            <option value="recentes">Mais recentes</option>
            <option value="empresa">Empresa (A–Z)</option>
          </select>

          <button
            type="button"
            onClick={onToggleUrgentSlaOnly}
            className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap transition-colors tabular-nums ${
              urgentSlaOnly
                ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200'
                : 'border-slate-200 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#16233B]'
            }`}
          >
            <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            SLA ≥ 3d ({urgentSlaCount})
          </button>

          <button
            type="button"
            onClick={onExportProposalsCsv}
            disabled={filteredProposals.length === 0}
            className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#16233B] disabled:opacity-40 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-slate-400" />
            CSV
          </button>

          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums px-1">
            {filteredProposals.length} de {totalCount} · Conversão {pipelineCounts.conversionRatePct}%
          </span>

          {hasFilters && (
            <button
              type="button"
              onClick={onClearFilters}
              className="text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline"
            >
              Limpar
            </button>
          )}

          <div className="inline-flex rounded-lg border border-slate-200 dark:border-[#24324A] overflow-hidden shrink-0 ml-auto">
            <button
              type="button"
              onClick={() => onViewModeChange('lista')}
              aria-pressed={viewMode === 'lista'}
              className={`inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                viewMode === 'lista'
                  ? 'bg-[#0F3D91] text-white'
                  : 'bg-white dark:bg-[#0B1220] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#16233B]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              Lista
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('kanban')}
              aria-pressed={viewMode === 'kanban'}
              className={`inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                viewMode === 'kanban'
                  ? 'bg-[#0F3D91] text-white'
                  : 'bg-white dark:bg-[#0B1220] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#16233B]'
              }`}
            >
              <Kanban className="w-3.5 h-3.5" />
              Kanban
            </button>
          </div>
        </div>

        {macroFilter !== 'Todos' && (
          <div className="px-3.5 py-2 bg-[#0F3D91]/5 dark:bg-[#0F3D91]/20 flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-700 dark:text-slate-200">
              Propostas filtradas pelo pilar{' '}
              <strong className="font-semibold text-[#0F3D91] dark:text-[#93C5FD]">
                {getPartnerMacroGroupLabel(macroFilter, 'pt-BR')}
              </strong>
            </span>
            <button
              type="button"
              onClick={onClearMacroFilter}
              className="inline-flex items-center gap-1 font-semibold text-[#0F3D91] dark:text-[#93C5FD] hover:underline"
            >
              <X className="w-3.5 h-3.5" />
              Remover filtro de pilar
            </button>
          </div>
        )}
      </div>

      {/* Barra de Ações em Lote para Propostas */}
      {selectedProposalIds.length > 0 && (
        <div className="bg-[#0B1628] text-white rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold tabular-nums">
              {selectedProposalIds.length} proposta(s) selecionada(s)
            </span>
            <button
              type="button"
              onClick={onClearSelection}
              className="text-xs text-slate-300 hover:text-white underline underline-offset-2"
            >
              Limpar seleção
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={bulkActionLoading}
              onClick={() => onBulkChangeStatus('Em Análise')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold disabled:opacity-50"
            >
              Mover para Em Análise
            </button>
            <button
              type="button"
              disabled={bulkActionLoading}
              onClick={() => onBulkChangeStatus('Arquivado')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-xs font-semibold disabled:opacity-50"
            >
              <Archive className="w-3.5 h-3.5" />
              Arquivar selecionadas
            </button>
            <button
              type="button"
              onClick={onExportProposalsCsv}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </button>
          </div>
        </div>
      )}

      {/* Lista ou Kanban */}
      {filteredProposals.length === 0 ? (
        <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E293B] rounded-xl p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            Nenhuma proposta B2B encontrada
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            As candidaturas enviadas em /seja-parceiro aparecem aqui para triagem e homologação.
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={onClearFilters}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#24324A] text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              Limpar filtros
            </button>
          )}
        </div>
      ) : viewMode === 'kanban' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {groupedByStatus.map((col) => {
            const accent = getStatusAccent(col.status);
            return (
              <div
                key={col.status}
                className={`bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E293B] ${accent.columnBar} rounded-xl flex flex-col min-h-[260px]`}
              >
                <div className="px-3.5 py-3 border-b border-slate-100 dark:border-[#1E293B] flex items-center justify-between gap-2">
                  <span className={`text-xs font-bold ${accent.text}`}>
                    {PARTNER_PROPOSAL_STATUS_META[col.status].label}
                  </span>
                  <span className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                    {col.items.length}
                  </span>
                </div>

                <div className="p-2.5 space-y-2.5 flex-1">
                  {col.items.length === 0 ? (
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 text-center py-6">
                      Sem propostas nesta etapa
                    </p>
                  ) : (
                    col.items.map((prop) => {
                      const normStatus = normalizePartnerProposalStatus(prop.status);
                      const waitingDays = getProposalWaitingDays(prop);
                      const busy = updatingProposalId === prop.id || approvingPropId === prop.id;
                      return (
                        <div
                          key={prop.id}
                          className="p-3 rounded-lg border border-slate-200 dark:border-[#24324A] bg-slate-50/50 dark:bg-[#0B1220] space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => onInspectProposal(prop)}
                              className="text-left font-semibold text-xs text-slate-900 dark:text-white hover:text-[#0F3D91] dark:hover:text-[#60A5FA] line-clamp-1"
                            >
                              {prop.nome_empresa}
                            </button>
                            {waitingDays !== null && waitingDays >= 3 && (
                              <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-300 tabular-nums shrink-0">
                                {waitingDays}d
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {prop.categoria} · {prop.pais}
                          </p>
                          <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">
                            {prop.proposta || prop.mensagem}
                          </p>

                          <div className="pt-2 border-t border-slate-200/70 dark:border-[#1E293B] flex items-center justify-between gap-2">
                            <select
                              value={normStatus}
                              disabled={busy}
                              onChange={(e) =>
                                onChangeStatus(prop, e.target.value as PartnerProposalStatus)
                              }
                              aria-label={`Alterar etapa de ${prop.nome_empresa}`}
                              className="px-2 py-1 rounded border border-slate-200 dark:border-[#24324A] bg-white dark:bg-[#0D1422] text-[11px] font-medium text-slate-700 dark:text-slate-200 flex-1 min-w-0"
                            >
                              {PROPOSAL_PIPELINE_ORDER.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => onInspectProposal(prop)}
                              className="px-2 py-1 rounded bg-[#0F3D91] text-white text-[11px] font-semibold shrink-0"
                            >
                              Triagem
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Visão Lista limpa (sem botões duplicados) */
        <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E293B] rounded-xl divide-y divide-slate-200 dark:divide-[#1E293B] overflow-hidden">
          <div className="px-4 sm:px-5 py-2.5 bg-slate-50/70 dark:bg-[#0B1220] flex items-center justify-between gap-2 text-xs">
            <label className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300 font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={allFilteredSelected}
                onChange={onToggleSelectAllFiltered}
                className="rounded border-slate-300 dark:border-slate-600"
              />
              Selecionar todas as {filteredProposals.length} proposta(s) filtradas
            </label>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Triagem em lote ou individual
            </span>
          </div>
          {filteredProposals.map((prop) => {
            const normStatus = normalizePartnerProposalStatus(prop.status);
            const waitingDays = getProposalWaitingDays(prop);
            const isBusy = updatingProposalId === prop.id || approvingPropId === prop.id;
            const isAiLoading = aiPropLoadingId === prop.id;
            const selected = selectedProposalIds.includes(prop.id);
            const waUrl = buildWhatsappUrl(prop.whatsapp);
            const siteMatch = (prop.mensagem || '').match(/Site\/Instagram\s*:\s*(\S+)/i);
            const safeSite = siteMatch ? normalizePartnerExternalUrl(siteMatch[1]) : null;

            return (
              <div
                key={prop.id}
                className={`p-4 sm:p-5 space-y-3.5 transition-colors ${
                  selected ? 'bg-[#0F3D91]/5 dark:bg-[#0F3D91]/15' : ''
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => onToggleSelectProposal(prop.id)}
                      aria-label={`Selecionar proposta de ${prop.nome_empresa}`}
                      className="mt-1 rounded border-slate-300 dark:border-slate-600 shrink-0"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <button
                          type="button"
                          onClick={() => onInspectProposal(prop)}
                          className="text-left text-sm font-bold text-slate-900 dark:text-white hover:text-[#0F3D91] dark:hover:text-[#60A5FA]"
                        >
                          {prop.nome_empresa}
                        </button>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {prop.categoria} · {prop.pais}
                          {prop.cidade ? ` · ${prop.cidade}` : ''}
                        </span>
                        {waitingDays !== null && waitingDays >= 3 && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300 tabular-nums">
                            <Clock className="w-3 h-3" />
                            Aguardando há {waitingDays}d
                          </span>
                        )}
                      </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      <span>Responsável: {prop.responsavel}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <span>{prop.email}</span>
                        {prop.email && (
                          <button
                            type="button"
                            onClick={() => void handleCopyProposalEmail(prop.id, prop.email)}
                            title="Copiar e-mail"
                            aria-label={`Copiar e-mail de ${prop.nome_empresa}`}
                            className="p-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                          >
                            {copiedEmailId === prop.id ? (
                              <Check className="w-3 h-3 text-[#146B43] dark:text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        )}
                      </span>
                      {prop.whatsapp && (
                        <>
                          <span>·</span>
                          <span className="tabular-nums">{prop.whatsapp}</span>
                        </>
                      )}
                      {prop.createdAt && (
                        <>
                          <span>·</span>
                          <span className="tabular-nums">{formatDateBR(prop.createdAt)}</span>
                        </>
                      )}
                      {safeSite && (
                        <a
                          href={safeSite}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#0F3D91] dark:text-[#60A5FA] hover:underline"
                        >
                          <ExternalLink className="w-3 h-3" />
                          Site
                        </a>
                      )}
                    </div>
                  </div>
                  </div>

                  {/* Ações utilitárias únicas (sem repetir o seletor de etapa) */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onInspectProposal(prop)}
                      className="px-3 py-1.5 rounded-lg bg-[#0F3D91] hover:bg-[#0c3174] text-white text-xs font-semibold"
                    >
                      Abrir Triagem
                    </button>
                    <button
                      type="button"
                      disabled={isAiLoading}
                      onClick={() => onAnalyzeAi(prop)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#24324A] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#16233B] disabled:opacity-50"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C77B]" />
                      {isAiLoading ? aiPropProgress || 'Analisando...' : prop.parecerIa ? 'Reavaliar IA' : 'Avaliar IA'}
                    </button>
                    {normStatus !== 'Aprovado' && (
                      <button
                        type="button"
                        onClick={() => onConvertAndEdit(prop)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#24324A] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#16233B]"
                      >
                        <UserPlus className="w-3.5 h-3.5 text-[#146B43] dark:text-emerald-400" />
                        Converter
                      </button>
                    )}
                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Conversar no WhatsApp"
                        aria-label={`WhatsApp de ${prop.nome_empresa}`}
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-[#24324A] text-slate-600 dark:text-slate-300 hover:text-[#146B43] dark:hover:text-emerald-400 hover:bg-slate-50 dark:hover:bg-[#16233B]"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                      </a>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => onDelete(prop)}
                        title="Excluir proposta"
                        aria-label={`Excluir proposta de ${prop.nome_empresa}`}
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-[#24324A] text-slate-500 hover:text-[#C82333] hover:bg-red-50 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Conteúdo comercial resumido */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      Proposta ({prop.moeda}):{' '}
                    </span>
                    {prop.proposta || 'Não detalhada'}
                  </p>
                  {prop.parecerIa ? (
                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2 rounded-lg bg-slate-50 dark:bg-[#0B1220] border border-slate-200/80 dark:border-[#1E293B] px-3 py-2">
                      <span className="font-semibold text-slate-900 dark:text-white">Parecer IA: </span>
                      {prop.parecerIa}
                    </p>
                  ) : prop.mensagem ? (
                    <p className="text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                      {prop.mensagem}
                    </p>
                  ) : null}
                </div>

                {normStatus === 'Arquivado' && prop.motivoArquivamento && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Archive className="w-3.5 h-3.5 shrink-0" />
                    Motivo do arquivamento: {prop.motivoArquivamento}
                  </p>
                )}

                {/* Seletor único de etapa do fluxo */}
                <div className="pt-2.5 border-t border-slate-100 dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mr-1">
                      Etapa:
                    </span>
                    {PROPOSAL_PIPELINE_ORDER.map((stage) => {
                      const active = normStatus === stage;
                      const accent = getStatusAccent(stage);
                      return (
                        <button
                          key={stage}
                          type="button"
                          disabled={isBusy || active}
                          onClick={() => onChangeStatus(prop, stage)}
                          className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold transition-colors disabled:cursor-default ${
                            active
                              ? accent.activeBtn
                              : 'border-slate-200 dark:border-[#24324A] text-slate-600 dark:text-slate-300 hover:border-[#0F3D91] hover:text-[#0F3D91] dark:hover:text-[#60A5FA]'
                          }`}
                        >
                          {stage}
                        </button>
                      );
                    })}
                  </div>

                  {prop.partnerIdVinculado && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#146B43] dark:text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Convertida em parceiro
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
