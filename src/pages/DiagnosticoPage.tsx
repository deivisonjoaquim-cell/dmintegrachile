import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  Check,
  Compass,
  Copy,
  HelpCircle,
  History,
  Lock,
  MessageCircle,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Share2,
  ShieldCheck,
  Trash2,
  Wrench,
} from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { BrandRibbon } from '../components/BrandLogo';
import { CalendlyModal } from '../components/CalendlyModal';
import { DiagnosticReportView, type AiDiagnosticDraft } from '../components/DiagnosticReportView';
import {
  DiagnosticOnboardingGuide,
  markDiagnosticOnboardingSeen,
} from '../components/diagnostic/DiagnosticOnboardingGuide';
import { LiveDiagnosticRadarSidebar } from '../components/diagnostic/LiveDiagnosticRadarSidebar';
import { SmartCaseIntakeBar } from '../components/diagnostic/SmartCaseIntakeBar';
import { LegalBaseModal } from '../components/LegalBaseModal';
import { SafeDateInput } from '../components/shared/SafeDateInput';
import {
  buildDependentDocumentPlan,
  calculateDependentAge,
  isChildRelationship,
} from '../utils/dependentDocumentRules';
import {
  DOCUMENT_LEGALIZATION_CATALOG,
  EXTRA_DOCUMENT_CATEGORY_LABELS,
  evaluateDocumentLegalizationPlan,
  getSuggestedExtraDocumentIds,
} from '../utils/documentLegalizationCatalog';
import type { ExtraDocumentCategory } from '../types/domain';
import { useApp } from '../contexts/AppContext';
import { useFirestore } from '../hooks/useFirestore';
import {
  callAiEndpoint,
  generateSecureSessionToken,
} from '../services/firestoreService';
import type {
  DiagnosticAnswers,
  DiagnosticFamilyMemberInput,
  DiagnosticLocation,
  DiagnosticObjective,
  RiskFieldKey,
} from '../types/domain';
import {
  computeLeadPriorityAndTemperature,
  detectDiagnosticContradictions,
  getAdaptiveWizardMeta,
  isMercosulEligibleNationality,
  runDiagnosticEngine,
  type DiagnosticResult,
} from '../utils/diagnosticEngine';
import { isValidWhatsApp, maskPhoneBR, openExternalSafe } from '../utils/formatters';
import {
  decodeDiagnosticShareToken,
  encodeDiagnosticShareToken,
} from '../utils/strategicUpgradesEngine';
import {
  clearAiDraftCache,
  compactLegalSourcesForAi,
  loadAiDraftCache,
  sanitizeClientAiError,
  saveAiDraftCache,
} from '../utils/aiClient';
import {
  buildLocalDiagnosticSynthesis,
  recordRuleEngineDecision,
  savePendingOfflineDiagnostic,
  setLocalAiRuntimeNotice,
} from '../utils/offlineRuleEngineStore';
import { formatLegalSourceWithJurisdiction } from '../utils/legalJurisdiction';
import {
  getDynamicDocumentOptions,
  getLiveSermigPreview,
  getResidentSubcategoryOptions,
  getSermigObjectiveMeta,
  sanitizeDiagnosticAnswers,
} from '../utils/sermigDiagnosticQuestions';
import {
  computeLiveDiagnosticIntelligence,
  type LiveRadarSnapshot,
} from '../utils/smartDiagnosticInterpreter';

import {
  formatCacheTimestampPT,
  hasMeaningfulDraftContent,
} from '../utils/diagnosticCache';
import {
  addDependentMember,
  buildDiagnosticPreSubmitSummary,
  isValidDiagnosticEmail,
  removeFamilyMemberSafe,
  syncFamilyMembersOnCountChange,
  syncFamilyMembersOnToggle,
  validateDiagnosticStep,
} from '../utils/diagnosticWorkflowHelpers';

interface DiagnosticoPageProps {
  onNavigate: (path: string) => void;
}

const SUBMIT_COOLDOWN_KEY = 'dm_integra_diag_last_submit_ms';

const STEP_LABELS = [
  { num: 1, title: 'Seus Dados' },
  { num: 2, title: 'Momento Atual' },
  { num: 3, title: 'Família no Chile' },
  { num: 4, title: 'Objetivo de Vida' },
  { num: 5, title: 'Histórico' },
  { num: 6, title: 'Documentos & Plano' },
] as const;

const STEP_SERMIG_CONTEXT: Record<number, { foco: string; justificativa: string }> = {
  1: {
    foco: 'Para quem estamos montando este plano',
    justificativa: 'Usamos seus dados apenas para salvar seu progresso e entregar seu plano personalizado em PDF.',
  },
  2: {
    foco: 'Onde você está hoje & passaporte',
    justificativa: 'Essa resposta evita o erro mais caro de quem muda sem orientação: tentar pedir visto estando como turista quando a lei exige envio do Brasil.',
  },
  3: {
    foco: 'Seus laços familiares no Chile',
    justificativa: 'Cônjuge, união civil ou filhos no Chile podem abrir rotas mais flexíveis e proteger toda a família desde o início.',
  },
  4: {
    foco: 'Seu projeto de vida no Chile',
    justificativa: 'Avaliamos se seu objetivo é trabalhar, empreender, estudar, viver de renda ou reunir a família para indicar o visto mais vantajoso.',
  },
  5: {
    foco: 'Checagem sigilosa de imprevistos',
    justificativa: 'Identificamos antecipadamente qualquer detalhe de viagens anteriores para você protocolar sem surpresas desagradáveis.',
  },
  6: {
    foco: 'O que você já tem pronto & liberação do plano',
    justificativa: 'Mapeamos exatamente o que emitir primeiro (sem deixar certidões vencerem) e geramos seu Plano de Mudança completo.',
  },
};

const INITIAL_ANSWERS: DiagnosticAnswers = {
  nome: '',
  whatsapp: '',
  email: '',
  cidadeUf: '',
  origem: 'Site',
  localizacao: 'No Brasil',
  faixaEtaria: 'maior_18',
  mesesResidenciaChile: 0,
  entradaRecenteChileTurista: false,
  nacionalidadeBrasileira: true,
  possuiSegundaNacionalidade: false,
  segundaNacionalidadeQual: '',
  passaporteStatus: 'valido',
  passaporteValidadeMeses: 24,
  vinculoFamiliarChile: false,
  vinculoTipo: 'Cônjuge/União Civil',
  vinculoFormalizado: false,
  composicaoFamiliar: 'individual',
  pessoasFamilia: [],
  objetivo: 'explorar',
  possuiOfertaTrabalhoFormal: false,
  possuiMatriculaReconhecida: false,
  possuiRendaPassiva: false,
  faixaRendaMensalUsd: '1000_2500',
  possuiCapitalComprovadoOrigem: false,
  titularTemResidenciaChile: false,
  overstay: null,
  ordenAbandono: null,
  rejeicaoAnterior: null,
  antecedentesCriminais: null,
  ingressoPassoNaoHabilitado: null,
  expulsaoProibicaoIngresso: null,
  riscoConsultaConsultor: [],
  familiaAcompanhante: false,
  quantidadeDependentes: 0,
  prazoPretendido: '1 a 3 meses',
  documentosJaPossui: [],
  documentosComplementares: [],
  outrosDocumentosDescricao: '',
  lgpdAceito: false,
  lgpdVersao: '1.0',
};

