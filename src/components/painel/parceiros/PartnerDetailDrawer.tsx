import React, { useEffect, useState } from 'react';
import {
  Award,
  BadgeCheck,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Link2,
  Mail,
  MapPin,
  MessageSquare,
  Send,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { Partner, PartnerProposal } from '../../../types/domain';
import { formatDateBR } from '../../../utils/formatters';
import {
  isPartnerPublishedPublicly,
  normalizePartnerExternalUrl,
  resolvePartnerTipo,
} from '../../../utils/partnerHelpers';
import {
  buildPartnerGmailDirectUrl,
  buildPartnerOnboardingMessage,
  buildPartnerWhatsappDirectUrl,
  evaluatePartnerCompleteness,
  type PartnerCommLang,
  type PartnerFormFocusSection,
} from '../../../utils/partnerAdminMetrics';
import { PartnerAvatar } from './PartnerAvatar';
import { PartnerVitrinePreview } from './PartnerVitrinePreview';

export interface PartnerDetailDrawerProps {
  partner: Partner;
  empresaName?: string;
  originProposal?: PartnerProposal | null;
  hideCommissions: boolean;
  canDelete: boolean;
  togglingPublic: boolean;
  updatingStatus: boolean;
  updatingRating: boolean;
  copiedReferral: boolean;
  copiedPublicLink?: boolean;
  onClose: () => void;
  onTogglePublic: (partner: Partner) => void;
  onQuickStatusChange: (partner: Partner, status: Partner['statusHomologacao']) => void;
  onQuickRatingChange: (partner: Partner, rating: number) => void;
  onEdit: (partner: Partner) => void;
  onEditSection?: (partner: Partner, section: PartnerFormFocusSection) => void;
  onDuplicate: (partner: Partner) => void;
  onOpenValidationMedia: (partner: Partner) => void;
  onCopyReferral: (partner: Partner, lang?: PartnerCommLang) => void;
  onCopyPublicLink?: (partner: Partner) => void;
  onDelete: (partner: Partner) => void;
}

const HOMOLOGACAO_OPTIONS: Partner['statusHomologacao'][] = [
  'Ativo/Indicado',
  'Em Análise',
  'Não Indicado/Suspenso',
];

export const PartnerDetailDrawer: React.FC<PartnerDetailDrawerProps> = ({
  partner,
  empresaName = 'D&M Integra Chile',
  originProposal,
  hideCommissions,
  canDelete,
  togglingPublic,
  updatingStatus,
  updatingRating,
  copiedReferral,
  copiedPublicLink = false,
  onClose,
  onTogglePublic,
  onQuickStatusChange,
  onQuickRatingChange,
  onEdit,
  onEditSection,
  onDuplicate,
  onOpenValidationMedia,
  onCopyReferral,
  onCopyPublicLink,
  onDelete,
}) => {
  const [commLang, setCommLang] = useState<PartnerCommLang>(
    partner.pais === 'Chile' ? 'es' : 'pt-BR',
  );
  const [showVitrinePreview, setShowVitrinePreview] = useState(false);

  useEffect(() => {
    setCommLang(partner.pais === 'Chile' ? 'es' : 'pt-BR');
  }, [partner.id, partner.pais]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const published = isPartnerPublishedPublicly(partner);
  const completeness = evaluatePartnerCompleteness(partner);
  const tipo = resolvePartnerTipo(partner);
  const safeSite = normalizePartnerExternalUrl(partner.siteInstagram);
  const waUrl = buildPartnerWhatsappDirectUrl(partner.whatsapp);
  const onboardingText = buildPartnerOnboardingMessage(partner, empresaName, commLang);
  const waOnboardingUrl = buildPartnerWhatsappDirectUrl(partner.whatsapp, onboardingText);
  const gmailOnboardingUrl = buildPartnerGmailDirectUrl({
    to: partner.email,
    subject:
      commLang === 'en'
        ? `Official Partner Showcase Accreditation · ${empresaName} & ${partner.nome}`
        : commLang === 'es'
          ? `Homologación en vitrina oficial · ${empresaName} & ${partner.nome}`
          : `Homologação na vitrine oficial · ${empresaName} & ${partner.nome}`,
    body: onboardingText,
  });
  const currentRating = Math.round(Number(partner.avaliacao || 5));
  const commLangShort = commLang === 'pt-BR' ? 'PT' : commLang === 'es' ? 'ES' : 'EN';
  const publicHashHref = `#/parceiros?parceiro=${encodeURIComponent(partner.id)}`;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Detalhes do parceiro ${partner.nome}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="bg-white dark:bg-[#0D1422] border-l border-slate-200 dark:border-[#1E293B] w-full max-w-xl h-full flex flex-col shadow-2xl">
        {/* Header */}
        <div className="px-6 py-4 bg-[#070E1C] text-white flex items-start justify-between gap-3 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <PartnerAvatar
              name={partner.nome}
              fotoProfissionalUrl={partner.fotoProfissionalUrl}
              logoUrl={partner.logoUrl}
              size="md"
            />
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#E5C77B] truncate">
                {tipo} · {partner.categoria}
              </p>
              <h2 className="text-base font-bold text-white truncate">{partner.nome}</h2>
              <p className="text-xs text-slate-300 truncate">
                {partner.pais}
                {partner.cidadeRegiao ? ` · ${partner.cidadeRegiao}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar detalhes"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body com divisórias limpas */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-200 dark:divide-[#1E293B]">
          {/* Visibilidade & Status */}
          <section className="px-6 py-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  Vitrine Pública (/parceiros)
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {published
                    ? 'Visível na vitrine pública para clientes.'
                    : 'Oculto da vitrine pública (apenas uso interno).'}
                </p>
              </div>
              <button
                type="button"
                disabled={togglingPublic}
                onClick={() => onTogglePublic(partner)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors disabled:opacity-50 whitespace-nowrap ${
                  published
                    ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-[#146B43] dark:text-emerald-300'
                    : 'border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-slate-700 dark:text-slate-200'
                }`}
              >
                {published ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                {togglingPublic ? 'Salvando...' : published ? 'Publicado' : 'Publicar'}
              </button>
            </div>

            {published && (
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                {onCopyPublicLink && (
                  <button
                    type="button"
                    onClick={() => onCopyPublicLink(partner)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#0B1220] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[#0F3D91] dark:hover:border-[#60A5FA] whitespace-nowrap"
                  >
                    {copiedPublicLink ? (
                      <Check className="w-3.5 h-3.5 text-[#146B43] dark:text-emerald-400" />
                    ) : (
                      <Link2 className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
                    )}
                    {copiedPublicLink ? 'Link copiado' : 'Copiar link público'}
                  </button>
                )}
                <a
                  href={publicHashHref}
                  onClick={onClose}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-[11px] font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Abrir na vitrine
                </a>
              </div>
            )}

            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Status de Homologação
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {HOMOLOGACAO_OPTIONS.map((st) => {
                  const active = partner.statusHomologacao === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      disabled={updatingStatus || active}
                      onClick={() => onQuickStatusChange(partner, st)}
                      className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors truncate ${
                        active
                          ? 'bg-[#0F3D91] text-white border-[#0F3D91]'
                          : 'border-slate-200 dark:border-[#24324A] text-slate-600 dark:text-slate-300 hover:border-[#0F3D91]'
                      }`}
                    >
                      {st === 'Não Indicado/Suspenso' ? 'Suspenso' : st}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Avaliação + Checklist Interativo de Completude */}
            <div className="pt-2 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1">
                  <span className="text-xs text-slate-500 dark:text-slate-400 mr-1">Nota:</span>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      disabled={updatingRating}
                      onClick={() => onQuickRatingChange(partner, star)}
                      aria-label={`Definir nota ${star}`}
                      className="p-0.5 hover:scale-110 transition-transform disabled:opacity-50"
                    >
                      <Star
                        className={`w-4 h-4 ${
                          star <= currentRating
                            ? 'fill-amber-400 text-amber-500'
                            : 'text-slate-300 dark:text-slate-600'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 ml-1 tabular-nums">
                    {Number(partner.avaliacao || 5).toFixed(1)}
                  </span>
                </div>

                <span className="text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                  Ficha: {completeness.scorePct}% ({completeness.filledCount}/{completeness.totalChecks})
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                {completeness.checks.map((item) => (
                  <div
                    key={item.key}
                    className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-[11px] ${
                      item.ok
                        ? 'border-slate-200/70 dark:border-[#1E293B] bg-slate-50/50 dark:bg-[#0B1220]/70 text-slate-600 dark:text-slate-300'
                        : 'border-amber-200 dark:border-amber-800/60 bg-amber-50/40 dark:bg-amber-950/20 text-amber-900 dark:text-amber-200'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                      {item.ok ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#146B43] dark:text-emerald-400 shrink-0" />
                      ) : (
                        <Circle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                      )}
                      <span className="truncate font-medium">{item.label}</span>
                    </span>
                    {!item.ok && (
                      <button
                        type="button"
                        onClick={() =>
                          onEditSection ? onEditSection(partner, item.section) : onEdit(partner)
                        }
                        className="font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline whitespace-nowrap shrink-0"
                      >
                        Preencher →
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Canais de Contato */}
          <section className="px-6 py-4 space-y-2.5 text-xs">
            <h3 className="font-bold text-slate-900 dark:text-white">Contato &amp; Localização</h3>
            <div className="space-y-1.5 text-slate-700 dark:text-slate-300">
              {partner.contato && <p>Responsável: {partner.contato}</p>}
              {partner.cidadeRegiao && (
                <p className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  {partner.cidadeRegiao} ({partner.pais})
                </p>
              )}
              <div className="flex flex-wrap items-center gap-4 pt-1">
                {waUrl && (
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-semibold text-[#146B43] dark:text-emerald-400 hover:underline"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    {partner.whatsapp}
                  </a>
                )}
                {partner.email && (
                  <a
                    href={`mailto:${partner.email}`}
                    className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300 hover:underline"
                  >
                    <Mail className="w-3.5 h-3.5 text-slate-400" />
                    {partner.email}
                  </a>
                )}
                {safeSite && (
                  <a
                    href={safeSite}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Site / Instagram
                  </a>
                )}
              </div>
            </div>
          </section>

          {/* Descrição Pública & Selos */}
          <section className="px-6 py-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-slate-900 dark:text-white">
                Apresentação Pública &amp; Selos
              </h3>
              <button
                type="button"
                onClick={() => onOpenValidationMedia(partner)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8C6D14] dark:text-[#E5C77B] hover:underline"
              >
                <Award className="w-3.5 h-3.5" />
                Editar Selos &amp; Foto
              </button>
            </div>
            <p className="text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
              {partner.descricaoPublica || 'Sem descrição pública preenchida.'}
            </p>
            {Array.isArray(partner.selosValidacao) && partner.selosValidacao.length > 0 && (
              <div className="flex flex-wrap gap-x-3 gap-y-1.5 pt-1">
                {partner.selosValidacao.map((selo) => (
                  <span
                    key={selo}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8C6D14] dark:text-[#E5C77B]"
                  >
                    <BadgeCheck className="w-3.5 h-3.5 shrink-0" />
                    {selo}
                  </span>
                ))}
              </div>
            )}

            <div className="pt-2">
              <button
                type="button"
                onClick={() => setShowVitrinePreview((v) => !v)}
                className="text-[11px] font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline"
              >
                {showVitrinePreview ? 'Ocultar prévia da vitrine' : 'Pré-visualizar card na vitrine (/parceiros)'}
              </button>
              {showVitrinePreview && (
                <div className="mt-2.5">
                  <PartnerVitrinePreview partner={partner} />
                </div>
              )}
            </div>
          </section>

          {/* Comunicação Rápida & Indicação Trilíngue */}
          <section className="px-6 py-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-slate-900 dark:text-white">
                Indicação &amp; Boas-Vindas ao Parceiro
              </h3>
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-[#24324A] overflow-hidden">
                {(['pt-BR', 'es', 'en'] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setCommLang(lang)}
                    className={`px-2 py-1 text-[11px] font-semibold transition-colors ${
                      commLang === lang
                        ? 'bg-[#0F3D91] text-white'
                        : 'bg-white dark:bg-[#0B1220] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#16233B]'
                    }`}
                  >
                    {lang === 'pt-BR' ? 'PT' : lang === 'es' ? 'ES' : 'EN'}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onCopyReferral(partner, commLang)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#24324A] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#16233B] whitespace-nowrap"
              >
                {copiedReferral ? (
                  <Check className="w-3.5 h-3.5 text-[#146B43] dark:text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedReferral ? 'Copiado' : `Copiar indicação (${commLangShort})`}
              </button>
              {waOnboardingUrl && (
                <a
                  href={waOnboardingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-xs font-semibold text-[#146B43] dark:text-emerald-300 hover:bg-emerald-100/70 dark:hover:bg-emerald-950/50 whitespace-nowrap"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Boas-vindas WhatsApp
                </a>
              )}
              {gmailOnboardingUrl && (
                <a
                  href={gmailOnboardingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#24324A] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#16233B] whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
                  Boas-vindas Gmail
                </a>
              )}
            </div>
          </section>

          {/* Dados Comerciais Internos (isolados da vitrine) */}
          <section className="px-6 py-4 space-y-2 text-xs">
            <h3 className="font-bold text-slate-900 dark:text-white">
              Acordo Comercial Interno ({partner.moedaNegociacao})
            </h3>
            {hideCommissions ? (
              <p className="text-slate-400 font-mono">
                Comissões ocultadas pelo modo privacidade.
              </p>
            ) : (
              <>
                <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                  <strong className="text-slate-900 dark:text-white">Comissão / Tabela: </strong>
                  {partner.tabelaValoresComissao || 'Não registrada.'}
                </p>
                {partner.condicoesParceria && (
                  <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                    <strong className="text-slate-900 dark:text-white">Condições: </strong>
                    {partner.condicoesParceria}
                  </p>
                )}
              </>
            )}
            {partner.observacoes && (
              <p className="text-slate-600 dark:text-slate-400 whitespace-pre-wrap pt-1">
                <strong className="text-slate-800 dark:text-slate-200">Observações: </strong>
                {partner.observacoes}
              </p>
            )}
            {(originProposal || partner.updatedAt || partner.createdAt) && (
              <p className="text-[11px] text-slate-400 pt-2">
                {originProposal
                  ? `Convertido da proposta B2B de ${originProposal.responsavel} (${formatDateBR(originProposal.createdAt)}). `
                  : ''}
                {partner.updatedAt
                  ? `Última atualização: ${formatDateBR(partner.updatedAt)}`
                  : partner.createdAt
                    ? `Cadastrado em: ${formatDateBR(partner.createdAt)}`
                    : ''}
              </p>
            )}
          </section>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-[#0A111E] border-t border-slate-200 dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onCopyReferral(partner, commLang)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-[#16233B] whitespace-nowrap"
            >
              {copiedReferral ? (
                <Check className="w-3.5 h-3.5 text-[#146B43] dark:text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copiedReferral ? 'Copiado' : `Indicação (${commLangShort})`}
            </button>
            <button
              type="button"
              onClick={() => onDuplicate(partner)}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-[#16233B] whitespace-nowrap"
            >
              Duplicar
            </button>
            {canDelete && (
              <button
                type="button"
                onClick={() => onDelete(partner)}
                aria-label={`Excluir ${partner.nome}`}
                className="p-2 rounded-lg border border-red-200 dark:border-red-900/60 text-[#C82333] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => onEdit(partner)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F3D91] hover:bg-[#0c3174] text-white text-xs font-semibold whitespace-nowrap"
          >
            <Edit3 className="w-3.5 h-3.5" />
            Editar Ficha
          </button>
        </div>
      </aside>
    </div>
  );
};
