import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Pencil, Search } from 'lucide-react';
import type { DiagnosticAnswers, ExtraDocumentCategory } from '../../types/domain';
import {
  DOCUMENT_LEGALIZATION_CATALOG,
  EXTRA_DOCUMENT_CATEGORY_LABELS,
  evaluateDocumentLegalizationPlan,
  getSuggestedExtraDocumentIds,
} from '../../utils/documentLegalizationCatalog';
import { isMercosulEligibleNationality } from '../../utils/diagnosticEngine';
import { buildDiagnosticPreSubmitSummary } from '../../utils/diagnosticWorkflowHelpers';

const TIMELINE_OPTIONS: ReadonlyArray<{
  value: DiagnosticAnswers['prazoPretendido'];
  label: string;
}> = [
  { value: 'Imediato (até 30 dias)', label: 'Até 30 dias' },
  { value: '1 a 3 meses', label: '1 a 3 meses' },
  { value: '3 a 6 meses', label: '3 a 6 meses' },
  { value: 'Mais de 6 meses', label: '+6 meses' },
];

const EXTRA_CATEGORIES_ORDER: ExtraDocumentCategory[] = [
  'academicos',
  'profissionais',
  'civis_familiares',
  'financeiros_previdenciarios',
  'saude_transito_residencia',
];

function mapLegacyAlertStepTo4Step(step: number): number {
  if (step <= 1) return 1;
  if (step === 2 || step === 4) return 2;
  if (step === 3 || step === 5 || step === 6) return 3;
  return 4;
}

interface DynamicDocsOption {
  value: string;
  label: string;
  meta: string;
}

interface DiagnosticStepDocumentsAndPlanProps {
  answers: DiagnosticAnswers;
  dynamicDocs: {
    subcategoriaLabel: string;
    options: DynamicDocsOption[];
  };
  termoLgpdVersao: string;
  updateAnswers: (patch: Partial<DiagnosticAnswers>) => void;
  onJumpToStep: (stepNum: number) => void;
  onOpenLgpdModal: () => void;
}

