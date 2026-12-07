import React from 'react';
import {
  Award,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  Eye,
  EyeOff,
  LayoutGrid,
  Link2,
  List,
  MapPin,
  MessageSquare,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { Partner, PartnerTipo } from '../../../types/domain';
import {
  getPartnerMacroGroupLabel,
  isPartnerPublishedPublicly,
  PARTNER_CATEGORIES,
  PARTNER_TIPOS,
  resolvePartnerTipo,
  type PartnerMacroGroupId,
} from '../../../utils/partnerHelpers';
import {
  buildPartnerWhatsappDirectUrl,
  evaluatePartnerCompleteness,
  type PartnerAdminSortBy,
  type PartnerStatusFilter,
  type PartnerVisibilityFilter,
} from '../../../utils/partnerAdminMetrics';
import { PartnerAvatar } from './PartnerAvatar';

export interface PartnerDirectoryTabProps {
  partners: Partner[];
  filteredPartners: Partner[];
  partnerTipoCounts: Map<'Todos' | PartnerTipo, number>;
  incompletePartnersCount: number;
  readyToPublishHiddenCount?: number;
  selectedPartnerIds: string[];
  allFilteredSelected: boolean;
  partnerSearch: string;
  partnerPaisFilter: 'Todos' | 'Brasil' | 'Chile' | 'Ambos';
  partnerCatFilter: string;
  partnerTipoFilter: 'Todos' | PartnerTipo;
  partnerMacroFilter: PartnerMacroGroupId;
  partnerStatusFilter: PartnerStatusFilter;
  partnerVisibilityFilter: PartnerVisibilityFilter;
  partnerSortBy: PartnerAdminSortBy;
  partnerViewMode: 'cards' | 'tabela';
  hideCommissions: boolean;
  partnerIncompleteOnly: boolean;
  partnerReadyToPublishOnly?: boolean;
  canDeletePartners: boolean;
  bulkActionLoading: boolean;
  bulkTipoTarget: PartnerTipo;
  togglingPartnerId: string | null;
  copiedReferralId: string | null;
  copiedPublicLinkId?: string | null;
  onSearchChange: (value: string) => void;
  onPaisFilterChange: (value: 'Todos' | 'Brasil' | 'Chile' | 'Ambos') => void;
  onCatFilterChange: (value: string) => void;
  onTipoFilterChange: (value: 'Todos' | PartnerTipo) => void;
  onStatusFilterChange: (value: PartnerStatusFilter) => void;
  onClearMacroFilter: () => void;
  onVisibilityFilterChange: (value: PartnerVisibilityFilter) => void;
  onSortByChange: (value: PartnerAdminSortBy) => void;
  onViewModeChange: (mode: 'cards' | 'tabela') => void;
  onToggleHideCommissions: () => void;
  onToggleIncompleteOnly: () => void;
  onToggleReadyToPublishOnly?: () => void;
  onClearAllFilters: () => void;
  onToggleSelectPartner: (id: string) => void;
  onToggleSelectAllFiltered: () => void;
  onClearSelection: () => void;
  onBulkTogglePublic: (approve: boolean) => void;
  onBulkTipoTargetChange: (tipo: PartnerTipo) => void;
  onBulkChangeTipo: (tipo: PartnerTipo) => void;
  onExportSelectedCsv: () => void;
  onBulkDelete: () => void;
  onTogglePartnerPublic: (partner: Partner) => void;
  onInspectPartner: (partner: Partner) => void;
  onEditPartner: (partner: Partner) => void;
  onCompleteMissingPartner?: (partner: Partner) => void;
  onDuplicatePartner: (partner: Partner) => void;
  onOpenValidationMedia: (partner: Partner) => void;
  onCopyReferral: (partner: Partner) => void;
  onCopyPublicLink?: (partner: Partner) => void;
  onDeletePartner: (partner: Partner) => void;
}

function getStatusTextClass(status: Partner['statusHomologacao']): string {
  if (status === 'Ativo/Indicado') return 'text-[#146B43] dark:text-emerald-400';
  if (status === 'Em Análise') return 'text-amber-700 dark:text-amber-300';
  return 'text-slate-500 dark:text-slate-400';
}

function getCompletenessTextClass(scorePct: number): string {
  if (scorePct >= 80) return 'text-[#146B43] dark:text-emerald-400';
  if (scorePct >= 50) return 'text-amber-700 dark:text-amber-300';
  return 'text-[#C82333] dark:text-red-400';
}

export const PartnerDirectoryTab: React.FC<PartnerDirectoryTabProps> = ({
  partners,
  filteredPartners,
  partnerTipoCounts,
  incompletePartnersCount,
  readyToPublishHiddenCount = 0,
  selectedPartnerIds,
  allFilteredSelected,
  partnerSearch,
  partnerPaisFilter,
  partnerCatFilter,
  partnerTipoFilter,
  partnerMacroFilter,
  partnerStatusFilter,
  partnerVisibilityFilter,
  partnerSortBy,
  partnerViewMode,
  hideCommissions,
  partnerIncompleteOnly,
  partnerReadyToPublishOnly = false,
  canDeletePartners,
  bulkActionLoading,
  bulkTipoTarget,
  togglingPartnerId,
  copiedReferralId,
  copiedPublicLinkId = null,
  onSearchChange,
  onPaisFilterChange,
  onCatFilterChange,
  onTipoFilterChange,
  onStatusFilterChange,
  onClearMacroFilter,
  onVisibilityFilterChange,
  onSortByChange,
  onViewModeChange,
  onToggleHideCommissions,
  onToggleIncompleteOnly,
  onToggleReadyToPublishOnly,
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
  onCompleteMissingPartner,
  onDuplicatePartner,
  onOpenValidationMedia,
  onCopyReferral,
  onCopyPublicLink,
  onDeletePartner,
}) => {
  const hasActiveFilters = Boolean(
    partnerSearch.trim() ||
      partnerPaisFilter !== 'Todos' ||
      partnerCatFilter !== 'Todas' ||
      partnerTipoFilter !== 'Todos' ||
      partnerMacroFilter !== 'Todos' ||
      partnerStatusFilter !== 'Todos' ||
      partnerVisibilityFilter !== 'Todos' ||
      partnerIncompleteOnly ||
      partnerReadyToPublishOnly,
  );

  return (
    <div className="space-y-4">
      {/* Barra de Busca e Filtros (2 linhas limpas) */}
      <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E293B] rounded-xl divide-y divide-slate-100 dark:divide-[#1E293B]">
        {/* Linha 1: Busca + Seletores Principais + Alternador Tabela/Grade */}
        <div className="p-3.5 flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={partnerSearch}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Buscar por nome, cidade, WhatsApp, selo ou comissão..."
              aria-label="Buscar parceiros"
              className="w-full pl-9 pr-8 py-2 rounded-lg border border-slate-200 dark:border-[#24324A] bg-slate-50/50 dark:bg-[#0B1220] text-xs text-slate-900 dark:text-white focus:outline-none focus:bg-white dark:focus:bg-[#0D1422] focus:border-[#0F3D91] dark:focus:border-[#60A5FA]"
            />
            {partnerSearch && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Limpar busca"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={partnerStatusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value as PartnerStatusFilter)}
            aria-label="Filtrar por homologação"
            className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-xs text-slate-800 dark:text-slate-200"
          >
            <option value="Todos">Status: Todos</option>
            <option value="Ativo/Indicado">Ativo/Indicado</option>
            <option value="Em Análise">Em Análise</option>
            <option value="Não Indicado/Suspenso">Suspenso</option>
          </select>

          <select
            value={partnerPaisFilter}
            onChange={(e) => onPaisFilterChange(e.target.value as 'Todos' | 'Brasil' | 'Chile' | 'Ambos')}
            aria-label="Filtrar por país"
            className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-xs text-slate-800 dark:text-slate-200"
          >
            <option value="Todos">País: Todos</option>
            <option value="Chile">Chile</option>
            <option value="Brasil">Brasil</option>
            <option value="Ambos">Brasil &amp; Chile</option>
          </select>

          <select
            value={partnerCatFilter}
            onChange={(e) => onCatFilterChange(e.target.value)}
            aria-label="Filtrar por categoria"
            className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-xs text-slate-800 dark:text-slate-200 max-w-[180px]"
          >
            <option value="Todas">Categoria: Todas</option>
            {PARTNER_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={partnerVisibilityFilter}
            onChange={(e) => onVisibilityFilterChange(e.target.value as PartnerVisibilityFilter)}
            aria-label="Filtrar por visibilidade na vitrine"
            className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-xs text-slate-800 dark:text-slate-200"
          >
            <option value="Todos">Vitrine: Todos</option>
            <option value="publicados">Publicados</option>
            <option value="ocultos">Ocultos</option>
          </select>

          <select
            value={partnerSortBy}
            onChange={(e) => onSortByChange(e.target.value as PartnerAdminSortBy)}
            aria-label="Ordenar parceiros"
            className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-xs text-slate-800 dark:text-slate-200"
          >
            <option value="avaliacao">Nota (maior)</option>
            <option value="publicados">Publicados primeiro</option>
            <option value="completude">Completude</option>
            <option value="recentes">Mais recentes</option>
            <option value="nome">Nome (A–Z)</option>
          </select>

          <div className="inline-flex rounded-lg border border-slate-200 dark:border-[#24324A] overflow-hidden shrink-0">
            <button
              type="button"
              onClick={() => onViewModeChange('tabela')}
              aria-pressed={partnerViewMode === 'tabela'}
              className={`inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                partnerViewMode === 'tabela'
                  ? 'bg-[#0F3D91] text-white'
                  : 'bg-white dark:bg-[#0B1220] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#16233B]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              Tabela
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('cards')}
              aria-pressed={partnerViewMode === 'cards'}
              className={`inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                partnerViewMode === 'cards'
                  ? 'bg-[#0F3D91] text-white'
                  : 'bg-white dark:bg-[#0B1220] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#16233B]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Grade
            </button>
          </div>
        </div>

        {/* Linha 2: Segmentação por Tipo + Utilitários */}
        <div className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
            {(['Todos', ...PARTNER_TIPOS] as const).map((tipo) => {
              const active = partnerTipoFilter === tipo;
              const count = partnerTipoCounts.get(tipo) ?? 0;
              return (
                <button
                  key={tipo}
                  type="button"
                  onClick={() => onTipoFilterChange(tipo)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors tabular-nums ${
                    active
                      ? 'bg-[#0F3D91]/10 dark:bg-[#60A5FA]/15 text-[#0F3D91] dark:text-[#93C5FD] font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#16233B] hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {tipo} <span className="opacity-70">{count}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs shrink-0">
            {onToggleReadyToPublishOnly && (readyToPublishHiddenCount > 0 || partnerReadyToPublishOnly) && (
              <button
                type="button"
                onClick={onToggleReadyToPublishOnly}
                className={`inline-flex items-center gap-1.5 font-medium transition-colors tabular-nums whitespace-nowrap ${
                  partnerReadyToPublishOnly
                    ? 'text-[#146B43] dark:text-emerald-400 font-semibold underline underline-offset-4'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Prontos p/ publicar ({readyToPublishHiddenCount})
              </button>
            )}

            <button
              type="button"
              onClick={onToggleIncompleteOnly}
              className={`inline-flex items-center gap-1.5 font-medium transition-colors tabular-nums whitespace-nowrap ${
                partnerIncompleteOnly
                  ? 'text-amber-700 dark:text-amber-300 font-semibold underline underline-offset-4'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Incompletos ({incompletePartnersCount})
            </button>

            <button
              type="button"
              onClick={onToggleHideCommissions}
              className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 font-medium"
            >
              {hideCommissions ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              {hideCommissions ? 'Mostrar comissões' : 'Ocultar comissões'}
            </button>

            <span className="text-slate-500 dark:text-slate-400 tabular-nums">
              {filteredPartners.length} de {partners.length}
            </span>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={onClearAllFilters}
                className="text-[#0F3D91] dark:text-[#60A5FA] font-semibold hover:underline"
              >
                Limpar
              </button>
            )}
          </div>
        </div>

        {/* Faixa explícita quando filtrado por Pilar do Ecossistema */}
        {partnerMacroFilter !== 'Todos' && (
          <div className="px-3.5 py-2 bg-[#0F3D91]/5 dark:bg-[#0F3D91]/20 flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-700 dark:text-slate-200">
              Exibindo parceiros do pilar{' '}
              <strong className="font-semibold text-[#0F3D91] dark:text-[#93C5FD]">
                {getPartnerMacroGroupLabel(partnerMacroFilter, 'pt-BR')}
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

      {/* Barra de Ações em Lote */}
      {selectedPartnerIds.length > 0 && (
        <div className="bg-[#0B1628] text-white rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold tabular-nums">
              {selectedPartnerIds.length} selecionado(s)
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
              onClick={() => onBulkTogglePublic(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#146B43] hover:bg-[#115a38] text-white text-xs font-semibold disabled:opacity-50"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Publicar
            </button>
            <button
              type="button"
              disabled={bulkActionLoading}
              onClick={() => onBulkTogglePublic(false)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-xs font-semibold disabled:opacity-50"
            >
              <EyeOff className="w-3.5 h-3.5" />
              Ocultar
            </button>

            <div className="inline-flex items-center gap-1.5 pl-2 border-l border-white/15">
              <select
                value={bulkTipoTarget}
                onChange={(e) => onBulkTipoTargetChange(e.target.value as PartnerTipo)}
                aria-label="Novo tipo para parceiros selecionados"
                className="px-2 py-1.5 rounded-lg bg-[#152036] border border-white/15 text-xs text-white"
              >
                {PARTNER_TIPOS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={bulkActionLoading}
                onClick={() => onBulkChangeTipo(bulkTipoTarget)}
                className="px-2.5 py-1.5 rounded-lg bg-[#0F3D91] hover:bg-[#0c3174] text-white text-xs font-semibold disabled:opacity-50"
              >
                Aplicar tipo
              </button>
            </div>

            <button
              type="button"
              onClick={onExportSelectedCsv}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </button>

            {canDeletePartners && (
              <button
                type="button"
                disabled={bulkActionLoading}
                onClick={onBulkDelete}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#C82333] hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Excluir
              </button>
            )}
          </div>
        </div>
      )}

      {/* Estado Vazio */}
      {filteredPartners.length === 0 ? (
        <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E293B] rounded-xl p-10 text-center space-y-2.5">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            Nenhum parceiro encontrado com os filtros atuais
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Ajuste os filtros de busca ou cadastre um novo parceiro para ampliar a rede.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onClearAllFilters}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#24324A] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#16233B]"
            >
              Limpar filtros
            </button>
          )}
        </div>
      ) : partnerViewMode === 'tabela' ? (
        /* Visão Tabela */
        <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E293B] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#1E293B] bg-slate-50/70 dark:bg-[#0B1220] text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <th className="py-3 pl-4 pr-2 w-10">
                    <input
                      type="checkbox"
                      checked={allFilteredSelected}
                      onChange={onToggleSelectAllFiltered}
                      aria-label="Selecionar todos os parceiros filtrados"
                      className="rounded border-slate-300 dark:border-slate-600"
                    />
                  </th>
                  <th className="py-3 px-3">Parceiro</th>
                  <th className="py-3 px-3">Área &amp; Local</th>
                  <th className="py-3 px-3">Vitrine</th>
                  <th className="py-3 px-3">Nota / Ficha</th>
                  <th className="py-3 px-3">Comissão interna</th>
                  <th className="py-3 pl-3 pr-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1E293B] text-xs">
                {filteredPartners.map((partner) => {
                  const published = isPartnerPublishedPublicly(partner);
                  const completeness = evaluatePartnerCompleteness(partner);
                  const tipo = resolvePartnerTipo(partner);
                  const selected = selectedPartnerIds.includes(partner.id);
                  const sealsCount = Array.isArray(partner.selosValidacao)
                    ? partner.selosValidacao.length
                    : 0;
                  const missingTooltip =
                    completeness.missingLabels.length > 0
                      ? `Faltam: ${completeness.missingLabels.join(', ')}`
                      : 'Ficha completa';

                  return (
                    <tr
                      key={partner.id}
                      className={`transition-colors ${
                        selected
                          ? 'bg-[#0F3D91]/5 dark:bg-[#0F3D91]/15'
                          : 'hover:bg-slate-50/70 dark:hover:bg-[#111C30]/60'
                      }`}
                    >
                      <td className="py-3.5 pl-4 pr-2 align-middle">
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => onToggleSelectPartner(partner.id)}
                          aria-label={`Selecionar ${partner.nome}`}
                          className="rounded border-slate-300 dark:border-slate-600"
                        />
                      </td>

                      <td className="py-3.5 px-3 align-middle max-w-[230px]">
                        <button
                          type="button"
                          onClick={() => onInspectPartner(partner)}
                          className="flex items-center gap-2.5 text-left group min-w-0 max-w-full"
                        >
                          <PartnerAvatar
                            name={partner.nome}
                            fotoProfissionalUrl={partner.fotoProfissionalUrl}
                            logoUrl={partner.logoUrl}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 dark:text-white group-hover:text-[#0F3D91] dark:group-hover:text-[#60A5FA] truncate">
                              {partner.nome}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {partner.contato || partner.whatsapp || partner.email || 'Sem contato principal'}
                            </p>
                          </div>
                        </button>
                      </td>

                      <td className="py-3.5 px-3 align-middle max-w-[210px]">
                        <p className="font-medium text-slate-800 dark:text-slate-200 truncate">
                          {tipo}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {partner.categoria} · {partner.pais}
                          {partner.cidadeRegiao ? ` · ${partner.cidadeRegiao}` : ''}
                        </p>
                      </td>

                      <td className="py-3.5 px-3 align-middle whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          <button
                            type="button"
                            disabled={togglingPartnerId === partner.id}
                            onClick={() => onTogglePartnerPublic(partner)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-semibold transition-colors disabled:opacity-50 ${
                              published
                                ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-[#146B43] dark:text-emerald-300 hover:bg-emerald-100/70 dark:hover:bg-emerald-950/70'
                                : 'border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#111C30] text-slate-600 dark:text-slate-300 hover:border-[#0F3D91] hover:text-[#0F3D91]'
                            }`}
                          >
                            {published ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                            {togglingPartnerId === partner.id
                              ? 'Atualizando...'
                              : published
                                ? 'Publicado'
                                : 'Oculto'}
                          </button>
                          <span className={`text-[11px] font-medium ${getStatusTextClass(partner.statusHomologacao)}`}>
                            {partner.statusHomologacao}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 align-middle whitespace-nowrap" title={missingTooltip}>
                        <div className="flex items-center gap-1 text-slate-800 dark:text-slate-100 font-semibold tabular-nums">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                          <span>{Number(partner.avaliacao || 5).toFixed(1)}</span>
                          <span className="text-slate-300 dark:text-slate-600">·</span>
                          <button
                            type="button"
                            onClick={() =>
                              completeness.scorePct < 80 && onCompleteMissingPartner
                                ? onCompleteMissingPartner(partner)
                                : onEditPartner(partner)
                            }
                            className={`hover:underline ${getCompletenessTextClass(completeness.scorePct)}`}
                          >
                            {completeness.scorePct}%
                          </button>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                          {sealsCount > 0 ? `${sealsCount} selo(s)` : 'Selos padrão'}
                          {completeness.missingLabels.length > 0 && ` · -${completeness.missingLabels.length}`}
                        </p>
                      </td>

                      <td className="py-3.5 px-3 align-middle max-w-[200px]">
                        {hideCommissions ? (
                          <span className="text-slate-400 dark:text-slate-500 font-mono text-[11px]">
                            •••••• ({partner.moedaNegociacao})
                          </span>
                        ) : partner.tabelaValoresComissao ? (
                          <p
                            className="text-slate-700 dark:text-slate-300 truncate"
                            title={partner.tabelaValoresComissao}
                          >
                            <span className="font-mono text-[11px] text-slate-400 mr-1">
                              {partner.moedaNegociacao}
                            </span>
                            {partner.tabelaValoresComissao}
                          </p>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-500">Não informado</span>
                        )}
                      </td>

                      <td className="py-3.5 pl-3 pr-4 align-middle text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          {(() => {
                            const waDirect = buildPartnerWhatsappDirectUrl(partner.whatsapp);
                            return waDirect ? (
                              <a
                                href={waDirect}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Abrir WhatsApp do parceiro"
                                aria-label={`WhatsApp de ${partner.nome}`}
                                className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:text-[#146B43] dark:hover:text-emerald-400"
                              >
                                <MessageSquare className="w-3.5 h-3.5" />
                              </a>
                            ) : null;
                          })()}
                          <button
                            type="button"
                            onClick={() => onEditPartner(partner)}
                            title="Editar ficha completa"
                            aria-label={`Editar ${partner.nome}`}
                            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#16233B] hover:text-[#0F3D91] dark:hover:text-[#60A5FA]"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenValidationMedia(partner)}
                            title="Selos de validação e foto profissional"
                            aria-label={`Selos e foto de ${partner.nome}`}
                            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#16233B] hover:text-[#8C6D14] dark:hover:text-[#E5C77B]"
                          >
                            <Award className="w-3.5 h-3.5" />
                          </button>
                          {published && onCopyPublicLink && (
                            <button
                              type="button"
                              onClick={() => onCopyPublicLink(partner)}
                              title="Copiar link público (/parceiros?parceiro=...)"
                              aria-label={`Copiar link público de ${partner.nome}`}
                              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#16233B] hover:text-[#0F3D91] dark:hover:text-[#60A5FA]"
                            >
                              {copiedPublicLinkId === partner.id ? (
                                <Check className="w-3.5 h-3.5 text-[#146B43] dark:text-emerald-400" />
                              ) : (
                                <Link2 className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onCopyReferral(partner)}
                            title="Copiar mensagem de indicação para cliente"
                            aria-label={`Copiar indicação de ${partner.nome}`}
                            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#16233B] hover:text-[#146B43] dark:hover:text-emerald-400"
                          >
                            {copiedReferralId === partner.id ? (
                              <Check className="w-3.5 h-3.5 text-[#146B43] dark:text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                          {canDeletePartners && (
                            <button
                              type="button"
                              onClick={() => onDeletePartner(partner)}
                              title="Excluir parceiro"
                              aria-label={`Excluir ${partner.nome}`}
                              className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-[#C82333] dark:hover:text-red-400"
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
        /* Visão Grade */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredPartners.map((partner) => {
            const published = isPartnerPublishedPublicly(partner);
            const completeness = evaluatePartnerCompleteness(partner);
            const tipo = resolvePartnerTipo(partner);
            const selected = selectedPartnerIds.includes(partner.id);
            const missingTooltip =
              completeness.missingLabels.length > 0
                ? `Faltam: ${completeness.missingLabels.join(', ')}`
                : 'Ficha completa';

            return (
              <article
                key={partner.id}
                className={`bg-white dark:bg-[#0D1422] border rounded-xl p-4 flex flex-col justify-between gap-4 transition-colors ${
                  selected
                    ? 'border-[#0F3D91] dark:border-[#60A5FA]'
                    : 'border-slate-200 dark:border-[#1E293B] hover:border-slate-300 dark:hover:border-[#2E4263]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() => onToggleSelectPartner(partner.id)}
                        aria-label={`Selecionar ${partner.nome}`}
                        className="mt-1 rounded border-slate-300 dark:border-slate-600 shrink-0"
                      />
                      <PartnerAvatar
                        name={partner.nome}
                        fotoProfissionalUrl={partner.fotoProfissionalUrl}
                        logoUrl={partner.logoUrl}
                        size="md"
                      />
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onInspectPartner(partner)}
                          className="text-left font-semibold text-sm text-slate-900 dark:text-white hover:text-[#0F3D91] dark:hover:text-[#60A5FA] truncate block max-w-full"
                        >
                          {partner.nome}
                        </button>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {tipo} · {partner.categoria}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={togglingPartnerId === partner.id}
                      onClick={() => onTogglePartnerPublic(partner)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-semibold shrink-0 disabled:opacity-50 ${
                        published
                          ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-[#146B43] dark:text-emerald-300'
                          : 'border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#111C30] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {published ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                      {published ? 'Publicado' : 'Oculto'}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      {partner.pais}
                      {partner.cidadeRegiao ? ` · ${partner.cidadeRegiao}` : ''}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                      {Number(partner.avaliacao || 5).toFixed(1)}
                    </span>
                    <span
                      title={missingTooltip}
                      className={`font-semibold tabular-nums ${getCompletenessTextClass(completeness.scorePct)}`}
                    >
                      Ficha {completeness.scorePct}%
                    </span>
                  </div>

                  {partner.descricaoPublica && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                      {partner.descricaoPublica}
                    </p>
                  )}

                  <div className="pt-2.5 border-t border-slate-100 dark:border-[#1E293B] text-xs flex items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">Comissão ({partner.moedaNegociacao})</span>
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate max-w-[60%]">
                      {hideCommissions
                        ? '••••••'
                        : partner.tabelaValoresComissao || 'Não informada'}
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-[#1E293B] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onInspectPartner(partner)}
                    className="text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline"
                  >
                    Ver detalhes
                  </button>

                  <div className="inline-flex items-center gap-1">
                    {(() => {
                      const waDirect = buildPartnerWhatsappDirectUrl(partner.whatsapp);
                      return waDirect ? (
                        <a
                          href={waDirect}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Abrir WhatsApp"
                          aria-label={`WhatsApp de ${partner.nome}`}
                          className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:text-[#146B43] dark:hover:text-emerald-400"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                        </a>
                      ) : null;
                    })()}
                    <button
                      type="button"
                      onClick={() => onEditPartner(partner)}
                      title="Editar"
                      aria-label={`Editar ${partner.nome}`}
                      className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#16233B]"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenValidationMedia(partner)}
                      title="Selos e foto profissional"
                      aria-label={`Selos e foto de ${partner.nome}`}
                      className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#16233B]"
                    >
                      <Award className="w-3.5 h-3.5" />
                    </button>
                    {published && onCopyPublicLink && (
                      <button
                        type="button"
                        onClick={() => onCopyPublicLink(partner)}
                        title="Copiar link público (/parceiros)"
                        aria-label={`Copiar link público de ${partner.nome}`}
                        className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#16233B] hover:text-[#0F3D91] dark:hover:text-[#60A5FA]"
                      >
                        {copiedPublicLinkId === partner.id ? (
                          <Check className="w-3.5 h-3.5 text-[#146B43] dark:text-emerald-400" />
                        ) : (
                          <Link2 className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onCopyReferral(partner)}
                      title="Copiar indicação"
                      aria-label={`Copiar indicação de ${partner.nome}`}
                      className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#16233B]"
                    >
                      {copiedReferralId === partner.id ? (
                        <Check className="w-3.5 h-3.5 text-[#146B43] dark:text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicatePartner(partner)}
                      title="Duplicar cadastro"
                      aria-label={`Duplicar ${partner.nome}`}
                      className="px-2 py-1 rounded-md text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#16233B]"
                    >
                      Duplicar
                    </button>
                    {canDeletePartners && (
                      <button
                        type="button"
                        onClick={() => onDeletePartner(partner)}
                        title="Excluir"
                        aria-label={`Excluir ${partner.nome}`}
                        className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-[#C82333] dark:hover:text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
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
