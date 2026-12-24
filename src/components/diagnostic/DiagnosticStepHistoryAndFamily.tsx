import React, { useEffect, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Lock, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { SafeDateInput } from '../shared/SafeDateInput';
import { useLanguage } from '../../contexts/LanguageContext';
import type { DiagnosticAnswers, DiagnosticFamilyMemberInput, RiskFieldKey } from '../../types/domain';
import {
  buildDependentDocumentPlan,
  calculateDependentAge,
  isChildRelationship,
} from '../../utils/dependentDocumentRules';
import { isMercosulEligibleNationality } from '../../utils/diagnosticEngine';
import {
  addDependentMember,
  removeFamilyMemberSafe,
  syncFamilyMembersOnCountChange,
  syncFamilyMembersOnToggle,
} from '../../utils/diagnosticWorkflowHelpers';
import { getDiagnosticStepsCopy } from '../../utils/diagnosticoStepsI18n';

const SENSITIVE_RISK_KEYS: ReadonlyArray<RiskFieldKey> = [
  'overstay',
  'ordenAbandono',
  'rejeicaoAnterior',
  'antecedentesCriminais',
  'ingressoPassoNaoHabilitado',
  'expulsaoProibicaoIngresso',
];

interface DiagnosticStepHistoryAndFamilyProps {
  answers: DiagnosticAnswers;
  updateAnswers: (patch: Partial<DiagnosticAnswers>) => void;
  setSensitiveChoice: (field: RiskFieldKey, choice: 'sim' | 'nao' | 'consultor') => void;
}

export const DiagnosticStepHistoryAndFamily: React.FC<DiagnosticStepHistoryAndFamilyProps> = ({
  answers,
  updateAnswers,
  setSensitiveChoice,
}) => {
  const { locale } = useLanguage();
  const stepsCopy = getDiagnosticStepsCopy(locale);
  const t = stepsCopy.step3;
  const tc = stepsCopy.common;

  const hasAnyRiskOrConsultor =
    SENSITIVE_RISK_KEYS.some((key) => answers[key] === true) ||
    (answers.riscoConsultaConsultor || []).length > 0;
  const allRisksExplicitlyClean =
    SENSITIVE_RISK_KEYS.every((key) => answers[key] === false) &&
    (answers.riscoConsultaConsultor || []).length === 0;

  const [showDetailedHistory, setShowDetailedHistory] = useState<boolean>(hasAnyRiskOrConsultor);

  useEffect(() => {
    if (hasAnyRiskOrConsultor) setShowDetailedHistory(true);
  }, [hasAnyRiskOrConsultor]);

  const handleConfirmCleanHistory = () => {
    updateAnswers({
      overstay: false,
      ordenAbandono: false,
      rejeicaoAnterior: false,
      antecedentesCriminais: false,
      ingressoPassoNaoHabilitado: false,
      expulsaoProibicaoIngresso: false,
      riscoConsultaConsultor: [],
    });
    setShowDetailedHistory(false);
  };

  const updateFamilyMember = (idx: number, patch: Partial<DiagnosticFamilyMemberInput>) => {
    const list = [...(answers.pessoasFamilia || [])];
    list[idx] = { ...list[idx], ...patch };
    updateAnswers({ pessoasFamilia: list });
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold text-[#0B1628] dark:text-white">
          {t.heading}
        </h2>
        <p className="text-xs text-[#64748B] dark:text-slate-400">
          {t.subtitle}
        </p>
      </div>

      {/* BLOCO A: FAMÍLIA UNIFICADO */}
      <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] divide-y divide-[#E5E7EB] dark:divide-[#1E293B]">
        {/* A1: Dependentes acompanhantes */}
        <div className="p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#0B1628] dark:text-white">
                {t.movingWithFamilyTitle}
              </p>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                {t.movingWithFamilySubtitle}
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] p-0.5 shrink-0 self-start">
              {[
                { label: t.goingSolo, val: false },
                { label: t.withFamily, val: true },
              ].map((opt) => {
                const active = Boolean(answers.familiaAcompanhante) === opt.val;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => updateAnswers(syncFamilyMembersOnToggle(answers, opt.val))}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-[#0B1628] dark:bg-[#3B82F6] text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {answers.familiaAcompanhante && (
            <div className="pt-3 border-t border-[#E5E7EB] dark:border-[#1E293B] space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-comp-fam">
                    {t.groupCompositionLabel}
                  </label>
                  <select
                    id="diag-comp-fam"
                    value={answers.composicaoFamiliar || 'casal'}
                    onChange={(e) =>
                      updateAnswers({
                        composicaoFamiliar: e.target.value as DiagnosticAnswers['composicaoFamiliar'],
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-sm bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                  >
                    <option value="casal">{t.compCouple}</option>
                    <option value="familia_com_filhos">{t.compFamilyWithKids}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-deps">
                    {t.dependentsCountLabel}
                  </label>
                  <input
                    id="diag-deps"
                    type="number"
                    min={1}
                    max={12}
                    value={answers.quantidadeDependentes || 1}
                    onChange={(e) =>
                      updateAnswers(syncFamilyMembersOnCountChange(answers, Number(e.target.value)))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-sm tabular-nums bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {t.dependentsListHeader}
                  </p>
                  <button
                    type="button"
                    onClick={() => updateAnswers(addDependentMember(answers))}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2E47] whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {t.addBtn}
                  </button>
                </div>

                {(answers.pessoasFamilia || []).map((p, idx) => {
                  const isDep = p.papel === 'Dependente';
                  const validParentescos = ['Cônjuge', 'Companheiro(a)', 'Filho(a)', 'Enteado(a)', 'Pai/Mãe', 'Outro'] as const;
                  const normParentesco = validParentescos.includes(p.parentesco as (typeof validParentescos)[number])
                    ? (p.parentesco as (typeof validParentescos)[number])
                    : 'Outro';
                  const depAge = isDep
                    ? calculateDependentAge({ dataNascimento: p.dataNascimento, idade: p.idade })
                    : null;
                  const depPlan = isDep
                    ? buildDependentDocumentPlan(
                        {
                          nomeCompleto: p.nome || 'Dependente',
                          parentesco: normParentesco,
                          dataNascimento: p.dataNascimento,
                          idade: p.idade,
                          estudante: p.estudante,
                          possuiDeficiencia: p.possuiDeficiencia,
                          nacionalidade:
                            p.nacionalidade?.trim() || (p.nacionalidadeBrasileira ? 'Brasileira' : 'Estrangeira'),
                          viajaComAmbosOsPais: p.viajaComAmbosOsPais,
                          possuiGuardaUnica: p.possuiGuardaUnica,
                        },
                        { dispensaTraducaoMercosul: isMercosulEligibleNationality(answers) },
                      )
                    : null;
                  const depProfile = depPlan?.profile || null;
                  const showStudentToggle = isDep && isChildRelationship(p.parentesco) && depAge !== null && depAge >= 18 && depAge <= 24;
                  const showMinorToggle = isDep && depAge !== null && depAge < 18;
                  const showDisabilityToggle = isDep && isChildRelationship(p.parentesco);

                  return (
                    <div
                      key={idx}
                      className="bg-white dark:bg-[#0D1422] p-3 rounded-lg border border-slate-200 dark:border-[#1E2E47] space-y-2 text-xs"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                        <input
                          value={p.nome}
                          onChange={(e) => updateFamilyMember(idx, { nome: e.target.value })}
                          placeholder={t.memberNamePlaceholder}
                          aria-label={t.memberNameAria(idx)}
                          className="sm:col-span-5 px-2.5 py-1.5 rounded border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0B1220] text-slate-900 dark:text-slate-100"
                        />
                        <select
                          value={p.parentesco || 'Cônjuge'}
                          onChange={(e) => updateFamilyMember(idx, { parentesco: e.target.value })}
                          aria-label={t.memberRelAria(idx)}
                          className="sm:col-span-3 px-2.5 py-1.5 rounded border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0B1220] text-slate-900 dark:text-slate-100"
                        >
                          <option value="Cônjuge">{t.relationships['Cônjuge']}</option>
                          <option value="Companheiro(a)">{t.relationships['Companheiro(a)']}</option>
                          <option value="Filho(a)">{t.relationships['Filho(a)']}</option>
                          <option value="Enteado(a)">{t.relationships['Enteado(a)']}</option>
                          <option value="Pai/Mãe">{t.relationships['Pai/Mãe']}</option>
                          <option value="Outro">{t.relationships.Outro}</option>
                        </select>
                        <div className="sm:col-span-3">
                          <SafeDateInput
                            aria-label={t.memberDobAria(idx)}
                            value={p.dataNascimento || ''}
                            onChange={(val) => {
                              const nextAge = calculateDependentAge({ dataNascimento: val });
                              updateFamilyMember(idx, {
                                dataNascimento: val,
                                idade: nextAge ?? undefined,
                              });
                            }}
                            className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0B1220] text-slate-900 dark:text-slate-100 font-mono tabular-nums text-xs"
                          />
                        </div>
                        <div className="sm:col-span-1 flex justify-end">
                          <button
                            type="button"
                            onClick={() => updateAnswers(removeFamilyMemberSafe(answers, idx))}
                            aria-label={t.removeMemberAria}
                            className="p-1.5 text-[#C82333] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-400">
                        <div className="flex flex-wrap items-center gap-3">
                          <label className="inline-flex items-center gap-1.5">
                            <input
                              type="checkbox"
                              checked={p.nacionalidadeBrasileira}
                              onChange={(e) =>
                                updateFamilyMember(idx, {
                                  nacionalidadeBrasileira: e.target.checked,
                                  nacionalidade: e.target.checked ? 'Brasileira' : p.nacionalidade || '',
                                })
                              }
                            />
                            {t.brazilianCheckbox}
                          </label>
                          {!p.nacionalidadeBrasileira && (
                            <input
                              type="text"
                              value={p.nacionalidade || ''}
                              onChange={(e) => updateFamilyMember(idx, { nacionalidade: e.target.value })}
                              placeholder={t.whichNatPlaceholder}
                              aria-label={t.memberNatAria(idx)}
                              className="w-32 px-2 py-0.5 rounded border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0B1220] text-slate-900 dark:text-slate-100 text-[11px]"
                            />
                          )}
                          {showStudentToggle && (
                            <label className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 font-medium">
                              <input
                                type="checkbox"
                                checked={Boolean(p.estudante)}
                                onChange={(e) => updateFamilyMember(idx, { estudante: e.target.checked })}
                              />
                              {t.studentToggle}
                            </label>
                          )}
                          {showDisabilityToggle && (
                            <label className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 font-medium">
                              <input
                                type="checkbox"
                                checked={Boolean(p.possuiDeficiencia)}
                                onChange={(e) => updateFamilyMember(idx, { possuiDeficiencia: e.target.checked })}
                              />
                              {t.disabilityToggle}
                            </label>
                          )}
                          {showMinorToggle && (
                            <>
                              <label className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 font-medium">
                                <input
                                  type="checkbox"
                                  checked={p.viajaComAmbosOsPais !== false}
                                  onChange={(e) =>
                                    updateFamilyMember(idx, {
                                      viajaComAmbosOsPais: e.target.checked,
                                      possuiGuardaUnica: e.target.checked ? false : p.possuiGuardaUnica,
                                    })
                                  }
                                />
                                {t.bothParentsToggle}
                              </label>
                              {p.viajaComAmbosOsPais === false && (
                                <label className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 font-medium">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(p.possuiGuardaUnica)}
                                    onChange={(e) => updateFamilyMember(idx, { possuiGuardaUnica: e.target.checked })}
                                  />
                                  {t.soleCustodyToggle}
                                </label>
                              )}
                            </>
                          )}
                        </div>
                        {depProfile && (
                          <span
                            className={
                              !depProfile.elegivelComoDependente
                                ? 'font-semibold text-amber-800 dark:text-amber-300'
                                : 'text-slate-500 dark:text-slate-400'
                            }
                          >
                            {depAge !== null ? t.ageYearsSuffix(depAge) : ''}
                            {depProfile.bracket === 'menor_18'
                              ? t.exemptFees
                              : depProfile.bracket === 'adulto_com_deficiencia'
                                ? t.eligibleNoAgeLimit
                                : !depProfile.elegivelComoDependente
                                  ? t.recommendOwnFiling
                                  : depProfile.bracketLabel}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* A2: Vínculo familiar já no Chile */}
        <div className="p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#0B1628] dark:text-white">
                {t.familyInChileTitle}
              </p>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                {t.familyInChileSubtitle}
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] p-0.5 shrink-0 self-start">
              {[
                { label: tc.no, val: false },
                { label: tc.yes, val: true },
              ].map((opt) => {
                const active = Boolean(answers.vinculoFamiliarChile) === opt.val;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => updateAnswers({ vinculoFamiliarChile: opt.val })}
                    className={`px-3.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-[#0B1628] dark:bg-[#3B82F6] text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {answers.vinculoFamiliarChile && (
            <div className="pt-3 border-t border-[#E5E7EB] dark:border-[#1E293B] grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-vinc-tipo">
                  {t.tieTypeLabel}
                </label>
                <select
                  id="diag-vinc-tipo"
                  value={answers.vinculoTipo}
                  onChange={(e) =>
                    updateAnswers({ vinculoTipo: e.target.value as DiagnosticAnswers['vinculoTipo'] })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                >
                  <option value="Cônjuge/União Civil">{t.tieTypes['Cônjuge/União Civil']}</option>
                  <option value="Filho(a) chileno(a)">{t.tieTypes['Filho(a) chileno(a)']}</option>
                  <option value="Pais/Dependente">{t.tieTypes['Pais/Dependente']}</option>
                  <option value="Outro">{t.tieTypes.Outro}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-fam-status">
                  {t.relativeStatusLabel}
                </label>
                <select
                  id="diag-fam-status"
                  value={answers.familiarStatusChile || ''}
                  onChange={(e) =>
                    updateAnswers({
                      familiarStatusChile: (e.target.value || undefined) as DiagnosticAnswers['familiarStatusChile'],
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                >
                  <option value="">{tc.selectPlaceholder}</option>
                  <option value="chileno">{t.statusChilean}</option>
                  <option value="residente_definitivo">{t.statusPr}</option>
                  <option value="residente_temporal">{t.statusTemp}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-vinc-form">
                  {t.formalizedTieLabel}
                </label>
                <select
                  id="diag-vinc-form"
                  value={answers.vinculoFormalizado ? 'sim' : 'nao'}
                  onChange={(e) => updateAnswers({ vinculoFormalizado: e.target.value === 'sim' })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                >
                  <option value="sim">{t.formalizedYes}</option>
                  <option value="nao">{t.formalizedNo}</option>
                </select>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* BLOCO B: CHECAGEM SIGILOSA DO HISTÓRICO (COM ATALHO 1 CLIQUE) */}
      <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] p-4 space-y-3.5">
        <div className="flex items-start gap-2.5">
          <Lock className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#0B1628] dark:text-white">
              {t.historyTitle}
            </p>
            <p className="text-[11px] text-[#64748B] dark:text-slate-400">
              {t.historySubtitle}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            data-testid="diag-history-all-clean-btn"
            onClick={handleConfirmCleanHistory}
            className={`p-3 rounded-xl border text-left transition-colors ${
              allRisksExplicitlyClean && !showDetailedHistory
                ? 'border-emerald-500 dark:border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/35 text-emerald-950 dark:text-emerald-200'
                : 'border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-slate-100 hover:border-[#0F3D91] dark:hover:border-[#60A5FA]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold">{t.allCleanTitle}</span>
              {allRisksExplicitlyClean && !showDetailedHistory && (
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              )}
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
              {t.allCleanDesc}
            </p>
          </button>

          <button
            type="button"
            data-testid="diag-history-details-toggle-btn"
            onClick={() => setShowDetailedHistory((v) => !v)}
            className={`p-3 rounded-xl border text-left transition-colors ${
              showDetailedHistory || hasAnyRiskOrConsultor
                ? 'border-[#0B1628] dark:border-[#3B82F6] bg-white dark:bg-[#111C30] text-[#0B1628] dark:text-white'
                : 'border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-slate-100 hover:border-[#0F3D91] dark:hover:border-[#60A5FA]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold">{t.detailsToggleTitle}</span>
              {showDetailedHistory ? (
                <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
              )}
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
              {t.detailsToggleDesc}
            </p>
          </button>
        </div>

        {showDetailedHistory && (
          <div className="rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0D1422] divide-y divide-[#E5E7EB] dark:divide-[#1E293B]">
            {SENSITIVE_RISK_KEYS.map((riskKey) => {
              const item = t.riskItems[riskKey];
              const isConsultor = (answers.riscoConsultaConsultor || []).includes(riskKey);
              const val = answers[riskKey];
              return (
                <div key={riskKey} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#0B1628] dark:text-white">{item.label}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{item.hint}</p>
                  </div>
                  <div className="inline-flex items-center gap-1 shrink-0">
                    {(
                      [
                        { id: 'nao', label: tc.no, active: !isConsultor && val === false },
                        { id: 'sim', label: tc.yes, active: !isConsultor && val === true },
                        { id: 'consultor', label: t.consultantChoice, active: isConsultor },
                      ] as const
                    ).map((btn) => (
                      <button
                        key={btn.id}
                        type="button"
                        onClick={() => setSensitiveChoice(riskKey, btn.id)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border whitespace-nowrap transition-colors ${
                          btn.active
                            ? 'bg-[#0B1628] dark:bg-[#3B82F6] text-white border-[#0B1628] dark:border-[#3B82F6]'
                            : 'bg-white dark:bg-[#111C30] text-slate-700 dark:text-slate-200 border-[#D1D5DB] dark:border-[#24324A] hover:bg-slate-50 dark:hover:bg-[#192842]'
                        }`}
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Residência em 3º país nos últimos 5 anos */}
        <div className="pt-3 border-t border-[#E5E7EB] dark:border-[#1E293B] space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#0B1628] dark:text-white">
                {t.otherCountryTitle}
              </p>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                {t.otherCountrySubtitle}
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] p-0.5 shrink-0 self-start">
              {[
                { label: tc.no, val: false },
                { label: tc.yes, val: true },
              ].map((opt) => {
                const active = answers.morouOutroPaisUltimos5Anos === opt.val;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() =>
                      updateAnswers(
                        opt.val
                          ? { morouOutroPaisUltimos5Anos: true }
                          : { morouOutroPaisUltimos5Anos: false, outrosPaisesResidencia: '' },
                      )
                    }
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-[#0B1628] dark:bg-[#3B82F6] text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {answers.morouOutroPaisUltimos5Anos === true && (
            <input
              id="diag-outros-paises"
              type="text"
              value={answers.outrosPaisesResidencia || ''}
              onChange={(e) => updateAnswers({ outrosPaisesResidencia: e.target.value })}
              placeholder={t.otherCountryPlaceholder}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs text-slate-900 dark:text-slate-100"
            />
          )}
        </div>
      </div>

      {allRisksExplicitlyClean && !showDetailedHistory && (
        <p className="text-[11px] text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
          <Check className="w-3.5 h-3.5 shrink-0" />
          {t.cleanConfirmed}
        </p>
      )}
    </div>
  );
};