export const DiagnosticStepDocumentsAndPlan: React.FC<DiagnosticStepDocumentsAndPlanProps> = ({
  answers,
  dynamicDocs,
  termoLgpdVersao,
  updateAnswers,
  onJumpToStep,
  onOpenLgpdModal,
}) => {
  const selectedExtraIds = answers.documentosComplementares || [];
  const [extraDocsOpen, setExtraDocsOpen] = useState<boolean>(
    selectedExtraIds.length > 0 || Boolean(answers.outrosDocumentosDescricao?.trim()),
  );
  const [extraDocCategoryFilter, setExtraDocCategoryFilter] = useState<'todas' | ExtraDocumentCategory>('todas');
  const [extraDocSearch, setExtraDocSearch] = useState('');
  const [extraDocFeedback, setExtraDocFeedback] = useState<string | null>(null);

  const isMercosulLive = isMercosulEligibleNationality(answers);
  const liveLegalPlan = evaluateDocumentLegalizationPlan({
    selectedDocIds: selectedExtraIds,
    customDocumentsText: answers.outrosDocumentosDescricao || '',
    isMercosulRoute: isMercosulLive,
    answers,
  });
  const preSubmitSummary = buildDiagnosticPreSubmitSummary(answers);
  const normalizedQuery = extraDocSearch.trim().toLowerCase();
  const visibleCategories = EXTRA_CATEGORIES_ORDER.filter(
    (catKey) => extraDocCategoryFilter === 'todas' || extraDocCategoryFilter === catKey,
  );

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold text-[#0B1628] dark:text-white">
          4. Documentos e geração do seu plano
        </h2>
        <p className="text-xs text-[#64748B] dark:text-slate-400">
          Marque o que você já tem pronto para calcularmos a ordem ideal de emissão e liberar seu Plano Migratório.
        </p>
      </div>

      {/* Prazo pretendido (4 botões segmentados) */}
      <div className="space-y-2">
        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
          Quando pretende iniciar o protocolo?
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {TIMELINE_OPTIONS.map((opt) => {
            const active = answers.prazoPretendido === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => updateAnswers({ prazoPretendido: opt.value })}
                className={`px-3 py-2.5 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#0B1628] dark:bg-[#3B82F6] text-white border-[#0B1628] dark:border-[#3B82F6]'
                    : 'bg-white dark:bg-[#0B1220] text-slate-700 dark:text-slate-200 border-[#D1D5DB] dark:border-[#24324A] hover:border-[#0F3D91] dark:hover:border-[#60A5FA]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Checklist SERMIG dinâmico */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-xs font-semibold text-[#0B1628] dark:text-white">
            Documentos que você já tem em mãos ({dynamicDocs.subcategoriaLabel})
          </p>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {answers.documentosJaPossui.length}/{dynamicDocs.options.length} marcados
          </span>
        </div>
        <div className="divide-y divide-[#E5E7EB] dark:divide-[#1E293B] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl bg-[#F7F8FA]/60 dark:bg-[#0B1220]">
          {dynamicDocs.options.map((docOpt) => {
            const checked = answers.documentosJaPossui.includes(docOpt.value);
            return (
              <label
                key={docOpt.value}
                className="flex items-start gap-3 p-3 text-sm text-[#0B1628] dark:text-slate-100 cursor-pointer hover:bg-white dark:hover:bg-[#111A2C] transition-colors"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => {
                    const next = checked
                      ? answers.documentosJaPossui.filter((d) => d !== docOpt.value)
                      : [...answers.documentosJaPossui, docOpt.value];
                    updateAnswers({ documentosJaPossui: next });
                  }}
                  className="mt-1 rounded border-slate-300 dark:border-slate-600"
                />
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-[#0B1628] dark:text-white">{docOpt.label}</span>
                  <span className="block text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5">{docOpt.meta}</span>
                </span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Documentos Extras (Recolhível por padrão — zero poluição visual) */}
      <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA]/80 dark:bg-[#0B1220] overflow-hidden">
        <div className="p-3.5 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            data-testid="diag-toggle-extra-docs-btn"
            onClick={() => setExtraDocsOpen((v) => !v)}
            className="flex items-center gap-2 text-left min-w-0 flex-1"
          >
            {extraDocsOpen ? (
              <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
            )}
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#0B1628] dark:text-white">
                Vai levar diplomas, CNH, certificados ou outros documentos para validar? (opcional)
              </p>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                {liveLegalPlan.totalDocumentos > 0
                  ? `${liveLegalPlan.totalDocumentos} selecionado(s) · ${liveLegalPlan.totalApostilaObrigatoria} apostila(s) · ${liveLegalPlan.totalTraducaoObrigatoria} tradução(ões)`
                  : 'Clique para verificar Apostila de Haia e Tradução Oficial de documentos extras.'}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              const suggested = getSuggestedExtraDocumentIds(answers);
              const merged = Array.from(new Set([...selectedExtraIds, ...suggested]));
              const addedCount = merged.length - selectedExtraIds.length;
              updateAnswers({ documentosComplementares: merged });
              setExtraDocsOpen(true);
              setExtraDocFeedback(
                addedCount > 0
                  ? `${addedCount} documento(s) sugerido(s) para o seu perfil.`
                  : 'Os documentos sugeridos para o seu perfil já estão selecionados.',
              );
            }}
            className="px-2.5 py-1.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-[11px] font-semibold text-[#0B1628] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#192842] whitespace-nowrap shrink-0"
          >
            Sugerir para meu perfil
          </button>
        </div>

        {extraDocsOpen && (
          <div className="px-3.5 pb-4 pt-2 border-t border-[#E5E7EB] dark:border-[#1E293B] space-y-3">
            {extraDocFeedback && (
              <p className="text-[11px] font-medium text-[#0F3D91] dark:text-[#60A5FA]">{extraDocFeedback}</p>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setExtraDocCategoryFilter('todas')}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold whitespace-nowrap ${
                    extraDocCategoryFilter === 'todas'
                      ? 'border-[#0B1628] dark:border-[#60A5FA] bg-[#0B1628] dark:bg-[#173557] text-white'
                      : 'border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#0D1422] text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Todas
                </button>
                {EXTRA_CATEGORIES_ORDER.map((catKey) => {
                  const catItems = DOCUMENT_LEGALIZATION_CATALOG.filter((d) => d.categoria === catKey);
                  const selectedInCat = catItems.filter((d) => selectedExtraIds.includes(d.id)).length;
                  const isActive = extraDocCategoryFilter === catKey;
                  return (
                    <button
                      key={catKey}
                      type="button"
                      onClick={() => setExtraDocCategoryFilter(catKey)}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium whitespace-nowrap tabular-nums ${
                        isActive
                          ? 'border-[#0B1628] dark:border-[#60A5FA] bg-[#0B1628] dark:bg-[#173557] text-white font-semibold'
                          : 'border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#0D1422] text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {EXTRA_DOCUMENT_CATEGORY_LABELS[catKey].split(' & ')[0]}
                      {selectedInCat > 0 ? ` · ${selectedInCat}` : ''}
                    </button>
                  );
                })}
              </div>
              <div className="relative sm:w-48 shrink-0">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={extraDocSearch}
                  onChange={(e) => setExtraDocSearch(e.target.value)}
                  placeholder="Buscar diploma, CNH..."
                  aria-label="Buscar documento extra"
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#0D1422] text-xs text-[#0B1628] dark:text-white"
                />
              </div>
            </div>

            <div className="space-y-3 max-h-[260px] overflow-y-auto pr-1">
              {visibleCategories.map((catKey) => {
                const docsInCat = DOCUMENT_LEGALIZATION_CATALOG.filter((d) => {
                  if (d.categoria !== catKey) return false;
                  if (!normalizedQuery) return true;
                  return (
                    d.nomeCurto.toLowerCase().includes(normalizedQuery) ||
                    d.nome.toLowerCase().includes(normalizedQuery) ||
                    d.orgaoEmissor.toLowerCase().includes(normalizedQuery)
                  );
                });
                if (docsInCat.length === 0) return null;
                return (
                  <div key={catKey} className="space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {EXTRA_DOCUMENT_CATEGORY_LABELS[catKey]}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {docsInCat.map((item) => {
                        const isChecked = selectedExtraIds.includes(item.id);
                        return (
                          <label
                            key={item.id}
                            className={`flex items-start gap-2.5 p-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                              isChecked
                                ? 'border-[#0B1628] dark:border-[#60A5FA] bg-white dark:bg-[#111C30]'
                                : 'border-[#E5E7EB] dark:border-[#1E293B] bg-white/70 dark:bg-[#0D1422]'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => {
                                const next = isChecked
                                  ? selectedExtraIds.filter((id) => id !== item.id)
                                  : [...selectedExtraIds, item.id];
                                updateAnswers({ documentosComplementares: next });
                                setExtraDocFeedback(null);
                              }}
                              className="mt-0.5 rounded border-slate-300 dark:border-slate-600"
                            />
                            <span className="min-w-0">
                              <span className="block font-medium text-[#0B1628] dark:text-slate-100">
                                {item.nomeCurto}
                              </span>
                              <span className="block text-[10px] text-[#64748B] dark:text-slate-400">
                                {item.orgaoEmissor} · {item.validadeResumo}
                              </span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <input
              id="diag-outros-docs"
              type="text"
              value={answers.outrosDocumentosDescricao || ''}
              onChange={(e) => updateAnswers({ outrosDocumentosDescricao: e.target.value })}
              placeholder="Outro documento específico? Separe por vírgula (ex.: Diploma Mestrado, Certidão Divórcio)"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs text-slate-900 dark:text-slate-100"
            />

            {liveLegalPlan.totalDocumentos > 0 && (
              <div className="rounded-lg border border-[#DDD6C7] dark:border-[#24324A] bg-white dark:bg-[#0D1422] p-3 space-y-1.5 text-xs">
                <p className="font-semibold text-[#0B1628] dark:text-white tabular-nums">
                  Resumo legalização: {liveLegalPlan.totalApostilaObrigatoria} apostila(s) · {liveLegalPlan.totalTraducaoObrigatoria} tradução(ões) obrigatória(s)
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  {liveLegalPlan.resumoLegalTraducao}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Resumo compacto pré-envio */}
      <div
        data-testid="diag-presubmit-summary"
        className="p-3.5 rounded-xl border border-[#CBD5E1] dark:border-[#24324A] bg-white dark:bg-[#0D1422] space-y-2"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold text-[#0B1628] dark:text-white">Resumo do seu perfil</p>
          <div className="flex items-center gap-2 text-[11px]">
            <button
              type="button"
              onClick={() => onJumpToStep(2)}
              className="inline-flex items-center gap-1 font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline"
            >
              <Pencil className="w-3 h-3" />
              Situação/Objetivo
            </button>
            <span className="text-slate-300 dark:text-slate-600">·</span>
            <button
              type="button"
              onClick={() => onJumpToStep(3)}
              className="inline-flex items-center gap-1 font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline"
            >
              <Pencil className="w-3 h-3" />
              Família/Histórico
            </button>
          </div>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
          <strong className="text-[#0B1628] dark:text-white">{preSubmitSummary.localizacaoLabel}</strong>
          {' · '}
          <strong className="text-[#0B1628] dark:text-white">{preSubmitSummary.objetivoLabel}</strong>
          {' · '}
          {preSubmitSummary.dependentsCount > 0
            ? `${preSubmitSummary.dependentsCount} dependente(s)${preSubmitSummary.minorsCount > 0 ? ` (${preSubmitSummary.minorsCount} menor)` : ''}`
            : 'Individual'}
        </p>

        {preSubmitSummary.alertas.length > 0 && (
          <div className="space-y-1.5 pt-1.5 border-t border-slate-100 dark:border-[#1E293B]">
            {preSubmitSummary.alertas.map((al, i) => {
              const targetStep = mapLegacyAlertStepTo4Step(al.step);
              return (
                <div
                  key={i}
                  className={`flex items-start justify-between gap-2 text-[11px] rounded-lg px-2.5 py-1.5 ${
                    al.tone === 'warning'
                      ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200'
                      : 'bg-slate-50 dark:bg-[#111C30] text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span>{al.message}</span>
                  {targetStep !== 4 && (
                    <button
                      type="button"
                      onClick={() => onJumpToStep(targetStep)}
                      className="font-semibold underline whitespace-nowrap shrink-0"
                    >
                      Revisar
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Aceite LGPD */}
      <label className="flex items-start gap-2.5 p-3.5 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] text-xs text-[#475569] dark:text-slate-300 cursor-pointer">
        <input
          id="diag-lgpd-checkbox"
          type="checkbox"
          checked={answers.lgpdAceito}
          onChange={(e) => updateAnswers({ lgpdAceito: e.target.checked })}
          className="mt-0.5 rounded border-slate-300 dark:border-slate-600"
        />
        <span>
          Concordo com o tratamento dos meus dados exclusivamente para pré-análise migratória e contato da consultoria, nos termos da{' '}
          <strong className="text-[#0B1628] dark:text-white">LGPD (Lei nº 13.709/2018)</strong> e do{' '}
          <button
            type="button"
            onClick={onOpenLgpdModal}
            className="font-semibold underline text-[#0F3D91] dark:text-[#60A5FA]"
          >
            Termo LGPD (v{termoLgpdVersao})
          </button>
          . *
        </span>
      </label>
    </div>
  );
};
