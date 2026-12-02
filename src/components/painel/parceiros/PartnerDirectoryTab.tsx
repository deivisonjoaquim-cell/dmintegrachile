import React from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Award,
  Briefcase,
  Camera,
  Check,
  CheckCircle2,
  CopyPlus,
  Download,
  Eye,
  EyeOff,
  LayoutGrid,
  List,
  Lock,
  PanelRightOpen,
  Power,
  Search,
  Send,
  Star,
  Trash2,
} from 'lucide-react';
import type { Partner, PartnerTipo } from '../../../types/domain';
import {
  isPartnerPublishedPublicly,
  isRecruitmentPartner,
  PARTNER_CATEGORIES,
  PARTNER_TIPOS,
  resolvePartnerTipo,
} from '../../../utils/partnerHelpers';
import {
  evaluatePartnerCompleteness,
  type PartnerAdminSortBy,
} from '../../../utils/partnerAdminMetrics';
import {
  buildPartnerValidationSeals,
  resolvePartnerDisplayPhoto,
} from '../../../utils/trustedPartnersShowcase';
import { OptimizedImage } from '../../OptimizedImage';

export interface PartnerDirectoryTabProps {
  partners: Partner[];
  filteredPartners: Partner[];
  partnerTipoCounts: Map<'Todos' | PartnerTipo, number>;
  incompletePartnersCount: number;
  selectedPartnerIds: string[];
  allFilteredSelected: boolean;
  partnerSearch: string;
  partnerPaisFilter: 'Todos' | 'Brasil' | 'Chile' | 'Ambos';
  partnerCatFilter: string;
  partnerTipoFilter: 'Todos' | PartnerTipo;
  partnerMacroFilter: string;
  partnerVisibilityFilter: 'Todos' | 'publicados' | 'ocultos';
  partnerSortBy: PartnerAdminSortBy;
  partnerViewMode: 'cards' | 'tabela';
  hideCommissions: boolean;
  partnerIncompleteOnly: boolean;
  canDeletePartners: boolean;
  bulkActionLoading: boolean;
  bulkTipoTarget: PartnerTipo;
  togglingPartnerId: string | null;
  copiedReferralId: string | null;
  onSearchChange: (q: string) => void;
  onPaisFilterChange: (v: 'Todos' | 'Brasil' | 'Chile' | 'Ambos') => void;
  onCatFilterChange: (v: string) => void;
  onTipoFilterChange: (v: 'Todos' | PartnerTipo) => void;
  onClearMacroFilter: () => void;
  onVisibilityFilterChange: (v: 'Todos' | 'publicados' | 'ocultos') => void;
  onSortByChange: (v: PartnerAdminSortBy) => void;
  onViewModeChange: (v: 'cards' | 'tabela') => void;
  onToggleHideCommissions: () => void;
  onToggleIncompleteOnly: () => void;
  onClearAllFilters: () => void;
  onToggleSelectPartner: (id: string) => void;
  onToggleSelectAllFiltered: () => void;
  onClearSelection: () => void;
  onBulkTogglePublic: (approve: boolean) => void;
  onBulkTipoTargetChange: (t: PartnerTipo) => void;
  onBulkChangeTipo: (t: PartnerTipo) => void;
  onExportSelectedCsv: () => void;
  onBulkDelete: () => void;
  onTogglePartnerPublic: (partner: Partner) => void;
  onInspectPartner: (partner: Partner) => void;
  onEditPartner: (partner: Partner) => void;
  onDuplicatePartner: (partner: Partner) => void;
  onOpenValidationMedia: (partner: Partner) => void;
  onCopyReferral: (partner: Partner) => void;
  onDeletePartner: (partner: Partner) => void;
  onCreateHrPartner: () => void;
}

