import React from 'react';
import { Download, Lock, X } from 'lucide-react';
import type {
  CaseDocument,
  Dependent,
  DocCategory,
  EmpresaConfig,
  UserRole,
} from '../../../types/domain';
import {
  DOCUMENTO_CATEGORIA_OPTIONS,
  DOCUMENTO_OBSERVACOES_PRESETS,
  DOCUMENTOS_EXTRAS_OPTIONS,
  MOTIVOS_ENCERRAMENTO_OPTIONS,
  ORGAOS_EMISSORES_OPTIONS,
} from '../../../utils/panelFieldCatalog';
import {
  inferDownloadFilename,
  isPreviewableImageDoc,
  triggerDocumentDownload,
} from '../../../utils/documentViewerUrl';
import { SafeDateInput } from '../../shared/SafeDateInput';
import {
  QuickPresetInput,
  SelectableChipsField,
  SlideOverDrawer,
  SmartCombobox,
} from '../SmartFieldControls';
import type { CaseOverrideModalState } from './clientesConstants';

export interface CaseModalsProps {
  empresa: EmpresaConfig;
  role: UserRole;
  caseDependents: Dependent[];
  overrideModal: CaseOverrideModalState | null;
  onChangeOverrideModal: (next: CaseOverrideModalState | null) => void;
  onConfirmOverride: (e: React.FormEvent) => void;
  closeCaseModalOpen: boolean;
  closeCaseReason: string;
  onChangeCloseCaseReason: (reason: string) => void;
  onConfirmCloseCase: (e: React.FormEvent) => void;
  onCloseCaseModal: () => void;
  previewDocModal: CaseDocument | null;
  resolvedPreviewModalUrl: string | null;
  onClosePreviewDocModal: () => void;
  onLogSensitiveDocumentAccess: (doc: CaseDocument, action: 'visualizar' | 'baixar', role: UserRole) => Promise<void>;
  docModalOpen: boolean;
  editingDoc: Partial<CaseDocument> | null;
  onChangeEditingDoc: (next: Partial<CaseDocument> | null) => void;
  onSaveFullDocModal: (e: React.FormEvent) => void;
  onCloseDocModal: () => void;
}

