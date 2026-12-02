import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookmarkPlus,
  Check,
  Edit3,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {
  deleteDocumentAudited,
  makeId,
  saveDocumentAudited,
} from '../../services/firestoreService';
import type {
  MessageTemplate,
  MessageTemplateCategory,
  UserRole,
} from '../../types/domain';
import {
  applyChatSnippet,
  buildSanitizedSnippetPayload,
  CHAT_SNIPPET_CATEGORIES,
  DEFAULT_CHAT_SNIPPETS,
  detectActiveSlashQuery,
  filterChatSnippets,
  inferSnippetCategory,
  insertSnippetIntoComposer,
  mergeChatSnippets,
} from '../../utils/chatSnippets';

export interface ChatQuickSnippetsBarProps {
  messageTemplates: MessageTemplate[];
  currentMessage: string;
  onChangeMessage: (nextText: string) => void;
  role: UserRole;
  actorUid?: string;
  contextVars: {
    nomeCliente?: string;
    subcategoriaVisto?: string;
    documentoNome?: string;
    prazoData?: string;
  };
  onTemplatesChanged?: () => Promise<void> | void;
  compact?: boolean;
}

const VARIABLE_TOKENS = [
  { token: '{{nome_cliente}}', label: 'Cliente' },
  { token: '{{subcategoria_visto}}', label: 'Visto' },
  { token: '{{documento_nome}}', label: 'Documento' },
  { token: '{{prazo_data}}', label: 'Prazo' },
];

