import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Plus,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import type {
  Case,
  CaseDocument,
  Client,
  Dependent,
  Lead,
  PaidConsultancyModality,
  UserProfile,
  UserRole,
  VisaCategory,
  VisaRequirement,
} from '../../types/domain';
import {
  makeId,
  saveDocumentAudited,
  setClientPortalAccessAudited,
} from '../../services/firestoreService';
import { toIsoDate } from '../../utils/formatters';
import { classifyClientEmailProvider } from '../../utils/clientEmailAuth';
import {
  CIDADES_UF_OPTIONS,
  ESCOLARIDADES_OPTIONS,
  ESTADOS_CIVIS_OPTIONS,
  NACIONALIDADES_OPTIONS,
  OBJETIVOS_CHILE_OPTIONS,
  ORIGENS_RENDA_OPTIONS,
  PARENTESCO_OPTIONS,
  PRIORIDADE_OPTIONS,
  PROFISSOES_OPTIONS,
  TIPO_SERVICO_OPTIONS,
  suggestCaseTitle,
  validateOnboardingWizardStep,
  type OnboardingWizardDraft,
} from '../../utils/panelFieldCatalog';
import { SelectableChipsField, SmartCombobox } from './SmartFieldControls';
import { SafeDateInput } from '../shared/SafeDateInput';
import {
  buildDependentDocumentPlan,
  calculateDependentAge,
} from '../../utils/dependentDocumentRules';
import {
  buildDiagnosticNotesForClient,
  extractDependentsFromDiagnosticAnswers,
  resolveVisaCategoryForLead,
} from '../../utils/leadConversionHelpers';
import { summarizeLeadDiagnosticIntelligence } from '../../utils/diagnosticWorkflowHelpers';

export interface ClientCaseOnboardingWizardProps {
  open: boolean;
  onClose: () => void;
  role: UserRole;
  userProfile: UserProfile;
  staffUsers: UserProfile[];
  visaCategories: VisaCategory[];
  visaRequirements: VisaRequirement[];
  initialLead?: Lead | null;
  existingClients?: Client[];
  onCompleted: (result: { clientId: string; caseId?: string }) => void | Promise<void>;
}

interface DraftDependent {
  id: string;
  nomeCompleto: string;
  parentesco: Dependent['parentesco'];
  dataNascimento?: string;
  idade?: number;
  estudante?: boolean;
  possuiDeficiencia?: boolean;
  nacionalidade: string;
  passaporteNumero: string;
  viajaComAmbosOsPais?: boolean;
  possuiGuardaUnica?: boolean;
}

function buildInitialDraft(
  visaCategories: VisaCategory[],
  userProfile: UserProfile,
  initialLead?: Lead | null,
): OnboardingWizardDraft {
  const defaultVisa = initialLead
    ? resolveVisaCategoryForLead(initialLead, visaCategories)
    : visaCategories.find(
        (v) => v.codigo === '15' || v.nomePortugues.toLowerCase().includes('mercosul'),
      ) || visaCategories[0];

  const nome = initialLead?.nome || '';
  const tipoServico: Case['tipoServico'] = 'Residência Temporal';
  const ans = initialLead?.respostasTriagem;
  const nacionalidade =
    ans?.nacionalidadeBrasileira === false
      ? ans.segundaNacionalidadeQual?.trim() || 'Estrangeira'
      : 'Brasileira';
  const escolaridadeMap: Record<string, string> = {
    medio_tecnico: 'Ensino Médio / Técnico',
    superior: 'Ensino Superior Completo',
    pos_mestrado_doutorado: 'Pós-graduação / Mestrado / Doutorado',
  };
  const escolaridade =
    ans?.escolaridadeNivel && escolaridadeMap[ans.escolaridadeNivel]
      ? escolaridadeMap[ans.escolaridadeNivel]
      : '';

  return {
    nomeCompleto: nome,
    email: initialLead?.email || '',
    whatsapp: initialLead?.whatsapp || '',
    cpf: '',
    dataNascimento: ans?.dataNascimentoTitular || '',
    cidadeUf: initialLead?.cidadeUf || '',
    nacionalidade,
    estadoCivil: ans?.estadoCivilTitular || '',
    profissao: '',
    escolaridade,
    origemRenda: '',
    objetivoChile: initialLead?.interesse || 'Morar e trabalhar no Chile (Acordo Mercosul)',
    preferenciaContato: 'WhatsApp',
    passaporteNumero: '',
    passaporteValidade: '',
    criarProcesso: true,
    tipoServico,
    visaCategoryId: defaultVisa?.id || '',
    tituloProcesso: suggestCaseTitle(nome, tipoServico, defaultVisa?.nomePortugues),
    modalidadeConsultoria: initialLead?.modalidadeInteresse || 'completa',
    prioridade: initialLead?.prioridade || 'Média',
    consultorId: userProfile.uid,
    liberarPortal: true,
    gerarChecklistInicial: true,
  };
}

