import React from 'react';
import { Copy } from 'lucide-react';
import type { Budget, EmpresaConfig, FinancialRecord } from '../../types/domain';
import { formatCurrency, formatDateBR } from '../../utils/formatters';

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
  return (
    <div className="space-y-6">
      {(budgets.length > 0 || financials.length > 0) && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-4 space-y-1">
            <p className="text-xs text-[#475569] dark:text-slate-400">Propostas Recebidas</p>
            <p className="font-mono text-xl font-bold tabular-nums text-[#070E1C] dark:text-white">
              {budgets.length}
            </p>
            <p className="text-[11px] text-[#475569] dark:text-slate-400">
              {budgets.filter((b) => b.status === 'Enviado ao Cliente').length} aguardando sua aprovação
            </p>
          </div>
          <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-4 space-y-1">
            <p className="text-xs text-[#475569] dark:text-slate-400">Parcelas Quitadas</p>
            <p className="font-mono text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
              {financials.filter((f) => f.status === 'Pago').length}/{financials.length}
            </p>
            <p className="text-[11px] text-[#475569] dark:text-slate-400">
              Comprovantes e recibos vinculados
            </p>
          </div>
          <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-4 space-y-1">
            <p className="text-xs text-[#475569] dark:text-slate-400">Parcelas em Aberto</p>
            <p className="font-mono text-xl font-bold tabular-nums text-[#070E1C] dark:text-white">
              {financials.filter((f) => f.status !== 'Pago').length}
            </p>
            <p className="text-[11px] text-[#475569] dark:text-slate-400">
              Anexe comprovantes diretamente abaixo
            </p>
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-6 space-y-4">
        <div>
          <p className="brand-kicker">Propostas Comerciais</p>
          <h2 className="font-display text-xl font-bold text-[#070E1C] dark:text-white mt-0.5">Orçamentos Recebidos</h2>
        </div>
        {budgets.length === 0 ? (
          <p className="text-sm text-[#475569] dark:text-slate-400">Nenhum orçamento enviado até o momento.</p>
        ) : (
          budgets.map((b) => (
            <div key={b.id} className="p-5 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs font-mono text-[#475569] dark:text-slate-400 tabular-nums">
                    Nº {b.numeroOrcamento} · {b.tipoCobranca} · Validade {formatDateBR(b.validade)} · Status:{' '}
                    <strong className="font-sans text-[#070E1C] dark:text-white">{b.status}</strong>
                  </p>
                  <h3 className="text-base font-bold text-[#070E1C] dark:text-white">{b.titulo}</h3>
                </div>
                <div className="text-left sm:text-right">
                  <p className="font-mono text-lg font-bold tabular-nums text-[#070E1C] dark:text-white">
                    {formatCurrency(b.totalGeral, b.moedaPrincipal)}
                  </p>
                  <p className="text-[11px] font-mono tabular-nums text-[#475569] dark:text-slate-400">
                    Honorários {formatCurrency(b.totalHonorarios, b.moedaPrincipal)}
                    {b.totalTaxas > 0 ? ` · Taxas est. ${formatCurrency(b.totalTaxas, b.moedaPrincipal)}` : ''}
                    {b.desconto > 0 ? ` · Desc. -${formatCurrency(b.desconto, b.moedaPrincipal)}` : ''}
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
                            + {formatCurrency(it.taxasEstimadasTerceiros, it.moeda || b.moedaPrincipal)} taxas est.
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {b.condicoesPagamento && (
                <p className="text-xs text-[#475569] dark:text-slate-300 leading-relaxed">
                  <strong className="text-[#070E1C] dark:text-white">Condições de pagamento:</strong> {b.condicoesPagamento}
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
                    {submittingBudgetId === b.id ? 'Salvando...' : 'Aprovar orçamento'}
                  </button>
                  <button
                    type="button"
                    disabled={submittingBudgetId === b.id}
                    onClick={() => void onBudgetDecision(b, 'Recusado')}
                    className="px-4 py-2 rounded-lg text-xs font-semibold border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#111B2E] text-[#070E1C] dark:text-white hover:bg-[#F7F8FA] dark:hover:bg-[#16233B] disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    Recusar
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
            <p className="brand-kicker">Canais de Quitação</p>
            <h2 className="text-base font-bold text-[#070E1C] dark:text-white mt-0.5">Opções de Pagamento</h2>
          </div>
          {empresa.chavePix && (
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-[#F7F8FA] dark:bg-[#0B1220] border border-[#E5E7EB] dark:border-[#1E293B]">
              <div className="text-xs">
                <span className="font-semibold text-[#9A7B3E] dark:text-[#C9A86A] uppercase tracking-wider text-[10px] block">Chave Pix Oficial</span>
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
                {pixCopied ? 'Copiado!' : 'Copiar Pix'}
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
              Pagar com Cartão
            </a>
          )}
        </div>
      )}

      <div className="bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-6 space-y-3.5">
        <div>
          <p className="brand-kicker">Extrato do Processo</p>
          <h2 className="text-base font-bold text-[#070E1C] dark:text-white mt-0.5">Parcelas e Lançamentos</h2>
        </div>
        {financials.length === 0 ? (
          <p className="text-sm text-[#475569] dark:text-slate-400">Nenhuma parcela lançada.</p>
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
                      {f.formaPagamento ? ` · ${f.formaPagamento}` : ''} · Venc. {formatDateBR(f.vencimento)} ·{' '}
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
                          ? `Pago${f.dataPagamento ? ` em ${formatDateBR(f.dataPagamento)}` : ''}`
                          : isOverdue
                            ? 'Vencido'
                            : f.status}
                      </strong>
                      {f.reciboNumero ? ` · Recibo ${f.reciboNumero}` : ''}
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
                        Ver comprovante
                      </a>
                    )}
                    <label className="px-3 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#111B2E] text-xs font-semibold text-[#070E1C] dark:text-white cursor-pointer hover:bg-white dark:hover:bg-[#16233B] whitespace-nowrap">
                      {f.comprovanteUrl ? 'Atualizar comprovante' : 'Anexar comprovante'}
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
