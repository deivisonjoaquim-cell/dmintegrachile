import React from 'react';
import { Bell, MessageCircle, Send, Trash2 } from 'lucide-react';
import type {
  Case,
  CaseDocument,
  Client,
  ClientNotificationType,
  CommunicationLog,
  Deadline,
  MessageTemplate,
  UserProfile,
  UserRole,
} from '../../../types/domain';
import { inferChatSenderRole } from '../../../utils/documentChat';
import { formatDateBR, formatDateTimeBR } from '../../../utils/formatters';
import { NOTIFICACOES_PORTAL_PRESETS } from '../../../utils/panelFieldCatalog';
import { sendStaffDocumentChatReply } from '../../../services/chatService';
import { notifyClientProcessUpdate } from '../../../services/notificationService';
import { translateAppError } from '../../../services/errorService';
import { ChatQuickSnippetsBar } from '../ChatQuickSnippetsBar';

export interface CaseTabComunicacaoProps {
  role: UserRole;
  userProfile: UserProfile;
  activeCase: Case;
  activeClient: Client | null | undefined;
  caseDocs: CaseDocument[];
  caseChatLogs: CommunicationLog[];
  caseComms: CommunicationLog[];
  deadlines: Deadline[];
  messageTemplates: MessageTemplate[];
  canManageClients: boolean;
  chatReplyMsg: string;
  chatReplyDocId: string;
  chatReplySendPush: boolean;
  chatReplySending: boolean;
  pushTipo: ClientNotificationType;
  pushTitle: string;
  pushMessage: string;
  pushSending: boolean;
  commTplId: string;
  commCanal: CommunicationLog['canal'];
  commMsg: string;
  onChangeChatReplyMsg: (value: string) => void;
  onChangeChatReplyDocId: (value: string) => void;
  onChangeChatReplySendPush: (value: boolean) => void;
  onChangeChatReplySending: (value: boolean) => void;
  onChangePushTipo: (value: ClientNotificationType) => void;
  onChangePushTitle: (value: string) => void;
  onChangePushMessage: (value: string) => void;
  onChangePushSending: (value: boolean) => void;
  onApplyMsgTemplate: (templateId: string) => void;
  onChangeCommCanal: (value: CommunicationLog['canal']) => void;
  onChangeCommMsg: (value: string) => void;
  onSendComm: (e: React.FormEvent) => void;
  onDeleteCommunication: (log: CommunicationLog, label: string) => void;
  onFeedback: (msg: string | null) => void;
  onError: (msg: string | null) => void;
  onRefresh: () => Promise<void>;
}