export const PartnerDirectoryTab: React.FC<PartnerDirectoryTabProps> = ({
  partners,
  filteredPartners,
  partnerTipoCounts,
  incompletePartnersCount,
  selectedPartnerIds,
  allFilteredSelected,
  partnerSearch,
  partnerPaisFilter,
  partnerCatFilter,
  partnerTipoFilter,
  partnerMacroFilter,
  partnerVisibilityFilter,
  partnerSortBy,
  partnerViewMode,
  hideCommissions,
  partnerIncompleteOnly,
  canDeletePartners,
  bulkActionLoading,
  bulkTipoTarget,
  togglingPartnerId,
  copiedReferralId,
  onSearchChange,
  onPaisFilterChange,
  onCatFilterChange,
  onTipoFilterChange,
  onClearMacroFilter,
  onVisibilityFilterChange,
  onSortByChange,
  onViewModeChange,
  onToggleHideCommissions,
  onToggleIncompleteOnly,
  onClearAllFilters,
  onToggleSelectPartner,
  onToggleSelectAllFiltered,
  onClearSelection,
  onBulkTogglePublic,
  onBulkTipoTargetChange,
  onBulkChangeTipo,
  onExportSelectedCsv,
  onBulkDelete,
  onTogglePartnerPublic,
  onInspectPartner,
  onEditPartner,
  onDuplicatePartner,
  onOpenValidationMedia,
  onCopyReferral,
  onDeletePartner,
  onCreateHrPartner,
}) => {
  const hasActiveFilters =
    partnerSearch.trim() !== '' ||
    partnerPaisFilter !== 'Todos' ||
    partnerCatFilter !== 'Todas' ||
    partnerTipoFilter !== 'Todos' ||
    partnerMacroFilter !== 'Todos' ||
    partnerVisibilityFilter !== 'Todos' ||
    partnerIncompleteOnly;

  return (
    <div className="space-y-4">
      {/* Segmentação por Tipo / Especialidade */}
      <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E293B] rounded-xl p-3.5 space-y-3">
        <div className="flex flex-wrap xl:flex-nowrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            {(['Todos', ...PARTNER_TIPOS] as const).map((tipo) => {
              const count = partnerTipoCounts.get(tipo) || 0;
              const active = partnerTipoFilter === tipo;
              const isRh = tipo === 'Recrutamento/RH';
              return (
                <button
                  key={tipo}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    onTipoFilterChange(tipo);
                    onClearMacroFilter();
                    onCatFilterChange('Todas');
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap tabular-nums ${
                    active
                      ? 'bg-[#070E1C] dark:bg-[#E5C77B] text-white dark:text-[#070E1C] border-[#070E1C] dark:border-[#E5C77B]'
                      : isRh
                        ? 'bg-[#0F3D91]/8 dark:bg-[#0F3D91]/20 border-[#0F3D91]/40 dark:border-[#60A5FA]/40 text-[#0F3D91] dark:text-[#93C5FD] hover:bg-[#0F3D91]/15'
                        : 'bg-slate-50 dark:bg-[#0B1220] border-slate-200 dark:border-[#1E293B] text-slate-700 dark:text-slate-300 hover:border-slate-400'
                  }`}
                >
                  {isRh && <Briefcase className="w-3 h-3 shrink-0" />}
                  <span>{tipo === 'Todos' ? 'Todos' : tipo}</span>
                  <span className="font-mono text-[10px] opacity-80">({count})</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onCreateHrPartner}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0F3D91] hover:bg-[#0c3174] text-white text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ml-auto"
          >
            <Briefcase className="w-3.5 h-3.5 text-[#E5C77B]" />
            + Empresa de RH
          </button>
        </div>

        {/* Busca & Controles Secundários */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 pt-2.5 border-t border-slate-100 dark:border-[#1E293B]">
          <div className="lg:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Buscar parceiro na rede"
              value={partnerSearch}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Buscar por nome, cidade, selo, contato ou comissão..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-slate-900 dark:text-white text-xs placeholder:text-slate-400"
            />
          </div>

          <select
            aria-label="Filtrar por país"
            value={partnerPaisFilter}
            onChange={(e) => onPaisFilterChange(e.target.value as typeof partnerPaisFilter)}
            className="lg:col-span-2 px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-slate-800 dark:text-slate-100 text-xs"
          >
            <option value="Todos">País: Todos</option>
            <option value="Brasil">Brasil</option>
            <option value="Chile">Chile</option>
            <option value="Ambos">Brasil &amp; Chile</option>
          </select>

          <select
            aria-label="Filtrar por categoria"
            value={partnerCatFilter}
            onChange={(e) => onCatFilterChange(e.target.value)}
            className="lg:col-span-3 px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-slate-800 dark:text-slate-100 text-xs"
          >
            <option value="Todas">Categoria: Todas</option>
            {PARTNER_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrar por visibilidade na vitrine"
            value={partnerVisibilityFilter}
            onChange={(e) => onVisibilityFilterChange(e.target.value as typeof partnerVisibilityFilter)}
            className="lg:col-span-2 px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-slate-800 dark:text-slate-100 text-xs"
          >
            <option value="Todos">Vitrine: Todos</option>
            <option value="publicados">Publicados</option>
            <option value="ocultos">Ocultos / Análise</option>
          </select>
        </div>

        {/* Linha de Ordenação, Privacidade e Alternância Tabela / Grade */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-[#1E293B]">
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
              <span className="sr-only">Ordenar parceiros por</span>
              <select
                value={partnerSortBy}
                onChange={(e) => onSortByChange(e.target.value as PartnerAdminSortBy)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-slate-800 dark:text-slate-100 text-xs"
              >
                <option value="avaliacao">Ordenar: Melhor avaliação</option>
                <option value="publicados">Ordenar: Publicados primeiro</option>
                <option value="completude">Ordenar: Maior completude</option>
                <option value="recentes">Ordenar: Atualizados recentemente</option>
                <option value="nome">Ordenar: Nome (A–Z)</option>
              </select>
            </label>

            <button
              type="button"
              onClick={onToggleIncompleteOnly}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap tabular-nums ${
                partnerIncompleteOnly
                  ? 'border-amber-400 dark:border-amber-600 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200'
                  : 'border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#16233B]'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              Incompletos (&lt;80%) ({incompletePartnersCount})
            </button>

            <button
              type="button"
              onClick={onToggleHideCommissions}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                hideCommissions
                  ? 'border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200'
                  : 'border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#16233B]'
              }`}
              title="Oculta valores de comissão ao compartilhar a tela"
            >
              {hideCommissions ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {hideCommissions ? 'Comissões ocultas' : 'Ocultar comissões'}
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={onClearAllFilters}
                className="text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline px-1.5"
              >
                Limpar filtros
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {filteredPartners.length} de {partners.length} parceiro(s)
            </span>
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-[#1E293B] bg-slate-100 dark:bg-[#0B1220] p-0.5">
              <button
                type="button"
                aria-pressed={partnerViewMode === 'tabela'}
                onClick={() => onViewModeChange('tabela')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                  partnerViewMode === 'tabela'
                    ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                Tabela
              </button>
              <button
                type="button"
                aria-pressed={partnerViewMode === 'cards'}
                onClick={() => onViewModeChange('cards')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                  partnerViewMode === 'cards'
                    ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Grade
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Barra Contextual de Seleção em Lote */}
      {selectedPartnerIds.length > 0 && (
        <div className="rounded-xl border border-[#0F3D91]/40 dark:border-[#60A5FA]/40 bg-[#F3F7FD] dark:bg-[#0D1E36] p-3 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-[#0F3D91] dark:text-[#93C5FD] tabular-nums">
              {selectedPartnerIds.length} selecionado(s)
            </span>
            <button
              type="button"
              onClick={onClearSelection}
              className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:underline"
            >
              Limpar seleção
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={bulkActionLoading}
              onClick={() => onBulkTogglePublic(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#146B43] hover:bg-[#115a38] text-white font-semibold disabled:opacity-50 whitespace-nowrap"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Aprovar na Vitrine
            </button>
            <button
              type="button"
              disabled={bulkActionLoading}
              onClick={() => onBulkTogglePublic(false)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-400 dark:border-amber-700 bg-white dark:bg-[#0D1422] text-amber-800 dark:text-amber-300 font-semibold hover:bg-amber-50 dark:hover:bg-amber-950/40 disabled:opacity-50 whitespace-nowrap"
            >
              <Power className="w-3.5 h-3.5" />
              Desabilitar
            </button>

            <div className="inline-flex items-center gap-1 bg-white dark:bg-[#0D1422] border border-slate-300 dark:border-[#24324A] rounded-lg px-1.5 py-0.5">
              <select
                aria-label="Novo tipo de parceiro em lote"
                value={bulkTipoTarget}
                onChange={(e) => onBulkTipoTargetChange(e.target.value as PartnerTipo)}
                className="bg-transparent text-xs text-slate-800 dark:text-slate-100 py-1 pr-1 outline-none"
              >
                {PARTNER_TIPOS.map((tipo) => (
                  <option key={tipo} value={tipo}>
                    {tipo}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={bulkActionLoading}
                onClick={() => onBulkChangeTipo(bulkTipoTarget)}
                className="px-2 py-1 rounded-md bg-slate-900 dark:bg-[#E5C77B] text-white dark:text-[#070E1C] text-[11px] font-semibold disabled:opacity-50 whitespace-nowrap"
              >
                Alterar Tipo
              </button>
            </div>

            <button
              type="button"
              disabled={bulkActionLoading}
              onClick={onExportSelectedCsv}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0D1422] text-slate-800 dark:text-slate-100 font-semibold hover:bg-slate-50 dark:hover:bg-[#16233B] whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </button>

            {canDeletePartners && (
              <button
                type="button"
                disabled={bulkActionLoading}
                onClick={onBulkDelete}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-[#C82333] dark:text-red-300 font-semibold hover:bg-red-100 dark:hover:bg-red-950/60 disabled:opacity-50 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Excluir ({selectedPartnerIds.length})
              </button>
            )}
          </div>
        </div>
      )}

      {/* Lista Vazia */}
      {filteredPartners.length === 0 ? (
        <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E293B] rounded-xl p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            {partners.length === 0
              ? 'Nenhum parceiro cadastrado ainda.'
              : 'Nenhum parceiro corresponde aos filtros aplicados.'}
          </p>
          {partners.length > 0 && (
            <button
              type="button"
              onClick={onClearAllFilters}
              className="text-xs font-semibold text-[var(--color-primary)] dark:text-[#60A5FA] hover:underline"
            >
              Limpar filtros
            </button>
          )}
        </div>
      ) : partnerViewMode === 'tabela' ? (
        /* TABELA EXECUTIVA COMPACTA */
        <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E293B] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#1E293B] bg-slate-50 dark:bg-[#0B1220] text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3 pl-3 pr-1.5 w-8">
                    <input
                      type="checkbox"
                      aria-label="Selecionar todos os parceiros filtrados"
                      checked={allFilteredSelected}
                      onChange={onToggleSelectAllFiltered}
                      className="rounded border-slate-300 dark:border-slate-600"
                    />
                  </th>
                  <th className="py-3 px-2.5 font-semibold">Parceiro</th>
                  <th className="py-3 px-2.5 font-semibold">Atuação</th>
                  <th className="py-3 px-2.5 font-semibold">Comissão</th>
                  <th className="py-3 px-2 font-semibold">Selos</th>
                  <th className="py-3 px-2 font-semibold">Vitrine</th>
                  <th className="py-3 px-2 font-semibold">Ficha</th>
                  <th className="py-3 pl-2 pr-3 font-semibold text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1E293B]">
                {filteredPartners.map((p) => {
                  const published = isPartnerPublishedPublicly(p);
                  const comp = evaluatePartnerCompleteness(p);
                  const photo = resolvePartnerDisplayPhoto(p);
                  const seals = buildPartnerValidationSeals(p, 'pt-BR');
                  const tipo = resolvePartnerTipo(p);
                  const isSelected = selectedPartnerIds.includes(p.id);

                  return (
                    <tr
                      key={p.id}
                      className={`transition-colors ${
                        isSelected
                          ? 'bg-[#F3F7FD] dark:bg-[#0F2442]/60'
                          : 'hover:bg-slate-50/80 dark:hover:bg-[#111C30]/70'
                      }`}
                    >
                      <td className="py-2.5 pl-3 pr-1.5">
                        <input
                          type="checkbox"
                          aria-label={`Selecionar parceiro ${p.nome}`}
                          checked={isSelected}
                          onChange={() => onToggleSelectPartner(p.id)}
                          className="rounded border-slate-300 dark:border-slate-600"
                        />
                      </td>
                      <td className="py-2.5 px-2.5 max-w-[215px]">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onInspectPartner(p)}
                            aria-label={`Inspecionar parceiro ${p.nome}`}
                            className="w-8 h-8 rounded-lg border border-slate-200 dark:border-[#24324A] overflow-hidden shrink-0 bg-slate-900"
                          >
                            <img
                              src={photo.url}
                              alt={p.nome}
                              className={
                                photo.source === 'logo'
                                  ? 'w-full h-full object-contain bg-white p-1'
                                  : 'w-full h-full object-cover object-top'
                              }
                            />
                          </button>
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => onInspectPartner(p)}
                              className="font-bold text-slate-900 dark:text-white hover:text-[#0F3D91] dark:hover:text-[#60A5FA] truncate block max-w-full text-left"
                            >
                              {p.nome}
                            </button>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              <span className="font-semibold text-[#0F3D91] dark:text-[#60A5FA]">{tipo}</span>
                              {' · '}
                              <span>{p.categoria}</span>
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-2.5 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        <span>{p.pais}</span>
                        {p.cidadeRegiao && (
                          <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[125px]">
                            {p.cidadeRegiao}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 max-w-[145px]">
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                          {hideCommissions ? (
                            <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                              <Lock className="w-3 h-3" /> Oculta ({p.moedaNegociacao})
                            </span>
                          ) : (
                            p.tabelaValoresComissao || `${p.moedaNegociacao} · Não informada`
                          )}
                        </p>
                      </td>
                      <td className="py-2.5 px-2">
                        <button
                          type="button"
                          title="Editar selos de validação e foto"
                          onClick={() => onOpenValidationMedia(p)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[#C9A86A]/60 bg-amber-50/50 dark:bg-amber-950/20 text-[11px] font-semibold text-[#8C6D14] dark:text-[#E5C77B] hover:bg-amber-100/70 dark:hover:bg-amber-950/60 whitespace-nowrap tabular-nums"
                        >
                          <Camera className="w-3 h-3" />
                          {seals.length}
                        </button>
                      </td>
                      <td className="py-2.5 px-2">
                        <button
                          type="button"
                          disabled={togglingPartnerId === p.id}
                          onClick={() => onTogglePartnerPublic(p)}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-semibold whitespace-nowrap transition-colors disabled:opacity-50 ${
                            published
                              ? 'border-emerald-200 dark:border-emerald-800/80 bg-emerald-50 dark:bg-emerald-950/30 text-[#146B43] dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/50'
                              : 'border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-slate-700 dark:text-slate-200 hover:border-[#146B43] hover:text-[#146B43]'
                          }`}
                        >
                          {published ? <CheckCircle2 className="w-3 h-3" /> : <Power className="w-3 h-3" />}
                          {togglingPartnerId === p.id
                            ? 'Salvando...'
                            : published
                              ? 'Publicado'
                              : 'Aprovar'}
                        </button>
                      </td>
                      <td className="py-2.5 px-2 font-mono tabular-nums whitespace-nowrap">
                        <span
                          className={`text-[11px] font-semibold ${
                            comp.scorePct >= 80
                              ? 'text-[#146B43] dark:text-emerald-400'
                              : comp.scorePct >= 50
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-[#C82333] dark:text-red-400'
                          }`}
                        >
                          {comp.scorePct}%
                        </span>
                        <span className="text-slate-400 mx-1">·</span>
                        <span className="text-[11px] text-slate-600 dark:text-slate-300 inline-flex items-center gap-0.5">
                          <Star className="w-3 h-3 fill-[#C8A236] text-[#C8A236]" />
                          {Number(p.avaliacao || 5).toFixed(1)}
                        </span>
                      </td>
                      <td className="py-2.5 pl-2 pr-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onInspectPartner(p)}
                            title="Abrir ficha completa e condições internas"
                            aria-label={`Abrir detalhes de ${p.nome}`}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-300 dark:border-[#24324A] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#192842]"
                          >
                            <PanelRightOpen className="w-3 h-3 text-[#0F3D91] dark:text-[#60A5FA]" />
                            Detalhes
                          </button>
                          <button
                            type="button"
                            onClick={() => onCopyReferral(p)}
                            title="Copiar indicação com aviso de escopo"
                            aria-label={`Indicar ${p.nome}`}
                            className="p-1.5 rounded-md border border-slate-300 dark:border-[#24324A] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#192842]"
                          >
                            {copiedReferralId === p.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Send className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditPartner(p)}
                            className="px-2 py-1 rounded-md border border-slate-300 dark:border-[#24324A] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#192842]"
                          >
                            Editar
                          </button>
                          {canDeletePartners && (
                            <button
                              type="button"
                              onClick={() => onDeletePartner(p)}
                              aria-label={`Excluir parceiro ${p.nome}`}
                              className="p-1.5 rounded-md border border-red-200 dark:border-red-900/70 text-[#C82333] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* MODO GRADE LIMPO (SINGLE-ELEVATION, ZERO CARDS ANINHADOS) */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {filteredPartners.map((p) => {
            const published = isPartnerPublishedPublicly(p);
            const displayPhoto = resolvePartnerDisplayPhoto(p);
            const tipo = resolvePartnerTipo(p);
            const comp = evaluatePartnerCompleteness(p);
            const isRh = isRecruitmentPartner(p);
            const isSelected = selectedPartnerIds.includes(p.id);

            return (
              <article
                key={p.id}
                className={`bg-white dark:bg-[#0D1422] border rounded-xl p-4 flex flex-col justify-between gap-3 transition-colors ${
                  isSelected
                    ? 'border-[#0F3D91] dark:border-[#60A5FA] bg-[#F8FAFE] dark:bg-[#0F213B]'
                    : 'border-slate-200 dark:border-[#1E293B]'
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    aria-label={`Selecionar parceiro ${p.nome}`}
                    checked={isSelected}
                    onChange={() => onToggleSelectPartner(p.id)}
                    className="mt-1 rounded border-slate-300 dark:border-slate-600 shrink-0"
                  />

                  <button
                    type="button"
                    onClick={() => onInspectPartner(p)}
                    className="w-12 h-12 rounded-xl border border-slate-200 dark:border-[#24324A] bg-slate-900 overflow-hidden shrink-0"
                    aria-label={`Ver detalhes de ${p.nome}`}
                  >
                    <OptimizedImage
                      src={displayPhoto.url}
                      alt={p.nome}
                      sizes="48px"
                      containerClassName="relative w-full h-full flex items-center justify-center"
                      className={
                        displayPhoto.source === 'logo'
                          ? 'max-w-full max-h-full object-contain bg-white p-1'
                          : 'w-full h-full object-cover object-top'
                      }
                    />
                  </button>

                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      <span
                        className={`font-bold ${
                          isRh
                            ? 'text-[#0F3D91] dark:text-[#60A5FA]'
                            : 'text-[#8C6D14] dark:text-[#E5C77B]'
                        }`}
                      >
                        {tipo}
                      </span>
                      {' · '}
                      <span>{p.pais}{p.cidadeRegiao ? ` (${p.cidadeRegiao})` : ''}</span>
                      {' · '}
                      <span className="font-mono tabular-nums">{comp.scorePct}%</span>
                    </p>
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onInspectPartner(p)}
                        className="text-sm font-bold text-slate-900 dark:text-white hover:text-[#0F3D91] dark:hover:text-[#60A5FA] text-left truncate"
                      >
                        {p.nome}
                      </button>
                      <span className="text-xs font-mono font-semibold text-slate-700 dark:text-slate-200 tabular-nums inline-flex items-center gap-1 shrink-0">
                        <Star className="w-3.5 h-3.5 fill-[#C8A236] text-[#C8A236]" />
                        {Number(p.avaliacao || 5).toFixed(1)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                      {p.descricaoPublica || p.categoria}
                    </p>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-slate-100 dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <Lock className="w-3 h-3 shrink-0" />
                    <span className="truncate max-w-[200px]">
                      {hideCommissions
                        ? `Comissão oculta (${p.moedaNegociacao})`
                        : p.tabelaValoresComissao || `${p.moedaNegociacao} sem regra`}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={togglingPartnerId === p.id}
                      onClick={() => onTogglePartnerPublic(p)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-semibold whitespace-nowrap ${
                        published
                          ? 'border-emerald-200 dark:border-emerald-800/80 bg-emerald-50 dark:bg-emerald-950/30 text-[#146B43] dark:text-emerald-300'
                          : 'border-slate-300 dark:border-[#24324A] text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {published ? 'Publicado' : 'Aprovar'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenValidationMedia(p)}
                      title="Editar Selos & Foto"
                      aria-label={`Selos e foto de ${p.nome}`}
                      className="p-1.5 rounded-md border border-slate-300 dark:border-[#24324A] text-[#8C6D14] dark:text-[#E5C77B] hover:bg-slate-50 dark:hover:bg-[#192842]"
                    >
                      <Award className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicatePartner(p)}
                      title="Duplicar cadastro"
                      aria-label={`Duplicar ${p.nome}`}
                      className="p-1.5 rounded-md border border-slate-300 dark:border-[#24324A] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#192842]"
                    >
                      <CopyPlus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onInspectPartner(p)}
                      className="px-2.5 py-1 rounded-md border border-slate-300 dark:border-[#24324A] text-[11px] font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#192842]"
                    >
                      Detalhes
                    </button>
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