export const CaseModals: React.FC<CaseModalsProps> = ({
  empresa,
  role,
  caseDependents,
  overrideModal,
  onChangeOverrideModal,
  onConfirmOverride,
  closeCaseModalOpen,
  closeCaseReason,
  onChangeCloseCaseReason,
  onConfirmCloseCase,
  onCloseCaseModal,
  previewDocModal,
  resolvedPreviewModalUrl,
  onClosePreviewDocModal,
  onLogSensitiveDocumentAccess,
  docModalOpen,
  editingDoc,
  onChangeEditingDoc,
  onSaveFullDocModal,
  onCloseDocModal,
}) => (
  <>
    {/* Modal de Override do Bloqueio Mínimo de Protocolo */}
    {overrideModal && (
      <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4" role="dialog" aria-modal="true">
        <form onSubmit={onConfirmOverride} className="bg-white dark:bg-[#0D1422] rounded-xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
          <div className="flex items-center gap-2 text-[#C82333] dark:text-red-400">
            <Lock className="w-5 h-5" />
            <h3 className="text-base font-bold">Bloqueio de Protocolo Mínimo ({empresa.bloqueioProtocoloMinimo || 100}%)</h3>
          </div>
          <div className="text-xs text-slate-700 dark:text-slate-200 space-y-1 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-lg p-3">
            <p className="font-semibold text-[#C82333] dark:text-red-400">Pendências impeditivas para Etapa {overrideModal.targetStage}:</p>
            {overrideModal.reasons.map((r, i) => (
              <p key={i}>• {r}</p>
            ))}
          </div>
          <textarea
            required
            rows={3}
            value={overrideModal.justificativa}
            onChange={(e) => onChangeOverrideModal({ ...overrideModal, justificativa: e.target.value })}
            placeholder="Justificativa técnica do administrador..."
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs"
          />
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => onChangeOverrideModal(null)}
              className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold"
            >
              Cancelar
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#C82333]">
              Autorizar Override &amp; Avançar
            </button>
          </div>
        </form>
      </div>
    )}

    {/* Modal Encerrar Caso */}
    {closeCaseModalOpen && (
      <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4" role="dialog" aria-modal="true">
        <form onSubmit={onConfirmCloseCase} className="bg-white dark:bg-[#0D1422] rounded-xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Encerrar Caso Migratório</h3>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            O caso avançará para a Etapa 15 (Encerrado) mantendo todo o dossiê, documentos e auditoria preservados.
          </p>
          <QuickPresetInput
            label="Motivo do encerramento *"
            value={closeCaseReason}
            onChange={onChangeCloseCaseReason}
            presets={MOTIVOS_ENCERRAMENTO_OPTIONS}
            multiline
            rows={3}
            placeholder="Selecione um motivo frequente acima ou descreva..."
          />
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={onCloseCaseModal}
              className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold"
            >
              Cancelar
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#C82333]">
              Confirmar Encerramento
            </button>
          </div>
        </form>
      </div>
    )}

    {/* Modal Preview Documento (PDF/Imagem) */}
    {previewDocModal && previewDocModal.arquivoUrl && (
      <div
        className="fixed inset-0 z-50 bg-slate-900/75 flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        onClick={onClosePreviewDocModal}
      >
        <div
          className="bg-white dark:bg-[#0D1422] rounded-xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="px-5 py-3 border-b border-slate-200 dark:border-[#1E2E47] flex items-center justify-between gap-3 shrink-0">
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">{previewDocModal.nomeDocumento}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {previewDocModal.pessoa} · Versão {previewDocModal.versao}
                {previewDocModal.arquivoNome ? ` · ${previewDocModal.arquivoNome}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  void onLogSensitiveDocumentAccess(previewDocModal, 'baixar', role);
                  triggerDocumentDownload(
                    previewDocModal.arquivoUrl!,
                    inferDownloadFilename(previewDocModal),
                  );
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1F33] dark:bg-[#C8A236] text-white dark:text-[#0B1523] text-xs font-bold hover:opacity-90"
              >
                <Download className="w-3.5 h-3.5" />
                Baixar arquivo
              </button>
              <button
                type="button"
                onClick={onClosePreviewDocModal}
                aria-label="Fechar pré-visualização"
                className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1E2E47] shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="flex-1 bg-slate-100 dark:bg-[#162238] p-4 overflow-auto flex items-center justify-center min-h-[380px]">
            {isPreviewableImageDoc(previewDocModal) ? (
              <img
                src={previewDocModal.arquivoUrl}
                alt={previewDocModal.nomeDocumento}
                className="max-h-[70vh] w-auto object-contain rounded shadow-md bg-white"
              />
            ) : resolvedPreviewModalUrl ? (
              <iframe
                src={resolvedPreviewModalUrl}
                title={previewDocModal.nomeDocumento}
                className="w-full h-[70vh] bg-white dark:bg-[#0D1422] rounded border border-slate-200 dark:border-[#1E2E47]"
              />
            ) : null}
          </div>
        </div>
      </div>
    )}

    {/* Gaveta Lateral de Detalhes do Documento */}
    <SlideOverDrawer
      open={Boolean(docModalOpen && editingDoc)}
      onClose={onCloseDocModal}
      widthClass="max-w-lg"
      title={editingDoc?.nomeDocumento || 'Detalhes do Documento'}
      subtitle="Defina documento, pessoa vinculada, categoria, validade e requisitos de apostila/tradução."
      footer={
        <>
          <button
            type="button"
            onClick={onCloseDocModal}
            className="px-3.5 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-xs font-semibold text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#16304C]"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="case-doc-drawer-form"
            className="px-4 py-2 rounded-lg text-xs font-semibold text-white"
            style={{ backgroundColor: 'var(--color-primary)' }}
          >
            Salvar Documento
          </button>
        </>
      }
    >
      {editingDoc && (
        <form id="case-doc-drawer-form" onSubmit={onSaveFullDocModal} className="space-y-4 text-xs">
          <SmartCombobox
            label="Nome do documento *"
            value={editingDoc.nomeDocumento || ''}
            onChange={(val) => onChangeEditingDoc({ ...editingDoc, nomeDocumento: val })}
            options={DOCUMENTOS_EXTRAS_OPTIONS}
            allowCustom
            placeholder="Buscar documento padrão ou digitar outro..."
          />

          <SelectableChipsField
            label="Pessoa"
            value={editingDoc.pessoa || 'Titular'}
            onChange={(val) => onChangeEditingDoc({ ...editingDoc, pessoa: val })}
            options={[
              { value: 'Titular', label: 'Titular' },
              ...caseDependents.map((dep) => ({ value: dep.nomeCompleto, label: dep.nomeCompleto })),
            ]}
          />

          <SelectableChipsField
            label="Categoria"
            value={editingDoc.categoriaDoc || 'Identidade'}
            onChange={(val) => onChangeEditingDoc({ ...editingDoc, categoriaDoc: val as DocCategory })}
            options={DOCUMENTO_CATEGORIA_OPTIONS}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
                Data de emissão
              </label>
              <SafeDateInput
                value={editingDoc.dataEmissao || ''}
                onChange={(val) => onChangeEditingDoc({ ...editingDoc, dataEmissao: val })}
                className="w-full px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-xs font-mono tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
                Validade (dias, 0 = não vence)
              </label>
              <input
                type="number"
                min={0}
                value={editingDoc.validadeDias ?? 0}
                onChange={(e) => onChangeEditingDoc({ ...editingDoc, validadeDias: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-xs font-mono tabular-nums"
              />
              <div className="flex flex-wrap gap-1 pt-0.5">
                {[0, 30, 60, 90, 180, 365].map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => onChangeEditingDoc({ ...editingDoc, validadeDias: days })}
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold border tabular-nums transition-colors ${
                      (editingDoc.validadeDias ?? 0) === days
                        ? 'border-[#0B1F33] bg-[#0B1F33] text-white dark:border-[#E5C76B] dark:bg-[#E5C76B] dark:text-[#0B1F33]'
                        : 'border-[#E5DFD2] dark:border-[#1C324B] bg-[#FAF9F6] dark:bg-[#11263D] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {days === 0 ? 'Não vence' : `${days}d`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <SmartCombobox
            label="Órgão emissor"
            value={editingDoc.orgaoEmissor || ''}
            onChange={(val) => onChangeEditingDoc({ ...editingDoc, orgaoEmissor: val })}
            options={ORGAOS_EMISSORES_OPTIONS}
            allowCustom
            placeholder="Selecionar órgão emissor (PF, Cartório, SERMIG...) ou Outro"
          />

          <div className="p-3.5 rounded-xl border border-[#E5DFD2] dark:border-[#1C324B] bg-[#FAF9F6] dark:bg-[#0B192B] flex flex-wrap gap-4">
            <label className="inline-flex items-center gap-2 cursor-pointer text-[#0B1F33] dark:text-slate-200">
              <input
                type="checkbox"
                checked={Boolean(editingDoc.exigeApostila)}
                onChange={(e) => onChangeEditingDoc({ ...editingDoc, exigeApostila: e.target.checked })}
              />
              Exige Apostila de Haia
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer text-[#0B1F33] dark:text-slate-200">
              <input
                type="checkbox"
                checked={Boolean(editingDoc.exigeTraducao)}
                onChange={(e) => onChangeEditingDoc({ ...editingDoc, exigeTraducao: e.target.checked })}
              />
              Exige Tradução Juramentada
            </label>
          </div>

          <QuickPresetInput
            label="Observações"
            value={editingDoc.observacoes || ''}
            onChange={(val) => onChangeEditingDoc({ ...editingDoc, observacoes: val })}
            presets={DOCUMENTO_OBSERVACOES_PRESETS}
            multiline
            rows={2}
            placeholder="Escolha uma instrução rápida ou digite..."
          />
        </form>
      )}
    </SlideOverDrawer>
  </>
);
