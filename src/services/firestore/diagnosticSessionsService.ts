import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import {
  isCacheFresh,
  isQuotaCooldownActive,
  PUBLIC_CATALOG_CACHE_TTL_MS,
} from '../../utils/firestoreQuotaGuard';
import {
  loadRuleEngineSnapshotSync,
  saveRuleEngineSnapshot,
  type CatalogSyncSource,
} from '../../utils/offlineRuleEngineStore';
import type {
  DiagnosticRuleVersion,
  DiagnosticSession,
  EmpresaConfig,
  LegalSource,
  PartnerPublic,
  SiteContent,
  VisaCategory,
  VisaRequirement,
} from '../../types/domain';
import { stripUndefined } from './core';
import {
  fetchActiveDiagnosticRules,
  fetchEmpresaConfig,
  fetchPartnersPublic,
  fetchSiteContentPublic,
  fetchVisaCatalogPublic,
} from './publicCatalogService';

export function generateSecureSessionToken(): string {
  const bytes = new Uint8Array(18);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return 'sess_' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function saveDiagnosticSession(
  token: string,
  payload: Omit<DiagnosticSession, 'id' | 'updatedAt' | 'createdAt'> & { createdAt?: string },
  isNew: boolean,
): Promise<DiagnosticSession> {
  const now = new Date().toISOString();
  const session: DiagnosticSession = stripUndefined({
    id: token,
    etapaAtual: payload.etapaAtual,
    answers: payload.answers,
    concluido: payload.concluido,
    leadId: payload.leadId || '',
    expiraEmMs: payload.expiraEmMs,
    utm: payload.utm,
    createdAt: payload.createdAt || now,
    updatedAt: now,
  });
  const writePayload: Record<string, unknown> = { ...session };
  if (!isNew && !payload.createdAt) {
    delete writePayload.createdAt;
  }
  await setDoc(doc(db, 'diagnosticSessions', token), writePayload, { merge: !isNew });
  return session;
}

export async function fetchDiagnosticSessionByToken(token: string): Promise<DiagnosticSession | null> {
  if (!token || token.length < 20) return null;
  try {
    const snap = await getDoc(doc(db, 'diagnosticSessions', token));
    if (!snap.exists()) return null;
    const data = snap.data() as DiagnosticSession;
    if (data.expiraEmMs && data.expiraEmMs <= Date.now()) {
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

export async function fetchRuleEngineBundleWithSync(options?: { force?: boolean }): Promise<{
  empresa: EmpresaConfig;
  siteContent: SiteContent[];
  partnersPublic: PartnerPublic[];
  visaCategories: VisaCategory[];
  visaRequirements: VisaRequirement[];
  legalSources: LegalSource[];
  activeDiagnosticRules: DiagnosticRuleVersion;
  source: CatalogSyncSource;
  savedAt?: string;
  fromCloud: boolean;
}> {
  const cached = loadRuleEngineSnapshotSync();
  const hasReusableCloudCache =
    (cached.source === 'nuvem' || cached.source === 'cache_local') &&
    isCacheFresh(cached.savedAt, PUBLIC_CATALOG_CACHE_TTL_MS);

  // Serve directly from fresh 6h local snapshot or whenever Firestore quota cooldown is active (0 Firestore reads!)
  if (!options?.force && (isQuotaCooldownActive() || hasReusableCloudCache)) {
    return {
      ...cached,
      fromCloud: cached.source === 'nuvem',
    };
  }

  try {
    const [empresa, siteContent, partnersPublic, catalog, activeDiagnosticRules] =
      await Promise.all([
        fetchEmpresaConfig(),
        fetchSiteContentPublic(),
        fetchPartnersPublic(),
        fetchVisaCatalogPublic(),
        fetchActiveDiagnosticRules(),
      ]);

    const snapshot = {
      empresa,
      siteContent,
      partnersPublic,
      visaCategories: catalog.categories,
      visaRequirements: catalog.requirements,
      legalSources: catalog.legalSources,
      activeDiagnosticRules,
      source: 'nuvem' as const,
    };
    const savedAt = saveRuleEngineSnapshot(snapshot);
    return { ...snapshot, savedAt, fromCloud: true };
  } catch {
    const fallback = loadRuleEngineSnapshotSync();
    return { ...fallback, fromCloud: false };
  }
}
