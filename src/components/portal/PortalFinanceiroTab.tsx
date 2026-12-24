import React from 'react';
import { Copy } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import type { Budget, EmpresaConfig, FinancialRecord } from '../../types/domain';
import { formatCurrency, formatDateBR } from '../../utils/formatters';
import { getPortalTabsCopy, localizePortalRecordStatus } from '../../utils/portalTabsI18n';

interface PortalFinanceiroTabProps {
  budgets: Budget[];
  financials: FinancialRecord[];
  empresa: EmpresaConfig;
  submittingBudgetId: string | null;
  pixCopied: boolean;
  onSetPixCopied: (copied: boolean) => void;
  onBudgetDecision: (budget: Budget, decision: 'Aprovado' | 'Recusado') => void | Promise<void>;
  onUploadComprovante: (financial: FinancialRecord, file: File) => void | Promise<void>;
}

export const PortalFinanceiroTab: React.FC<PortalFinanceiroTabProps> = ({
  budgets,
  financials,
  empresa,
  submittingBudgetId,
  pixCopied,
  onSetPixCopied,
  onBudgetDecision,
  onUploadComprovante,
}) => {
  const { locale } = useLanguage();
  const t = getPortalTabsCopy(locale).financeiro;
  return (
    <div className="space-y-6">
      {(budgets.length > 0 || financials.length > 0) && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-4 space-y-1">
            <p className="text-xs text-[#475569] dark:text-slate-400">{t.proposalsReceived}</p>
            <p className="font-mono text-xl font-bold tabular-nums text-[#070E1C] dark:text-white">
              {budgets.length}
            </p>
            <p className="text-[11px] text-[#475569] dark:text-slate-400">
              {t.awaitingApproval(budgets.filter((b) => b.status === 'Enviado ao Cliente').length)}
            </p>
          </div>
          <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-4 space-y-1">
            <p className="text-xs text-[#475569] dark:text-slate-400">{t.installmentsPaid}</p>
            <p className="font-mono text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
              {financials.filter((f) => f.status === 'Pago').length}/{financials.length}
            </p>
            <p className="text-[11px] text-[#475569] dark:text-slate-400">
              {t.receiptsLinked}
            </p>
          </div>
          <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-4 space-y-1">
            <p className="text-xs text-[#475569] dark:text-slate-400">{t.installmentsOpen}</p>
            <p className="font-mono text-xl font-bold tabular-nums text-[#070E1C] dark:text-white">
              {financials.filter((f) => f.status !== 'Pago').length}
            </p>
            <p className="text-[11px] text-[#475569] dark:text-slate-400">
              {t.attachBelow}
            </p>
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-6 space-y-4">
        <div>
          <p className="brand-kicker">{t.commercialProposals}</p>
          <h2 className="font-display text-xl font-bold text-[#070E1C] dark:text-white mt-0.5">{t.budgetsHeading}</h2>
        </div>
        {budgets.length === 0 ? (
          <p className="text-sm text-[#475569] dark:text-slate-400">{t.budgetsEmpty}</p>
        ) : (
          budgets.map((b) => (
            <div key={b.id} className="p-5 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs font-mono text-[#475569] dark:text-slate-400 tabular-nums">
                    {t.noLabel} {b.numeroOrcamento} · {b.tipoCobranca} · {t.validUntil} {formatDateBR(b.validade)} · {t.statusLabel}{' '}
                    <strong className="font-sans text-[#070E1C] dark:text-white">{localizePortalRecordStatus(b.status, locale)}</strong>
                  </p>
                  <h3 className="text-base font-bold text-[#070E1C] dark:text-white">{b.titulo}</h3>
                </div>
                <div className="text-left sm:text-right">
                  <p className="font-mono text-lg font-bold tabular-nums text-[#070E1C] dark:text-white">
                    {formatCurrency(b.totalGeral, b.moedaPrincipal)}
                  </p>
                  <p className="text-[11px] font-mono tabular-nums text-[#475569] dark:text-slate-400">
                    {t.feesLabel} {formatCurrency(b.totalHonorarios, b.moedaPrincipal)}
                    {b.totalTaxas > 0 ? ` · ${t.estTaxesLabel} ${formatCurrency(b.totalTaxas, b.moedaPrincipal)}` : ''}
                    {b.desconto > 0 ? ` · ${t.discountLabel} -${formatCurrency(b.desconto, b.moedaPrincipal)}` : ''}
                  </p>
                </div>
              </div>

              {b.itens && b.itens.length > 0 && (
                <div className="divide-y divide-[#E5E7EB] dark:divide-[#1E293B] border-y border-[#E5E7EB] dark:border-[#1E293B]">
                  {b.itens.map((it) => (
                    <div key={it.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold text-[#070E1C] dark:text-white">{it.descricao}</p>
                        <p className="text-[11px] text-[#475569] dark:text-slate-400">
                          {it.etapaVinculada} · {it.statusEtapa}
                        </p>
                      </div>
                      <div className="text-right font-mono tabular-nums whitespace-nowrap">
                        <p className="font-semibold text-[#070E1C] dark:text-white">
                          {formatCurrency(it.valorHonorarios, it.moeda || b.moedaPrincipal)}
                        </p>
                        {Number(it.taxasEstimadasTerceiros || 0) > 0 && (
                          <p className="text-[11px] text-[#475569] dark:text-slate-400">
                            + {formatCurrency(it.taxasEstimadasTerceiros, it.moeda || b.moedaPrincipal)} {t.estTaxesLabel}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {b.condicoesPagamento && (
                <p className="text-xs text-[#475569] dark:text-slate-300 leading-relaxed">
                  <strong className="text-[#070E1C] dark:text-white">{t.paymentTerms}</strong> {b.condicoesPagamento}
                </p>
              )}
              {b.status === 'Enviado ao Cliente' && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    disabled={submittingBudgetId === b.id}
                    onClick={() => void onBudgetDecision(b, 'Aprovado')}
                    className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {submittingBudgetId === b.id ? t.saving : t.approveBtn}
                  </button>
                  <button
                    type="button"
                    disabled={submittingBudgetId === b.id}
                    onClick={() => void onBudgetDecision(b, 'Recusado')}
                    className="px-4 py-2 rounded-lg text-xs font-semibold border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#111B2E] text-[#070E1C] dark:text-white hover:bg-[#F7F8FA] dark:hover:bg-[#16233B] disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {t.declineBtn}
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {(empresa.chavePix || empresa.linkPagamentoCartao) && (
        <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-6 space-y-3.5">
          <div>
            <p className="brand-kicker">{t.paymentChannelsKicker}</p>
            <h2 className="text-base font-bold text-[#070E1C] dark:text-white mt-0.5">{t.paymentOptionsHeading}</h2>
          </div>
          {empresa.chavePix && (
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-[#F7F8FA] dark:bg-[#0B1220] border border-[#E5E7EB] dark:border-[#1E293B]">
              <div className="text-xs">
                <span className="font-semibold text-[#9A7B3E] dark:text-[#C9A86A] uppercase tracking-wider text-[10px] block">{t.pixKeyLabel}</span>
                <span className="font-mono text-sm font-semibold text-[#070E1C] dark:text-white">{empresa.chavePix}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(empresa.chavePix);
                  onSetPixCopied(true);
                  setTimeout(() => onSetPixCopied(false), 2000);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#070E1C] dark:bg-[#0F3D91] text-xs font-semibold text-white hover:opacity-95"
              >
                <Copy className="w-3.5 h-3.5 text-[#C9A86A]" />
                {pixCopied ? t.copied : t.copyPix}
              </button>
            </div>
          )}
          {empresa.linkPagamentoCartao && (
            <a
              href={empresa.linkPagamentoCartao}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#C9A86A] text-xs font-bold text-[#070E1C] hover:opacity-95"
            >
              {t.payByCard}
            </a>
          )}
        </div>
      )}

      <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-6 space-y-3.5">
        <div>
          <p className="brand-kicker">{t.statementKicker}</p>
          <h2 className="text-base font-bold text-[#070E1C] dark:text-white mt-0.5">{t.installmentsHeading}</h2>
        </div>
        {financials.length === 0 ? (
          <p className="text-sm text-[#475569] dark:text-slate-400">{t.installmentsEmpty}</p>
        ) : (
          <div className="divide-y divide-[#E5E7EB] dark:divide-[#1E293B]">
            {financials.map((f) => {
              const isOverdue = f.status === 'Atrasado' || (f.status === 'Pendente' && f.vencimento && f.vencimento.slice(0, 10) < new Date().toISOString().slice(0, 10));
              return (
                <div key={f.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-[#070E1C] dark:text-white">{f.descricao}</p>
                    <p className="text-xs text-[#475569] dark:text-slate-400 font-mono tabular-nums">
                      {f.tipo}
                      {f.formaPagamento ? ` · ${f.formaPagamento}` : ''} · {t.duePrefix} {formatDateBR(f.vencimento)} ·{' '}
                      <strong
                        className={`font-sans ${
                          f.status === 'Pago'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : isOverdue
                              ? 'text-red-700 dark:text-red-400'
                              : 'text-[#070E1C] dark:text-white'
                        }`}
                      >
                        {f.status === 'Pago'
                          ? f.dataPagamento
                            ? t.paidOn(formatDateBR(f.dataPagamento))
                            : t.paidLabel
                          : isOverdue
                            ? t.overdueLabel
                            : localizePortalRecordStatus(f.status, locale)}
                      </strong>
                      {f.reciboNumero ? ` · ${t.receiptPrefix} ${f.reciboNumero}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono text-sm font-bold tabular-nums text-[#070E1C] dark:text-white">
                      {formatCurrency(f.valor, f.moeda)}
                    </span>
                    {f.comprovanteUrl && (
                      <a
                        href={f.comprovanteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-semibold underline text-[#0F3D91] dark:text-[#60A5FA] whitespace-nowrap"
                      >
                        {t.viewReceipt}
                      </a>
                    )}
                    <label className="px-3 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#111B2E] text-xs font-semibold text-[#070E1C] dark:text-white cursor-pointer hover:bg-white dark:hover:bg-[#16233B] whitespace-nowrap">
                      {f.comprovanteUrl ? t.updateReceipt : t.attachReceipt}
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void onUploadComprovante(f, file);
                        }}
                      />
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
