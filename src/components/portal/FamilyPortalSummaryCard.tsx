import React, { useMemo } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Printer,
  Users,
} from 'lucide-react';
import type { Case, CaseDocument, Client, Dependent } from '../../types/domain';
import { buildFamilyPortalSummary } from '../../utils/strategicUpgradesEngine';

interface FamilyPortalSummaryCardProps {
  client: Client | null;
  activeCase: Case | null;
  dependents: Dependent[];
  docs: CaseDocument[];
  onGoToDocuments?: () => void;
}

export const FamilyPortalSummaryCard: React.FC<FamilyPortalSummaryCardProps> = ({
  client,
  activeCase,
  dependents,
  docs,
  onGoToDocuments,
}) => {
  const members = useMemo(
    () => buildFamilyPortalSummary(client, dependents, docs),
    [client, dependents, docs],
  );

  const familyTotals = useMemo(() => {
    const total = members.reduce((acc, m) => acc + m.totalDocs, 0);
    const approved = members.reduce((acc, m) => acc + m.approvedDocs, 0);
    const alerts = members.reduce((acc, m) => acc + m.rejectedOrExpiredDocs, 0);
    const pct = total > 0 ? Math.round((approved / total) * 100) : 0;
    return { total, approved, alerts, pct };
  }, [members]);

  return (
    <section
      aria-label="Resumo Familiar Consolidado"
      className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E2E47] rounded-xl p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
            <Users className="w-3.5 h-3.5" aria-hidden="true" />
            Modo Apresentação · Visão Consolidada da Família
          </div>
          <h3 className="text-base sm:text-lg font-bold text-[#0B1628] dark:text-slate-100">
            Progresso Documental por Integrante ({members.length})
          </h3>
          <p className="text-xs text-[#475569] dark:text-slate-300 leading-relaxed max-w-2xl">
            Acompanhe lado a lado o andamento do Titular e de cada dependente vinculado ao processo{' '}
            <strong className="text-[#0B1628] dark:text-slate-100">
              {activeCase?.titulo || 'de Residência no Chile'}
            </strong>
            . Ideal para alinhamento familiar em uma única tela.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
          {onGoToDocuments && (
            <button
              type="button"
              onClick={onGoToDocuments}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B1628] dark:bg-[#3B82F6] text-white text-xs font-semibold hover:opacity-95 transition-opacity"
            >
              Enviar documentos
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5E7EB] dark:border-[#24344D] bg-[#FAFBFD] dark:bg-[#111C30] text-xs font-semibold text-[#0B1628] dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#182742] transition-colors"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            Imprimir resumo
          </button>
        </div>
      </div>

      {/* Resumo consolidado */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-[#FAFBFD] dark:bg-[#101A2B] p-3.5">
          <p className="text-[11px] font-medium text-[#64748B] dark:text-slate-400">Integrantes</p>
          <p className="font-mono text-xl font-bold text-[#0B1628] dark:text-white tabular-nums mt-0.5">
            {members.length}
          </p>
        </div>
        <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-[#FAFBFD] dark:bg-[#101A2B] p-3.5">
          <p className="text-[11px] font-medium text-[#64748B] dark:text-slate-400">Prontidão Familiar</p>
          <p className="font-mono text-xl font-bold text-[#0F3D91] dark:text-[#60A5FA] tabular-nums mt-0.5">
            {familyTotals.pct}%
          </p>
        </div>
        <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-[#FAFBFD] dark:bg-[#101A2B] p-3.5">
          <p className="text-[11px] font-medium text-[#64748B] dark:text-slate-400">Docs Aprovados</p>
          <p className="font-mono text-xl font-bold text-[#146B43] dark:text-emerald-400 tabular-nums mt-0.5">
            {familyTotals.approved}/{familyTotals.total}
          </p>
        </div>
        <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-[#FAFBFD] dark:bg-[#101A2B] p-3.5">
          <p className="text-[11px] font-medium text-[#64748B] dark:text-slate-400">Reprovados / Vencidos</p>
          <p
            className={`font-mono text-xl font-bold tabular-nums mt-0.5 ${
              familyTotals.alerts > 0
                ? 'text-red-600 dark:text-red-400'
                : 'text-[#146B43] dark:text-emerald-400'
            }`}
          >
            {familyTotals.alerts}
          </p>
        </div>
      </div>

      {/* Cards lado a lado por integrante */}
      {members.length === 0 ? (
        <p className="text-xs text-[#64748B] dark:text-slate-400 py-4 text-center">
          Nenhum integrante cadastrado ainda neste processo.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {members.map((member) => (
            <div
              key={member.id}
              className="rounded-xl border border-[#E5E7EB] dark:border-[#1E2E47] bg-[#FAFBFD] dark:bg-[#101A2B] p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#0F3D91] dark:text-[#60A5FA]">
                    {member.papel}
                  </p>
                  <p className="text-sm font-bold text-[#0B1628] dark:text-slate-100 truncate">
                    {member.nome}
                  </p>
                </div>
                <span className="font-mono text-lg font-bold text-[#0B1628] dark:text-white tabular-nums shrink-0">
                  {member.progressPct}%
                </span>
              </div>

              <div className="h-2 rounded-full bg-slate-200 dark:bg-[#1C2C46] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    member.progressPct === 100
                      ? 'bg-emerald-600 dark:bg-emerald-400'
                      : 'bg-[#0F3D91] dark:bg-[#3B82F6]'
                  }`}
                  style={{ width: `${Math.max(member.totalDocs > 0 ? 5 : 0, member.progressPct)}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  {member.approvedDocs} aprovado(s)
                </span>
                <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  {member.pendingDocs} pendente(s)
                </span>
                {member.rejectedOrExpiredDocs > 0 && (
                  <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-300 font-semibold">
                    <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                    {member.rejectedOrExpiredDocs} ajuste(s) urgente(s)
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
