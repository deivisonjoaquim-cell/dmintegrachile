import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  Edit3,
  Globe,
  Inbox,
  Plus,
  Send,
} from 'lucide-react';
import type { Partner } from '../../../types/domain';
import type { PartnerMacroGroupId, PartnerNetworkMetrics } from '../../../utils/partnerHelpers';
import {
  computePartnerCurrencyBreakdown,
  evaluatePartnerCompleteness,
  getPublishedPartnersWithWarnings,
  type PartnerPillarCoverage,
} from '../../../utils/partnerAdminMetrics';

export interface PartnerEcosystemTabProps {
  partners: Partner[];
  metrics: PartnerNetworkMetrics;
  coverage: PartnerPillarCoverage[];
  onFilterDirectoryByPillar: (groupId: PartnerMacroGroupId) => void;
  onFilterDirectoryByCountry: (pais: 'Brasil' | 'Chile' | 'Ambos') => void;
  onFilterProposalsByPillar: (groupId: PartnerMacroGroupId) => void;
  onViewAllIncomplete: () => void;
  onCreateForGap: (groupId: Exclude<PartnerMacroGroupId, 'Todos'>) => void;
  onOpenProspectionB2B?: () => void;
  onEditPartner: (partner: Partner) => void;
  onCompleteMissingPartner?: (partner: Partner) => void;
  onOpenValidationMedia: (partner: Partner) => void;
}

