import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { auth } from '../firebase';
import {
  isSupabaseConfigured,
  mapSupabaseAuthErrorPT,
  onSupabaseAuthStateChanged,
  resetPasswordWithEmailSupabase,
  signInWithEmailSupabase,
  signInWithGoogleSupabase,
  signOutSupabase,
  signUpWithEmailSupabase,
  type AppAuthUser,
} from '../lib/supabase';
import { sbGetDoc, sbSubscribeDoc, sbUpsertDoc } from '../lib/supabaseDb';
import { useTheme } from './ThemeContext';
import {
  clearAdminVerificationCache,
  isPrimaryAdminEmail,
  verifyAndEnsureAdminAccess,
} from '../services/adminSecurityService';
import { reportAppError } from '../services/errorService';
import { sanitizeFirestoreData } from '../utils/firestoreUtils';
import {
  createDevE2eFirebaseUser,
  getDevE2eAuthProfile,
  isDevE2eActive,
  subscribeDevE2eChanges,
} from '../utils/devE2eBridge';
import { SEED_SITE_CONTENT } from '../data/seeds';
import {
  fetchRuleEngineBundleWithSync,
  fetchSignedInClientRecord,
  fetchSignedInUserDiagnosticLeads,
  linkGoogleUserToClientOrLead,
  runIdempotentSeedsIfAdmin,
  subscribePartnersPublicLive,
  syncPendingOfflineDiagnosticToFirestore,
  syncRuleEngineDecisionLogToFirestore,
} from '../services/firestoreService';
import {
  buildClientLinkAttemptKey,
  hasAuthPermissionDelta,
  isStaffRole,
  resolveSafePortalStage,
  resolveUserProfileFromFirestoreData,
  shouldAttemptClientAutoLink,
} from '../utils/authSyncState';
import {
  resolveClientPortalAccess,
  type PortalAccessResolution,
  type PortalLifecycleStage,
} from '../utils/portalAccess';
import {
  countPendingOfflineItems,
  getLocalAiRuntimeNotice,
  hydratePendingDiagnosticsFromIdb,
  hydrateRuleEngineLogsFromIdb,
  listPendingOfflineDiagnostics,
  listRuleEngineDecisionLogs,
  loadRuleEngineSnapshotSync,
  markRuleEngineDecisionSynced,
  removePendingOfflineDiagnostic,
  subscribeOfflineEngineChanges,
  updatePartnersInOfflineSnapshot,
  type CatalogSyncSource,
} from '../utils/offlineRuleEngineStore';
import {
  clearDiagnosticCacheStorage,
  clearDiagnosticDraftStorage,
  DIAGNOSTIC_CACHE_STORAGE_KEY,
  readDiagnosticCache,
  writeDiagnosticDraft,
  writeDiagnosticResult,
  type DiagnosticLocalCache,
  type SaveDiagnosticDraftInput,
  type SaveDiagnosticResultInput,
} from '../utils/diagnosticCache';
import type {
  Client,
  DiagnosticRuleVersion,
  EmpresaConfig,
  Lead,
  LegalSource,
  PartnerPublic,
  SiteContent,
  UserProfile,
  UserRole,
  VisaCategory,
  VisaRequirement,
} from '../types/domain';

export interface OfflineSyncResultSummary {
  ok: boolean;
  syncedCatalog: boolean;
  syncedLeads: number;
  syncedLogs: number;
  remainingPending: number;
  message: string;
}

