import React, { useEffect } from 'react';
import {
  Award,
  BadgeCheck,
  Check,
  CheckCircle2,
  Copy,
  CopyPlus,
  ExternalLink,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Pencil,
  Power,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { Partner } from '../../../types/domain';
import { buildWhatsAppUrl } from '../../../utils/formatters';
import {
  isPartnerPublishedPublicly,
  normalizePartnerExternalUrl,
  resolvePartnerTipo,
} from '../../../utils/partnerHelpers';
import { evaluatePartnerCompleteness } from '../../../utils/partnerAdminMetrics';
import {
  buildPartnerValidationSeals,
  resolvePartnerDisplayPhoto,
} from '../../../utils/trustedPartnersShowcase';
import { OptimizedImage } from '../../OptimizedImage';

export interface PartnerDetailDrawerProps {
  partner: Partner;
  hideCommissions: boolean;
  canDelete: boolean;
  togglingPublic: boolean;
  updatingStatus: boolean;
  updatingRating: boolean;
  copiedReferral: boolean;
  onClose: () => void;
  onTogglePublic: (partner: Partner) => void;
  onQuickStatusChange: (partner: Partner, status: Partner['statusHomologacao']) => void;
  onQuickRatingChange: (partner: Partner, rating: number) => void;
  onEdit: (partner: Partner) => void;
  onDuplicate: (partner: Partner) => void;
  onOpenValidationMedia: (partner: Partner) => void;
  onCopyReferral: (partner: Partner) => void;
  onDelete: (partner: Partner) => void;
}

export const PartnerDetailDrawer: React.FC<PartnerDetailDrawerProps> = ({
  partner,
  hideCommissions,
  canDelete,
  togglingPublic,
  updatingStatus,
  updatingRating,
  copiedReferral,
  onClose,
  onTogglePublic,
  onQuickStatusChange,
  onQuickRatingChange,
  onEdit,
  onDuplicate,
  onOpenValidationMedia,
  onCopyReferral,
  onDelete,
}) => {
  const published = isPartnerPublishedPublicly(partner);
  const comp = evaluatePartnerCompleteness(partner);
  const photo = resolvePartnerDisplayPhoto(partner);
  const seals = buildPartnerValidationSeals(partner, 'pt-BR');
  const tipo = resolvePartnerTipo(partner);
  const safeExternal = normalizePartnerExternalUrl(partner.siteInstagram);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[1px] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Detalhes do parceiro ${partner.nome}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="bg-white dark:bg-[#0D1422] border-l border-slate-200 dark:border-[#1E293B] w-full max-w-xl h-full flex flex-col shadow-2xl text-slate-900 dark:text-slate-100">
        {/* Top bar */}
        <div className="px-6 py-4 bg-[#070E1C] text-white flex items-start justify-between gap-4 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-xl border border-white/20 bg-slate-900 overflow-hidden shrink-0">
              <OptimizedImage
                src={photo.url}
                alt={partner.nome}
                sizes="48px"
                containerClassName="relative w-full h-full flex items-center justify-center"
                className={
                  photo.source === 'logo'
                    ? 'max-w-full max-h-full object-contain bg-white p-1.5'
                    : 'w-full h-full object-cover object-top'
                }
              />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-mono text-[#E5C77B] truncate">
                {tipo} · {partner.categoria}
              </p>
              <h2 className="text-lg font-bold text-white truncate">{partner.nome}</h2>
              <p className="text-xs text-slate-300 truncate">
                {partner.pais}
                {partner.cidadeRegiao ? ` · ${partner.cidadeRegiao}` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar ficha do parceiro"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 dark:hover:bg-[#162238] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-xs">
          {/* Vitrine & Status Control */}
          <section className="rounded-xl border border-slate-200 dark:border-[#1E293B] bg-slate-50/70 dark:bg-[#0B1220] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
                  Exibição na Vitrine (/parceiros)
                </p>
                <p
                  className={`text-sm font-bold mt-0.5 ${
                    published
                      ? 'text-[#146B43] dark:text-emerald-400'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {published ? 'Ativo e visível aos clientes' : `Oculto (${partner.statusHomologacao})`}
                </p>
              </div>
              <button
                type="button"
                disabled={togglingPublic}
                onClick={() => onTogglePublic(partner)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-50 ${
                  published
                    ? 'border border-red-300 dark:border-red-800 bg-white dark:bg-[#111C30] text-[#C82333] dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40'
                    : 'bg-[#146B43] hover:bg-[#115a38] text-white'
                }`}
              >
                {published ? <Power className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                {togglingPublic ? 'Salvando...' : published ? 'Desabilitar da Vitrine' : 'Aprovar na Vitrine'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-200/80 dark:border-[#1E293B]">
              <div>
                <label
                  htmlFor={`drawer-status-${partner.id}`}
                  className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1"
                >
                  Status de Homologação
                </label>
                <select
                  id={`drawer-status-${partner.id}`}
                  disabled={updatingStatus}
                  value={partner.statusHomologacao}
                  onChange={(e) =>
                    onQuickStatusChange(partner, e.target.value as Partner['statusHomologacao'])
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0D1422] text-xs font-semibold text-slate-800 dark:text-slate-100"
                >
                  <option value="Ativo/Indicado">Ativo/Indicado</option>
                  <option value="Em Análise">Em Análise</option>
                  <option value="Não Indicado/Suspenso">Não Indicado/Suspenso</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor={`drawer-rating-${partner.id}`}
                  className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1"
                >
                  Avaliação Interna
                </label>
                <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0D1422]">
                  <Star className="w-3.5 h-3.5 fill-[#C8A236] text-[#C8A236] shrink-0" />
                  <select
                    id={`drawer-rating-${partner.id}`}
                    disabled={updatingRating}
                    value={Math.min(5, Math.max(1, Math.round(Number(partner.avaliacao || 5))))}
                    onChange={(e) => onQuickRatingChange(partner, Number(e.target.value))}
                    className="w-full bg-transparent text-xs font-mono font-semibold text-slate-800 dark:text-slate-100 outline-none"
                  >
                    <option value={5}>5.0 / 5</option>
                    <option value={4}>4.0 / 5</option>
                    <option value={3}>3.0 / 5</option>
                    <option value={2}>2.0 / 5</option>
                    <option value={1}>1.0 / 5</option>
                  </select>
                </div>
              </div>
            </div>
          </section>

          {/* Completude da Ficha */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900 dark:text-white">
                Completude da Ficha
              </h3>
              <span className="font-mono font-bold tabular-nums text-slate-800 dark:text-slate-200">
                {comp.scorePct}% ({comp.filledCount}/{comp.totalChecks})
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-[#1E293B] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  comp.scorePct >= 80
                    ? 'bg-emerald-600 dark:bg-emerald-500'
                    : comp.scorePct >= 50
                      ? 'bg-amber-500'
                      : 'bg-red-500'
                }`}
                style={{ width: `${comp.scorePct}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {comp.missingLabels.length > 0
                ? `Campos pendentes: ${comp.missingLabels.join(', ')}.`
                : 'Todos os critérios de curadoria e vitrine estão preenchidos.'}
            </p>
          </section>

          {/* Selos & Foto */}
          <section className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-[#1E293B]">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-slate-900 dark:text-white">
                Selos de Validação &amp; Mídia
              </h3>
              <button
                type="button"
                onClick={() => onOpenValidationMedia(partner)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#C9A86A]/70 bg-amber-50/50 dark:bg-amber-950/20 text-[11px] font-semibold text-[#8C6D14] dark:text-[#E5C77B] hover:bg-amber-100/70 dark:hover:bg-amber-950/60"
              >
                <Award className="w-3.5 h-3.5" />
                Editar Selos &amp; Foto
              </button>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] font-semibold text-[#8C6D14] dark:text-[#E5C77B]">
              {seals.map((seal) => (
                <span key={seal} className="inline-flex items-center gap-1">
                  <BadgeCheck className="w-3.5 h-3.5 shrink-0" />
                  {seal}
                </span>
              ))}
            </div>
          </section>

          {/* Contato & Descrição Pública */}
          <section className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-[#1E293B]">
            <h3 className="font-bold text-slate-900 dark:text-white">Contato &amp; Vitrine</h3>
            <div className="space-y-1 text-slate-600 dark:text-slate-300">
              {partner.contato && (
                <p>
                  Responsável: <strong className="text-slate-900 dark:text-white">{partner.contato}</strong>
                  {partner.tipoPessoa ? ` (${partner.tipoPessoa})` : ''}
                </p>
              )}
              {partner.cidadeRegiao && (
                <p className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{partner.pais} · {partner.cidadeRegiao}</span>
                </p>
              )}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                {partner.whatsapp && (
                  <a
                    href={buildWhatsAppUrl(
                      partner.whatsapp,
                      `Olá ${partner.contato || partner.nome}, contato da equipe D&M Integra Chile.`,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#146B43] dark:text-emerald-400 font-semibold hover:underline"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    {partner.whatsapp}
                  </a>
                )}
                {partner.email && (
                  <a
                    href={`mailto:${partner.email}`}
                    className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-200 font-medium hover:underline"
                  >
                    <Mail className="w-3.5 h-3.5 text-slate-400" />
                    {partner.email}
                  </a>
                )}
                {safeExternal && (
                  <a
                    href={safeExternal}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#0F3D91] dark:text-[#60A5FA] font-semibold hover:underline"
                  >
                    Site/IG
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>

            {partner.descricaoPublica && (
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed pt-1">
                {partner.descricaoPublica}
              </p>
            )}
          </section>

          {/* Confidencial Interno */}
          <section className="rounded-xl border border-slate-200 dark:border-[#1E293B] bg-slate-50/70 dark:bg-[#0B1220] p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C77B]" />
                Comissões &amp; Termos Internos ({partner.moedaNegociacao})
              </h3>
              {hideCommissions && (
                <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                  Oculto para apresentação
                </span>
              )}
            </div>
            <p className="text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
              {hideCommissions
                ? '•••••••••• (desative "Ocultar comissões" para visualizar valores)'
                : partner.tabelaValoresComissao || 'Sem regra de comissão cadastrada.'}
            </p>
            {partner.condicoesParceria && (
              <p className="text-slate-600 dark:text-slate-400 pt-2 border-t border-slate-200/80 dark:border-[#1E293B] whitespace-pre-wrap">
                <strong className="text-slate-800 dark:text-slate-200">Condições/SLA:</strong> {partner.condicoesParceria}
              </p>
            )}
            {partner.observacoes && (
              <p className="text-slate-500 dark:text-slate-400 pt-1 whitespace-pre-wrap">
                <strong className="text-slate-700 dark:text-slate-300">Compliance:</strong> {partner.observacoes}
              </p>
            )}
          </section>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-[#0A111E] border-t border-slate-200 dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onCopyReferral(partner)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#111C30] text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#192842]"
            >
              {copiedReferral ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  Indicação Copiada
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
                  Copiar Indicação ao Cliente
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => onDuplicate(partner)}
              aria-label={`Duplicar ${partner.nome}`}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#111C30] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238]"
            >
              <CopyPlus className="w-3.5 h-3.5" />
              Duplicar
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {canDelete && (
              <button
                type="button"
                onClick={() => onDelete(partner)}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-red-200 dark:border-red-900/70 text-xs font-semibold text-[#C82333] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Excluir
              </button>
            )}
            <button
              type="button"
              onClick={() => onEdit(partner)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white"
              style={{ backgroundColor: 'var(--color-primary)' }}
            >
              <Pencil className="w-3.5 h-3.5" />
              Editar Ficha
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
};
