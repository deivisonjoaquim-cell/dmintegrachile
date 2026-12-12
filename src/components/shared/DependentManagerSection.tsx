import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit3,
  FileCheck2,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  Case,
  CaseDocument,
  Dependent,
  UserRole,
} from '../../types/domain';
import {
  deleteDocumentAudited,
  makeId,
  saveDocumentAudited,
} from '../../services/firestoreService';
import { translateAppError } from '../../services/errorService';
import {
  buildDependentDocumentPlan,
  buildMissingDependentCaseDocuments,
  calculateDependentAge,
  isChildRelationship,
} from '../../utils/dependentDocumentRules';
import { formatDateBR, normalizeDateInputValue } from '../../utils/dateUtils';
import { daysUntilDate } from '../../utils/formatters';
import { SafeDateInput } from './SafeDateInput';

export interface DependentManagerSectionProps {
  mode: 'client' | 'staff';
  clientId: string;
  defaultNationality?: string;
  role: UserRole;
  dependents: Dependent[];
  activeCase?: Pick<Case, 'id' | 'clientId' | 'visaCategoryId' | 'titulo'> | null;
  caseDocuments?: CaseDocument[];
  canEdit?: boolean;
  compact?: boolean;
  onRefresh: () => Promise<void>;
  onFeedback?: (message: string) => void;
}

const PARENTESCO_LIST: Dependent['parentesco'][] = [
  'Cônjuge',
  'Companheiro(a)',
  'Filho(a)',
  'Enteado(a)',
  'Pai/Mãe',
  'Outro',
];

interface DependentDraft {
  id?: string;
  nomeCompleto: string;
  parentesco: Dependent['parentesco'];
  dataNascimento: string;
  nacionalidade: string;
  passaporteNumero: string;
  passaporteValidade: string;
  estudante: boolean;
  possuiDeficiencia: boolean;
  viajaComAmbosOsPais: boolean;
  possuiGuardaUnica: boolean;
  observacoes: string;
}

function createEmptyDraft(defaultNationality = 'Brasileira'): DependentDraft {
  return {
    nomeCompleto: '',
    parentesco: 'Filho(a)',
    dataNascimento: '',
    nacionalidade: defaultNationality || 'Brasileira',
    passaporteNumero: '',
    passaporteValidade: '',
    estudante: false,
    possuiDeficiencia: false,
    viajaComAmbosOsPais: true,
    possuiGuardaUnica: false,
    observacoes: '',
  };
}

function draftFromDependent(dep: Dependent, defaultNationality = 'Brasileira'): DependentDraft {
  return {
    id: dep.id,
    nomeCompleto: dep.nomeCompleto || '',
    parentesco: dep.parentesco || 'Outro',
    dataNascimento: normalizeDateInputValue(dep.dataNascimento),
    nacionalidade: dep.nacionalidade || defaultNationality || 'Brasileira',
    passaporteNumero: dep.passaporteNumero || '',
    passaporteValidade: normalizeDateInputValue(dep.passaporteValidade),
    estudante: Boolean(dep.estudante),
    possuiDeficiencia: Boolean(dep.possuiDeficiencia),
    viajaComAmbosOsPais: dep.viajaComAmbosOsPais ?? true,
    possuiGuardaUnica: Boolean(dep.possuiGuardaUnica),
    observacoes: dep.observacoes || '',
  };
}