export const PartnerEcosystemTab: React.FC<PartnerEcosystemTabProps> = ({
  partners,
  metrics,
  coverage,
  onFilterDirectoryByPillar,
  onFilterDirectoryByCountry,
  onFilterProposalsByPillar,
  onViewAllIncomplete,
  onCreateForGap,
  onOpenProspectionB2B,
  onEditPartner,
  onCompleteMissingPartner,
  onOpenValidationMedia,
}) => {
  const gaps = coverage.filter((c) => c.hasGap);
  const incompletePartners = partners
    .map((p) => ({ partner: p, completeness: evaluatePartnerCompleteness(p) }))
    .filter((item) => item.completeness.scorePct < 80)
    .sort((a, b) => a.completeness.scorePct - b.completeness.scorePct);
  const publishedWithWarnings = getPublishedPartnersWithWarnings(partners);
  const currencyRows = computePartnerCurrencyBreakdown(partners);

  const geoRows: Array<{
    key: 'Chile' | 'Brasil' | 'Ambos';
    label: string;
    count: number;
    pct: number;
  }> = [
    {
      key: 'Chile',
      label: 'Operação local no Chile',
      count: metrics.chileCount,
      pct: metrics.totalPartners > 0 ? Math.round((metrics.chileCount / metrics.totalPartners) * 100) : 0,
    },
    {
      key: 'Brasil',
      label: 'Operação no Brasil',
      count: metrics.brazilCount,
      pct: metrics.totalPartners > 0 ? Math.round((metrics.brazilCount / metrics.totalPartners) * 100) : 0,
    },
    {
      key: 'Ambos',
      label: 'Binacionais (Brasil & Chile)',
      count: metrics.binationalCount,
      pct: metrics.totalPartners > 0 ? Math.round((metrics.binationalCount / metrics.totalPartners) * 100) : 0,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Matriz de Cobertura por Pilar do Ecossistema (superfície única com divisórias hairline) */}
      <section className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E293B] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Cobertura por Pilar do Ecossistema
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Identifique áreas sem parceiro publicado na vitrine e propostas B2B aguardando triagem.
            </p>
          </div>
          <span className="text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-300">
            {coverage.length - gaps.length}/{coverage.length} pilares ativos
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 divide-y sm:divide-y-0 sm:gap-px bg-slate-200/80 dark:bg-[#1E293B]">
          {coverage.map((item) => {
            const pillarId = item.groupId as Exclude<PartnerMacroGroupId, 'Todos'>;
            return (
              <div
                key={item.groupId}
                className={`p-4 flex flex-col justify-between gap-3 bg-white dark:bg-[#0D1422] ${
                  item.hasGap ? 'bg-amber-50/25 dark:bg-amber-950/10' : ''
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                      {item.label}
                    </h3>
                    {item.hasGap ? (
                      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-[#146B43] dark:text-emerald-400 shrink-0" />
                    )}
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                    <strong className="text-base font-bold text-slate-900 dark:text-white">
                      {item.publishedCount}
                    </strong>{' '}
                    publicado(s) · {item.totalCount} total
                  </p>

                  {item.openProposalCount > 0 && (
                    <button
                      type="button"
                      onClick={() => onFilterProposalsByPillar(item.groupId)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline tabular-nums"
                    >
                      <Inbox className="w-3 h-3 shrink-0" />
                      {item.openProposalCount} proposta(s) B2B em aberto
                    </button>
                  )}
                </div>

                <div className="pt-2.5 border-t border-slate-100 dark:border-[#1E293B] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onFilterDirectoryByPillar(item.groupId)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-[#0F3D91] dark:hover:text-[#60A5FA]"
                  >
                    Ver diretório
                    <ArrowRight className="w-3 h-3" />
                  </button>
                  {item.hasGap && (
                    <div className="inline-flex items-center gap-1.5">
                      {onOpenProspectionB2B && (
                        <button
                          type="button"
                          onClick={onOpenProspectionB2B}
                          title="Buscar empresas reais na Prospecção B2B"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[#C9A86A]/60 text-[11px] font-semibold text-[#8C6D14] dark:text-[#E5C77B] hover:bg-[#C9A86A]/10"
                        >
                          <Send className="w-3 h-3" />
                          Prospectar
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onCreateForGap(pillarId)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#0F3D91] hover:bg-[#0c3174] text-white text-[11px] font-semibold"
                      >
                        <Plus className="w-3 h-3" />
                        Cadastrar
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Alerta Prioritário: Parceiros Publicados com Pendências Visíveis na Vitrine */}
      {publishedWithWarnings.length > 0 && (
        <section className="bg-white dark:bg-[#0D1422] border border-amber-300/80 dark:border-amber-800/60 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-amber-200/70 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/20 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <div>
                <h2 className="text-xs font-bold text-slate-900 dark:text-white">
                  Parceiros Publicados na Vitrine com Itens Recomendados Pendentes
                </h2>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  Estes perfis já estão visíveis em /parceiros — corrigir os itens abaixo aumenta a conversão de clientes.
                </p>
              </div>
            </div>
            <span className="text-xs font-bold text-amber-700 dark:text-amber-300 tabular-nums">
              {publishedWithWarnings.length} publicado(s)
            </span>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-[#1E293B]">
            {publishedWithWarnings.slice(0, 5).map(({ partner, warnings }) => (
              <div
                key={partner.id}
                className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-[#111C30]/60 transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {partner.nome}{' '}
                    <span className="font-normal text-slate-500 dark:text-slate-400">
                      · {partner.categoria} ({partner.pais})
                    </span>
                  </p>
                  <p className="text-[11px] text-amber-800 dark:text-amber-300 truncate mt-0.5">
                    {warnings[0]}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onCompleteMissingPartner
                      ? onCompleteMissingPartner(partner)
                      : onEditPartner(partner)
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0F3D91] hover:bg-[#0c3174] text-white text-[11px] font-semibold shrink-0"
                >
                  <Edit3 className="w-3 h-3" />
                  Corrigir agora
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Distribuição Geográfica + Fila de Qualidade */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Distribuição Geográfica */}
        <section className="lg:col-span-5 bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E293B] rounded-xl overflow-hidden flex flex-col justify-between">
          <div>
            <div className="px-5 py-4 border-b border-slate-200 dark:border-[#1E293B] flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA]" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Distribuição Geográfica
              </h2>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-[#1E293B]">
              {geoRows.map((row) => (
                <button
                  key={row.key}
                  type="button"
                  onClick={() => onFilterDirectoryByCountry(row.key)}
                  className="w-full text-left px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-[#111C30] transition-colors space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      {row.label}
                    </span>
                    <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                      {row.count}{' '}
                      <span className="font-normal text-slate-400">({row.pct}%)</span>
                    </span>
                  </div>
                  <svg
                    viewBox="0 0 100 4"
                    preserveAspectRatio="none"
                    className="w-full h-1.5 rounded-full overflow-hidden block"
                    aria-hidden="true"
                  >
                    <rect
                      x="0"
                      y="0"
                      width="100"
                      height="4"
                      className="fill-slate-100 dark:fill-[#1E293B]"
                    />
                    <rect
                      x="0"
                      y="0"
                      width={Math.max(row.pct, row.count > 0 ? 4 : 0)}
                      height="4"
                      className="fill-[#0F3D91] dark:fill-[#60A5FA]"
                    />
                  </svg>
                </button>
              ))}
            </div>
          </div>

          <div className="px-5 py-3.5 border-t border-slate-200 dark:border-[#1E293B] space-y-2.5">
            <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              Moedas de Negociação da Rede
            </p>
            <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
              {currencyRows.map((row) => (
                <div
                  key={row.moeda}
                  className="rounded-lg border border-slate-200/80 dark:border-[#1E293B] bg-slate-50/60 dark:bg-[#0B1220] px-2.5 py-2"
                >
                  <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    {row.moeda}
                  </p>
                  <p className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                    {row.count}{' '}
                    <span className="text-[11px] font-normal text-slate-400">({row.pct}%)</span>
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    {row.publishedCount} pub.
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="px-5 py-3.5 border-t border-slate-200 dark:border-[#1E293B] bg-slate-50/60 dark:bg-[#0B1220] flex items-center justify-between text-xs tabular-nums">
            <span className="text-slate-500 dark:text-slate-400">Nota média da rede</span>
            <span className="font-bold text-slate-900 dark:text-white">
              {metrics.averageRating.toFixed(1)} / 5.0 · {metrics.uniqueCategories} categoria(s)
            </span>
          </div>
        </section>

        {/* Fila de Qualidade / Completude */}
        <section className="lg:col-span-7 bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E293B] rounded-xl overflow-hidden flex flex-col justify-between">
          <div>
            <div className="px-5 py-4 border-b border-slate-200 dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Fichas com Pendências de Completude (&lt; 80%)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Priorize descrição pública, selos e foto para elevar a conversão na vitrine.
                </p>
              </div>
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400 tabular-nums">
                {incompletePartners.length} pendência(s)
              </span>
            </div>

            {incompletePartners.length === 0 ? (
              <div className="p-8 text-center">
                <CheckCircle2 className="w-6 h-6 text-[#146B43] dark:text-emerald-400 mx-auto mb-2" />
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Todas as fichas estão acima de 80% de completude.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-[#1E293B]">
                {incompletePartners.slice(0, 6).map(({ partner, completeness }) => (
                  <div
                    key={partner.id}
                    className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-[#111C30]/60 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {partner.nome}
                        </p>
                        <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300 tabular-nums shrink-0">
                          {completeness.scorePct}%
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        Faltam: {completeness.missingLabels.join(', ')}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenValidationMedia(partner)}
                        title="Adicionar selos e foto"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#24324A] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#16233B]"
                      >
                        <Award className="w-3 h-3 text-[#8C6D14] dark:text-[#E5C77B]" />
                        Mídia
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onCompleteMissingPartner
                            ? onCompleteMissingPartner(partner)
                            : onEditPartner(partner)
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0F3D91] hover:bg-[#0c3174] text-white text-[11px] font-semibold"
                      >
                        <Edit3 className="w-3 h-3" />
                        Completar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {incompletePartners.length > 6 && (
            <div className="px-5 py-3 border-t border-slate-200 dark:border-[#1E293B] bg-slate-50/60 dark:bg-[#0B1220] text-right">
              <button
                type="button"
                onClick={onViewAllIncomplete}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline"
              >
                Ver todas as {incompletePartners.length} fichas incompletas no diretório
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
