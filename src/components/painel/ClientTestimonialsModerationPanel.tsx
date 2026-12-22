import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, EyeOff, RefreshCw, Star, Trash2 } from 'lucide-react';
import {
  deleteClientTestimonialAudited,
  fetchAllClientTestimonialsStaff,
  setClientTestimonialApprovalAudited,
} from '../../services/firestoreService';
import type { ClientTestimonial, UserRole } from '../../types/domain';
import { splitTestimonialsByStatus } from '../../utils/clientTestimonials';

interface ClientTestimonialsModerationPanelProps {
  role?: UserRole;
  onNotify?: (message: string, type?: 'success' | 'error') => void;
}

export const ClientTestimonialsModerationPanel: React.FC<ClientTestimonialsModerationPanelProps> = ({
  role,
  onNotify,
}) => {
  const [items, setItems] = useState<ClientTestimonial[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const canModerate = role === 'admin' || role === 'consultor';

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAllClientTestimonialsStaff();
      setItems(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Não foi possível carregar os depoimentos enviados.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const { pending, approved } = useMemo(() => splitTestimonialsByStatus(items), [items]);

  const handleToggleApproval = async (item: ClientTestimonial, nextApproved: boolean) => {
    if (!canModerate) return;
    setBusyId(item.id);
    try {
      await setClientTestimonialApprovalAudited(item.id, nextApproved, role);
      setItems((prev) =>
        prev.map((entry) =>
          entry.id === item.id
            ? { ...entry, aprovado: nextApproved, updatedAt: new Date().toISOString() }
            : entry,
        ),
      );
      onNotify?.(
        nextApproved ? 'Depoimento aprovado e publicado no site.' : 'Depoimento ocultado do site público.',
        'success',
      );
    } catch (err) {
      onNotify?.(
        err instanceof Error ? err.message : 'Falha ao atualizar status do depoimento.',
        'error',
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: ClientTestimonial) => {
    if (!canModerate) return;
    setBusyId(item.id);
    try {
      await deleteClientTestimonialAudited(item.id, role);
      setItems((prev) => prev.filter((entry) => entry.id !== item.id));
      setConfirmDeleteId(null);
      onNotify?.('Depoimento excluído permanentemente.', 'success');
    } catch (err) {
      onNotify?.(
        err instanceof Error ? err.message : 'Falha ao excluir depoimento.',
        'error',
      );
    } finally {
      setBusyId(null);
    }
  };

  const renderRow = (item: ClientTestimonial, isApproved: boolean) => {
    const busy = busyId === item.id;
    const isConfirming = confirmDeleteId === item.id;
    const dateLabel = (item.createdAt || '').slice(0, 10);

    return (
      <div
        key={item.id}
        className="py-4 flex flex-col md:flex-row md:items-start justify-between gap-4 border-t border-slate-200 dark:border-[#1E2E47] first:border-t-0"
      >
        <div className="space-y-1.5 max-w-3xl">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <span className="font-bold text-slate-900 dark:text-white">{item.nome}</span>
            {item.cidadeOrigem && (
              <span className="text-slate-500 dark:text-slate-400">{item.cidadeOrigem}</span>
            )}
            {item.tipoVisto && (
              <span className="text-slate-500 dark:text-slate-400">· {item.tipoVisto}</span>
            )}
            <span className="inline-flex items-center gap-0.5 text-amber-500 font-mono tabular-nums">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
              {item.avaliacao}/5
            </span>
            {dateLabel && (
              <span className="font-mono tabular-nums text-slate-400 dark:text-slate-500">
                {dateLabel}
              </span>
            )}
          </div>
          <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
            &ldquo;{item.depoimento}&rdquo;
          </p>
        </div>

        {canModerate && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleToggleApproval(item, !isApproved)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 ${
                isApproved
                  ? 'border border-slate-300 dark:border-[#2C3F5E] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#111C30]'
                  : 'bg-[#0F3D91] hover:bg-[#0B2E6F] text-white'
              }`}
            >
              {isApproved ? (
                <>
                  <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                  Ocultar
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  Aprovar e publicar
                </>
              )}
            </button>

            {isConfirming ? (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleDelete(item)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#C82333] text-white text-xs font-semibold disabled:opacity-60"
                >
                  Confirmar
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmDeleteId(null)}
                  className="px-2 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs text-slate-600 dark:text-slate-300"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmDeleteId(item.id)}
                aria-label={`Excluir depoimento de ${item.nome}`}
                className="p-1.5 rounded-lg border border-red-200 dark:border-red-900/60 text-[#C82333] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-60"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Fila de Moderação — Depoimentos do Portal do Cliente
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Relatos enviados voluntariamente pelos clientes chegam como pendentes. Somente itens aprovados aqui aparecem no site público.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#111C30] disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          Atualizar fila
        </button>
      </div>

      {error && (
        <p role="alert" className="text-xs font-medium text-[#C82333] dark:text-red-400">
          {error}
        </p>
      )}

      {loading ? (
        <div className="space-y-3" aria-busy="true" aria-label="Carregando depoimentos">
          <div className="h-12 rounded-lg bg-slate-100 dark:bg-[#111C30] animate-pulse" />
          <div className="h-12 rounded-lg bg-slate-100 dark:bg-[#111C30] animate-pulse" />
        </div>
      ) : items.length === 0 ? (
        <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
          Nenhum depoimento enviado pelo Portal do Cliente ainda. Quando um cliente preencher o formulário opcional de avaliação, ele aparecerá aqui para sua revisão.
        </p>
      ) : (
        <div className="space-y-6">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs font-semibold text-amber-700 dark:text-amber-400 pb-1">
              <span>Aguardando aprovação</span>
              <span className="font-mono tabular-nums">{pending.length}</span>
            </div>
            {pending.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-2 border-t border-slate-200 dark:border-[#1E2E47]">
                Nenhum depoimento pendente no momento.
              </p>
            ) : (
              <div>{pending.map((item) => renderRow(item, false))}</div>
            )}
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs font-semibold text-emerald-700 dark:text-emerald-400 pb-1">
              <span>Publicados no site</span>
              <span className="font-mono tabular-nums">{approved.length}</span>
            </div>
            {approved.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-2 border-t border-slate-200 dark:border-[#1E2E47]">
                Nenhum depoimento publicado (a seção pública permanece oculta automaticamente).
              </p>
            ) : (
              <div>{approved.map((item) => renderRow(item, true))}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
