import type { VisaQuizAnswers } from './strategicUpgradesEngine';
import type { ToolsSharedProfile } from './toolsSharedProfile';

export const TOOLS_QUIZ_DRAFT_STORAGE_KEY = 'dm_tools_quiz_draft_v1';

export interface StoredVisaQuizDraft {
  answers: VisaQuizAnswers;
  updatedAt: string;
}

const VALID_MAIN_GOALS = new Set<VisaQuizAnswers['mainGoal']>([
  'morar_trabalhar',
  'trabalho_remoto',
  'estudar',
  'aposentadoria_renda',
  'empreender',
]);

export function buildDefaultVisaQuizAnswers(
  sharedProfile?: Partial<ToolsSharedProfile>,
): VisaQuizAnswers {
  const adults = typeof sharedProfile?.adults === 'number' ? sharedProfile.adults : 2;
  const dependents = typeof sharedProfile?.dependents === 'number' ? sharedProfile.dependents : 0;
  const income =
    typeof sharedProfile?.monthlyIncomeBrl === 'number' &&
    Number.isFinite(sharedProfile.monthlyIncomeBrl)
      ? Math.max(0, Math.min(200000, Math.round(sharedProfile.monthlyIncomeBrl)))
      : 12000;

  return {
    isMercosulCitizen: true,
    mainGoal: 'morar_trabalhar',
    hasChileJobOffer: false,
    monthlyPassiveOrRemoteBrl: income,
    currentLocation: 'brasil',
    bringingFamily: adults > 1 || dependents > 0,
    hasChileanFamilyTie: false,
  };
}

export function normalizeVisaQuizAnswers(
  raw: Partial<VisaQuizAnswers> | null | undefined,
  fallback?: VisaQuizAnswers,
): VisaQuizAnswers {
  const base = fallback ?? buildDefaultVisaQuizAnswers();
  if (!raw || typeof raw !== 'object') return { ...base };

  const mainGoal =
    raw.mainGoal && VALID_MAIN_GOALS.has(raw.mainGoal) ? raw.mainGoal : base.mainGoal;

  const rawIncome = Number(raw.monthlyPassiveOrRemoteBrl);
  const monthlyPassiveOrRemoteBrl =
    Number.isFinite(rawIncome) && rawIncome >= 0
      ? Math.min(200000, Math.round(rawIncome))
      : base.monthlyPassiveOrRemoteBrl;

  const currentLocation =
    raw.currentLocation === 'chile_turista' || raw.currentLocation === 'brasil'
      ? raw.currentLocation
      : base.currentLocation;

  return {
    isMercosulCitizen:
      typeof raw.isMercosulCitizen === 'boolean' ? raw.isMercosulCitizen : base.isMercosulCitizen,
    mainGoal,
    hasChileJobOffer:
      typeof raw.hasChileJobOffer === 'boolean' ? raw.hasChileJobOffer : base.hasChileJobOffer,
    monthlyPassiveOrRemoteBrl,
    currentLocation,
    bringingFamily:
      typeof raw.bringingFamily === 'boolean' ? raw.bringingFamily : base.bringingFamily,
    hasChileanFamilyTie:
      typeof raw.hasChileanFamilyTie === 'boolean'
        ? raw.hasChileanFamilyTie
        : base.hasChileanFamilyTie,
  };
}

export function areVisaQuizAnswersDefault(
  answers: VisaQuizAnswers,
  baseline: VisaQuizAnswers,
): boolean {
  return (
    answers.isMercosulCitizen === baseline.isMercosulCitizen &&
    answers.mainGoal === baseline.mainGoal &&
    answers.hasChileJobOffer === baseline.hasChileJobOffer &&
    answers.monthlyPassiveOrRemoteBrl === baseline.monthlyPassiveOrRemoteBrl &&
    answers.currentLocation === baseline.currentLocation &&
    answers.bringingFamily === baseline.bringingFamily &&
    answers.hasChileanFamilyTie === baseline.hasChileanFamilyTie
  );
}

export function readStoredVisaQuizDraft(
  fallback?: VisaQuizAnswers,
): StoredVisaQuizDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(TOOLS_QUIZ_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredVisaQuizDraft>;
    if (!parsed || typeof parsed !== 'object' || !parsed.answers) return null;
    return {
      answers: normalizeVisaQuizAnswers(parsed.answers, fallback),
      updatedAt:
        typeof parsed.updatedAt === 'string' && parsed.updatedAt.trim()
          ? parsed.updatedAt
          : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveStoredVisaQuizDraft(answers: VisaQuizAnswers): StoredVisaQuizDraft | null {
  const payload: StoredVisaQuizDraft = {
    answers: normalizeVisaQuizAnswers(answers),
    updatedAt: new Date().toISOString(),
  };
  if (typeof window === 'undefined') return payload;
  try {
    window.localStorage.setItem(TOOLS_QUIZ_DRAFT_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
  return payload;
}

export function clearStoredVisaQuizDraft(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(TOOLS_QUIZ_DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function formatShortDraftTime(iso: string | null | undefined, locale = 'pt-BR'): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  try {
    return d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  } catch {
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
}
