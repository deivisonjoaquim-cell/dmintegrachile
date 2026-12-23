import React from 'react';
import { X } from 'lucide-react';
import type { Case, Client, CurrencyCode, FinancialRecord } from '../../../types/domain';
import { DESCRICOES_FINANCEIRAS_OPTIONS, FORMAS_PAGAMENTO_OPTIONS } from '../../../utils/panelFieldCatalog';
import { formatCurrency, formatDateBR } from '../../../utils/formatters';
import { QuickPresetInput, SelectableChipsField } from '../SmartFieldControls';

export interface FinanceiroRecordModalProps {
  open: boolean;
  editingFinId: string | null;
  savingFin: boolean;
  clients: Client[];
  clientCasesForFin: Case[];
  fClientId: string;
  fCaseId: string;
  fTipo: FinancialRecord['tipo'];
  fForma: NonNullable<FinancialRecord['formaPagamento']>;
  fDesc: string;
  fMoeda: CurrencyCode;
  fValor: number;
  fVenc: string;
  fParcelas: number;
  fStatus: FinancialRecord['status'];
  installmentPreview: { parcelaIndex: number; descricao: string; vencimento: string; valor: number }[];
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  onChangeClientId: (value: string) => void;
  onChangeCaseId: (value: string) => void;
  onChangeTipo: (value: FinancialRecord['tipo']) => void;
  onChangeForma: (value: NonNullable<FinancialRecord['formaPagamento']>) => void;
  onChangeDesc: (value: string) => void;
  onChangeMoeda: (value: CurrencyCode) => void;
  onChangeValor: (value: number) => void;
  onChangeVenc: (value: string) => void;
  onChangeParcelas: (value: number) => void;
  onChangeStatus: (value: FinancialRecord['status']) => void;
}

export const FinanceiroRecordModal: React.FC<FinanceiroRecordModalProps> = ({
  open,
  editingFinId,
  savingFin,
  clients,
  clientCasesForFin,
  fClientId,
  fCaseId,
  fTipo,
  fForma,
  fDesc,
  fMoeda,
  fValor,
  fVenc,
  fParcelas,
  fStatus,
  installmentPreview,
  onClose,
  onSubmit,
  onChangeClientId,
  onChangeCaseId,
  onChangeTipo,
  onChangeForma,
  onChangeDesc,
  onChangeMoeda,
  onChangeValor,
  onChangeVenc,
  onChangeParcelas,
  onChangeStatus,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={editingFinId ? 'Editar Lançamento Financeiro' : 'Novo Lançamento Financeiro'}
    >
      <form
        onSubmit={onSubmit}
        className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full max-h-[92vh] overflow-y-auto p-6 space-y-4 text-xs"
      >
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {editingFinId ? 'Editar Lançamento Financeiro' : 'Novo Lançamento / Parcelamento'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal de lançamento"
            className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Cliente</label>
            <select
              value={fClientId}
              onChange={(e) => {
                onChangeClientId(e.target.value);
                onChangeCaseId('');
              }}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            >
              <option value="">Sem cliente vinculado</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nomeCompleto}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Caso Vinculado</label>
            <select
              value={fCaseId}
              onChange={(e) => onChangeCaseId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            >
              <option value="">Opcional...</option>
              {clientCasesForFin.map((cs) => (
                <option key={cs.id} value={cs.id}>
                  {cs.titulo}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Categoria / Tipo</label>
            <select
              value={fTipo}
              onChange={(e) => onChangeTipo(e.target.value as FinancialRecord['tipo'])}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            >
              <option value="Honorários">Honorários</option>
              <option value="Taxa SERMIG">Taxa SERMIG</option>
              <option value="Apostila/Tradução">Apostila/Tradução</option>
              <option value="Despachante/Outros">Despachante/Outros</option>
            </select>
          </div>
          <SelectableChipsField
            label="Forma de Pagamento"
            value={fForma}
            onChange={(val) => onChangeForma(val as NonNullable<FinancialRecord['formaPagamento']>)}
            options={FORMAS_PAGAMENTO_OPTIONS}
          />
        </div>

        <QuickPresetInput
          label="Descrição *"
          value={fDesc}
          onChange={onChangeDesc}
          presets={DESCRICOES_FINANCEIRAS_OPTIONS}
          placeholder="Selecione uma descrição frequente acima ou digite..."
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Moeda</label>
            <select
              value={fMoeda}
              onChange={(e) => onChangeMoeda(e.target.value as CurrencyCode)}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            >
              <option value="BRL">BRL</option>
              <option value="USD">USD</option>
              <option value="CLP">CLP</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {!editingFinId && fParcelas > 1 ? 'Valor Total *' : 'Valor *'}
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={fValor}
              onChange={(e) => onChangeValor(Number(e.target.value))}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {!editingFinId && fParcelas > 1 ? '1º Vencimento *' : 'Vencimento *'}
            </label>
            <input
              type="date"
              required
              value={fVenc}
              onChange={(e) => onChangeVenc(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {!editingFinId && (
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Parcelamento Mensal</label>
              <select
                value={fParcelas}
                onChange={(e) => onChangeParcelas(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              >
                {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((n) => (
                  <option key={n} value={n}>
                    {n === 1 ? '1x (Lançamento único)' : `${n}x parcelas mensais iguais`}
                  </option>
                ))}
              </select>
            </div>
          )}
          {(editingFinId || fParcelas === 1) && (
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Status</label>
              <select
                value={fStatus}
                onChange={(e) => onChangeStatus(e.target.value as FinancialRecord['status'])}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              >
                <option value="Pendente">Pendente</option>
                <option value="Pago">Pago</option>
                <option value="Atrasado">Atrasado</option>
              </select>
            </div>
          )}
        </div>

        {/* Prévia das parcelas */}
        {installmentPreview.length > 1 && (
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-1.5">
            <p className="font-semibold text-slate-700 dark:text-slate-200">
              Prévia do parcelamento ({installmentPreview.length} lançamentos)
            </p>
            <div className="max-h-28 overflow-y-auto space-y-1 font-mono tabular-nums text-[11px] text-slate-600 dark:text-slate-300">
              {installmentPreview.map((p) => (
                <div key={p.parcelaIndex} className="flex justify-between gap-2">
                  <span className="font-sans truncate">{p.descricao}</span>
                  <span className="whitespace-nowrap">
                    {formatDateBR(p.vencimento)} · <strong>{formatCurrency(p.valor, fMoeda)}</strong>
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={savingFin}
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={savingFin}
            className="px-4 py-2 rounded-lg text-xs font-semibold text-white disabled:opacity-50"
            style={{ backgroundColor: 'var(--color-primary)' }}
          >
            {savingFin
              ? 'Salvando...'
              : editingFinId
                ? 'Salvar Alterações'
                : fParcelas > 1
                  ? `Gerar ${fParcelas} Parcelas`
                  : 'Salvar Lançamento'}
          </button>
        </div>
      </form>
    </div>
  );
};
