import React from 'react';
import { X } from 'lucide-react';
import type { CsvClientPreviewRow } from './clientesConstants';

export interface ClienteCsvImportModalProps {
  open: boolean;
  csvRawText: string;
  csvImporting: boolean;
  parsedCsvPreview: CsvClientPreviewRow[];
  onChangeRawText: (text: string) => void;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}

export const ClienteCsvImportModal: React.FC<ClienteCsvImportModalProps> = ({
  open,
  csvRawText,
  csvImporting,
  parsedCsvPreview,
  onChangeRawText,
  onConfirm,
  onClose,
}) => {
  if (!open) return null;

  const validCount = parsedCsvPreview.filter((r) => r.status === 'valido').length;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="bg-white dark:bg-[#0D1422] rounded-xl max-w-2xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Importar Clientes via CSV</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1E2E47]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-300">
          Formato esperado (separado por ponto e vírgula ou vírgula): <code>Nome;Email;WhatsApp;CPF</code>
        </p>
        <input
          type="file"
          accept=".csv,.txt"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            void f.text().then((txt) => onChangeRawText(txt));
          }}
          className="text-xs"
        />
        <textarea
          rows={5}
          value={csvRawText}
          onChange={(e) => onChangeRawText(e.target.value)}
          placeholder="Maria Silva;maria@email.com;+55 11 99999-0000;000.000.000-00"
          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-mono"
        />
        {parsedCsvPreview.length > 0 && (
          <div className="border border-slate-200 dark:border-[#1E2E47] rounded-lg max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-[#1E2E47] text-xs">
            {parsedCsvPreview.map((r) => (
              <div key={r.rowNum} className="px-3 py-2 flex items-center justify-between gap-2">
                <span className="truncate">
                  Linha {r.rowNum}: <strong>{r.nomeCompleto || '—'}</strong> ({r.email || 'sem email'})
                </span>
                <span className={r.status === 'valido' ? 'text-[#1E7E34] font-semibold' : 'text-[#C82333] font-semibold'}>
                  {r.status === 'valido' ? 'Válido' : r.motivo}
                </span>
              </div>
            ))}
          </div>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={csvImporting || validCount === 0}
            onClick={() => void onConfirm()}
            className="px-4 py-2 rounded-lg text-xs font-semibold text-white disabled:opacity-50"
            style={{ backgroundColor: 'var(--color-primary)' }}
          >
            {csvImporting ? 'Importando...' : `Importar ${validCount} válido(s)`}
          </button>
        </div>
      </div>
    </div>
  );
};
