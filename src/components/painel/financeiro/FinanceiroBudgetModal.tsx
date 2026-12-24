import React, { useMemo } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type {
  Budget,
  BudgetItem,
  Case,
  Client,
  CurrencyCode,
  PaidConsultancyModality,
} from '../../../types/domain';
import { makeId } from '../../../services/firestoreService';
import { BUDGET_PRESET_TEMPLATES } from '../../../utils/budgetUtils';
import {
  BUDGET_CONDICOES_PRESETS,
  BUDGET_PRESETS,
  BUDGET_STATUS_OPTIONS,
  BUDGET_TIPO_COBRANCA_OPTIONS,
  MOEDA_OPTIONS,
} from '../../../utils/panelFieldCatalog';
import { formatCurrency } from '../../../utils/formatters';
import {
  QuickPresetInput,
  SelectableChipsField,
  SlideOverDrawer,
  SmartCombobox,
} from '../SmartFieldControls';

export interface FinanceiroBudgetModalProps {
  open: boolean;
  editingBudgetId: string | null;
  savingBudget: boolean;
  clients: Client[];
  clientCasesForBudget: Case[];
  bNumero: string;
  bClientId: string;
  bCaseId: string;
  bModalidade: PaidConsultancyModality;
  bTitulo: string;
  bStatus: Budget['status'];
  bTipoCobranca: Budget['tipoCobranca'];
  bMoeda: CurrencyCode;
  bValidade: string;
  bItems: BudgetItem[];
  bDesconto: number;
  bCondicoes: string;
  modalBudgetTotals: {
    totalHonorarios: number;
    totalTaxas: number;
    descontoAplicado: number;
    totalGeral: number;
  };
  modalBudgetConverted: Record<CurrencyCode, number>;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  onApplyPreset: (preset: (typeof BUDGET_PRESET_TEMPLATES)[number]) => void;
  onChangeClientId: (value: string) => void;
  onChangeCaseId: (value: string) => void;
  onChangeModalidade: (value: PaidConsultancyModality) => void;
  onChangeTitulo: (value: string) => void;
  onChangeStatus: (value: Budget['status']) => void;
  onChangeTipoCobranca: (value: Budget['tipoCobranca']) => void;
  onChangeMoeda: (value: CurrencyCode) => void;
  onChangeValidade: (value: string) => void;
  onChangeItems: React.Dispatch<React.SetStateAction<BudgetItem[]>>;
  onChangeDesconto: (value: number) => void;
  onChangeCondicoes: (value: string) => void;
}

