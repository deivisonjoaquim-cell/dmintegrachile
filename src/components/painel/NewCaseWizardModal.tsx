import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  CalendarClock,
  Check,
  ClipboardCheck,
  FileCheck2,
  Loader2,
  RotateCcw,
  ShieldCheck,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import type {
  Case,
  Client,
  Dependent,
  PaidConsultancyModality,
  UserProfile,
  UserRole,
  VisaCategory,
  VisaRequirement,
} from '../../types/domain';
import { CASE_TEMPLATES, PIPELINE_STAGES } from '../../data/seeds';
import { makeId, saveDocumentAudited } from '../../services/firestoreService';
import { translateAppError } from '../../services/errorService';
import { SafeDateInput } from '../shared/SafeDateInput';
import { formatDateBR } from '../../utils/formatters';
import {
  addDaysToIsoDate,
  PRIORIDADE_OPTIONS,
  STATUS_SERMIG_OPTIONS,
  TIPO_SERVICO_OPTIONS,
  type SelectOptionItem,
} from '../../utils/panelFieldCatalog';
import {
  buildInitialCaseChecklistItems,
  buildNewCasePayloadFromWizard,
  buildWizardSuggestedTitle,
  COMPOSICAO_FAMILIAR_OPTIONS,
  createInitialNewCaseWizardDraft,
  ESTRATEGIA_INICIAL_PRESETS,
  IMMIGRATION_ROUTE_PRESETS,
  resolveCasePresetDefaults,
  SITUACAO_MIGRATORIA_OPTIONS,
  validateNewCaseWizardStep,
  type CaseWizardStep,
  type FamilyCompositionOption,
  type ImmigrationRoutePresetId,
  type ImmigrationSituationOption,
  type NewCaseWizardDraft,
} from '../../utils/newCaseWizard';
import {
  QuickPresetInput,
  SelectableChipsField,
  SmartCombobox,
} from './SmartFieldControls';

export interface NewCaseWizardModalProps {
  open: boolean;
  onClose: () => void;
  role: UserRole;
  userProfile: UserProfile;
  clients: Client[];
  dependents: Dependent[];
  staffUsers: UserProfile[];
  visaCategories: VisaCategory[];
  visaRequirements: VisaRequirement[];
  defaultClientId?: string;
  onRefresh: () => Promise<void>;
  onCreated?: (caseId: string, clientId: string) => void;
  onSwitchToClientOnboarding?: () => void;
}

const STEP_META: Array<{ id: CaseWizardStep; label: string; shortDesc: string }> = [
  { id: 1, label: '1. Cliente & Contexto', shortDesc: 'Titular, situação e rota' },
  { id: 2, label: '2. Rota SERMIG & Título', shortDesc: 'Visto, modalidade e título' },
  { id: 3, label: '3. Prazos & Automações', shortDesc: 'Checklist, tarefas e agenda' },
];

