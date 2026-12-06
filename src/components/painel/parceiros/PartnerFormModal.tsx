import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type {
  Partner,
  PartnerCategory,
  PartnerProposal,
  PartnerTipo,
  UserRole,
} from '../../../types/domain';
import {
  mapCategoryToPartnerTipo,
  PARTNER_CATEGORIES,
  PARTNER_TIPOS,
} from '../../../utils/partnerHelpers';
import {
  evaluatePartnerCompleteness,
  findPotentialDuplicatePartners,
  validatePartnerFormDraft,
} from '../../../utils/partnerAdminMetrics';
import { PRESET_VALIDATION_SEALS } from '../../../utils/trustedPartnersShowcase';
import { MediaAssetPicker } from '../MediaAssetPicker';
import { PartnerAvatar } from './PartnerAvatar';
import { PartnerVitrinePreview } from './PartnerVitrinePreview';

export type PartnerFormSectionId = 'identidade' | 'contato' | 'comercial' | 'midia';

export interface PartnerFormModalProps {
  partner: Partial<Partner>;
  existingPartners: Partner[];
  isExisting: boolean;
  initialSection?: PartnerFormSectionId;
  sourceProposal?: PartnerProposal | null;
  role: UserRole;
  actorEmail?: string;
  canDelete: boolean;
  saving: boolean;
  onChange: (next: Partial<Partner>) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  onRequestDelete?: (partner: Partner) => void;
  onInspectExisting?: (partner: Partner) => void;
}

type FormSectionId = PartnerFormSectionId;

const FORM_SECTIONS: Array<{ id: FormSectionId; label: string }> = [
  { id: 'identidade', label: '1. Identidade & Vitrine' },
  { id: 'contato', label: '2. Contato & Região' },
  { id: 'comercial', label: '3. Comercial & Compliance' },
  { id: 'midia', label: '4. Mídia, Selos & Publicação' },
];

const MAX_SEALS = 6;

