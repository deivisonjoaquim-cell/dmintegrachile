import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  Globe,
  Plus,
} from 'lucide-react';
import type { Partner } from '../../../types/domain';
import type { PartnerMacroGroupId } from '../../../utils/partnerHelpers';
import type { PartnerNetworkMetrics } from '../../../utils/partnerHelpers';
import {
  evaluatePartnerCompleteness,
  type PartnerPillarCoverage,
} from '../../../utils/partnerAdminMetrics';

export interface PartnerEcosystemTabProps {
  partners: Partner[];
  metrics: PartnerNetworkMetrics;
  coverage: PartnerPillarCoverage[];
  onFilterDirectoryByPillar: (groupId: PartnerMacroGroupId) => void;
  onCreateForGap: (groupId: Exclude<PartnerMacroGroupId, 'Todos'>) => void;
  onEditPartner: (partner: Partner) => void;
  onOpenValidationMedia: (partner: Partner) => void;
}

export const PartnerEcosystemTab: React.FC<PartnerEcosystemTabProps> = ({
  partners,
  metrics,
  coverage,
  onFilterDirectoryByPillar,
  onCreateForGap,
  onEditPartner,
  onOpenValidationMedia,
}) => {
  const gaps = coverage.filter((c) => c.hasGap);
  const incompletePartners = partners
    .map((p) => ({ partner: p, comp: evaluatePartnerCompleteness(p) }))
    .filter((item) => item.comp.scorePct < 80)
    .sort((a, b) => a.comp.scorePct - b.comp.scorePct);

  return (
    <div className="space-y-6">
      {/* Matriz dos 7 Pilares do Ecossistema */}
      <section className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E293B] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Cobertura por Pilar de Relocation Brasil–Chile
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Identifique especialidades sem parceiros publicados e cadastre novas indicações com modelo pré-configurado.
            </p>
          </div>
          <span className="text-xs font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-200">
            {coverage.length - gaps.length}/{coverage.length} pilares ativos
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {coverage.map((pillar) => (
            <div
              key={pillar.groupId}
              className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                pillar.hasGap
                  ? 'border-amber-300 dark:border-amber-800/80 bg-amber-50/40 dark:bg-amber-950/20'
                  : 'border-slate-200 dark:border-[#1E293B] bg-slate-50/50 dark:bg-[#0B1220]'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-slate-900 dark:text-white">{pillar.label}</p>
                  {pillar.hasGap ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Lacuna
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#146B43] dark:text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Coberto
                    </span>
                  )}
                </div>
                <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                  {pillar.publishedCount}
                  <span className="text-xs font-normal text-slate-500 dark:text-slate-400 ml-1.5">
                    publicado(s) · {pillar.totalCount} total
                  </span>
                </p>
              </div>

              <div className="pt-2 border-t border-slate-200/80 dark:border-[#1E293B] flex items-center justify-between gap-2">
                {pillar.totalCount > 0 && (
                  <button
                    type="button"
                    onClick={() => onFilterDirectoryByPillar(pillar.groupId)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline"
                  >
                    Ver no diretório
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
                {pillar.groupId !== 'Todos' && (
                  <button
                    type="button"
                    onClick={() => onCreateForGap(pillar.groupId as Exclude<PartnerMacroGroupId, 'Todos'>)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:text-[#0F3D91] dark:hover:text-[#60A5FA] ml-auto"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {pillar.hasGap ? 'Preencher lacuna' : 'Adicionar'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Distribuição Binacional + Fila de Curadoria de Fichas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-4 bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E293B] rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA]" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Distribuição Geográfica
            </h2>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-[#1E293B] text-xs">
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300">Atuação no Chile</span>
              <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                {metrics.chileCount}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300">Atuação no Brasil</span>
              <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                {metrics.brazilCount}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300">Operação Binacional (BR &amp; CL)</span>
              <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                {metrics.binationalCount}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300">Especialidades ativas</span>
              <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                {metrics.uniqueCategories}
              </span>
            </div>
          </div>
        </section>

        <section className="lg:col-span-8 bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E293B] rounded-xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Qualidade de Fichas para Vitrine (&lt;80%)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Parceiros com pendências de foto, selos, comissão ou descrição pública.
              </p>
            </div>
            <span className="text-xs font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-200">
              {incompletePartners.length} pendente(s)
            </span>
          </div>

          {incompletePartners.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
              Todas as fichas da rede possuem 80% ou mais de completude.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-[#1E293B]">
              {incompletePartners.slice(0, 6).map(({ partner, comp }) => (
                <div
                  key={partner.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 dark:text-white truncate">{partner.nome}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      <span className="font-mono font-semibold text-amber-700 dark:text-amber-400">
                        {comp.scorePct}%
                      </span>
                      {' · '}
                      Faltam: {comp.missingLabels.join(', ')}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenValidationMedia(partner)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#C9A86A]/70 text-[11px] font-semibold text-[#8C6D14] dark:text-[#E5C77B] hover:bg-amber-50/60 dark:hover:bg-amber-950/30"
                    >
                      <Award className="w-3 h-3" />
                      Selos/Foto
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditPartner(partner)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#24324A] text-[11px] font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#192842]"
                    >
                      Completar ficha
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
