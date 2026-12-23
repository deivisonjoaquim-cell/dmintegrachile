import React from 'react';
import { FileSpreadsheet, Loader2, Plus, X } from 'lucide-react';
import type { AddDrawerMode } from './b2bHelpers';

export interface B2BManualLeadDraft {
  empresa: string;
  responsavel: string;
  email: string;
  regiao: string;
  nicho: string;
  siteOuRede: string;
}

export interface B2BManualLeadDrawerProps {
  open: boolean;
  addDrawerMode: AddDrawerMode;
  manualDraft: B2BManualLeadDraft;
  bulkText: string;
  savingManual: boolean;
  onChangeMode: (mode: AddDrawerMode) => void;
  onChangeDraft: React.Dispatch<React.SetStateAction<B2BManualLeadDraft>>;
  onChangeBulkText: (value: string) => void;
  onSubmitSingle: (e: React.FormEvent) => void;
  onSubmitBulk: (e: React.FormEvent) => void;
  onClose: () => void;
}

export const B2BManualLeadDrawer: React.FC<B2BManualLeadDrawerProps> = ({
  open,
  addDrawerMode,
  manualDraft,
  bulkText,
  savingManual,
  onChangeMode,
  onChangeDraft,
  onChangeBulkText,
  onSubmitSingle,
  onSubmitBulk,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      data-testid="b2b-manual-lead-form"
      className="rounded-xl border border-[#C9A86A]/45 bg-amber-50/40 dark:bg-[#111B2E] p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onChangeMode('single')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              addDrawerMode === 'single'
                ? 'bg-[#0B1F33] text-white dark:bg-[#C9A86A] dark:text-[#070E1C]'
                : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-[#182842]'
            }`}
          >
            Adicionar 1 empresa
          </button>
          <button
            type="button"
            data-testid="b2b-bulk-mode-tab"
            onClick={() => onChangeMode('bulk')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              addDrawerMode === 'bulk'
                ? 'bg-[#0B1F33] text-white dark:bg-[#C9A86A] dark:text-[#070E1C]'
                : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-[#182842]'
            }`}
          >
            Importar lista / CSV em lote
          </button>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-slate-500 hover:text-slate-700 dark:text-slate-400"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {addDrawerMode === 'single' ? (
        <form onSubmit={onSubmitSingle} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <input
              required
              value={manualDraft.empresa}
              onChange={(e) => onChangeDraft((d) => ({ ...d, empresa: e.target.value }))}
              placeholder="Nome da empresa / corretora *"
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs"
            />
            <input
              value={manualDraft.responsavel}
              onChange={(e) => onChangeDraft((d) => ({ ...d, responsavel: e.target.value }))}
              placeholder="Responsável ou equipe"
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs"
            />
            <input
              required
              type="email"
              value={manualDraft.email}
              onChange={(e) => onChangeDraft((d) => ({ ...d, email: e.target.value }))}
              placeholder="E-mail comercial verificado *"
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs"
            />
            <input
              value={manualDraft.regiao}
              onChange={(e) => onChangeDraft((d) => ({ ...d, regiao: e.target.value }))}
              placeholder="Cidade / Região no Chile"
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs"
            />
            <input
              value={manualDraft.nicho}
              onChange={(e) => onChangeDraft((d) => ({ ...d, nicho: e.target.value }))}
              placeholder="Nicho / Rubro"
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs"
            />
            <input
              value={manualDraft.siteOuRede}
              onChange={(e) => onChangeDraft((d) => ({ ...d, siteOuRede: e.target.value }))}
              placeholder="Site ou rede social verificada (https://...)"
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={savingManual}
              data-testid="b2b-manual-lead-save-btn"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0B1F33] text-white dark:bg-[#C9A86A] dark:text-[#070E1C] text-xs font-semibold disabled:opacity-50"
            >
              {savingManual ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              Adicionar à Fila
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={onSubmitBulk} className="space-y-2.5">
          <p className="text-[11px] text-slate-600 dark:text-slate-300">
            Cole uma empresa por linha no formato <span className="font-mono">Empresa; email@empresa.cl; Cidade; Nicho; https://site.cl</span> (ou apenas os e-mails). A trava anti-duplicidade remove contatos já abordados automaticamente.
          </p>
          <textarea
            rows={5}
            value={bulkText}
            onChange={(e) => onChangeBulkText(e.target.value)}
            placeholder={'Andes Propiedades; contacto@andespropiedades.cl; Pucón; Corredoras de Propiedades; https://andespropiedades.cl\nSur Contabilidad; info@surcontabilidad.cl; Puerto Varas; Contabilidad'}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#08101D] text-xs font-mono text-slate-900 dark:text-slate-100"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={savingManual}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0B1F33] text-white dark:bg-[#C9A86A] dark:text-[#070E1C] text-xs font-semibold disabled:opacity-50"
            >
              {savingManual ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileSpreadsheet className="w-3.5 h-3.5" />}
              Importar para a Fila
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
