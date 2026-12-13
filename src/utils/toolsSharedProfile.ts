import type { ChileCityId } from '../types/domain';
import { CHILE_CITY_PROFILES } from './chileCostOfLiving';
import type { PlannerVisaRoute, SimpleHouseholdProfile } from './relocationToolsEngine';
import type { VisaQuizRouteId } from './strategicUpgradesEngine';

export type SharedLifestyleTier = 'economico' | 'equilibrado' | 'confortavel';
export type SharedHealthPlan = 'fonasa' | 'isapre';
export type SharedEducationTier = 'publica_gratuita' | 'subvencionada' | 'particular_pagada';

export interface ToolsSharedProfile {
  cityId: ChileCityId;
  household: SimpleHouseholdProfile;
  adults: number; // 1..2
  dependents: number; // 0..4
  route: PlannerVisaRoute;
  monthlyIncomeBrl: number;
  lifestyleTier: SharedLifestyleTier;
  healthPlan: SharedHealthPlan;
  educationTier: SharedEducationTier;
}

export const TOOLS_SHARED_PROFILE_STORAGE_KEY = 'dm_tools_shared_profile_v1';

const VALID_CITY_IDS = new Set<string>(CHILE_CITY_PROFILES.map((c) => c.id));
const VALID_ROUTES = new Set<PlannerVisaRoute>(['mercosul', 'trabalho', 'familia', 'renda', 'estudante']);
const VALID_HOUSEHOLDS = new Set<SimpleHouseholdProfile>(['solo', 'casal', 'familia']);
const VALID_LIFESTYLES = new Set<SharedLifestyleTier>(['economico', 'equilibrado', 'confortavel']);
const VALID_HEALTH = new Set<SharedHealthPlan>(['fonasa', 'isapre']);
const VALID_EDUCATION = new Set<SharedEducationTier>(['publica_gratuita', 'subvencionada', 'particular_pagada']);

export const DEFAULT_TOOLS_SHARED_PROFILE: ToolsSharedProfile = {
  cityId: 'santiago_providencia',
  household: 'casal',
  adults: 2,
  dependents: 0,
  route: 'mercosul',
  monthlyIncomeBrl: 12000,
  lifestyleTier: 'equilibrado',
  healthPlan: 'isapre',
  educationTier: 'subvencionada',
};

export function deriveHouseholdFromCounts(adults: number, dependents: number): SimpleHouseholdProfile {
  if (dependents > 0) return 'familia';
  return adults >= 2 ? 'casal' : 'solo';
}

export function deriveCountsFromHousehold(household: SimpleHouseholdProfile): {
  adults: number;
  dependents: number;
} {
  if (household === 'solo') return { adults: 1, dependents: 0 };
  if (household === 'casal') return { adults: 2, dependents: 0 };
  return { adults: 2, dependents: 1 };
}

export function mapQuizRouteToPlannerRoute(quizRoute: VisaQuizRouteId): PlannerVisaRoute {
  switch (quizRoute) {
    case 'trabalho':
      return 'trabalho';
    case 'rentista':
      return 'renda';
    case 'estudante':
      return 'estudante';
    case 'nomade_servicos':
    case 'mercosul':
    default:
      return 'mercosul';
  }
}

export function normalizeToolsSharedProfile(
  partial: Partial<ToolsSharedProfile> | null | undefined,
  base: ToolsSharedProfile = DEFAULT_TOOLS_SHARED_PROFILE,
): ToolsSharedProfile {
  if (!partial || typeof partial !== 'object') return { ...base };

  const cityId: ChileCityId =
    typeof partial.cityId === 'string' && VALID_CITY_IDS.has(partial.cityId)
      ? (partial.cityId as ChileCityId)
      : base.cityId;

  const route: PlannerVisaRoute =
    partial.route && VALID_ROUTES.has(partial.route) ? partial.route : base.route;

  const lifestyleTier: SharedLifestyleTier =
    partial.lifestyleTier && VALID_LIFESTYLES.has(partial.lifestyleTier)
      ? partial.lifestyleTier
      : base.lifestyleTier;

  const healthPlan: SharedHealthPlan =
    partial.healthPlan && VALID_HEALTH.has(partial.healthPlan) ? partial.healthPlan : base.healthPlan;

  const educationTier: SharedEducationTier =
    partial.educationTier && VALID_EDUCATION.has(partial.educationTier)
      ? partial.educationTier
      : base.educationTier;

  const rawIncome = Number(partial.monthlyIncomeBrl);
  const monthlyIncomeBrl =
    Number.isFinite(rawIncome) && rawIncome >= 1500
      ? Math.min(200000, Math.round(rawIncome))
      : base.monthlyIncomeBrl;

  // Keep household <-> adults/dependents consistent depending on which fields were provided
  let adults = base.adults;
  let dependents = base.dependents;
  let household = base.household;

  const hasExplicitCounts =
    typeof partial.adults === 'number' || typeof partial.dependents === 'number';
  const hasExplicitHousehold =
    Boolean(partial.household) && VALID_HOUSEHOLDS.has(partial.household as SimpleHouseholdProfile);

  if (hasExplicitCounts) {
    adults = Math.max(1, Math.min(2, Math.round(partial.adults ?? base.adults)));
    dependents = Math.max(0, Math.min(4, Math.round(partial.dependents ?? base.dependents)));
    household = deriveHouseholdFromCounts(adults, dependents);
  } else if (hasExplicitHousehold) {
    household = partial.household as SimpleHouseholdProfile;
    const derived = deriveCountsFromHousehold(household);
    adults = derived.adults;
    dependents = derived.dependents;
  }

  return {
    cityId,
    household,
    adults,
    dependents,
    route,
    monthlyIncomeBrl,
    lifestyleTier,
    healthPlan,
    educationTier,
  };
}

export function readStoredToolsSharedProfile(): ToolsSharedProfile {
  if (typeof window === 'undefined') return { ...DEFAULT_TOOLS_SHARED_PROFILE };
  try {
    const raw = window.localStorage.getItem(TOOLS_SHARED_PROFILE_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_TOOLS_SHARED_PROFILE };
    const parsed = JSON.parse(raw) as Partial<ToolsSharedProfile>;
    return normalizeToolsSharedProfile(parsed);
  } catch {
    return { ...DEFAULT_TOOLS_SHARED_PROFILE };
  }
}

export const TOOLS_SHARED_PROFILE_EVENT = 'dm-tools-shared-profile-updated';

export function saveStoredToolsSharedProfile(profile: ToolsSharedProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TOOLS_SHARED_PROFILE_STORAGE_KEY, JSON.stringify(profile));
    window.setTimeout(() => {
      window.dispatchEvent(new CustomEvent(TOOLS_SHARED_PROFILE_EVENT, { detail: profile }));
    }, 0);
  } catch {
    // Ignore storage quota errors in private mode
  }
}
