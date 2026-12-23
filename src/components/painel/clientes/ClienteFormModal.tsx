import React from 'react';
import type { Client, PaidConsultancyModality } from '../../../types/domain';
import { maskCPF, maskPhoneBR } from '../../../utils/formatters';
import { normalizePaidModality } from '../../../utils/portalAccess';
import { classifyClientEmailProvider } from '../../../utils/clientEmailAuth';
import { SafeDateInput } from '../../shared/SafeDateInput';

export interface ClienteFormModalProps {
  open: boolean;
  editingClient: Partial<Client> | null;
  editingClientDuplicate: Client | null | undefined;
  onChange: (next: Partial<Client>) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
  onOpenDuplicateDossier: (clientId: string) => void;
}

export const ClienteFormModal: React.FC<ClienteFormModalProps> = ({
  open,
  editingClient,
  editingClientDuplicate,
  onChange,
  onSubmit,
  onClose,
  onOpenDuplicateDossier,
}) => {
  if (!open || !editingClient) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <form onSubmit={onSubmit} className="bg-white dark:bg-[#0D1422] rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Cadastro de Cliente</h2>
        {editingClientDuplicate && (
          <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800/60 text-xs text-amber-950 dark:text-amber-300 flex flex-wrap items-center justify-between gap-2">
            <span>
              Possível duplicado encontrado: <strong>{editingClientDuplicate.nomeCompleto}</strong> ({editingClientDuplicate.email}).
            </span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenDuplicateDossier(editingClientDuplicate.id);
              }}
              className="underline font-semibold shrink-0"
            >
              Abrir Dossiê
            </button>
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Nome completo *</label>
            <input
              required
              value={editingClient.nomeCompleto || ''}
              onChange={(e) => onChange({ ...editingClient, nomeCompleto: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">E-mail de acesso ao Portal *</label>
            <input
              required
              type="email"
              value={editingClient.email || ''}
              onChange={(e) => onChange({ ...editingClient, email: e.target.value })}
              placeholder="cliente@email.com (Gmail, Outlook, iCloud, corporativo...)"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-sm"
            />
            {(() => {
              const providerInfo = classifyClientEmailProvider(editingClient.email);
              return (
                <p
                  className={`mt-1 text-[11px] leading-snug ${
                    providerInfo.isValid && !providerInfo.isGoogleDomain
                      ? 'text-[#8C6D14] dark:text-[#E5C77B]'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {providerInfo.adminHint}
                </p>
              );
            })()}
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">WhatsApp *</label>
            <input
              required
              value={editingClient.whatsapp || ''}
              onChange={(e) => onChange({ ...editingClient, whatsapp: maskPhoneBR(e.target.value) })}
              placeholder="+55 (00) 00000-0000"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">CPF</label>
            <input
              value={editingClient.cpf || ''}
              onChange={(e) => onChange({ ...editingClient, cpf: maskCPF(e.target.value) })}
              placeholder="000.000.000-00"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Data de nascimento</label>
            <SafeDateInput
              value={editingClient.dataNascimento || ''}
              onChange={(val) => onChange({ ...editingClient, dataNascimento: val })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Profissão</label>
            <input
              value={editingClient.profissao || ''}
              onChange={(e) => onChange({ ...editingClient, profissao: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Modalidade de Consultoria *</label>
            <select
              value={normalizePaidModality(editingClient.modalidadeConsultoria)}
              onChange={(e) =>
                onChange({
                  ...editingClient,
                  modalidadeConsultoria: e.target.value as PaidConsultancyModality,
                })
              }
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-sm bg-white dark:bg-[#0D1422]"
            >
              <option value="orientativa">Consultoria Orientativa (cliente protocola com nossa orientação e revisão)</option>
              <option value="completa">Consultoria Completa (nossa equipe executa todo o processo SERMIG)</option>
            </select>
          </div>
        </div>
        <div className="space-y-2">
          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              checked={Boolean(editingClient.portalLiberado)}
              onChange={(e) => onChange({ ...editingClient, portalLiberado: e.target.checked })}
            />
            Liberar acesso ao Portal do Cliente imediatamente (sincroniza com Google ou cadastro por e-mail e senha)
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              checked={Boolean(editingClient.simuladorSermigLiberado)}
              onChange={(e) => onChange({ ...editingClient, simuladorSermigLiberado: e.target.checked })}
            />
            Liberar Simulador SERMIG interativo no Portal deste cliente
          </label>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg text-xs font-semibold text-white"
            style={{ backgroundColor: 'var(--color-primary)' }}
          >
            Salvar Cliente
          </button>
        </div>
      </form>
    </div>
  );
};
