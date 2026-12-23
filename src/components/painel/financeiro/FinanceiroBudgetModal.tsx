import React from 'react';
import { Plus, Trash2, X } from 'lucide-react';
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
import { BUDGET_PRESETS } from '../../../utils/panelFieldCatalog';
import { formatCurrency } from '../../../utils/formatters';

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
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={editingBudgetId ? 'Editar Orçamento' : 'Novo Orçamento'}
    >
      <form
        onSubmit={onSubmit}
        className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-slate-800 rounded-xl max-w-3xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {editingBudgetId ? `Editar Orçamento ${bNumero}` : `Novo Orçamento (${bNumero})`}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Use um modelo pronto calibrado com a tabela SERMIG/CNJ ou personalize etapas, valores e condições.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal de orçamento"
            className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modelos Prontos (1 clique) */}
        {!editingBudgetId && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Modelos Comerciais Prontos</p>
            <div className="flex flex-wrap gap-1.5">
              {BUDGET_PRESET_TEMPLATES.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onApplyPreset(preset)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Campos Principais */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Cliente *</label>
            <select
              required
              value={bClientId}
              onChange={(e) => {
                onChangeClientId(e.target.value);
                onChangeCaseId('');
              }}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            >
              <option value="">Selecione...</option>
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
              value={bCaseId}
              onChange={(e) => onChangeCaseId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            >
              <option value="">Opcional...</option>
              {clientCasesForBudget.map((cs) => (
                <option key={cs.id} value={cs.id}>
                  {cs.titulo}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Modalidade</label>
            <select
              value={bModalidade}
              onChange={(e) => onChangeModalidade(e.target.value as PaidConsultancyModality)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            >
              <option value="completa">Consultoria Completa</option>
              <option value="orientativa">Consultoria Orientativa</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Título da Proposta *</label>
            <input
              required
              value={bTitulo}
              onChange={(e) => onChangeTitulo(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Status Inicial</label>
            <select
              value={bStatus}
              onChange={(e) => onChangeStatus(e.target.value as Budget['status'])}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            >
              <option value="Enviado ao Cliente">Enviado ao Cliente (visível no Portal)</option>
              <option value="Rascunho">Rascunho (uso interno)</option>
              <option value="Aprovado">Aprovado</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Modelo de Cobrança</label>
            <select
              value={bTipoCobranca}
              onChange={(e) => onChangeTipoCobranca(e.target.value as Budget['tipoCobranca'])}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            >
              <option value="Por Etapa Realizada">Por Etapa Realizada</option>
              <option value="Por Serviço Escolhido">Por Serviço Escolhido</option>
              <option value="Pacote Completo">Pacote Completo</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Moeda Principal</label>
            <select
              value={bMoeda}
              onChange={(e) => onChangeMoeda(e.target.value as CurrencyCode)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            >
              <option value="BRL">BRL (R$)</option>
              <option value="USD">USD ($)</option>
              <option value="CLP">CLP ($)</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Validade da Proposta *</label>
            <input
              type="date"
              required
              value={bValidade}
              onChange={(e) => onChangeValidade(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono tabular-nums"
            />
          </div>
        </div>

        {/* Inserção Rápida de Pacotes Prontos (1 clique) */}
        <div className="p-3 rounded-xl border border-[#E5DFD2] dark:border-[#1C324B] bg-[#FAF9F6] dark:bg-[#11263D] space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8C6D14] dark:text-[#E5C76B]">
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
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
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
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#162238]"
            >
              <Plus className="w-3.5 h-3.5" />
              Adicionar Etapa / Item
            </button>
          </div>

          {bItems.map((it, idx) => (
            <div
              key={it.id}
              className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-2 text-xs"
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
                  className="sm:col-span-6 w-full min-w-0 px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
                <input
                  value={it.etapaVinculada}
                  onChange={(e) => {
                    const next = [...bItems];
                    next[idx] = { ...it, etapaVinculada: e.target.value };
                    onChangeItems(next);
                  }}
                  placeholder="Etapa (ex: 1–3)"
                  className="sm:col-span-2 w-full min-w-0 px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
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
                  className="sm:col-span-2 w-full min-w-0 px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono tabular-nums"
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
                    className="w-full min-w-0 px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono tabular-nums"
                  />
                  {bItems.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onChangeItems((prev) => prev.filter((x) => x.id !== it.id))}
                      aria-label={`Remover item ${idx + 1}`}
                      className="p-1.5 rounded border border-red-200 dark:border-red-900/60 text-[#C82333] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60 shrink-0"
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
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start text-xs pt-2 border-t border-slate-200 dark:border-slate-800">
          <div className="md:col-span-7 space-y-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Desconto Comercial ({bMoeda})
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={bDesconto}
                onChange={(e) => onChangeDesconto(Math.max(0, Number(e.target.value) || 0))}
                className="w-40 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Condições de Pagamento &amp; Observações
              </label>
              <textarea
                rows={2}
                value={bCondicoes}
                onChange={(e) => onChangeCondicoes(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="md:col-span-5 p-4 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-1.5">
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
            <div className="flex justify-between pt-2 mt-1 border-t border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white">
              <span>Total Geral</span>
              <span className="font-mono tabular-nums">{formatCurrency(modalBudgetTotals.totalGeral, bMoeda)}</span>
            </div>
            <p className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400 pt-0.5">
              Ref.: {formatCurrency(modalBudgetConverted.BRL, 'BRL')} · {formatCurrency(modalBudgetConverted.USD, 'USD')} ·{' '}
              {formatCurrency(modalBudgetConverted.CLP, 'CLP')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={savingBudget}
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            Cancelar
          </button>
          <button
            type="submit"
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
        </div>
      </form>
    </div>
  );
};