export const CaseTabComunicacao: React.FC<CaseTabComunicacaoProps> = ({
  role,
  userProfile,
  activeCase,
  activeClient,
  caseDocs,
  caseChatLogs,
  caseComms,
  deadlines,
  messageTemplates,
  canManageClients,
  chatReplyMsg,
  chatReplyDocId,
  chatReplySendPush,
  chatReplySending,
  pushTipo,
  pushTitle,
  pushMessage,
  pushSending,
  commTplId,
  commCanal,
  commMsg,
  onChangeChatReplyMsg,
  onChangeChatReplyDocId,
  onChangeChatReplySendPush,
  onChangeChatReplySending,
  onChangePushTipo,
  onChangePushTitle,
  onChangePushMessage,
  onChangePushSending,
  onApplyMsgTemplate,
  onChangeCommCanal,
  onChangeCommMsg,
  onSendComm,
  onDeleteCommunication,
  onFeedback,
  onError,
  onRefresh,
}) => (
  <div className="space-y-5 pt-2">
    {/* Chat de Dúvidas sobre Documentos (Portal do Cliente) */}
    <div className="p-4 rounded-xl bg-white dark:bg-[#0D1E31] border border-slate-200 dark:border-[#1C324B] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <MessageCircle className="w-4 h-4 text-[var(--color-primary)] dark:text-[#60A5FA]" />
            Chat de Dúvidas sobre Documentos (Portal do Cliente)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            As dúvidas enviadas pelo cliente no widget do Portal aparecem aqui em tempo real e ficam salvas no histórico do processo.
          </p>
        </div>
        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
          {caseChatLogs.length} mensagem(ns)
        </span>
      </div>

      {caseChatLogs.length === 0 ? (
        <p className="text-xs text-slate-500 dark:text-slate-400 p-3 rounded-lg bg-slate-50 dark:bg-[#0A1726] border border-slate-200 dark:border-[#1C324B]">
          Nenhuma dúvida enviada pelo cliente neste processo pelo chat do Portal. Você também pode iniciar uma orientação rápida abaixo.
        </p>
      ) : (
        <div className="max-h-72 overflow-y-auto space-y-2.5 p-3 rounded-lg bg-slate-50 dark:bg-[#0A1726] border border-slate-200 dark:border-[#1C324B]">
          {caseChatLogs.map((msg) => {
            const isClientMsg = inferChatSenderRole(msg) === 'cliente';
            return (
              <div
                key={msg.id}
                className={`p-3 rounded-lg border text-xs space-y-1 ${
                  isClientMsg
                    ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/70'
                    : 'bg-white dark:bg-[#0D1E31] border-slate-200 dark:border-[#1C324B]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="font-bold text-slate-900 dark:text-slate-100">
                    {isClientMsg ? `Cliente · ${msg.autorNome || activeClient?.nomeCompleto || 'Cliente'}` : `Equipe · ${msg.autorNome}`}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="tabular-nums">{formatDateTimeBR(msg.createdAt)}</span>
                    {canManageClients && (
                      <button
                        type="button"
                        onClick={() => onDeleteCommunication(msg, msg.assunto || 'Mensagem do chat')}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C82333] dark:text-red-400 hover:underline"
                        aria-label="Excluir mensagem do chat"
                      >
                        <Trash2 className="w-3 h-3" />
                        Excluir
                      </button>
                    )}
                  </div>
                </div>
                {msg.documentNome && (
                  <p className="text-[11px] font-semibold text-[var(--color-primary)] dark:text-[#60A5FA]">
                    Doc: {msg.documentNome}
                  </p>
                )}
                <p className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">{msg.mensagem}</p>
              </div>
            );
          })}
        </div>
      )}

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!activeCase || !chatReplyMsg.trim() || chatReplySending) return;
          onChangeChatReplySending(true);
          onError(null);
          try {
            const refDoc = caseDocs.find((d) => d.id === chatReplyDocId);
            await sendStaffDocumentChatReply({
              clientId: activeCase.clientId,
              caseId: activeCase.id,
              remetenteUid: userProfile.uid,
              autorNome: userProfile.nome || userProfile.email,
              mensagem: chatReplyMsg.trim(),
              documentId: refDoc?.id,
              documentNome: refDoc
                ? `${refDoc.nomeDocumento}${refDoc.pessoa && refDoc.pessoa !== 'Titular' ? ` (${refDoc.pessoa})` : ''}`
                : undefined,
              role,
              existingCaseChatLogs: caseChatLogs,
              sendPushAlert: chatReplySendPush,
            });
            onChangeChatReplyMsg('');
            onChangeChatReplyDocId('');
            onFeedback(
              chatReplySendPush
                ? 'Resposta enviada ao Chat do Portal, registrada no histórico e notificada ao cliente.'
                : 'Resposta enviada ao Chat do Portal e registrada no histórico do processo.',
            );
            await onRefresh();
          } catch (err) {
            const translated = translateAppError(err, {
              source: 'painel-chat',
              path: 'communicationLogs',
              operation: 'create',
            });
            onError(translated.actionHint ? `${translated.message} ${translated.actionHint}` : translated.message);
          } finally {
            onChangeChatReplySending(false);
          }
        }}
        className="space-y-2.5 pt-1"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
          <select
            value={chatReplyDocId}
            onChange={(e) => onChangeChatReplyDocId(e.target.value)}
            aria-label="Documento de referência da resposta"
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] text-xs bg-white dark:bg-[#0A1726] text-slate-900 dark:text-slate-100"
          >
            <option value="">Resposta geral (ou vincular documento...)</option>
            {caseDocs.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nomeDocumento}
                {d.pessoa && d.pessoa !== 'Titular' ? ` (${d.pessoa})` : ''}
              </option>
            ))}
          </select>
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={chatReplySendPush}
              onChange={(e) => onChangeChatReplySendPush(e.target.checked)}
              className="rounded border-slate-300 dark:border-[#24324A]"
            />
            <span>Alertar cliente via Push/Portal ao responder</span>
          </label>
        </div>

        <ChatQuickSnippetsBar
          messageTemplates={messageTemplates}
          currentMessage={chatReplyMsg}
          onChangeMessage={onChangeChatReplyMsg}
          role={role}
          actorUid={userProfile.uid}
          contextVars={{
            nomeCliente: activeClient?.nomeCompleto || '',
            subcategoriaVisto: activeCase?.subcategoriaIa || activeCase?.titulo || '',
            documentoNome: caseDocs.find((d) => d.id === chatReplyDocId)?.nomeDocumento || '',
            prazoData: (() => {
              const nextDl = deadlines.find((dl) => dl.caseId === activeCase?.id && !dl.concluido && dl.dataLimite);
              return nextDl?.dataLimite ? formatDateBR(nextDl.dataLimite) : '';
            })(),
          }}
          onTemplatesChanged={onRefresh}
        />

        <textarea
          required
          rows={3}
          value={chatReplyMsg}
          onChange={(e) => onChangeChatReplyMsg(e.target.value)}
          placeholder="Escreva sua resposta ou digite /atalho (ex.: /apostila, /sermig, /rut) para inserir um template rápido..."
          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] text-xs bg-white dark:bg-[#0A1726] text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
        />
        <button
          type="submit"
          disabled={chatReplySending || !chatReplyMsg.trim()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white disabled:opacity-50"
          style={{ backgroundColor: 'var(--color-primary)' }}
        >
          <Send className="w-3.5 h-3.5" />
          {chatReplySending ? 'Enviando resposta...' : 'Responder no Chat do Portal'}
        </button>
      </form>
    </div>

    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!activeCase || !pushTitle.trim() || !pushMessage.trim() || pushSending) return;
        onChangePushSending(true);
        onError(null);
        try {
          const res = await notifyClientProcessUpdate({
            clientId: activeCase.clientId,
            caseId: activeCase.id,
            tipo: pushTipo,
            titulo: pushTitle.trim(),
            mensagem: pushMessage.trim(),
            etapaPipeline: activeCase.etapaPipeline,
            statusSermig: activeCase.statusSermig,
            linkDestino: '/portal',
            criadoPorUid: userProfile.uid,
            criadoPorNome: userProfile.nome || userProfile.email,
          });
          onChangePushTitle('');
          onChangePushMessage('');
          if (res.pushResult.sentCount > 0) {
            onFeedback(
              `Notificação registrada no Portal e push enviado para ${res.pushResult.sentCount} dispositivo(s).`,
            );
          } else {
            onFeedback(res.pushResult.warning || 'Alerta registrado no Portal do Cliente em tempo real.');
          }
        } catch (err) {
          onError(err instanceof Error ? err.message : 'Erro ao enviar notificação.');
        } finally {
          onChangePushSending(false);
        }
      }}
      className="p-4 rounded-xl bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47] space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
            <Bell className="w-4 h-4 text-[var(--color-primary)]" />
            Enviar Notificação Push &amp; Alerta no Portal (FCM)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Envia push via Firebase Cloud Messaging (se ativado pelo cliente) e registra alerta em tempo real no Portal.
          </p>
        </div>
        <select
          value={pushTipo}
          onChange={(e) => onChangePushTipo(e.target.value as ClientNotificationType)}
          className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422] font-semibold"
        >
          <option value="geral">Comunicado Geral</option>
          <option value="etapa_pipeline">Atualização de Etapa</option>
          <option value="status_sermig">Status SERMIG</option>
          <option value="documento">Análise de Documento</option>
          <option value="prazo">Alerta de Prazo</option>
          <option value="parecer">Parecer Técnico</option>
        </select>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {NOTIFICACOES_PORTAL_PRESETS.map((preset) => (
          <button
            key={preset.value}
            type="button"
            onClick={() => {
              onChangePushTitle(preset.label);
              onChangePushMessage(preset.value);
            }}
            className="px-2.5 py-1 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] bg-white dark:bg-[#11263D] text-[11px] font-medium text-[#0B1F33] dark:text-slate-200 hover:border-[#C8A236] transition-colors"
          >
            {preset.label}
          </button>
        ))}
      </div>
      <input
        required
        value={pushTitle}
        onChange={(e) => onChangePushTitle(e.target.value)}
        placeholder="Título da notificação (ou escolha um modelo pronto acima)"
        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422]"
      />
      <textarea
        required
        rows={2}
        value={pushMessage}
        onChange={(e) => onChangePushMessage(e.target.value)}
        placeholder="Mensagem objetiva para o cliente visualizar no dispositivo e no Portal..."
        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422]"
      />
      <button
        type="submit"
        disabled={pushSending}
        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white disabled:opacity-50"
        style={{ backgroundColor: 'var(--color-primary)' }}
      >
        <Send className="w-3.5 h-3.5" />
        {pushSending ? 'Enviando notificação...' : 'Disparar Push & Registrar no Portal'}
      </button>
    </form>

    <form onSubmit={onSendComm} className="p-4 rounded-xl bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47] space-y-3">
      <div className="flex flex-wrap gap-3">
        <select
          value={commTplId}
          onChange={(e) => onApplyMsgTemplate(e.target.value)}
          className="flex-1 min-w-[220px] px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422]"
        >
          <option value="">Selecionar modelo pronto...</option>
          {messageTemplates.map((t) => (
            <option key={t.id} value={t.id}>
              {t.titulo}
            </option>
          ))}
        </select>
        <select
          value={commCanal}
          onChange={(e) => onChangeCommCanal(e.target.value as CommunicationLog['canal'])}
          className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422]"
        >
          <option value="WhatsApp">WhatsApp</option>
          <option value="E-mail">E-mail</option>
          <option value="Ligação">Ligação</option>
          <option value="Sistema">Registro Interno</option>
        </select>
      </div>
      <textarea
        rows={3}
        value={commMsg}
        onChange={(e) => onChangeCommMsg(e.target.value)}
        placeholder="Escreva a mensagem ou selecione um modelo acima..."
        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422]"
      />
      <button
        type="submit"
        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#1E7E34]"
      >
        <MessageCircle className="w-3.5 h-3.5" />
        {commCanal === 'WhatsApp' ? 'Enviar no WhatsApp & Registrar' : 'Registrar Comunicação'}
      </button>
    </form>

    <div className="space-y-2">
      <h4 className="text-xs font-bold text-slate-700 dark:text-slate-200">Histórico Completo de Comunicações ({caseComms.length})</h4>
      {caseComms.map((log) => (
        <div key={log.id} className="p-3 rounded-lg border border-slate-200 dark:border-[#1E2E47] text-xs space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2 text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-slate-800 dark:text-slate-100">
              {log.canal === 'Chat Portal'
                ? `Chat Portal (${log.origem === 'cliente' ? 'Cliente' : 'Equipe'})`
                : log.canal}{' '}
              · {log.assunto}
            </span>
            <div className="flex items-center gap-2">
              <span className="tabular-nums">{formatDateTimeBR(log.createdAt)} · {log.autorNome}</span>
              {canManageClients && (
                <button
                  type="button"
                  onClick={() => onDeleteCommunication(log, log.assunto || log.canal)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C82333] dark:text-red-400 hover:underline"
                  aria-label={`Excluir comunicação ${log.assunto}`}
                >
                  <Trash2 className="w-3 h-3" />
                  Excluir
                </button>
              )}
            </div>
          </div>
          {log.documentNome && (
            <p className="text-[11px] font-semibold text-[var(--color-primary)]">
              Documento: {log.documentNome}
            </p>
          )}
          <p className="text-slate-700 dark:text-slate-200 whitespace-pre-wrap">{log.mensagem}</p>
        </div>
      ))}
    </div>
  </div>
);
