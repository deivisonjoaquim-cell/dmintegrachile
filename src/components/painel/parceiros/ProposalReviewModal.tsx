import React, { useEffect, useState } from 'react';
import {
  Archive,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Mail,
  MapPin,
  MessageSquare,
  Save,
  Send,
  Sparkles,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import type { Partner, PartnerProposal, PartnerProposalStatus, UserRole } from '../../../types/domain';
import { formatDateBR } from '../../../utils/formatters';
import { extractPartnerWebsiteFromMessage } from '../../../utils/partnerHelpers';
import {
  buildPartnerGmailDirectUrl,
  buildPartnerWhatsappDirectUrl,
  buildProposalResponseMessage,
  normalizePartnerProposalStatus,
  PARTNER_PROPOSAL_STATUS_META,
  PROPOSAL_PIPELINE_ORDER,
  type ProposalReplyTone,
} from '../../../utils/partnerAdminMetrics';

export interface ProposalReviewModalProps {
  proposal: PartnerProposal;
  empresaName?: string;
  role: UserRole;
  linkedPartner?: Partner | null;
  analyzingAi: boolean;
  aiProgress: string | null;
  updatingStatus: boolean;
  approving: boolean;
  savingNotes: boolean;
  onClose: () => void;
  onChangeStatus: (prop: PartnerProposal, nextStatus: PartnerProposalStatus, motivo?: string) => void;
  onAnalyzeAi: (prop: PartnerProposal) => void;
  onSaveNotes: (prop: PartnerProposal, notes: string, decision: string) => Promise<void>;
  onApproveImmediate: (prop: PartnerProposal) => void;
  onConvertAndEdit: (prop: PartnerProposal) => void;
  onArchive: (prop: PartnerProposal, motivo?: string) => void;
  onDelete: (prop: PartnerProposal) => void;
  onInspectLinkedPartner?: (partner: Partner) => void;
}

export const ProposalReviewModal: React.FC<ProposalReviewModalProps> = ({
  proposal,
  empresaName = 'D&M Integra Chile',
  role,
  linkedPartner,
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
  const [notes, setNotes] = useState(proposal.observacoesInternas || '');
  const [decision, setDecision] = useState(proposal.decisaoConsultor || '');
  const [archiveReason, setArchiveReason] = useState(proposal.motivoArquivamento || '');
  const [showArchiveBox, setShowArchiveBox] = useState(false);
  const [replyTone, setReplyTone] = useState<ProposalReplyTone>('triagem');
  const [copiedReply, setCopiedReply] = useState(false);

  const normalizedStatus = normalizePartnerProposalStatus(proposal.status);

  useEffect(() => {
    setNotes(proposal.observacoesInternas || '');
    setDecision(proposal.decisaoConsultor || '');
    setArchiveReason(proposal.motivoArquivamento || '');
    setShowArchiveBox(false);
    setReplyTone(
      normalizedStatus === 'Aprovado'
        ? 'aprovado'
        : normalizedStatus === 'Arquivado'
          ? 'arquivado'
          : 'triagem',
    );
  }, [
    proposal.id,
    proposal.observacoesInternas,
    proposal.decisaoConsultor,
    proposal.motivoArquivamento,
    normalizedStatus,
  ]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !approving && !updatingStatus) onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose, approving, updatingStatus]);

  const { siteInstagram, cleanedMessage } = extractPartnerWebsiteFromMessage(proposal.mensagem);
  const waUrl = buildPartnerWhatsappDirectUrl(proposal.whatsapp);
  const replyDraft = buildProposalResponseMessage(proposal, replyTone, empresaName);
  const replyWaUrl = buildPartnerWhatsappDirectUrl(proposal.whatsapp, replyDraft.body);
  const replyGmailUrl = buildPartnerGmailDirectUrl({
    to: proposal.email,
    subject: replyDraft.subject,
    body: replyDraft.body,
  });
  const canDelete = role === 'admin' || role === 'consultor';

  const handleCopyReply = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(replyDraft.body);
        setCopiedReply(true);
        window.setTimeout(() => setCopiedReply(false), 2200);
      }
    } catch {
      // ignore clipboard denial
    }
  };

  const handleConfirmArchive = () => {
    onArchive(proposal, archiveReason.trim() || undefined);
    setShowArchiveBox(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Triagem da proposta B2B de ${proposal.nome_empresa}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E293B] rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
        {/* Header */}
        <div className="px-6 py-4 bg-[#070E1C] text-white flex items-start justify-between gap-4 border-b border-white/10 shrink-0">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#E5C77B]">
              Triagem de Proposta B2B · {proposal.categoria}
            </p>
            <h2 className="text-lg font-bold text-white truncate mt-0.5">
              {proposal.nome_empresa}
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              {proposal.responsavel} · {proposal.pais}
              {proposal.cidade ? ` · ${proposal.cidade}` : ''}
              {proposal.createdAt ? ` · Enviada em ${formatDateBR(proposal.createdAt)}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar triagem"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body com divisórias limpas */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-200 dark:divide-[#1E293B]">
          {/* 1. Fluxo de Status */}
          <section className="px-6 py-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                Etapa de Homologação
              </h3>
              {proposal.statusUpdatedAt && (
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Atualizado em {formatDateBR(proposal.statusUpdatedAt)}
                  {proposal.statusUpdatedBy ? ` por ${proposal.statusUpdatedBy}` : ''}
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {PROPOSAL_PIPELINE_ORDER.map((stage) => {
                const active = normalizedStatus === stage;
                return (
                  <button
                    key={stage}
                    type="button"
                    disabled={updatingStatus || approving || active}
                    onClick={() => {
                      if (stage === 'Arquivado') {
                        setShowArchiveBox(true);
                      } else {
                        onChangeStatus(proposal, stage);
                      }
                    }}
                    className={`px-3 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#0F3D91] text-white border-[#0F3D91]'
                        : 'border-slate-200 dark:border-[#24324A] text-slate-700 dark:text-slate-200 hover:border-[#0F3D91]'
                    }`}
                  >
                    {PARTNER_PROPOSAL_STATUS_META[stage].label}
                  </button>
                );
              })}
            </div>

            {showArchiveBox && (
              <div className="pt-2 space-y-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Motivo do arquivamento (opcional, salvo para histórico)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={archiveReason}
                    onChange={(e) => setArchiveReason(e.target.value)}
                    placeholder="Ex.: Região fora de foco atual, sem resposta no contato..."
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-xs text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={updatingStatus}
                    onClick={handleConfirmArchive}
                    className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold"
                  >
                    Confirmar Arquivamento
                  </button>
                </div>
              </div>
            )}

            {linkedPartner && (
              <div className="pt-1 flex items-center justify-between gap-2 text-xs text-[#146B43] dark:text-emerald-400">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="w-4 h-4" />
                  Vinculada ao parceiro "{linkedPartner.nome}"
                </span>
                {onInspectLinkedPartner && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onInspectLinkedPartner(linkedPartner);
                    }}
                    className="font-semibold underline underline-offset-2"
                  >
                    Abrir ficha do parceiro
                  </button>
                )}
              </div>
            )}
          </section>

          {/* 2. Contato & Proposta Comercial */}
          <section className="px-6 py-4 space-y-3">
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                {proposal.email}
              </span>
              {waUrl && (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[#146B43] dark:text-emerald-400 font-semibold hover:underline"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  {proposal.whatsapp}
                </a>
              )}
              {proposal.cidade && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  {proposal.cidade}
                </span>
              )}
              {siteInstagram && (
                <a
                  href={siteInstagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#0F3D91] dark:text-[#60A5FA] font-semibold hover:underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Site / Instagram
                </a>
              )}
            </div>

            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-900 dark:text-white">
                Proposta Comercial ({proposal.moeda})
              </p>
              <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                {proposal.proposta || 'Não informada.'}
              </p>
            </div>

            {cleanedMessage && (
              <div className="space-y-1">
                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                  Apresentação / Mensagem
                </p>
                <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                  {cleanedMessage}
                </p>
              </div>
            )}
          </section>

          {/* 3. Parecer Assistido por IA */}
          <section className="px-6 py-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#8C6D14] dark:text-[#E5C77B]" />
                Parecer de Sinergia &amp; Compliance
              </h3>
              <button
                type="button"
                disabled={analyzingAi}
                onClick={() => onAnalyzeAi(proposal)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#24324A] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#16233B] disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C77B]" />
                {analyzingAi ? aiProgress || 'Avaliando...' : proposal.parecerIa ? 'Atualizar Parecer IA' : 'Gerar Parecer IA'}
              </button>
            </div>

            {proposal.parecerIa ? (
              <div className="rounded-lg border border-slate-200 dark:border-[#1E293B] bg-slate-50/70 dark:bg-[#0B1220] p-3.5 space-y-2">
                <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                  {proposal.parecerIa}
                </p>
                {proposal.textoIndicacao && (
                  <p className="text-xs text-slate-600 dark:text-slate-400 pt-2 border-t border-slate-200/70 dark:border-[#1E293B]">
                    <strong className="text-slate-800 dark:text-slate-200">Texto sugerido para vitrine: </strong>
                    {proposal.textoIndicacao}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Clique em "Gerar Parecer IA" para avaliar sinergia, riscos regulatórios e rascunhar a descrição pública.
              </p>
            )}
          </section>

          {/* 3.5 Retorno Rápido ao Candidato */}
          <section className="px-6 py-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                Retorno Rápido ao Candidato
              </h3>
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-[#24324A] overflow-hidden">
                {(
                  [
                    { id: 'triagem' as const, label: 'Em análise' },
                    { id: 'aprovado' as const, label: 'Aprovada' },
                    { id: 'arquivado' as const, label: 'Arquivada' },
                  ]
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setReplyTone(item.id)}
                    className={`px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      replyTone === item.id
                        ? 'bg-[#0F3D91] text-white'
                        : 'bg-white dark:bg-[#0B1220] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#16233B]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 dark:border-[#1E293B] bg-slate-50/70 dark:bg-[#0B1220] p-3 text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
              {replyDraft.body}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {replyGmailUrl && (
                <a
                  href={replyGmailUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F3D91] hover:bg-[#0c3174] text-white text-xs font-semibold"
                >
                  <Send className="w-3.5 h-3.5" />
                  Responder no Gmail
                </a>
              )}
              {replyWaUrl && (
                <a
                  href={replyWaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-xs font-semibold text-[#146B43] dark:text-emerald-300 hover:bg-emerald-100/70 dark:hover:bg-emerald-950/50"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Enviar no WhatsApp
                </a>
              )}
              <button
                type="button"
                onClick={() => void handleCopyReply()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#24324A] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#16233B]"
              >
                {copiedReply ? (
                  <Check className="w-3.5 h-3.5 text-[#146B43] dark:text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedReply ? 'Copiado' : 'Copiar texto'}
              </button>
            </div>
          </section>

          {/* 4. Notas Internas da Equipe */}
          <section className="px-6 py-4 space-y-3">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white">
              Notas Internas &amp; Decisão do Consultor
            </h3>
            <div className="space-y-2.5">
              <input
                type="text"
                value={decision}
                onChange={(e) => setDecision(e.target.value)}
                placeholder="Síntese da decisão (ex.: Homologar após validação de RUT/referências)"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-xs text-slate-900 dark:text-white"
              />
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Observações internas sobre comissão, referências verificadas ou histórico de contato..."
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-xs text-slate-900 dark:text-white"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={savingNotes}
                  onClick={() => void onSaveNotes(proposal, notes, decision)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#24324A] text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#16233B] disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingNotes ? 'Salvando...' : 'Salvar Notas'}
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-[#0A111E] border-t border-slate-200 dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            {normalizedStatus !== 'Arquivado' && (
              <button
                type="button"
                disabled={updatingStatus}
                onClick={() => setShowArchiveBox((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-[#16233B]"
              >
                <Archive className="w-3.5 h-3.5" />
                Arquivar
              </button>
            )}
            {canDelete && (
              <button
                type="button"
                onClick={() => onDelete(proposal)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-red-200 dark:border-red-900/60 text-xs font-semibold text-[#C82333] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Excluir
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onConvertAndEdit(proposal)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#0F3D91] dark:border-[#60A5FA] text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:bg-[#0F3D91]/5"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Converter &amp; Editar Ficha
            </button>
            {normalizedStatus !== 'Aprovado' && (
              <button
                type="button"
                disabled={approving}
                onClick={() => onApproveImmediate(proposal)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#146B43] hover:bg-[#115a38] text-white text-xs font-semibold disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {approving ? 'Aprovando...' : 'Aprovar e Publicar'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