export const ChatQuickSnippetsBar: React.FC<ChatQuickSnippetsBarProps> = ({
  messageTemplates,
  currentMessage,
  onChangeMessage,
  role,
  actorUid,
  contextVars,
  onTemplatesChanged,
  compact = false,
}) => {
  const [localSaved, setLocalSaved] = useState<MessageTemplate[]>([]);
  const [localDeletedIds, setLocalDeletedIds] = useState<string[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [managerOpen, setManagerOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'Todos' | MessageTemplateCategory>('Todos');

  // Editor state inside modal
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formTitulo, setFormTitulo] = useState('');
  const [formCategoria, setFormCategoria] = useState<MessageTemplateCategory>('Documentos');
  const [formAtalho, setFormAtalho] = useState('');
  const [formFavorito, setFormFavorito] = useState(true);
  const [formCorpo, setFormCorpo] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const canDelete = role === 'admin' || role === 'consultor';

  const combinedTemplates = useMemo(() => {
    const byId = new Map<string, MessageTemplate>();
    for (const tpl of messageTemplates) {
      if (!localDeletedIds.includes(tpl.id)) {
        byId.set(tpl.id, tpl);
      }
    }
    for (const tpl of localSaved) {
      if (!localDeletedIds.includes(tpl.id)) {
        byId.set(tpl.id, tpl);
      }
    }
    return mergeChatSnippets(Array.from(byId.values())).filter(
      (t) => !localDeletedIds.includes(t.id),
    );
  }, [messageTemplates, localSaved, localDeletedIds]);

  const favoriteSnippets = useMemo(
    () =>
      combinedTemplates
        .filter((s) => s.canal === 'Chat Portal' || s.canal === 'Ambos')
        .slice(0, compact ? 4 : 6),
    [combinedTemplates, compact],
  );

  const activeSlash = useMemo(() => detectActiveSlashQuery(currentMessage), [currentMessage]);

  const slashSuggestions = useMemo(() => {
    if (!activeSlash) return [];
    const term = activeSlash === '/' ? '' : activeSlash;
    return filterChatSnippets(combinedTemplates, {
      search: term,
      onlyChatChannel: false,
    }).slice(0, 6);
  }, [activeSlash, combinedTemplates]);

  const filteredTemplates = useMemo(
    () =>
      filterChatSnippets(combinedTemplates, {
        search,
        category: categoryFilter,
      }),
    [combinedTemplates, search, categoryFilter],
  );

  const isSeedOnly = (id: string) =>
    DEFAULT_CHAT_SNIPPETS.some((s) => s.id === id) &&
    !messageTemplates.some((m) => m.id === id) &&
    !localSaved.some((m) => m.id === id);

  const handleInsertSnippet = (snippet: MessageTemplate) => {
    const rendered = applyChatSnippet(snippet, contextVars);
    const nextText = insertSnippetIntoComposer(currentMessage, rendered);
    onChangeMessage(nextText);
    setPickerOpen(false);
    setManagerOpen(false);
  };

  const openNewTemplateModal = (prefillBody = '') => {
    setEditingId(null);
    setFormTitulo('');
    setFormCategoria('Documentos');
    setFormAtalho('');
    setFormFavorito(true);
    setFormCorpo(prefillBody.trim());
    setStatusMsg(null);
    setErrorMsg(null);
    setManagerOpen(true);
  };

  const openEditTemplateModal = (tpl: MessageTemplate) => {
    setEditingId(tpl.id);
    setFormTitulo(tpl.titulo);
    setFormCategoria(inferSnippetCategory(tpl));
    setFormAtalho(tpl.atalho || '');
    setFormFavorito(Boolean(tpl.favorito));
    setFormCorpo(tpl.corpo);
    setStatusMsg(null);
    setErrorMsg(null);
    setManagerOpen(true);
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (saving) return;
    setSaving(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const existing = editingId
        ? combinedTemplates.find((t) => t.id === editingId)
        : undefined;
      const isNew = !existing || isSeedOnly(existing.id);
      const targetId = editingId || makeId('snip');
      const payload = buildSanitizedSnippetPayload({
        id: targetId,
        codigo: existing?.codigo,
        titulo: formTitulo,
        categoria: formCategoria,
        atalho: formAtalho,
        canal: 'Chat Portal',
        favorito: formFavorito,
        corpo: formCorpo,
        criadoPorUid: existing?.criadoPorUid || actorUid,
        createdAt: existing?.createdAt,
      });

      await saveDocumentAudited(
        'messageTemplates',
        payload.id,
        payload as unknown as Record<string, unknown>,
        isNew,
        role,
        isNew ? 'criar_template_chat' : 'atualizar_template_chat',
        existing || null,
      );

      setLocalSaved((prev) => [payload, ...prev.filter((item) => item.id !== payload.id)]);
      setEditingId(payload.id);
      setStatusMsg(`Template "${payload.titulo}" salvo para toda a equipe.`);
      await onTemplatesChanged?.();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Não foi possível salvar o template de resposta.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleFavorite = async (tpl: MessageTemplate) => {
    setErrorMsg(null);
    try {
      const isNew = isSeedOnly(tpl.id);
      const payload = buildSanitizedSnippetPayload({
        id: tpl.id,
        codigo: tpl.codigo,
        titulo: tpl.titulo,
        categoria: inferSnippetCategory(tpl),
        atalho: tpl.atalho,
        canal: tpl.canal || 'Chat Portal',
        favorito: !tpl.favorito,
        corpo: tpl.corpo,
        criadoPorUid: tpl.criadoPorUid || actorUid,
        createdAt: tpl.createdAt,
      });
      await saveDocumentAudited(
        'messageTemplates',
        payload.id,
        payload as unknown as Record<string, unknown>,
        isNew,
        role,
        'favoritar_template_chat',
        tpl,
      );
      setLocalSaved((prev) => [payload, ...prev.filter((item) => item.id !== payload.id)]);
      await onTemplatesChanged?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao favoritar template.');
    }
  };

  const handleDeleteTemplate = async (tpl: MessageTemplate) => {
    if (!canDelete || deletingId) return;
    setDeletingId(tpl.id);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      if (!isSeedOnly(tpl.id)) {
        await deleteDocumentAudited('messageTemplates', tpl.id, role, {
          titulo: tpl.titulo,
          codigo: tpl.codigo,
        });
      }
      setLocalDeletedIds((prev) => [...prev, tpl.id]);
      if (editingId === tpl.id) {
        setEditingId(null);
        setFormTitulo('');
        setFormAtalho('');
        setFormCorpo('');
      }
      setStatusMsg(`Template "${tpl.titulo}" removido.`);
      await onTemplatesChanged?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao excluir template.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-2" data-testid="staff-chat-snippets-bar">
      {/* Live slash-command autocomplete bar when typing /comando */}
      {slashSuggestions.length > 0 && (
        <div
          className="rounded-lg border border-[#C9A86A]/70 bg-[#FFFDF8] dark:bg-[#112238] p-2 space-y-1 shadow-sm"
          role="listbox"
          aria-label="Atalhos de resposta rápida encontrados"
        >
          <p className="px-1.5 text-[11px] font-semibold text-[#8C6D14] dark:text-[#E5C76B] flex items-center gap-1.5">
            <Zap className="w-3 h-3" />
            Atalho detectado ({activeSlash}) — clique para inserir na resposta:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
            {slashSuggestions.map((snip) => (
              <button
                key={snip.id}
                type="button"
                onClick={() => handleInsertSnippet(snip)}
                className="text-left px-2.5 py-1.5 rounded-md border border-slate-200/80 dark:border-[#1E3654] bg-white dark:bg-[#0B1726] hover:border-[#0F3D91] dark:hover:border-[#E5C76B] transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {snip.titulo}
                  </span>
                  {snip.atalho && (
                    <span className="text-[11px] font-mono font-semibold text-[#0F3D91] dark:text-[#60A5FA] shrink-0">
                      {snip.atalho}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {snip.corpo}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Compact Quick Snippets Ribbon */}
      <div className="rounded-lg border border-slate-200 dark:border-[#1E324B] bg-white dark:bg-[#0D1A2B] p-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
            <Zap className="w-3.5 h-3.5 text-[#C9A86A] shrink-0" />
            <span>Respostas Rápidas (Vistos &amp; Docs)</span>
            <span className="text-slate-400 dark:text-slate-500 font-normal hidden sm:inline">
              · digite <kbd className="font-mono text-[10px] px-1 py-0.5 rounded bg-slate-100 dark:bg-[#162942] border border-slate-200 dark:border-[#243B59]">/</kbd> no texto
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {currentMessage.trim().length >= 8 && (
              <button
                type="button"
                onClick={() => openNewTemplateModal(currentMessage)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-emerald-300 dark:border-emerald-700/80 bg-emerald-50 dark:bg-emerald-950/40 text-[11px] font-semibold text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 whitespace-nowrap"
              >
                <BookmarkPlus className="w-3 h-3" />
                Salvar texto como template
              </button>
            )}
            <button
              type="button"
              onClick={() => setPickerOpen((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 dark:border-[#243B59] bg-slate-50 dark:bg-[#12243B] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#18304F] whitespace-nowrap"
            >
              <Search className="w-3 h-3" />
              {pickerOpen ? 'Ocultar lista' : `Todos (${combinedTemplates.length})`}
            </button>
            <button
              type="button"
              onClick={() => openNewTemplateModal('')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold text-white whitespace-nowrap"
              style={{ backgroundColor: 'var(--color-primary)' }}
            >
              <Plus className="w-3 h-3" />
              Novo / Gerenciar
            </button>
          </div>
        </div>

        {/* 1-click favorite snippets */}
        <div className="flex flex-wrap items-center gap-1.5">
          {favoriteSnippets.map((snip) => (
            <button
              key={snip.id}
              type="button"
              onClick={() => handleInsertSnippet(snip)}
              title={applyChatSnippet(snip, contextVars)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 dark:border-[#243B59] bg-[#FAF9F6] dark:bg-[#112238] hover:border-[#0F3D91] dark:hover:border-[#E5C76B] text-[11px] font-medium text-slate-800 dark:text-slate-200 transition-colors max-w-full"
            >
              {snip.atalho && (
                <span className="font-mono text-[10px] font-bold text-[#8C6D14] dark:text-[#E5C76B] shrink-0">
                  {snip.atalho}
                </span>
              )}
              <span className="truncate max-w-[200px]">{snip.titulo}</span>
            </button>
          ))}
        </div>

        {/* Expandable searchable snippet picker */}
        {pickerOpen && (
          <div className="pt-2 mt-1 border-t border-slate-200 dark:border-[#1E324B] space-y-2">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar snippet por assunto, visto, documento ou /atalho..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-md border border-slate-300 dark:border-[#243B59] bg-white dark:bg-[#0A1422] text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="flex flex-wrap gap-1">
                {(['Todos', ...CHAT_SNIPPET_CATEGORIES] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      categoryFilter === cat
                        ? 'bg-[#0B1F33] dark:bg-[#E5C76B] text-white dark:text-[#0B1F33]'
                        : 'bg-slate-100 dark:bg-[#13253D] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[#1B3354]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {filteredTemplates.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-3 text-center">
                Nenhum template encontrado para este filtro.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                {filteredTemplates.map((snip) => (
                  <div
                    key={snip.id}
                    className="p-2.5 rounded-lg border border-slate-200 dark:border-[#1E324B] bg-[#FAFBFD] dark:bg-[#0A1422] flex flex-col justify-between gap-1.5"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                          {snip.titulo}
                        </p>
                        <div className="flex items-center gap-1 shrink-0">
                          {snip.atalho && (
                            <span className="font-mono text-[10px] font-semibold text-[#8C6D14] dark:text-[#E5C76B]">
                              {snip.atalho}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditTemplateModal(snip)}
                            aria-label={`Editar template ${snip.titulo}`}
                            className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                          >
                            <Edit3 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {inferSnippetCategory(snip)} · {snip.canal}
                      </p>
                      <p className="text-[11px] text-slate-700 dark:text-slate-300 line-clamp-2 mt-1">
                        {snip.corpo}
                      </p>
                    </div>
                    <div className="flex items-center justify-end gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => handleInsertSnippet(snip)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold text-white"
                        style={{ backgroundColor: 'var(--color-primary)' }}
                      >
                        <Check className="w-3 h-3" />
                        Inserir na resposta
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal Completo de Gerenciamento de Templates / Snippets (via Portal para evitar <form> aninhado) */}
      {managerOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Biblioteca de Templates de Respostas Rápidas do Chat"
        >
          <div className="w-full max-w-5xl max-h-[90vh] bg-white dark:bg-[#0D1829] border border-slate-200 dark:border-[#1E324B] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
            {/* Header */}
            <div className="px-5 py-4 border-b border-slate-200 dark:border-[#1E324B] flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#C9A86A]" />
                  Templates de Respostas Rápidas (Snippets do Chat)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Salve respostas padronizadas sobre Vistos SERMIG, Apostila, Tradução, Documentos e RUT para agilizar o atendimento da equipe.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManagerOpen(false)}
                aria-label="Fechar biblioteca de templates"
                className="p-2 rounded-lg border border-slate-200 dark:border-[#243B59] text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#162942]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body: 2-column workspace */}
            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-y-auto lg:overflow-hidden">
              {/* Left: Existing templates list */}
              <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-[#1E324B] p-4 flex flex-col gap-3 lg:overflow-y-auto">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Filtrar templates..."
                      className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#243B59] bg-white dark:bg-[#0A1422] text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => openNewTemplateModal('')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#243B59] text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162942] whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Novo
                  </button>
                </div>

                <div className="space-y-1.5">
                  {filteredTemplates.map((tpl) => {
                    const selected = editingId === tpl.id;
                    return (
                      <div
                        key={tpl.id}
                        className={`p-3 rounded-xl border transition-colors ${
                          selected
                            ? 'border-[#0F3D91] dark:border-[#E5C76B] bg-blue-50/50 dark:bg-[#132640]'
                            : 'border-slate-200 dark:border-[#1E324B] bg-[#FAFBFD] dark:bg-[#0A1422] hover:border-slate-300 dark:hover:border-[#2D4769]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => openEditTemplateModal(tpl)}
                            className="text-left min-w-0 flex-1"
                          >
                            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {tpl.titulo}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              {inferSnippetCategory(tpl)}
                              {tpl.atalho ? ` · ${tpl.atalho}` : ''}
                            </p>
                          </button>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => void handleToggleFavorite(tpl)}
                              title={tpl.favorito ? 'Remover dos favoritos' : 'Fixar nos atalhos rápidos'}
                              aria-label={`Favoritar ${tpl.titulo}`}
                              className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-[#1B3354]"
                            >
                              <Star
                                className={`w-3.5 h-3.5 ${
                                  tpl.favorito
                                    ? 'fill-[#C9A86A] text-[#C9A86A]'
                                    : 'text-slate-400'
                                }`}
                              />
                            </button>
                            {canDelete && (
                              <button
                                type="button"
                                disabled={deletingId === tpl.id}
                                onClick={() => void handleDeleteTemplate(tpl)}
                                title="Excluir template"
                                aria-label={`Excluir template ${tpl.titulo}`}
                                className="p-1 rounded text-[#C82333] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2 mt-1.5">
                          {tpl.corpo}
                        </p>
                        <div className="mt-2 flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditTemplateModal(tpl)}
                            className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:underline"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleInsertSnippet(tpl)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold text-white"
                            style={{ backgroundColor: 'var(--color-primary)' }}
                          >
                            Usar agora
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right: Create / Edit Form */}
              <form
                onSubmit={handleSaveTemplate}
                className="lg:col-span-7 p-5 flex flex-col gap-4 lg:overflow-y-auto"
              >
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    {editingId ? 'Editar Template de Resposta' : 'Criar Novo Template de Resposta'}
                  </h4>
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formFavorito}
                      onChange={(e) => setFormFavorito(e.target.checked)}
                      className="rounded border-slate-300 dark:border-[#2C3F5E]"
                    />
                    <span>Exibir nos atalhos rápidos</span>
                  </label>
                </div>

                {statusMsg && (
                  <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-900 dark:text-emerald-200">
                    {statusMsg}
                  </div>
                )}
                {errorMsg && (
                  <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs font-medium text-[#C82333] dark:text-red-300">
                    {errorMsg}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Título do template *
                    </span>
                    <input
                      required
                      type="text"
                      value={formTitulo}
                      onChange={(e) => setFormTitulo(e.target.value)}
                      placeholder="Ex.: Orientação sobre Apostila de Haia"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#243B59] bg-white dark:bg-[#0A1422] text-xs text-slate-900 dark:text-white"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Categoria
                    </span>
                    <select
                      value={formCategoria}
                      onChange={(e) => setFormCategoria(e.target.value as MessageTemplateCategory)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#243B59] bg-white dark:bg-[#0A1422] text-xs text-slate-900 dark:text-white"
                    >
                      {CHAT_SNIPPET_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Atalho rápido no chat (opcional)
                  </span>
                  <input
                    type="text"
                    value={formAtalho}
                    onChange={(e) => setFormAtalho(e.target.value)}
                    placeholder="Ex.: /apostila, /antecedentes, /rut"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#243B59] bg-white dark:bg-[#0A1422] text-xs font-mono text-slate-900 dark:text-white"
                  />
                </label>

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Texto da resposta *
                    </span>
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">Variáveis:</span>
                      {VARIABLE_TOKENS.map((v) => (
                        <button
                          key={v.token}
                          type="button"
                          onClick={() =>
                            setFormCorpo((prev) =>
                              prev ? `${prev}${prev.endsWith(' ') ? '' : ' '}${v.token}` : v.token,
                            )
                          }
                          className="px-2 py-0.5 rounded border border-slate-300 dark:border-[#243B59] bg-slate-50 dark:bg-[#12243B] text-[10px] font-mono font-semibold text-slate-700 dark:text-slate-200 hover:border-[#0F3D91]"
                        >
                          +{v.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <textarea
                    required
                    rows={5}
                    value={formCorpo}
                    onChange={(e) => setFormCorpo(e.target.value)}
                    placeholder="Escreva a resposta padronizada usando variáveis como {{nome_cliente}} ou {{documento_nome}}..."
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-[#243B59] bg-white dark:bg-[#0A1422] text-xs text-slate-900 dark:text-white leading-relaxed"
                  />
                </div>

                {/* Live Preview with current client vars */}
                {formCorpo.trim() && (
                  <div className="rounded-lg border border-slate-200 dark:border-[#1E324B] bg-[#FAF9F6] dark:bg-[#0A1422] p-3 space-y-1">
                    <p className="text-[11px] font-semibold text-[#8C6D14] dark:text-[#E5C76B]">
                      Prévia preenchida para este atendimento:
                    </p>
                    <p className="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                      {applyChatSnippet({ corpo: formCorpo }, contextVars)}
                    </p>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-[#1E324B]">
                  <button
                    type="button"
                    onClick={() => setManagerOpen(false)}
                    className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#243B59] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162942]"
                  >
                    Fechar
                  </button>
                  <button
                    type="submit"
                    disabled={saving || !formTitulo.trim() || !formCorpo.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white disabled:opacity-50"
                    style={{ backgroundColor: 'var(--color-primary)' }}
                  >
                    <Check className="w-3.5 h-3.5" />
                    {saving ? 'Salvando...' : editingId ? 'Salvar Alterações' : 'Salvar Template'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
};