interface AppContextValue {
  firebaseUser: AppAuthUser | null;
  userProfile: UserProfile | null;
  authLoading: boolean;
  authError: string | null;
  isSupabaseReady: boolean;
  portalClient: Client | null;
  portalLeads: Lead[];
  portalAccess: PortalAccessResolution | null;
  portalStage: PortalLifecycleStage;
  portalAccessLoading: boolean;
  empresa: EmpresaConfig;
  siteContent: SiteContent[];
  partnersPublic: PartnerPublic[];
  visaCategories: VisaCategory[];
  visaRequirements: VisaRequirement[];
  legalSources: LegalSource[];
  activeDiagnosticRules: DiagnosticRuleVersion;
  isOnline: boolean;
  catalogSource: CatalogSyncSource;
  lastRulesSyncAt: string | null;
  aiRuntimeMode: 'unknown' | 'cloud' | 'local_rules';
  aiRuntimeReason: string | null;
  pendingOfflineCounts: { pendingLeads: number; pendingLogs: number; total: number };
  syncingOffline: boolean;
  lastSyncFeedback: string | null;
  loginWithGoogle: () => Promise<UserProfile | null>;
  loginWithEmail: (email: string, password: string) => Promise<UserProfile | null>;
  signUpWithEmail: (
    email: string,
    password: string,
    fullName?: string,
  ) => Promise<{ profile: UserProfile | null; requiresEmailConfirmation: boolean }>;
  resetPasswordWithEmail: (email: string) => Promise<boolean>;
  logout: () => Promise<void>;
  clearAuthError: () => void;
  refreshPublicData: () => Promise<void>;
  refreshUserProfile: () => Promise<void>;
  refreshClientPortalAccess: () => Promise<PortalAccessResolution | null>;
  forceSyncOfflineData: () => Promise<OfflineSyncResultSummary>;
  diagnosticCache: DiagnosticLocalCache;
  hasDiagnosticDraft: boolean;
  hasCachedDiagnosticResult: boolean;
  saveDiagnosticDraft: (input: SaveDiagnosticDraftInput) => DiagnosticLocalCache;
  saveDiagnosticResultCache: (input: SaveDiagnosticResultInput) => DiagnosticLocalCache;
  clearDiagnosticDraft: () => void;
  clearDiagnosticCache: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isDark } = useTheme();
  const [firebaseUser, setFirebaseUser] = useState<AppAuthUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const isSupabaseReady = isSupabaseConfigured();

  const [portalClient, setPortalClient] = useState<Client | null>(null);
  const [portalLeads, setPortalLeads] = useState<Lead[]>([]);
  const [portalAccessLoading, setPortalAccessLoading] = useState(false);
  const [portalLinkAttemptExhausted, setPortalLinkAttemptExhausted] = useState(false);
  const portalSyncSeqRef = useRef(0);
  const inFlightPortalSyncRef = useRef<Map<string, Promise<PortalAccessResolution | null>>>(new Map());
  const lastSyncedPortalUidRef = useRef<string | null>(null);
  const attemptedClientLinkKeysRef = useRef<Set<string>>(new Set());
  const lastPortalClientJsonRef = useRef<string>('');
  const userProfileRef = useRef<UserProfile | null>(null);
  userProfileRef.current = userProfile;

  const setPortalClientIfChanged = useCallback((nextClient: Client | null) => {
    const serialized = nextClient ? JSON.stringify(nextClient) : '';
    if (serialized === lastPortalClientJsonRef.current) return;
    lastPortalClientJsonRef.current = serialized;
    setPortalClient(nextClient);
  }, []);

  const initialSnapshot = React.useMemo(() => loadRuleEngineSnapshotSync(), []);

  const [empresa, setEmpresa] = useState<EmpresaConfig>(initialSnapshot.empresa);
  const [siteContent, setSiteContent] = useState<SiteContent[]>(SEED_SITE_CONTENT);
  const [partnersPublic, setPartnersPublic] = useState<PartnerPublic[]>(
    initialSnapshot.source === 'nuvem' || initialSnapshot.source === 'cache_local'
      ? initialSnapshot.partnersPublic
      : [],
  );
  const [visaCategories, setVisaCategories] = useState<VisaCategory[]>(initialSnapshot.visaCategories);
  const [visaRequirements, setVisaRequirements] = useState<VisaRequirement[]>(initialSnapshot.visaRequirements);
  const [legalSources, setLegalSources] = useState<LegalSource[]>(initialSnapshot.legalSources);
  const [activeDiagnosticRules, setActiveDiagnosticRules] = useState<DiagnosticRuleVersion>(
    initialSnapshot.activeDiagnosticRules,
  );

  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false,
  );
  const [catalogSource, setCatalogSource] = useState<CatalogSyncSource>(initialSnapshot.source);
  const [lastRulesSyncAt, setLastRulesSyncAt] = useState<string | null>(initialSnapshot.savedAt || null);
  const [aiRuntimeMode, setAiRuntimeMode] = useState<'unknown' | 'cloud' | 'local_rules'>(
    () => getLocalAiRuntimeNotice().mode,
  );
  const [aiRuntimeReason, setAiRuntimeReason] = useState<string | null>(
    () => getLocalAiRuntimeNotice().reason || null,
  );
  const [pendingOfflineCounts, setPendingOfflineCounts] = useState(() => countPendingOfflineItems());
  const [syncingOffline, setSyncingOffline] = useState(false);
  const [lastSyncFeedback, setLastSyncFeedback] = useState<string | null>(null);

  const [diagnosticCache, setDiagnosticCache] = useState<DiagnosticLocalCache>(() => readDiagnosticCache());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === DIAGNOSTIC_CACHE_STORAGE_KEY) {
        setDiagnosticCache(readDiagnosticCache());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const saveDiagnosticDraft = useCallback(
    (input: SaveDiagnosticDraftInput): DiagnosticLocalCache => {
      const ttlDays = Math.max(1, empresa.diasExpiracaoLinkDiagnostico || 30);
      const next = writeDiagnosticDraft(input, undefined, Date.now(), ttlDays);
      setDiagnosticCache(next);
      return next;
    },
    [empresa.diasExpiracaoLinkDiagnostico],
  );

  const saveDiagnosticResultCache = useCallback(
    (input: SaveDiagnosticResultInput): DiagnosticLocalCache => {
      const ttlDays = Math.max(1, empresa.diasExpiracaoLinkDiagnostico || 30);
      const next = writeDiagnosticResult(input, undefined, Date.now(), ttlDays);
      setDiagnosticCache(next);
      return next;
    },
    [empresa.diasExpiracaoLinkDiagnostico],
  );

  const clearDiagnosticDraft = useCallback(() => {
    const next = clearDiagnosticDraftStorage();
    setDiagnosticCache(next);
  }, []);

  const clearDiagnosticCache = useCallback(() => {
    const next = clearDiagnosticCacheStorage();
    setDiagnosticCache(next);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.style.removeProperty('--color-primary');
      root.style.removeProperty('--color-accent');
      root.style.removeProperty('--color-bg');
      root.style.removeProperty('--color-surface');
      root.style.removeProperty('--color-text');
      root.style.removeProperty('--color-footer-bg');
    } else {
      const legacyPrimary = new Set(['#0B1F33', '#0b1f33', '#0F172A', '#0f172a']);
      const legacyBg = new Set(['#F7F5F0', '#f7f5f0', '#FAF9F6', '#faf9f6']);
      const legacyAccent = new Set(['#C8A236', '#c8a236', '#C9A227', '#c9a227']);
      const legacyFooter = new Set(['#081726', '#081726']);

      const resolvedPrimary =
        !empresa.corPrimaria || legacyPrimary.has(empresa.corPrimaria) ? '#090F1A' : empresa.corPrimaria;
      const resolvedAccent =
        !empresa.corDestaque || legacyAccent.has(empresa.corDestaque) ? '#10B981' : empresa.corDestaque;
      const resolvedBg =
        !empresa.corFundo || legacyBg.has(empresa.corFundo) ? '#F8FAFC' : empresa.corFundo;
      const resolvedFooter =
        !empresa.corRodapeBg || legacyFooter.has(empresa.corRodapeBg) ? '#060B14' : empresa.corRodapeBg;

      root.style.setProperty('--color-primary', resolvedPrimary);
      root.style.setProperty('--color-accent', resolvedAccent);
      root.style.setProperty('--color-bg', resolvedBg);
      root.style.setProperty('--color-surface', empresa.corSuperficie || '#FFFFFF');
      root.style.setProperty('--color-text', empresa.corTexto || '#090F1A');
      root.style.setProperty('--color-footer-bg', resolvedFooter);
    }

    const fontMap: Record<string, string> = {
      'DM Sans': "'DM Sans', system-ui, -apple-system, sans-serif",
      'Plus Jakarta Sans': "'DM Sans', system-ui, -apple-system, sans-serif",
      Manrope: "'Manrope', 'DM Sans', system-ui, sans-serif",
      'Public Sans': "'Public Sans', 'DM Sans', system-ui, sans-serif",
      Montserrat: "'Montserrat', 'DM Sans', system-ui, sans-serif",
      Merriweather: "'Merriweather', Georgia, serif",
      Inter: "'DM Sans', system-ui, sans-serif",
    };
    const displayMap: Record<string, string> = {
      'Bricolage Grotesque': "'Bricolage Grotesque', 'DM Sans', system-ui, sans-serif",
      'Playfair Display': "'Bricolage Grotesque', 'DM Sans', system-ui, sans-serif",
      'Plus Jakarta Sans': "'Bricolage Grotesque', 'DM Sans', system-ui, sans-serif",
      Outfit: "'Outfit', 'Bricolage Grotesque', system-ui, sans-serif",
      Manrope: "'Manrope', 'Bricolage Grotesque', system-ui, sans-serif",
      Montserrat: "'Montserrat', 'Bricolage Grotesque', system-ui, sans-serif",
    };
    root.style.setProperty('--font-main', fontMap[empresa.fontePrincipal] || fontMap['DM Sans']);
    root.style.setProperty(
      '--font-display',
      displayMap[empresa.fonteDisplay || 'Bricolage Grotesque'] || displayMap['Bricolage Grotesque'],
    );

    const raio = empresa.layoutConfig?.raioBordas || 'editorial';
    if (raio === 'sharp') {
      root.style.setProperty('--radius-card', '0.375rem');
      root.style.setProperty('--radius-button', '0.25rem');
    } else if (raio === 'arredondado') {
      root.style.setProperty('--radius-card', '1.5rem');
      root.style.setProperty('--radius-button', '9999px');
    } else {
      root.style.setProperty('--radius-card', '1rem');
      root.style.setProperty('--radius-button', '0.625rem');
    }

    if (empresa.faviconUrl) {
      let link = document.querySelector<HTMLLinkElement>("link[rel~='icon']");
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = empresa.faviconUrl;
    }
  }, [empresa, isDark]);

  const refreshPublicDataWithStatus = useCallback(async (): Promise<boolean> => {
    const bundle = await fetchRuleEngineBundleWithSync();
    setEmpresa(bundle.empresa);
    setSiteContent(bundle.siteContent);
    setPartnersPublic(bundle.partnersPublic);
    setVisaCategories(bundle.visaCategories);
    setVisaRequirements(bundle.visaRequirements);
    setLegalSources(bundle.legalSources);
    setActiveDiagnosticRules(bundle.activeDiagnosticRules);
    setCatalogSource(bundle.source);
    if (bundle.savedAt) {
      setLastRulesSyncAt(bundle.savedAt);
    }
    return bundle.fromCloud;
  }, []);

  const refreshPublicData = useCallback(async (): Promise<void> => {
    await refreshPublicDataWithStatus();
  }, [refreshPublicDataWithStatus]);

  useEffect(() => {
    void refreshPublicData();
    void Promise.all([hydrateRuleEngineLogsFromIdb(), hydratePendingDiagnosticsFromIdb()]).then(() => {
      setPendingOfflineCounts(countPendingOfflineItems());
    });
    const unsubOffline = subscribeOfflineEngineChanges(() => {
      const notice = getLocalAiRuntimeNotice();
      setAiRuntimeMode(notice.mode);
      setAiRuntimeReason(notice.reason || null);
      setPendingOfflineCounts(countPendingOfflineItems());
    });
    const unsubPartnersPublic =
      import.meta.env.DEV && isDevE2eActive()
        ? () => undefined
        : subscribePartnersPublicLive(
            (livePartners) => {
              setPartnersPublic(livePartners);
              updatePartnersInOfflineSnapshot(livePartners);
            },
            () => {
              // Fallback silencioso caso o cliente esteja offline
            },
          );
    return () => {
      unsubOffline();
      unsubPartnersPublic();
    };
  }, [refreshPublicData]);

  const forceSyncOfflineData = useCallback(async (): Promise<OfflineSyncResultSummary> => {
    setSyncingOffline(true);
    setLastSyncFeedback(null);
    const onlineNow = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
    setIsOnline(onlineNow);

    try {
      if (!onlineNow) {
        const counts = countPendingOfflineItems();
        const message =
          'Dispositivo ainda sem conexão de rede. Os dados locais continuam disponíveis para consulta.';
        setLastSyncFeedback(message);
        return {
          ok: false,
          syncedCatalog: false,
          syncedLeads: 0,
          syncedLogs: 0,
          remainingPending: counts.total,
          message,
        };
      }

      const syncedCatalog = await refreshPublicDataWithStatus();

      let syncedLeads = 0;
      const pendingDiags = listPendingOfflineDiagnostics();
      for (const item of pendingDiags) {
        try {
          await syncPendingOfflineDiagnosticToFirestore(item);
          removePendingOfflineDiagnostic(item.sessionToken);
          syncedLeads += 1;
        } catch {
          // mantém na fila local para próxima tentativa
        }
      }

      let syncedLogs = 0;
      if (auth.currentUser || (import.meta.env.DEV && isDevE2eActive())) {
        const pendingLogs = listRuleEngineDecisionLogs().filter((l) => l.syncStatus === 'pendente');
        for (const log of pendingLogs) {
          try {
            await syncRuleEngineDecisionLogToFirestore(log, userProfile?.role);
            markRuleEngineDecisionSynced(log.id);
            syncedLogs += 1;
          } catch {
            // mantém pendente localmente
          }
        }
      }

      const remaining = countPendingOfflineItems();
      setPendingOfflineCounts(remaining);

      const parts: string[] = [];
      parts.push(
        syncedCatalog
          ? 'Catálogo sincronizado com o Supabase'
          : 'Não foi possível alcançar o Supabase agora (mantida base local)',
      );
      if (syncedLeads > 0) parts.push(`${syncedLeads} diagnóstico(s) offline enviado(s)`);
      if (syncedLogs > 0) parts.push(`${syncedLogs} log(s) de decisão sincronizado(s)`);
      if (remaining.total > 0 && !auth.currentUser && remaining.pendingLogs > 0) {
        parts.push(`${remaining.pendingLogs} log(s) aguardam login da equipe para subir ao banco`);
      }

      const message = `${parts.join(' · ')}.`;
      setLastSyncFeedback(message);
      return {
        ok: syncedCatalog,
        syncedCatalog,
        syncedLeads,
        syncedLogs,
        remainingPending: remaining.total,
        message,
      };
    } finally {
      setSyncingOffline(false);
    }
  }, [refreshPublicDataWithStatus, userProfile]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnline = () => {
      setIsOnline(true);
      void forceSyncOfflineData();
    };
    const handleOffline = () => {
      setIsOnline(false);
      setLastSyncFeedback(null);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [forceSyncOfflineData]);

  const inFlightSyncRef = React.useRef<Map<string, Promise<UserProfile>>>(new Map());
  const authSyncSeqRef = React.useRef(0);

  const runUserDocumentSync = useCallback(async (authUser: AppAuthUser): Promise<UserProfile> => {
    const normalizedEmail = (authUser.email || '').trim().toLowerCase();

    let serverProfile: UserProfile | null = null;
    try {
      const token = await authUser.getIdToken();
      if (token) {
        const resp = await fetch('/api/auth/sync-profile', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
        });
        if (resp.ok) {
          const json = (await resp.json().catch(() => null)) as { profile?: UserProfile } | null;
          if (json?.profile?.uid) {
            serverProfile = json.profile;
          }
        }
      }
    } catch {
      // Fallback to direct Supabase RLS sync below
    }

    if (serverProfile) {
      if (serverProfile.role === 'admin' && serverProfile.status === 'ativo') {
        await runIdempotentSeedsIfAdmin('admin');
        await refreshPublicData();
      } else if (serverProfile.role === 'cliente') {
        serverProfile = await linkGoogleUserToClientOrLead(serverProfile, { force: true });
      }
      return serverProfile;
    }

    let isAdminEmail = isPrimaryAdminEmail(normalizedEmail);

    if (isAdminEmail) {
      clearAdminVerificationCache();
      const adminCheck = await verifyAndEnsureAdminAccess(authUser, { force: true });
      if (adminCheck.authorized && adminCheck.profile) {
        await runIdempotentSeedsIfAdmin('admin');
        await refreshPublicData();
        return adminCheck.profile;
      }
    }

    if (!isAdminEmail) {
      try {
        const token = await authUser.getIdToken();
        if (token) {
          const resp = await fetch('/api/auth/check-admin', {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}` },
          });
          const contentType = resp.headers.get('content-type') || '';
          if (resp.ok && contentType.includes('application/json')) {
            const json = (await resp.json()) as { isAdminEmail?: boolean };
            isAdminEmail = Boolean(json.isAdminEmail);
          }
        }
      } catch {
        // ignore if offline
      }
    }

    const existingData = await sbGetDoc<UserProfile>('users', authUser.uid).catch(() => null);
    const now = new Date().toISOString();

    const resolved = resolveUserProfileFromFirestoreData({
      uid: authUser.uid,
      email: normalizedEmail,
      displayName: authUser.displayName,
      photoURL: authUser.photoURL,
      isAdminEmail,
      existingData,
      nowIso: now,
    });

    let profile = resolved.profile;
    if (resolved.needsCreate || resolved.needsAdminRepair) {
      await sbUpsertDoc(
        'users',
        authUser.uid,
        sanitizeFirestoreData(profile) as unknown as Record<string, unknown>,
        { merge: !resolved.needsCreate },
      );
    }

    if (profile.role === 'admin' && profile.status === 'ativo') {
      await runIdempotentSeedsIfAdmin('admin');
      await refreshPublicData();
    } else if (profile.role === 'cliente') {
      profile = await linkGoogleUserToClientOrLead(profile, { force: true });
    }
    return profile;
  }, [refreshPublicData]);

  const syncUserDocument = useCallback(
    (authUser: AppAuthUser): Promise<UserProfile> => {
      const existingPromise = inFlightSyncRef.current.get(authUser.uid);
      if (existingPromise) return existingPromise;
      const promise = runUserDocumentSync(authUser).finally(() => {
        inFlightSyncRef.current.delete(authUser.uid);
      });
      inFlightSyncRef.current.set(authUser.uid, promise);
      return promise;
    },
    [runUserDocumentSync],
  );

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const runClientPortalSync = useCallback(
    async (profileInput: UserProfile | null): Promise<PortalAccessResolution | null> => {
      const seq = ++portalSyncSeqRef.current;
      if (!profileInput || profileInput.role !== 'cliente') {
        lastSyncedPortalUidRef.current = null;
        setPortalClientIfChanged(null);
        setPortalLeads([]);
        setPortalLinkAttemptExhausted(false);
        setPortalAccessLoading(false);
        return null;
      }

      setPortalAccessLoading(true);
      try {
        let effectiveProfile = profileInput;
        const [matchedClient, leads] = await Promise.all([
          fetchSignedInClientRecord(effectiveProfile.uid, effectiveProfile.email, effectiveProfile.clientId),
          fetchSignedInUserDiagnosticLeads(effectiveProfile.email),
        ]);

        const autoLinkCheck = shouldAttemptClientAutoLink({
          userProfile: effectiveProfile,
          client: matchedClient,
          attemptedKeys: attemptedClientLinkKeysRef.current,
        });

        let exhausted = false;
        if (autoLinkCheck.shouldAttempt && matchedClient && autoLinkCheck.key) {
          attemptedClientLinkKeysRef.current.add(autoLinkCheck.key);
          const linked = await linkGoogleUserToClientOrLead(effectiveProfile, {
            force: true,
            knownClient: matchedClient,
          });
          effectiveProfile = linked;
          if (seq === portalSyncSeqRef.current) {
            setUserProfile(linked);
          }
          if (linked.clientId !== matchedClient.id) {
            exhausted = true;
          }
        } else if (
          matchedClient &&
          matchedClient.portalLiberado === true &&
          !matchedClient.arquivado &&
          effectiveProfile.clientId !== matchedClient.id
        ) {
          const key = buildClientLinkAttemptKey({
            uid: effectiveProfile.uid,
            clientId: matchedClient.id,
            portalLiberado: true,
          });
          exhausted = attemptedClientLinkKeysRef.current.has(key);
        }

        if (seq !== portalSyncSeqRef.current) {
          return null;
        }

        lastSyncedPortalUidRef.current = effectiveProfile.uid;
        setPortalLinkAttemptExhausted(exhausted);
        setPortalClientIfChanged(matchedClient);
        setPortalLeads(leads);
        return resolveClientPortalAccess({
          userProfile: effectiveProfile,
          client: matchedClient,
          leads,
        });
      } catch (err) {
        console.warn(
          '[Portal] Falha ao sincronizar estado do portal do cliente:',
          err instanceof Error ? err.message : String(err),
        );
        return null;
      } finally {
        if (seq === portalSyncSeqRef.current) {
          setPortalAccessLoading(false);
        }
      }
    },
    [setPortalClientIfChanged],
  );

  const syncClientPortalState = useCallback(
    (profileInput: UserProfile | null): Promise<PortalAccessResolution | null> => {
      if (!profileInput || profileInput.role !== 'cliente') {
        return runClientPortalSync(profileInput);
      }
      const existingPromise = inFlightPortalSyncRef.current.get(profileInput.uid);
      if (existingPromise) return existingPromise;
      const promise = runClientPortalSync(profileInput).finally(() => {
        inFlightPortalSyncRef.current.delete(profileInput.uid);
      });
      inFlightPortalSyncRef.current.set(profileInput.uid, promise);
      return promise;
    },
    [runClientPortalSync],
  );

  const refreshUserProfile = useCallback(async () => {
    if (!auth.currentUser) {
      lastSyncedPortalUidRef.current = null;
      attemptedClientLinkKeysRef.current.clear();
      setUserProfile(null);
      setPortalClientIfChanged(null);
      setPortalLeads([]);
      setPortalLinkAttemptExhausted(false);
      setPortalAccessLoading(false);
      return;
    }
    try {
      attemptedClientLinkKeysRef.current.clear();
      setPortalLinkAttemptExhausted(false);
      const p = await syncUserDocument(auth.currentUser);
      setUserProfile(p);
      if (p.role === 'cliente') {
        await syncClientPortalState(p);
      }
    } catch (err) {
      reportAppError(err, { source: 'auth-profile-refresh', path: `users/${auth.currentUser.uid}` });
    }
  }, [syncUserDocument, syncClientPortalState, setPortalClientIfChanged]);

  const refreshClientPortalAccess = useCallback(async (): Promise<PortalAccessResolution | null> => {
    attemptedClientLinkKeysRef.current.clear();
    setPortalLinkAttemptExhausted(false);
    if (auth.currentUser) {
      try {
        const freshProfile = await syncUserDocument(auth.currentUser);
        setUserProfile(freshProfile);
        return await syncClientPortalState(freshProfile);
      } catch (err) {
        reportAppError(err, { source: 'portal-access-manual-refresh', path: `users/${auth.currentUser.uid}` });
      }
    }
    return syncClientPortalState(userProfileRef.current);
  }, [syncUserDocument, syncClientPortalState]);

  const activeAuthUid = userProfile?.uid || null;
  const activeClientUid = userProfile?.role === 'cliente' ? userProfile.uid : null;
  const activeClientId = userProfile?.role === 'cliente' ? portalClient?.id || userProfile.clientId || null : null;

  useEffect(() => {
    if (!activeAuthUid) return;
    if (import.meta.env.DEV && isDevE2eActive()) return;

    const unsubUser = sbSubscribeDoc<UserProfile>(
      'users',
      activeAuthUid,
      (data) => {
        if (!data) return;
        const current = userProfileRef.current;
        if (!current || current.uid !== activeAuthUid) return;
        if (!hasAuthPermissionDelta(current, data)) return;

        const nextRole: UserRole =
          data.role === 'admin' ||
          data.role === 'consultor' ||
          data.role === 'assistente' ||
          data.role === 'cliente'
            ? data.role
            : current.role;
        const nextStatus: UserProfile['status'] =
          data.status === 'ativo' || data.status === 'pendente' || data.status === 'inativo'
            ? data.status
            : current.status;
        const nextClientId =
          typeof data.clientId === 'string' ? data.clientId : current.clientId;

        const updated: UserProfile = {
          ...current,
          ...data,
          uid: activeAuthUid,
          role: nextRole,
          status: nextStatus,
          clientId: nextClientId,
        };

        void auth.currentUser?.getIdToken(true).catch(() => undefined);
        if (isStaffRole(nextRole) || isStaffRole(current.role)) {
          clearAdminVerificationCache();
        }
        setUserProfile(updated);
        if (nextRole === 'cliente') {
          void syncClientPortalState(updated);
        } else {
          lastSyncedPortalUidRef.current = null;
          setPortalClientIfChanged(null);
          setPortalLeads([]);
          setPortalLinkAttemptExhausted(false);
          setPortalAccessLoading(false);
        }
      },
      (err) => {
        console.warn(
          `[Auth] Listener de permissões user_profiles/${activeAuthUid}:`,
          err instanceof Error ? err.message : String(err),
        );
      },
    );

    return () => unsubUser();
  }, [activeAuthUid, syncClientPortalState, setPortalClientIfChanged]);

  useEffect(() => {
    if (!activeClientUid || !userProfileRef.current) {
      lastSyncedPortalUidRef.current = null;
      setPortalClientIfChanged(null);
      setPortalLeads([]);
      setPortalLinkAttemptExhausted(false);
      setPortalAccessLoading(false);
      return;
    }

    if (lastSyncedPortalUidRef.current === activeClientUid) {
      return;
    }

    void syncClientPortalState(userProfileRef.current);
  }, [activeClientUid, syncClientPortalState, setPortalClientIfChanged]);

  useEffect(() => {
    if (!activeClientUid || !activeClientId) return;
    if (import.meta.env.DEV && isDevE2eActive()) return;

    const unsubClient = sbSubscribeDoc<Client>(
      'clients',
      activeClientId,
      (nextClient) => {
        if (!nextClient) return;
        const current = userProfileRef.current;

        const autoLinkCheck = shouldAttemptClientAutoLink({
          userProfile: current,
          client: nextClient,
          attemptedKeys: attemptedClientLinkKeysRef.current,
        });

        if (autoLinkCheck.shouldAttempt && current && autoLinkCheck.key) {
          attemptedClientLinkKeysRef.current.add(autoLinkCheck.key);
          setPortalAccessLoading(true);
          void linkGoogleUserToClientOrLead(current, {
            force: true,
            knownClient: nextClient,
          })
            .then((linked) => {
              setUserProfile(linked);
              setPortalClientIfChanged(nextClient);
              setPortalLinkAttemptExhausted(linked.clientId !== nextClient.id);
            })
            .finally(() => {
              setPortalAccessLoading(false);
            });
          return;
        }

        setPortalClientIfChanged(nextClient);
      },
      () => {
        // Fallback silencioso
      },
    );

    return () => unsubClient();
  }, [activeClientUid, activeClientId, setPortalClientIfChanged]);

  const portalAccess = useMemo<PortalAccessResolution | null>(() => {
    if (!userProfile || userProfile.role !== 'cliente') return null;
    return resolveClientPortalAccess({
      userProfile,
      client: portalClient,
      leads: portalLeads,
    });
  }, [userProfile, portalClient, portalLeads]);

  const portalStage = useMemo<PortalLifecycleStage>(() => {
    return resolveSafePortalStage({
      authLoading,
      portalAccessLoading,
      userProfile,
      portalAccessKind: portalAccess?.kind ?? null,
      portalAccessClientId: portalAccess?.kind === 'active_paid' ? portalAccess.client.id : null,
      linkAttemptExhausted: portalLinkAttemptExhausted,
    });
  }, [authLoading, portalAccessLoading, userProfile, portalAccess, portalLinkAttemptExhausted]);

  useEffect(() => {
    if (import.meta.env.DEV && isDevE2eActive()) {
      const devProfile = getDevE2eAuthProfile();
      setFirebaseUser(createDevE2eFirebaseUser());
      setUserProfile(devProfile);
      setAuthError(null);
      setAuthLoading(false);
      if (devProfile?.role === 'cliente') {
        void syncClientPortalState(devProfile);
      }
      return subscribeDevE2eChanges(() => {
        void refreshPublicData();
      });
    }

    const unsub = onSupabaseAuthStateChanged(async (user) => {
      const seq = ++authSyncSeqRef.current;
      setFirebaseUser(user);
      if (!user) {
        clearAdminVerificationCache();
        portalSyncSeqRef.current += 1;
        lastSyncedPortalUidRef.current = null;
        attemptedClientLinkKeysRef.current.clear();
        setUserProfile(null);
        setPortalClientIfChanged(null);
        setPortalLeads([]);
        setPortalLinkAttemptExhausted(false);
        setPortalAccessLoading(false);
        setAuthLoading(false);
        return;
      }
      setAuthLoading(true);
      try {
        const p = await syncUserDocument(user);
        if (seq !== authSyncSeqRef.current) return;
        setUserProfile(p);
        if (p.role === 'cliente') {
          await syncClientPortalState(p);
        }
        if (seq === authSyncSeqRef.current) {
          setAuthError(null);
        }
      } catch (err) {
        if (seq !== authSyncSeqRef.current) return;
        const msg = mapSupabaseAuthErrorPT(err);
        setAuthError(msg);
        reportAppError(err, { source: 'auth-state-sync', path: `users/${user.uid}` });
      } finally {
        if (seq === authSyncSeqRef.current) {
          setAuthLoading(false);
        }
      }
    });
    return () => unsub();
  }, [syncUserDocument, syncClientPortalState, refreshPublicData, setPortalClientIfChanged]);

  const loginWithGoogle = useCallback(async (): Promise<UserProfile | null> => {
    setAuthError(null);
    if (import.meta.env.DEV && isDevE2eActive()) {
      const profile = getDevE2eAuthProfile();
      setFirebaseUser(createDevE2eFirebaseUser());
      setUserProfile(profile);
      return profile;
    }
    try {
      await signInWithGoogleSupabase();
      return null;
    } catch (err) {
      setAuthLoading(false);
      const msg = mapSupabaseAuthErrorPT(err);
      setAuthError(msg);
      reportAppError(err, { source: 'auth-google-login' });
      return null;
    }
  }, []);

  const loginWithEmail = useCallback(
    async (email: string, password: string): Promise<UserProfile | null> => {
      setAuthError(null);
      if (import.meta.env.DEV && isDevE2eActive()) {
        const profile = getDevE2eAuthProfile();
        setFirebaseUser(createDevE2eFirebaseUser());
        setUserProfile(profile);
        return profile;
      }
      try {
        setAuthLoading(true);
        const user = await signInWithEmailSupabase(email, password);
        if (!user) {
          setAuthLoading(false);
          return null;
        }
        const seq = ++authSyncSeqRef.current;
        attemptedClientLinkKeysRef.current.clear();
        setPortalLinkAttemptExhausted(false);
        setFirebaseUser(user);
        const profile = await syncUserDocument(user);
        if (seq === authSyncSeqRef.current) {
          setUserProfile(profile);
        }
        if (profile.role === 'cliente') {
          await syncClientPortalState(profile);
        }
        if (seq === authSyncSeqRef.current) {
          setAuthLoading(false);
        }
        return profile;
      } catch (err) {
        setAuthLoading(false);
        const msg = mapSupabaseAuthErrorPT(err);
        setAuthError(msg);
        reportAppError(err, { source: 'auth-email-login' });
        return null;
      }
    },
    [syncUserDocument, syncClientPortalState],
  );

  const signUpWithEmail = useCallback(
    async (
      email: string,
      password: string,
      fullName?: string,
    ): Promise<{ profile: UserProfile | null; requiresEmailConfirmation: boolean }> => {
      setAuthError(null);
      try {
        setAuthLoading(true);
        const result = await signUpWithEmailSupabase({ email, password, nome: fullName });
        if (result.user && !result.needsEmailConfirmation) {
          const seq = ++authSyncSeqRef.current;
          setFirebaseUser(result.user);
          const profile = await syncUserDocument(result.user);
          if (seq === authSyncSeqRef.current) {
            setUserProfile(profile);
          }
          if (profile.role === 'cliente') {
            await syncClientPortalState(profile);
          }
          if (seq === authSyncSeqRef.current) {
            setAuthLoading(false);
          }
          return { profile, requiresEmailConfirmation: false };
        }
        setAuthLoading(false);
        return { profile: null, requiresEmailConfirmation: true };
      } catch (err) {
        setAuthLoading(false);
        const msg = mapSupabaseAuthErrorPT(err);
        setAuthError(msg);
        reportAppError(err, { source: 'auth-email-signup' });
        return { profile: null, requiresEmailConfirmation: false };
      }
    },
    [syncUserDocument, syncClientPortalState],
  );

  const resetPasswordWithEmail = useCallback(async (email: string): Promise<boolean> => {
    setAuthError(null);
    try {
      await resetPasswordWithEmailSupabase(email);
      return true;
    } catch (err) {
      const msg = mapSupabaseAuthErrorPT(err);
      setAuthError(msg);
      return false;
    }
  }, []);

  const logout = useCallback(async () => {
    if (import.meta.env.DEV && isDevE2eActive()) {
      try {
        window.sessionStorage.removeItem('__DM_E2E_SESSION__');
      } catch {
        // ignore
      }
      clearAdminVerificationCache();
      portalSyncSeqRef.current += 1;
      lastSyncedPortalUidRef.current = null;
      attemptedClientLinkKeysRef.current.clear();
      setPortalClientIfChanged(null);
      setPortalLeads([]);
      setPortalLinkAttemptExhausted(false);
      setPortalAccessLoading(false);
      setUserProfile(null);
      setFirebaseUser(null);
      return;
    }
    try {
      await signOutSupabase();
    } catch (err) {
      reportAppError(err, { source: 'auth-logout' });
    } finally {
      clearAdminVerificationCache();
      portalSyncSeqRef.current += 1;
      lastSyncedPortalUidRef.current = null;
      attemptedClientLinkKeysRef.current.clear();
      setPortalClientIfChanged(null);
      setPortalLeads([]);
      setPortalLinkAttemptExhausted(false);
      setPortalAccessLoading(false);
      setUserProfile(null);
      setFirebaseUser(null);
    }
  }, [setPortalClientIfChanged]);

  return (
    <AppContext.Provider
      value={{
        firebaseUser,
        userProfile,
        authLoading,
        authError,
        isSupabaseReady,
        portalClient,
        portalLeads,
        portalAccess,
        portalStage,
        portalAccessLoading,
        empresa,
        siteContent,
        partnersPublic,
        visaCategories,
        visaRequirements,
        legalSources,
        activeDiagnosticRules,
        isOnline,
        catalogSource,
        lastRulesSyncAt,
        aiRuntimeMode,
        aiRuntimeReason,
        pendingOfflineCounts,
        syncingOffline,
        lastSyncFeedback,
        loginWithGoogle,
        loginWithEmail,
        signUpWithEmail,
        resetPasswordWithEmail,
        logout,
        clearAuthError,
        refreshPublicData,
        refreshUserProfile,
        refreshClientPortalAccess,
        forceSyncOfflineData,
        diagnosticCache,
        hasDiagnosticDraft: Boolean(diagnosticCache.draft),
        hasCachedDiagnosticResult: Boolean(diagnosticCache.lastResult),
        saveDiagnosticDraft,
        saveDiagnosticResultCache,
        clearDiagnosticDraft,
        clearDiagnosticCache,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp deve ser usado dentro de AppProvider');
  return ctx;
}