const ContextualHelp: React.FC<{
  title: string;
  text: string;
  sourceLabel?: string;
}> = ({ title, text, sourceLabel }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline focus:outline-none focus:ring-2 focus:ring-[#0F3D91]/30 rounded"
      >
        <HelpCircle className="w-3.5 h-3.5" />
        {title}
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -4 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="mt-2 p-3.5 rounded-xl bg-[#F7F8FA] dark:bg-[#111A2C] border border-[#E5E7EB] dark:border-[#1E293B] text-xs text-[#475569] dark:text-slate-300 leading-relaxed space-y-1.5 shadow-[0_6px_18px_rgba(7,14,28,0.08)] origin-top"
          >
            <p className="text-[#0B1628] dark:text-slate-100">{text}</p>
            {sourceLabel && (
              <p className="text-[11px] font-semibold text-[#8C6D14] dark:text-[#C9A86A] font-mono">
                Base normativa: {sourceLabel}
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const BooleanChoice: React.FC<{
  label: string;
  value: boolean | null | undefined;
  onChange: (val: boolean | null) => void;
  helpTitle?: string;
  helpText?: string;
  sourceLabel?: string;
}> = ({ label, value, onChange, helpTitle, helpText, sourceLabel }) => (
  <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] space-y-2.5 transition-colors duration-200 hover:border-[#CBD5E1] dark:hover:border-[#334155]">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <p className="text-sm font-semibold text-[#0B1628] dark:text-white leading-snug">{label}</p>
      {helpTitle && helpText && <ContextualHelp title={helpTitle} text={helpText} sourceLabel={sourceLabel} />}
    </div>
    <div className="flex flex-wrap gap-2 pt-0.5">
      {[
        { label: 'Sim', val: true },
        { label: 'Não', val: false },
      ].map((opt) => {
        const active = value === opt.val;
        return (
          <motion.button
            key={opt.label}
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.96 }}
            transition={{ duration: 0.14 }}
            onClick={() => onChange(opt.val)}
            className={`px-5 py-2 rounded-lg text-xs font-bold border transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-[#0F3D91]/30 ${
              active
                ? 'bg-[#0B1628] dark:bg-[#3B82F6] text-white border-[#0B1628] dark:border-[#3B82F6] shadow-[0_4px_12px_rgba(7,14,28,0.18)]'
                : 'bg-white dark:bg-[#111C30] text-slate-700 dark:text-slate-200 border-[#D1D5DB] dark:border-[#24324A] hover:border-[#0F3D91] dark:hover:border-[#60A5FA] hover:text-[#0B1628] dark:hover:text-white'
            }`}
          >
            {opt.label}
          </motion.button>
        );
      })}
    </div>
  </div>
);

export const DiagnosticoPage: React.FC<DiagnosticoPageProps> = ({ onNavigate }) => {
  const {
    empresa,
    visaCategories,
    visaRequirements,
    legalSources,
    activeDiagnosticRules,
    firebaseUser,
    userProfile,
    loginWithGoogle,
    diagnosticCache,
    saveDiagnosticDraft,
    saveDiagnosticResultCache,
    clearDiagnosticDraft,
    clearDiagnosticCache,
  } = useApp();

  const initialDraft = diagnosticCache.draft;
  const restoredFromDraftOnMountRef = useRef<boolean>(
    Boolean(initialDraft && hasMeaningfulDraftContent(initialDraft.answers, initialDraft.step)),
  );
  const isAdmin = Boolean(userProfile && userProfile.status === 'ativo' && userProfile.role === 'admin');
  const [adminViewFull, setAdminViewFull] = useState(true);

  const {
    saveDiagnostic: saveDiagnosticFirestore,
    saveDiagnosticSession: saveDiagnosticSessionFirestore,
    getDiagnosticSession: getDiagnosticSessionFirestore,
  } = useFirestore({ realtime: false });

  const [step, setStep] = useState(() => initialDraft?.step || 1);
  const [stepDirection, setStepDirection] = useState<1 | -1>(1);
  const [maxStepReached, setMaxStepReached] = useState(() =>
    Math.max(initialDraft?.step || 1, initialDraft?.maxStepReached || 1),
  );

  const navigateToStep = useCallback((nextStep: number) => {
    setStep((current) => {
      const clamped = Math.min(6, Math.max(1, nextStep));
      setStepDirection(clamped >= current ? 1 : -1);
      return clamped;
    });
  }, []);
  const [answers, setAnswers] = useState<DiagnosticAnswers>(() => {
    if (initialDraft?.answers) {
      return sanitizeDiagnosticAnswers(
        { ...INITIAL_ANSWERS, lgpdVersao: empresa.termoLgpdVersao || '1.0' },
        initialDraft.answers,
      );
    }
    return { ...INITIAL_ANSWERS, lgpdVersao: empresa.termoLgpdVersao || '1.0' };
  });

  const lastCommittedSnapshotRef = useRef<LiveRadarSnapshot | null>(null);
  const [prevRadarSnapshot, setPrevRadarSnapshot] = useState<LiveRadarSnapshot | null>(null);
  const smartUndoSnapshotRef = useRef<DiagnosticAnswers | null>(null);
  const [canUndoSmart, setCanUndoSmart] = useState(false);
  const [extraDocCategoryFilter, setExtraDocCategoryFilter] = useState<'todas' | ExtraDocumentCategory>('todas');
  const [extraDocSearch, setExtraDocSearch] = useState('');
  const [extraDocFeedback, setExtraDocFeedback] = useState<string | null>(null);

  const updateAnswers = useCallback((patch: Partial<DiagnosticAnswers>) => {
    if (lastCommittedSnapshotRef.current) {
      setPrevRadarSnapshot(lastCommittedSnapshotRef.current);
    }
    setAnswers((prev) => sanitizeDiagnosticAnswers(prev, patch));
  }, []);

  const handleApplySmartPatch = useCallback(
    (patch: Partial<DiagnosticAnswers>) => {
      smartUndoSnapshotRef.current = answers;
      setCanUndoSmart(true);
      updateAnswers(patch);
    },
    [answers, updateAnswers],
  );

  const handleUndoSmartPatch = useCallback(() => {
    if (!smartUndoSnapshotRef.current) return;
    const restored = smartUndoSnapshotRef.current;
    smartUndoSnapshotRef.current = null;
    setCanUndoSmart(false);
    if (lastCommittedSnapshotRef.current) {
      setPrevRadarSnapshot(lastCommittedSnapshotRef.current);
    }
    setAnswers(restored);
  }, []);

  const [sessionToken, setSessionToken] = useState<string>(() => {
    if (initialDraft?.sessionToken && initialDraft.sessionToken.length >= 20) {
      return initialDraft.sessionToken;
    }
    return generateSecureSessionToken();
  });

  const [savedLeadId, setSavedLeadId] = useState<string | null>(() => initialDraft?.leadId || null);

  const [leadCreatedAt, setLeadCreatedAt] = useState<string | undefined>(() => initialDraft?.leadCreatedAt);

  const [sessionCreatedAt, setSessionCreatedAt] = useState<string | undefined>(() => initialDraft?.sessionCreatedAt);

  // Refs síncronos + fila de persistência para evitar corrida entre cliques rápidos de etapa e envio final
  const sessionTokenRef = useRef<string>(sessionToken);
  const savedLeadIdRef = useRef<string | null>(savedLeadId);
  const leadCreatedAtRef = useRef<string | undefined>(leadCreatedAt);
  const sessionCreatedAtRef = useRef<string | undefined>(sessionCreatedAt);
  const persistQueueRef = useRef<Promise<unknown>>(Promise.resolve());

  const enqueuePersist = useCallback(<T,>(task: () => Promise<T>): Promise<T> => {
    const next = persistQueueRef.current.then(task, task);
    persistQueueRef.current = next.catch(() => {});
    return next;
  }, []);

  const [utm, setUtm] = useState<{ source?: string; medium?: string; campaign?: string }>({});
  const [honeypot, setHoneypot] = useState('');
  const [resumeBanner, setResumeBanner] = useState<string | null>(null);
  const [resumeUrlSaved, setResumeUrlSaved] = useState<string | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);

  const shareDiagnosticInfo = useMemo(() => {
    const encoded = encodeDiagnosticShareToken(answers);
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return {
      code: encoded.code,
      url: `${origin}/diagnostico?compartilhar=${encoded.token}`,
    };
  }, [answers]);

  const handleCopyShareDiagnostic = useCallback(() => {
    navigator.clipboard?.writeText(shareDiagnosticInfo.url).catch(() => {});
    setShareCopied(true);
    window.setTimeout(() => setShareCopied(false), 2600);
  }, [shareDiagnosticInfo.url]);

  const [stepError, setStepError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<DiagnosticResult | null>(null);
  const [calendlyOpen, setCalendlyOpen] = useState(false);
  const [lawOpen, setLawOpen] = useState(false);
  const [lgpdOpen, setLgpdOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);

  // Mantém a entrada do Diagnóstico limpa (sem modal bloqueando a primeira dobra);
  // abre o guia interativo apenas quando solicitado pelo botão "Guia rápido" ou via ?guia=1.
  useEffect(() => {
    if (result) return;
    const queryStr =
      window.location.search || (window.location.hash.includes('?') ? '?' + window.location.hash.split('?')[1] : '');
    const params = new URLSearchParams(queryStr);
    if (params.get('guia') === '1') {
      setOnboardingOpen(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCloseOnboarding = useCallback((dontShowAgain: boolean) => {
    if (dontShowAgain) {
      markDiagnosticOnboardingSeen();
    }
    setOnboardingOpen(false);
  }, []);

  const handleCompleteOnboarding = useCallback(() => {
    markDiagnosticOnboardingSeen();
    setOnboardingOpen(false);
    window.setTimeout(() => {
      const firstInput = document.getElementById('diag-nome');
      if (firstInput) {
        firstInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
        firstInput.focus({ preventScroll: true });
      }
    }, 180);
  }, []);

  // Refinamento opcional por IA
  const [aiLoading, setAiLoading] = useState(false);
  const [aiProgress, setAiProgress] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiDraft, setAiDraft] = useState<AiDiagnosticDraft | null>(null);

  const aiCacheKey = useMemo(
    () => `diagnostico_${savedLeadId && savedLeadId !== 'local-preview' ? savedLeadId : sessionToken || 'anon'}`,
    [savedLeadId, sessionToken],
  );

  useEffect(() => {
    if (!result) return;
    if (!aiDraft) {
      const cached = loadAiDraftCache<AiDiagnosticDraft>(aiCacheKey);
      if (cached) setAiDraft(cached);
    }
  }, [result, aiCacheKey, aiDraft]);

  const handleUpdateAiDraft = useCallback(
    (next: AiDiagnosticDraft) => {
      setAiDraft(next);
      saveAiDraftCache(aiCacheKey, next);
    },
    [aiCacheKey],
  );

  const engineOptions = useMemo(
    () => ({
      ruleVersion: activeDiagnosticRules,
      custosPadrao: empresa.custosPadrao,
      honorariosMinBrl: activeDiagnosticRules.honorariosMinBrl ?? empresa.honorariosPadraoMinBrl,
      honorariosMaxBrl: activeDiagnosticRules.honorariosMaxBrl ?? empresa.honorariosPadraoMaxBrl,
      taxaCambioBrlClp: activeDiagnosticRules.taxaCambioBrlClp ?? empresa.taxaCambioBrlClp,
      taxaCambioUsdBrl: activeDiagnosticRules.taxaCambioUsdBrl ?? empresa.taxaCambioUsdBrl,
    }),
    [activeDiagnosticRules, empresa],
  );

  // Carregar query string (UTM + ?retomar=TOKEN) ao montar
  useEffect(() => {
    const queryStr =
      window.location.search || (window.location.hash.includes('?') ? '?' + window.location.hash.split('?')[1] : '');
    const params = new URLSearchParams(queryStr);
    const utmSource = params.get('utm_source') || undefined;
    const utmMedium = params.get('utm_medium') || undefined;
    const utmCampaign = params.get('utm_campaign') || undefined;
    if (utmSource || utmMedium || utmCampaign) {
      setUtm({ source: utmSource, medium: utmMedium, campaign: utmCampaign });
    }

    const retomarToken = params.get('retomar');
    if (retomarToken) {
      void (async () => {
        const sess = await getDiagnosticSessionFirestore(retomarToken);
        if (!sess) {
          setResumeBanner('Link de retomada inválido ou expirado. Você pode preencher novamente ou reiniciar abaixo.');
          return;
        }
        sessionTokenRef.current = sess.id;
        sessionCreatedAtRef.current = sess.createdAt;
        setSessionToken(sess.id);
        setSessionCreatedAt(sess.createdAt);
        if (sess.leadId) {
          savedLeadIdRef.current = sess.leadId;
          setSavedLeadId(sess.leadId);
        }
        if (sess.utm) setUtm(sess.utm);
        const restoredAnswers = sanitizeDiagnosticAnswers(
          { ...INITIAL_ANSWERS, lgpdVersao: empresa.termoLgpdVersao || '1.0' },
          sess.answers,
        );
        setAnswers(restoredAnswers);
        const targetStep = Math.min(6, Math.max(1, sess.etapaAtual || 1));
        setStep(targetStep);
        setMaxStepReached((prev) => Math.max(prev, targetStep));
        setResumeBanner('Diagnóstico retomado com sucesso a partir do seu link salvo.');
        setResumeUrlSaved(`${window.location.origin}/diagnostico?retomar=${sess.id}`);
        if (sess.concluido) {
          const diag = runDiagnosticEngine(restoredAnswers, visaCategories, visaRequirements, legalSources, engineOptions);
          setResult(diag);
        }
      })();
    } else {
      const shareToken = params.get('compartilhar');
      if (shareToken) {
        const decoded = decodeDiagnosticShareToken(shareToken);
        if (decoded) {
          const restoredShared = sanitizeDiagnosticAnswers(
            { ...INITIAL_ANSWERS, lgpdVersao: empresa.termoLgpdVersao || '1.0' },
            {
              nome: decoded.nome || '',
              cidadeUf: decoded.cidadeUf || '',
              localizacao: decoded.localizacao,
              objetivo: decoded.objetivo,
              composicaoFamiliar: decoded.composicaoFamiliar,
              quantidadeDependentes: decoded.quantidadeDependentes,
              prazoPretendido: decoded.prazoPretendido,
              nacionalidadeBrasileira: decoded.nacionalidadeBrasileira,
              passaporteStatus: decoded.passaporteStatus,
              vinculoFamiliarChile: decoded.vinculoFamiliarChile,
              possuiOfertaTrabalhoFormal: decoded.possuiOfertaTrabalhoFormal,
              possuiRendaPassiva: decoded.possuiRendaPassiva,
              possuiMatriculaReconhecida: decoded.possuiMatriculaReconhecida,
              faixaRendaMensalUsd: decoded.faixaRendaMensalUsd,
            },
          );
          setAnswers(restoredShared);
          setStep(2);
          setMaxStepReached((prev) => Math.max(prev, 2));
          setResumeBanner(
            `Diagnóstico compartilhado carregado (Código ${decoded.code}). Revise o perfil migratório com sua família ou avance para concluir o relatório.`,
          );
        } else {
          setResumeBanner('Link compartilhado inválido ou incompleto. Você pode iniciar um novo diagnóstico abaixo.');
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Salvar rascunho local no cache do AppContext sempre que answers/step mudarem com conteúdo preenchido
  useEffect(() => {
    if (result) return;
    if (!hasMeaningfulDraftContent(answers, step)) return;
    saveDiagnosticDraft({
      answers,
      step,
      maxStepReached,
      sessionToken,
      leadId: savedLeadId || undefined,
      leadCreatedAt,
      sessionCreatedAt,
    });
  }, [
    answers,
    step,
    maxStepReached,
    sessionToken,
    savedLeadId,
    leadCreatedAt,
    sessionCreatedAt,
    result,
    saveDiagnosticDraft,
  ]);

  // Ref para detectar abandono sem reiniciar em cada tecla
  const abandonRef = useRef({ answers, step, sessionToken, savedLeadId, leadCreatedAt, result, empresa, utm });
  abandonRef.current = { answers, step, sessionToken, savedLeadId, leadCreatedAt, result, empresa, utm };

  useEffect(() => {
    const handleBeforeUnload = () => {
      const cur = abandonRef.current;
      if (
        cur.result ||
        !cur.savedLeadId ||
        !cur.answers.nome.trim() ||
        !isValidDiagnosticEmail(cur.answers.email) ||
        !isValidWhatsApp(cur.answers.whatsapp)
      ) {
        return;
      }
      void saveDiagnosticFirestore(
        {
          nome: cur.answers.nome.trim(),
          whatsapp: cur.answers.whatsapp.trim(),
          email: cur.answers.email.trim().toLowerCase(),
          cidadeUf: cur.answers.cidadeUf.trim(),
          origem: cur.answers.origem,
          interesse: 'Diagnóstico interrompido',
          respostasTriagem: cur.answers,
          prioridade: 'Alta',
          statusConclusao: 'Abandonado',
          etapaAtual: cur.step,
          sessionToken: cur.sessionToken,
          utmSource: cur.utm.source,
          utmMedium: cur.utm.medium,
          utmCampaign: cur.utm.campaign,
          lgpdAceito: Boolean(cur.answers.lgpdAceito),
          lgpdVersao: cur.empresa.termoLgpdVersao || '1.0',
          lgpdData: new Date().toISOString(),
        },
        { existingLeadId: cur.savedLeadId, createdAt: cur.leadCreatedAt },
      ).catch(() => {});
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [saveDiagnosticFirestore]);

  const adaptiveMeta = useMemo(() => getAdaptiveWizardMeta(answers), [answers]);
  const contradictions = useMemo(() => detectDiagnosticContradictions(answers), [answers]);
  const mercosulViaSegundaNac = useMemo(
    () => answers.nacionalidadeBrasileira === false && isMercosulEligibleNationality(answers),
    [answers],
  );
  const residentSubcatOptions = useMemo(() => getResidentSubcategoryOptions(visaCategories), [visaCategories]);
  const selectedResidentSubcat = useMemo(
    () => residentSubcatOptions.find((o) => o.codigo === answers.residenteSubcategoriaAtual),
    [residentSubcatOptions, answers.residenteSubcategoriaAtual],
  );
  const objectiveMeta = useMemo(
    () => getSermigObjectiveMeta(answers.objetivo, visaCategories, legalSources),
    [answers.objetivo, visaCategories, legalSources],
  );
  const dynamicDocs = useMemo(
    () => getDynamicDocumentOptions(answers, visaCategories, visaRequirements, legalSources, engineOptions),
    [answers, visaCategories, visaRequirements, legalSources, engineOptions],
  );
  const livePreview = useMemo(
    () => getLiveSermigPreview(answers, visaCategories, visaRequirements, legalSources, engineOptions),
    [answers, visaCategories, visaRequirements, legalSources, engineOptions],
  );
  const liveResult = useMemo(
    () => runDiagnosticEngine(answers, visaCategories, visaRequirements, legalSources, engineOptions),
    [answers, visaCategories, visaRequirements, legalSources, engineOptions],
  );
  const handleShareDiagnosticWhatsApp = useCallback(() => {
    const routeName = liveResult.recomendada?.visa.nomePortugues || 'Análise Migratória Chile';
    const text = `Estou simulando nosso planejamento de mudança para o Chile na D&M Integra Chile (Código ${shareDiagnosticInfo.code} · Rota indicada: ${routeName}). Veja e continue comigo por este link: ${shareDiagnosticInfo.url}`;
    openExternalSafe(`https://wa.me/?text=${encodeURIComponent(text)}`);
  }, [liveResult.recomendada?.visa.nomePortugues, shareDiagnosticInfo.code, shareDiagnosticInfo.url]);
  const liveIntelligence = useMemo(
    () => computeLiveDiagnosticIntelligence(answers, liveResult, prevRadarSnapshot),
    [answers, liveResult, prevRadarSnapshot],
  );
  useEffect(() => {
    lastCommittedSnapshotRef.current = {
      score: Math.round(liveResult.viabilidade?.total || 0),
      routeCode: liveResult.recomendada?.visa.codigo || '',
      routeName: liveResult.recomendada?.visa.nomePortugues || 'Análise em andamento',
    };
  }, [liveResult]);
  const handleSimulatePublicAnswers = useCallback(
    (simAnswers: DiagnosticAnswers) =>
      runDiagnosticEngine(simAnswers, visaCategories, visaRequirements, legalSources, engineOptions),
    [visaCategories, visaRequirements, legalSources, engineOptions],
  );

  const legalSourceText = useCallback(
    (id: string) => {
      const src = legalSources.find((s) => s.id === id);
      return src ? formatLegalSourceWithJurisdiction(src) : undefined;
    },
    [legalSources],
  );

  const persistProgressSession = (targetStep: number, showResumeLink = false): Promise<string | null> => {
    const snapshotAnswers = { ...answers };
    const snapshotUtm = { ...utm };
    return enqueuePersist(async () => {
      const token =
        sessionTokenRef.current.length >= 20 ? sessionTokenRef.current : generateSecureSessionToken();
      if (token !== sessionTokenRef.current) {
        sessionTokenRef.current = token;
        setSessionToken(token);
      }

      let currentLeadId = savedLeadIdRef.current;
      let currentLeadCreatedAt = leadCreatedAtRef.current;

      const hasValidContact =
        snapshotAnswers.nome.trim().length >= 2 &&
        isValidDiagnosticEmail(snapshotAnswers.email) &&
        isValidWhatsApp(snapshotAnswers.whatsapp);

      if (hasValidContact) {
        try {
          const up = await saveDiagnosticFirestore(
            {
              nome: snapshotAnswers.nome.trim(),
              whatsapp: snapshotAnswers.whatsapp.trim(),
              email: snapshotAnswers.email.trim().toLowerCase(),
              cidadeUf: snapshotAnswers.cidadeUf.trim(),
              origem: snapshotAnswers.origem,
              interesse: snapshotAnswers.objetivo || 'Pré-análise em andamento',
              respostasTriagem: snapshotAnswers,
              prioridade: 'Média',
              statusConclusao: 'Em andamento',
              etapaAtual: targetStep,
              sessionToken: token,
              utmSource: snapshotUtm.source,
              utmMedium: snapshotUtm.medium,
              utmCampaign: snapshotUtm.campaign,
              lgpdAceito: Boolean(snapshotAnswers.lgpdAceito),
              lgpdVersao: empresa.termoLgpdVersao || '1.0',
              lgpdData: new Date().toISOString(),
            },
            currentLeadId && currentLeadId !== 'local-preview'
              ? { existingLeadId: currentLeadId, createdAt: currentLeadCreatedAt }
              : undefined,
          );
          currentLeadId = up.id;
          savedLeadIdRef.current = up.id;
          if (up.createdAt) {
            currentLeadCreatedAt = up.createdAt;
            leadCreatedAtRef.current = up.createdAt;
            setLeadCreatedAt(up.createdAt);
          }
          setSavedLeadId(up.id);
        } catch {
          // non-blocking for offline preview
        }
      }

      const expDays = Math.max(1, empresa.diasExpiracaoLinkDiagnostico || 30);
      const expiraEmMs = Date.now() + expDays * 86400000;
      const existingSessionCreatedAt = sessionCreatedAtRef.current;
      try {
        const savedSess = await saveDiagnosticSessionFirestore(
          token,
          {
            etapaAtual: targetStep,
            answers: snapshotAnswers,
            concluido: false,
            leadId: currentLeadId && currentLeadId !== 'local-preview' ? currentLeadId : '',
            expiraEmMs,
            utm: snapshotUtm,
            createdAt: existingSessionCreatedAt,
          },
          !existingSessionCreatedAt,
        );
        const resolvedCreatedAt = existingSessionCreatedAt || savedSess.createdAt;
        if (resolvedCreatedAt) {
          sessionCreatedAtRef.current = resolvedCreatedAt;
          setSessionCreatedAt(resolvedCreatedAt);
        }
      } catch {
        // non-blocking
      }

      const url = `${window.location.origin}/diagnostico?retomar=${token}`;
      if (showResumeLink) {
        setResumeUrlSaved(url);
        navigator.clipboard?.writeText(url).catch(() => {});
      }
      return url;
    });
  };

  const handleSaveAndCopyLink = async () => {
    setStepError(null);
    setSavingDraft(true);
    try {
      // Salva sempre no cache local centralizado do AppContext (mesmo antes de preencher todo o contato)
      const nextCache = saveDiagnosticDraft({
        answers,
        step,
        maxStepReached,
        sessionToken,
        leadId: savedLeadId || undefined,
        leadCreatedAt,
        sessionCreatedAt,
      });
      const savedTime = formatCacheTimestampPT(nextCache.draft?.updatedAt);
      const hasValidContact =
        answers.nome.trim().length >= 2 &&
        isValidDiagnosticEmail(answers.email) &&
        isValidWhatsApp(answers.whatsapp);

      if (hasValidContact) {
        await persistProgressSession(step, true);
        setResumeBanner(
          `Rascunho salvo localmente${savedTime ? ` (${savedTime})` : ''} e sincronizado com link de retomada.`,
        );
      } else {
        setResumeBanner(
          `Rascunho salvo neste dispositivo${savedTime ? ` (${savedTime})` : ''}. Você pode fechar e retomar da Etapa ${step} quando quiser.`,
        );
      }
    } finally {
      setSavingDraft(false);
    }
  };

  const handleOpenCachedResult = () => {
    const cached = diagnosticCache.lastResult;
    if (!cached) return;
    setAnswers(
      sanitizeDiagnosticAnswers(
        { ...INITIAL_ANSWERS, lgpdVersao: empresa.termoLgpdVersao || '1.0' },
        cached.answers,
      ),
    );
    if (cached.savedLeadId) {
      savedLeadIdRef.current = cached.savedLeadId;
      setSavedLeadId(cached.savedLeadId);
    }
    if (cached.resumeUrl) {
      setResumeUrlSaved(cached.resumeUrl);
    }
    setResult(cached.result);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleDiscardDraft = () => {
    clearDiagnosticDraft();
    restoredFromDraftOnMountRef.current = false;
    setStep(1);
    setMaxStepReached(1);
    setResumeBanner(null);
    setResumeUrlSaved(null);
    setStepError(null);
    setAnswers({ ...INITIAL_ANSWERS, lgpdVersao: empresa.termoLgpdVersao || '1.0' });
  };

  const validateStep = (): boolean => {
    setStepError(null);
    const errorMsg = validateDiagnosticStep(step, answers);
    if (errorMsg) {
      setStepError(errorMsg);
      return false;
    }
    if (step === 1 && !isValidWhatsApp(answers.whatsapp)) {
      setStepError('Informe um WhatsApp válido com DDD (ex.: +55 (11) 99999-0000 ou +56 9 8888 5566).');
      return false;
    }
    return true;
  };

  const handleNext = async () => {
    if (!validateStep()) return;
    const nextStep = Math.min(6, step + 1);
    navigateToStep(nextStep);
    setMaxStepReached((prev) => Math.max(prev, nextStep));
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (step === 1 || savedLeadId) {
      void persistProgressSession(nextStep, false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (honeypot.trim() !== '') {
      return;
    }
    if (!validateStep()) return;

    try {
      const lastSub = Number(localStorage.getItem(SUBMIT_COOLDOWN_KEY) || '0');
      if (Date.now() - lastSub < 10000) {
        setStepError('Aguarde alguns segundos antes de enviar um novo diagnóstico.');
        return;
      }
      localStorage.setItem(SUBMIT_COOLDOWN_KEY, String(Date.now()));
    } catch {
      // ignore
    }

    setSubmitting(true);
    try {
      const cleanAnswers = sanitizeDiagnosticAnswers(answers, {});
      const diag = runDiagnosticEngine(cleanAnswers, visaCategories, visaRequirements, legalSources, engineOptions);
      const { prioridade, temperatura } = computeLeadPriorityAndTemperature(cleanAnswers, diag);
      const subLabel = diag.recomendada
        ? `${diag.recomendada.visa.codigo} - ${diag.recomendada.visa.nomePortugues}`
        : 'Análise complementar';

      await enqueuePersist(async () => {
        const token =
          sessionTokenRef.current.length >= 20 ? sessionTokenRef.current : generateSecureSessionToken();
        if (token !== sessionTokenRef.current) {
          sessionTokenRef.current = token;
          setSessionToken(token);
        }

        let finalLeadId = savedLeadIdRef.current || 'local-preview';
        const existingLeadId =
          savedLeadIdRef.current && savedLeadIdRef.current !== 'local-preview'
            ? savedLeadIdRef.current
            : undefined;
        let savedToCloud = false;
        const submittedIso = new Date().toISOString();
        const combinedRiskFlags = [
          ...diag.flagsRisco.map((f) => f.pergunta),
          ...diag.flagsRevisaoConsultor.map((f) => f.label),
        ];
        const leadDataPayload = {
          nome: cleanAnswers.nome.trim(),
          whatsapp: cleanAnswers.whatsapp.trim(),
          email: cleanAnswers.email.trim().toLowerCase(),
          cidadeUf: cleanAnswers.cidadeUf.trim(),
          origem: cleanAnswers.origem,
          interesse: diag.recomendada?.visa.nomePortugues || 'Análise migratória',
          respostasTriagem: cleanAnswers,
          subcategoriaSugerida: subLabel,
          notaViabilidade: diag.viabilidade.total,
          confianca: diag.confianca,
          temperatura,
          prioridade,
          flagsRisco: combinedRiskFlags,
          versaoRegras: diag.versaoRegras.versao,
          sessionToken: token,
          statusConclusao: 'Concluído' as const,
          etapaAtual: 6,
          utmSource: utm.source,
          utmMedium: utm.medium,
          utmCampaign: utm.campaign,
          lgpdAceito: cleanAnswers.lgpdAceito,
          lgpdVersao: empresa.termoLgpdVersao || '1.0',
          lgpdData: submittedIso,
        };
        try {
          if (typeof navigator !== 'undefined' && navigator.onLine === false) {
            throw new Error('offline');
          }
          const saved = await saveDiagnosticFirestore(
            leadDataPayload,
            existingLeadId
              ? { existingLeadId, createdAt: leadCreatedAtRef.current }
              : undefined,
          );
          finalLeadId = saved.id;
          savedLeadIdRef.current = saved.id;
          setSavedLeadId(saved.id);
          if (saved.createdAt) {
            leadCreatedAtRef.current = saved.createdAt;
            setLeadCreatedAt(saved.createdAt);
          }
          savedToCloud = true;
        } catch {
          savedToCloud = false;
        }

        const expDays = Math.max(1, empresa.diasExpiracaoLinkDiagnostico || 30);
        const existingSessionCreatedAt = sessionCreatedAtRef.current;
        const sessionPayload = {
          etapaAtual: 6,
          answers: cleanAnswers,
          concluido: true,
          expiraEmMs: Date.now() + expDays * 86400000,
          utm,
        };
        if (savedToCloud) {
          try {
            const savedSess = await saveDiagnosticSessionFirestore(
              token,
              {
                ...sessionPayload,
                leadId: finalLeadId !== 'local-preview' ? finalLeadId : '',
                createdAt: existingSessionCreatedAt,
              },
              !existingSessionCreatedAt,
            );
            const resolvedCreatedAt = existingSessionCreatedAt || savedSess.createdAt;
            if (resolvedCreatedAt) {
              sessionCreatedAtRef.current = resolvedCreatedAt;
              setSessionCreatedAt(resolvedCreatedAt);
            }
          } catch {
            // non-blocking
          }
        } else {
          // Persiste diagnóstico completo localmente para envio automático assim que a conexão retornar
          savePendingOfflineDiagnostic({
            id: `offdiag_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            createdAt: submittedIso,
            sessionToken: token,
            existingLeadId,
            leadPayload: leadDataPayload,
            sessionPayload,
          });
        }

        // Registra a decisão do motor de regras no log interno local para auditoria e revisão da consultoria
        recordRuleEngineDecision({
          mode: savedToCloud ? 'online_nuvem' : 'offline',
          origin: 'diagnostico_publico',
          leadName: cleanAnswers.nome.trim(),
          leadEmail: cleanAnswers.email.trim().toLowerCase(),
          leadId: finalLeadId !== 'local-preview' ? finalLeadId : undefined,
          sessionToken: token,
          ruleVersion: diag.versaoRegras.versao,
          subcategoriaRecomendada: subLabel,
          notaViabilidade: diag.viabilidade.total,
          confianca: diag.confianca,
          regrasAcionadas: diag.regrasAcionadas,
          flagsRisco: combinedRiskFlags,
          fontesLegaisCitadas: diag.fontesLegais.map((f) => `${f.titulo}${f.numeroAno ? ` (${f.numeroAno})` : ''}`),
          motivoModoLocal: savedToCloud
            ? undefined
            : 'Diagnóstico gerado em modo local por falha de rede ou indisponibilidade da nuvem; aguardando sincronização.',
          syncStatus: savedToCloud ? 'sincronizado' : 'pendente',
        });

        const finalUrl = `${window.location.origin}/diagnostico?retomar=${token}`;
        setResumeUrlSaved(finalUrl);
        saveDiagnosticResultCache({
          answers: cleanAnswers,
          result: diag,
          savedLeadId: finalLeadId,
          resumeUrl: finalUrl,
          clearDraft: true,
        });
      });
      setResult(diag);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRefineAi = async () => {
    if (!result || aiLoading) return;
    setAiError(null);
    const subLabel = result.recomendada
      ? `${result.recomendada.visa.codigo} - ${result.recomendada.visa.nomePortugues}`
      : 'Análise complementar';

    const applyLocalSynthesisFallback = (reason: string) => {
      const localDraft = buildLocalDiagnosticSynthesis(answers, result, reason);
      setAiDraft(localDraft);
      setLocalAiRuntimeNotice('local_rules', reason);
      recordRuleEngineDecision({
        mode: typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'online_fallback_regras',
        origin: 'diagnostico_ia_regras',
        leadName: answers.nome?.trim() || undefined,
        leadEmail: answers.email?.trim().toLowerCase() || undefined,
        leadId: savedLeadId && savedLeadId !== 'local-preview' ? savedLeadId : undefined,
        sessionToken: sessionToken || undefined,
        ruleVersion: result.versaoRegras.versao,
        subcategoriaRecomendada: subLabel,
        notaViabilidade: result.viabilidade.total,
        confianca: result.confianca,
        regrasAcionadas: result.regrasAcionadas,
        flagsRisco: [
          ...result.flagsRisco.map((f) => f.pergunta),
          ...result.flagsRevisaoConsultor.map((f) => f.label),
        ],
        fontesLegaisCitadas: result.fontesLegais.map((f) => `${f.titulo}${f.numeroAno ? ` (${f.numeroAno})` : ''}`),
        motivoModoLocal: reason,
        syncStatus: 'pendente',
      });
    };

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      applyLocalSynthesisFallback(
        'Modo local offline ativo: sem conexão de rede para consultar a IA em nuvem. Orientações geradas diretamente pelas regras persistidas no dispositivo.',
      );
      return;
    }

    setAiLoading(true);
    setAiProgress('Iniciando análise...');
    try {
      const sanitizedAnswersForAi = {
        localizacao: answers.localizacao,
        faixaEtaria: answers.faixaEtaria,
        dataNascimentoTitular: answers.dataNascimentoTitular,
        estadoCivilTitular: answers.estadoCivilTitular,
        diasTuristaNoChile: answers.diasTuristaNoChile,
        jaProrrogouTurismo: answers.jaProrrogouTurismo,
        mesesResidenciaChile: answers.mesesResidenciaChile,
        residenteSubcategoriaAtual: answers.residenteSubcategoriaAtual,
        residenteVenceEmDias: answers.residenteVenceEmDias,
        residenteMesesForaUltimoAno: answers.residenteMesesForaUltimoAno,
        entradaRecenteChileTurista: answers.entradaRecenteChileTurista,
        nacionalidadeBrasileira: answers.nacionalidadeBrasileira,
        possuiSegundaNacionalidade: answers.possuiSegundaNacionalidade,
        segundaNacionalidadeQual: answers.segundaNacionalidadeQual,
        passaporteStatus: answers.passaporteStatus,
        passaporteValidadeMeses: answers.passaporteValidadeMeses,
        vinculoFamiliarChile: answers.vinculoFamiliarChile,
        vinculoTipo: answers.vinculoTipo,
        familiarStatusChile: answers.familiarStatusChile,
        vinculoFormalizado: answers.vinculoFormalizado,
        composicaoFamiliar: answers.composicaoFamiliar,
        objetivo: answers.objetivo,
        possuiOfertaTrabalhoFormal: answers.possuiOfertaTrabalhoFormal,
        contratoNotariadoEmpresaChilena: answers.contratoNotariadoEmpresaChilena,
        possuiMatriculaReconhecida: answers.possuiMatriculaReconhecida,
        possuiRendaPassiva: answers.possuiRendaPassiva,
        faixaRendaMensalUsd: answers.faixaRendaMensalUsd,
        possuiCapitalComprovadoOrigem: answers.possuiCapitalComprovadoOrigem,
        investimentoAcima500kUsd: answers.investimentoAcima500kUsd,
        profissaoRegulamentada: answers.profissaoRegulamentada,
        jaTeveResidenciaDefinitiva: answers.jaTeveResidenciaDefinitiva,
        motivoPerdaDefinitiva: answers.motivoPerdaDefinitiva,
        possuiCartaConviteNegocios: answers.possuiCartaConviteNegocios,
        acordoInternacionalTipo: answers.acordoInternacionalTipo,
        overstay: answers.overstay,
        ordenAbandono: answers.ordenAbandono,
        rejeicaoAnterior: answers.rejeicaoAnterior,
        antecedentesCriminais: answers.antecedentesCriminais,
        ingressoPassoNaoHabilitado: answers.ingressoPassoNaoHabilitado,
        expulsaoProibicaoIngresso: answers.expulsaoProibicaoIngresso,
        riscoConsultaConsultor: answers.riscoConsultaConsultor,
        familiaAcompanhante: answers.familiaAcompanhante,
        quantidadeDependentes: answers.quantidadeDependentes,
        prazoPretendido: answers.prazoPretendido,
        documentosJaPossui: answers.documentosJaPossui,
        documentosComplementares: answers.documentosComplementares,
        outrosDocumentosDescricao: answers.outrosDocumentosDescricao,
      };

      const data = await callAiEndpoint<AiDiagnosticDraft>(
        '/api/ai/diagnostico',
        {
          answers: sanitizedAnswersForAi,
          subcategoriaRecomendada: result.recomendada
            ? `${result.recomendada.visa.codigo} - ${result.recomendada.visa.nomePortugues}`
            : '',
          subcategoriaDetalhes: result.recomendada
            ? {
                codigo: result.recomendada.visa.codigo,
                nomePortugues: result.recomendada.visa.nomePortugues,
                nomeEspanhol: result.recomendada.visa.nomeEspanhol,
                permiteDentroChile: result.recomendada.visa.permiteDentroChile,
                permiteTrabalhar: result.recomendada.visa.permiteTrabalhar,
                levaDefinitiva: result.recomendada.visa.levaDefinitiva,
                mesesDefinitiva: result.recomendada.visa.mesesDefinitiva,
                motivo: result.recomendada.motivo,
              }
            : null,
          radarViabilidade: {
            total: result.viabilidade.total,
            veredito: result.viabilidade.veredito,
            confianca: result.confianca,
            dimensoes: result.viabilidade.dimensoes.map((d) => ({
              nome: d.nome,
              pontos: d.pontos,
              maximo: d.maximo,
              percentual: d.maximo > 0 ? Math.round((d.pontos / d.maximo) * 100) : 0,
              observacao: d.observacao,
            })),
          },
          alternativas: result.top3.slice(1, 3).map((alt) => ({
            codigo: alt.visa.codigo,
            nomePortugues: alt.visa.nomePortugues,
            nota: alt.nota,
            permiteDentroChile: alt.visa.permiteDentroChile,
          })),
          flagsRisco: result.flagsRisco.map((f) => ({
            campo: f.campo,
            severidade: f.severidade,
            orientacao: f.orientacao,
          })),
          flagsRevisaoConsultor: result.flagsRevisaoConsultor.map((f) => f.label),
          contradicoes: result.contradicoes.map((c) => c.titulo),
          alertas: result.alertas.slice(0, 8),
          prontidaoDocumental: {
            percentualInicial: result.checklistProntidao.percentualInicial,
            semaforo: result.checklistProntidao.semaforo,
            itensValidadeCurtaPendentes: result.checklistProntidao.itens
              .filter((i) => i.statusInicial === 'Crítico / Validade curta')
              .map((i) => i.nomeDocumento),
          },
          regrasAcionadas: result.regrasAcionadas,
          visaCategories: visaCategories.slice(0, 16).map((v) => ({
            codigo: v.codigo,
            nomePortugues: v.nomePortugues,
            permiteDentroChile: v.permiteDentroChile,
          })),
          legalSources: compactLegalSourcesForAi(result.fontesLegais),
        },
        {
          allowPublic: true,
          streamProgress: false,
          onProgress: (msg) => setAiProgress(msg),
        },
      );
      setAiDraft(data);
      saveAiDraftCache(aiCacheKey, data);
    } catch (err) {
      const msg = sanitizeClientAiError(err);
      if (
        (typeof navigator !== 'undefined' && navigator.onLine === false) ||
        msg.includes('Tempo limite excedido') ||
        msg.includes('Falha de conexão') ||
        msg.includes('Não foi possível gerar o rascunho agora')
      ) {
        applyLocalSynthesisFallback(
          'Conexão com o servidor de IA indisponível no momento. Orientações geradas automaticamente pelo motor local de regras persistido.',
        );
      } else {
        setAiError(msg);
      }
    } finally {
      setAiLoading(false);
      setAiProgress(null);
    }
  };

  const handleRestart = () => {
    clearAiDraftCache(aiCacheKey);
    setResult(null);
    setAiDraft(null);
    setAiError(null);
    setAiProgress(null);
    const freshToken = generateSecureSessionToken();
    savedLeadIdRef.current = null;
    leadCreatedAtRef.current = undefined;
    sessionCreatedAtRef.current = undefined;
    sessionTokenRef.current = freshToken;
    setSavedLeadId(null);
    setLeadCreatedAt(undefined);
    setSessionCreatedAt(undefined);
    setSessionToken(freshToken);
    setResumeUrlSaved(null);
    setResumeBanner(null);
    setStep(1);
    setMaxStepReached(1);
    setPrevRadarSnapshot(null);
    smartUndoSnapshotRef.current = null;
    setCanUndoSmart(false);
    restoredFromDraftOnMountRef.current = false;
    clearDiagnosticDraft();
    setAnswers({ ...INITIAL_ANSWERS, lgpdVersao: empresa.termoLgpdVersao || '1.0' });
  };

  const setSensitiveChoice = (field: RiskFieldKey, choice: 'sim' | 'nao' | 'consultor') => {
    const currentList = answers.riscoConsultaConsultor || [];
    if (choice === 'consultor') {
      updateAnswers({
        [field]: null,
        riscoConsultaConsultor: currentList.includes(field) ? currentList : [...currentList, field],
      });
    } else {
      updateAnswers({
        [field]: choice === 'sim',
        riscoConsultaConsultor: currentList.filter((k) => k !== field),
      });
    }
  };

  const addFamilyMember = () => {
    updateAnswers(addDependentMember(answers));
  };

  const updateFamilyMember = (idx: number, patch: Partial<DiagnosticFamilyMemberInput>) => {
    const list = [...(answers.pessoasFamilia || [])];
    list[idx] = { ...list[idx], ...patch };
    updateAnswers({ pessoasFamilia: list });
  };

  const removeFamilyMember = (idx: number) => {
    updateAnswers(removeFamilyMemberSafe(answers, idx));
  };

  const handleEditAnswersFromResult = () => {
    setResult(null);
    setStepError(null);
    setMaxStepReached(6);
    navigateToStep(6);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (result) {
    const effectiveMode: 'public' | 'consultant' = isAdmin && adminViewFull ? 'consultant' : 'public';
    return (
      <MotionConfig reducedMotion="user">
        <div className="py-10 lg:py-14 bg-[var(--color-bg)] dark:bg-[#070E1C] min-h-screen">
          <motion.div
            initial={{ opacity: 0, scale: 0.982, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-6xl mx-auto px-4 sm:px-6 space-y-5"
          >
          {isAdmin && (
            <div className="no-print bg-white dark:bg-[#0D1422] border border-[#E5DFD2] dark:border-[#1E2E47] rounded-xl overflow-hidden shadow-xs">
              <BrandRibbon className="h-[2.5px] w-full" />
              <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 text-[#0B1F33] dark:text-slate-100">
                  <ShieldCheck className="w-4 h-4 text-[#146B43] dark:text-emerald-400 shrink-0" />
                  <span>
                    <strong>Acesso Administrador:</strong> o cliente final visualiza apenas o resumo básico; você pode alternar para conferir o relatório completo.
                  </span>
                </div>
                <div className="inline-flex rounded-lg border border-[#DDD6C7] dark:border-[#2C3F5E] bg-[#F7F5F0] dark:bg-[#111C30] p-0.5">
                  <button
                    type="button"
                    onClick={() => setAdminViewFull(false)}
                    className={`px-3 py-1.5 rounded-md font-semibold transition-colors ${
                      !adminViewFull ? 'bg-[#0B1F33] text-white' : 'text-slate-700 dark:text-slate-200 hover:text-[#0B1F33]'
                    }`}
                  >
                    Visão do Cliente (Básica)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdminViewFull(true)}
                    className={`px-3 py-1.5 rounded-md font-semibold transition-colors ${
                      adminViewFull ? 'bg-[#0B1F33] text-white' : 'text-slate-700 dark:text-slate-200 hover:text-[#0B1F33]'
                    }`}
                  >
                    Diagnóstico Completo (Admin)
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Barra de Compartilhamento Familiar & Código de Continuidade */}
          <div className="no-print rounded-xl border border-[#CBD5E1] dark:border-[#1E2E47] bg-white dark:bg-[#0D1422] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-[#0B1F33] dark:text-slate-100">
              <span className="w-8 h-8 rounded-lg bg-[#EFF6FF] dark:bg-[#13233E] text-[#1D4ED8] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
                <Share2 className="w-4 h-4" />
              </span>
              <div>
                <p className="font-semibold">
                  Código do diagnóstico: <span className="font-mono text-[#1D4ED8] dark:text-[#60A5FA]">{shareDiagnosticInfo.code}</span>
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Compartilhe o cenário com cônjuge ou família sem expor seu e-mail ou telefone na URL.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyShareDiagnostic}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#24324A] bg-slate-50 dark:bg-[#111C30] text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#182742] transition-colors"
              >
                {shareCopied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                {shareCopied ? 'Link copiado' : 'Copiar link'}
              </button>
              <button
                type="button"
                onClick={handleShareDiagnosticWhatsApp}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Enviar à família
              </button>
            </div>
          </div>

          <DiagnosticReportView
            mode={effectiveMode}
            result={result}
            answers={answers}
            empresa={empresa}
            savedLeadId={savedLeadId}
            resumeUrl={resumeUrlSaved}
            aiDraft={isAdmin ? aiDraft : null}
            aiLoading={isAdmin ? aiLoading : false}
            aiProgress={isAdmin ? aiProgress : null}
            aiError={isAdmin ? aiError : null}
            onRefineAi={isAdmin ? () => void handleRefineAi() : undefined}
            onUpdateAiDraft={isAdmin ? handleUpdateAiDraft : undefined}
            onOpenLaw={isAdmin ? () => setLawOpen(true) : undefined}
            onOpenCalendly={() => setCalendlyOpen(true)}
            onEditAnswers={handleEditAnswersFromResult}
            onRestart={handleRestart}
            onNavigate={onNavigate}
            onSimulatePublicAnswers={handleSimulatePublicAnswers}
          />
          </motion.div>
          <CalendlyModal open={calendlyOpen} onClose={() => setCalendlyOpen(false)} />
          {isAdmin && (
            <LegalBaseModal
              open={lawOpen}
              onClose={() => setLawOpen(false)}
              title="Base Legal Consultada — Legislação Chilena, Brasileira e Mercosul"
              sources={result.fontesLegais}
            />
          )}
        </div>
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="py-8 lg:py-12 bg-[var(--color-bg)] dark:bg-[#070E1C] min-h-screen">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6">
        {/* Cabeçalho Corporativo do Diagnóstico */}
        <section className="rounded-xl overflow-hidden border border-[#1E293B] bg-[#070E1C] text-white">
          <div className="px-6 sm:px-8 py-7 sm:py-8 space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
              <div className="space-y-2.5 max-w-2xl">
                <p className="text-xs font-semibold tracking-[0.06em] text-[#C9A86A]">
                  Avaliação Consultiva Gratuita · 6 Etapas Rápidas · Sigilo LGPD
                </p>
                <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-white leading-[1.1] text-balance">
                  Descubra em 2 minutos qual o caminho mais seguro e econômico para a sua mudança ao Chile.
                </h1>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Atuamos exclusivamente na assessoria de imigração (Visto SERMIG e RUT): analisamos seu perfil, evitamos erros caros no protocolo e entregamos seu Plano Migratório em PDF, além de conectar você a parceiros imobiliários e especialistas de confiança.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 shrink-0 border-t lg:border-t-0 border-white/10 pt-4 lg:pt-0">
                <button
                  type="button"
                  onClick={handleCopyShareDiagnostic}
                  title={`Código ${shareDiagnosticInfo.code} — copiar link para continuar ou compartilhar com a família`}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg border border-white/20 bg-white/[0.05] hover:bg-white/[0.1] text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0"
                >
                  {shareCopied ? (
                    <Check className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
                  ) : (
                    <Share2 className="w-3.5 h-3.5 shrink-0 text-[#60A5FA]" />
                  )}
                  {shareCopied ? 'Link copiado' : `Compartilhar · ${shareDiagnosticInfo.code}`}
                </button>
                <button
                  type="button"
                  onClick={() => setOnboardingOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg border border-white/20 bg-white/[0.05] hover:bg-white/[0.1] text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0"
                >
                  <Compass className="w-3.5 h-3.5 shrink-0 text-[#C9A86A]" />
                  Guia rápido
                </button>
                <div className="text-left lg:text-right">
                  <p className="text-xs font-medium text-slate-400">Progresso da análise</p>
                  <p className="font-mono text-2xl font-bold text-white tabular-nums">
                    {adaptiveMeta.percentualProgresso}%
                  </p>
                  <p className="text-[11px] text-slate-400 tabular-nums">
                    Etapa {step} de 6 · ~{adaptiveMeta.tempoEstimadoMinutos} min restante(s)
                  </p>
                </div>
              </div>
            </div>

            <div
              className="h-1 rounded-full bg-white/15 dark:bg-[#0D1422]/15 overflow-hidden"
              role="progressbar"
              aria-valuenow={adaptiveMeta.percentualProgresso}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <motion.div
                className="h-full rounded-full bg-[#3B82F6]"
                initial={false}
                animate={{ width: `${Math.max(10, adaptiveMeta.percentualProgresso)}%` }}
                transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>

            <nav className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2" aria-label="Etapas do diagnóstico">
              {STEP_LABELS.map((item) => {
                const isCurrent = step === item.num;
                const isReachable = item.num <= maxStepReached;
                const isDone = item.num < step;
                return (
                  <button
                    key={item.num}
                    type="button"
                    disabled={!isReachable}
                    onClick={() => {
                      if (isReachable) {
                        setStepError(null);
                        navigateToStep(item.num);
                      }
                    }}
                    className={`px-3 py-2.5 rounded-lg border text-left text-xs transition-colors ${
                      isCurrent
                        ? 'bg-white dark:bg-[#E5C76B] text-[#070E1C] border-white dark:border-[#E5C76B] font-semibold'
                        : isDone
                          ? 'bg-white/10 dark:bg-[#0D1422]/10 text-white border-white/25 hover:bg-white/15 dark:hover:bg-[#162238] font-medium'
                          : isReachable
                            ? 'bg-white/[0.04] text-slate-200 border-white/15 hover:bg-white/10 dark:hover:bg-[#162238]'
                            : 'bg-white/[0.02] text-slate-500 dark:text-slate-400 border-white/10 cursor-not-allowed'
                    }`}
                  >
                    <span className="flex items-center justify-between gap-1 text-[10px] font-mono tabular-nums opacity-80">
                      <span>0{item.num}</span>
                      {isDone && <Check className="w-3 h-3 text-[#60A5FA]" />}
                    </span>
                    <span className="block truncate mt-0.5">{item.title}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </section>

        {/* Barra Compacta de Radar ao Vivo em Telas Mobile (< lg) */}
        <div
          data-onboarding-target="live-radar-mobile"
          className="lg:hidden rounded-xl border border-[#1E293B] bg-[#070E1C] text-white px-4 py-3 flex items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#C9A86A]">
              Radar ao vivo · Tendência SERMIG
            </p>
            <p className="text-xs font-bold text-white truncate mt-0.5">
              {livePreview.subcategoriaLider?.nomePortugues || 'Calculando enquadramento...'}
            </p>
          </div>
          <div className="text-right shrink-0">
            <span className="font-mono text-xl font-bold text-white tabular-nums">
              {Math.round(liveResult.viabilidade?.total || 0)}
            </span>
            <span className="font-mono text-[11px] text-slate-400">/100</span>
          </div>
        </div>

        {/* Banner de Cache Local (Rascunho Retomado ou Último Resultado Salvo no AppContext) */}
        {(restoredFromDraftOnMountRef.current || diagnosticCache.lastResult) && (
          <div
            data-testid="diag-cache-banner"
            className="rounded-xl border border-[#CBD5E1] dark:border-[#1E293B] bg-white dark:bg-[#0D1422] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3 min-w-0">
              <span className="w-9 h-9 rounded-lg bg-[#F1F5F9] dark:bg-[#132038] text-[#0F3D91] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
                <History className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 space-y-0.5">
                {restoredFromDraftOnMountRef.current && diagnosticCache.draft ? (
                  <>
                    <p className="text-xs font-bold text-[#070E1C] dark:text-white">
                      Rascunho retomado automaticamente — Etapa {diagnosticCache.draft.step} de 6 (
                      {diagnosticCache.draft.completionPct}% preenchido)
                    </p>
                    <p className="text-xs text-[#475569] dark:text-slate-400">
                      Salvo localmente em {formatCacheTimestampPT(diagnosticCache.draft.updatedAt)}. Continue de onde parou sem preencher tudo novamente.
                    </p>
                  </>
                ) : diagnosticCache.lastResult ? (
                  <>
                    <p className="text-xs font-bold text-[#070E1C] dark:text-white">
                      Último diagnóstico salvo em cache —{' '}
                      {diagnosticCache.lastResult.result.recomendada?.visa.nomePortugues || 'Análise Migratória'} (
                      {Math.round(diagnosticCache.lastResult.result.viabilidade.total)}/100)
                    </p>
                    <p className="text-xs text-[#475569] dark:text-slate-400">
                      Concluído em {formatCacheTimestampPT(diagnosticCache.lastResult.savedAt)}. Reabra o relatório completo em 1 clique ou inicie uma nova simulação abaixo.
                    </p>
                  </>
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {diagnosticCache.lastResult && (
                <button
                  type="button"
                  data-testid="diag-open-cached-result-btn"
                  onClick={handleOpenCachedResult}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#070E1C] dark:bg-[#3B82F6] text-white text-xs font-semibold hover:opacity-95 transition-opacity whitespace-nowrap"
                >
                  <History className="w-3.5 h-3.5" aria-hidden="true" />
                  Abrir último resultado salvo
                </button>
              )}
              {restoredFromDraftOnMountRef.current && (
                <button
                  type="button"
                  data-testid="diag-discard-draft-btn"
                  onClick={handleDiscardDraft}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5E7EB] dark:border-[#334155] bg-[#F7F8FA] dark:bg-[#0A101C] text-xs font-semibold text-[#334155] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Descartar rascunho
                </button>
              )}
              {diagnosticCache.lastResult && !restoredFromDraftOnMountRef.current && (
                <button
                  type="button"
                  onClick={() => clearDiagnosticCache()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5E7EB] dark:border-[#334155] text-xs font-medium text-[#475569] dark:text-slate-400 hover:text-[#070E1C] dark:hover:text-white transition-colors whitespace-nowrap"
                >
                  Limpar cache
                </button>
              )}
            </div>
          </div>
        )}

        {resumeBanner && (
          <div
            data-testid="diag-resume-feedback"
            className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-xs text-emerald-900 dark:text-emerald-200 font-medium"
          >
            {resumeBanner}
          </div>
        )}

        {resumeUrlSaved && (
          <div className="p-3.5 rounded-xl bg-slate-100 dark:bg-[#0D1422] border border-slate-300 dark:border-[#1E293B] text-xs text-slate-800 dark:text-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-semibold">
                Link salvo para continuar depois (validade de {empresa.diasExpiracaoLinkDiagnostico || 30} dias):
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 break-all mt-0.5">{resumeUrlSaved}</p>
            </div>
            <button
              type="button"
              onClick={() => navigator.clipboard?.writeText(resumeUrlSaved).catch(() => {})}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white dark:bg-[#111C30] border border-slate-300 dark:border-[#24324A] text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#192842]"
            >
              <Copy className="w-3.5 h-3.5" />
              Copiar link
            </button>
          </div>
        )}

        {/* Layout 12 colunas: Formulário adaptativo em 6 etapas (8 cols) + Radar de Viabilidade ao Vivo (4 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            data-onboarding-target="wizard-form"
            onSubmit={handleSubmit}
            className="lg:col-span-8 bg-white dark:bg-[#0D1524] border border-[#E2E8F0] dark:border-[#1E293B] rounded-2xl p-6 sm:p-8 space-y-6 shadow-[0_6px_24px_rgba(9,15,26,0.04)]"
          >
            {/* Anti-spam Honeypot */}
            <div className="hidden" aria-hidden="true">
              <label htmlFor="diag-website-hp">Não preencha este campo</label>
              <input
                id="diag-website-hp"
                name="hp_company_url_ignore"
                type="text"
                tabIndex={-1}
                autoComplete="new-password"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />
            </div>

            <AnimatePresence initial={false}>
              {stepError && (
                <motion.div
                  key="step-error"
                  role="alert"
                  initial={{ opacity: 0, scale: 0.98, y: -6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98, y: -6 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 text-xs font-medium text-[#A61C2B] dark:text-red-400"
                >
                  {stepError}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Contradições com correção automática em 1 clique */}
            {step > 1 && contradictions.length > 0 && (
              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-950 dark:text-amber-300 space-y-2.5">
                <p className="font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0" />
                  Inconsistência detectada — revise ou corrija em 1 clique
                </p>
                <div className="space-y-2">
                  {contradictions.map((c) => (
                    <div
                      key={c.codigo}
                      className="p-3 rounded-lg bg-white dark:bg-[#0D1422] border border-amber-200/80 dark:border-amber-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="space-y-0.5">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">{c.titulo}</p>
                        <p className="text-slate-600 dark:text-slate-300">{c.perguntaEsclarecimento}</p>
                      </div>
                      {c.fixPatch && c.fixLabel && (
                        <button
                          type="button"
                          onClick={() => updateAnswers(c.fixPatch!)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-semibold hover:bg-slate-800 whitespace-nowrap shrink-0"
                        >
                          <Wrench className="w-3 h-3" />
                          {c.fixLabel}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Faixa contextual da etapa atual (por que o SERMIG avalia estes dados) */}
            {STEP_SERMIG_CONTEXT[step] && (
              <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#111A2C] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#0F3D91] dark:text-[#60A5FA]">
                    Etapa 0{step}/06 · {STEP_SERMIG_CONTEXT[step].foco}
                  </p>
                  <p className="text-xs text-[#475569] dark:text-slate-300 mt-0.5 leading-relaxed">
                    {STEP_SERMIG_CONTEXT[step].justificativa}
                  </p>
                </div>
                {livePreview.subcategoriaLider && (
                  <div className="shrink-0 sm:text-right border-t sm:border-t-0 pt-2 sm:pt-0 border-[#E5E7EB] dark:border-[#1E293B] sm:max-w-[270px]">
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Rota líder atual
                    </p>
                    <p className="text-xs font-bold text-[#0B1628] dark:text-white leading-snug">
                      {livePreview.subcategoriaLider.nomePortugues}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Transição suave (fade-in + scale-up) entre as 6 etapas do Diagnóstico Inteligente */}
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`diag-step-${step}`}
                initial={{ opacity: 0, scale: 0.975, y: stepDirection > 0 ? 14 : -12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.985, y: stepDirection > 0 ? -10 : 12 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              >
            {/* ETAPA 1 */}
            {step === 1 && (
              <div className="space-y-5">
                <div className="space-y-1">
                  <h2 className="text-lg font-semibold text-[#0B1628] dark:text-white">1. Vamos começar: como podemos falar com você?</h2>
                  <p className="text-xs text-[#64748B] dark:text-slate-400">
                    Fique tranquilo (LGPD): não pedimos CPF nem número de passaporte agora. Seus dados servem apenas para gerar e salvar seu plano com segurança.
                  </p>
                </div>

                {/* Assistente de Preenchimento Inteligente em Linguagem Natural + 4 Cenários Rápidos */}
                <SmartCaseIntakeBar
                  currentAnswers={answers}
                  onApplyPatch={handleApplySmartPatch}
                  onUndoLastPatch={handleUndoSmartPatch}
                  canUndo={canUndoSmart}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-nome">
                      Nome completo *
                    </label>
                    <input
                      id="diag-nome"
                      required
                      value={answers.nome}
                      onChange={(e) => updateAnswers({ nome: e.target.value })}
                      className="w-full px-3 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-sm text-[#0B1628] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F3D91]/35 dark:focus:ring-[#3B82F6]/40"
                    />
                    {answers.nome && answers.nome.trim().length < 2 && (
                      <p className="text-[11px] text-[#A61C2B] dark:text-red-400 mt-1">Digite seu nome completo.</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-whats">
                      WhatsApp *
                    </label>
                    <input
                      id="diag-whats"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      required
                      value={answers.whatsapp}
                      onChange={(e) => updateAnswers({ whatsapp: maskPhoneBR(e.target.value) })}
                      placeholder="+55 (11) 99999-0000 ou +56 9 8888 5566"
                      className="w-full px-3 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-sm text-[#0B1628] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0F3D91]/35 dark:focus:ring-[#3B82F6]/40"
                    />
                    {answers.whatsapp ? (
                      isValidWhatsApp(answers.whatsapp) ? (
                        <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-1 flex items-center gap-1">
                          <Check className="w-3 h-3" /> Número válido.
                        </p>
                      ) : (
                        <p className="text-[11px] text-amber-800 dark:text-amber-300 mt-1">
                          Informe o DDD e o número completo. Para números do Chile ou do exterior, inicie com &quot;+&quot; (ex.: +56 9 8888 5566).
                        </p>
                      )
                    ) : (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                        Para números do Chile ou do exterior, inicie com &quot;+&quot; (ex.: +56 9 8888 5566).
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-email">
                      E-mail *
                    </label>
                    <input
                      id="diag-email"
                      type="email"
                      required
                      value={answers.email}
                      onChange={(e) => updateAnswers({ email: e.target.value })}
                      className="w-full px-3 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-sm text-[#0B1628] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F3D91]/35 dark:focus:ring-[#3B82F6]/40"
                    />
                    {answers.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(answers.email.trim()) && (
                      <p className="text-[11px] text-amber-800 dark:text-amber-300 mt-1">Verifique o formato do e-mail (ex.: nome@dominio.com).</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-cidade">
                      Cidade / UF atual
                    </label>
                    <input
                      id="diag-cidade"
                      value={answers.cidadeUf}
                      onChange={(e) => updateAnswers({ cidadeUf: e.target.value })}
                      placeholder="Ex.: São Paulo - SP ou Santiago"
                      className="w-full px-3 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-sm text-[#0B1628] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-origem">
                      Como conheceu a D&amp;M?
                    </label>
                    <select
                      id="diag-origem"
                      value={answers.origem}
                      onChange={(e) => updateAnswers({ origem: e.target.value as DiagnosticAnswers['origem'] })}
                      className="w-full px-3 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-sm text-[#0B1628] dark:text-white"
                    >
                      <option value="Site">Site</option>
                      <option value="Instagram">Instagram</option>
                      <option value="Indicação">Indicação</option>
                      <option value="Parceiro">Parceiro</option>
                      <option value="Outro">Outro</option>
                    </select>
                  </div>
                </div>

              </div>
            )}

            {/* ETAPA 2 */}
            {step === 2 && (
              <div className="space-y-4">
                <h2 className="text-lg font-semibold text-[#0B1628] dark:text-white">2. Onde você está hoje e como está seu passaporte?</h2>

                <div className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200" htmlFor="diag-loc">
                      De onde você está planejando essa mudança agora?
                    </label>
                    <ContextualHelp
                      title="Por que isso faz toda diferença?"
                      text="Pela regra atual do Chile (Ley Nº 21.325), quem está como turista geralmente não pode pedir o primeiro visto lá dentro — salvo casos específicos como família formalizada. Saber disso agora evita gastos e sustos."
                      sourceLabel={legalSourceText('leg_ley_21325')}
                    />
                  </div>
                  <select
                    id="diag-loc"
                    value={answers.localizacao}
                    onChange={(e) => updateAnswers({ localizacao: e.target.value as DiagnosticLocation })}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-sm bg-white dark:bg-[#0B1220] text-[#0B1628] dark:text-white"
                  >
                    <option value="No Brasil">Estou no Brasil planejando minha mudança</option>
                    <option value="No Chile como turista">Já estou no Chile como turista</option>
                    <option value="No Chile com residência">Já moro no Chile com residência vigente</option>
                    <option value="Em outro país">Estou vivendo em outro país</option>
                  </select>
                </div>

                {/* Perguntas dinâmicas SERMIG exclusivas para quem já reside no Chile */}
                {answers.localizacao === 'No Chile com residência' && (
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-slate-50 dark:bg-[#111C30] space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        Detalhamento da Residência Vigente (Base SERMIG · Legislação Chilena)
                      </p>
                      <ContextualHelp
                        title="Janela de 90 a 10 dias"
                        text="Pelo Decreto Supremo chileno Nº 296/2022, prorrogações e pedidos de Residência Definitiva devem ser protocolados entre 90 e 10 dias antes do vencimento."
                        sourceLabel={legalSourceText('leg_dec_296_2022')}
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-res-subcat">
                          Subcategoria atual da residência
                        </label>
                        <select
                          id="diag-res-subcat"
                          value={answers.residenteSubcategoriaAtual || ''}
                          onChange={(e) => updateAnswers({ residenteSubcategoriaAtual: e.target.value || undefined })}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-sm bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                        >
                          <option value="">Selecione sua subcategoria atual...</option>
                          {residentSubcatOptions.map((opt) => (
                            <option key={opt.codigo} value={opt.codigo}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        {selectedResidentSubcat && !selectedResidentSubcat.levaDefinitiva && (
                          <p className="text-[11px] text-amber-800 dark:text-amber-300 mt-1">
                            Atenção SERMIG: esta subcategoria não conduz diretamente à Residência Definitiva — avaliamos mudança de subcategoria dentro do Chile.
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-meses-res">
                          Há quantos meses possui residência vigente?
                        </label>
                        <input
                          id="diag-meses-res"
                          type="number"
                          min={0}
                          max={240}
                          value={answers.mesesResidenciaChile ?? 0}
                          onChange={(e) => updateAnswers({ mesesResidenciaChile: Number(e.target.value) })}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-sm tabular-nums bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                        />
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                          12 meses (Subcats. 01/12 ou vínculo chileno — Art. 79) ou 24 meses (regra geral): análise de Residência Definitiva.
                        </p>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-res-vence">
                          Prazo até o vencimento da residência atual
                        </label>
                        <select
                          id="diag-res-vence"
                          value={answers.residenteVenceEmDias || ''}
                          onChange={(e) =>
                            updateAnswers({
                              residenteVenceEmDias: (e.target.value || undefined) as DiagnosticAnswers['residenteVenceEmDias'],
                            })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-sm bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                        >
                          <option value="">Selecione o prazo...</option>
                          <option value="mais_90">Mais de 90 dias para vencer</option>
                          <option value="entre_90_e_10">Entre 90 e 10 dias (janela legal aberta)</option>
                          <option value="menos_10">Menos de 10 dias para vencer (urgente)</option>
                          <option value="vencida">Já vencida</option>
                        </select>
                      </div>

                      {(answers.mesesResidenciaChile ?? 0) >= 12 && (
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-res-fora">
                            Meses fora do Chile nos últimos 12 meses
                          </label>
                          <input
                            id="diag-res-fora"
                            type="number"
                            min={0}
                            max={12}
                            value={answers.residenteMesesForaUltimoAno ?? 0}
                            onChange={(e) => updateAnswers({ residenteMesesForaUltimoAno: Number(e.target.value) })}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-sm tabular-nums bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                          />
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                            Art. 79 da Ley chilena Nº 21.325: ausências acima de 2 meses (regra 12m) ou 6 meses (regra 24m) podem exigir prazo maior.
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Controle de Permanência Transitória (Turista no Chile — Art. 50 / Art. 107 Ley 21.325) */}
                {answers.localizacao === 'No Chile como turista' && (
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-slate-50 dark:bg-[#111C30] space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        Controle de Permanência Transitória (Art. 50 / Art. 107 Ley Nº 21.325)
                      </p>
                      <ContextualHelp
                        title="Regra dos 90 dias + prorrogação"
                        text="Turistas têm até 90 dias corridos no Chile. Antes do vencimento, é possível solicitar prorrogação única de +90 dias no SERMIG (taxa aproximada USD 100). Ultrapassar o prazo sem prorrogação gera multa administrativa (Art. 107)."
                        sourceLabel={legalSourceText('leg_ley_21325')}
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-dias-turista">
                          Há quantos dias está no Chile nesta entrada?
                        </label>
                        <select
                          id="diag-dias-turista"
                          value={answers.diasTuristaNoChile || ''}
                          onChange={(e) =>
                            updateAnswers({
                              diasTuristaNoChile: (e.target.value || undefined) as DiagnosticAnswers['diasTuristaNoChile'],
                            })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-sm bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                        >
                          <option value="">Selecione a faixa de dias...</option>
                          <option value="ate_74">Até 74 dias (dentro do prazo regular)</option>
                          <option value="entre_75_90">75 a 90 dias (janela de prorrogação Art. 50)</option>
                          <option value="entre_91_180">91 a 180 dias (exige prorrogação ou atenção a multa)</option>
                          <option value="mais_180">Mais de 180 dias (irregularidade / Art. 107)</option>
                        </select>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                          Prazo inicial de Permanência Transitória: 90 dias (máximo 180 dias com prorrogação).
                        </p>
                      </div>
                      <div className="flex flex-col justify-between">
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-prorrog-tur">
                          Já solicitou prorrogação de turismo (+90 dias)?
                        </label>
                        <select
                          id="diag-prorrog-tur"
                          value={
                            answers.jaProrrogouTurismo === true
                              ? 'sim'
                              : answers.jaProrrogouTurismo === false
                                ? 'nao'
                                : ''
                          }
                          onChange={(e) =>
                            updateAnswers({
                              jaProrrogouTurismo:
                                e.target.value === 'sim' ? true : e.target.value === 'nao' ? false : null,
                            })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-sm bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                        >
                          <option value="">Selecione...</option>
                          <option value="nao">Não solicitei prorrogação</option>
                          <option value="sim">Sim, já prorroguei (+90 dias)</option>
                        </select>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                          Identifica urgência de saída, prorrogação ou cálculo de multa.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {(answers.localizacao === 'No Brasil' || answers.localizacao === 'Em outro país') && (
                  <BooleanChoice
                    label="Esteve no Chile recentemente como turista e ainda possui saída ou pendência em aberto?"
                    value={answers.entradaRecenteChileTurista ?? false}
                    onChange={(val) => updateAnswers({ entradaRecenteChileTurista: val })}
                    helpTitle="Como isso afeta?"
                    helpText="Caso tenha havido permanência irregular recente ou saída sem registro migratório regular na fronteira chilena, avaliamos essa situação antes de realizar um novo protocolo."
                    sourceLabel={legalSourceText('leg_ley_21325')}
                  />
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-nasc-titular">
                      Data de nascimento (opcional)
                    </label>
                    <SafeDateInput
                      id="diag-nasc-titular"
                      value={answers.dataNascimentoTitular || ''}
                      onChange={(val) => {
                        const calcAge = calculateDependentAge({ dataNascimento: val });
                        const nextPatch: Partial<DiagnosticAnswers> = { dataNascimentoTitular: val || undefined };
                        if (calcAge !== null) {
                          if (calcAge < 18 && answers.faixaEtaria === 'maior_18') {
                            nextPatch.faixaEtaria = 'menor_18_com_pais';
                          } else if (calcAge >= 18 && answers.faixaEtaria !== 'maior_18') {
                            nextPatch.faixaEtaria = 'maior_18';
                          }
                        }
                        updateAnswers(nextPatch);
                      }}
                      className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-sm font-mono tabular-nums bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                    />
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      Define isenção de taxa SERMIG (&lt;18 anos) e antecedentes.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-faixa-etaria">
                      Faixa etária do solicitante
                    </label>
                    <select
                      id="diag-faixa-etaria"
                      value={answers.faixaEtaria || 'maior_18'}
                      onChange={(e) => updateAnswers({ faixaEtaria: e.target.value as DiagnosticAnswers['faixaEtaria'] })}
                      className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-sm bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                    >
                      <option value="maior_18">Maior de 18 anos</option>
                      <option value="menor_18_com_pais">Menor de 18 anos acompanhado dos pais</option>
                      <option value="menor_18_desacompanhado">Menor de 18 anos desacompanhado</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-estado-civil">
                      Estado civil (opcional)
                    </label>
                    <select
                      id="diag-estado-civil"
                      value={answers.estadoCivilTitular || ''}
                      onChange={(e) =>
                        updateAnswers({
                          estadoCivilTitular: (e.target.value || undefined) as DiagnosticAnswers['estadoCivilTitular'],
                        })
                      }
                      className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-sm bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                    >
                      <option value="">Prefiro não informar</option>
                      <option value="Solteiro(a)">Solteiro(a)</option>
                      <option value="Casado(a)">Casado(a)</option>
                      <option value="União Estável / AUC">União Estável / AUC</option>
                      <option value="Divorciado(a)">Divorciado(a)</option>
                      <option value="Viúvo(a)">Viúvo(a)</option>
                    </select>
                  </div>
                </div>

                <BooleanChoice
                  label="Possui nacionalidade brasileira?"
                  value={answers.nacionalidadeBrasileira}
                  onChange={(val) => updateAnswers({ nacionalidadeBrasileira: val })}
                  helpTitle="Por que o Acordo Mercosul importa?"
                  helpText="Brasileiros têm direito ao Acordo Internacional de Residência Mercosul (Subcategoria 15 no SERMIG), que permite trabalhar no Chile sem exigir oferta de emprego prévia nem comprovação de renda mínima."
                  sourceLabel={legalSourceText('leg_acordo_mercosul')}
                />

                <BooleanChoice
                  label="Possui segunda nacionalidade?"
                  value={answers.possuiSegundaNacionalidade}
                  onChange={(val) => updateAnswers({ possuiSegundaNacionalidade: val })}
                />

                {answers.possuiSegundaNacionalidade && (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200" htmlFor="diag-seg-nac">
                      Qual segunda nacionalidade?
                    </label>
                    <input
                      id="diag-seg-nac"
                      value={answers.segundaNacionalidadeQual || ''}
                      onChange={(e) => updateAnswers({ segundaNacionalidadeQual: e.target.value })}
                      placeholder="Ex.: Argentina, Uruguaia, Italiana, Portuguesa"
                      className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-sm bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                    />
                    {mercosulViaSegundaNac && (
                      <p className="text-xs text-[#1E7E34] dark:text-emerald-400 font-medium flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                        Nacionalidade reconhecida no Acordo Internacional Mercosul (elegível à Subcategoria 15).
                      </p>
                    )}
                  </div>
                )}

                <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-sm font-medium text-[#0B1628] dark:text-white" htmlFor="diag-pass-status">
                      Situação atual do passaporte
                    </label>
                    <ContextualHelp
                      title="Por que perguntamos a validade?"
                      text="Para solicitações de residência a partir do exterior no SERMIG, recomenda-se passaporte com validade mínima de 12 meses, evitando o vencimento antes da emissão do Estampado Electrónico."
                    />
                  </div>
                  <select
                    id="diag-pass-status"
                    value={answers.passaporteStatus || 'valido'}
                    onChange={(e) => {
                      const st = e.target.value as NonNullable<DiagnosticAnswers['passaporteStatus']>;
                      updateAnswers({
                        passaporteStatus: st,
                        passaporteValidadeMeses: st === 'valido' ? Math.max(12, answers.passaporteValidadeMeses || 24) : 0,
                      });
                    }}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-sm bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                  >
                    <option value="valido">Passaporte válido</option>
                    <option value="vencido">Passaporte vencido</option>
                    <option value="nao_possui">Ainda não possuo passaporte</option>
                  </select>

                  {answers.passaporteStatus !== 'nao_possui' && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-pass">
                        Validade restante aproximada (em meses)
                      </label>
                      <input
                        id="diag-pass"
                        type="number"
                        min={0}
                        max={120}
                        value={answers.passaporteValidadeMeses}
                        onChange={(e) => updateAnswers({ passaporteValidadeMeses: Number(e.target.value) })}
                        className="w-full px-3 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-sm tabular-nums bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                      />
                      {answers.passaporteValidadeMeses > 0 && answers.passaporteValidadeMeses < 12 && (
                        <p className="text-[11px] text-amber-800 dark:text-amber-300 mt-1">
                          Atenção: validade inferior a 12 meses reduz o índice de prontidão documental; recomenda-se a renovação prévia na Polícia Federal brasileira.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ETAPA 3 */}
            {step === 3 && (
              <div className="space-y-4">
                <h2 className="text-lg font-semibold text-[#0B1628] dark:text-white">3. Você já tem laços familiares no Chile?</h2>
                <BooleanChoice
                  label="Você tem cônjuge, união civil registrada, filho(a) chileno(a) ou pais morando regularmente no Chile?"
                  value={answers.vinculoFamiliarChile}
                  onChange={(val) => updateAnswers({ vinculoFamiliarChile: val })}
                  helpTitle="Como sua família pode facilitar o visto"
                  helpText="Ter vínculo familiar formalizado com cidadão chileno ou residente definitivo abre a rota de Reunificação Familiar — uma das poucas exceções que permitem dar entrada mesmo já estando no Chile."
                  sourceLabel={legalSourceText('leg_dec_177_2022')}
                />

                {answers.vinculoFamiliarChile && (
                  <div className="space-y-4 p-4 rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-slate-50/70 dark:bg-[#111C30]/70">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-vinc-tipo">
                          Tipo de vínculo familiar
                        </label>
                        <select
                          id="diag-vinc-tipo"
                          value={answers.vinculoTipo}
                          onChange={(e) =>
                            updateAnswers({ vinculoTipo: e.target.value as DiagnosticAnswers['vinculoTipo'] })
                          }
                          className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-sm bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                        >
                          <option value="Cônjuge/União Civil">Cônjuge / União Civil</option>
                          <option value="Filho(a) chileno(a)">Filho(a) chileno(a)</option>
                          <option value="Pais/Dependente">Pais / Dependente direto</option>
                          <option value="Outro">Outro</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-fam-status">
                          Status migratório desse familiar no Chile
                        </label>
                        <select
                          id="diag-fam-status"
                          value={answers.familiarStatusChile || ''}
                          onChange={(e) =>
                            updateAnswers({
                              familiarStatusChile: (e.target.value || undefined) as DiagnosticAnswers['familiarStatusChile'],
                            })
                          }
                          className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-sm bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                        >
                          <option value="">Selecione o status...</option>
                          <option value="chileno">Cidadão chileno</option>
                          <option value="residente_definitivo">Estrangeiro com Residência Definitiva</option>
                          <option value="residente_temporal">Estrangeiro com Residência Temporal vigente</option>
                        </select>
                      </div>
                    </div>

                    {answers.familiarStatusChile === 'residente_temporal' && (
                      <p className="text-xs text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-[#1E2E47] rounded-lg p-3 leading-relaxed">
                        <strong>Diferença normativa (legislação chilena — Decreto Nº 177/2022):</strong> quando o familiar possui apenas Residência Temporal, o enquadramento costuma ocorrer como <strong>Dependente (DEP)</strong> — e não Reunificação Familiar (Cód. 01), que exige familiar chileno ou Residente Definitivo.
                      </p>
                    )}

                    <BooleanChoice
                      label="Esse vínculo já está juridicamente formalizado (casamento, Acuerdo de Unión Civil ou certidão registrada)?"
                      value={answers.vinculoFormalizado}
                      onChange={(val) => updateAnswers({ vinculoFormalizado: val })}
                      helpTitle="Importante sobre união informal"
                      helpText="Namoro ou convivência sem casamento/Acuerdo de Unión Civil registrado não ativa a Reunificação Familiar automaticamente perante o SERMIG."
                      sourceLabel={legalSourceText('leg_dec_177_2022')}
                    />
                  </div>
                )}
              </div>
            )}

            {/* ETAPA 4 */}
            {step === 4 && (
              <div className="space-y-4">
                <h2 className="text-lg font-semibold text-[#0B1628] dark:text-white">4. Qual é o seu principal projeto de vida no Chile?</h2>
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200" htmlFor="diag-obj">
                      O que melhor descreve o que você busca nessa nova fase?
                    </label>
                    <ContextualHelp
                      title="Avaliação personalizada para o seu objetivo"
                      text="Cruzamos seu momento de vida com as regras do SERMIG e do Acordo Mercosul para mostrar o caminho mais simples, barato e seguro — sem pedir documentos desnecessários."
                      sourceLabel={legalSourceText('leg_dec_177_2022')}
                    />
                  </div>
                  <select
                    id="diag-obj"
                    value={answers.objetivo}
                    onChange={(e) => updateAnswers({ objetivo: e.target.value as DiagnosticObjective })}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-sm bg-white dark:bg-[#0B1220] text-[#0B1628] dark:text-white"
                  >
                    <option value="explorar">Viver no Chile com liberdade para trabalhar ou empreender (Mercosul)</option>
                    <option value="trabalho_formal">Mudar para trabalhar com proposta de empresa no Chile</option>
                    <option value="servicos_90d">Prestar serviços ou projeto profissional no Chile (+90 dias)</option>
                    <option value="nomade_digital">Trabalhar remotamente para o Brasil ou exterior (Nômade Digital)</option>
                    <option value="empreender_investir">Abrir negócio próprio ou investir no Chile</option>
                    <option value="estudar">Fazer faculdade, pós-graduação ou intercâmbio no Chile</option>
                    <option value="aposentado_renda">Viver tranquilo de aposentadoria ou renda própria</option>
                    <option value="tratamento_medico">Realizar tratamento de saúde no Chile</option>
                    <option value="religioso">Atuar em missão ou atividade religiosa</option>
                    <option value="humanitario">Preciso de acolhimento por razões humanitárias</option>
                    <option value="temporada">Trabalhar em temporada específica no Chile</option>
                    <option value="dependente_titular">Vou acompanhar um familiar que já tem visto ou residência</option>
                    <option value="ex_titular_definitiva">Já tive Residência Definitiva no Chile e quero recuperar (Cód. 12)</option>
                    <option value="negocios_multipla_entrada">Viagens frequentes de negócios ao Chile — Múltipla Entrada (Cód. 14)</option>
                    <option value="acordo_internacional">Acordo Internacional específico — Working Holiday / Aliança do Pacífico (Cód. 08)</option>
                  </select>
                </div>

                {/* Ficha SERMIG contextual ao objetivo escolhido */}
                {objectiveMeta && (
                  <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] space-y-2 text-xs">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="font-bold text-[#0B1628] dark:text-white">
                        Referência SERMIG · Subcategoria {objectiveMeta.visaCode} — {objectiveMeta.nomePortugues}
                      </p>
                      <span className="text-slate-500 dark:text-slate-400 italic">{objectiveMeta.nomeEspanhol}</span>
                    </div>
                    <p className="text-[#475569] dark:text-slate-300 leading-relaxed">{objectiveMeta.resumoSermig}</p>
                    <p className="text-[#334155] dark:text-slate-200 pt-1.5 border-t border-[#E5E7EB] dark:border-[#1E293B] tabular-nums">
                      Trabalho: <strong>{objectiveMeta.permiteTrabalhar ? 'Permitido' : 'Restrito'}</strong>
                      {' · '}Pedido no Chile: <strong>{objectiveMeta.permiteDentroChile}</strong>
                      {' · '}Definitiva:{' '}
                      <strong>
                        {objectiveMeta.levaDefinitiva ? `${objectiveMeta.mesesDefinitiva} meses` : 'Não direta'}
                      </strong>
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Base normativa: {objectiveMeta.legalSourcesLabel}</p>
                  </div>
                )}

                {(answers.objetivo === 'trabalho_formal' || answers.objetivo === 'servicos_90d') && (
                  <div className="space-y-3">
                    <BooleanChoice
                      label="Já possui contrato de trabalho assinado ou carta de oferta formal de empresa no Chile?"
                      value={answers.possuiOfertaTrabalhoFormal}
                      onChange={(val) => updateAnswers({ possuiOfertaTrabalhoFormal: val })}
                      sourceLabel={legalSourceText('leg_dec_177_2022')}
                    />
                    {answers.possuiOfertaTrabalhoFormal && (
                      <BooleanChoice
                        label="O contrato ou oferta já está assinado perante Notaría Pública no Chile por empregador com RUT ativo?"
                        value={answers.contratoNotariadoEmpresaChilena ?? null}
                        onChange={(val) => updateAnswers({ contratoNotariadoEmpresaChilena: val })}
                        helpTitle="Exigência do SERMIG para Subcategoria 02"
                        helpText="Na legislação chilena (Decreto Supremo Nº 177/2022), a Subcategoria 02 exige contrato ou oferta formalizada em Notaría chilena contendo cláusulas obrigatórias de viagem e tributação."
                        sourceLabel={legalSourceText('leg_dec_177_2022')}
                      />
                    )}
                  </div>
                )}

                {answers.objetivo === 'estudar' && (
                  <BooleanChoice
                    label="Já possui matrícula confirmada ou carta de aceitação de instituição chilena reconhecida pelo Estado?"
                    value={answers.possuiMatriculaReconhecida}
                    onChange={(val) => updateAnswers({ possuiMatriculaReconhecida: val })}
                    helpTitle="Regra da Subcategoria 03 (Legislação Chilena)"
                    helpText="Sem carta de aceitação ou matrícula reconhecida pelo Estado chileno, a subcategoria de Estudantes não é ativada — avaliamos alternativas como o Acordo Mercosul."
                    sourceLabel={legalSourceText('leg_dec_177_2022')}
                  />
                )}

                {answers.objetivo === 'aposentado_renda' && (
                  <div className="space-y-3">
                    <BooleanChoice
                      label="Possui comprovação mensal de aposentadoria (INSS/previdência) ou renda passiva recorrente?"
                      value={answers.possuiRendaPassiva}
                      onChange={(val) => updateAnswers({ possuiRendaPassiva: val })}
                      sourceLabel={legalSourceText('leg_dec_177_2022')}
                    />
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-renda">
                        Faixa aproximada da renda passiva mensal (USD)
                      </label>
                      <select
                        id="diag-renda"
                        value={answers.faixaRendaMensalUsd}
                        onChange={(e) =>
                          updateAnswers({
                            faixaRendaMensalUsd: e.target.value as DiagnosticAnswers['faixaRendaMensalUsd'],
                          })
                        }
                        className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-sm bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                      >
                        <option value="abaixo_1000">Abaixo de USD 1.000/mês</option>
                        <option value="1000_2500">Entre USD 1.000 e USD 2.500/mês</option>
                        <option value="acima_2500">Acima de USD 2.500/mês</option>
                      </select>
                    </div>
                  </div>
                )}

                {answers.objetivo === 'empreender_investir' && (
                  <div className="space-y-3">
                    <BooleanChoice
                      label="Possui capital com origem lícita comprovada (IR brasileiro, extratos, contratos sociais) para investir no Chile?"
                      value={answers.possuiCapitalComprovadoOrigem}
                      onChange={(val) => updateAnswers({ possuiCapitalComprovadoOrigem: val })}
                      helpTitle="Exigência do SERMIG para Investidores"
                      helpText="A Subcategoria 13 da legislação chilena exige comprovação formal da origem lícita dos recursos e projeto de investimento. Sem essa comprovação, avaliamos alternativas como o Acordo Mercosul."
                      sourceLabel={legalSourceText('leg_dec_177_2022')}
                    />
                    {answers.possuiCapitalComprovadoOrigem && (
                      <BooleanChoice
                        label="O projeto de investimento no Chile ultrapassa USD 500.000 (critério de patrocínio InvestChile)?"
                        value={answers.investimentoAcima500kUsd ?? null}
                        onChange={(val) => updateAnswers({ investimentoAcima500kUsd: val })}
                        helpTitle="Critério InvestChile (Legislação Chilena)"
                        helpText="Projetos acima de USD 500.000 podem solicitar carta de patrocínio da InvestChile (agência chilena de investimentos), reforçando a Subcategoria 13. Para valores menores, brasileiros costumam ter rota mais ágil pelo Acordo Mercosul."
                        sourceLabel={legalSourceText('leg_dec_177_2022')}
                      />
                    )}
                  </div>
                )}

                {answers.objetivo === 'tratamento_medico' && (
                  <BooleanChoice
                    label="Já possui certificado médico de instituição acreditada no Chile e comprovação de custeio do tratamento?"
                    value={answers.possuiCertificadoMedicoChile ?? null}
                    onChange={(val) => updateAnswers({ possuiCertificadoMedicoChile: val })}
                    helpTitle="Subcategoria 10 — Tratamento Médico (Legislação Chilena)"
                    helpText="O SERMIG exige laudo formal de centro de saúde acreditado no Chile e demonstração de meios econômicos ou seguro para custear o tratamento."
                    sourceLabel={legalSourceText('leg_dec_177_2022')}
                  />
                )}

                {answers.objetivo === 'religioso' && (
                  <BooleanChoice
                    label="Já possui carta de respaldo de entidade religiosa com personalidade jurídica reconhecida no Chile?"
                    value={answers.possuiRespaldoEntidadeReligiosa ?? null}
                    onChange={(val) => updateAnswers({ possuiRespaldoEntidadeReligiosa: val })}
                    helpTitle="Subcategoria 09 — Religiosos (Legislação Chilena)"
                    helpText="A legislação chilena exige respaldo formal da igreja ou entidade religiosa devidamente inscrita no registro oficial do Chile."
                    sourceLabel={legalSourceText('leg_dec_177_2022')}
                  />
                )}

                {answers.objetivo === 'temporada' && (
                  <BooleanChoice
                    label="Já possui contrato de trabalho sazonal assinado com empregador no Chile (período limitado)?"
                    value={answers.possuiContratoSazonal ?? null}
                    onChange={(val) => updateAnswers({ possuiContratoSazonal: val })}
                    helpTitle="Subcategoria 04 — Trabalhadores de Temporada (Legislação Chilena)"
                    helpText="Esta subcategoria destina-se a contratos sazonais específicos e não leva diretamente à Residência Definitiva. Para brasileiros, comparamos sempre com o Acordo Mercosul."
                    sourceLabel={legalSourceText('leg_dec_177_2022')}
                  />
                )}

                {answers.objetivo === 'humanitario' && (
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-slate-50/70 dark:bg-[#111C30]/70 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-200" htmlFor="diag-hum-tipo">
                        Qual hipótese humanitária se aplica ao seu caso?
                      </label>
                      <ContextualHelp
                        title="Hipóteses na legislação chilena"
                        text="O Decreto Supremo chileno Nº 177/2022 prevê subcategorias humanitárias específicas (como gestantes em controle de saúde no Chile, vítimas de violência intrafamiliar ou menores desacompanhados) que permitem protocolo dentro do Chile."
                        sourceLabel={legalSourceText('leg_dec_177_2022')}
                      />
                    </div>
                    <select
                      id="diag-hum-tipo"
                      value={answers.motivoHumanitarioTipo || ''}
                      onChange={(e) =>
                        updateAnswers({
                          motivoHumanitarioTipo: (e.target.value || undefined) as DiagnosticAnswers['motivoHumanitarioTipo'],
                        })
                      }
                      className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-sm bg-white dark:bg-[#0D1422]"
                    >
                      <option value="">Selecione a hipótese...</option>
                      <option value="gestante">Gestante em acompanhamento de saúde no Chile</option>
                      <option value="violencia_domestica">Vítima de violência intrafamiliar ou de gênero</option>
                      <option value="menor_desacompanhado">Criança ou adolescente em situação de proteção</option>
                      <option value="refugio_asilo">Solicitação de refúgio ou proteção internacional</option>
                      <option value="outro">Outra situação humanitária (avaliar com consultor)</option>
                    </select>
                  </div>
                )}

                {answers.objetivo === 'dependente_titular' && (
                  <BooleanChoice
                    label="O titular principal já possui residência vigente ou protocolo em andamento no SERMIG?"
                    value={answers.titularTemResidenciaChile}
                    onChange={(val) => updateAnswers({ titularTemResidenciaChile: val })}
                    sourceLabel={legalSourceText('leg_dec_177_2022')}
                  />
                )}

                {answers.objetivo === 'ex_titular_definitiva' && (
                  <div className="space-y-3">
                    <BooleanChoice
                      label="Você possui registro ou certificado da antiga Residência Definitiva chilena (ou Cédula/RUT anterior)?"
                      value={answers.jaTeveResidenciaDefinitiva ?? null}
                      onChange={(val) => updateAnswers({ jaTeveResidenciaDefinitiva: val })}
                      helpTitle="Subcategoria 12 — Ex-titulares de Definitiva (D.S. Nº 177/2022)"
                      helpText="Destinada a estrangeiros que já possuíram Residência Definitiva no Chile (revogada tacitamente por ausência superior a 2 anos fora do país, Art. 83 Ley 21.325) e retornam com possibilidade de Definitiva em 12 meses (Art. 79)."
                      sourceLabel={legalSourceText('leg_dec_177_2022')}
                    />
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-motivo-perda">
                        Motivo da perda da Residência Definitiva anterior
                      </label>
                      <select
                        id="diag-motivo-perda"
                        value={answers.motivoPerdaDefinitiva || ''}
                        onChange={(e) =>
                          updateAnswers({
                            motivoPerdaDefinitiva: (e.target.value || undefined) as DiagnosticAnswers['motivoPerdaDefinitiva'],
                          })
                        }
                        className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-sm bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                      >
                        <option value="">Selecione o motivo...</option>
                        <option value="ausencia_mais_2_anos">Ausência superior a 2 anos fora do Chile (revogação tácita Art. 83)</option>
                        <option value="renuncia">Renúncia voluntária</option>
                        <option value="revogacao">Revogação administrativa pelo SERMIG</option>
                        <option value="outro">Outro / não tenho certeza</option>
                      </select>
                    </div>
                  </div>
                )}

                {answers.objetivo === 'negocios_multipla_entrada' && (
                  <BooleanChoice
                    label="Possui carta-convite de empresa chilena ou vínculo corporativo para viagens frequentes de negócios?"
                    value={answers.possuiCartaConviteNegocios ?? null}
                    onChange={(val) => updateAnswers({ possuiCartaConviteNegocios: val })}
                    helpTitle="Subcategoria 14 — Negócios de Múltipla Entrada (D.S. Nº 177/2022)"
                    helpText="Permite múltiplas entradas de curta duração (até 90 dias por viagem) para executivos e diretores sem fixar domicílio no Chile. Atenção: esta subcategoria não conduz à Residência Definitiva."
                    sourceLabel={legalSourceText('leg_dec_177_2022')}
                  />
                )}

                {answers.objetivo === 'acordo_internacional' && (
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-slate-50/70 dark:bg-[#111C30]/70 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-200" htmlFor="diag-acordo-tipo">
                        Qual acordo internacional se aplica ao seu caso?
                      </label>
                      <ContextualHelp
                        title="Subcategoria 08 — Acordos Internacionais"
                        text="Para brasileiros, o Acordo Mercosul usa a Subcategoria 15 própria. A Subcategoria 08 atende acordos bilaterais específicos (como Working Holiday ou Aliança do Pacífico para segunda nacionalidade elegível)."
                        sourceLabel={legalSourceText('leg_dec_177_2022')}
                      />
                    </div>
                    <select
                      id="diag-acordo-tipo"
                      value={answers.acordoInternacionalTipo || ''}
                      onChange={(e) =>
                        updateAnswers({
                          acordoInternacionalTipo: (e.target.value || undefined) as DiagnosticAnswers['acordoInternacionalTipo'],
                        })
                      }
                      className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-sm bg-white dark:bg-[#0D1422] text-[#0B1628] dark:text-white"
                    >
                      <option value="">Selecione o acordo...</option>
                      <option value="working_holiday">Working Holiday (jovens 18–30/35 anos conforme tratado)</option>
                      <option value="alianca_pacifico">Aliança do Pacífico (Colômbia, México, Peru)</option>
                      <option value="outro_bilateral">Outro acordo bilateral ou de reciprocidade</option>
                    </select>
                  </div>
                )}

                {/* Perfil complementar opcional para enriquecer o plano de ação */}
                <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] space-y-3">
                  <div>
                    <p className="text-xs font-bold text-[#0B1628] dark:text-white">
                      Perfil complementar (opcional — refina recomendações práticas e revalidação)
                    </p>
                    <p className="text-[11px] text-[#475569] dark:text-slate-400">
                      Ajuda a personalizar orientações de trabalho remoto, revalidação de diploma (D.F.L. Nº 3/2006 / EUNACOM) e planejamento financeiro no Chile.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-modalidade-trabalho">
                        Modalidade de trabalho / renda
                      </label>
                      <select
                        id="diag-modalidade-trabalho"
                        value={answers.modalidadeTrabalho || ''}
                        onChange={(e) =>
                          updateAnswers({
                            modalidadeTrabalho: (e.target.value || undefined) as DiagnosticAnswers['modalidadeTrabalho'],
                          })
                        }
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422] text-slate-900 dark:text-slate-100"
                      >
                        <option value="">Prefiro não informar</option>
                        <option value="remoto_exterior">Trabalho remoto (Brasil / exterior)</option>
                        <option value="emprego_chile">Emprego formal em empresa chilena</option>
                        <option value="autonomo_empresa">Autônomo / empresário / investidor</option>
                        <option value="nao_trabalha">Estudante / aposentado / sem renda laboral</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-escolaridade">
                        Escolaridade
                      </label>
                      <select
                        id="diag-escolaridade"
                        value={answers.escolaridadeNivel || ''}
                        onChange={(e) =>
                          updateAnswers({
                            escolaridadeNivel: (e.target.value || undefined) as DiagnosticAnswers['escolaridadeNivel'],
                          })
                        }
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422] text-slate-900 dark:text-slate-100"
                      >
                        <option value="">Prefiro não informar</option>
                        <option value="medio_tecnico">Ensino médio ou técnico</option>
                        <option value="superior">Graduação / ensino superior</option>
                        <option value="pos_mestrado_doutorado">Pós-graduação / mestrado / doutorado</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-prof-reg">
                        Profissão regulamentada?
                      </label>
                      <select
                        id="diag-prof-reg"
                        value={
                          answers.profissaoRegulamentada === true
                            ? 'sim'
                            : answers.profissaoRegulamentada === false
                              ? 'nao'
                              : ''
                        }
                        onChange={(e) =>
                          updateAnswers({
                            profissaoRegulamentada:
                              e.target.value === 'sim' ? true : e.target.value === 'nao' ? false : null,
                          })
                        }
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422] text-slate-900 dark:text-slate-100"
                      >
                        <option value="">Não informado</option>
                        <option value="nao">Não / área livre</option>
                        <option value="sim">Sim (Saúde, Direito, Eng., Arq.)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-reserva">
                        Reserva inicial estimada (USD)
                      </label>
                      <select
                        id="diag-reserva"
                        value={answers.reservaFinanceiraFaixa || ''}
                        onChange={(e) =>
                          updateAnswers({
                            reservaFinanceiraFaixa: (e.target.value || undefined) as DiagnosticAnswers['reservaFinanceiraFaixa'],
                          })
                        }
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] text-xs bg-white dark:bg-[#0D1422] text-slate-900 dark:text-slate-100"
                      >
                        <option value="">Prefiro não informar</option>
                        <option value="ate_3000">Até USD 3.000</option>
                        <option value="3000_10000">De USD 3.000 a USD 10.000</option>
                        <option value="acima_10000">Acima de USD 10.000</option>
                      </select>
                    </div>
                  </div>
                  {answers.profissaoRegulamentada === true && (
                    <p className="text-[11px] text-amber-800 dark:text-amber-300 bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50 rounded-lg px-3 py-2 leading-relaxed">
                      <strong>Revalidação de título no Chile (D.F.L. Nº 3/2006 · Univ. de Chile / MINEDUC):</strong> o visto autoriza residir e trabalhar, mas profissões regulamentadas (como Medicina via EUNACOM, Direito, Odontologia, Psicologia e Engenharia) exigem apostilamento de diploma, histórico e ementas ainda no Brasil.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* ETAPA 5 (Perguntas Sensíveis isoladas) */}
            {step === 5 && (
              <div className="space-y-4">
                <h2 className="text-lg font-semibold text-[#0B1628] dark:text-white">5. Checagem rápida e sigilosa do seu histórico</h2>
                <div className="p-4 rounded-xl bg-[#F7F8FA] dark:bg-[#0B1220] border border-[#E5E7EB] dark:border-[#1E293B] text-xs text-[#475569] dark:text-slate-300 flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-[#0F3D91] dark:text-[#60A5FA] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-[#0B1628] dark:text-white">
                      Sigilo Absoluto Garantido (LGPD — Lei nº 13.709/2018)
                    </p>
                    <p className="mt-1 leading-relaxed">
                      Perguntamos estes pontos apenas para proteger você de surpresas no SERMIG. Se preferir conversar diretamente com nosso especialista sobre algum deles, basta clicar em &quot;Prefiro falar com o consultor&quot; — seu diagnóstico sai normalmente.
                    </p>
                  </div>
                </div>

                {(
                  [
                    {
                      key: 'overstay' as RiskFieldKey,
                      label: 'Já excedeu o prazo de permanência regular (Overstay) no Chile em alguma viagem anterior?',
                      helpTitle: 'O que significa Overstay?',
                      helpText:
                        'É permanecer no Chile além do prazo autorizado no cartão de entrada de turista (em geral 90 dias pela legislação chilena) ou após o vencimento de visto anterior, podendo gerar multa administrativa.',
                    },
                    {
                      key: 'ordenAbandono' as RiskFieldKey,
                      label: 'Já recebeu alguma Orden de Abandono ou notificação de expulsão no Chile?',
                      helpTitle: 'O que é Orden de Abandono?',
                      helpText:
                        'Resolução administrativa prevista na legislação chilena (Ley Nº 21.325) que determina a saída do território em prazo definido, exigindo análise jurídica individual antes de novo protocolo.',
                    },
                    {
                      key: 'rejeicaoAnterior' as RiskFieldKey,
                      label: 'Teve algum pedido de visto ou residência rejeitado anteriormente pelo SERMIG?',
                      helpTitle: 'Por que perguntamos?',
                      helpText:
                        'Permite verificar o motivo da negativa anterior (como erro documental, ausência de Apostila de Haia ou requisito legal) e avaliar eventual recurso administrativo sob a Ley chilena Nº 19.880.',
                    },
                    {
                      key: 'antecedentesCriminais' as RiskFieldKey,
                      label: 'Possui alguma anotação ou ocorrência em certidão de antecedentes criminais?',
                      helpTitle: 'Exigência legal de antecedentes',
                      helpText:
                        'O Acordo Internacional Mercosul e a legislação chilena (Ley Nº 21.325) exigem apresentação de antecedentes criminais da Polícia Federal brasileira apostilados sem anotações impeditivas.',
                    },
                    {
                      key: 'ingressoPassoNaoHabilitado' as RiskFieldKey,
                      label: 'Já entrou no Chile por passo fronteiriço não habilitado ou sem registro oficial da PDI?',
                      helpTitle: 'Art. 32 nº 3 / Art. 127 / Ley Nº 21.655',
                      helpText:
                        'O ingresso clandestino ou sem controle migratório da PDI constitui proibição imperativa de ingresso e causal de expulsão sob a Ley Nº 21.325 e Ley Nº 21.655/2024, exigindo análise jurídica individual antes de qualquer protocolo.',
                    },
                    {
                      key: 'expulsaoProibicaoIngresso' as RiskFieldKey,
                      label: 'Já sofreu decreto de expulsão ou possui proibição vigente de ingresso no Chile?',
                      helpTitle: 'Arts. 32, 127 e 136 da Ley Nº 21.325',
                      helpText:
                        'Medidas de expulsão administrativa ou judicial geram bloqueio temporário de ingresso (de 3 a 25 anos conforme o caso) e impedem concessão automática de residência até regularização ou revogação formal.',
                    },
                  ] as const
                ).map((item) => {
                  const isConsultor = (answers.riscoConsultaConsultor || []).includes(item.key);
                  const val = answers[item.key];
                  return (
                    <div key={item.key} className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] space-y-2">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <p className="text-sm font-medium text-[#0B1628] dark:text-white">{item.label}</p>
                        <ContextualHelp
                          title={item.helpTitle}
                          text={item.helpText}
                          sourceLabel={legalSourceText('leg_ley_21325')}
                        />
                      </div>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setSensitiveChoice(item.key, 'sim')}
                          className={`px-4 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                            !isConsultor && val === true
                              ? 'bg-[#0B1628] dark:bg-[#3B82F6] text-white border-[#0B1628] dark:border-[#3B82F6]'
                              : 'bg-white dark:bg-[#111C30] text-slate-700 dark:text-slate-200 border-[#D1D5DB] dark:border-[#24324A] hover:bg-slate-100 dark:hover:bg-[#192842]'
                          }`}
                        >
                          Sim
                        </button>
                        <button
                          type="button"
                          onClick={() => setSensitiveChoice(item.key, 'nao')}
                          className={`px-4 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                            !isConsultor && val === false
                              ? 'bg-[#0B1628] dark:bg-[#3B82F6] text-white border-[#0B1628] dark:border-[#3B82F6]'
                              : 'bg-white dark:bg-[#111C30] text-slate-700 dark:text-slate-200 border-[#D1D5DB] dark:border-[#24324A] hover:bg-slate-100 dark:hover:bg-[#192842]'
                          }`}
                        >
                          Não
                        </button>
                        <button
                          type="button"
                          onClick={() => setSensitiveChoice(item.key, 'consultor')}
                          className={`px-4 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                            isConsultor
                              ? 'bg-[#0B1628] dark:bg-[#3B82F6] text-white border-[#0B1628] dark:border-[#3B82F6]'
                              : 'bg-white dark:bg-[#111C30] text-slate-700 dark:text-slate-200 border-[#D1D5DB] dark:border-[#24324A] hover:bg-slate-100 dark:hover:bg-[#192842]'
                          }`}
                        >
                          Prefiro falar com o consultor
                        </button>
                      </div>
                    </div>
                  );
                })}

                {/* Residência em outros países nos últimos 5 anos (Decreto 177/2022 — antecedentes adicionais) */}
                <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="text-sm font-medium text-[#0B1628] dark:text-white">
                      Morou por mais de 1 ano em algum outro país (além do Brasil) nos últimos 5 anos?
                    </p>
                    <ContextualHelp
                      title="Antecedentes de terceiros países (SERMIG)"
                      text="Pelo Decreto Supremo Nº 177/2022, o SERMIG exige certidão de antecedentes criminais apostilada ou legalizada de TODOS os países onde o requerente maior de 18 anos residiu nos últimos 5 anos. Como a emissão internacional costuma demorar, identificamos isso logo no diagnóstico."
                      sourceLabel={legalSourceText('leg_dec_177_2022')}
                    />
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => updateAnswers({ morouOutroPaisUltimos5Anos: true })}
                      className={`px-4 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                        answers.morouOutroPaisUltimos5Anos === true
                          ? 'bg-[#0B1628] dark:bg-[#3B82F6] text-white border-[#0B1628] dark:border-[#3B82F6]'
                          : 'bg-white dark:bg-[#111C30] text-slate-700 dark:text-slate-200 border-[#D1D5DB] dark:border-[#24324A] hover:bg-slate-100 dark:hover:bg-[#192842]'
                      }`}
                    >
                      Sim
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateAnswers({
                          morouOutroPaisUltimos5Anos: false,
                          outrosPaisesResidencia: '',
                        })
                      }
                      className={`px-4 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                        answers.morouOutroPaisUltimos5Anos === false
                          ? 'bg-[#0B1628] dark:bg-[#3B82F6] text-white border-[#0B1628] dark:border-[#3B82F6]'
                          : 'bg-white dark:bg-[#111C30] text-slate-700 dark:text-slate-200 border-[#D1D5DB] dark:border-[#24324A] hover:bg-slate-100 dark:hover:bg-[#192842]'
                      }`}
                    >
                      Não
                    </button>
                  </div>
                  {answers.morouOutroPaisUltimos5Anos === true && (
                    <div className="pt-1">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-outros-paises">
                        Quais países? (opcional)
                      </label>
                      <input
                        id="diag-outros-paises"
                        type="text"
                        value={answers.outrosPaisesResidencia || ''}
                        onChange={(e) => updateAnswers({ outrosPaisesResidencia: e.target.value })}
                        placeholder="Ex.: Portugal, Estados Unidos, Argentina"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ETAPA 6 */}
            {step === 6 && (
              <div className="space-y-5">
                <h2 className="text-lg font-semibold text-[#0B1628] dark:text-white">6. Quem vai com você e o que já está pronto?</h2>

                <BooleanChoice
                  label="Você vai fazer essa mudança acompanhado da família (cônjuge ou filhos)?"
                  value={answers.familiaAcompanhante}
                  onChange={(val) => {
                    updateAnswers(syncFamilyMembersOnToggle(answers, Boolean(val)));
                  }}
                />

                {answers.familiaAcompanhante && (
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-[#1E2E47] bg-slate-50 dark:bg-[#111C30] space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                          Detalhamento por pessoa (opcional, gera checklist individual)
                        </p>
                        <button
                          type="button"
                          onClick={addFamilyMember}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2E47]"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Adicionar familiar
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
                            <div className="space-y-2">
                              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                                <input
                                  value={p.nome}
                                  onChange={(e) => updateFamilyMember(idx, { nome: e.target.value })}
                                  placeholder="Nome completo"
                                  aria-label={`Nome do familiar ${idx + 1}`}
                                  className="sm:col-span-6 px-2.5 py-1.5 rounded border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0B1220] text-slate-900 dark:text-slate-100"
                                />
                                <select
                                  value={p.papel}
                                  onChange={(e) =>
                                    updateFamilyMember(idx, {
                                      papel: e.target.value as 'Titular' | 'Dependente',
                                      parentesco: e.target.value === 'Titular' ? 'Titular' : p.parentesco === 'Titular' ? 'Cônjuge' : p.parentesco,
                                    })
                                  }
                                  aria-label={`Papel do familiar ${idx + 1}`}
                                  className="sm:col-span-3 px-2.5 py-1.5 rounded border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0B1220] text-slate-900 dark:text-slate-100"
                                >
                                  <option value="Titular">Titular</option>
                                  <option value="Dependente">Dependente</option>
                                </select>
                                {isDep ? (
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
                                ) : (
                                  <input
                                    value={p.parentesco}
                                    onChange={(e) => updateFamilyMember(idx, { parentesco: e.target.value })}
                                    placeholder="Titular"
                                    className="sm:col-span-3 px-2.5 py-1.5 rounded border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0B1220] text-slate-900 dark:text-slate-100"
                                  />
                                )}
                              </div>
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                    Data de nascimento:
                                  </span>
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
                                    className="w-40 px-2.5 py-1.5 rounded border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0B1220] text-slate-900 dark:text-slate-100 font-mono tabular-nums text-xs"
                                  />
                                </div>
                                <div className="flex flex-wrap items-center gap-3">
                                  <label className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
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
                                      className="w-36 px-2 py-1 rounded border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0B1220] text-slate-900 dark:text-slate-100 text-[11px]"
                                    />
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => removeFamilyMember(idx)}
                                    aria-label="Remover familiar"
                                    className="p-1 text-[#C82333] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60 rounded"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            </div>

                            {isDep && (depProfile || showStudentToggle || showMinorToggle || showDisabilityToggle) && (
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-100 dark:border-[#1E2E47] text-[11px]">
                                <span
                                  className={
                                    depProfile && !depProfile.elegivelComoDependente
                                      ? 'font-semibold text-amber-800 dark:text-amber-300'
                                      : 'text-slate-600 dark:text-slate-400'
                                  }
                                >
                                  {depAge !== null ? `${depAge} anos · ` : 'Informe a data de nascimento para regras etárias · '}
                                  {depProfile?.bracketLabel}
                                  {depProfile?.bracket === 'menor_18'
                                    ? ' — Isento de taxa SERMIG (D.S. 181/2023) e de Antecedentes PF'
                                    : depProfile?.bracket === 'adulto_com_deficiencia'
                                      ? ' — Elegível sem limite de idade (Art. 74 Ley 21.325 · incluir laudo apostilado)'
                                      : depProfile && !depProfile.elegivelComoDependente
                                        ? ' — Recomendado protocolo próprio (Mercosul 15)'
                                        : ''}
                                </span>
                                <div className="flex flex-wrap items-center gap-3">
                                  {showStudentToggle && (
                                    <label className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 font-medium">
                                      <input
                                        type="checkbox"
                                        checked={Boolean(p.estudante)}
                                        onChange={(e) => updateFamilyMember(idx, { estudante: e.target.checked })}
                                      />
                                      Estudante 18–24 anos (Art. 74 Ley 21.325)
                                    </label>
                                  )}
                                  {showDisabilityToggle && (
                                    <label className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 font-medium">
                                      <input
                                        type="checkbox"
                                        checked={Boolean(p.possuiDeficiencia)}
                                        onChange={(e) => updateFamilyMember(idx, { possuiDeficiencia: e.target.checked })}
                                      />
                                      Pessoa com deficiência (Art. 74 — sem limite de idade)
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
                                          Guarda unilateral judicial
                                        </label>
                                      )}
                                    </>
                                  )}
                                </div>
                              </div>
                            )}

                            {isDep && depPlan && depPlan.obrigatorios.length > 0 && (
                              <div className="pt-1.5 border-t border-slate-100 dark:border-[#1E2E47] text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                                <span className="font-semibold text-[#0B1628] dark:text-slate-100">
                                  Documentos SERMIG atribuídos ({depPlan.obrigatorios.length}):{' '}
                                </span>
                                {depPlan.obrigatorios
                                  .map((d) =>
                                    `${d.nomeDocumento}${d.exigeApostila ? ' (Apostila CNJ)' : ''}${d.exigeTraducao ? ' + Tradução' : ''}`,
                                  )
                                  .join(' · ')}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1" htmlFor="diag-prazo">
                    Prazo pretendido para iniciar o protocolo no SERMIG
                  </label>
                  <select
                    id="diag-prazo"
                    value={answers.prazoPretendido}
                    onChange={(e) =>
                      updateAnswers({ prazoPretendido: e.target.value as DiagnosticAnswers['prazoPretendido'] })
                    }
                    className="w-full px-3 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] text-sm bg-white dark:bg-[#0B1220] text-[#0B1628] dark:text-white"
                  >
                    <option value="Imediato (até 30 dias)">Imediato (até 30 dias)</option>
                    <option value="1 a 3 meses">1 a 3 meses</option>
                    <option value="3 a 6 meses">3 a 6 meses</option>
                    <option value="Mais de 6 meses">Mais de 6 meses</option>
                  </select>
                </div>

                {/* Checklist dinâmico gerado a partir dos requisitos SERMIG do perfil */}
                <div className="space-y-2.5">
                  <div>
                    <p className="text-xs font-semibold text-[#0B1628] dark:text-white">
                      Documentos já disponíveis para {dynamicDocs.subcategoriaLabel}
                    </p>
                    <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5">
                      Lista montada automaticamente pela base oficial SERMIG para o seu perfil. Marque os itens que você já possui em mãos:
                    </p>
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

                {/* Outros documentos para apostilamento, tradução e uso no Chile (Diplomas, Certificados, CNH, IRPF, etc.) */}
                {(() => {
                  const selectedExtraIds = answers.documentosComplementares || [];
                  const isMercosulLive = isMercosulEligibleNationality(answers);
                  const liveLegalPlan = evaluateDocumentLegalizationPlan({
                    selectedDocIds: selectedExtraIds,
                    customDocumentsText: answers.outrosDocumentosDescricao || '',
                    isMercosulRoute: isMercosulLive,
                    answers,
                  });
                  const categoriesOrder: ExtraDocumentCategory[] = [
                    'academicos',
                    'profissionais',
                    'civis_familiares',
                    'financeiros_previdenciarios',
                    'saude_transito_residencia',
                  ];
                  const normalizedQuery = extraDocSearch.trim().toLowerCase();
                  const visibleCategories = categoriesOrder.filter(
                    (catKey) => extraDocCategoryFilter === 'todas' || extraDocCategoryFilter === catKey,
                  );
                  const preSubmitSummary = buildDiagnosticPreSubmitSummary(answers);

                  return (
                    <>
                      <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA]/80 dark:bg-[#0B1220] space-y-3.5">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#0B1628] dark:text-white">
                              Outros documentos que pretende levar ou validar no Chile (Diplomas, Certificados, CNH, IRPF, etc.)
                            </p>
                            <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5">
                              Selecione os documentos extras para verificar exatamente o que precisa de Apostila de Haia, Tradução Oficial, validade e ordem de emissão.
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                const suggested = getSuggestedExtraDocumentIds(answers);
                                const merged = Array.from(new Set([...selectedExtraIds, ...suggested]));
                                const addedCount = merged.length - selectedExtraIds.length;
                                updateAnswers({ documentosComplementares: merged });
                                setExtraDocFeedback(
                                  addedCount > 0
                                    ? `${addedCount} documento(s) sugerido(s) adicionados ao seu perfil.`
                                    : 'Os documentos recomendados para o seu perfil já estão selecionados.',
                                );
                              }}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-[11px] font-semibold text-[#0B1628] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#192842] whitespace-nowrap"
                            >
                              Sugerir para meu perfil
                            </button>
                            {selectedExtraIds.length > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  updateAnswers({ documentosComplementares: [] });
                                  setExtraDocFeedback('Seleção de documentos extras limpa.');
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-transparent text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-red-700 dark:hover:text-red-400 whitespace-nowrap"
                              >
                                Limpar ({selectedExtraIds.length})
                              </button>
                            )}
                          </div>
                        </div>

                        {extraDocFeedback && (
                          <p className="text-[11px] font-medium text-[#0F3D91] dark:text-[#60A5FA]">
                            {extraDocFeedback}
                          </p>
                        )}

                        {/* Filtro compacto por categoria + busca rápida */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setExtraDocCategoryFilter('todas')}
                              className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap ${
                                extraDocCategoryFilter === 'todas'
                                  ? 'border-[#0B1628] dark:border-[#60A5FA] bg-[#0B1628] dark:bg-[#173557] text-white'
                                  : 'border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#0D1422] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#162238]'
                              }`}
                            >
                              Todas ({DOCUMENT_LEGALIZATION_CATALOG.length})
                            </button>
                            {categoriesOrder.map((catKey) => {
                              const catItems = DOCUMENT_LEGALIZATION_CATALOG.filter((d) => d.categoria === catKey);
                              const selectedInCat = catItems.filter((d) => selectedExtraIds.includes(d.id)).length;
                              const isActive = extraDocCategoryFilter === catKey;
                              return (
                                <button
                                  key={catKey}
                                  type="button"
                                  onClick={() => setExtraDocCategoryFilter(catKey)}
                                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors whitespace-nowrap tabular-nums ${
                                    isActive
                                      ? 'border-[#0B1628] dark:border-[#60A5FA] bg-[#0B1628] dark:bg-[#173557] text-white font-semibold'
                                      : 'border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#0D1422] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#162238]'
                                  }`}
                                >
                                  {EXTRA_DOCUMENT_CATEGORY_LABELS[catKey].split(' & ')[0]}
                                  {selectedInCat > 0 ? ` · ${selectedInCat}` : ''}
                                </button>
                              );
                            })}
                          </div>
                          <div className="relative sm:w-56 shrink-0">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type="search"
                              value={extraDocSearch}
                              onChange={(e) => setExtraDocSearch(e.target.value)}
                              placeholder="Buscar diploma, CNH, IRPF..."
                              aria-label="Buscar documento extra"
                              className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#0D1422] text-xs text-[#0B1628] dark:text-white"
                            />
                          </div>
                        </div>

                        <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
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
                                        className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                                          isChecked
                                            ? 'border-[#0B1628] dark:border-[#60A5FA] bg-white dark:bg-[#111C30]'
                                            : 'border-[#E5E7EB] dark:border-[#1E293B] bg-white/70 dark:bg-[#0D1422] hover:bg-white dark:hover:bg-[#111C30]'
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
                                          <span className="block text-[10px] text-[#64748B] dark:text-slate-400 mt-0.5">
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

                        <div>
                          <label
                            className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                            htmlFor="diag-outros-docs"
                          >
                            Outros documentos específicos não listados acima (opcional — separe por vírgula)
                          </label>
                          <input
                            id="diag-outros-docs"
                            type="text"
                            value={answers.outrosDocumentosDescricao || ''}
                            onChange={(e) => updateAnswers({ outrosDocumentosDescricao: e.target.value })}
                            placeholder="Ex.: Diploma de Mestrado, Certidão de Divórcio, Carta do CRM, Sentença Judicial"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2C3F5E] bg-white dark:bg-[#0D1422] text-xs text-slate-900 dark:text-slate-100"
                          />
                        </div>

                        {liveLegalPlan.totalDocumentos > 0 && (
                          <div className="rounded-xl border border-[#DDD6C7] dark:border-[#24324A] bg-white dark:bg-[#0D1422] p-3.5 space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-[#1E293B] pb-2">
                              <p className="text-xs font-semibold text-[#0B1628] dark:text-white">
                                Matriz prévia de Apostila de Haia &amp; Tradução ({liveLegalPlan.totalDocumentos} documento(s))
                              </p>
                              <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                                {liveLegalPlan.totalApostilaObrigatoria} apostila(s) · {liveLegalPlan.totalTraducaoObrigatoria} tradução(ões) obrigatória(s)
                                {liveLegalPlan.totalDispensadosTraducaoMercosul > 0
                                  ? ` · ${liveLegalPlan.totalDispensadosTraducaoMercosul} disp. Mercosul`
                                  : ''}
                              </p>
                            </div>
                            <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                              {liveLegalPlan.resumoLegalTraducao}
                            </p>
                            <div className="divide-y divide-slate-100 dark:divide-[#1E293B]">
                              {liveLegalPlan.itens.map((docItem) => (
                                <div key={docItem.id} className="py-2 text-xs space-y-0.5">
                                  <p className="font-semibold text-[#0B1628] dark:text-slate-100">{docItem.nome}</p>
                                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                                    Apostila:{' '}
                                    <strong className="text-slate-900 dark:text-white">{docItem.apostilaLabel}</strong>
                                    {' · '}Tradução:{' '}
                                    <strong className="text-slate-900 dark:text-white">{docItem.traducaoLabel}</strong>
                                    {' · '}Validade:{' '}
                                    <span className="tabular-nums">{docItem.validadeResumo}</span>
                                  </p>
                                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                                    {docItem.orgaoEmissor} · Base legal: {docItem.fundamentoLegal}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Resumo final antes de gerar o plano */}
                      <div
                        data-testid="diag-presubmit-summary"
                        className="p-4 rounded-xl border border-[#CBD5E1] dark:border-[#24324A] bg-white dark:bg-[#0D1422] space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-bold text-[#0B1628] dark:text-white">
                            Resumo do seu perfil antes de gerar o plano
                          </p>
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <button
                              type="button"
                              onClick={() => navigateToStep(2)}
                              className="inline-flex items-center gap-1 font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline"
                            >
                              <Pencil className="w-3 h-3" />
                              Etapa 2
                            </button>
                            <span className="text-slate-300 dark:text-slate-600">·</span>
                            <button
                              type="button"
                              onClick={() => navigateToStep(4)}
                              className="inline-flex items-center gap-1 font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline"
                            >
                              <Pencil className="w-3 h-3" />
                              Objetivo
                            </button>
                            <span className="text-slate-300 dark:text-slate-600">·</span>
                            <button
                              type="button"
                              onClick={() => navigateToStep(5)}
                              className="inline-flex items-center gap-1 font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline"
                            >
                              <Pencil className="w-3 h-3" />
                              Histórico
                            </button>
                          </div>
                        </div>

                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed tabular-nums">
                          Localização: <strong className="text-[#0B1628] dark:text-white">{preSubmitSummary.localizacaoLabel}</strong>
                          {' · '}Objetivo: <strong className="text-[#0B1628] dark:text-white">{preSubmitSummary.objetivoLabel}</strong>
                          {' · '}Família:{' '}
                          <strong className="text-[#0B1628] dark:text-white">
                            {preSubmitSummary.dependentsCount > 0
                              ? `${preSubmitSummary.dependentsCount} dependente(s)${preSubmitSummary.minorsCount > 0 ? ` (${preSubmitSummary.minorsCount} menor)` : ''}`
                              : 'Individual'}
                          </strong>
                          {' · '}Docs extras:{' '}
                          <strong className="text-[#0B1628] dark:text-white">
                            {preSubmitSummary.extraDocsCount + preSubmitSummary.customDocsCount}
                          </strong>
                        </p>

                        {preSubmitSummary.alertas.length > 0 && (
                          <div className="space-y-1.5 pt-1 border-t border-slate-100 dark:border-[#1E293B]">
                            {preSubmitSummary.alertas.map((al, i) => (
                              <div
                                key={i}
                                className={`flex items-start justify-between gap-2 text-[11px] rounded-lg px-2.5 py-2 ${
                                  al.tone === 'warning'
                                    ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 border border-amber-200/80 dark:border-amber-800/50'
                                    : 'bg-slate-50 dark:bg-[#111C30] text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-[#1E2E47]'
                                }`}
                              >
                                <span>{al.message}</span>
                                {al.step !== 6 && (
                                  <button
                                    type="button"
                                    onClick={() => navigateToStep(al.step)}
                                    className="font-semibold underline whitespace-nowrap shrink-0"
                                  >
                                    Revisar
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </>
                  );
                })()}

                <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1220] space-y-2">
                  <label className="flex items-start gap-2.5 text-xs text-[#475569] dark:text-slate-300 cursor-pointer">
                    <input
                      id="diag-lgpd-checkbox"
                      type="checkbox"
                      checked={answers.lgpdAceito}
                      onChange={(e) => updateAnswers({ lgpdAceito: e.target.checked })}
                      className="mt-0.5 rounded border-slate-300 dark:border-slate-600"
                    />
                    <span>
                      Li e concordo com o tratamento dos meus dados pessoais e sensíveis exclusivamente para fins de pré-análise migratória e contato da consultoria, nos termos da{' '}
                      <strong className="text-[#0B1628] dark:text-white">Legislação Brasileira (LGPD — Lei nº 13.709/2018)</strong> e do{' '}
                      <button
                        type="button"
                        onClick={() => setLgpdOpen(true)}
                        className="font-semibold underline text-[#0F3D91] dark:text-[#60A5FA]"
                      >
                        Termo LGPD (Versão {empresa.termoLgpdVersao || '1.0'})
                      </button>
                      . Você pode solicitar exclusão ou exportação dos seus dados a qualquer momento. *
                    </span>
                  </label>
                </div>
              </div>
            )}
              </motion.div>
            </AnimatePresence>

            {/* Barra de Navegação do Formulário (6 Etapas) */}
            <div
              data-onboarding-target="final-actions"
              className="pt-5 border-t border-[#E5E7EB] dark:border-[#1E293B] flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2">
                {step > 1 && (
                  <motion.button
                    type="button"
                    whileHover={{ x: -1.5 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => {
                      setStepError(null);
                      navigateToStep(step - 1);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-sm font-semibold text-[#0B1628] dark:text-slate-100 hover:bg-[#F7F8FA] dark:hover:bg-[#192842] transition-colors"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Voltar
                  </motion.button>
                )}
                <motion.button
                  type="button"
                  data-testid="diag-save-draft-btn"
                  whileTap={{ scale: 0.98 }}
                  disabled={savingDraft}
                  onClick={() => void handleSaveAndCopyLink()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-[#F7F8FA] dark:hover:bg-[#192842] disabled:opacity-50 transition-colors"
                >
                  <BookmarkCheck className="w-4 h-4 text-[#C9A86A]" />
                  {savingDraft ? 'Salvando...' : 'Salvar rascunho'}
                </motion.button>
              </div>

              {step < 6 ? (
                <motion.button
                  key="diag-next-step-btn"
                  type="button"
                  data-testid="diag-next-step-btn"
                  whileHover={{ y: -1, scale: 1.01 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={(e) => {
                    e.preventDefault();
                    void handleNext();
                  }}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#0B1628] hover:bg-[#152847] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-sm font-semibold text-white shadow-[0_6px_16px_rgba(7,14,28,0.16)] transition-colors"
                >
                  Avançar para Etapa {step + 1}
                  <ArrowRight className="w-4 h-4" />
                </motion.button>
              ) : (
                <motion.button
                  key="diag-submit-btn"
                  type="submit"
                  data-testid="diag-submit-btn"
                  whileHover={{ y: -1, scale: 1.01 }}
                  whileTap={{ scale: 0.97 }}
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#C9A86A] hover:bg-[#d6b67a] text-sm font-bold text-[#070E1C] shadow-[0_6px_18px_rgba(201,168,106,0.28)] disabled:opacity-50 transition-colors"
                >
                  {submitting ? 'Montando seu Plano de Mudança...' : 'Simular Meu Plano de Mudança & PDF'}
                  <ArrowRight className="w-4 h-4" />
                </motion.button>
              )}
            </div>
          </form>

          {/* PAINEL LATERAL STICKY: Radar de Viabilidade ao Vivo + Inteligência SERMIG */}
          <LiveDiagnosticRadarSidebar
            answers={answers}
            step={step}
            maxStepReached={maxStepReached}
            steps={STEP_LABELS}
            livePreview={livePreview}
            liveResult={liveResult}
            intelligence={liveIntelligence}
            contradictionsCount={contradictions.length}
            isAdmin={isAdmin}
            onJumpToStep={(target) => {
              setStepError(null);
              navigateToStep(target);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </div>
      </div>

      {lgpdOpen && (
        <div className="fixed inset-0 z-50 bg-[#0B1F33]/65 backdrop-blur-[2px] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="bg-white dark:bg-[#0D1422] rounded-2xl border border-[#E5DFD2] dark:border-[#1E2E47] max-w-2xl w-full overflow-hidden max-h-[82vh] flex flex-col shadow-[0_24px_64px_rgba(11,31,51,0.28)]"
          >
            <BrandRibbon className="h-[3px] w-full shrink-0" />
            <div className="bg-[#0B1F33] text-white px-6 py-4">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#E5C76B]">
                Proteção de Dados Pessoais · Versão {empresa.termoLgpdVersao || '1.0'}
              </p>
              <h2 className="font-display text-lg font-bold text-white mt-0.5">
                Termo LGPD (Legislação Brasileira — Lei nº 13.709/2018)
              </h2>
            </div>
            <div className="p-6 flex flex-col min-h-0 flex-1">
              <div className="overflow-y-auto text-xs text-[#334155] dark:text-slate-200 whitespace-pre-wrap leading-relaxed border border-[#E5DFD2] dark:border-[#1E2E47] rounded-xl p-4 bg-[#FAF9F6] dark:bg-[#111C30]">
                {empresa.termoLgpd}
              </div>
              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  onClick={() => setLgpdOpen(false)}
                  className="px-5 py-2 rounded-xl text-sm font-semibold text-white bg-[#0B1F33] hover:bg-[#132E4A] transition-colors"
                >
                  Fechar
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
      <DiagnosticOnboardingGuide
        open={onboardingOpen}
        onClose={handleCloseOnboarding}
        onComplete={handleCompleteOnboarding}
      />
    </div>
    </MotionConfig>
  );
};
