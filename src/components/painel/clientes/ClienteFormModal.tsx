import React from 'react';
import type { Client, PaidConsultancyModality } from '../../../types/domain';
import { maskCPF, maskPhoneBR } from '../../../utils/formatters';
import { normalizePaidModality } from '../../../utils/portalAccess';
import { classifyClientEmailProvider } from '../../../utils/clientEmailAuth';
import { PROFISSOES_OPTIONS } from '../../../utils/panelFieldCatalog';
import { SafeDateInput } from '../../shared/SafeDateInput';
import { SelectableChipsField, SlideOverDrawer, SmartCombobox } from '../SmartFieldControls';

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
  return (
    <SlideOverDrawer
      open={Boolean(open && editingClient)}
      onClose={onClose}
      widthClass="max-w-lg"
      title={editingClient?.id ? 'Editar Cliente' : 'Cadastro de Cliente'}
      subtitle="Dados principais, modalidade contratada e liberação do Portal do Cliente."
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-xs font-semibold text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#16304C]"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="cliente-form-drawer"
            className="px-4 py-2 rounded-lg text-xs font-semibold text-white"
            style={{ backgroundColor: 'var(--color-primary)' }}
          >
            Salvar Cliente
          </button>
        </>
      }
    >
      {editingClient && (
        <form id="cliente-form-drawer" onSubmit={onSubmit} className="space-y-4 text-xs">
          {editingClientDuplicate && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800/60 text-xs text-amber-950 dark:text-amber-300 flex flex-wrap items-center justify-between gap-2">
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

          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
              Nome completo *
            </label>
            <input
              required
              value={editingClient.nomeCompleto || ''}
              onChange={(e) => onChange({ ...editingClient, nomeCompleto: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-xs text-[#0B1F33] dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2 space-y-1">
              <label className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
                E-mail de acesso ao Portal *
              </label>
              <input
                required
                type="email"
                value={editingClient.email || ''}
                onChange={(e) => onChange({ ...editingClient, email: e.target.value })}
                placeholder="cliente@email.com (Gmail, Outlook, iCloud, corporativo...)"
                className="w-full px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-xs text-[#0B1F33] dark:text-slate-100"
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

            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
                WhatsApp *
              </label>
              <input
                required
                value={editingClient.whatsapp || ''}
                onChange={(e) => onChange({ ...editingClient, whatsapp: maskPhoneBR(e.target.value) })}
                placeholder="+55 (00) 00000-0000"
                className="w-full px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-xs text-[#0B1F33] dark:text-slate-100 tabular-nums"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
                CPF
              </label>
              <input
                value={editingClient.cpf || ''}
                onChange={(e) => onChange({ ...editingClient, cpf: maskCPF(e.target.value) })}
                placeholder="000.000.000-00"
                className="w-full px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-xs text-[#0B1F33] dark:text-slate-100 tabular-nums"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
                Data de nascimento
              </label>
              <SafeDateInput
                value={editingClient.dataNascimento || ''}
                onChange={(val) => onChange({ ...editingClient, dataNascimento: val })}
                className="w-full px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-xs text-[#0B1F33] dark:text-slate-100 font-mono tabular-nums"
              />
            </div>

            <SmartCombobox
              label="Profissão"
              value={editingClient.profissao || ''}
              onChange={(val) => onChange({ ...editingClient, profissao: val })}
              options={PROFISSOES_OPTIONS}
              allowCustom
              placeholder="Selecionar profissão ou Outro..."
              searchPlaceholder="Buscar profissão..."
            />
          </div>

          <SelectableChipsField
            label="Modalidade de Consultoria *"
            value={normalizePaidModality(editingClient.modalidadeConsultoria)}
            onChange={(val) =>
              onChange({
                ...editingClient,
                modalidadeConsultoria: val as PaidConsultancyModality,
              })
            }
            options={[
              { value: 'orientativa', label: 'Consultoria Orientativa' },
              { value: 'completa', label: 'Consultoria Completa' },
            ]}
          />

          <div className="p-3.5 rounded-xl border border-[#E5DFD2] dark:border-[#1C324B] bg-[#FAF9F6] dark:bg-[#0B192B] space-y-2.5">
            <label className="flex items-start gap-2.5 text-xs text-[#0B1F33] dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(editingClient.portalLiberado)}
                onChange={(e) => onChange({ ...editingClient, portalLiberado: e.target.checked })}
                className="mt-0.5 rounded border-slate-300 dark:border-slate-600"
              />
              <span>
                Liberar acesso ao Portal do Cliente imediatamente (sincroniza com Google ou cadastro por e-mail e senha)
              </span>
            </label>
            <label className="flex items-start gap-2.5 text-xs text-[#0B1F33] dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(editingClient.simuladorSermigLiberado)}
                onChange={(e) => onChange({ ...editingClient, simuladorSermigLiberado: e.target.checked })}
                className="mt-0.5 rounded border-slate-300 dark:border-slate-600"
              />
              <span>
                Liberar Simulador SERMIG interativo no Portal deste cliente
              </span>
            </label>
          </div>
        </form>
      )}
    </SlideOverDrawer>
  );
};
