import React from 'react';
import { Shield } from 'lucide-react';
import type { BancarioConfig } from '../../../types/domain';

interface AdminBancarioTabProps {
  bancario: BancarioConfig | null;
  setBancario: React.Dispatch<React.SetStateAction<BancarioConfig | null>>;
  handleSaveBancario: (e: React.FormEvent) => void;
}

export const AdminBancarioTab: React.FC<AdminBancarioTabProps> = ({
  bancario,
  setBancario,
  handleSaveBancario,
}) => {
  return (
    <form
      onSubmit={handleSaveBancario}
      className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl p-6 space-y-4"
    >
      <div className="flex items-center gap-2">
        <Shield className="w-5 h-5 text-[var(--color-primary)]" />
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
          Dados Bancários Confidenciais (Somente Admin)
        </h2>
      </div>
      {bancario ? (
        <>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Dados Bancários Brasil (Banco / Agência / Conta — Titular Pessoa Física)
            </label>
            <textarea
              rows={3}
              value={bancario.dados_bancarios_br}
              onChange={(e) => setBancario({ ...bancario, dados_bancarios_br: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Dados Bancários no Chile (Opcional — Cuenta Vista / Corriente / RUT, se aplicável)
            </label>
            <textarea
              rows={3}
              value={bancario.dados_bancarios_cl}
              onChange={(e) => setBancario({ ...bancario, dados_bancarios_cl: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Dados Wise / Remessa Internacional
            </label>
            <textarea
              rows={2}
              value={bancario.dados_wise}
              onChange={(e) => setBancario({ ...bancario, dados_wise: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-lg text-xs font-semibold text-white"
            style={{ backgroundColor: 'var(--color-primary)' }}
          >
            Salvar Dados Bancários
          </button>
        </>
      ) : (
        <p className="text-xs text-slate-500 dark:text-slate-400">Carregando dados bancários...</p>
      )}
    </form>
  );
};
