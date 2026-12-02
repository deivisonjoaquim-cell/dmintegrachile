import React from 'react';
import {
  Archive,
  CheckCircle2,
  Clock,
  Columns3,
  List,
  MessageCircle,
  Pencil,
  Radio,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { PartnerProposal, PartnerProposalStatus, UserRole } from '../../../types/domain';
import { buildWhatsAppUrl, formatDateBR } from '../../../utils/formatters';
import { sanitizePartnerImageUrl } from '../../../utils/partnerHelpers';
import {
  normalizePartnerProposalStatus,
  PARTNER_PROPOSAL_STATUS_META,
  PROPOSAL_PIPELINE_ORDER,
  type ProposalPipelineCounts,
} from '../../../utils/partnerAdminMetrics';
import { OptimizedImage } from '../../OptimizedImage';

export interface PartnerProposalsTabProps {
  role: UserRole;
  totalCount: number;
  filteredProposals: PartnerProposal[];
  pipelineCounts: ProposalPipelineCounts;
  liveSynced?: boolean;
  lastSyncedAt?: Date | null;
  viewMode: 'lista' | 'kanban';
  search: string;
  statusFilter: 'Todas' | PartnerProposalStatus;
  paisFilter: 'Todos' | 'Brasil' | 'Chile' | 'Ambos';
  aiPropLoadingId: string | null;
  aiPropProgress: string | null;
  approvingPropId: string | null;
  updatingProposalId: string | null;
  onViewModeChange: (mode: 'lista' | 'kanban') => void;
  onSearchChange: (q: string) => void;
  onStatusFilterChange: (st: 'Todas' | PartnerProposalStatus) => void;
  onPaisFilterChange: (pais: 'Todos' | 'Brasil' | 'Chile' | 'Ambos') => void;
  onClearFilters: () => void;
  onInspectProposal: (prop: PartnerProposal) => void;
  onChangeStatus: (prop: PartnerProposal, nextStatus: PartnerProposalStatus) => void;
  onAnalyzeAi: (prop: PartnerProposal) => void;
  onApproveImmediate: (prop: PartnerProposal) => void;
  onConvertAndEdit: (prop: PartnerProposal) => void;
  onArchive: (prop: PartnerProposal) => void;
  onDelete: (prop: PartnerProposal) => void;
}

function formatProposalAge(createdAt?: string): string {
  if (!createdAt) return '';
  const ts = Date.parse(createdAt);
  if (Number.isNaN(ts)) return '';
  const days = Math.max(0, Math.floor((Date.now() - ts) / 86_400_000));
  if (days === 0) return 'Hoje';
  if (days === 1) return 'Há 1 dia';
  return `Há ${days} dias`;
}

function formatLiveTime(date?: Date | null): string {
  if (!date) return '';
  try {
    return date.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '';
  }
}

function getStatusTextClass(status: PartnerProposalStatus): string {
  switch (status) {
    case 'Aprovado':
      return 'text-[#146B43] dark:text-emerald-400';
    case 'Em Análise':
      return 'text-amber-700 dark:text-amber-400';
    case 'Arquivado':
      return 'text-slate-500 dark:text-slate-400';
    case 'Pendente':
    default:
      return 'text-[#0F3D91] dark:text-[#60A5FA]';
  }
}

function getStatusStepButtonClasses(
  step: PartnerProposalStatus,
  active: boolean,
): string {
  if (!active) {
    return 'bg-transparent text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-[#16233B] hover:text-slate-900 dark:hover:text-white border-transparent';
  }
  switch (step) {
    case 'Pendente':
      return 'bg-[#0F3D91] text-white border-[#0F3D91] dark:bg-[#1D4ED8] dark:border-[#3B82F6]';
    case 'Em Análise':
      return 'bg-amber-600 text-white border-amber-600 dark:bg-amber-500 dark:text-slate-950 dark:border-amber-400';
    case 'Aprovado':
      return 'bg-[#146B43] text-white border-[#146B43] dark:bg-emerald-600 dark:border-emerald-500';
    case 'Arquivado':
      return 'bg-slate-700 text-white border-slate-700 dark:bg-slate-600 dark:border-slate-500';
  }
}

function getColumnAccentBorder(stage: PartnerProposalStatus): string {
  switch (stage) {
    case 'Pendente':
      return 'border-t-[#0F3D91] dark:border-t-[#60A5FA]';
    case 'Em Análise':
      return 'border-t-amber-600 dark:border-t-amber-400';
    case 'Aprovado':
      return 'border-t-[#146B43] dark:border-t-emerald-400';
    case 'Arquivado':
      return 'border-t-slate-400 dark:border-t-slate-500';
  }
}

export const PartnerProposalsTab: React.FC<PartnerProposalsTabProps> = ({
  role,
  totalCount,
  filteredProposals,
  pipelineCounts,
  liveSynced = false,
  lastSyncedAt = null,
  viewMode,
  search,
  statusFilter,
  paisFilter,
  aiPropLoadingId,
  aiPropProgress,
  approvingPropId,
  updatingProposalId,
  onViewModeChange,
  onSearchChange,
  onStatusFilterChange,
  onPaisFilterChange,
  onClearFilters,
  onInspectProposal,
  onChangeStatus,
  onAnalyzeAi,
  onApproveImmediate,
  onConvertAndEdit,
  onArchive,
  onDelete,
}) => {
  const syncedTimeText = formatLiveTime(lastSyncedAt);

  return (
    <div className="space-y-4">
      {/* Barra de Filtros, Fluxo de Status e Alternância Lista / Pipeline Kanban */}
      <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E293B] rounded-xl p-3.5 space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Buscar proposta B2B"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Buscar empresa, responsável, cidade ou proposta..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-slate-900 dark:text-white text-xs placeholder:text-slate-400"
            />
          </div>

          <select
            aria-label="Filtrar propostas por país"
            value={paisFilter}
            onChange={(e) => onPaisFilterChange(e.target.value as typeof paisFilter)}
            className="px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-slate-800 dark:text-slate-100 text-xs"
          >
            <option value="Todos">País: Todos</option>
            <option value="Chile">Chile</option>
            <option value="Brasil">Brasil</option>
            <option value="Ambos">Brasil &amp; Chile</option>
          </select>

          <div className="inline-flex rounded-lg border border-slate-200 dark:border-[#1E293B] bg-slate-100 dark:bg-[#0B1220] p-0.5 self-start lg:self-auto">
            <button
              type="button"
              aria-pressed={viewMode === 'lista'}
              onClick={() => onViewModeChange('lista')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                viewMode === 'lista'
                  ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              Lista
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'kanban'}
              onClick={() => onViewModeChange('kanban')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                viewMode === 'kanban'
                  ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Columns3 className="w-3.5 h-3.5" />
              Pipeline Kanban
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-[#1E293B]">
          <div
            role="group"
            aria-label="Filtrar candidaturas por status de aprovação"
            className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#0B1220] rounded-lg overflow-x-auto border border-slate-200/70 dark:border-[#1E293B]"
          >
            {(['Todas', ...PROPOSAL_PIPELINE_ORDER] as const).map((st) => {
              const count = st === 'Todas' ? pipelineCounts.total : pipelineCounts[st];
              const active = statusFilter === st;
              return (
                <button
                  key={st}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onStatusFilterChange(st)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 tabular-nums transition-colors ${
                    active
                      ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {st} ({count})
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {liveSynced && (
              <span
                className="inline-flex items-center gap-1.5 text-[#146B43] dark:text-emerald-400 font-sans font-medium"
                title="Alterações de status são sincronizadas instantaneamente via Firestore"
              >
                <Radio className="w-3.5 h-3.5 shrink-0" />
                Tempo real · Firestore
                {syncedTimeText ? ` (${syncedTimeText})` : ''}
              </span>
            )}
            <span>
              Conversão:{' '}
              <strong className="text-slate-800 dark:text-slate-200">
                {pipelineCounts.conversionRatePct}%
              </strong>
            </span>
          </div>
        </div>
      </div>

      {/* Empty State */}
      {filteredProposals.length === 0 ? (
        <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E293B] rounded-xl p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            {totalCount === 0
              ? 'Nenhuma candidatura B2B recebida até o momento.'
              : 'Nenhuma proposta corresponde aos filtros selecionados.'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Candidaturas enviadas em #/parceiros (aba Formulário de Candidatura) aparecem aqui automaticamente com status Pendente.
          </p>
          {totalCount > 0 && (
            <button
              type="button"
              onClick={onClearFilters}
              className="text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline"
            >
              Limpar filtros
            </button>
          )}
        </div>
      ) : viewMode === 'kanban' ? (
        /* PIPELINE KANBAN DE 4 ETAPAS (PENDENTE -> EM ANÁLISE -> APROVADO -> ARQUIVADO) */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5 items-start">
          {PROPOSAL_PIPELINE_ORDER.map((stage) => {
            const colItems = filteredProposals.filter(
              (p) => normalizePartnerProposalStatus(p.status) === stage,
            );
            const headingTone = getStatusTextClass(stage);
            const topAccent = getColumnAccentBorder(stage);

            return (
              <section
                key={stage}
                aria-label={`Coluna ${stage}`}
                data-kanban-stage={stage}
                className={`bg-slate-50/80 dark:bg-[#0A111D] border border-slate-200 dark:border-[#1E293B] border-t-2 ${topAccent} rounded-xl p-3 space-y-2.5`}
              >
                <div className="flex items-center justify-between px-1 pb-1.5 border-b border-slate-200/80 dark:border-[#1E293B]">
                  <div>
                    <h3 className={`text-xs font-bold ${headingTone}`}>{stage}</h3>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Etapa {PARTNER_PROPOSAL_STATUS_META[stage].stepNumber} de 4
                    </p>
                  </div>
                  <span className="text-xs font-mono font-semibold tabular-nums text-slate-600 dark:text-slate-300">
                    {colItems.length}
                  </span>
                </div>

                {colItems.length === 0 ? (
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 text-center py-6">
                    Sem propostas nesta etapa
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {colItems.map((p) => {
                      const currentStatus = normalizePartnerProposalStatus(p.status);
                      const isBusy = updatingProposalId === p.id || approvingPropId === p.id;
                      return (
                        <article
                          key={p.id}
                          data-proposal-id={p.id}
                          data-proposal-status={currentStatus}
                          className={`bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E293B] rounded-lg p-3 space-y-2.5 text-xs transition-opacity ${
                            isBusy ? 'opacity-65' : ''
                          }`}
                        >
                          <div className="space-y-0.5">
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {p.categoria} · {p.pais}
                            </p>
                            <button
                              type="button"
                              onClick={() => onInspectProposal(p)}
                              className="font-bold text-slate-900 dark:text-white hover:text-[#0F3D91] dark:hover:text-[#60A5FA] text-left block w-full truncate"
                            >
                              {p.nome_empresa}
                            </button>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {p.responsavel} · {formatProposalAge(p.createdAt) || p.moeda}
                            </p>
                          </div>

                          <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">
                            {p.proposta || p.mensagem}
                          </p>

                          {/* Seletor rápido de status em tempo real no card Kanban */}
                          <div className="pt-2 border-t border-slate-100 dark:border-[#1E293B] space-y-2">
                            <label className="block">
                              <span className="sr-only">Alterar status de {p.nome_empresa}</span>
                              <select
                                aria-label={`Alterar status de ${p.nome_empresa}`}
                                disabled={isBusy}
                                value={currentStatus}
                                onChange={(e) =>
                                  onChangeStatus(p, e.target.value as PartnerProposalStatus)
                                }
                                className="w-full px-2 py-1.5 rounded-md border border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#0B1220] text-[11px] font-semibold text-slate-800 dark:text-slate-100 disabled:opacity-50"
                              >
                                {PROPOSAL_PIPELINE_ORDER.map((opt) => (
                                  <option key={opt} value={opt}>
                                    Status: {opt}
                                  </option>
                                ))}
                              </select>
                            </label>

                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <button
                                type="button"
                                onClick={() => onInspectProposal(p)}
                                className="px-2 py-1 rounded border border-slate-300 dark:border-[#24324A] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#192842]"
                              >
                                Triagem
                              </button>
                              {stage === 'Pendente' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => onChangeStatus(p, 'Em Análise')}
                                  className="px-2 py-1 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-[11px] font-semibold text-amber-800 dark:text-amber-300 disabled:opacity-50"
                                >
                                  {isBusy ? 'Movendo...' : 'Analisar'}
                                </button>
                              )}
                              {stage === 'Em Análise' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => onApproveImmediate(p)}
                                  className="px-2 py-1 rounded bg-[#146B43] hover:bg-[#115a38] text-[11px] font-semibold text-white disabled:opacity-50"
                                >
                                  {approvingPropId === p.id ? 'Aprovando...' : 'Aprovar'}
                                </button>
                              )}
                              {stage === 'Arquivado' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => onChangeStatus(p, 'Pendente')}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 dark:border-[#24324A] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#192842] disabled:opacity-50"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  Reabrir
                                </button>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        /* LISTA DE TRIAGEM EXECUTIVA COM FLUXO INTERATIVO DE 4 STATUS */
        <div className="space-y-3">
          {filteredProposals.map((p) => {
            const currentStatus = normalizePartnerProposalStatus(p.status);
            const safeLogo = sanitizePartnerImageUrl(p.logoUrl);
            const ageText = formatProposalAge(p.createdAt);
            const statusTone = getStatusTextClass(currentStatus);
            const isUpdatingThis = updatingProposalId === p.id;
            const isApprovingThis = approvingPropId === p.id;
            const isBusy = isUpdatingThis || isApprovingThis;

            return (
              <article
                key={p.id}
                data-proposal-id={p.id}
                data-proposal-status={currentStatus}
                className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E293B] rounded-xl p-4 sm:p-5 space-y-3.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    {safeLogo && (
                      <div className="w-11 h-11 rounded-lg border border-slate-200 dark:border-[#24324A] bg-white dark:bg-[#0D1422] flex items-center justify-center overflow-hidden shrink-0">
                        <OptimizedImage
                          src={safeLogo}
                          alt={p.nome_empresa}
                          sizes="44px"
                          containerClassName="relative w-full h-full flex items-center justify-center bg-white"
                          className="max-w-full max-h-full object-contain p-1"
                        />
                      </div>
                    )}
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        <span>{p.categoria}</span>
                        {' · '}
                        <span>
                          {p.pais}
                          {p.cidade ? ` (${p.cidade})` : ''}
                        </span>
                        {' · '}
                        <span className="font-mono">{p.moeda}</span>
                        {' · '}
                        <strong className={statusTone}>{currentStatus}</strong>
                        {p.createdAt ? ` · ${formatDateBR(p.createdAt)}` : ''}
                        {ageText ? ` (${ageText})` : ''}
                      </p>
                      <button
                        type="button"
                        onClick={() => onInspectProposal(p)}
                        className="text-base font-bold text-slate-900 dark:text-white hover:text-[#0F3D91] dark:hover:text-[#60A5FA] text-left block"
                      >
                        {p.nome_empresa}
                      </button>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        Responsável:{' '}
                        <strong className="font-semibold text-slate-800 dark:text-white">
                          {p.responsavel}
                        </strong>{' '}
                        · {p.whatsapp} · {p.email}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onInspectProposal(p)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#111C30] text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#192842] whitespace-nowrap"
                    >
                      Abrir Triagem
                    </button>
                    <button
                      type="button"
                      disabled={aiPropLoadingId !== null}
                      onClick={() => onAnalyzeAi(p)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#111C30] text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#192842] disabled:opacity-50 whitespace-nowrap"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C77B]" />
                      {aiPropLoadingId === p.id ? aiPropProgress || 'Analisando...' : 'Avaliar IA'}
                    </button>
                    {currentStatus !== 'Aprovado' && (
                      <button
                        type="button"
                        disabled={isBusy || approvingPropId !== null}
                        onClick={() => onConvertAndEdit(p)}
                        title="Converter em parceiro editando a ficha antes de publicar"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#0F3D91]/40 dark:border-[#60A5FA]/40 text-xs font-semibold text-[#0F3D91] dark:text-[#93C5FD] hover:bg-slate-50 dark:hover:bg-[#16233B] disabled:opacity-50 whitespace-nowrap"
                      >
                        <Pencil className="w-3 h-3" />
                        Converter &amp; Editar
                      </button>
                    )}
                    <a
                      href={buildWhatsAppUrl(
                        p.whatsapp,
                        `Olá, ${p.responsavel}! Recebemos sua proposta de parceria da ${p.nome_empresa} na D&M Integra Chile.`,
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Responder ${p.nome_empresa} no WhatsApp`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#24324A] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#192842] whitespace-nowrap"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-[#146B43] dark:text-emerald-400" />
                      WhatsApp
                    </a>
                    {role === 'admin' && (
                      <button
                        type="button"
                        onClick={() => onDelete(p)}
                        aria-label={`Excluir proposta de ${p.nome_empresa}`}
                        className="p-1.5 rounded-lg border border-red-200 dark:border-red-900/70 text-[#C82333] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Fluxo de Aprovação Interativo (4 Etapas com sincronização em tempo real no Firestore) */}
                <div className="pt-2.5 border-t border-slate-100 dark:border-[#1E293B] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Fluxo de aprovação:
                    </span>
                    <div
                      role="group"
                      aria-label={`Status de aprovação de ${p.nome_empresa}`}
                      className="inline-flex flex-wrap items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-[#0B1220] border border-slate-200/80 dark:border-[#1E293B]"
                    >
                      {PROPOSAL_PIPELINE_ORDER.map((step) => {
                        const isActive = currentStatus === step;
                        const Icon =
                          step === 'Em Análise'
                            ? Clock
                            : step === 'Aprovado'
                              ? CheckCircle2
                              : step === 'Arquivado'
                                ? Archive
                                : null;
                        return (
                          <button
                            key={step}
                            type="button"
                            aria-pressed={isActive}
                            disabled={isBusy || (approvingPropId !== null && step === 'Aprovado')}
                            onClick={() => onChangeStatus(p, step)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-semibold transition-colors whitespace-nowrap disabled:opacity-50 ${getStatusStepButtonClasses(
                              step,
                              isActive,
                            )}`}
                          >
                            {Icon && <Icon className="w-3 h-3 shrink-0" />}
                            {step}
                          </button>
                        );
                      })}
                    </div>
                    {isBusy && (
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {isApprovingThis ? 'Homologando e sincronizando...' : 'Salvando no Firestore...'}
                      </span>
                    )}
                  </div>

                  {/* Ação Rápida Recomendada para a Etapa Atual */}
                  <div className="flex items-center gap-1.5">
                    {currentStatus === 'Pendente' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onChangeStatus(p, 'Em Análise')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-300 dark:border-amber-700/80 bg-amber-50 dark:bg-amber-950/30 text-[11px] font-semibold text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-950/60 disabled:opacity-50 whitespace-nowrap"
                      >
                        <Clock className="w-3 h-3" />
                        Iniciar Análise
                      </button>
                    )}
                    {currentStatus === 'Em Análise' && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy || approvingPropId !== null}
                          onClick={() => onApproveImmediate(p)}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-[11px] font-semibold text-white bg-[#146B43] hover:bg-[#115a38] disabled:opacity-50 whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          Aprovar e Publicar
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onArchive(p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-[#24324A] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#192842] disabled:opacity-50 whitespace-nowrap"
                        >
                          <Archive className="w-3 h-3" />
                          Arquivar
                        </button>
                      </>
                    )}
                    {currentStatus === 'Arquivado' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onChangeStatus(p, 'Pendente')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-[#24324A] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#192842] disabled:opacity-50 whitespace-nowrap"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Reabrir p/ Pendente
                      </button>
                    )}
                  </div>
                </div>

                {/* Resumo sem caixas pesadas aninhadas */}
                <div className="pt-2.5 border-t border-slate-100 dark:border-[#1E293B] grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs text-slate-600 dark:text-slate-300">
                  <div>
                    <p className="font-semibold text-slate-800 dark:text-slate-100 mb-0.5">
                      Condições propostas
                    </p>
                    <p className="line-clamp-3 leading-relaxed whitespace-pre-wrap">
                      {p.proposta || 'Não informada.'}
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-800 dark:text-slate-100 mb-0.5">
                      Apresentação &amp; Parecer
                    </p>
                    <p className="line-clamp-3 leading-relaxed whitespace-pre-wrap">
                      {p.observacoesInternas
                        ? `Nota equipe: ${p.observacoesInternas}`
                        : p.parecerIa
                          ? p.parecerIa
                          : p.mensagem || 'Sem observações adicionais.'}
                    </p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