export const ClientCaseOnboardingWizard: React.FC<ClientCaseOnboardingWizardProps> = ({
  open,
  onClose,
  role,
  userProfile,
  staffUsers,
  visaCategories,
  visaRequirements,
  initialLead,
  existingClients = [],
  onCompleted,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [draft, setDraft] = useState<OnboardingWizardDraft>(() =>
    buildInitialDraft(visaCategories, userProfile, initialLead),
  );
  const [manualTitleEdited, setManualTitleEdited] = useState(false);
  const [dependents, setDependents] = useState<DraftDependent[]>([]);
  const [depName, setDepName] = useState('');
  const [depParentesco, setDepParentesco] = useState<Dependent['parentesco']>('Cônjuge');
  const [depBirthDate, setDepBirthDate] = useState('');
  const [depNac, setDepNac] = useState('Brasileira');
  const [depPassport, setDepPassport] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const initializedKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open) {
      initializedKeyRef.current = null;
      return;
    }
    const openKey = `${initialLead?.id || 'manual'}`;
    if (initializedKeyRef.current === openKey) return;
    initializedKeyRef.current = openKey;

    setStep(1);
    setDraft(buildInitialDraft(visaCategories, userProfile, initialLead));
    setManualTitleEdited(false);

    const familyDeps: DraftDependent[] = extractDependentsFromDiagnosticAnswers(
      initialLead?.respostasTriagem,
    ).map((p) => ({
      id: makeId('dep'),
      nomeCompleto: p.nome,
      parentesco: p.parentesco,
      dataNascimento: p.dataNascimento || undefined,
      idade: p.idade,
      estudante: p.estudante,
      possuiDeficiencia: p.possuiDeficiencia,
      nacionalidade: p.nacionalidade || 'Brasileira',
      passaporteNumero: '',
      viajaComAmbosOsPais: p.viajaComAmbosOsPais,
      possuiGuardaUnica: p.possuiGuardaUnica,
    }));
    setDependents(familyDeps);
    setDepName('');
    setDepParentesco('Cônjuge');
    setDepBirthDate('');
    setDepNac('Brasileira');
    setDepPassport('');
    setErrors({});
    setSubmitError(null);
  }, [open, initialLead, visaCategories, userProfile]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, submitting, onClose]);

  const selectedVisa = useMemo(
    () => visaCategories.find((v) => v.id === draft.visaCategoryId),
    [visaCategories, draft.visaCategoryId],
  );

  const matchingReqsCount = useMemo(() => {
    if (!draft.visaCategoryId) return 0;
    return visaRequirements.filter((r) => r.visaCategoryId === draft.visaCategoryId).length;
  }, [visaRequirements, draft.visaCategoryId]);

  const staffOptions = useMemo(() => {
    const map = new Map<string, { value: string; label: string }>();
    staffUsers
      .filter((u) => u.status === 'ativo' && (u.role === 'admin' || u.role === 'consultor'))
      .forEach((u) => map.set(u.uid, { value: u.uid, label: u.nome || u.email }));
    if (userProfile?.uid && !map.has(userProfile.uid)) {
      map.set(userProfile.uid, {
        value: userProfile.uid,
        label: userProfile.nome || userProfile.email || 'Responsável atual',
      });
    }
    return Array.from(map.values());
  }, [staffUsers, userProfile]);

  const visaOptions = useMemo(
    () =>
      visaCategories
        .filter((v) => v.ativo !== false)
        .map((v) => ({
          value: v.id,
          label: v.nomePortugues,
          hint: v.codigo,
        })),
    [visaCategories],
  );

  const patchDraft = (partial: Partial<OnboardingWizardDraft>) => {
    setDraft((prev) => {
      const next = { ...prev, ...partial };
      if (
        !manualTitleEdited &&
        ('nomeCompleto' in partial || 'tipoServico' in partial || 'visaCategoryId' in partial)
      ) {
        const visa = visaCategories.find((v) => v.id === next.visaCategoryId);
        next.tituloProcesso = suggestCaseTitle(next.nomeCompleto, next.tipoServico, visa?.nomePortugues);
      }
      return next;
    });
  };

  const leadDiagIntel = useMemo(
    () => (initialLead ? summarizeLeadDiagnosticIntelligence(initialLead) : null),
    [initialLead],
  );

  if (!open) return null;

  const canReleasePortal = role === 'admin' || role === 'consultor';

  const handleNext = () => {
    const stepErrors = validateOnboardingWizardStep(step, draft);
    setErrors(stepErrors);
    if (Object.keys(stepErrors).length > 0) return;
    if (step < 3) setStep((s) => (s + 1) as 1 | 2 | 3);
  };

  const handleAddDependent = () => {
    if (!depName.trim()) return;
    const computedAge = calculateDependentAge({ dataNascimento: depBirthDate });
    setDependents((prev) => [
      ...prev,
      {
        id: makeId('dep'),
        nomeCompleto: depName.trim(),
        parentesco: depParentesco,
        dataNascimento: depBirthDate || undefined,
        idade: computedAge ?? undefined,
        nacionalidade: depNac.trim() || 'Brasileira',
        passaporteNumero: depPassport.trim(),
      },
    ]);
    setDepName('');
    setDepBirthDate('');
    setDepPassport('');
  };

  const handleFinish = async () => {
    const step1Errors = validateOnboardingWizardStep(1, draft);
    const step3Errors = validateOnboardingWizardStep(3, draft);
    const allErrors = { ...step1Errors, ...step3Errors };
    setErrors(allErrors);
    if (Object.keys(step1Errors).length > 0) {
      setStep(1);
      return;
    }
    if (Object.keys(step3Errors).length > 0) {
      setStep(3);
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const now = new Date().toISOString();
      const normalizedEmail = draft.email.trim().toLowerCase();
      const cleanPhone = (v: string) => v.replace(/\D/g, '');
      const matchedExisting = existingClients.find(
        (c) =>
          (initialLead?.convertedClientId && c.id === initialLead.convertedClientId) ||
          (normalizedEmail && c.email.trim().toLowerCase() === normalizedEmail) ||
          (cleanPhone(draft.whatsapp).length >= 8 && cleanPhone(c.whatsapp) === cleanPhone(draft.whatsapp)),
      );

      const { buildClientExtraDocumentsFromDiagnostic } = await import('../../utils/documentLegalizationCatalog');
      const extraDocsFromLead = initialLead?.respostasTriagem
        ? buildClientExtraDocumentsFromDiagnostic(initialLead.respostasTriagem)
        : [];

      const clientId = matchedExisting?.id || makeId('cli');
      const shouldReleasePortal = canReleasePortal && draft.liberarPortal;

      const newClient: Client = {
        ...(matchedExisting || {}),
        id: clientId,
        nomeCompleto: draft.nomeCompleto.trim(),
        cpf: draft.cpf.trim() || matchedExisting?.cpf || '',
        email: normalizedEmail,
        whatsapp: draft.whatsapp.trim(),
        dataNascimento: draft.dataNascimento?.trim() || matchedExisting?.dataNascimento || undefined,
        nacionalidade: draft.nacionalidade.trim() || matchedExisting?.nacionalidade || 'Brasileira',
        estadoCivil: draft.estadoCivil.trim() || matchedExisting?.estadoCivil || undefined,
        profissao: draft.profissao.trim() || matchedExisting?.profissao || undefined,
        escolaridade: draft.escolaridade.trim() || matchedExisting?.escolaridade || undefined,
        origemRenda: draft.origemRenda.trim() || matchedExisting?.origemRenda || undefined,
        enderecoCompleto: draft.cidadeUf.trim() || matchedExisting?.enderecoCompleto || undefined,
        objetivoChile: draft.objetivoChile.trim() || matchedExisting?.objetivoChile || undefined,
        preferenciaContato: draft.preferenciaContato,
        passaporte:
          draft.passaporteNumero.trim() || draft.passaporteValidade
            ? {
                numero: draft.passaporteNumero.trim() || undefined,
                validade: draft.passaporteValidade || undefined,
              }
            : matchedExisting?.passaporte,
        portalLiberado: shouldReleasePortal || Boolean(matchedExisting?.portalLiberado),
        statusAcessoPortal:
          shouldReleasePortal || matchedExisting?.portalLiberado ? 'Liberado' : 'Não solicitado',
        modalidadeConsultoria: draft.modalidadeConsultoria,
        arquivado: false,
        lgpdAceito: initialLead?.lgpdAceito ?? matchedExisting?.lgpdAceito,
        lgpdAceitoEm: initialLead?.lgpdData ?? matchedExisting?.lgpdAceitoEm,
        lgpdVersao: initialLead?.lgpdVersao ?? matchedExisting?.lgpdVersao,
        observacoes:
          matchedExisting?.observacoes ||
          (initialLead ? buildDiagnosticNotesForClient(initialLead) : undefined),
        documentosExtrasPlanejados:
          matchedExisting?.documentosExtrasPlanejados && matchedExisting.documentosExtrasPlanejados.length > 0
            ? matchedExisting.documentosExtrasPlanejados
            : extraDocsFromLead.length > 0
              ? extraDocsFromLead
              : undefined,
        createdAt: matchedExisting?.createdAt || now,
        updatedAt: now,
      };

      await saveDocumentAudited(
        'clients',
        clientId,
        newClient as unknown as Record<string, unknown>,
        !matchedExisting,
        role,
        matchedExisting ? 'cliente_assistente_atualizado' : 'cliente_assistente',
      );

      if (shouldReleasePortal) {
        try {
          await setClientPortalAccessAudited({
            client: newClient,
            portalLiberado: true,
            modalidadeConsultoria: draft.modalidadeConsultoria,
            role,
          });
        } catch {
          // Portal flag is already persisted on the client record; linking completes automatically on login.
        }
      }

      const savedDeps: Dependent[] = [];
      for (const dep of dependents) {
        const depRecord: Dependent = {
          id: dep.id,
          clientId,
          nomeCompleto: dep.nomeCompleto,
          parentesco: dep.parentesco,
          dataNascimento: dep.dataNascimento || undefined,
          idade: dep.idade,
          estudante: dep.estudante,
          possuiDeficiencia: dep.possuiDeficiencia,
          nacionalidade: dep.nacionalidade,
          passaporteNumero: dep.passaporteNumero || undefined,
          viajaComAmbosOsPais: dep.viajaComAmbosOsPais,
          possuiGuardaUnica: dep.possuiGuardaUnica,
        };
        await saveDocumentAudited(
          'dependents',
          dep.id,
          depRecord as unknown as Record<string, unknown>,
          true,
          role,
          'dependente_assistente',
        );
        savedDeps.push(depRecord);
      }

      let createdCaseId: string | undefined;
      if (draft.criarProcesso) {
        const newCaseId = makeId('case');
        createdCaseId = newCaseId;
        const newCase: Case = {
          id: newCaseId,
          titulo: draft.tituloProcesso.trim(),
          clientId,
          consultorId: draft.consultorId || userProfile.uid,
          tipoServico: draft.tipoServico,
          visaCategoryId: draft.visaCategoryId || undefined,
          subcategoriaIa: selectedVisa?.nomePortugues,
          etapaPipeline: 1,
          statusSermig: 'Não protocolado',
          portalLiberado: shouldReleasePortal || Boolean(matchedExisting?.portalLiberado),
          modalidadeConsultoria: draft.modalidadeConsultoria,
          relatorioViabilidadeLiberado: false,
          prioridade: draft.prioridade,
          dataContrato: toIsoDate(new Date()),
          createdAt: now,
          updatedAt: now,
        };

        await saveDocumentAudited(
          'cases',
          newCaseId,
          newCase as unknown as Record<string, unknown>,
          true,
          role,
          'processo_assistente',
        );

        if (draft.gerarChecklistInicial && draft.visaCategoryId) {
          const reqs = visaRequirements.filter((r) => r.visaCategoryId === draft.visaCategoryId);
          for (const req of reqs) {
            const docId = makeId('cdoc');
            const caseDoc: CaseDocument = {
              id: docId,
              caseId: newCaseId,
              clientId,
              pessoa: 'Titular',
              visaRequirementId: req.id,
              nomeDocumento: req.nomeDocumento,
              categoriaDoc: req.categoriaDoc,
              etapaEsteira: '1 Aguardando Envio',
              ordemEmissao: req.ordemPrioridadeEmissao || 1,
              obrigatorio: req.obrigatorio,
              peso: req.peso,
              orgaoEmissor: req.orgaoEmissor,
              apostilado: false,
              traduzido: false,
              exigeApostila: req.exigeApostila,
              exigeTraducao: req.exigeTraducao,
              validadeDias: req.validadeDias,
              status: 'Pendente',
              versao: 1,
              updatedAt: now,
            };
            await saveDocumentAudited(
              'caseDocuments',
              docId,
              caseDoc as unknown as Record<string, unknown>,
              true,
              role,
              'checklist_inicial',
            );
          }

          if (savedDeps.length > 0) {
            const { buildMissingDependentCaseDocuments } = await import('../../utils/dependentDocumentRules');
            for (const depRecord of savedDeps) {
              const depDocs = buildMissingDependentCaseDocuments({
                dependent: depRecord,
                activeCase: { id: newCaseId, clientId },
                existingDocs: [],
                makeIdFn: makeId,
                dispensaTraducaoMercosul: draft.visaCategoryId === 'visa_15_mercosul',
              });
              for (const depDoc of depDocs) {
                await saveDocumentAudited(
                  'caseDocuments',
                  depDoc.id,
                  depDoc as unknown as Record<string, unknown>,
                  true,
                  role,
                  'checklist_dependente_assistente',
                );
              }
            }
          }
        }
      }

      if (initialLead) {
        await saveDocumentAudited(
          'leads',
          initialLead.id,
          {
            ...initialLead,
            statusFunil: 'Fechado',
            primeiroContatoEm: initialLead.primeiroContatoEm || now,
            convertedClientId: clientId,
            convertedCaseId: createdCaseId,
          } as unknown as Record<string, unknown>,
          false,
          role,
          'conversao_lead_assistente',
          initialLead,
        );
      }

      await onCompleted({ clientId, caseId: createdCaseId });
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Não foi possível concluir o cadastro.');
    } finally {
      setSubmitting(false);
    }
  };

  const stepsMeta = [
    { num: 1 as const, label: '1. Titular & Contato' },
    { num: 2 as const, label: '2. Perfil & Família' },
    { num: 3 as const, label: '3. Processo & Portal' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1F33]/50 backdrop-blur-[1px] no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Assistente de Novo Cliente e Processo"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[90vh] bg-white dark:bg-[#0D1E31] border border-[#E5DFD2] dark:border-[#1C324B] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <header className="px-6 py-4 border-b border-[#E5DFD2] dark:border-[#1C324B] bg-[#FAF9F6] dark:bg-[#0B192B] flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#0B1F33] dark:bg-[#16304C] text-[#E5C76B] flex items-center justify-center shrink-0">
              <UserPlus className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-[#0B1F33] dark:text-slate-100">
                {initialLead ? `Converter Lead: ${initialLead.nome}` : 'Assistente de Novo Cliente & Processo'}
              </h2>
              <p className="text-xs text-[#4A5A6D] dark:text-slate-400">
                Preenchimento guiado com listas selecionáveis e criação automática de checklist.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Fechar assistente"
            className="p-1.5 rounded-lg border border-[#E5DFD2] dark:border-[#1C324B] bg-white dark:bg-[#11263D] text-[#4A5A6D] dark:text-slate-300 hover:text-[#0B1F33] dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Stepper */}
        <div className="px-6 py-3 border-b border-[#ECE6DA] dark:border-[#1C324B] bg-white dark:bg-[#0D1E31] flex items-center gap-2 overflow-x-auto">
          {stepsMeta.map((s, idx) => {
            const active = step === s.num;
            const completed = step > s.num;
            return (
              <React.Fragment key={s.num}>
                <button
                  type="button"
                  onClick={() => {
                    if (s.num <= step) setStep(s.num);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#0B1F33] text-white dark:bg-[#E5C76B] dark:text-[#0B1F33]'
                      : completed
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                        : 'text-slate-500 dark:text-slate-400 bg-[#FAF9F6] dark:bg-[#11263D]'
                  }`}
                >
                  {completed && <Check className="w-3.5 h-3.5 shrink-0" />}
                  <span>{s.label}</span>
                </button>
                {idx < stepsMeta.length - 1 && (
                  <span className="h-px flex-1 min-w-4 bg-[#E5DFD2] dark:bg-[#1C324B]" aria-hidden="true" />
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {submitError && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-xs text-red-800 dark:text-red-300"
            >
              {submitError}
            </div>
          )}

          {initialLead && leadDiagIntel?.hasDiagnostic && (
            <div
              data-testid="wizard-diagnostic-carryover"
              className="px-3.5 py-2.5 rounded-xl border border-[#DDD6C7] dark:border-[#243B56] bg-[#FAF9F6] dark:bg-[#0B192B] text-xs space-y-1"
            >
              <p className="font-semibold text-[#0B1F33] dark:text-slate-100">
                Dados importados do Diagnóstico
                {typeof initialLead.notaViabilidade === 'number' ? (
                  <span className="font-mono tabular-nums text-[#0F3D91] dark:text-[#60A5FA]">
                    {' '}· Viabilidade {Math.round(initialLead.notaViabilidade)}/100
                  </span>
                ) : null}
              </p>
              <p className="text-[11px] text-[#4A5A6D] dark:text-slate-300 leading-relaxed tabular-nums">
                Rota sugerida: <strong>{initialLead.subcategoriaSugerida || selectedVisa?.nomePortugues || 'A definir'}</strong>
                {' · '}Dependentes importados: <strong>{dependents.length}</strong>
                {leadDiagIntel.extraDocsCount > 0 ? (
                  <>
                    {' · '}Plano de legalização: <strong>{leadDiagIntel.extraDocsCount} doc(s) extra(s)</strong>
                  </>
                ) : null}
                {leadDiagIntel.thirdCountryResidency ? (
                  <>
                    {' · '}3º país (5 anos): <strong>{leadDiagIntel.thirdCountryNames || 'Sim'}</strong>
                  </>
                ) : null}
              </p>
              {leadDiagIntel.riskFlags.length > 0 && (
                <p className="text-[11px] text-amber-800 dark:text-amber-300">
                  Alertas da triagem: {leadDiagIntel.riskFlags.join(' · ')}
                </p>
              )}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2 space-y-1">
                  <label className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
                    Nome completo do titular *
                  </label>
                  <input
                    type="text"
                    value={draft.nomeCompleto}
                    onChange={(e) => patchDraft({ nomeCompleto: e.target.value })}
                    placeholder="Ex.: Mariana Oliveira Costa"
                    className={`w-full px-3 py-2 rounded-lg border text-xs bg-white dark:bg-[#0B192B] text-[#0B1F33] dark:text-slate-100 ${
                      errors.nomeCompleto
                        ? 'border-red-400 dark:border-red-600'
                        : 'border-[#D5CEC0] dark:border-[#243B56]'
                    }`}
                  />
                  {errors.nomeCompleto && (
                    <p className="text-[11px] text-red-600 dark:text-red-400">{errors.nomeCompleto}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
                    E-mail de acesso ao Portal *
                  </label>
                  <input
                    type="email"
                    value={draft.email}
                    onChange={(e) => patchDraft({ email: e.target.value })}
                    placeholder="cliente@email.com (Gmail, Outlook, iCloud, corporativo...)"
                    className={`w-full px-3 py-2 rounded-lg border text-xs bg-white dark:bg-[#0B192B] text-[#0B1F33] dark:text-slate-100 ${
                      errors.email
                        ? 'border-red-400 dark:border-red-600'
                        : 'border-[#D5CEC0] dark:border-[#243B56]'
                    }`}
                  />
                  {errors.email ? (
                    <p className="text-[11px] text-red-600 dark:text-red-400">{errors.email}</p>
                  ) : (
                    (() => {
                      const providerInfo = classifyClientEmailProvider(draft.email);
                      return (
                        <p
                          className={`text-[10px] leading-snug ${
                            providerInfo.isValid && !providerInfo.isGoogleDomain
                              ? 'text-[#8C6D14] dark:text-[#E5C77B]'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {providerInfo.adminHint}
                        </p>
                      );
                    })()
                  )}
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
                    WhatsApp com DDD *
                  </label>
                  <input
                    type="tel"
                    value={draft.whatsapp}
                    onChange={(e) => patchDraft({ whatsapp: e.target.value })}
                    placeholder="+55 11 99999-0000"
                    className={`w-full px-3 py-2 rounded-lg border text-xs bg-white dark:bg-[#0B192B] text-[#0B1F33] dark:text-slate-100 ${
                      errors.whatsapp
                        ? 'border-red-400 dark:border-red-600'
                        : 'border-[#D5CEC0] dark:border-[#243B56]'
                    }`}
                  />
                  {errors.whatsapp && (
                    <p className="text-[11px] text-red-600 dark:text-red-400">{errors.whatsapp}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
                    CPF (opcional agora)
                  </label>
                  <input
                    type="text"
                    value={draft.cpf}
                    onChange={(e) => patchDraft({ cpf: e.target.value })}
                    placeholder="000.000.000-00"
                    className="w-full px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] text-xs bg-white dark:bg-[#0B192B] text-[#0B1F33] dark:text-slate-100 font-mono tabular-nums"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
                    Data de nascimento (opcional)
                  </label>
                  <SafeDateInput
                    aria-label="Data de nascimento do titular"
                    value={draft.dataNascimento || ''}
                    onChange={(val) => patchDraft({ dataNascimento: val })}
                    className="w-full px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] text-xs bg-white dark:bg-[#0B192B] text-[#0B1F33] dark:text-slate-100 font-mono tabular-nums"
                  />
                </div>

                <div className="sm:col-span-2">
                  <SmartCombobox
                    label="Nacionalidade"
                    value={draft.nacionalidade}
                    onChange={(v) => patchDraft({ nacionalidade: v })}
                    options={NACIONALIDADES_OPTIONS}
                    placeholder="Selecionar nacionalidade..."
                  />
                </div>

                <div className="sm:col-span-2">
                  <SmartCombobox
                    label="Cidade / Estado ou Região atual"
                    value={draft.cidadeUf}
                    onChange={(v) => patchDraft({ cidadeUf: v })}
                    options={CIDADES_UF_OPTIONS}
                    placeholder="Selecionar cidade (Brasil ou Chile)..."
                    customPlaceholder="Ex.: Campinas/SP ou Valdivia (Chile)"
                  />
                </div>
              </div>

              <SelectableChipsField
                label="Canal preferido de atendimento"
                value={draft.preferenciaContato}
                onChange={(v) =>
                  patchDraft({ preferenciaContato: v as OnboardingWizardDraft['preferenciaContato'] })
                }
                options={[
                  { value: 'WhatsApp', label: 'WhatsApp' },
                  { value: 'E-mail', label: 'E-mail' },
                  { value: 'Ligação', label: 'Ligação' },
                ]}
              />
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <SelectableChipsField
                label="Estado civil"
                value={draft.estadoCivil}
                onChange={(v) => patchDraft({ estadoCivil: v })}
                options={ESTADOS_CIVIS_OPTIONS}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <SmartCombobox
                  label="Profissão / Área de atuação"
                  value={draft.profissao}
                  onChange={(v) => patchDraft({ profissao: v })}
                  options={PROFISSOES_OPTIONS}
                  placeholder="Buscar profissão..."
                />
                <SmartCombobox
                  label="Escolaridade"
                  value={draft.escolaridade}
                  onChange={(v) => patchDraft({ escolaridade: v })}
                  options={ESCOLARIDADES_OPTIONS}
                  allowCustom={false}
                  placeholder="Selecionar escolaridade..."
                />
                <SmartCombobox
                  label="Origem principal de renda"
                  value={draft.origemRenda}
                  onChange={(v) => patchDraft({ origemRenda: v })}
                  options={ORIGENS_RENDA_OPTIONS}
                  placeholder="Selecionar origem de renda..."
                />
                <SmartCombobox
                  label="Objetivo principal no Chile"
                  value={draft.objetivoChile}
                  onChange={(v) => patchDraft({ objetivoChile: v })}
                  options={OBJETIVOS_CHILE_OPTIONS}
                  placeholder="Selecionar objetivo..."
                />
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
                    Número do Passaporte (opcional)
                  </label>
                  <input
                    type="text"
                    value={draft.passaporteNumero}
                    onChange={(e) => patchDraft({ passaporteNumero: e.target.value })}
                    placeholder="Ex.: FZ123456"
                    className="w-full px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] text-xs bg-white dark:bg-[#0B192B] text-[#0B1F33] dark:text-slate-100 font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
                    Validade do Passaporte
                  </label>
                  <SafeDateInput
                    aria-label="Validade do Passaporte"
                    value={draft.passaporteValidade}
                    onChange={(val) => patchDraft({ passaporteValidade: val })}
                    className="w-full px-3 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] text-xs bg-white dark:bg-[#0B192B] text-[#0B1F33] dark:text-slate-100 font-mono tabular-nums"
                  />
                </div>
              </div>

              {/* Dependentes rápidos com Data de Nascimento e Regras Etárias SERMIG */}
              <div className="pt-3 border-t border-[#ECE6DA] dark:border-[#1C324B] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#0B1F33] dark:text-slate-100">
                    Dependentes / Família ({dependents.length})
                  </p>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Data de nascimento define automaticamente o checklist SERMIG (Art. 74 Ley 21.325)
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    type="text"
                    value={depName}
                    onChange={(e) => setDepName(e.target.value)}
                    placeholder="Nome do dependente..."
                    className="sm:col-span-4 px-2.5 py-1.5 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] text-xs bg-white dark:bg-[#0B192B] text-[#0B1F33] dark:text-slate-100"
                  />
                  <select
                    aria-label="Parentesco do dependente"
                    value={depParentesco}
                    onChange={(e) => setDepParentesco(e.target.value as Dependent['parentesco'])}
                    className="sm:col-span-3 px-2.5 py-1.5 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] text-xs bg-white dark:bg-[#0B192B] text-[#0B1F33] dark:text-slate-100"
                  >
                    {PARENTESCO_OPTIONS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                  <SafeDateInput
                    aria-label="Data de nascimento do dependente"
                    title="Data de nascimento do dependente"
                    value={depBirthDate}
                    onChange={(val) => setDepBirthDate(val)}
                    className="sm:col-span-3 px-2.5 py-1.5 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] text-xs bg-white dark:bg-[#0B192B] text-[#0B1F33] dark:text-slate-100 font-mono tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={handleAddDependent}
                    disabled={!depName.trim()}
                    className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0B1F33] dark:bg-[#16304C] text-white text-xs font-semibold disabled:opacity-40 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Incluir
                  </button>
                </div>

                {dependents.length > 0 && (
                  <ul className="divide-y divide-[#ECE6DA] dark:divide-[#1C324B] border border-[#E5DFD2] dark:border-[#1C324B] rounded-xl overflow-hidden">
                    {dependents.map((d) => {
                      const depAge = calculateDependentAge({
                        dataNascimento: d.dataNascimento,
                        idade: d.idade,
                      });
                      const depPlan = buildDependentDocumentPlan({
                        nomeCompleto: d.nomeCompleto,
                        parentesco: d.parentesco,
                        dataNascimento: d.dataNascimento,
                        idade: d.idade,
                        estudante: d.estudante,
                        possuiDeficiencia: d.possuiDeficiencia,
                        nacionalidade: d.nacionalidade,
                        viajaComAmbosOsPais: d.viajaComAmbosOsPais,
                        possuiGuardaUnica: d.possuiGuardaUnica,
                      });

                      return (
                        <li
                          key={d.id}
                          className="px-3 py-2.5 space-y-1.5 text-xs bg-[#FAF9F6] dark:bg-[#0B192B]"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="truncate text-[#0B1F33] dark:text-slate-100 font-medium">
                              {d.nomeCompleto}{' '}
                              <span className="text-slate-500 dark:text-slate-400 font-normal">
                                · {d.parentesco}
                                {depAge !== null ? ` · ${depAge} anos` : ''}
                                {d.possuiDeficiencia ? ' · Deficiência (Art. 74)' : ''}
                                {d.passaporteNumero ? ` · Passaporte ${d.passaporteNumero}` : ''}
                              </span>
                            </span>
                            <div className="flex items-center gap-2 shrink-0">
                              <SafeDateInput
                                aria-label={`Data de nascimento de ${d.nomeCompleto}`}
                                value={d.dataNascimento || ''}
                                onChange={(val) => {
                                  const nextAge = calculateDependentAge({ dataNascimento: val });
                                  setDependents((prev) =>
                                    prev.map((item) =>
                                      item.id === d.id
                                        ? { ...item, dataNascimento: val || undefined, idade: nextAge ?? undefined }
                                        : item,
                                    ),
                                  );
                                }}
                                className="w-36 px-2 py-1 rounded-md border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#0D1422] text-[11px] text-[#0B1F33] dark:text-slate-100 font-mono tabular-nums"
                              />
                              <button
                                type="button"
                                onClick={() => setDependents((prev) => prev.filter((item) => item.id !== d.id))}
                                aria-label={`Remover ${d.nomeCompleto}`}
                                className="p-1 text-slate-400 hover:text-red-600"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#4A5A6D] dark:text-slate-400">
                            <span>
                              {depPlan.profile.bracketLabel} · {depPlan.obrigatorios.length} doc(s) SERMIG atribuído(s)
                              {!depPlan.profile.elegivelComoDependente
                                ? ' — Atenção: avaliar protocolo próprio (Mercosul 15)'
                                : ''}
                            </span>
                            {(d.parentesco === 'Filho(a)' || d.parentesco === 'Enteado(a)') && (
                              <label className="inline-flex items-center gap-1.5 text-[#0B1F33] dark:text-slate-200 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={Boolean(d.possuiDeficiencia)}
                                  onChange={(e) =>
                                    setDependents((prev) =>
                                      prev.map((item) =>
                                        item.id === d.id ? { ...item, possuiDeficiencia: e.target.checked } : item,
                                      ),
                                    )
                                  }
                                />
                                Deficiência (Art. 74)
                              </label>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-[#E5DFD2] dark:border-[#1C324B] bg-[#FAF9F6] dark:bg-[#0B192B] cursor-pointer">
                <div>
                  <p className="text-xs font-bold text-[#0B1F33] dark:text-slate-100">
                    Abrir Processo SERMIG imediatamente
                  </p>
                  <p className="text-[11px] text-[#4A5A6D] dark:text-slate-400">
                    Já cria a ficha do processo vinculada ao cliente com a rota migratória selecionada.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={draft.criarProcesso}
                  onChange={(e) => patchDraft({ criarProcesso: e.target.checked })}
                  className="w-4 h-4 accent-[#0B1F33]"
                />
              </label>

              {draft.criarProcesso && (
                <div className="space-y-4">
                  <SelectableChipsField
                    label="Tipo de serviço"
                    value={draft.tipoServico}
                    onChange={(v) => patchDraft({ tipoServico: v as Case['tipoServico'] })}
                    options={TIPO_SERVICO_OPTIONS.map((t) => ({ value: t, label: t }))}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <SmartCombobox
                      label="Subcategoria de Visto (SERMIG)"
                      value={draft.visaCategoryId}
                      onChange={(v) => patchDraft({ visaCategoryId: v })}
                      options={visaOptions}
                      allowCustom={false}
                      placeholder="Selecionar subcategoria..."
                    />
                    <SmartCombobox
                      label="Consultor responsável"
                      value={draft.consultorId}
                      onChange={(v) => patchDraft({ consultorId: v })}
                      options={staffOptions}
                      allowCustom={false}
                      placeholder="Selecionar responsável..."
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-[#334155] dark:text-slate-300">
                      Título do Processo *
                    </label>
                    <input
                      type="text"
                      value={draft.tituloProcesso}
                      onChange={(e) => {
                        setManualTitleEdited(true);
                        patchDraft({ tituloProcesso: e.target.value });
                      }}
                      placeholder="Sugerido automaticamente pelo nome e visto"
                      className={`w-full px-3 py-2 rounded-lg border text-xs bg-white dark:bg-[#0B192B] text-[#0B1F33] dark:text-slate-100 ${
                        errors.tituloProcesso
                          ? 'border-red-400 dark:border-red-600'
                          : 'border-[#D5CEC0] dark:border-[#243B56]'
                      }`}
                    />
                    {errors.tituloProcesso && (
                      <p className="text-[11px] text-red-600 dark:text-red-400">{errors.tituloProcesso}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <SelectableChipsField
                      label="Modalidade contratada"
                      value={draft.modalidadeConsultoria}
                      onChange={(v) => patchDraft({ modalidadeConsultoria: v as PaidConsultancyModality })}
                      options={[
                        { value: 'completa', label: 'Consultoria Completa' },
                        { value: 'orientativa', label: 'Consultoria Orientativa' },
                      ]}
                    />

                    <SelectableChipsField
                      label="Prioridade operacional"
                      value={draft.prioridade}
                      onChange={(v) => patchDraft({ prioridade: v as Case['prioridade'] })}
                      options={PRIORIDADE_OPTIONS}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <label className="flex items-start gap-2.5 p-3 rounded-xl border border-[#E5DFD2] dark:border-[#1C324B] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.gerarChecklistInicial}
                        onChange={(e) => patchDraft({ gerarChecklistInicial: e.target.checked })}
                        className="mt-0.5 w-4 h-4 accent-[#0B1F33]"
                      />
                      <span className="text-xs">
                        <strong className="block text-[#0B1F33] dark:text-slate-100">
                          Gerar checklist automático
                        </strong>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {matchingReqsCount > 0
                            ? `${matchingReqsCount} documento(s) padrão da subcategoria selecionada.`
                            : 'Selecione uma subcategoria para preencher os documentos.'}
                        </span>
                      </span>
                    </label>

                    <label
                      className={`flex items-start gap-2.5 p-3 rounded-xl border border-[#E5DFD2] dark:border-[#1C324B] ${
                        canReleasePortal ? 'cursor-pointer' : 'opacity-60'
                      }`}
                    >
                      <input
                        type="checkbox"
                        disabled={!canReleasePortal}
                        checked={canReleasePortal && draft.liberarPortal}
                        onChange={(e) => patchDraft({ liberarPortal: e.target.checked })}
                        className="mt-0.5 w-4 h-4 accent-[#0B1F33]"
                      />
                      <span className="text-xs">
                        <strong className="block text-[#0B1F33] dark:text-slate-100">
                          Liberar Portal do Cliente
                        </strong>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {canReleasePortal
                            ? 'O titular já poderá entrar com o e-mail cadastrado.'
                            : 'Disponível para Consultor ou Administrador.'}
                        </span>
                      </span>
                    </label>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <footer className="px-6 py-3.5 border-t border-[#E5DFD2] dark:border-[#1C324B] bg-[#FAF9F6] dark:bg-[#0B192B] flex items-center justify-between gap-3">
          <div>
            {step > 1 ? (
              <button
                type="button"
                disabled={submitting}
                onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#11263D] text-xs font-semibold text-[#0B1F33] dark:text-slate-200 hover:bg-[#FAF9F6] dark:hover:bg-[#162238]"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Voltar
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="px-3.5 py-2 rounded-lg border border-[#D5CEC0] dark:border-[#243B56] bg-white dark:bg-[#11263D] text-xs font-semibold text-[#4A5A6D] dark:text-slate-300"
              >
                Cancelar
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {step < 3 ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B1F33] dark:bg-[#E5C76B] text-white dark:text-[#0B1F33] text-xs font-semibold hover:opacity-95 whitespace-nowrap"
              >
                Próximo passo
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleFinish()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B1F33] dark:bg-[#E5C76B] text-white dark:text-[#0B1F33] text-xs font-semibold hover:opacity-95 disabled:opacity-60 whitespace-nowrap"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {submitting ? 'Salvando cadastro...' : 'Concluir Cadastro'}
              </button>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
};
