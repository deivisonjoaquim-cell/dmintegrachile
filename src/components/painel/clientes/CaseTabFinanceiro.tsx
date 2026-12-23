import React from 'react';
import { Trash2 } from 'lucide-react';
import type {
  Budget,
  CaseFinancialSummary,
  CurrencyCode,
  FinancialRecord,
} from '../../../types/domain';
import { formatCurrency, formatDateBR } from '../../../utils/formatters';

export interface CaseTabFinanceiroProps {
  caseFinancial: CaseFinancialSummary | null | undefined;
  caseBudgets: Budget[];
  caseFinRecords: FinancialRecord[];
  finContractValor: string;
  finContractMoeda: CurrencyCode;
  finContractLiberado: boolean;
  canManageClients: boolean;
  onChangeFinContractValor: (value: string) => void;
  onChangeFinContractMoeda: (value: CurrencyCode) => void;
  onChangeFinContractLiberado: (value: boolean) => void;
  onSaveCaseFinancial: (e: React.FormEvent) => void;
  onDeleteBudget: (budget: Budget) => void;
  onDeleteFinancialRecord: (record: FinancialRecord) => void;
}

export const CaseTabFinanceiro: React.FC<CaseTabFinanceiroProps> = ({
  caseFinancial,
  caseBudgets,
  caseFinRecords,
  finContractValor,
  finContractMoeda,
  finContractLiberado,
  canManageClients,
  onChangeFinContractValor,
  onChangeFinContractMoeda,
  onChangeFinContractLiberado,
  onSaveCaseFinancial,
  onDeleteBudget,
  onDeleteFinancialRecord,
}) => (
  <div className="space-y-6 pt-2">
    <form
      onSubmit={onSaveCaseFinancial}
      className="p-4 rounded-xl bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47] grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
    >
      <div>
        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Valor do Contrato</label>
        <input
          type="number"
          step="0.01"
          value={finContractValor || (caseFinancial ? String(caseFinancial.valorContrato) : '')}
          onChange={(e) => onChangeFinContractValor(e.target.value)}
          placeholder="0,00"
          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422] tabular-nums"
        />
      </div>
      <div>
        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Moeda</label>
        <select
          value={finContractMoeda}
          onChange={(e) => onChangeFinContractMoeda(e.target.value as CurrencyCode)}
          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422]"
        >
          <option value="BRL">BRL (R$)</option>
          <option value="CLP">CLP</option>
          <option value="USD">USD</option>
        </select>
      </div>
      <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 pb-2">
        <input
          type="checkbox"
          checked={finContractLiberado}
          onChange={(e) => onChangeFinContractLiberado(e.target.checked)}
        />
        Visível ao cliente no Portal
      </label>
      <button
        type="submit"
        className="px-4 py-2 rounded-lg text-xs font-semibold text-white"
        style={{ backgroundColor: 'var(--color-primary)' }}
      >
        Salvar Valor do Contrato
      </button>
    </form>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="border border-slate-200 dark:border-[#1E2E47] rounded-xl p-4 space-y-2">
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Orçamentos do Cliente ({caseBudgets.length})</h3>
        {caseBudgets.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">Crie ou envie orçamentos na aba Financeiro do menu lateral.</p>
        ) : (
          caseBudgets.map((b) => (
            <div
              key={b.id}
              className="p-3 rounded-lg bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47] text-xs flex flex-wrap items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="font-semibold text-slate-900 dark:text-slate-100 break-words">{b.titulo}</p>
                <p className="text-slate-500 dark:text-slate-400">Nº {b.numeroOrcamento} · {b.status}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold tabular-nums">{formatCurrency(b.totalGeral, b.moedaPrincipal)}</span>
                {canManageClients && (
                  <button
                    type="button"
                    onClick={() => onDeleteBudget(b)}
                    aria-label={`Excluir orçamento ${b.titulo}`}
                    className="p-1.5 rounded border border-red-200 dark:border-red-800/60 text-[#C82333] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      <div className="border border-slate-200 dark:border-[#1E2E47] rounded-xl p-4 space-y-2">
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Parcelas &amp; Lançamentos ({caseFinRecords.length})</h3>
        {caseFinRecords.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">Nenhum lançamento financeiro vinculado.</p>
        ) : (
          caseFinRecords.map((f) => (
            <div
              key={f.id}
              className="p-3 rounded-lg bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47] text-xs flex flex-wrap items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="font-semibold text-slate-900 dark:text-slate-100 break-words">{f.descricao}</p>
                <p className="text-slate-500 dark:text-slate-400">Venc. {formatDateBR(f.vencimento)} · {f.status}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold tabular-nums">{formatCurrency(f.valor, f.moeda)}</span>
                {canManageClients && (
                  <button
                    type="button"
                    onClick={() => onDeleteFinancialRecord(f)}
                    aria-label={`Excluir lançamento ${f.descricao}`}
                    className="p-1.5 rounded border border-red-200 dark:border-red-800/60 text-[#C82333] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  </div>
);