export const DependentManagerSection: React.FC<DependentManagerSectionProps> = ({
  mode,
  clientId,
  defaultNationality = 'Brasileira',
  role,
  dependents,
  activeCase,
  caseDocuments = [],
  canEdit = true,
  compact = false,
  onRefresh,
  onFeedback,
}) => {
  const [formOpen, setFormOpen] = useState(false);
  const [editingDepId, setEditingDepId] = useState<string | null>(null);
  const [draft, setDraft] = useState<DependentDraft>(() => createEmptyDraft(defaultNationality));
  const [saving, setSaving] = useState(false);
  const [syncingDepId, setSyncingDepId] = useState<string | null>(null);
  const [deletingDepId, setDeletingDepId] = useState<string | null>(null);
  const [expandedRulesId, setExpandedRulesId] = useState<string | null>(null);
  const [localNotice, setLocalNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const isMercosulCase =
    !activeCase?.visaCategoryId ||
    activeCase.visaCategoryId === 'visa_15_mercosul' ||
    activeCase.visaCategoryId === '15';

  const draftPreviewPlan = useMemo(() => {
    if (!draft.nomeCompleto.trim() && !draft.dataNascimento) return null;
    return buildDependentDocumentPlan(
      {
        nomeCompleto: draft.nomeCompleto || 'Dependente',
        parentesco: draft.parentesco,
        dataNascimento: draft.dataNascimento || undefined,
        estudante: draft.estudante,
        possuiDeficiencia: draft.possuiDeficiencia,
        nacionalidade: draft.nacionalidade,
        viajaComAmbosOsPais: draft.viajaComAmbosOsPais,
        possuiGuardaUnica: draft.possuiGuardaUnica,
      },
      { dispensaTraducaoMercosul: isMercosulCase },
    );
  }, [draft, isMercosulCase]);

  const draftAge = draftPreviewPlan?.profile.idadeExata ?? null;
  const draftIsChild = isChildRelationship(draft.parentesco);
  const showMinorOptions = draftAge !== null && draftAge < 18;
  const showStudentOption = draftIsChild && (draftAge === null || (draftAge >= 18 && draftAge <= 24));
  const showDisabilityOption = draftIsChild;

  const notify = (kind: 'success' | 'error', text: string) => {
    setLocalNotice({ kind, text });
    if (kind === 'success') onFeedback?.(text);
  };

  const openCreateForm = () => {
    setEditingDepId(null);
    setDraft(createEmptyDraft(defaultNationality));
    setFormOpen(true);
    setLocalNotice(null);
  };

  const openEditForm = (dep: Dependent) => {
    setEditingDepId(dep.id);
    setDraft(draftFromDependent(dep, defaultNationality));
    setFormOpen(true);
    setLocalNotice(null);
  };

  const cancelForm = () => {
    setFormOpen(false);
    setEditingDepId(null);
    setDraft(createEmptyDraft(defaultNationality));
  };

  const syncDocumentsForDependent = async (dep: Dependent, silentIfZero = false) => {
    if (!activeCase) return 0;
    const missing = buildMissingDependentCaseDocuments({
      dependent: dep,
      activeCase,
      existingDocs: caseDocuments,
      makeIdFn: makeId,
      dispensaTraducaoMercosul: isMercosulCase,
    });
    if (missing.length === 0) {
      if (!silentIfZero) {
        notify('success', `Checklist documental de ${dep.nomeCompleto} já está completo para a faixa etária atual.`);
      }
      return 0;
    }
    for (const item of missing) {
      await saveDocumentAudited(
        'caseDocuments',
        item.id,
        item as unknown as Record<string, unknown>,
        true,
        role,
        'checklist_dependente_idade',
      );
    }
    return missing.length;
  };

  const handleSaveDependent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !clientId || !draft.nomeCompleto.trim()) return;
    setSaving(true);
    setLocalNotice(null);
    try {
      const existingDep = editingDepId ? dependents.find((d) => d.id === editingDepId) : undefined;
      const depId = editingDepId || makeId('dep');
      const isoBirth = normalizeDateInputValue(draft.dataNascimento);
      const computedAge = calculateDependentAge({ dataNascimento: isoBirth || undefined });
      const nowIso = new Date().toISOString();

      const payload: Dependent = {
        id: depId,
        clientId,
        nomeCompleto: draft.nomeCompleto.trim(),
        parentesco: draft.parentesco,
        dataNascimento: isoBirth || undefined,
        idade: computedAge !== null ? computedAge : existingDep?.idade,
        estudante: showStudentOption ? Boolean(draft.estudante) : false,
        possuiDeficiencia: showDisabilityOption ? Boolean(draft.possuiDeficiencia) : false,
        nacionalidade: draft.nacionalidade.trim() || defaultNationality || 'Brasileira',
        passaporteNumero: draft.passaporteNumero.trim().toUpperCase() || undefined,
        passaporteValidade: normalizeDateInputValue(draft.passaporteValidade) || undefined,
        viajaComAmbosOsPais: computedAge !== null && computedAge < 18 ? Boolean(draft.viajaComAmbosOsPais) : undefined,
        possuiGuardaUnica: computedAge !== null && computedAge < 18 ? Boolean(draft.possuiGuardaUnica) : undefined,
        observacoes: draft.observacoes.trim() || undefined,
        createdAt: existingDep?.createdAt || nowIso,
        updatedAt: nowIso,
      };

      await saveDocumentAudited(
        'dependents',
        depId,
        payload as unknown as Record<string, unknown>,
        !editingDepId,
        role,
        mode === 'client' ? 'dependente_portal_cliente' : 'dependente_equipe',
        existingDep,
      );

      let syncedCount = 0;
      if (activeCase && !editingDepId) {
        syncedCount = await syncDocumentsForDependent(payload, true);
      }

      await onRefresh();
      cancelForm();
      setExpandedRulesId(depId);

      const actionLabel = editingDepId ? 'atualizado' : 'adicionado';
      notify(
        'success',
        syncedCount > 0
          ? `Dependente "${payload.nomeCompleto}" ${actionLabel} e ${syncedCount} documento(s) específicos da faixa etária adicionados ao checklist.`
          : `Dependente "${payload.nomeCompleto}" ${actionLabel} com sucesso.`,
      );
    } catch (err) {
      const friendly = translateAppError(err, { source: 'dependent-manager-save' });
      notify('error', `${friendly.title}: ${friendly.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleSyncClick = async (dep: Dependent) => {
    if (!activeCase) return;
    setSyncingDepId(dep.id);
    setLocalNotice(null);
    try {
      const created = await syncDocumentsForDependent(dep, false);
      if (created > 0) {
        await onRefresh();
        notify(
          'success',
          `${created} documento(s) específicos pela idade de ${dep.nomeCompleto} adicionados ao checklist do caso.`,
        );
      }
    } catch (err) {
      const friendly = translateAppError(err, { source: 'dependent-manager-sync' });
      notify('error', `${friendly.title}: ${friendly.message}`);
    } finally {
      setSyncingDepId(null);
    }
  };

  const handleDelete = async (dep: Dependent) => {
    if (!canEdit) return;
    setDeletingDepId(dep.id);
    setLocalNotice(null);
    try {
      await deleteDocumentAudited('dependents', dep.id, role, dep);
      await onRefresh();
      if (editingDepId === dep.id) cancelForm();
      notify('success', `Dependente "${dep.nomeCompleto}" removido.`);
    } catch (err) {
      const friendly = translateAppError(err, { source: 'dependent-manager-delete' });
      notify('error', `${friendly.title}: ${friendly.message}`);
    } finally {
      setDeletingDepId(null);
    }
  };

  const inputClass =
    'w-full px-3 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#243B56] bg-white dark:bg-[#0B1220] text-xs sm:text-sm text-[#0B1628] dark:text-slate-100 placeholder:text-slate-400 focus:border-[#0F3D91] dark:focus:border-[#60A5FA] focus:outline-none';
  const labelClass = 'block text-[11px] font-semibold text-[#334155] dark:text-slate-200 mb-1';

  return (
    <section
      data-testid={mode === 'client' ? 'portal-dependents-manager' : 'staff-dependents-manager'}
      aria-label="Gestão de dependentes e documentação por faixa etária"
      className={
        compact
          ? 'space-y-4'
          : 'bg-white dark:bg-[#0D1422] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl p-5 sm:p-6 space-y-5'
      }
    >
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA] shrink-0" />
            <h3 className="text-sm sm:text-base font-bold text-[#0B1628] dark:text-white">
              Dependentes Familiares ({dependents.length})
            </h3>
          </div>
          <p className="text-xs text-[#475569] dark:text-slate-400 leading-relaxed max-w-2xl">
            Informe a data de nascimento de cada dependente para atribuir automaticamente a documentação exigida pelo SERMIG (Ley Nº 21.325 Art. 74 e Decreto Supremo Nº 177/2022) — menores de 18 anos são isentos de Antecedentes Criminais.
          </p>
        </div>

        {canEdit && !formOpen && (
          <button
            type="button"
            data-testid="dep-add-open-btn"
            onClick={openCreateForm}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B1628] dark:bg-[#3B82F6] text-white text-xs font-semibold hover:opacity-95 whitespace-nowrap shrink-0 transition-opacity"
          >
            <Plus className="w-3.5 h-3.5" />
            Adicionar dependente
          </button>
        )}
      </div>

      {/* Feedback */}
      {localNotice && (
        <div
          role="status"
          className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
            localNotice.kind === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800/60 text-red-900 dark:text-red-200'
          }`}
        >
          <span>{localNotice.text}</span>
          <button
            type="button"
            onClick={() => setLocalNotice(null)}
            className="font-semibold underline shrink-0"
          >
            Fechar
          </button>
        </div>
      )}

      {/* Formulário de Criação / Edição */}
      {canEdit && formOpen && (
        <form
          onSubmit={handleSaveDependent}
          data-testid="dep-editor-form"
          className="p-4 sm:p-5 rounded-xl border border-[#CBD5E1] dark:border-[#243B56] bg-[#F8FAFC] dark:bg-[#111C30] space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-[#0B1628] dark:text-white">
              {editingDepId ? 'Editar dependente' : 'Novo dependente familiar'}
            </p>
            <button
              type="button"
              onClick={cancelForm}
              className="p-1 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              aria-label="Cancelar edição do dependente"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div className="sm:col-span-2 lg:col-span-2">
              <label className={labelClass} htmlFor={`dep-nome-${mode}`}>
                Nome completo *
              </label>
              <input
                id={`dep-nome-${mode}`}
                data-testid="dep-input-nome"
                required
                minLength={2}
                maxLength={200}
                value={draft.nomeCompleto}
                onChange={(e) => setDraft((p) => ({ ...p, nomeCompleto: e.target.value }))}
                placeholder="Nome completo conforme certidão/passaporte"
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass} htmlFor={`dep-rel-${mode}`}>
                Parentesco *
              </label>
              <select
                id={`dep-rel-${mode}`}
                data-testid="dep-input-parentesco"
                value={draft.parentesco}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    parentesco: e.target.value as Dependent['parentesco'],
                  }))
                }
                className={inputClass}
              >
                {PARENTESCO_LIST.map((rel) => (
                  <option key={rel} value={rel}>
                    {rel}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelClass} htmlFor={`dep-nasc-${mode}`}>
                Data de nascimento *
              </label>
              <SafeDateInput
                id={`dep-nasc-${mode}`}
                data-testid="dep-input-nascimento"
                value={draft.dataNascimento}
                onChange={(val) => setDraft((p) => ({ ...p, dataNascimento: val }))}
                className={`${inputClass} font-mono tabular-nums`}
              />
              {draftAge !== null && (
                <p className="text-[11px] font-medium text-[#0F3D91] dark:text-[#60A5FA] mt-1 font-mono tabular-nums">
                  Idade calculada: {draftAge} {draftAge === 1 ? 'ano' : 'anos'}
                </p>
              )}
            </div>

            <div>
              <label className={labelClass} htmlFor={`dep-nac-${mode}`}>
                Nacionalidade
              </label>
              <input
                id={`dep-nac-${mode}`}
                maxLength={80}
                value={draft.nacionalidade}
                onChange={(e) => setDraft((p) => ({ ...p, nacionalidade: e.target.value }))}
                placeholder="Brasileira"
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass} htmlFor={`dep-pass-num-${mode}`}>
                Passaporte Nº (opcional)
              </label>
              <input
                id={`dep-pass-num-${mode}`}
                maxLength={60}
                value={draft.passaporteNumero}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, passaporteNumero: e.target.value.toUpperCase() }))
                }
                placeholder="Ex.: GC123456"
                className={`${inputClass} font-mono uppercase`}
              />
            </div>

            <div>
              <label className={labelClass} htmlFor={`dep-pass-val-${mode}`}>
                Validade do passaporte
              </label>
              <SafeDateInput
                id={`dep-pass-val-${mode}`}
                data-testid="dep-input-passaporte-validade"
                value={draft.passaporteValidade}
                onChange={(val) => setDraft((p) => ({ ...p, passaporteValidade: val }))}
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>

            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor={`dep-obs-${mode}`}>
                Observações (opcional)
              </label>
              <input
                id={`dep-obs-${mode}`}
                maxLength={500}
                value={draft.observacoes}
                onChange={(e) => setDraft((p) => ({ ...p, observacoes: e.target.value }))}
                placeholder="Ex.: certidão em emissão, guarda compartilhada, curso universitário..."
                className={inputClass}
              />
            </div>
          </div>

          {/* Condições legais dinâmicas conforme idade */}
          {(showMinorOptions || showStudentOption || showDisabilityOption) && (
            <div className="flex flex-wrap gap-x-6 gap-y-2 pt-1 text-xs text-[#0B1628] dark:text-slate-200">
              {showMinorOptions && (
                <>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.viajaComAmbosOsPais}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          viajaComAmbosOsPais: e.target.checked,
                          possuiGuardaUnica: e.target.checked ? false : p.possuiGuardaUnica,
                        }))
                      }
                      className="rounded border-slate-300 dark:border-slate-600"
                    />
                    <span>Viaja e solicita residência junto com ambos os pais</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.possuiGuardaUnica}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          possuiGuardaUnica: e.target.checked,
                          viajaComAmbosOsPais: e.target.checked ? false : p.viajaComAmbosOsPais,
                        }))
                      }
                      className="rounded border-slate-300 dark:border-slate-600"
                    />
                    <span>Titular possui guarda judicial exclusiva / certidão de óbito</span>
                  </label>
                </>
              )}
              {showStudentOption && (
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    data-testid="dep-input-estudante"
                    checked={draft.estudante}
                    onChange={(e) => setDraft((p) => ({ ...p, estudante: e.target.checked }))}
                    className="rounded border-slate-300 dark:border-slate-600"
                  />
                  <span>Filho(a) solteiro(a) estudante (18–24 anos · Art. 74 Ley 21.325)</span>
                </label>
              )}
              {showDisabilityOption && (
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    data-testid="dep-input-deficiencia"
                    checked={draft.possuiDeficiencia}
                    onChange={(e) => setDraft((p) => ({ ...p, possuiDeficiencia: e.target.checked }))}
                    className="rounded border-slate-300 dark:border-slate-600"
                  />
                  <span>Pessoa com deficiência (Art. 74 Ley 21.325 — sem limite de idade)</span>
                </label>
              )}
            </div>
          )}

          {/* Prévia ao vivo da regra legal etária */}
          {draftPreviewPlan && (
            <div
              className={`p-3 rounded-lg border text-xs space-y-1.5 ${
                !draftPreviewPlan.profile.elegivelComoDependente
                  ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800/60 text-amber-950 dark:text-amber-200'
                  : 'bg-white dark:bg-[#0D1422] border-[#E2E8F0] dark:border-[#1E293B] text-[#334155] dark:text-slate-300'
              }`}
            >
              <p className="font-semibold text-[#0B1628] dark:text-white flex items-center gap-1.5">
                {draftPreviewPlan.profile.elegivelComoDependente ? (
                  <ShieldCheck className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA] shrink-0" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                )}
                Enquadramento SERMIG: {draftPreviewPlan.profile.bracketLabel}
              </p>
              <p className="leading-relaxed">{draftPreviewPlan.profile.resumoLegal}</p>
              <p className="text-[11px] font-mono tabular-nums text-[#475569] dark:text-slate-400">
                {draftPreviewPlan.obrigatorios.length} doc(s) obrigatório(s)
                {draftPreviewPlan.profile.isentoAntecedentes
                  ? ' · Isento de Antecedentes Criminais (< 18 anos)'
                  : ' · Inclui Antecedentes PF (60 dias)'}
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={cancelForm}
              className="px-3.5 py-2 rounded-lg border border-[#D1D5DB] dark:border-[#243B56] bg-white dark:bg-[#0D1422] text-xs font-semibold text-[#475569] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#16233B]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              data-testid="dep-save-btn"
              disabled={saving || !draft.nomeCompleto.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B1628] dark:bg-[#3B82F6] text-white text-xs font-semibold hover:opacity-95 disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Salvando...' : editingDepId ? 'Salvar alterações' : 'Salvar dependente'}
            </button>
          </div>
        </form>
      )}

      {/* Lista de Dependentes com Regras Etárias */}
      {dependents.length === 0 ? (
        <div className="p-5 rounded-xl border border-dashed border-[#CBD5E1] dark:border-[#243B56] text-center space-y-2">
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            Nenhum dependente cadastrado neste processo ainda.
          </p>
          {canEdit && !formOpen && (
            <button
              type="button"
              onClick={openCreateForm}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#CBD5E1] dark:border-[#243B56] bg-white dark:bg-[#111C30] text-xs font-semibold text-[#0B1628] dark:text-slate-100 hover:border-[#0F3D91]"
            >
              <Plus className="w-3.5 h-3.5" />
              Cadastrar cônjuge ou filho(a)
            </button>
          )}
        </div>
      ) : (
        <div className="divide-y divide-[#E5E7EB] dark:divide-[#1E293B] border border-[#E5E7EB] dark:border-[#1E293B] rounded-xl overflow-hidden">
          {dependents.map((dep) => {
            const plan = buildDependentDocumentPlan(dep, {
              dispensaTraducaoMercosul: isMercosulCase,
            });
            const passDays = daysUntilDate(dep.passaporteValidade);
            const isExpanded = expandedRulesId === dep.id;
            const missingDocs = activeCase
              ? buildMissingDependentCaseDocuments({
                  dependent: dep,
                  activeCase,
                  existingDocs: caseDocuments,
                  makeIdFn: makeId,
                  dispensaTraducaoMercosul: isMercosulCase,
                })
              : [];

            return (
              <div
                key={dep.id}
                data-testid={`dep-card-${dep.id}`}
                className="p-4 bg-white dark:bg-[#0D1422] space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <p className="text-sm font-bold text-[#0B1628] dark:text-white break-words">
                        {dep.nomeCompleto}
                      </p>
                      <span className="text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
                        {dep.parentesco}
                      </span>
                      <span className="text-xs text-[#64748B] dark:text-slate-400">
                        · {plan.profile.bracketLabel}
                      </span>
                    </div>

                    <p className="text-xs text-[#475569] dark:text-slate-400 font-mono tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="inline-flex items-center gap-1 font-sans">
                        <Calendar className="w-3 h-3 shrink-0" />
                        {dep.dataNascimento
                          ? `Nasc. ${formatDateBR(dep.dataNascimento)}`
                          : 'Nascimento não informado'}
                      </span>
                      <span>·</span>
                      <span className="font-sans">{dep.nacionalidade || 'Brasileira'}</span>
                      {dep.passaporteNumero && (
                        <>
                          <span>·</span>
                          <span>Passaporte {dep.passaporteNumero}</span>
                        </>
                      )}
                      {dep.passaporteValidade && (
                        <>
                          <span>·</span>
                          <span
                            className={
                              passDays !== null && passDays < 365
                                ? 'text-red-600 dark:text-red-400 font-semibold'
                                : ''
                            }
                          >
                            Val. {formatDateBR(dep.passaporteValidade)}
                            {passDays !== null && passDays < 365 ? ' (< 12 meses)' : ''}
                          </span>
                        </>
                      )}
                    </p>

                    <p className="text-xs text-[#334155] dark:text-slate-300">
                      {plan.profile.isentoAntecedentes ? (
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                          Isento de taxa SERMIG (D.S. 181/2023) e de Antecedentes (&lt; 18 anos)
                        </span>
                      ) : (
                        <span className="font-medium">
                          Exige Antecedentes PF apostilados (validade 60 dias)
                        </span>
                      )}
                      {dep.possuiDeficiencia ? ' · Deficiência (Art. 74 sem limite etário)' : ''}
                      {' · '}
                      <span className="font-mono tabular-nums">
                        {plan.obrigatorios.length} doc(s) obrigatório(s)
                      </span>
                    </p>

                    {plan.profile.alertaElegibilidade && (
                      <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 rounded-lg px-3 py-2 mt-1 leading-relaxed">
                        <strong>Atenção Art. 74 Ley 21.325:</strong> {plan.profile.alertaElegibilidade}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setExpandedRulesId(isExpanded ? null : dep.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D1D5DB] dark:border-[#243B56] bg-[#F8FAFC] dark:bg-[#111C30] text-xs font-semibold text-[#0B1628] dark:text-slate-100 hover:border-[#0F3D91] whitespace-nowrap"
                    >
                      <FileCheck2 className="w-3.5 h-3.5 text-[#0F3D91] dark:text-[#60A5FA]" />
                      Docs ({plan.obrigatorios.length})
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>

                    {activeCase && missingDocs.length > 0 && canEdit && (
                      <button
                        type="button"
                        data-testid={`dep-sync-docs-${dep.id}`}
                        disabled={syncingDepId === dep.id}
                        onClick={() => void handleSyncClick(dep)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0F3D91] dark:bg-[#3B82F6] text-white text-xs font-semibold hover:opacity-95 disabled:opacity-50 whitespace-nowrap"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${syncingDepId === dep.id ? 'animate-spin' : ''}`}
                        />
                        Sincronizar ({missingDocs.length})
                      </button>
                    )}

                    {canEdit && (
                      <>
                        <button
                          type="button"
                          data-testid={`dep-edit-${dep.id}`}
                          onClick={() => openEditForm(dep)}
                          aria-label={`Editar ${dep.nomeCompleto}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D1D5DB] dark:border-[#243B56] bg-white dark:bg-[#0D1422] text-xs font-semibold text-[#0B1628] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#16233B] whitespace-nowrap"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Editar
                        </button>
                        <button
                          type="button"
                          data-testid={`dep-delete-${dep.id}`}
                          disabled={deletingDepId === dep.id}
                          onClick={() => void handleDelete(dep)}
                          aria-label={`Remover ${dep.nomeCompleto}`}
                          className="p-1.5 rounded-lg border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Detalhamento dos documentos exigidos e isentos pela idade */}
                {isExpanded && (
                  <div className="pt-3 border-t border-[#E5E7EB] dark:border-[#1E293B] space-y-3 text-xs">
                    <p className="text-[#475569] dark:text-slate-300 leading-relaxed">
                      {plan.profile.resumoLegal}
                    </p>

                    <div className="space-y-1.5">
                      <p className="font-bold text-[#0B1628] dark:text-white">
                        Documentos atribuídos pela faixa etária ({plan.obrigatorios.length})
                      </p>
                      <ul className="divide-y divide-[#E5E7EB] dark:divide-[#1E293B] border border-[#E5E7EB] dark:border-[#1E293B] rounded-lg bg-[#F8FAFC] dark:bg-[#0B1220]">
                        {plan.obrigatorios.map((rule) => (
                          <li key={rule.codigo} className="px-3 py-2 space-y-0.5">
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <span className="font-semibold text-[#0B1628] dark:text-slate-100">
                                {rule.nomeDocumento}
                              </span>
                              <span className="font-mono text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums">
                                {rule.exigeApostila ? 'Apostila CNJ' : 'Sem apostila'}
                                {rule.validadeDias > 0 ? ` · Validade ${rule.validadeDias}d` : ''}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#475569] dark:text-slate-400 leading-snug">
                              {rule.comoObterInstrucoes}
                            </p>
                            <p className="text-[10px] text-[#64748B] dark:text-slate-500">
                              Base legal: {rule.fundamentoLegal}
                            </p>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {plan.isentos.length > 0 && (
                      <div className="p-3 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800/60 space-y-1">
                        <p className="font-semibold text-emerald-900 dark:text-emerald-300 flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          Dispensa legal aplicada automaticamente
                        </p>
                        {plan.isentos.map((ex) => (
                          <p key={ex.nomeDocumento} className="text-[11px] text-emerald-900 dark:text-emerald-200 leading-snug">
                            <strong>{ex.nomeDocumento}:</strong> {ex.motivo} ({ex.fundamentoLegal})
                          </p>
                        ))}
                      </div>
                    )}

                    <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                      Fontes legais: {plan.profile.fundamentosLegais.join(' · ')}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