export const NewCaseWizardModal: React.FC<NewCaseWizardModalProps> = ({
  open,
  onClose,
  role,
  userProfile,
  clients,
  dependents,
  staffUsers,
  visaCategories,
  visaRequirements,
  defaultClientId,
  onRefresh,
  onCreated,
  onSwitchToClientOnboarding,
}) => {
  const titleId = useId();
  const [step, setStep] = useState<CaseWizardStep>(1);
  const [draft, setDraft] = useState<NewCaseWizardDraft>(() =>
    createInitialNewCaseWizardDraft({
      defaultClientId,
      defaultConsultorId: userProfile.uid,
    }),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const activeClients = useMemo(
    () =>
      clients
        .filter((c) => !c.arquivado)
        .sort((a, b) => (a.nomeCompleto || '').localeCompare(b.nomeCompleto || '', 'pt-BR')),
    [clients],
  );

  const selectedClient = useMemo(
    () => activeClients.find((c) => c.id === draft.clientId) || null,
    [activeClients, draft.clientId],
  );

  const clientDependents = useMemo(
    () => (selectedClient ? dependents.filter((d) => d.clientId === selectedClient.id) : []),
    [dependents, selectedClient],
  );

  const selectedTemplate = useMemo(
    () => CASE_TEMPLATES.find((t) => t.id === draft.templateId) || CASE_TEMPLATES[0],
    [draft.templateId],
  );

  const selectedVisa = useMemo(
    () => visaCategories.find((v) => v.id === draft.visaCategoryId),
    [visaCategories, draft.visaCategoryId],
  );

  const clientOptions = useMemo<SelectOptionItem[]>(
    () =>
      activeClients.map((c) => ({
        value: c.id,
        label: c.nomeCompleto,
        hint: [c.email, c.cpf || 'CPF pendente'].filter(Boolean).join(' · '),
        group: c.portalLiberado ? 'Portal liberado' : 'Portal pendente',
      })),
    [activeClients],
  );

  const templateOptions = useMemo<SelectOptionItem[]>(
    () =>
      CASE_TEMPLATES.map((t) => ({
        value: t.id,
        label: t.nome,
        hint: t.descricao,
        group: t.tipoServico,
      })),
    [],
  );

  const visaOptions = useMemo<SelectOptionItem[]>(
    () =>
      visaCategories
        .filter((v) => v.ativo !== false)
        .map((v) => ({
          value: v.id,
          label: `${v.codigo} — ${v.nomePortugues}`,
          hint: v.nomeEspanhol,
          group: v.permiteDentroChile === 'Sim' ? 'Permite no Chile' : 'Protocolo do Exterior',
        })),
    [visaCategories],
  );

  const pipelineOptions = useMemo<SelectOptionItem[]>(
    () =>
      PIPELINE_STAGES.map((st) => ({
        value: String(st.numero),
        label: `${st.numero}. ${st.nome}`,
      })),
    [],
  );

  const staffOptions = useMemo<SelectOptionItem[]>(() => {
    const active = staffUsers.filter((u) => u.status === 'ativo');
    const items = active.map((u) => ({
      value: u.uid,
      label: u.nome || u.email,
      group: u.role === 'admin' ? 'Direção / Admin' : 'Consultores',
    }));
    if (userProfile.uid && !items.some((i) => i.value === userProfile.uid)) {
      items.unshift({
        value: userProfile.uid,
        label: userProfile.nome || userProfile.email,
        group: 'Usuário atual',
      });
    }
    return items;
  }, [staffUsers, userProfile]);

  // Quantidade estimada de documentos no checklist com base na subcategoria e dependentes
  const checklistEstimateCount = useMemo(() => {
    const baseReqs = visaRequirements.filter(
      (r) => r.visaCategoryId === (draft.visaCategoryId || 'visa_15_mercosul'),
    );
    if (baseReqs.length === 0) return 0;
    if (!draft.incluirDependentesNoChecklist || clientDependents.length === 0) {
      return baseReqs.length;
    }
    const depReqs = visaRequirements.filter((r) => r.visaCategoryId === 'fluxo_dependente');
    const perDep = depReqs.length > 0 ? depReqs.length : baseReqs.length;
    return baseReqs.length + clientDependents.length * perDep;
  }, [visaRequirements, draft.visaCategoryId, draft.incluirDependentesNoChecklist, clientDependents.length]);

  // Reinicializa estado apenas na transição fechado -> aberto (evita resetar o preenchimento em refreshes em segundo plano)
  const wasOpenRef = useRef(false);
  useEffect(() => {
    const justOpened = open && !wasOpenRef.current;
    wasOpenRef.current = open;
    if (!justOpened) return;
    const preClient = activeClients.find((c) => c.id === defaultClientId) || null;
    const initial = createInitialNewCaseWizardDraft({
      defaultClientId: preClient?.id || '',
      defaultConsultorId: userProfile.uid,
      defaultModality: preClient?.modalidadeConsultoria || 'completa',
    });
    if (preClient) {
      const defaultVisa = visaCategories.find((v) => v.id === initial.visaCategoryId);
      initial.titulo = buildWizardSuggestedTitle(
        preClient.nomeCompleto,
        initial.tipoServico,
        defaultVisa,
      );
      initial.liberarPortalCaso = Boolean(preClient.portalLiberado);
    }
    setStep(1);
    setDraft(initial);
    setErrors({});
    setSubmitError(null);
    setSubmitting(false);
  }, [open, defaultClientId, activeClients, userProfile.uid, visaCategories]);

  // Lock body scroll & Escape handler while open
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, submitting, onClose]);

  if (!open) return null;

  const updateDraft = (patch: Partial<NewCaseWizardDraft>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
  };

  const handleSelectClient = (clientId: string) => {
    const cl = activeClients.find((c) => c.id === clientId);
    const depsCount = cl ? dependents.filter((d) => d.clientId === cl.id).length : 0;
    setErrors((prev) => {
      const next = { ...prev };
      delete next.clientId;
      return next;
    });
    setDraft((prev) => {
      const visa = visaCategories.find((v) => v.id === prev.visaCategoryId);
      const nextTitle =
        !prev.tituloManual && cl
          ? buildWizardSuggestedTitle(cl.nomeCompleto, prev.tipoServico, visa)
          : prev.titulo;
      return {
        ...prev,
        clientId,
        modalidadeConsultoria: cl?.modalidadeConsultoria || prev.modalidadeConsultoria,
        liberarPortalCaso: cl ? Boolean(cl.portalLiberado) : prev.liberarPortalCaso,
        composicaoFamiliar:
          depsCount > 1
            ? 'Família com filhos'
            : depsCount === 1
              ? 'Casal'
              : prev.composicaoFamiliar,
        titulo: nextTitle,
      };
    });
  };

  const handleSelectRoutePreset = (presetId: ImmigrationRoutePresetId) => {
    const resolved = resolveCasePresetDefaults(presetId, CASE_TEMPLATES, visaCategories);
    const todayIso = new Date().toISOString().slice(0, 10);
    setDraft((prev) => {
      const cl = activeClients.find((c) => c.id === prev.clientId);
      const visa = visaCategories.find((v) => v.id === resolved.visaCategoryId);
      const nextTitle =
        !prev.tituloManual && cl
          ? buildWizardSuggestedTitle(cl.nomeCompleto, resolved.tipoServico, visa)
          : prev.titulo;
      return {
        ...prev,
        rotaPresetId: presetId,
        templateId: resolved.templateId,
        tipoServico: resolved.tipoServico,
        visaCategoryId: resolved.visaCategoryId,
        prioridade: resolved.prioridade,
        etapaPipeline: resolved.etapaPipeline,
        dataAlvoProtocolo: addDaysToIsoDate(todayIso, resolved.prazoSugeridoDias, todayIso),
        titulo: nextTitle,
      };
    });
  };

  const handleSelectTemplate = (templateId: string) => {
    const tpl = CASE_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) {
      updateDraft({ templateId });
      return;
    }
    const todayIso = new Date().toISOString().slice(0, 10);
    setDraft((prev) => {
      const cl = activeClients.find((c) => c.id === prev.clientId);
      const visa = visaCategories.find((v) => v.id === tpl.visaCategoryId);
      const nextTitle =
        !prev.tituloManual && cl
          ? buildWizardSuggestedTitle(cl.nomeCompleto, tpl.tipoServico, visa)
          : prev.titulo;
      return {
        ...prev,
        templateId: tpl.id,
        tipoServico: tpl.tipoServico,
        visaCategoryId: tpl.visaCategoryId,
        etapaPipeline: tpl.etapaInicial,
        prioridade: tpl.prioridade,
        dataAlvoProtocolo: addDaysToIsoDate(todayIso, tpl.prazoSugeridoDias || 45, todayIso),
        titulo: nextTitle,
      };
    });
  };

  const handleSelectTipoServico = (tipoServico: Case['tipoServico']) => {
    setDraft((prev) => {
      const cl = activeClients.find((c) => c.id === prev.clientId);
      const visa = visaCategories.find((v) => v.id === prev.visaCategoryId);
      const nextTitle =
        !prev.tituloManual && cl
          ? buildWizardSuggestedTitle(cl.nomeCompleto, tipoServico, visa)
          : prev.titulo;
      return { ...prev, tipoServico, titulo: nextTitle };
    });
  };

  const handleSelectVisaCategory = (visaCategoryId: string) => {
    setDraft((prev) => {
      const cl = activeClients.find((c) => c.id === prev.clientId);
      const visa = visaCategories.find((v) => v.id === visaCategoryId);
      const nextTitle =
        !prev.tituloManual && cl
          ? buildWizardSuggestedTitle(cl.nomeCompleto, prev.tipoServico, visa)
          : prev.titulo;
      return { ...prev, visaCategoryId, titulo: nextTitle };
    });
  };

  const handleRestoreSuggestedTitle = () => {
    const suggested = buildWizardSuggestedTitle(
      selectedClient?.nomeCompleto,
      draft.tipoServico,
      selectedVisa,
    );
    updateDraft({ titulo: suggested, tituloManual: false });
    setErrors((prev) => {
      const next = { ...prev };
      delete next.titulo;
      return next;
    });
  };

  const handleNextStep = () => {
    const stepErrors = validateNewCaseWizardStep(step, draft);
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      return;
    }
    setErrors({});
    if (step === 1) {
      // Garante título sugerido pronto ao entrar na Etapa 2
      if (!draft.titulo.trim() && selectedClient) {
        updateDraft({
          titulo: buildWizardSuggestedTitle(
            selectedClient.nomeCompleto,
            draft.tipoServico,
            selectedVisa,
          ),
          tituloManual: false,
        });
      }
      setStep(2);
    } else if (step === 2) {
      setStep(3);
    }
  };

  const handlePrevStep = () => {
    setErrors({});
    setSubmitError(null);
    if (step === 3) setStep(2);
    else if (step === 2) setStep(1);
  };

  const handleJumpToStep = (target: CaseWizardStep) => {
    if (target === step) return;
    if (target < step) {
      setErrors({});
      setStep(target);
      return;
    }
    // Valida etapas intermediárias ao avançar via cabeçalho
    for (let s = step; s < target; s++) {
      const err = validateNewCaseWizardStep(s as CaseWizardStep, draft);
      if (Object.keys(err).length > 0) {
        setErrors(err);
        setStep(s as CaseWizardStep);
        return;
      }
    }
    setErrors({});
    setStep(target);
  };

  const handleSubmit = async () => {
    const s1 = validateNewCaseWizardStep(1, draft);
    const s2 = validateNewCaseWizardStep(2, draft);
    const s3 = validateNewCaseWizardStep(3, draft);
    const combined = { ...s1, ...s2, ...s3 };
    if (Object.keys(combined).length > 0) {
      setErrors(combined);
      if (Object.keys(s1).length > 0) setStep(1);
      else if (Object.keys(s2).length > 0) setStep(2);
      else setStep(3);
      return;
    }
    if (!selectedClient) {
      setErrors({ clientId: 'Selecione o cliente titular para abrir o processo.' });
      setStep(1);
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const caseId = makeId('case');
      const nowIso = new Date().toISOString();
      const casePayload = buildNewCasePayloadFromWizard({
        caseId,
        draft,
        client: selectedClient,
        authorName: userProfile.nome || userProfile.email,
        nowIso,
      });

      await saveDocumentAudited(
        'cases',
        caseId,
        casePayload as unknown as Record<string, unknown>,
        true,
        role,
        'novo_caso_assistente',
      );

      // 1. Checklist documental padrão com cronograma reverso
      if (draft.gerarChecklistPadrao) {
        const docsToCreate = buildInitialCaseChecklistItems({
          caseId,
          clientId: selectedClient.id,
          visaCategoryId: draft.visaCategoryId || 'visa_15_mercosul',
          visaRequirements,
          dependents: clientDependents,
          targetProtocolDate: draft.dataAlvoProtocolo || addDaysToIsoDate(nowIso.slice(0, 10), 45),
          includeDependents: draft.incluirDependentesNoChecklist,
          makeDocId: () => makeId('doc'),
        });
        for (const docItem of docsToCreate) {
          await saveDocumentAudited(
            'caseDocuments',
            docItem.id,
            docItem as unknown as Record<string, unknown>,
            true,
            role,
            'checklist_assistente_caso',
          );
        }
      }

      // 2. Tarefas iniciais do template operacional
      if (draft.criarTarefasIniciais && selectedTemplate?.tarefasIniciais?.length) {
        for (const taskTitle of selectedTemplate.tarefasIniciais) {
          const tId = makeId('task');
          await saveDocumentAudited(
            'tasks',
            tId,
            {
              id: tId,
              titulo: taskTitle,
              caseId,
              clientId: selectedClient.id,
              responsavelId: draft.consultorId || userProfile.uid,
              prioridade: draft.prioridade,
              status: 'Pendente',
              createdAt: nowIso,
            },
            true,
            role,
            'tarefa_assistente_caso',
          );
        }
      }

      // 3. Prazo-alvo sugerido na agenda
      if (draft.criarPrazoSugerido && draft.dataAlvoProtocolo) {
        const dlId = makeId('dl');
        await saveDocumentAudited(
          'deadlines',
          dlId,
          {
            id: dlId,
            caseId,
            clientId: selectedClient.id,
            titulo: `Protocolo alvo SERMIG — ${selectedClient.nomeCompleto}`,
            tipo: 'Validade Documento',
            dataLimite: draft.dataAlvoProtocolo,
            concluido: false,
            observacoes: `Criado pelo Assistente de Novo Caso (${draft.tipoServico}).`,
          },
          true,
          role,
          'prazo_assistente_caso',
        );
      }

      await onRefresh();
      onCreated?.(caseId, selectedClient.id);
      onClose();
    } catch (err) {
      const translated = translateAppError(err, { path: 'cases' });
      setSubmitError(
        translated.actionHint
          ? `${translated.title}: ${translated.message} ${translated.actionHint}`
          : translated.message,
      );
    } finally {
      setSubmitting(false);
    }
  };

  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B1F33]/55 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-testid="new-case-wizard-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="bg-white dark:bg-[#0D1E31] border border-[#E5DFD2] dark:border-[#1C324B] rounded-2xl shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header fixo da modal */}
        <div className="px-5 py-4 border-b border-[#E5DFD2] dark:border-[#1C324B] bg-[#FAF9F6] dark:bg-[#0B192B] flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#8C6D14] dark:text-[#E5C76B]">
              <Briefcase className="w-3.5 h-3.5 shrink-0" />
              <span>Assistente Guiado · Abertura de Processo SERMIG</span>
            </div>
            <h2
              id={titleId}
              className="mt-0.5 text-base sm:text-lg font-bold text-[#0B1F33] dark:text-slate-100 leading-tight"
            >
              Assistente de Novo Caso
            </h2>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Fechar assistente de novo caso"
            className="p-1.5 rounded-lg border border-[#DDD6C7] dark:border-[#1C324B] bg-white dark:bg-[#11263D] text-[#4A5A6D] dark:text-slate-300 hover:text-[#0B1F33] dark:hover:text-white transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Barra de etapas (Stepper interativo) */}
        <nav
          aria-label="Etapas do assistente de novo caso"
          className="px-5 py-3 border-b border-[#ECE6DA] dark:border-[#1C324B] bg-white dark:bg-[#0D1E31] grid grid-cols-3 gap-2 shrink-0"
        >
          {STEP_META.map((item) => {
            const isActive = step === item.id;
            const isCompleted = step > item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleJumpToStep(item.id)}
                className={`text-left px-3 py-2 rounded-xl border transition-colors ${
                  isActive
                    ? 'border-[#0B1F33] dark:border-[#E5C76B] bg-[#FAF9F6] dark:bg-[#11263D]'
                    : isCompleted
                      ? 'border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0D1E31] hover:bg-[#FAF9F6] dark:hover:bg-[#11263D]/60'
                      : 'border-[#ECE6DA] dark:border-[#1C324B]/80 bg-white dark:bg-[#0D1E31] opacity-70 hover:opacity-100'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span
                    className={`text-xs font-semibold truncate ${
                      isActive
                        ? 'text-[#0B1F33] dark:text-[#E5C76B]'
                        : 'text-[#334155] dark:text-slate-200'
                    }`}
                  >
                    {item.label}
                  </span>
                  {isCompleted && (
                    <Check className="w-3.5 h-3.5 text-[#1E7E34] dark:text-emerald-400 shrink-0" />
                  )}
                </div>
                <p className="text-[11px] text-[#4A5A6D] dark:text-slate-400 truncate mt-0.5 hidden sm:block">
                  {item.shortDesc}
                </p>
              </button>
            );
          })}
        </nav>

        {/* Conteúdo rolável da etapa atual */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {submitError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-800 dark:text-red-200 flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          {/* ================================================================= */}
          {/* ETAPA 1 — CLIENTE & CONTEXTO MIGRATÓRIO                           */}
          {/* ================================================================= */}
          {step === 1 && (
            <div className="space-y-5">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-[#0B1F33] dark:text-slate-100">
                    Cliente titular *
                  </label>
                  {onSwitchToClientOnboarding && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSwitchToClientOnboarding();
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8C6D14] dark:text-[#E5C76B] hover:underline"
                    >
                      <UserPlus className="w-3 h-3" />
                      Cadastrar novo cliente
                    </button>
                  )}
                </div>

                {activeClients.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#D5CEC0] dark:border-[#243B56] p-4 text-center space-y-2">
                    <p className="text-xs text-[#4A5A6D] dark:text-slate-400">
                      Nenhum cliente ativo cadastrado ainda. Cadastre o cliente titular antes de abrir o processo.
                    </p>
                    {onSwitchToClientOnboarding && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onSwitchToClientOnboarding();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white"
                        style={{ backgroundColor: 'var(--color-primary)' }}
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        Abrir Assistente de Cliente
                      </button>
                    )}
                  </div>
                ) : (
                  <SmartCombobox
                    value={draft.clientId}
                    onChange={handleSelectClient}
                    options={clientOptions}
                    allowCustom={false}
                    placeholder="Buscar cliente por nome, e-mail ou CPF..."
                    searchPlaceholder="Digite o nome ou e-mail do cliente..."
                    ariaLabel="Cliente titular"
                    error={errors.clientId}
                  />
                )}

                {selectedClient && (
                  <div className="rounded-xl border border-[#E5DFD2] dark:border-[#1C324B] bg-[#FAF9F6] dark:bg-[#0B192B] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <User className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C76B] shrink-0" />
                      <span className="font-semibold text-[#0B1F33] dark:text-slate-100 truncate">
                        {selectedClient.nomeCompleto}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#4A5A6D] dark:text-slate-400 tabular-nums">
                      <span>{selectedClient.email}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Portal: {selectedClient.portalLiberado ? 'Liberado' : selectedClient.statusAcessoPortal}
                      </span>
                      {clientDependents.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{clientDependents.length} dependente(s)</span>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <SelectableChipsField
                label="Situação migratória atual do cliente"
                value={draft.situacaoAtual}
                onChange={(val) =>
                  updateDraft({ situacaoAtual: val as ImmigrationSituationOption })
                }
                options={SITUACAO_MIGRATORIA_OPTIONS}
              />

              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
                  Rota migratória / objetivo principal (pré-configura o SERMIG na próxima etapa)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {IMMIGRATION_ROUTE_PRESETS.map((preset) => {
                    const active = draft.rotaPresetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleSelectRoutePreset(preset.id)}
                        className={`px-3.5 py-2.5 rounded-xl border text-left transition-colors ${
                          active
                            ? 'border-[#0B1F33] dark:border-[#E5C76B] bg-[#0B1F33] dark:bg-[#173557] text-white'
                            : 'border-[#DDD6C7] dark:border-[#1C324B] bg-white dark:bg-[#0B192B] text-[#0B1F33] dark:text-slate-100 hover:border-[#8C6D14]/60'
                        }`}
                      >
                        <p className="text-xs font-semibold leading-snug">{preset.label}</p>
                        <p
                          className={`text-[11px] mt-0.5 leading-snug ${
                            active ? 'text-slate-200' : 'text-[#4A5A6D] dark:text-slate-400'
                          }`}
                        >
                          {preset.hint}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5">
                <SelectableChipsField
                  label="Composição familiar no processo"
                  value={draft.composicaoFamiliar}
                  onChange={(val) =>
                    updateDraft({ composicaoFamiliar: val as FamilyCompositionOption })
                  }
                  options={COMPOSICAO_FAMILIAR_OPTIONS}
                />
                {clientDependents.length > 0 && (
                  <label className="flex items-center gap-2 text-xs text-[#334155] dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.incluirDependentesNoChecklist}
                      onChange={(e) =>
                        updateDraft({ incluirDependentesNoChecklist: e.target.checked })
                      }
                      className="rounded border-[#D5CEC0] text-[#0B1F33] dark:text-slate-100 focus:ring-[#0B1F33]"
                    />
                    <span>
                      Incluir checklist de dependentes para{' '}
                      <strong>{clientDependents.map((d) => d.nomeCompleto).join(', ')}</strong>
                    </span>
                  </label>
                )}
              </div>
            </div>
          )}

          {/* ================================================================= */}
          {/* ETAPA 2 — ROTA SERMIG, MODALIDADE & TÍTULO                        */}
          {/* ================================================================= */}
          {step === 2 && (
            <div className="space-y-5">
              <div className="space-y-1.5">
                <SmartCombobox
                  label="Template Operacional (define etapas, tarefas e prazo sugerido)"
                  value={draft.templateId}
                  onChange={handleSelectTemplate}
                  options={templateOptions}
                  allowCustom={false}
                  searchPlaceholder="Buscar template operacional..."
                />
                {selectedTemplate && (
                  <p className="text-[11px] text-[#4A5A6D] dark:text-slate-400">
                    {selectedTemplate.descricao} · {selectedTemplate.tarefasIniciais.length} tarefa(s) padrão · prazo sugerido de{' '}
                    <span className="tabular-nums font-medium">{selectedTemplate.prazoSugeridoDias} dias</span>.
                  </p>
                )}
              </div>

              <SelectableChipsField
                label="Tipo de serviço migratório *"
                value={draft.tipoServico}
                onChange={(val) => handleSelectTipoServico(val as Case['tipoServico'])}
                options={TIPO_SERVICO_OPTIONS.map((v) => ({ value: v, label: v }))}
              />

              <div className="space-y-1.5">
                <SmartCombobox
                  label="Subcategoria de Visto SERMIG"
                  value={draft.visaCategoryId}
                  onChange={handleSelectVisaCategory}
                  options={visaOptions}
                  allowCustom={false}
                  searchPlaceholder="Buscar por código ou nome do visto (ex.: Mercosul, Trabalho)..."
                />
                {selectedVisa && (
                  <p className="text-[11px] text-[#4A5A6D] dark:text-slate-400 tabular-nums">
                    {selectedVisa.permiteDentroChile === 'Sim'
                      ? 'Permite protocolo dentro do Chile'
                      : selectedVisa.permiteDentroChile === 'Condicional'
                        ? 'Protocolo dentro do Chile sujeito a condição legal'
                        : 'Exige protocolo fora do Chile (exterior)'}
                    {' · '}
                    {selectedVisa.permiteTrabalhar ? 'Permite trabalho' : 'Restrição laboral'}
                    {selectedVisa.vigenciaMeses > 0 ? ` · Vigência ${selectedVisa.vigenciaMeses} meses` : ''}
                    {selectedVisa.levaDefinitiva ? ' · Leva à Definitiva' : ''}
                  </p>
                )}
              </div>

              <SelectableChipsField
                label="Modalidade da consultoria contratada"
                value={draft.modalidadeConsultoria}
                onChange={(val) =>
                  updateDraft({ modalidadeConsultoria: val as PaidConsultancyModality })
                }
                options={[
                  { value: 'completa', label: 'Consultoria Completa' },
                  { value: 'orientativa', label: 'Consultoria Orientativa' },
                ]}
              />

              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="wizard-case-title"
                    className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300"
                  >
                    Título do processo *
                  </label>
                  {draft.tituloManual && (
                    <button
                      type="button"
                      onClick={handleRestoreSuggestedTitle}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#8C6D14] dark:text-[#E5C76B] hover:underline"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Restaurar sugestão
                    </button>
                  )}
                </div>
                <input
                  id="wizard-case-title"
                  type="text"
                  value={draft.titulo}
                  onChange={(e) => {
                    updateDraft({ titulo: e.target.value, tituloManual: true });
                    if (errors.titulo) {
                      setErrors((prev) => {
                        const next = { ...prev };
                        delete next.titulo;
                        return next;
                      });
                    }
                  }}
                  placeholder="Ex.: Mariana Almeida — Residência Temporal (Acordo Mercosul)"
                  className={`w-full px-3 py-2.5 rounded-lg border text-xs bg-white dark:bg-[#0B192B] text-[#0B1F33] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B1F33]/20 dark:focus:ring-[#E5C76B]/30 ${
                    errors.titulo
                      ? 'border-red-400 dark:border-red-600'
                      : 'border-[#D5CEC0] dark:border-[#243B56]'
                  }`}
                />
                {errors.titulo && (
                  <p className="text-[11px] text-red-600 dark:text-red-400">{errors.titulo}</p>
                )}
              </div>
            </div>
          )}

          {/* ================================================================= */}
          {/* ETAPA 3 — OPERAÇÃO, PRAZOS & AUTOMAÇÕES                           */}
          {/* ================================================================= */}
          {step === 3 && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <SelectableChipsField
                  label="Prioridade operacional"
                  value={draft.prioridade}
                  onChange={(val) => updateDraft({ prioridade: val as Case['prioridade'] })}
                  options={PRIORIDADE_OPTIONS}
                />
                <SelectableChipsField
                  label="Status inicial no SERMIG"
                  value={draft.statusSermig}
                  onChange={(val) => updateDraft({ statusSermig: val as Case['statusSermig'] })}
                  options={STATUS_SERMIG_OPTIONS.slice(0, 4)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <SmartCombobox
                  label="Etapa inicial no Pipeline (1 a 15)"
                  value={String(draft.etapaPipeline)}
                  onChange={(val) => updateDraft({ etapaPipeline: Number(val) || 2 })}
                  options={pipelineOptions}
                  allowCustom={false}
                  searchPlaceholder="Buscar etapa do pipeline..."
                  error={errors.etapaPipeline}
                />
                <SmartCombobox
                  label="Consultor responsável"
                  value={draft.consultorId}
                  onChange={(val) => updateDraft({ consultorId: val })}
                  options={staffOptions}
                  allowCustom={false}
                  placeholder="Selecionar consultor..."
                  searchPlaceholder="Buscar membro da equipe..."
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="wizard-target-protocol-date"
                    className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300"
                  >
                    Data-alvo de protocolo SERMIG (calcula cronograma reverso dos documentos)
                  </label>
                  <div className="flex items-center gap-1">
                    {[30, 45, 60, 90].map((days) => {
                      const targetIso = addDaysToIsoDate(todayIso, days, todayIso);
                      const isPicked = draft.dataAlvoProtocolo === targetIso;
                      return (
                        <button
                          key={days}
                          type="button"
                          onClick={() => updateDraft({ dataAlvoProtocolo: targetIso })}
                          className={`px-2 py-0.5 rounded-md border text-[11px] font-medium tabular-nums transition-colors ${
                            isPicked
                              ? 'border-[#0B1F33] dark:border-[#E5C76B] bg-[#0B1F33] dark:bg-[#173557] text-white'
                              : 'border-[#D5CEC0] dark:border-[#243B56] text-[#4A5A6D] dark:text-slate-300 hover:bg-[#FAF9F6] dark:hover:bg-[#11263D]'
                          }`}
                        >
                          +{days}d
                        </button>
                      );
                    })}
                  </div>
                </div>
                <SafeDateInput
                  id="wizard-target-protocol-date"
                  value={draft.dataAlvoProtocolo}
                  onChange={(val) => updateDraft({ dataAlvoProtocolo: val })}
                  className="w-full sm:w-64 px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0B192B] text-xs text-[#0B1F33] dark:text-slate-100 font-mono tabular-nums"
                />
                {errors.dataAlvoProtocolo && (
                  <p className="text-[11px] text-red-600 dark:text-red-400">
                    {errors.dataAlvoProtocolo}
                  </p>
                )}
              </div>

              <QuickPresetInput
                label="Observações internas e estratégia inicial"
                multiline
                rows={2}
                value={draft.observacoesInternas}
                onChange={(val) => updateDraft({ observacoesInternas: val })}
                placeholder="Clique em um modelo pronto ou registre detalhes específicos do caso..."
                presets={ESTRATEGIA_INICIAL_PRESETS}
              />

              {/* Automações iniciais */}
              <div className="rounded-xl border border-[#E5DFD2] dark:border-[#1C324B] bg-[#FAF9F6] dark:bg-[#0B192B] p-4 space-y-2.5">
                <p className="text-xs font-semibold text-[#0B1F33] dark:text-slate-100">
                  Automações ao criar este processo
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.gerarChecklistPadrao}
                      onChange={(e) => updateDraft({ gerarChecklistPadrao: e.target.checked })}
                      className="mt-0.5 rounded border-[#D5CEC0] text-[#0B1F33] dark:text-slate-100"
                    />
                    <span className="text-[#334155] dark:text-slate-200 leading-snug">
                      <span className="font-semibold inline-flex items-center gap-1">
                        <FileCheck2 className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C76B]" />
                        Checklist documental
                      </span>
                      <span className="block text-[11px] text-[#4A5A6D] dark:text-slate-400 tabular-nums">
                        {checklistEstimateCount > 0
                          ? `${checklistEstimateCount} documento(s) com datas sugeridas`
                          : 'Nenhum requisito padrão para esta subcategoria'}
                      </span>
                    </span>
                  </label>

                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.criarTarefasIniciais}
                      onChange={(e) => updateDraft({ criarTarefasIniciais: e.target.checked })}
                      className="mt-0.5 rounded border-[#D5CEC0] text-[#0B1F33] dark:text-slate-100"
                    />
                    <span className="text-[#334155] dark:text-slate-200 leading-snug">
                      <span className="font-semibold inline-flex items-center gap-1">
                        <ClipboardCheck className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C76B]" />
                        Tarefas iniciais do template
                      </span>
                      <span className="block text-[11px] text-[#4A5A6D] dark:text-slate-400 tabular-nums">
                        {selectedTemplate?.tarefasIniciais?.length || 0} tarefa(s) na agenda da equipe
                      </span>
                    </span>
                  </label>

                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.criarPrazoSugerido}
                      onChange={(e) => updateDraft({ criarPrazoSugerido: e.target.checked })}
                      className="mt-0.5 rounded border-[#D5CEC0] text-[#0B1F33] dark:text-slate-100"
                    />
                    <span className="text-[#334155] dark:text-slate-200 leading-snug">
                      <span className="font-semibold inline-flex items-center gap-1">
                        <CalendarClock className="w-3.5 h-3.5 text-[#8C6D14] dark:text-[#E5C76B]" />
                        Prazo-alvo de protocolo
                      </span>
                      <span className="block text-[11px] text-[#4A5A6D] dark:text-slate-400 tabular-nums">
                        {draft.dataAlvoProtocolo
                          ? `Agendado para ${formatDateBR(draft.dataAlvoProtocolo)}`
                          : 'Defina uma data-alvo acima'}
                      </span>
                    </span>
                  </label>

                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.liberarPortalCaso}
                      disabled={!selectedClient?.portalLiberado}
                      onChange={(e) => updateDraft({ liberarPortalCaso: e.target.checked })}
                      className="mt-0.5 rounded border-[#D5CEC0] text-[#0B1F33] dark:text-slate-100 disabled:opacity-50"
                    />
                    <span className="text-[#334155] dark:text-slate-200 leading-snug">
                      <span className="font-semibold inline-flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#1E7E34] dark:text-emerald-400" />
                        Exibir no Portal do Cliente
                      </span>
                      <span className="block text-[11px] text-[#4A5A6D] dark:text-slate-400">
                        {selectedClient?.portalLiberado
                          ? 'Visível imediatamente no Portal do titular'
                          : 'Libere o Portal do cliente primeiro para exibir'}
                      </span>
                    </span>
                  </label>
                </div>
              </div>

              {/* Resumo executivo de revisão antes de salvar */}
              <div className="rounded-xl border border-[#DDD6C7] dark:border-[#243B56] bg-white dark:bg-[#0D1E31] px-4 py-3 text-xs space-y-1">
                <p className="font-semibold text-[#0B1F33] dark:text-slate-100">
                  Resumo da abertura
                </p>
                <p className="text-[#4A5A6D] dark:text-slate-300 leading-relaxed">
                  <strong>{draft.titulo || 'Sem título'}</strong> · Cliente:{' '}
                  {selectedClient?.nomeCompleto || '—'} · {draft.tipoServico}
                  {selectedVisa ? ` (${selectedVisa.nomePortugues})` : ''} · Etapa{' '}
                  <span className="tabular-nums">{draft.etapaPipeline}/15</span> · Prioridade{' '}
                  <strong>{draft.prioridade}</strong>
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer fixo com navegação entre etapas */}
        <div className="px-5 py-3.5 border-t border-[#E5DFD2] dark:border-[#1C324B] bg-[#FAF9F6] dark:bg-[#0B192B] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            {step > 1 ? (
              <button
                type="button"
                disabled={submitting}
                onClick={handlePrevStep}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#11263D] text-xs font-semibold text-[#0B1F33] dark:text-slate-200 hover:bg-[#F3EFE6] dark:hover:bg-[#16304C] transition-colors whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Voltar
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="px-3.5 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#11263D] text-xs font-semibold text-[#4A5A6D] dark:text-slate-300 hover:text-[#0B1F33] dark:hover:text-white transition-colors whitespace-nowrap"
              >
                Cancelar
              </button>
            )}
            <span className="text-[11px] text-[#4A5A6D] dark:text-slate-400 tabular-nums hidden sm:inline">
              Etapa {step} de 3
            </span>
          </div>

          {step < 3 ? (
            <button
              type="button"
              onClick={handleNextStep}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white transition-opacity hover:opacity-95 whitespace-nowrap"
              style={{ backgroundColor: 'var(--color-primary)' }}
            >
              Avançar
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSubmit()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-60 whitespace-nowrap"
              style={{ backgroundColor: 'var(--color-primary)' }}
            >
              {submitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Criando caso...
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Criar Caso Migratório
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
