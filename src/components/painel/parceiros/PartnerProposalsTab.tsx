import React from 'react';
import {
  CheckCircle2,
  Clock,
  Columns3,
  List,
  MessageCircle,
  Pencil,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { PartnerProposal, UserRole } from '../../../types/domain';
import { buildWhatsAppUrl, formatDateBR } from '../../../utils/formatters';
import { sanitizePartnerImageUrl } from '../../../utils/partnerHelpers';
import {
  PROPOSAL_PIPELINE_ORDER,
  type ProposalPipelineCounts,
} from '../../../utils/partnerAdminMetrics';
import { OptimizedImage } from '../../OptimizedImage';

export interface PartnerProposalsTabProps {
  role: UserRole;
  totalCount: number;
  filteredProposals: PartnerProposal[];
  pipelineCounts: ProposalPipelineCounts;
  viewMode: 'lista' | 'kanban';
  search: string;
  statusFilter: 'Todas' | PartnerProposal['status'];
  paisFilter: 'Todos' | 'Brasil' | 'Chile' | 'Ambos';
  aiPropLoadingId: string | null;
  aiPropProgress: string | null;
  approvingPropId: string | null;
  updatingProposalId: string | null;
  onViewModeChange: (mode: 'lista' | 'kanban') => void;
  onSearchChange: (q: string) => void;
  onStatusFilterChange: (st: 'Todas' | PartnerProposal['status']) => void;
  onPaisFilterChange: (pais: 'Todos' | 'Brasil' | 'Chile' | 'Ambos') => void;
  onClearFilters: () => void;
  onInspectProposal: (prop: PartnerProposal) => void;
  onMarkInReview: (prop: PartnerProposal) => void;
  onAnalyzeAi: (prop: PartnerProposal) => void;
  onApproveImmediate: (prop: PartnerProposal) => void;
  onConvertAndEdit: (prop: PartnerProposal) => void;
  onReject: (prop: PartnerProposal) => void;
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

export const PartnerProposalsTab: React.FC<PartnerProposalsTabProps> = ({
  role,
  totalCount,
  filteredProposals,
  pipelineCounts,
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
  onMarkInReview,
  onAnalyzeAi,
  onApproveImmediate,
  onConvertAndEdit,
  onReject,
  onDelete,
}) => {
  return (
    <div className="space-y-4">
      {/* Barra de Filtros, Status e Alternância Lista / Pipeline Kanban */}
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
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#0B1220] rounded-lg overflow-x-auto border border-slate-200/70 dark:border-[#1E293B]">
            {(['Todas', ...PROPOSAL_PIPELINE_ORDER] as const).map((st) => {
              const count = st === 'Todas' ? pipelineCounts.total : pipelineCounts[st];
              const active = statusFilter === st;
              return (
                <button
                  key={st}
                  type="button"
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

          <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            Conversão: <strong className="text-slate-800 dark:text-slate-200">{pipelineCounts.conversionRatePct}%</strong>
          </p>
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
            Candidaturas enviadas em #/parceiros (aba Formulário de Candidatura) aparecem aqui automaticamente.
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
        /* PIPELINE KANBAN DE 4 ETAPAS */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5 items-start">
          {PROPOSAL_PIPELINE_ORDER.map((stage) => {
            const colItems = filteredProposals.filter((p) => p.status === stage);
            const headingTone =
              stage === 'Nova'
                ? 'text-[#0F3D91] dark:text-[#60A5FA]'
                : stage === 'Em Análise'
                  ? 'text-amber-700 dark:text-amber-400'
                  : stage === 'Aprovada'
                    ? 'text-[#146B43] dark:text-emerald-400'
                    : 'text-[#C82333] dark:text-red-400';

            return (
              <section
                key={stage}
                aria-label={`Coluna ${stage}`}
                className="bg-slate-50/80 dark:bg-[#0A111D] border border-slate-200 dark:border-[#1E293B] rounded-xl p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between px-1 pb-1 border-b border-slate-200/80 dark:border-[#1E293B]">
                  <h3 className={`text-xs font-bold ${headingTone}`}>{stage}</h3>
                  <span className="text-xs font-mono font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                    {colItems.length}
                  </span>
                </div>

                {colItems.length === 0 ? (
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 text-center py-6">
                    Sem propostas nesta etapa
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {colItems.map((p) => (
                      <article
                        key={p.id}
                        className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E293B] rounded-lg p-3 space-y-2 text-xs"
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

                        <div className="pt-2 border-t border-slate-100 dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-1.5">
                          <button
                            type="button"
                            onClick={() => onInspectProposal(p)}
                            className="px-2 py-1 rounded border border-slate-300 dark:border-[#24324A] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#192842]"
                          >
                            Abrir Triagem
                          </button>
                          {stage === 'Nova' && (
                            <button
                              type="button"
                              disabled={updatingProposalId === p.id}
                              onClick={() => onMarkInReview(p)}
                              className="px-2 py-1 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] font-semibold text-amber-800 dark:text-amber-300"
                            >
                              Analisar
                            </button>
                          )}
                          {stage === 'Em Análise' && (
                            <button
                              type="button"
                              disabled={approvingPropId !== null}
                              onClick={() => onApproveImmediate(p)}
                              className="px-2 py-1 rounded bg-[#146B43] text-[11px] font-semibold text-white"
                            >
                              Aprovar
                            </button>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        /* LISTA DE TRIAGEM EXECUTIVA */
        <div className="space-y-3">
          {filteredProposals.map((p) => {
            const safeLogo = sanitizePartnerImageUrl(p.logoUrl);
            const ageText = formatProposalAge(p.createdAt);
            const statusTone =
              p.status === 'Aprovada'
                ? 'text-[#146B43] dark:text-emerald-400'
                : p.status === 'Recusada'
                  ? 'text-[#C82333] dark:text-red-400'
                  : p.status === 'Em Análise'
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-[#0F3D91] dark:text-[#60A5FA]';

            return (
              <article
                key={p.id}
                className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E293B] rounded-xl p-4 sm:p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    {safeLogo && (
                      <div className="w-11 h-11 rounded-lg border border-slate-200 dark:border-[#24324A] bg-white flex items-center justify-center overflow-hidden shrink-0">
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
                        <span>{p.pais}{p.cidade ? ` (${p.cidade})` : ''}</span>
                        {' · '}
                        <span className="font-mono">{p.moeda}</span>
                        {' · '}
                        <strong className={statusTone}>{p.status}</strong>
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
                        Responsável: <strong className="font-semibold text-slate-800 dark:text-white">{p.responsavel}</strong> · {p.whatsapp} · {p.email}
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
                    {p.status === 'Nova' && (
                      <button
                        type="button"
                        disabled={updatingProposalId === p.id}
                        onClick={() => onMarkInReview(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700/80 bg-amber-50 dark:bg-amber-950/30 text-xs font-semibold text-amber-900 dark:text-amber-200 hover:bg-amber-100 disabled:opacity-50 whitespace-nowrap"
                      >
                        <Clock className="w-3.5 h-3.5" />
                        {updatingProposalId === p.id ? 'Movendo...' : 'Analisar'}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={aiPropLoadingId !== null}
                      onClick={() => onAnalyzeAi(p)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#111C30] text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#192842] disabled:opacity-50 whitespace-nowrap"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C77B]" />
                      {aiPropLoadingId === p.id ? aiPropProgress || 'Analisando...' : 'Avaliar IA'}
                    </button>
                    {p.status !== 'Aprovada' && (
                      <>
                        <button
                          type="button"
                          disabled={approvingPropId !== null}
                          onClick={() => onConvertAndEdit(p)}
                          title="Converter em parceiro editando antes de publicar"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#0F3D91]/40 dark:border-[#60A5FA]/40 text-xs font-semibold text-[#0F3D91] dark:text-[#93C5FD] hover:bg-slate-50 dark:hover:bg-[#16233B] whitespace-nowrap"
                        >
                          <Pencil className="w-3 h-3" />
                          Converter &amp; Editar
                        </button>
                        <button
                          type="button"
                          disabled={approvingPropId !== null}
                          onClick={() => onApproveImmediate(p)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#146B43] hover:bg-[#115a38] disabled:opacity-50 whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {approvingPropId === p.id ? 'Homologando...' : 'Aprovar e Publicar'}
                        </button>
                      </>
                    )}
                    {p.status !== 'Aprovada' && p.status !== 'Recusada' && (
                      <button
                        type="button"
                        onClick={() => onReject(p)}
                        className="px-2.5 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700/70 text-xs font-semibold text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 whitespace-nowrap"
                      >
                        Recusar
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
