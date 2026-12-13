import React, { useEffect, useState } from 'react';
import { BookOpen, FileCheck2, Save, X } from 'lucide-react';
import type { DocCategory, LegalSource, VisaCategory, VisaRequirement } from '../../types/domain';

interface VisaCategoryEditorModalProps {
  visa: VisaCategory | null;
  isNew: boolean;
  legalSources: LegalSource[];
  saving: boolean;
  onSave: (visa: VisaCategory) => Promise<void>;
  onClose: () => void;
}

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#111C30] text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]/30';

export const VisaCategoryEditorModal: React.FC<VisaCategoryEditorModalProps> = ({
  visa,
  isNew,
  legalSources,
  saving,
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState<VisaCategory | null>(visa);
  const [normFilter, setNormFilter] = useState('');

  useEffect(() => {
    setDraft(visa);
    setNormFilter('');
  }, [visa]);

  useEffect(() => {
    if (!draft) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [draft, saving, onClose]);

  if (!draft) return null;

  const toggleNorm = (id: string) => {
    const current = draft.legalSourceIds || [];
    const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
    setDraft({ ...draft, legalSourceIds: next });
  };

  const filteredNorms = legalSources.filter((s) => {
    const q = normFilter.trim().toLowerCase();
    if (!q) return true;
    return `${s.titulo} ${s.numeroAno} ${s.pais} ${s.tipo}`.toLowerCase().includes(q);
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.codigo.trim() || !draft.nomePortugues.trim() || !draft.nomeEspanhol.trim()) return;
    await onSave({
      ...draft,
      codigo: draft.codigo.trim().toUpperCase(),
      nomePortugues: draft.nomePortugues.trim(),
      nomeEspanhol: draft.nomeEspanhol.trim(),
      descricao: (draft.descricao || '').trim(),
      publicoAlvo: (draft.publicoAlvo || '').trim(),
      fonteUrl: (draft.fonteUrl || '').trim(),
      vigenciaMeses: Number.isFinite(Number(draft.vigenciaMeses)) ? Math.max(0, Number(draft.vigenciaMeses)) : 24,
      mesesDefinitiva: Number.isFinite(Number(draft.mesesDefinitiva)) ? Math.max(0, Number(draft.mesesDefinitiva)) : 0,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isNew ? 'Nova Subcategoria SERMIG' : `Editar Subcategoria ${draft.nomePortugues}`}
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-[#1E2E47] pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-[#162238] flex items-center justify-center text-[var(--color-primary)] dark:text-sky-400">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {isNew ? 'Nova Subcategoria SERMIG' : `Editar Subcategoria — Cód. ${draft.codigo}`}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Defina enquadramento legal, vigência, elegibilidade no Chile e normas vinculadas.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal de subcategoria"
            className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1E2E47]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-6 gap-3 text-xs">
          <div className="sm:col-span-1">
            <label htmlFor="visa-codigo" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Código *
            </label>
            <input
              id="visa-codigo"
              required
              maxLength={20}
              value={draft.codigo}
              onChange={(e) => setDraft({ ...draft, codigo: e.target.value })}
              placeholder="15 / DEF"
              className={`${INPUT_CLASS} font-mono uppercase`}
            />
          </div>
          <div className="sm:col-span-5">
            <label htmlFor="visa-nome-pt" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Nome em Português *
            </label>
            <input
              id="visa-nome-pt"
              required
              maxLength={240}
              value={draft.nomePortugues}
              onChange={(e) => setDraft({ ...draft, nomePortugues: e.target.value })}
              placeholder="Ex.: Reciprocidade Internacional / Mercosul"
              className={INPUT_CLASS}
            />
          </div>

          <div className="sm:col-span-6">
            <label htmlFor="visa-nome-es" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Nome Oficial SERMIG (Espanhol) *
            </label>
            <input
              id="visa-nome-es"
              required
              maxLength={240}
              value={draft.nomeEspanhol}
              onChange={(e) => setDraft({ ...draft, nomeEspanhol: e.target.value })}
              placeholder="Ex.: Residencia Temporal por Reciprocidad Internacional"
              className={INPUT_CLASS}
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="visa-dentro" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Permite dentro do Chile
            </label>
            <select
              id="visa-dentro"
              value={draft.permiteDentroChile}
              onChange={(e) =>
                setDraft({ ...draft, permiteDentroChile: e.target.value as VisaCategory['permiteDentroChile'] })
              }
              className={INPUT_CLASS}
            >
              <option value="Não">Não (somente do exterior)</option>
              <option value="Sim">Sim (permite no Chile)</option>
              <option value="Condicional">Condicional (validar exceção)</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="visa-vigencia" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Vigência (meses)
            </label>
            <input
              id="visa-vigencia"
              type="number"
              min={0}
              max={120}
              value={draft.vigenciaMeses}
              onChange={(e) => setDraft({ ...draft, vigenciaMeses: Number(e.target.value) })}
              className={`${INPUT_CLASS} font-mono tabular-nums`}
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="visa-definitiva-meses" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Meses p/ Definitiva
            </label>
            <input
              id="visa-definitiva-meses"
              type="number"
              min={0}
              max={60}
              value={draft.mesesDefinitiva}
              onChange={(e) => setDraft({ ...draft, mesesDefinitiva: Number(e.target.value) })}
              className={`${INPUT_CLASS} font-mono tabular-nums`}
            />
          </div>

          <div className="sm:col-span-4">
            <label htmlFor="visa-url" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              URL Oficial SERMIG
            </label>
            <input
              id="visa-url"
              type="url"
              value={draft.fonteUrl}
              onChange={(e) => setDraft({ ...draft, fonteUrl: e.target.value })}
              placeholder="https://serviciomigraciones.cl/residencia-temporal/..."
              className={INPUT_CLASS}
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="visa-status" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Verificação SERMIG
            </label>
            <select
              id="visa-status"
              value={draft.statusVerificacao}
              onChange={(e) =>
                setDraft({ ...draft, statusVerificacao: e.target.value as VisaCategory['statusVerificacao'] })
              }
              className={INPUT_CLASS}
            >
              <option value="Verificado">Verificado</option>
              <option value="A verificar">A verificar</option>
            </select>
          </div>

          <div className="sm:col-span-6">
            <label htmlFor="visa-publico" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Público-Alvo
            </label>
            <input
              id="visa-publico"
              value={draft.publicoAlvo}
              onChange={(e) => setDraft({ ...draft, publicoAlvo: e.target.value })}
              placeholder="Quem pode utilizar esta subcategoria..."
              className={INPUT_CLASS}
            />
          </div>

          <div className="sm:col-span-6">
            <label htmlFor="visa-descricao" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Descrição Técnica &amp; Critérios de Elegibilidade
            </label>
            <textarea
              id="visa-descricao"
              rows={2}
              value={draft.descricao}
              onChange={(e) => setDraft({ ...draft, descricao: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>

          <div className="sm:col-span-6 flex flex-wrap items-center gap-5 pt-1 text-slate-700 dark:text-slate-200">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.permiteTrabalhar}
                onChange={(e) => setDraft({ ...draft, permiteTrabalhar: e.target.checked })}
                className="rounded border-slate-300 dark:border-slate-600"
              />
              Permite trabalhar
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.levaDefinitiva}
                onChange={(e) => setDraft({ ...draft, levaDefinitiva: e.target.checked })}
                className="rounded border-slate-300 dark:border-slate-600"
              />
              Elegível à Residência Definitiva
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.exigeRenda}
                onChange={(e) => setDraft({ ...draft, exigeRenda: e.target.checked })}
                className="rounded border-slate-300 dark:border-slate-600"
              />
              Exige comprovação de renda
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.brasileirosElegiveis}
                onChange={(e) => setDraft({ ...draft, brasileirosElegiveis: e.target.checked })}
                className="rounded border-slate-300 dark:border-slate-600"
              />
              Brasileiros elegíveis
            </label>
          </div>
        </div>

        <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-[#1E2E47]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
              Normas da Base Legal Vinculadas ({(draft.legalSourceIds || []).length})
            </p>
            <input
              type="search"
              value={normFilter}
              onChange={(e) => setNormFilter(e.target.value)}
              placeholder="Filtrar normas..."
              className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#111C30] text-xs text-slate-900 dark:text-slate-100 w-52"
            />
          </div>
          <div className="max-h-40 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 p-2 rounded-lg bg-slate-50 dark:bg-[#111C30] border border-slate-200 dark:border-[#1E2E47]">
            {filteredNorms.map((src) => {
              const checked = (draft.legalSourceIds || []).includes(src.id);
              return (
                <label
                  key={src.id}
                  className={`flex items-start gap-2 p-2 rounded-md text-[11px] cursor-pointer transition-colors ${
                    checked
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/40 text-slate-900 dark:text-slate-100'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-[#162238]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleNorm(src.id)}
                    className="mt-0.5 rounded border-slate-300 dark:border-slate-600 shrink-0"
                  />
                  <span className="min-w-0 leading-snug">
                    <strong className="font-semibold">{src.numeroAno || src.tipo}:</strong> {src.titulo}
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-200 dark:border-[#1E2E47]">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238] whitespace-nowrap shrink-0"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#1E7E34] hover:opacity-95 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Salvando...' : isNew ? 'Criar Subcategoria' : 'Salvar Alterações'}
          </button>
        </div>
      </form>
    </div>
  );
};

interface VisaRequirementEditorModalProps {
  requirement: VisaRequirement | null;
  visaLabel: string;
  isNew: boolean;
  saving: boolean;
  onSave: (req: VisaRequirement) => Promise<void>;
  onClose: () => void;
}

const DOC_CATEGORIES: DocCategory[] = [
  'Identidade',
  'Antecedentes',
  'Familiares',
  'Profissional/Financeiro',
  'Imigração Chile',
  'Acadêmico/Diplomas',
  'Apostilas',
  'Traduções',
  'Fotos',
  'Taxas',
  'Outros',
];

export const VisaRequirementEditorModal: React.FC<VisaRequirementEditorModalProps> = ({
  requirement,
  visaLabel,
  isNew,
  saving,
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState<VisaRequirement | null>(requirement);

  useEffect(() => {
    setDraft(requirement);
  }, [requirement]);

  useEffect(() => {
    if (!draft) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [draft, saving, onClose]);

  if (!draft) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.nomeDocumento.trim()) return;
    await onSave({
      ...draft,
      nomeDocumento: draft.nomeDocumento.trim(),
      categoriaDoc: DOC_CATEGORIES.includes(draft.categoriaDoc) ? draft.categoriaDoc : 'Outros',
      orgaoEmissor: (draft.orgaoEmissor || '').trim() || 'SERMIG / Órgão Oficial',
      descricao: (draft.descricao || '').trim(),
      comoObterInstrucoes: (draft.comoObterInstrucoes || '').trim(),
      comoObterUrl: (draft.comoObterUrl || '').trim(),
      peso: Math.min(5, Math.max(1, Number(draft.peso) || 3)),
      ordemPrioridadeEmissao: Math.min(30, Math.max(1, Number(draft.ordemPrioridadeEmissao) || 10)),
      validadeDias: Math.max(0, Number(draft.validadeDias) || 0),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isNew ? 'Adicionar Requisito Documental' : `Editar Requisito ${draft.nomeDocumento}`}
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-[#1E2E47] pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-[#162238] flex items-center justify-center text-[var(--color-primary)] dark:text-sky-400">
              <FileCheck2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {isNew ? 'Adicionar Requisito Documental' : 'Editar Requisito Documental'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">{visaLabel}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal de requisito"
            className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1E2E47]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-6 gap-3 text-xs">
          <div className="sm:col-span-6">
            <label htmlFor="req-nome" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Nome do Documento / Requisito *
            </label>
            <input
              id="req-nome"
              required
              maxLength={240}
              value={draft.nomeDocumento}
              onChange={(e) => setDraft({ ...draft, nomeDocumento: e.target.value })}
              placeholder="Ex.: Certificado de Antecedentes Criminais (PF) apostilado"
              className={INPUT_CLASS}
            />
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="req-categoria" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Categoria Documental
            </label>
            <select
              id="req-categoria"
              value={DOC_CATEGORIES.includes(draft.categoriaDoc) ? draft.categoriaDoc : 'Outros'}
              onChange={(e) => setDraft({ ...draft, categoriaDoc: e.target.value as DocCategory })}
              className={INPUT_CLASS}
            >
              {DOC_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="req-orgao" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Órgão Emissor
            </label>
            <input
              id="req-orgao"
              value={draft.orgaoEmissor}
              onChange={(e) => setDraft({ ...draft, orgaoEmissor: e.target.value })}
              placeholder="Ex.: Polícia Federal + Cartório CNJ"
              className={INPUT_CLASS}
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="req-peso" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Peso no Dossiê (1–5)
            </label>
            <input
              id="req-peso"
              type="number"
              min={1}
              max={5}
              value={draft.peso}
              onChange={(e) => setDraft({ ...draft, peso: Number(e.target.value) })}
              className={`${INPUT_CLASS} font-mono tabular-nums`}
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="req-prioridade" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Ordem de Emissão (1–30)
            </label>
            <input
              id="req-prioridade"
              type="number"
              min={1}
              max={30}
              value={draft.ordemPrioridadeEmissao}
              onChange={(e) => setDraft({ ...draft, ordemPrioridadeEmissao: Number(e.target.value) })}
              className={`${INPUT_CLASS} font-mono tabular-nums`}
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="req-validade" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Validade (dias · 0 = s/ prazo)
            </label>
            <input
              id="req-validade"
              type="number"
              min={0}
              max={3650}
              value={draft.validadeDias}
              onChange={(e) => setDraft({ ...draft, validadeDias: Number(e.target.value) })}
              className={`${INPUT_CLASS} font-mono tabular-nums`}
            />
          </div>

          <div className="sm:col-span-6">
            <label htmlFor="req-url" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Link Oficial (Como Obter)
            </label>
            <input
              id="req-url"
              type="url"
              value={draft.comoObterUrl}
              onChange={(e) => setDraft({ ...draft, comoObterUrl: e.target.value })}
              placeholder="https://www.gov.br/pf"
              className={INPUT_CLASS}
            />
          </div>

          <div className="sm:col-span-6">
            <label htmlFor="req-desc" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Descrição Técnica / Exigência SERMIG
            </label>
            <textarea
              id="req-desc"
              rows={2}
              value={draft.descricao}
              onChange={(e) => setDraft({ ...draft, descricao: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>

          <div className="sm:col-span-6">
            <label htmlFor="req-instrucoes" className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Instruções Práticas para o Cliente
            </label>
            <textarea
              id="req-instrucoes"
              rows={2}
              value={draft.comoObterInstrucoes}
              onChange={(e) => setDraft({ ...draft, comoObterInstrucoes: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>

          <div className="sm:col-span-6 flex flex-wrap items-center gap-5 pt-1 text-slate-700 dark:text-slate-200">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.obrigatorio}
                onChange={(e) => setDraft({ ...draft, obrigatorio: e.target.checked })}
                className="rounded border-slate-300 dark:border-slate-600"
              />
              Documento obrigatório
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.exigeApostila}
                onChange={(e) => setDraft({ ...draft, exigeApostila: e.target.checked })}
                className="rounded border-slate-300 dark:border-slate-600"
              />
              Exige Apostila da Haia (CNJ)
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.exigeTraducao}
                onChange={(e) => setDraft({ ...draft, exigeTraducao: e.target.checked })}
                className="rounded border-slate-300 dark:border-slate-600"
              />
              Exige Tradução Oficial
            </label>
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-200 dark:border-[#1E2E47]">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162238] whitespace-nowrap shrink-0"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#1E7E34] hover:opacity-95 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Salvando...' : isNew ? 'Adicionar Requisito' : 'Salvar Requisito'}
          </button>
        </div>
      </form>
    </div>
  );
};
