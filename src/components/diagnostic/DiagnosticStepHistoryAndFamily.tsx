import React, { useEffect, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Lock, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { SafeDateInput } from '../shared/SafeDateInput';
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

const SENSITIVE_RISK_ITEMS: ReadonlyArray<{
  key: RiskFieldKey;
  label: string;
  hint: string;
}> = [
  {
    key: 'overstay',
    label: 'Já excedeu o prazo de permanência regular (Overstay) no Chile?',
    hint: 'Permanecer além dos 90 dias de turismo ou após visto vencido.',
  },
  {
    key: 'ordenAbandono',
    label: 'Já recebeu Orden de Abandono ou notificação de saída?',
    hint: 'Resolução administrativa da Ley Nº 21.325 determinando saída.',
  },
  {
    key: 'rejeicaoAnterior',
    label: 'Teve algum pedido de visto ou residência rejeitado pelo SERMIG?',
    hint: 'Ajuda a revisar o motivo anterior e evitar nova negativa.',
  },
  {
    key: 'antecedentesCriminais',
    label: 'Possui alguma anotação em certidão de antecedentes criminais?',
    hint: 'O SERMIG exige certidão da Polícia Federal apostilada.',
  },
  {
    key: 'ingressoPassoNaoHabilitado',
    label: 'Já entrou no Chile por passo fronteiriço não habilitado (sem registro PDI)?',
    hint: 'Art. 32 nº 3 / Ley Nº 21.655 — exige avaliação jurídica individual.',
  },
  {
    key: 'expulsaoProibicaoIngresso',
    label: 'Possui decreto de expulsão ou proibição vigente de ingresso no Chile?',
    hint: 'Arts. 32, 127 e 136 da Ley Nº 21.325.',
  },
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
  const hasAnyRiskOrConsultor =
    SENSITIVE_RISK_ITEMS.some((item) => answers[item.key] === true) ||
    (answers.riscoConsultaConsultor || []).length > 0;
  const allRisksExplicitlyClean =
    SENSITIVE_RISK_ITEMS.every((item) => answers[item.key] === false) &&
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
          3. Família e histórico migratório
        </h2>
        <p className="text-xs text-[#64748B] dark:text-slate-400">
          Reunimos aqui quem vai com você, eventuais familiares já no Chile e uma checagem rápida do seu histórico (LGPD).
        </p>
      </div>

      {/* BLOCO A: FAMÍLIA UNIFICADO */}
      <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] divide-y divide-[#E5E7EB] dark:divide-[#1E293B]">
        {/* A1: Dependentes acompanhantes */}
        <div className="p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#0B1628] dark:text-white">
                Vai se mudar acompanhado(a) de cônjuge ou filhos?
              </p>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                Calcula isenção de taxa SERMIG (&lt;18 anos) e lista documental individual.
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] p-0.5 shrink-0 self-start">
              {[
                { label: 'Não, vou só', val: false },
                { label: 'Sim, com família', val: true },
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
                    Composição do grupo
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
                    <option value="casal">Casal (Titular + Cônjuge)</option>
                    <option value="familia_com_filhos">Família com filhos / dependentes</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-deps">
                    Quantidade de dependentes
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
                    Dependentes (informe nome e nascimento para regras exatas)
                  </p>
                  <button
                    type="button"
                    onClick={() => updateAnswers(addDependentMember(answers))}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2E47] whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Adicionar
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
                          placeholder="Nome do familiar"
                          aria-label={`Nome do familiar ${idx + 1}`}
                          className="sm:col-span-5 px-2.5 py-1.5 rounded border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0B1220] text-slate-900 dark:text-slate-100"
                        />
                        <select
                          value={p.parentesco || 'Cônjuge'}
                          onChange={(e) => updateFamilyMember(idx, { parentesco: e.target.value })}
                          aria-label={`Parentesco do familiar ${idx + 1}`}
                          className="sm:col-span-3 px-2.5 py-1.5 rounded border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0B1220] text-slate-900 dark:text-slate-100"
                        >
                          <option value="Cônjuge">Cônjuge</option>
                          <option value="Companheiro(a)">Companheiro(a)</option>
                          <option value="Filho(a)">Filho(a)</option>
                          <option value="Enteado(a)">Enteado(a)</option>
                          <option value="Pai/Mãe">Pai/Mãe</option>
                          <option value="Outro">Outro</option>
                        </select>
                        <div className="sm:col-span-3">
                          <SafeDateInput
                            aria-label={`Data de nascimento do familiar ${idx + 1}`}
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
                            aria-label="Remover familiar"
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
                            Brasileiro(a)
                          </label>
                          {!p.nacionalidadeBrasileira && (
                            <input
                              type="text"
                              value={p.nacionalidade || ''}
                              onChange={(e) => updateFamilyMember(idx, { nacionalidade: e.target.value })}
                              placeholder="Qual nacionalidade?"
                              aria-label={`Nacionalidade do familiar ${idx + 1}`}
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
                              Estudante (18–24)
                            </label>
                          )}
                          {showDisabilityToggle && (
                            <label className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 font-medium">
                              <input
                                type="checkbox"
                                checked={Boolean(p.possuiDeficiencia)}
                                onChange={(e) => updateFamilyMember(idx, { possuiDeficiencia: e.target.checked })}
                              />
                              PcD (Art. 74)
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
                                Viaja com ambos os pais
                              </label>
                              {p.viajaComAmbosOsPais === false && (
                                <label className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 font-medium">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(p.possuiGuardaUnica)}
                                    onChange={(e) => updateFamilyMember(idx, { possuiGuardaUnica: e.target.checked })}
                                  />
                                  Guarda unilateral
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
                            {depAge !== null ? `${depAge} anos · ` : ''}
                            {depProfile.bracket === 'menor_18'
                              ? 'Isento taxa SERMIG + PF'
                              : depProfile.bracket === 'adulto_com_deficiencia'
                                ? 'Elegível sem limite de idade'
                                : !depProfile.elegivelComoDependente
                                  ? 'Recomendado protocolo próprio'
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
                Já tem cônjuge, união civil, filho(a) chileno(a) ou pais morando no Chile?
              </p>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                Pode habilitar Reunificação Familiar (inclusive pedido de dentro do Chile).
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] p-0.5 shrink-0 self-start">
              {[
                { label: 'Não', val: false },
                { label: 'Sim', val: true },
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
                  Tipo de vínculo
                </label>
                <select
                  id="diag-vinc-tipo"
                  value={answers.vinculoTipo}
                  onChange={(e) =>
                    updateAnswers({ vinculoTipo: e.target.value as DiagnosticAnswers['vinculoTipo'] })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                >
                  <option value="Cônjuge/União Civil">Cônjuge / União Civil</option>
                  <option value="Filho(a) chileno(a)">Filho(a) chileno(a)</option>
                  <option value="Pais/Dependente">Pais / Dependente direto</option>
                  <option value="Outro">Outro</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-fam-status">
                  Status no Chile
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
                  <option value="">Selecione...</option>
                  <option value="chileno">Cidadão chileno</option>
                  <option value="residente_definitivo">Residente Definitivo</option>
                  <option value="residente_temporal">Residente Temporal</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-vinc-form">
                  Vínculo formalizado?
                </label>
                <select
                  id="diag-vinc-form"
                  value={answers.vinculoFormalizado ? 'sim' : 'nao'}
                  onChange={(e) => updateAnswers({ vinculoFormalizado: e.target.value === 'sim' })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                >
                  <option value="sim">Sim (casamento / AUC / certidão)</option>
                  <option value="nao">Ainda não formalizado</option>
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
              Histórico migratório e antecedentes (sigilo LGPD)
            </p>
            <p className="text-[11px] text-[#64748B] dark:text-slate-400">
              Você já teve overstay, orden de abandono, visto rejeitado, entrada irregular, expulsão ou anotação criminal?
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
              <span className="text-xs font-bold">Tudo certo — nenhum imprevisto</span>
              {allRisksExplicitlyClean && !showDetailedHistory && (
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              )}
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
              Marca todas as 6 checagens de risco como &ldquo;Não&rdquo; em 1 clique.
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
              <span className="text-xs font-bold">Tenho um detalhe / revisar item a item</span>
              {showDetailedHistory ? (
                <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
              )}
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
              Responda cada ponto ou escolha &ldquo;Falar com consultor&rdquo;.
            </p>
          </button>
        </div>

        {showDetailedHistory && (
          <div className="rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#0D1422] divide-y divide-[#E5E7EB] dark:divide-[#1E293B]">
            {SENSITIVE_RISK_ITEMS.map((item) => {
              const isConsultor = (answers.riscoConsultaConsultor || []).includes(item.key);
              const val = answers[item.key];
              return (
                <div key={item.key} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#0B1628] dark:text-white">{item.label}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{item.hint}</p>
                  </div>
                  <div className="inline-flex items-center gap-1 shrink-0">
                    {(
                      [
                        { id: 'nao', label: 'Não', active: !isConsultor && val === false },
                        { id: 'sim', label: 'Sim', active: !isConsultor && val === true },
                        { id: 'consultor', label: 'Consultor', active: isConsultor },
                      ] as const
                    ).map((btn) => (
                      <button
                        key={btn.id}
                        type="button"
                        onClick={() => setSensitiveChoice(item.key, btn.id)}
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
                Morou mais de 1 ano em outro país (além do Brasil) nos últimos 5 anos?
              </p>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                O SERMIG pode pedir antecedentes criminais desse país (D.S. Nº 177/2022).
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] p-0.5 shrink-0 self-start">
              {[
                { label: 'Não', val: false },
                { label: 'Sim', val: true },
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
              placeholder="Quais países? Ex.: Portugal, Estados Unidos, Argentina"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs text-slate-900 dark:text-slate-100"
            />
          )}
        </div>
      </div>

      {allRisksExplicitlyClean && !showDetailedHistory && (
        <p className="text-[11px] text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
          <Check className="w-3.5 h-3.5 shrink-0" />
          Histórico migratório regular confirmado. Você pode avançar para a etapa final.
        </p>
      )}
    </div>
  );
};