export const FinanceiroBudgetModal: React.FC<FinanceiroBudgetModalProps> = ({
  open,
  editingBudgetId,
  savingBudget,
  clients,
  clientCasesForBudget,
  bNumero,
  bClientId,
  bCaseId,
  bModalidade,
  bTitulo,
  bStatus,
  bTipoCobranca,
  bMoeda,
  bValidade,
  bItems,
  bDesconto,
  bCondicoes,
  modalBudgetTotals,
  modalBudgetConverted,
  onClose,
  onSubmit,
  onApplyPreset,
  onChangeClientId,
  onChangeCaseId,
  onChangeModalidade,
  onChangeTitulo,
  onChangeStatus,
  onChangeTipoCobranca,
  onChangeMoeda,
  onChangeValidade,
  onChangeItems,
  onChangeDesconto,
  onChangeCondicoes,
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
      clientCasesForBudget.map((cs) => ({
        value: cs.id,
        label: cs.titulo,
        hint: cs.tipoServico,
      })),
    [clientCasesForBudget],
  );

  return (
    <SlideOverDrawer
      open={open}
      onClose={onClose}
      widthClass="max-w-2xl"
      title={editingBudgetId ? `Editar Orçamento ${bNumero}` : `Novo Orçamento (${bNumero})`}
      subtitle="Use um modelo pronto calibrado ou personalize etapas, valores e condições."
      footer={
        <>
          <button
            type="button"
            disabled={savingBudget}
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-xs font-semibold text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#16304C]"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="financeiro-budget-drawer-form"
            disabled={savingBudget}
            className="px-4 py-2 rounded-lg text-xs font-semibold text-white disabled:opacity-50"
            style={{ backgroundColor: 'var(--color-primary)' }}
          >
            {savingBudget
              ? 'Salvando...'
              : editingBudgetId
                ? 'Salvar Alterações'
                : bStatus === 'Rascunho'
                  ? 'Salvar Rascunho'
                  : 'Criar e Liberar ao Cliente'}
          </button>
        </>
      }
    >
      <form id="financeiro-budget-drawer-form" onSubmit={onSubmit} className="space-y-5 text-xs">
        {/* Modelos Prontos (1 clique) */}
        {!editingBudgetId && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold text-[#334155] dark:text-slate-300">
              Modelos Comerciais Prontos
            </p>
            <div className="flex flex-wrap gap-1.5">
              {BUDGET_PRESET_TEMPLATES.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onApplyPreset(preset)}
                  className="px-2.5 py-1.5 rounded-lg border border-[#E5DFD2] dark:border-[#243B56] bg-[#FAF9F6] dark:bg-[#11263D] text-xs font-medium text-[#0B1F33] dark:text-slate-200 hover:border-[#C8A236] transition-colors"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Vínculo Cliente & Caso */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <SmartCombobox
            label="Cliente *"
            value={bClientId}
            onChange={(val) => {
              onChangeClientId(val);
              onChangeCaseId('');
            }}
            options={clientOptions}
            allowCustom={false}
            placeholder="Selecione o cliente..."
            searchPlaceholder="Buscar cliente..."
          />
          <SmartCombobox
            label="Caso Vinculado"
            value={bCaseId}
            onChange={onChangeCaseId}
            options={caseOptions}
            allowCustom={false}
            placeholder={bClientId ? 'Opcional...' : 'Selecione um cliente'}
            searchPlaceholder="Buscar caso..."
            disabled={clientCasesForBudget.length === 0}
          />
        </div>

        <SelectableChipsField
          label="Modalidade"
          value={bModalidade}
          onChange={(val) => onChangeModalidade(val as PaidConsultancyModality)}
          options={[
            { value: 'completa', label: 'Consultoria Completa' },
            { value: 'orientativa', label: 'Consultoria Orientativa' },
          ]}
        />

        <div className="space-y-1">
          <label className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
            Título da Proposta *
          </label>
          <input
            required
            value={bTitulo}
            onChange={(e) => onChangeTitulo(e.target.value)}
            placeholder="Ex.: Assessoria Migratória Completa — Visto Mercosul"
            className="w-full px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-[#0B1F33] dark:text-slate-100"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <SelectableChipsField
            label="Status Inicial"
            value={bStatus}
            onChange={(val) => onChangeStatus(val as Budget['status'])}
            options={BUDGET_STATUS_OPTIONS}
          />
          <SelectableChipsField
            label="Modelo de Cobrança"
            value={bTipoCobranca}
            onChange={(val) => onChangeTipoCobranca(val as Budget['tipoCobranca'])}
            options={BUDGET_TIPO_COBRANCA_OPTIONS}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
          <SelectableChipsField
            label="Moeda Principal"
            value={bMoeda}
            onChange={(val) => onChangeMoeda(val as CurrencyCode)}
            options={MOEDA_OPTIONS}
          />
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
              Validade da Proposta *
            </label>
            <input
              type="date"
              required
              value={bValidade}
              onChange={(e) => onChangeValidade(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-[#0B1F33] dark:text-slate-100 font-mono tabular-nums"
            />
          </div>
        </div>

        {/* Inserção Rápida de Pacotes Prontos (1 clique) */}
        <div className="p-3 rounded-xl border border-[#E5DFD2] dark:border-[#1C324B] bg-[#FAF9F6] dark:bg-[#11263D] space-y-2">
          <p className="text-[11px] font-semibold text-[#8C6D14] dark:text-[#E5C76B]">
            Adicionar pacote pronto em 1 clique
          </p>
          <div className="flex flex-wrap gap-1.5">
            {BUDGET_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  onChangeItems((prev) => [
                    ...prev,
                    {
                      id: makeId('bi'),
                      descricao: preset.descricao,
                      etapaVinculada: preset.etapas,
                      valorHonorarios: preset.honorarios,
                      taxasEstimadasTerceiros: preset.taxasEstimadas,
                      moeda: bMoeda,
                      statusEtapa: 'Aguardando',
                    },
                  ]);
                }}
                className="px-2.5 py-1 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] bg-white dark:bg-[#0D1E31] text-[11px] font-medium text-[#0B1F33] dark:text-slate-200 hover:border-[#C8A236] transition-colors whitespace-nowrap"
              >
                + {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Itens / Etapas Dinâmicos */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#0B1F33] dark:text-slate-200">
              Itens e Etapas ({bItems.length})
            </p>
            <button
              type="button"
              onClick={() =>
                onChangeItems((prev) => [
                  ...prev,
                  {
                    id: makeId('bi'),
                    descricao: `Etapa ${prev.length + 1} — `,
                    etapaVinculada: `Etapa ${prev.length + 1}`,
                    valorHonorarios: 0,
                    taxasEstimadasTerceiros: 0,
                    moeda: bMoeda,
                    statusEtapa: 'Aguardando',
                  },
                ])
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-xs font-semibold text-[#0B1F33] dark:text-slate-100 hover:bg-[#FAF9F6] dark:hover:bg-[#16304C]"
            >
              <Plus className="w-3.5 h-3.5" />
              Adicionar Etapa
            </button>
          </div>

          {bItems.map((it, idx) => (
            <div
              key={it.id}
              className="p-3 rounded-xl bg-[#FAF9F6] dark:bg-[#0B192B] border border-[#E5DFD2] dark:border-[#1C324B] space-y-2 text-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <input
                  required
                  value={it.descricao}
                  onChange={(e) => {
                    const next = [...bItems];
                    next[idx] = { ...it, descricao: e.target.value };
                    onChangeItems(next);
                  }}
                  placeholder="Descrição da etapa ou entrega..."
                  className="sm:col-span-6 w-full min-w-0 px-2.5 py-1.5 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0D1E31] text-[#0B1F33] dark:text-white"
                />
                <input
                  value={it.etapaVinculada}
                  onChange={(e) => {
                    const next = [...bItems];
                    next[idx] = { ...it, etapaVinculada: e.target.value };
                    onChangeItems(next);
                  }}
                  placeholder="Etapa (ex: 1–3)"
                  className="sm:col-span-2 w-full min-w-0 px-2.5 py-1.5 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0D1E31] text-[#0B1F33] dark:text-white"
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={it.valorHonorarios}
                  onChange={(e) => {
                    const next = [...bItems];
                    next[idx] = { ...it, valorHonorarios: Number(e.target.value) };
                    onChangeItems(next);
                  }}
                  placeholder="Honorários"
                  aria-label={`Honorários do item ${idx + 1}`}
                  className="sm:col-span-2 w-full min-w-0 px-2.5 py-1.5 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0D1E31] text-[#0B1F33] dark:text-white font-mono tabular-nums"
                />
                <div className="sm:col-span-2 flex items-center gap-1.5">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={it.taxasEstimadasTerceiros}
                    onChange={(e) => {
                      const next = [...bItems];
                      next[idx] = { ...it, taxasEstimadasTerceiros: Number(e.target.value) };
                      onChangeItems(next);
                    }}
                    placeholder="Taxas est."
                    aria-label={`Taxas estimadas do item ${idx + 1}`}
                    className="w-full min-w-0 px-2.5 py-1.5 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0D1E31] text-[#0B1F33] dark:text-white font-mono tabular-nums"
                  />
                  {bItems.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onChangeItems((prev) => prev.filter((x) => x.id !== it.id))}
                      aria-label={`Remover item ${idx + 1}`}
                      className="p-1.5 rounded-lg border border-red-200 dark:border-red-900/60 text-[#C82333] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Desconto + Condições + Resumo ao vivo */}
        <div className="space-y-4 pt-3 border-t border-[#E5DFD2] dark:border-[#1C324B]">
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
              Desconto Comercial ({bMoeda})
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={bDesconto}
              onChange={(e) => onChangeDesconto(Math.max(0, Number(e.target.value) || 0))}
              className="w-40 px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-[#0B1F33] dark:text-white font-mono tabular-nums"
            />
          </div>

          <QuickPresetInput
            label="Condições de Pagamento & Observações"
            value={bCondicoes}
            onChange={onChangeCondicoes}
            presets={BUDGET_CONDICOES_PRESETS}
            multiline
            rows={2}
            placeholder="Escolha uma condição pronta ou escreva..."
          />

          <div className="p-4 rounded-xl bg-[#FAF9F6] dark:bg-[#0B192B] border border-[#E5DFD2] dark:border-[#1C324B] space-y-1.5">
            <div className="flex justify-between text-slate-600 dark:text-slate-300">
              <span>Honorários</span>
              <span className="font-mono tabular-nums font-semibold">
                {formatCurrency(modalBudgetTotals.totalHonorarios, bMoeda)}
              </span>
            </div>
            <div className="flex justify-between text-slate-600 dark:text-slate-300">
              <span>Taxas Est. Terceiros</span>
              <span className="font-mono tabular-nums">
                {formatCurrency(modalBudgetTotals.totalTaxas, bMoeda)}
              </span>
            </div>
            {modalBudgetTotals.descontoAplicado > 0 && (
              <div className="flex justify-between text-[#1E7E34] dark:text-emerald-400">
                <span>Desconto</span>
                <span className="font-mono tabular-nums font-semibold">
                  -{formatCurrency(modalBudgetTotals.descontoAplicado, bMoeda)}
                </span>
              </div>
            )}
            <div className="flex justify-between pt-2 mt-1 border-t border-[#E5DFD2] dark:border-[#1C324B] text-sm font-bold text-[#0B1F33] dark:text-white">
              <span>Total Geral</span>
              <span className="font-mono tabular-nums">{formatCurrency(modalBudgetTotals.totalGeral, bMoeda)}</span>
            </div>
            <p className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400 pt-0.5">
              Ref.: {formatCurrency(modalBudgetConverted.BRL, 'BRL')} · {formatCurrency(modalBudgetConverted.USD, 'USD')} ·{' '}
              {formatCurrency(modalBudgetConverted.CLP, 'CLP')}
            </p>
          </div>
        </div>
      </form>
    </SlideOverDrawer>
  );
};
