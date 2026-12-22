import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  History,
  MessageCircle,
  RotateCcw,
  Scale,
  Share2,
  ShieldCheck,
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
import { DiagnosticStepDocumentsAndPlan } from '../components/diagnostic/DiagnosticStepDocumentsAndPlan';
import { DiagnosticStepHistoryAndFamily } from '../components/diagnostic/DiagnosticStepHistoryAndFamily';
import { DiagnosticStepSituationAndObjective } from '../components/diagnostic/DiagnosticStepSituationAndObjective';
import { LiveDiagnosticRadarSidebar } from '../components/diagnostic/LiveDiagnosticRadarSidebar';
import { SmartCaseIntakeBar } from '../components/diagnostic/SmartCaseIntakeBar';
import { LegalBaseModal } from '../components/LegalBaseModal';
import { useApp } from '../contexts/AppContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useFirestore } from '../hooks/useFirestore';
import { useLiveExchangeRate } from '../hooks/useLiveExchangeRate';
import { trackFunnelEvent } from '../utils/analyticsTracker';
import {
  callAiEndpoint,
  generateSecureSessionToken,
} from '../services/firestoreService';
import type {
  DiagnosticAnswers,
  RiskFieldKey,
} from '../types/domain';
import {
  computeLeadPriorityAndTemperature,
  detectDiagnosticContradictions,
  getAdaptiveWizardMeta,
  runDiagnosticEngine,
  type DiagnosticResult,
} from '../utils/diagnosticEngine';
import { isValidWhatsApp, maskPhoneBR, openExternalSafe } from '../utils/formatters';
import { getStepPlainLegalTip } from '../utils/diagnosticLegalGuide';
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
import {
  getDynamicDocumentOptions,
  getLiveSermigPreview,
  getResidentSubcategoryOptions,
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
  isValidDiagnosticEmail,
  validateDiagnosticStep,
} from '../utils/diagnosticWorkflowHelpers';

interface DiagnosticoPageProps {
  onNavigate: (path: string) => void;
}

const SUBMIT_COOLDOWN_KEY = 'dm_integra_diag_last_submit_ms';

const STEP_LABELS = [
  { num: 1, title: 'Contato' },
  { num: 2, title: 'Situação & Objetivo' },
  { num: 3, title: 'Família & Histórico' },
  { num: 4, title: 'Documentos & Plano' },
] as const;