export const PartnerFormModal: React.FC<PartnerFormModalProps> = ({
  partner,
  existingPartners,
  isExisting,
  initialSection = 'identidade',
  sourceProposal,
  role,
  actorEmail,
  canDelete,
  saving,
  onChange,
  onClose,
  onSubmit,
  onRequestDelete,
  onInspectExisting,
}) => {
  const [section, setSection] = useState<FormSectionId>(initialSection);
  const [customSeal, setCustomSeal] = useState('');
  const [submitAttempted, setSubmitAttempted] = useState(false);

  useEffect(() => {
    setSection(initialSection);
  }, [partner.id, initialSection]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose, saving]);

  const completeness = useMemo(
    () =>
      evaluatePartnerCompleteness({
        id: partner.id || 'draft',
        nome: partner.nome || '',
        tipoPessoa: partner.tipoPessoa || 'Pessoa Jurídica',
        categoria: (partner.categoria || 'Outro') as PartnerCategory,
        pais: (partner.pais || 'Chile') as Partner['pais'],
        cidadeRegiao: partner.cidadeRegiao || '',
        contato: partner.contato || '',
        whatsapp: partner.whatsapp || '',
        email: partner.email || '',
        siteInstagram: partner.siteInstagram || '',
        logoUrl: partner.logoUrl || '',
        fotoProfissionalUrl: partner.fotoProfissionalUrl || '',
        selosValidacao: Array.isArray(partner.selosValidacao) ? partner.selosValidacao : [],
        moedaNegociacao: partner.moedaNegociacao || 'BRL',
        tabelaValoresComissao: partner.tabelaValoresComissao || '',
        condicoesParceria: partner.condicoesParceria || '',
        descricaoPublica: partner.descricaoPublica || '',
        recomendadoAosClientes: Boolean(partner.recomendadoAosClientes),
        avaliacao: Number(partner.avaliacao || 5),
        statusHomologacao: partner.statusHomologacao || 'Ativo/Indicado',
        observacoes: partner.observacoes || '',
      }),
    [partner],
  );

  const duplicateMatches = useMemo(
    () => findPotentialDuplicatePartners(existingPartners, partner),
    [existingPartners, partner],
  );

  const validation = useMemo(() => validatePartnerFormDraft(partner), [partner]);

  const currentSeals = Array.isArray(partner.selosValidacao) ? partner.selosValidacao : [];

  const toggleSeal = (seal: string) => {
    if (currentSeals.includes(seal)) {
      onChange({ ...partner, selosValidacao: currentSeals.filter((s) => s !== seal) });
      return;
    }
    if (currentSeals.length >= MAX_SEALS) return;
    onChange({ ...partner, selosValidacao: [...currentSeals, seal] });
  };

  const addCustomSeal = () => {
    const clean = customSeal.trim().slice(0, 80);
    if (clean.length < 2 || currentSeals.length >= MAX_SEALS) return;
    if (!currentSeals.includes(clean)) {
      onChange({ ...partner, selosValidacao: [...currentSeals, clean] });
    }
    setCustomSeal('');
  };

  const currentIdx = FORM_SECTIONS.findIndex((s) => s.id === section);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitAttempted(true);
    if (!validation.valid) {
      if ((partner.nome || '').trim().length < 2) {
        setSection('identidade');
      } else {
        setSection('contato');
      }
      return;
    }
    onSubmit(e);
  };

  const inputClass =
    'w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#0F3D91] dark:focus:border-[#60A5FA]';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isExisting ? `Editar parceiro ${partner.nome}` : 'Novo parceiro comercial'}
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <form
        onSubmit={handleFormSubmit}
        noValidate
        className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E293B] rounded-2xl max-w-3xl w-full max-h-[92vh] overflow-hidden flex flex-col shadow-2xl"
      >
        {/* Header */}
        <div className="px-6 py-4 bg-[#070E1C] text-white flex items-center justify-between gap-4 border-b border-white/10 shrink-0">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#E5C77B]">
              {sourceProposal
                ? `Convertendo proposta B2B de ${sourceProposal.responsavel}`
                : isExisting
                  ? 'Edição de Ficha do Parceiro'
                  : 'Novo Parceiro na Rede D&M'}
            </p>
            <h2 className="text-base font-bold text-white truncate mt-0.5">
              {partner.nome?.trim() || 'Cadastro de Parceiro Comercial'}
            </h2>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs font-semibold tabular-nums text-slate-200">
              Ficha {completeness.scorePct}%
            </span>
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              aria-label="Fechar formulário"
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navegação de Etapas */}
        <div className="px-6 border-b border-slate-200 dark:border-[#1E293B] bg-slate-50/70 dark:bg-[#0A111E] flex items-center gap-1 overflow-x-auto shrink-0">
          {FORM_SECTIONS.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`px-3 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors ${
                  active
                    ? 'border-[#0F3D91] dark:border-[#60A5FA] text-[#0F3D91] dark:text-[#60A5FA]'
                    : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Alertas de Validação e Duplicidade */}
        <div className="px-6 pt-3 space-y-2 shrink-0 empty:hidden">
          {submitAttempted && validation.errors.length > 0 && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/70 text-xs text-[#C82333] dark:text-red-300 space-y-1">
              {validation.errors.map((err) => (
                <p key={err}>{err}</p>
              ))}
            </div>
          )}

          {duplicateMatches.length > 0 && (
            <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Possível duplicidade detectada na rede</p>
                  <p className="text-[11px] opacity-90">
                    {duplicateMatches
                      .map((m) => `${m.partner.nome} (${m.reasons.join(', ')})`)
                      .join(' · ')}
                  </p>
                </div>
              </div>
              {onInspectExisting && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onInspectExisting(duplicateMatches[0].partner);
                  }}
                  className="text-xs font-semibold underline underline-offset-2 shrink-0"
                >
                  Ver existente
                </button>
              )}
            </div>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {section === 'identidade' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Nome da empresa ou profissional *
                  </label>
                  <input
                    type="text"
                    required
                    value={partner.nome || ''}
                    onChange={(e) => onChange({ ...partner, nome: e.target.value })}
                    placeholder="Ex.: Andes Imóveis Santiago"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Categoria do Serviço
                  </label>
                  <select
                    value={partner.categoria || 'Outro'}
                    onChange={(e) => {
                      const nextCat = e.target.value as PartnerCategory;
                      onChange({
                        ...partner,
                        categoria: nextCat,
                        tipoParceiro: mapCategoryToPartnerTipo(nextCat),
                      });
                    }}
                    className={inputClass}
                  >
                    {PARTNER_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Tipo de Parceiro (Pilar)
                  </label>
                  <select
                    value={partner.tipoParceiro || mapCategoryToPartnerTipo(partner.categoria || 'Outro')}
                    onChange={(e) => onChange({ ...partner, tipoParceiro: e.target.value as PartnerTipo })}
                    className={inputClass}
                  >
                    {PARTNER_TIPOS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Natureza Jurídica
                  </label>
                  <select
                    value={partner.tipoPessoa || 'Pessoa Jurídica'}
                    onChange={(e) =>
                      onChange({
                        ...partner,
                        tipoPessoa: e.target.value as Partner['tipoPessoa'],
                      })
                    }
                    className={inputClass}
                  >
                    <option value="Pessoa Jurídica">Pessoa Jurídica</option>
                    <option value="Pessoa Física">Pessoa Física</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Avaliação Interna (1 a 5)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    step={0.1}
                    value={partner.avaliacao ?? 5}
                    onChange={(e) =>
                      onChange({ ...partner, avaliacao: Number(e.target.value) || 5 })
                    }
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Descrição Pública (exibida na vitrine /parceiros)
                  </label>
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    {(partner.descricaoPublica || '').length}/1000
                  </span>
                </div>
                <textarea
                  rows={4}
                  maxLength={1000}
                  value={partner.descricaoPublica || ''}
                  onChange={(e) => onChange({ ...partner, descricaoPublica: e.target.value })}
                  placeholder="Descreva os serviços independentes prestados aos clientes indicados pela D&M Integra Chile..."
                  className={inputClass}
                />
              </div>
            </div>
          )}

          {section === 'contato' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  País de Atuação
                </label>
                <select
                  value={partner.pais || 'Chile'}
                  onChange={(e) =>
                    onChange({ ...partner, pais: e.target.value as Partner['pais'] })
                  }
                  className={inputClass}
                >
                  <option value="Chile">Chile</option>
                  <option value="Brasil">Brasil</option>
                  <option value="Ambos">Brasil &amp; Chile (Binacional)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Cidade / Região
                </label>
                <input
                  type="text"
                  value={partner.cidadeRegiao || ''}
                  onChange={(e) => onChange({ ...partner, cidadeRegiao: e.target.value })}
                  placeholder="Ex.: Providencia / Las Condes, Santiago"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Pessoa de Contato / Responsável
                </label>
                <input
                  type="text"
                  value={partner.contato || ''}
                  onChange={(e) => onChange({ ...partner, contato: e.target.value })}
                  placeholder="Nome do responsável"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  WhatsApp (com DDI)
                </label>
                <input
                  type="text"
                  value={partner.whatsapp || ''}
                  onChange={(e) => onChange({ ...partner, whatsapp: e.target.value })}
                  placeholder="+56 9 0000 0000 ou +55 11 90000-0000"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  E-mail Comercial
                </label>
                <input
                  type="email"
                  value={partner.email || ''}
                  onChange={(e) => onChange({ ...partner, email: e.target.value })}
                  placeholder="contato@empresa.cl"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Site ou Instagram
                </label>
                <input
                  type="text"
                  value={partner.siteInstagram || ''}
                  onChange={(e) => onChange({ ...partner, siteInstagram: e.target.value })}
                  placeholder="https://... ou @perfil"
                  className={inputClass}
                />
              </div>
            </div>
          )}

          {section === 'comercial' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Moeda de Negociação
                  </label>
                  <select
                    value={partner.moedaNegociacao || 'BRL'}
                    onChange={(e) =>
                      onChange({
                        ...partner,
                        moedaNegociacao: e.target.value as Partner['moedaNegociacao'],
                      })
                    }
                    className={inputClass}
                  >
                    <option value="CLP">CLP (Peso Chileno)</option>
                    <option value="BRL">BRL (Real Brasileiro)</option>
                    <option value="USD">USD (Dólar Americano)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Status de Homologação
                  </label>
                  <select
                    value={partner.statusHomologacao || 'Ativo/Indicado'}
                    onChange={(e) =>
                      onChange({
                        ...partner,
                        statusHomologacao: e.target.value as Partner['statusHomologacao'],
                      })
                    }
                    className={inputClass}
                  >
                    <option value="Ativo/Indicado">Ativo/Indicado</option>
                    <option value="Em Análise">Em Análise</option>
                    <option value="Não Indicado/Suspenso">Não Indicado/Suspenso</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Tabela de Valores / Comissão Interna (nunca exibida na vitrine pública)
                </label>
                <textarea
                  rows={2}
                  maxLength={2000}
                  value={partner.tabelaValoresComissao || ''}
                  onChange={(e) => onChange({ ...partner, tabelaValoresComissao: e.target.value })}
                  placeholder="Ex.: 10% sobre honorários ou indicação recíproca sem comissão"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Condições de Parceria &amp; Benefício ao Cliente
                </label>
                <textarea
                  rows={2}
                  maxLength={2000}
                  value={partner.condicoesParceria || ''}
                  onChange={(e) => onChange({ ...partner, condicoesParceria: e.target.value })}
                  placeholder="Ex.: Primeira consulta com condição diferenciada; contratação direta."
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Observações Internas de Compliance
                </label>
                <textarea
                  rows={3}
                  maxLength={3000}
                  value={partner.observacoes || ''}
                  onChange={(e) => onChange({ ...partner, observacoes: e.target.value })}
                  placeholder="Notas de verificação, referências, histórico de atendimento..."
                  className={inputClass}
                />
              </div>
            </div>
          )}

          {section === 'midia' && (
            <div className="space-y-5">
              {/* Publicação na Vitrine */}
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#1E293B]">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(partner.recomendadoAosClientes)}
                    onChange={(e) =>
                      onChange({ ...partner, recomendadoAosClientes: e.target.checked })
                    }
                    className="mt-0.5 rounded border-slate-300 dark:border-slate-600"
                  />
                  <div>
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      Exibir na Vitrine Pública (/parceiros)
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Só fica visível publicamente quando marcado e com status "Ativo/Indicado".
                    </p>
                  </div>
                </label>

                <PartnerAvatar
                  name={partner.nome || 'Parceiro'}
                  fotoProfissionalUrl={partner.fotoProfissionalUrl}
                  logoUrl={partner.logoUrl}
                  size="lg"
                />
              </div>

              {validation.publishWarnings.length > 0 && (
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-200 space-y-1">
                  <p className="font-semibold">Recomendações antes de publicar na vitrine:</p>
                  {validation.publishWarnings.map((w) => (
                    <p key={w} className="text-[11px]">
                      • {w}
                    </p>
                  ))}
                </div>
              )}

              <PartnerVitrinePreview partner={partner} />

              {/* Foto Profissional & Logo */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <MediaAssetPicker
                  label="Foto Profissional (destaque no card)"
                  value={partner.fotoProfissionalUrl || ''}
                  onChange={(val) => onChange({ ...partner, fotoProfissionalUrl: val })}
                  preset="equipe"
                  role={role}
                  actorEmail={actorEmail}
                  compact
                />
                <MediaAssetPicker
                  label="Logo da Empresa (opcional)"
                  value={partner.logoUrl || ''}
                  onChange={(val) => onChange({ ...partner, logoUrl: val })}
                  preset="logo"
                  role={role}
                  actorEmail={actorEmail}
                  compact
                />
              </div>

              {/* Selos de Validação */}
              <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-[#1E293B]">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    Selos de Validação ({currentSeals.length}/{MAX_SEALS})
                  </p>
                </div>

                {currentSeals.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {currentSeals.map((seal) => (
                      <span
                        key={seal}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#C9A86A]/60 bg-slate-50 dark:bg-[#111C30] text-xs font-semibold text-slate-800 dark:text-[#E5C77B]"
                      >
                        <BadgeCheck className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C77B]" />
                        {seal}
                        <button
                          type="button"
                          onClick={() => toggleSeal(seal)}
                          aria-label={`Remover selo ${seal}`}
                          className="text-slate-400 hover:text-red-500 ml-0.5"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={customSeal}
                    onChange={(e) => setCustomSeal(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addCustomSeal();
                      }
                    }}
                    maxLength={80}
                    placeholder="Adicionar selo personalizado..."
                    className={inputClass}
                  />
                  <button
                    type="button"
                    onClick={addCustomSeal}
                    disabled={!customSeal.trim() || currentSeals.length >= MAX_SEALS}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#070E1C] dark:bg-[#0F3D91] text-white text-xs font-semibold disabled:opacity-40 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Adicionar
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {PRESET_VALIDATION_SEALS.map((preset) => {
                    const active = currentSeals.includes(preset);
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => toggleSeal(preset)}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-medium transition-colors ${
                          active
                            ? 'border-[#0F3D91] dark:border-[#60A5FA] bg-[#0F3D91]/10 dark:bg-[#0F3D91]/30 text-[#0F3D91] dark:text-[#93C5FD]'
                            : 'border-slate-200 dark:border-[#24324A] text-slate-600 dark:text-slate-300 hover:border-slate-400'
                        }`}
                      >
                        {active && <Check className="w-3 h-3" />}
                        {preset}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-[#0A111E] border-t border-slate-200 dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            {isExisting && canDelete && onRequestDelete && partner.id && (
              <button
                type="button"
                disabled={saving}
                onClick={() => onRequestDelete(partner as Partner)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-red-200 dark:border-red-900/60 text-xs font-semibold text-[#C82333] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Excluir
              </button>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-[#16233B]"
            >
              Cancelar
            </button>
          </div>

          <div className="flex items-center gap-2">
            {currentIdx > 0 && (
              <button
                type="button"
                onClick={() => setSection(FORM_SECTIONS[currentIdx - 1].id)}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-[#16233B]"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Anterior
              </button>
            )}
            {currentIdx < FORM_SECTIONS.length - 1 && (
              <button
                type="button"
                onClick={() => setSection(FORM_SECTIONS[currentIdx + 1].id)}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#24324A] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-[#16233B]"
              >
                Próximo
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F3D91] hover:bg-[#0c3174] text-white text-xs font-semibold disabled:opacity-50"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {saving
                ? 'Salvando...'
                : sourceProposal
                  ? 'Converter e Salvar'
                  : isExisting
                    ? 'Salvar Alterações'
                    : 'Cadastrar Parceiro'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
