import React, { useEffect, useId } from 'react';
import { Lock, Sparkles, Trash2, X } from 'lucide-react';
import type { Partner, PartnerCategory, PartnerProposal, PartnerTipo, UserRole } from '../../../types/domain';
import {
  mapCategoryToPartnerTipo,
  PARTNER_CATEGORIES,
  PARTNER_TIPOS,
} from '../../../utils/partnerHelpers';
import { MediaAssetPicker } from '../MediaAssetPicker';

export interface PartnerFormModalProps {
  partner: Partial<Partner>;
  isExisting: boolean;
  sourceProposal?: PartnerProposal | null;
  role: UserRole;
  actorEmail?: string;
  canDelete: boolean;
  saving: boolean;
  onChange: (next: Partial<Partner>) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  onRequestDelete?: (partner: Partner) => void;
}

export const PartnerFormModal: React.FC<PartnerFormModalProps> = ({
  partner,
  isExisting,
  sourceProposal,
  role,
  actorEmail,
  canDelete,
  saving,
  onChange,
  onClose,
  onSubmit,
  onRequestDelete,
}) => {
  const uid = useId();
  const fid = (name: string) => `${uid}-${name}`;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [saving, onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={fid('title')}
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <form
        onSubmit={onSubmit}
        className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E293B] rounded-2xl max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl text-slate-900 dark:text-slate-100"
      >
        <div className="px-6 py-4 bg-[#070E1C] text-white flex items-center justify-between gap-4 border-b border-white/10 shrink-0">
          <div className="min-w-0">
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#E5C77B]">
              {sourceProposal
                ? `Conversão de Proposta B2B · ${sourceProposal.nome_empresa}`
                : isExisting
                  ? 'Edição de Parceiro Credenciado'
                  : 'Novo Parceiro na Rede D&M'}
            </p>
            <h2 id={fid('title')} className="text-lg font-bold text-white truncate mt-0.5">
              {isExisting ? partner.nome || 'Alterar Parceiro' : partner.nome || 'Cadastro de Parceiro'}
            </h2>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Fechar formulário de parceiro"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-xs">
          {sourceProposal && (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5 flex items-start gap-2.5">
              <Sparkles className="w-4 h-4 text-[#146B43] dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-0.5 text-emerald-950 dark:text-emerald-200">
                <p className="font-semibold">
                  Pré-preenchido a partir da candidatura de {sourceProposal.responsavel} ({sourceProposal.email})
                </p>
                <p className="text-[11px] opacity-90">
                  Ao salvar, o parceiro será criado na rede e a proposta será marcada automaticamente como Aprovada e vinculada.
                </p>
              </div>
            </div>
          )}

          {/* Seção 1: Identidade & Vitrine Pública */}
          <section className="space-y-3">
            <div className="border-b border-slate-200 dark:border-[#1E293B] pb-1.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                01. Identidade &amp; Vitrine Pública (/parceiros)
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor={fid('nome')} className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Nome / Razão Social *
                </label>
                <input
                  id={fid('nome')}
                  required
                  value={partner.nome || ''}
                  onChange={(e) => onChange({ ...partner, nome: e.target.value })}
                  placeholder="Ex.: Andes Relocation & Imóveis"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor={fid('categoria')} className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Categoria *
                </label>
                <select
                  id={fid('categoria')}
                  value={partner.categoria || 'Outro'}
                  onChange={(e) => {
                    const nextCat = e.target.value as PartnerCategory;
                    onChange({
                      ...partner,
                      categoria: nextCat,
                      tipoParceiro: mapCategoryToPartnerTipo(nextCat),
                    });
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-slate-900 dark:text-slate-100"
                >
                  {PARTNER_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor={fid('tipo')} className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Pilar / Macro-Categoria (Filtro)
                </label>
                <select
                  id={fid('tipo')}
                  value={partner.tipoParceiro || mapCategoryToPartnerTipo(partner.categoria || 'Outro')}
                  onChange={(e) => onChange({ ...partner, tipoParceiro: e.target.value as PartnerTipo })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-slate-900 dark:text-slate-100"
                >
                  {PARTNER_TIPOS.map((tipo) => (
                    <option key={tipo} value={tipo}>
                      {tipo}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor={fid('descricaoPublica')} className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Descrição Pública na Vitrine (visível aos clientes)
                </label>
                <textarea
                  id={fid('descricaoPublica')}
                  rows={2}
                  value={partner.descricaoPublica || ''}
                  onChange={(e) => onChange({ ...partner, descricaoPublica: e.target.value })}
                  placeholder="Explique de forma objetiva como o parceiro apoia brasileiros no Chile (nunca inclua comissões internas aqui)."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="sm:col-span-2">
                <MediaAssetPicker
                  label="Logo institucional ou imagem representativa"
                  value={partner.logoUrl || ''}
                  onChange={(nextUrl) => onChange({ ...partner, logoUrl: nextUrl })}
                  preset="logo"
                  role={role}
                  actorEmail={actorEmail}
                  compact
                  hint="PNG, JPG, WebP ou SVG (convertido automaticamente) ou URL pública."
                />
              </div>
            </div>
          </section>

          {/* Seção 2: Contato & Localização */}
          <section className="space-y-3">
            <div className="border-b border-slate-200 dark:border-[#1E293B] pb-1.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                02. Contato &amp; Atuação Geográfica
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor={fid('tipoPessoa')} className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Natureza Jurídica
                </label>
                <select
                  id={fid('tipoPessoa')}
                  value={partner.tipoPessoa || 'Pessoa Jurídica'}
                  onChange={(e) => onChange({ ...partner, tipoPessoa: e.target.value as Partner['tipoPessoa'] })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-slate-900 dark:text-slate-100"
                >
                  <option value="Pessoa Jurídica">Pessoa Jurídica</option>
                  <option value="Pessoa Física">Pessoa Física</option>
                </select>
              </div>

              <div>
                <label htmlFor={fid('pais')} className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  País de Atuação *
                </label>
                <select
                  id={fid('pais')}
                  value={partner.pais || 'Chile'}
                  onChange={(e) => onChange({ ...partner, pais: e.target.value as Partner['pais'] })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-slate-900 dark:text-slate-100"
                >
                  <option value="Brasil">Brasil</option>
                  <option value="Chile">Chile</option>
                  <option value="Ambos">Brasil &amp; Chile (Ambos)</option>
                </select>
              </div>

              <div>
                <label htmlFor={fid('cidadeRegiao')} className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Cidade / Comuna / Região
                </label>
                <input
                  id={fid('cidadeRegiao')}
                  value={partner.cidadeRegiao || ''}
                  onChange={(e) => onChange({ ...partner, cidadeRegiao: e.target.value })}
                  placeholder="Ex.: Providencia / Las Condes, Santiago"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor={fid('contato')} className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Pessoa Responsável
                </label>
                <input
                  id={fid('contato')}
                  value={partner.contato || ''}
                  onChange={(e) => onChange({ ...partner, contato: e.target.value })}
                  placeholder="Nome do ponto focal"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor={fid('whatsapp')} className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  WhatsApp Corporativo
                </label>
                <input
                  id={fid('whatsapp')}
                  value={partner.whatsapp || ''}
                  onChange={(e) => onChange({ ...partner, whatsapp: e.target.value })}
                  placeholder="+56 9 ... ou +55 ..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor={fid('email')} className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  E-mail Comercial
                </label>
                <input
                  id={fid('email')}
                  type="email"
                  value={partner.email || ''}
                  onChange={(e) => onChange({ ...partner, email: e.target.value })}
                  placeholder="contato@empresa.cl"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor={fid('siteInstagram')} className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Site Oficial ou Instagram
                </label>
                <input
                  id={fid('siteInstagram')}
                  value={partner.siteInstagram || ''}
                  onChange={(e) => onChange({ ...partner, siteInstagram: e.target.value })}
                  placeholder="https://... ou @perfil"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          </section>

          {/* Seção 3: Condições Comerciais Internas (Confidencial) */}
          <section className="space-y-3 rounded-xl border border-slate-200 dark:border-[#1E293B] bg-slate-50/70 dark:bg-[#0B1220] p-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-[#1E293B] pb-1.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C77B]" />
                03. Acordo Comercial &amp; Comissões (Confidencial)
              </h3>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Isolado da vitrine pública
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor={fid('moeda')} className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Moeda de Negociação
                </label>
                <select
                  id={fid('moeda')}
                  value={partner.moedaNegociacao || 'BRL'}
                  onChange={(e) => onChange({ ...partner, moedaNegociacao: e.target.value as Partner['moedaNegociacao'] })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0D1422] text-slate-900 dark:text-slate-100"
                >
                  <option value="BRL">BRL (Real)</option>
                  <option value="CLP">CLP (Peso Chileno)</option>
                  <option value="USD">USD (Dólar)</option>
                </select>
              </div>

              <div>
                <label htmlFor={fid('avaliacao')} className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Avaliação de Curadoria
                </label>
                <select
                  id={fid('avaliacao')}
                  value={Math.min(5, Math.max(1, Math.round(Number(partner.avaliacao || 5))))}
                  onChange={(e) => onChange({ ...partner, avaliacao: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0D1422] text-slate-900 dark:text-slate-100"
                >
                  <option value={5}>5.0 — Excelência</option>
                  <option value={4}>4.0 — Muito bom</option>
                  <option value={3}>3.0 — Regular</option>
                  <option value={2}>2.0 — Em observação</option>
                  <option value={1}>1.0 — Crítico</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor={fid('comissao')} className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Tabela de Valores e Repasse / Comissão Interna
                </label>
                <textarea
                  id={fid('comissao')}
                  rows={2}
                  value={partner.tabelaValoresComissao || ''}
                  onChange={(e) => onChange({ ...partner, tabelaValoresComissao: e.target.value })}
                  placeholder="Ex.: 15% sobre honorários líquidos após fechamento do contrato."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0D1422] text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor={fid('condicoes')} className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Condições Comerciais, Prazos e SLA
                </label>
                <textarea
                  id={fid('condicoes')}
                  rows={2}
                  value={partner.condicoesParceria || ''}
                  onChange={(e) => onChange({ ...partner, condicoesParceria: e.target.value })}
                  placeholder="Ex.: Primeira triagem em até 24h úteis para clientes indicados pela D&M."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0D1422] text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor={fid('observacoes')} className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Observações Internas &amp; Compliance
                </label>
                <textarea
                  id={fid('observacoes')}
                  rows={2}
                  value={partner.observacoes || ''}
                  onChange={(e) => onChange({ ...partner, observacoes: e.target.value })}
                  placeholder="Registro interno de verificação cadastral, histórico ou restrições."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0D1422] text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          </section>

          {/* Seção 4: Homologação & Visibilidade */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center pt-1">
            <div>
              <label htmlFor={fid('status')} className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Status de Homologação *
              </label>
              <select
                id={fid('status')}
                value={partner.statusHomologacao || 'Ativo/Indicado'}
                onChange={(e) => onChange({ ...partner, statusHomologacao: e.target.value as Partner['statusHomologacao'] })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-slate-900 dark:text-slate-100"
              >
                <option value="Ativo/Indicado">Ativo/Indicado</option>
                <option value="Em Análise">Em Análise</option>
                <option value="Não Indicado/Suspenso">Não Indicado/Suspenso</option>
              </select>
            </div>

            <div className="pt-4 sm:pt-5">
              <label
                htmlFor={fid('recomendado')}
                className="inline-flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <input
                  id={fid('recomendado')}
                  type="checkbox"
                  checked={Boolean(partner.recomendadoAosClientes)}
                  onChange={(e) => onChange({ ...partner, recomendadoAosClientes: e.target.checked })}
                  className="mt-0.5 rounded border-slate-300 dark:border-slate-600"
                />
                <span>
                  <strong className="font-semibold block">Recomendado aos clientes</strong>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Publica na vitrine (/parceiros) quando o status for Ativo/Indicado.
                  </span>
                </span>
              </label>
            </div>
          </section>
        </div>

        <div className="px-6 py-4 bg-slate-50 dark:bg-[#0A111E] border-t border-slate-200 dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div>
            {canDelete && isExisting && onRequestDelete && partner.id && (
              <button
                type="button"
                disabled={saving}
                onClick={() => onRequestDelete(partner as Partner)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-red-200 dark:border-red-900/70 text-xs font-semibold text-[#C82333] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Excluir Parceiro
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-[#152036]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-white disabled:opacity-50 whitespace-nowrap"
              style={{ backgroundColor: 'var(--color-primary)' }}
            >
              {saving
                ? 'Salvando...'
                : sourceProposal
                  ? 'Salvar Parceiro & Aprovar Proposta'
                  : 'Salvar Parceiro'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