const TOTAL_STEPS = STEP_LABELS.length;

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
  const { locale } = useLanguage();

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

  const { rate: liveExchangeRate } = useLiveExchangeRate({ autoRefreshMs: 5 * 60 * 1000 });

  const [step, setStep] = useState(() => Math.min(TOTAL_STEPS, Math.max(1, initialDraft?.step || 1)));
  const [stepDirection, setStepDirection] = useState<1 | -1>(1);
  const [maxStepReached, setMaxStepReached] = useState(() =>
    Math.min(TOTAL_STEPS, Math.max(1, initialDraft?.step || 1, initialDraft?.maxStepReached || 1)),
  );
  const [showSmartIntake, setShowSmartIntake] = useState(false);

  const navigateToStep = useCallback((nextStep: number) => {
    setStep((current) => {
      const clamped = Math.min(TOTAL_STEPS, Math.max(1, nextStep));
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
  const [leadSyncStatus, setLeadSyncStatus] = useState<'idle' | 'synced' | 'pending_retry' | 'retrying'>('idle');
  const [leadSyncError, setLeadSyncError] = useState<string | null>(null);
  const lastLeadPayloadRef = useRef<Parameters<typeof saveDiagnosticFirestore>[0] | null>(null);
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
      taxaCambioBrlClp: liveExchangeRate.isLive
        ? liveExchangeRate.brlToClp
        : activeDiagnosticRules.taxaCambioBrlClp ?? empresa.taxaCambioBrlClp ?? liveExchangeRate.brlToClp,
      taxaCambioUsdBrl: liveExchangeRate.isLive
        ? liveExchangeRate.usdBrl
        : activeDiagnosticRules.taxaCambioUsdBrl ?? empresa.taxaCambioUsdBrl ?? liveExchangeRate.usdBrl,
    }),
    [activeDiagnosticRules, empresa, liveExchangeRate.isLive, liveExchangeRate.brlToClp, liveExchangeRate.usdBrl],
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
        const targetStep = Math.min(TOTAL_STEPS, Math.max(1, sess.etapaAtual || 1));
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
          const freshToken = generateSecureSessionToken();
          savedLeadIdRef.current = null;
          leadCreatedAtRef.current = undefined;
          sessionCreatedAtRef.current = undefined;
          sessionTokenRef.current = freshToken;
          setSavedLeadId(null);
          setLeadCreatedAt(undefined);
          setSessionCreatedAt(undefined);
          setSessionToken(freshToken);
          setAnswers(restoredShared);
          setStep(2);
          setMaxStepReached((prev) => Math.max(prev, 2));
          setResumeBanner(
            `Diagnóstico compartilhado carregado (Código ${decoded.code}). Revise o perfil com sua família; ao finalizar, informe seu e-mail e WhatsApp na Etapa 1 para gerar seu atendimento.`,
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
  const residentSubcatOptions = useMemo(() => getResidentSubcategoryOptions(visaCategories), [visaCategories]);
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
    const freshToken = generateSecureSessionToken();
    savedLeadIdRef.current = null;
    leadCreatedAtRef.current = undefined;
    sessionCreatedAtRef.current = undefined;
    sessionTokenRef.current = freshToken;
    setSavedLeadId(null);
    setLeadCreatedAt(undefined);
    setSessionCreatedAt(undefined);
    setSessionToken(freshToken);
    setLeadSyncStatus('idle');
    setLeadSyncError(null);
    lastLeadPayloadRef.current = null;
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
    if (step === 1) {
      trackFunnelEvent('diagnostic_start', {
        source_surface: 'diagnostico_step_1',
        locale,
        step: 1,
      });
    }
    const nextStep = Math.min(TOTAL_STEPS, step + 1);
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
    // Revalida os dados de contato da Etapa 1 (ex.: usuário entrou por link ?compartilhar= ou editou etapas)
    const step1Error = validateDiagnosticStep(1, answers);
    if (step1Error) {
      navigateToStep(1);
      setStepError(`${step1Error} Preencha seus dados de contato na Etapa 1 para gerar o relatório e registrar seu atendimento.`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (!isValidWhatsApp(answers.whatsapp)) {
      navigateToStep(1);
      setStepError('Informe um WhatsApp válido com DDD na Etapa 1 (ex.: +55 (11) 99999-0000 ou +56 9 8888 5566) para registrar seu diagnóstico.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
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
          etapaAtual: TOTAL_STEPS,
          utmSource: utm.source,
          utmMedium: utm.medium,
          utmCampaign: utm.campaign,
          lgpdAceito: cleanAnswers.lgpdAceito,
          lgpdVersao: empresa.termoLgpdVersao || '1.0',
          lgpdData: submittedIso,
        };
        lastLeadPayloadRef.current = leadDataPayload;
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
          setLeadSyncStatus('synced');
          setLeadSyncError(null);
        } catch (syncErr) {
          savedToCloud = false;
          setLeadSyncStatus('pending_retry');
          const reason =
            typeof navigator !== 'undefined' && navigator.onLine === false
              ? 'Você parece estar sem conexão com a internet no momento.'
              : syncErr instanceof Error && syncErr.message
                ? syncErr.message.slice(0, 180)
                : 'Não foi possível confirmar o envio imediato à nossa equipe.';
          setLeadSyncError(reason);
        }

        const expDays = Math.max(1, empresa.diasExpiracaoLinkDiagnostico || 30);
        const existingSessionCreatedAt = sessionCreatedAtRef.current;
        const sessionPayload = {
          etapaAtual: TOTAL_STEPS,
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
      trackFunnelEvent('diagnostic_complete', {
        source_surface: 'diagnostico_form',
        locale,
        step: TOTAL_STEPS,
      });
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

  const handleRetryLeadSync = async () => {
    const payload = lastLeadPayloadRef.current;
    if (!payload || leadSyncStatus === 'retrying') return;
    setLeadSyncStatus('retrying');
    setLeadSyncError(null);
    try {
      const saved = await saveDiagnosticFirestore(payload);
      savedLeadIdRef.current = saved.id;
      setSavedLeadId(saved.id);
      if (saved.createdAt) {
        leadCreatedAtRef.current = saved.createdAt;
        setLeadCreatedAt(saved.createdAt);
      }
      setLeadSyncStatus('synced');
      if (result) {
        saveDiagnosticResultCache({
          answers,
          result,
          savedLeadId: saved.id,
          resumeUrl: resumeUrlSaved || '',
          clearDraft: true,
        });
      }
    } catch (retryErr) {
      setLeadSyncStatus('pending_retry');
      setLeadSyncError(
        retryErr instanceof Error && retryErr.message
          ? retryErr.message.slice(0, 180)
          : 'Ainda não foi possível sincronizar. Tente novamente em instantes.',
      );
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
    setLeadSyncStatus('idle');
    setLeadSyncError(null);
    lastLeadPayloadRef.current = null;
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

  const handleEditAnswersFromResult = () => {
    setResult(null);
    setStepError(null);
    setMaxStepReached(TOTAL_STEPS);
    navigateToStep(TOTAL_STEPS);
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

          {leadSyncStatus === 'pending_retry' && (
            <div
              role="alert"
              className="no-print rounded-xl border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="text-xs text-amber-950 dark:text-amber-200 space-y-0.5">
                <p className="font-semibold">
                  Seu relatório foi gerado, mas o envio automático do atendimento ainda está pendente.
                </p>
                <p className="text-[11px] text-amber-800 dark:text-amber-300/90">
                  {leadSyncError || 'Os dados foram guardados neste dispositivo e serão enviados assim que a conexão normalizar.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleRetryLeadSync()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors"
              >
                Tentar sincronizar agora
              </button>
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
            onOpenLaw={() => setLawOpen(true)}
            onOpenCalendly={() => setCalendlyOpen(true)}
            onEditAnswers={handleEditAnswersFromResult}
            onRestart={handleRestart}
            onNavigate={onNavigate}
            onSimulatePublicAnswers={handleSimulatePublicAnswers}
          />
          </motion.div>
          <CalendlyModal open={calendlyOpen} onClose={() => setCalendlyOpen(false)} />
          <LegalBaseModal
            open={lawOpen}
            onClose={() => setLawOpen(false)}
            title="Base Legal Aplicada — Legislação Chilena, Brasileira e Mercosul"
            sources={result.fontesLegais}
          />
        </div>
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="py-8 lg:py-12 bg-[var(--color-bg)] dark:bg-[#070E1C] min-h-screen">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6">
        {/* Cabeçalho Corporativo do Diagnóstico (4 Etapas) */}
        <section className="rounded-xl overflow-hidden border border-[#1E293B] bg-[#070E1C] text-white">
          <div className="px-5 sm:px-7 py-5 sm:py-6 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1.5 max-w-2xl">
                <p className="text-[11px] font-semibold tracking-[0.06em] text-[#C9A86A]">
                  Avaliação Gratuita · 4 Etapas · Sigilo LGPD
                </p>
                <h1 className="font-display text-xl sm:text-3xl font-bold tracking-tight text-white leading-[1.15]">
                  Diagnóstico Migratório para o Chile
                </h1>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Responda em cerca de 2 minutos para identificar seu enquadramento SERMIG, documentos necessários e Plano de Mudança em PDF.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2.5 shrink-0 border-t lg:border-t-0 border-white/10 pt-3 lg:pt-0">
                <button
                  type="button"
                  onClick={handleCopyShareDiagnostic}
                  title={`Código ${shareDiagnosticInfo.code} — copiar link para continuar ou compartilhar com a família`}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg border border-white/20 bg-white/[0.05] hover:bg-white/[0.1] text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0"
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
                  data-testid="diag-open-legal-base-btn"
                  onClick={() => setLawOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg border border-white/20 bg-white/[0.05] hover:bg-white/[0.1] text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0"
                >
                  <Scale className="w-3.5 h-3.5 shrink-0 text-[#C9A86A]" />
                  Base Legal
                </button>
                <button
                  type="button"
                  onClick={() => setOnboardingOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg border border-white/20 bg-white/[0.05] hover:bg-white/[0.1] text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0"
                >
                  <Compass className="w-3.5 h-3.5 shrink-0 text-[#C9A86A]" />
                  Guia rápido
                </button>
                <div className="text-left lg:text-right pl-1">
                  <p className="font-mono text-lg font-bold text-white tabular-nums leading-tight">
                    Etapa {step} de {TOTAL_STEPS}
                  </p>
                  <p className="text-[11px] text-slate-400 tabular-nums">
                    {Math.round((step / TOTAL_STEPS) * 100)}% · ~{adaptiveMeta.tempoEstimadoMinutos} min
                  </p>
                </div>
              </div>
            </div>

            <div
              className="h-1 rounded-full bg-white/15 overflow-hidden"
              role="progressbar"
              aria-valuenow={Math.round((step / TOTAL_STEPS) * 100)}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <motion.div
                className="h-full rounded-full bg-[#3B82F6]"
                initial={false}
                animate={{ width: `${Math.round((step / TOTAL_STEPS) * 100)}%` }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>

            <nav className="grid grid-cols-2 sm:grid-cols-4 gap-2" aria-label="Etapas do diagnóstico">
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
                    className={`px-3 py-2 rounded-lg border text-left text-xs transition-colors ${
                      isCurrent
                        ? 'bg-white dark:bg-[#E5C76B] text-[#070E1C] border-white dark:border-[#E5C76B] font-semibold'
                        : isDone
                          ? 'bg-white/10 text-white border-white/25 hover:bg-white/15 font-medium'
                          : isReachable
                            ? 'bg-white/[0.04] text-slate-200 border-white/15 hover:bg-white/10'
                            : 'bg-white/[0.02] text-slate-500 border-white/10 cursor-not-allowed'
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
                      Rascunho retomado automaticamente — Etapa {Math.min(TOTAL_STEPS, diagnosticCache.draft.step)} de {TOTAL_STEPS} (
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

        {/* Layout 12 colunas: Formulário adaptativo em 4 etapas (8 cols) + Radar de Viabilidade ao Vivo (4 cols) */}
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

            {/* Resumo Legal em Linguagem Simples para a Etapa Atual */}
            {(() => {
              const stepTip = getStepPlainLegalTip(step as 1 | 2 | 3 | 4, answers);
              return (
                <div
                  data-testid="diag-step-plain-legal-tip"
                  className="rounded-xl border border-[#CBD5E1] dark:border-[#24344D] bg-[#F8FAFC] dark:bg-[#101A2C] px-4 py-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#0F3D91] dark:text-[#E5C77B]">
                        <Scale className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        O que a lei diz nesta etapa
                      </span>
                      <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                      <span className="font-mono text-[10px] text-slate-600 dark:text-slate-400">
                        {stepTip.lawTag}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-[#0B1628] dark:text-white leading-snug">
                      {stepTip.title}
                    </p>
                    <p className="text-xs text-[#475569] dark:text-slate-300 leading-relaxed">
                      {stepTip.summary}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLawOpen(true)}
                    className="self-start sm:self-center text-[11px] font-semibold text-[#0F3D91] dark:text-[#60A5FA] hover:underline whitespace-nowrap shrink-0"
                  >
                    Ver normas →
                  </button>
                </div>
              );
            })()}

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

            {/* Transição suave entre as 4 etapas coesas do Diagnóstico */}
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`diag-step-${step}`}
                initial={{ opacity: 0, scale: 0.985, y: stepDirection > 0 ? 10 : -8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.99, y: stepDirection > 0 ? -8 : 10 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                {/* ETAPA 1: Contato */}
                {step === 1 && (
                  <div className="space-y-5">
                    <div className="space-y-1">
                      <h2 className="text-lg font-semibold text-[#0B1628] dark:text-white">
                        1. Seus dados de contato
                      </h2>
                      <p className="text-xs text-[#64748B] dark:text-slate-400">
                        Não pedimos CPF nem número de passaporte. Usamos seus dados apenas para salvar seu progresso e entregar seu plano em PDF (LGPD).
                      </p>
                    </div>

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
                          placeholder="Seu nome completo"
                          className="w-full px-3 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-sm text-[#0B1628] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#0F3D91]/35 dark:focus:ring-[#3B82F6]/40"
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
                              Informe o DDD e o número completo. Para Chile/exterior, inicie com &quot;+&quot;.
                            </p>
                          )
                        ) : (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                            Para Chile ou exterior, inicie com &quot;+&quot; (ex.: +56 9 8888 5566).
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
                          placeholder="nome@dominio.com"
                          className="w-full px-3 py-2.5 rounded-lg border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#0B1220] text-sm text-[#0B1628] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#0F3D91]/35 dark:focus:ring-[#3B82F6]/40"
                        />
                        {answers.email && !isValidDiagnosticEmail(answers.email) && (
                          <p className="text-[11px] text-amber-800 dark:text-amber-300 mt-1">
                            Verifique o formato do e-mail (ex.: nome@dominio.com).
                          </p>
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

                    {/* Atalho opcional recolhido para preenchimento rápido por texto ou cenário pronto */}
                    <div className="rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA]/70 dark:bg-[#0B1220] overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setShowSmartIntake((v) => !v)}
                        aria-expanded={showSmartIntake}
                        className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#F1F5F9] dark:hover:bg-[#111C30] transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#0B1628] dark:text-white">
                            Quer acelerar o preenchimento? (opcional)
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Descreva seu caso em 1 frase ou escolha um cenário pronto para pré-preencher as próximas etapas
                          </p>
                        </div>
                        {showSmartIntake ? (
                          <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                        )}
                      </button>
                      {showSmartIntake && (
                        <div className="p-4 pt-3 border-t border-[#E5E7EB] dark:border-[#1E293B]">
                          <SmartCaseIntakeBar
                            currentAnswers={answers}
                            onApplyPatch={handleApplySmartPatch}
                            onUndoLastPatch={handleUndoSmartPatch}
                            canUndo={canUndoSmart}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* ETAPA 2: Situação & Objetivo */}
                {step === 2 && (
                  <DiagnosticStepSituationAndObjective
                    answers={answers}
                    residentSubcatOptions={residentSubcatOptions}
                    updateAnswers={updateAnswers}
                  />
                )}

                {/* ETAPA 3: Família & Histórico */}
                {step === 3 && (
                  <DiagnosticStepHistoryAndFamily
                    answers={answers}
                    updateAnswers={updateAnswers}
                    setSensitiveChoice={setSensitiveChoice}
                  />
                )}

                {/* ETAPA 4: Documentos & Plano */}
                {step === 4 && (
                  <DiagnosticStepDocumentsAndPlan
                    answers={answers}
                    dynamicDocs={dynamicDocs}
                    termoLgpdVersao={empresa.termoLgpdVersao || '1.0'}
                    updateAnswers={updateAnswers}
                    onJumpToStep={(target) => {
                      setStepError(null);
                      navigateToStep(target);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    onOpenLgpdModal={() => setLgpdOpen(true)}
                  />
                )}
              </motion.div>
            </AnimatePresence>

            {/* Barra de Navegação do Formulário (4 Etapas) */}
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
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-sm font-semibold text-[#0B1628] dark:text-slate-100 hover:bg-[#F7F8FA] dark:hover:bg-[#192842] transition-colors whitespace-nowrap shrink-0"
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
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#D1D5DB] dark:border-[#24324A] bg-white dark:bg-[#111C30] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-[#F7F8FA] dark:hover:bg-[#192842] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <BookmarkCheck className="w-4 h-4 text-[#C9A86A]" />
                  {savingDraft ? 'Salvando...' : 'Salvar rascunho'}
                </motion.button>
              </div>

              {step < TOTAL_STEPS ? (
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
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#0B1628] hover:bg-[#152847] dark:bg-[#3B82F6] dark:hover:bg-[#2563EB] text-sm font-semibold text-white shadow-[0_6px_16px_rgba(7,14,28,0.16)] transition-colors whitespace-nowrap shrink-0"
                >
                  Continuar para {STEP_LABELS[step].title}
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
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#C9A86A] hover:bg-[#d6b67a] text-sm font-bold text-[#070E1C] shadow-[0_6px_18px_rgba(201,168,106,0.28)] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  {submitting ? 'Montando seu Plano de Mudança...' : 'Gerar Meu Plano de Mudança & PDF'}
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
            onOpenLaw={() => setLawOpen(true)}
            onJumpToStep={(target) => {
              setStepError(null);
              navigateToStep(target);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </div>
      </div>

      <LegalBaseModal
        open={lawOpen}
        onClose={() => setLawOpen(false)}
        title="Base Legal Aplicada — Legislação Chilena, Brasileira e Mercosul"
        sources={liveResult.fontesLegais}
      />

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
