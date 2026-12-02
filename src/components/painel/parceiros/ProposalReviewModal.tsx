import React, { useEffect, useId, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Clock,
  ExternalLink,
  MessageCircle,
  Pencil,
  Radio,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { Partner, PartnerProposal, PartnerProposalStatus, UserRole } from '../../../types/domain';
import { buildWhatsAppUrl, formatDateBR } from '../../../utils/formatters';
import {
  extractPartnerWebsiteFromMessage,
  sanitizePartnerImageUrl,
} from '../../../utils/partnerHelpers';
import {
  normalizePartnerProposalStatus,
  PARTNER_PROPOSAL_STATUS_META,
  PROPOSAL_PIPELINE_ORDER,
} from '../../../utils/partnerAdminMetrics';
import { OptimizedImage } from '../../OptimizedImage';

export interface ProposalReviewModalProps {
  proposal: PartnerProposal;
  role: UserRole;
  linkedPartner?: Partner | null;
  liveSynced?: boolean;
  analyzingAi: boolean;
  aiProgress?: string | null;
  updatingStatus: boolean;
  approving: boolean;
  savingNotes: boolean;
  onClose: () => void;
  onChangeStatus: (proposal: PartnerProposal, nextStatus: PartnerProposalStatus) => void;
  onAnalyzeAi: (proposal: PartnerProposal) => void;
  onSaveNotes: (
    proposal: PartnerProposal,
    notes: string,
    decision: string,
  ) => Promise<void>;
  onApproveImmediate: (proposal: PartnerProposal) => void;
  onConvertAndEdit: (proposal: PartnerProposal) => void;
  onArchive: (proposal: PartnerProposal) => void;
  onDelete: (proposal: PartnerProposal) => void;
  onInspectLinkedPartner?: (partner: Partner) => void;
}

function getStatusTone(status: PartnerProposalStatus): string {
  switch (status) {
    case 'Aprovado':
      return 'text-[#146B43] dark:text-emerald-400';
    case 'Em Análise':
      return 'text-amber-700 dark:text-amber-400';
    case 'Arquivado':
      return 'text-slate-500 dark:text-slate-400';
    case 'Pendente':
    default:
      return 'text-[#0F3D91] dark:text-[#60A5FA]';
  }
}

function getStepButtonStyle(step: PartnerProposalStatus, active: boolean): string {
  if (!active) {
    return 'bg-white dark:bg-[#0D1422] border-slate-200 dark:border-[#24324A] text-slate-700 dark:text-slate-300 hover:border-[#0F3D91] dark:hover:border-[#60A5FA]';
  }
  switch (step) {
    case 'Pendente':
      return 'bg-[#0F3D91] border-[#0F3D91] text-white dark:bg-[#1D4ED8] dark:border-[#3B82F6]';
    case 'Em Análise':
      return 'bg-amber-600 border-amber-600 text-white dark:bg-amber-500 dark:text-slate-950 dark:border-amber-400';
    case 'Aprovado':
      return 'bg-[#146B43] border-[#146B43] text-white dark:bg-emerald-600 dark:border-emerald-500';
    case 'Arquivado':
      return 'bg-slate-700 border-slate-700 text-white dark:bg-slate-600 dark:border-slate-500';
  }
}

export const ProposalReviewModal: React.FC<ProposalReviewModalProps> = ({
  proposal,
  role,
  linkedPartner,
  liveSynced = false,
  analyzingAi,
  aiProgress,
  updatingStatus,
  approving,
  savingNotes,
  onClose,
  onChangeStatus,
  onAnalyzeAi,
  onSaveNotes,
  onApproveImmediate,
  onConvertAndEdit,
  onArchive,
  onDelete,
  onInspectLinkedPartner,
}) => {
  const uid = useId();
  const [notes, setNotes] = useState(proposal.observacoesInternas || '');
  const [decision, setDecision] = useState(proposal.decisaoConsultor || '');
  const [notesDirty, setNotesDirty] = useState(false);

  const currentStatus = normalizePartnerProposalStatus(proposal.status);
  const currentMeta = PARTNER_PROPOSAL_STATUS_META[currentStatus];
  const isBusyStatus = updatingStatus || approving;

  useEffect(() => {
    setNotes(proposal.observacoesInternas || '');
    setDecision(proposal.decisaoConsultor || '');
    setNotesDirty(false);
  }, [proposal.id, proposal.observacoesInternas, proposal.decisaoConsultor]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !approving) {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [approving, onClose]);

  const safeLogo = sanitizePartnerImageUrl(proposal.logoUrl);
  const { siteInstagram, cleanedMessage } = extractPartnerWebsiteFromMessage(proposal.mensagem);
  const statusTone = getStatusTone(currentStatus);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${uid}-title`}
      onClick={(e) => {
        if (e.target === e.currentTarget && !approving) onClose();
      }}
    >
      <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E293B] rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl text-slate-900 dark:text-slate-100">
        {/* Header */}
        <div className="px-6 py-4 bg-[#070E1C] text-white flex items-start justify-between gap-4 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            {safeLogo && (
              <div className="w-12 h-12 rounded-xl border border-white/20 bg-white dark:bg-[#0D1422] flex items-center justify-center overflow-hidden shrink-0">
                <OptimizedImage
                  src={safeLogo}
                  alt={proposal.nome_empresa}
                  sizes="48px"
                  containerClassName="relative w-full h-full flex items-center justify-center bg-white"
                  className="max-w-full max-h-full object-contain p-1"
                />
              </div>
            )}
            <div className="min-w-0">
              <p className="text-[11px] font-mono text-[#E5C77B]">
                Triagem B2B · {proposal.categoria} · {proposal.pais}
                {proposal.cidade ? ` (${proposal.cidade})` : ''}
              </p>
              <h2 id={`${uid}-title`} className="text-lg font-bold text-white truncate">
                {proposal.nome_empresa}
              </h2>
              <p className="text-xs text-slate-300">
                Responsável: {proposal.responsavel} · {proposal.whatsapp} · {proposal.email}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar triagem da proposta"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 dark:hover:bg-[#162238] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
          {/* Left 7 cols: Candidate Details & AI */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-[#1E293B]">
              <p className="text-slate-600 dark:text-slate-300">
                Status atual: <strong className={statusTone}>{currentStatus}</strong>
                {proposal.createdAt ? ` · Recebida em ${formatDateBR(proposal.createdAt)}` : ''}
                {` · Moeda ${proposal.moeda}`}
              </p>
              {siteInstagram && (
                <a
                  href={siteInstagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline"
                >
                  Abrir Site/Instagram
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            <div className="space-y-1.5">
              <h3 className="font-bold text-slate-900 dark:text-white">Proposta Comercial Informada</h3>
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-[#1E293B] bg-slate-50/70 dark:bg-[#0B1220] leading-relaxed whitespace-pre-wrap text-slate-700 dark:text-slate-300">
                {proposal.proposta || 'Não informada.'}
              </div>
            </div>

            <div className="space-y-1.5">
              <h3 className="font-bold text-slate-900 dark:text-white">Apresentação Institucional</h3>
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-[#1E293B] bg-slate-50/70 dark:bg-[#0B1220] leading-relaxed whitespace-pre-wrap text-slate-700 dark:text-slate-300">
                {cleanedMessage || 'Nenhuma apresentação adicional informada.'}
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold text-slate-900 dark:text-white">
                  Parecer Técnico Automatizado (IA / Regras SERMIG)
                </h3>
                <button
                  type="button"
                  disabled={analyzingAi}
                  onClick={() => onAnalyzeAi(proposal)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#111C30] text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#192842] disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C77B]" />
                  {analyzingAi ? aiProgress || 'Analisando...' : proposal.parecerIa ? 'Reavaliar com IA' : 'Avaliar com IA'}
                </button>
              </div>
              {proposal.parecerIa ? (
                <div className="p-3.5 rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/30 text-slate-800 dark:text-amber-100 leading-relaxed whitespace-pre-wrap">
                  {proposal.parecerIa}
                </div>
              ) : (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Clique em &ldquo;Avaliar com IA&rdquo; para gerar nota de aderência, riscos migratórios e sugestão de texto público.
                </p>
              )}
            </div>

            {proposal.textoIndicacao && (
              <div className="space-y-1.5">
                <h3 className="font-bold text-slate-900 dark:text-white">Sugestão de Texto para Vitrine</h3>
                <p className="p-3 rounded-xl border border-slate-200 dark:border-[#1E293B] bg-slate-50/60 dark:bg-[#0B1220] text-slate-600 dark:text-slate-300 leading-relaxed">
                  {proposal.textoIndicacao}
                </p>
              </div>
            )}
          </div>

          {/* Right 5 cols: Approval Status Workflow + Internal Notes */}
          <div className="lg:col-span-5 space-y-4">
            {/* Fluxo de Aprovação (4 etapas sincronizadas em tempo real) */}
            <div className="rounded-xl border border-slate-200 dark:border-[#1E293B] bg-slate-50/70 dark:bg-[#0B1220] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold text-slate-900 dark:text-white">
                  Fluxo de Aprovação (Status)
                </h3>
                {liveSynced && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#146B43] dark:text-emerald-400">
                    <Radio className="w-3 h-3" />
                    Tempo real
                  </span>
                )}
              </div>

              <div
                role="group"
                aria-label="Selecionar etapa de aprovação da proposta"
                className="grid grid-cols-2 gap-1.5"
              >
                {PROPOSAL_PIPELINE_ORDER.map((step) => {
                  const active = currentStatus === step;
                  return (
                    <button
                      key={step}
                      type="button"
                      aria-pressed={active}
                      disabled={isBusyStatus}
                      onClick={() => onChangeStatus(proposal, step)}
                      className={`px-2.5 py-2 rounded-lg border text-xs font-semibold transition-colors text-left flex items-center justify-between gap-1 disabled:opacity-50 ${getStepButtonStyle(
                        step,
                        active,
                      )}`}
                    >
                      <span>{step}</span>
                      <span className="text-[10px] font-mono opacity-80">
                        {PARTNER_PROPOSAL_STATUS_META[step].stepNumber}/4
                      </span>
                    </button>
                  );
                })}
              </div>

              <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                {isBusyStatus
                  ? 'Atualizando status no Firestore...'
                  : currentMeta.description}
              </p>

              {(proposal.statusUpdatedAt || proposal.statusUpdatedBy) && (
                <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200/70 dark:border-[#1E293B]">
                  Última alteração
                  {proposal.statusUpdatedAt ? ` em ${formatDateBR(proposal.statusUpdatedAt)}` : ''}
                  {proposal.statusUpdatedBy ? ` · ${proposal.statusUpdatedBy}` : ''}
                </p>
              )}
            </div>

            {linkedPartner && (
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 space-y-2">
                <p className="font-bold text-[#146B43] dark:text-emerald-300">
                  Parceiro vinculado na rede
                </p>
                <p className="text-emerald-950 dark:text-emerald-100">
                  <strong>{linkedPartner.nome}</strong> · {linkedPartner.statusHomologacao}
                </p>
                {onInspectLinkedPartner && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onInspectLinkedPartner(linkedPartner);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#146B43] dark:text-emerald-300 hover:underline"
                  >
                    Abrir ficha do parceiro vinculado
                  </button>
                )}
              </div>
            )}

            <div className="rounded-xl border border-slate-200 dark:border-[#1E293B] bg-slate-50/70 dark:bg-[#0B1220] p-4 space-y-3">
              <h3 className="font-bold text-slate-900 dark:text-white">
                Notas Internas &amp; Decisão da Diretoria
              </h3>

              <div>
                <label
                  htmlFor={`${uid}-decision`}
                  className="block font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  Síntese da Decisão / Acordo Negociado
                </label>
                <input
                  id={`${uid}-decision`}
                  value={decision}
                  onChange={(e) => {
                    setDecision(e.target.value);
                    setNotesDirty(true);
                  }}
                  placeholder="Ex.: Aprovado com 15% de repasse e SLA 24h"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0D1422] text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor={`${uid}-notes`}
                  className="block font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  Observações de Curadoria (privado)
                </label>
                <textarea
                  id={`${uid}-notes`}
                  rows={4}
                  value={notes}
                  onChange={(e) => {
                    setNotes(e.target.value);
                    setNotesDirty(true);
                  }}
                  placeholder="Registre checagem de referências, reuniões comerciais ou pendências documentais."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0D1422] text-slate-900 dark:text-slate-100"
                />
              </div>

              <button
                type="button"
                disabled={savingNotes || !notesDirty}
                onClick={() => void onSaveNotes(proposal, notes, decision)}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#111C30] font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#192842] disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                {savingNotes ? 'Salvando notas...' : notesDirty ? 'Salvar Notas Internas' : 'Notas atualizadas'}
              </button>
            </div>

            <a
              href={buildWhatsAppUrl(
                proposal.whatsapp,
                `Olá, ${proposal.responsavel}! Recebemos sua proposta de parceria da ${proposal.nome_empresa} na D&M Integra Chile.`,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0B1220] font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#16233B]"
            >
              <MessageCircle className="w-4 h-4 text-[#146B43] dark:text-emerald-400" />
              Responder no WhatsApp ({proposal.whatsapp})
            </a>
          </div>
        </div>

        {/* Footer Workflow Actions */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-[#0A111E] border-t border-slate-200 dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            {role === 'admin' && (
              <button
                type="button"
                onClick={() => onDelete(proposal)}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-red-200 dark:border-red-900/70 text-xs font-semibold text-[#C82333] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Excluir
              </button>
            )}
            {currentStatus !== 'Arquivado' ? (
              <button
                type="button"
                disabled={isBusyStatus}
                onClick={() => onArchive(proposal)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#111C30] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#192842] disabled:opacity-50"
              >
                <Archive className="w-3.5 h-3.5" />
                Arquivar Proposta
              </button>
            ) : (
              <button
                type="button"
                disabled={isBusyStatus}
                onClick={() => onChangeStatus(proposal, 'Pendente')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#111C30] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#192842] disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reabrir p/ Pendente
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {currentStatus === 'Pendente' && (
              <button
                type="button"
                disabled={isBusyStatus}
                onClick={() => onChangeStatus(proposal, 'Em Análise')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-[#111C30] text-xs font-semibold text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/60 disabled:opacity-50"
              >
                <Clock className="w-3.5 h-3.5" />
                {updatingStatus ? 'Movendo...' : 'Iniciar Análise'}
              </button>
            )}

            {currentStatus !== 'Aprovado' && (
              <>
                <button
                  type="button"
                  disabled={approving}
                  onClick={() => onConvertAndEdit(proposal)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#0F3D91]/50 dark:border-[#60A5FA]/50 bg-white dark:bg-[#111C30] text-xs font-semibold text-[#0F3D91] dark:text-[#93C5FD] hover:bg-slate-50 dark:hover:bg-[#16233B] disabled:opacity-50"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Converter &amp; Revisar Ficha
                </button>
                <button
                  type="button"
                  disabled={approving}
                  onClick={() => onApproveImmediate(proposal)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#146B43] hover:bg-[#115a38] text-xs font-semibold text-white disabled:opacity-50"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {approving ? 'Homologando...' : 'Aprovar e Publicar Agora'}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
