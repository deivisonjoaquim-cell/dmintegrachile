import React, { useMemo } from 'react';
import type { Case, Client, CurrencyCode, FinancialRecord } from '../../../types/domain';
import {
  DESCRICOES_FINANCEIRAS_OPTIONS,
  FINANCEIRO_STATUS_OPTIONS,
  FINANCEIRO_TIPO_OPTIONS,
  FORMAS_PAGAMENTO_OPTIONS,
  MOEDA_OPTIONS,
  PARCELAMENTO_OPTIONS,
} from '../../../utils/panelFieldCatalog';
import { formatCurrency, formatDateBR } from '../../../utils/formatters';
import {
  QuickPresetInput,
  SelectableChipsField,
  SlideOverDrawer,
  SmartCombobox,
} from '../SmartFieldControls';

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
  const clientOptions = useMemo(
    () =>
      clients.map((c) => ({
        value: c.id,
        label: c.nomeCompleto,
        hint: c.email,
      })),
    [clients],
  );

  const caseOptions = useMemo(
    () =>
      clientCasesForFin.map((cs) => ({
        value: cs.id,
        label: cs.titulo,
        hint: cs.tipoServico,
      })),
    [clientCasesForFin],
  );

  return (
    <SlideOverDrawer
      open={open}
      onClose={onClose}
      widthClass="max-w-lg"
      title={editingFinId ? 'Editar Lançamento Financeiro' : 'Novo Lançamento / Parcelamento'}
      subtitle="Selecione cliente, categoria, forma de pagamento e parcelas sem sair da lista financeira."
      footer={
        <>
          <button
            type="button"
            disabled={savingFin}
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-xs font-semibold text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#16304C]"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="financeiro-record-drawer-form"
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
        </>
      }
    >
      <form id="financeiro-record-drawer-form" onSubmit={onSubmit} className="space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <SmartCombobox
            label="Cliente"
            value={fClientId}
            onChange={(val) => {
              onChangeClientId(val);
              onChangeCaseId('');
            }}
            options={clientOptions}
            allowCustom={false}
            placeholder="Sem cliente vinculado"
            searchPlaceholder="Buscar cliente..."
          />
          <SmartCombobox
            label="Caso Vinculado"
            value={fCaseId}
            onChange={onChangeCaseId}
            options={caseOptions}
            allowCustom={false}
            placeholder={fClientId ? 'Opcional...' : 'Selecione um cliente'}
            searchPlaceholder="Buscar caso..."
            disabled={clientCasesForFin.length === 0}
          />
        </div>

        <SelectableChipsField
          label="Categoria / Tipo"
          value={fTipo}
          onChange={(val) => onChangeTipo(val as FinancialRecord['tipo'])}
          options={FINANCEIRO_TIPO_OPTIONS}
        />

        <SelectableChipsField
          label="Forma de Pagamento"
          value={fForma}
          onChange={(val) => onChangeForma(val as NonNullable<FinancialRecord['formaPagamento']>)}
          options={FORMAS_PAGAMENTO_OPTIONS}
        />

        <QuickPresetInput
          label="Descrição *"
          value={fDesc}
          onChange={onChangeDesc}
          presets={DESCRICOES_FINANCEIRAS_OPTIONS}
          placeholder="Selecione uma descrição frequente ou digite..."
        />

        <SelectableChipsField
          label="Moeda"
          value={fMoeda}
          onChange={(val) => onChangeMoeda(val as CurrencyCode)}
          options={MOEDA_OPTIONS}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
              {!editingFinId && fParcelas > 1 ? 'Valor Total *' : 'Valor *'}
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={fValor}
              onChange={(e) => onChangeValor(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-[#0B1F33] dark:text-slate-100 font-mono tabular-nums"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
              {!editingFinId && fParcelas > 1 ? '1º Vencimento *' : 'Vencimento *'}
            </label>
            <input
              type="date"
              required
              value={fVenc}
              onChange={(e) => onChangeVenc(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-[#0B1F33] dark:text-slate-100 font-mono tabular-nums"
            />
          </div>
        </div>

        {!editingFinId && (
          <SelectableChipsField
            label="Parcelamento Mensal"
            value={String(fParcelas)}
            onChange={(val) => onChangeParcelas(Number(val) || 1)}
            options={PARCELAMENTO_OPTIONS}
          />
        )}

        {(editingFinId || fParcelas === 1) && (
          <SelectableChipsField
            label="Status"
            value={fStatus}
            onChange={(val) => onChangeStatus(val as FinancialRecord['status'])}
            options={FINANCEIRO_STATUS_OPTIONS}
          />
        )}

        {installmentPreview.length > 1 && (
          <div className="p-3.5 rounded-xl bg-[#FAF9F6] dark:bg-[#0B192B] border border-[#E5DFD2] dark:border-[#1C324B] space-y-1.5">
            <p className="font-semibold text-[#0B1F33] dark:text-slate-100">
              Prévia do parcelamento ({installmentPreview.length} lançamentos)
            </p>
            <div className="max-h-36 overflow-y-auto space-y-1 font-mono tabular-nums text-[11px] text-slate-600 dark:text-slate-300">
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
      </form>
    </SlideOverDrawer>
  );
};
