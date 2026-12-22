import { collection, doc, limit, query, setDoc, where } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import {
  DEFAULT_DIAGNOSTIC_RULE_VERSION,
  DEFAULT_EMPRESA_CONFIG,
  SEED_LEGAL_SOURCES,
  SEED_PARTNERS,
  SEED_SITE_CONTENT,
  SEED_VISA_CATEGORIES,
  SEED_VISA_REQUIREMENTS,
} from '../../data/seeds';
import type {
  DiagnosticRuleVersion,
  EmpresaConfig,
  LegalSource,
  PartnerPublic,
  SiteContent,
  UserRole,
  VisaCategory,
  VisaRequirement,
} from '../../types/domain';
import { registrarAuditoria } from '../../utils/audit';
import { isDevE2eActive } from '../../utils/devE2eBridge';
import { isQuotaExceededError, safeGetDoc, safeGetDocs } from '../../utils/firestoreQuotaGuard';
import { sanitizeFirestoreData } from '../../utils/firestoreUtils';
import { mergeWithOfficialSeedCatalog } from '../../utils/legalSync';
import { loadRuleEngineSnapshotSync } from '../../utils/offlineRuleEngineStore';
import { resolvePublicPartnersFromCloud } from '../../utils/partnerCatalogSync';
import { executeValidatedAdminWrite } from '../adminSecurityService';
import { isEffectiveAdmin } from './core';
import { normalizeEmpresaConfig, normalizeSiteContentAssets } from './catalogNormalization';

export async function fetchEmpresaConfig(): Promise<EmpresaConfig> {
  try {
    const snap = await safeGetDoc(doc(db, 'config', 'empresa'));
    if (snap.exists()) {
      return normalizeEmpresaConfig(snap.data() as Partial<EmpresaConfig>);
    }
    return DEFAULT_EMPRESA_CONFIG;
  } catch {
    return DEFAULT_EMPRESA_CONFIG;
  }
}

export async function fetchSiteContentPublic(): Promise<SiteContent[]> {
  try {
    const q = query(collection(db, 'siteContent'), where('ativo', '==', true), limit(60));
    const snap = await safeGetDocs(q);
    if (snap.empty) return SEED_SITE_CONTENT;
    const rows = normalizeSiteContentAssets(
      snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SiteContent, 'id'>) })),
    );
    return rows.sort((a, b) => a.ordem - b.ordem);
  } catch {
    return SEED_SITE_CONTENT;
  }
}

export async function fetchAllSiteContentStaff(): Promise<SiteContent[]> {
  if (import.meta.env.DEV && isDevE2eActive()) {
    return SEED_SITE_CONTENT;
  }
  try {
    const snap = await safeGetDocs(query(collection(db, 'siteContent'), limit(80)));
    if (snap.empty) return SEED_SITE_CONTENT;
    const rows = normalizeSiteContentAssets(
      snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SiteContent, 'id'>) })),
    );
    return rows.sort((a, b) => a.ordem - b.ordem);
  } catch (err) {
    if (isQuotaExceededError(err)) {
      const cached = loadRuleEngineSnapshotSync();
      if (cached.siteContent.length > 0) return cached.siteContent;
      return SEED_SITE_CONTENT;
    }
    handleFirestoreError(err, OperationType.LIST, 'siteContent');
  }
}

export async function fetchPartnersPublic(): Promise<PartnerPublic[]> {
  try {
    const q = query(
      collection(db, 'partnersPublic'),
      where('recomendadoAosClientes', '==', true),
      where('statusHomologacao', '==', 'Ativo/Indicado'),
      limit(120),
    );
    const snap = await safeGetDocs(q);
    const firestorePartners = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<PartnerPublic, 'id'>),
    }));
    // Confia integralmente no estado da nuvem (inclusive se vazio):
    // nunca ressuscita parceiros excluídos ou desativados no painel administrativo.
    return resolvePublicPartnersFromCloud({
      firestorePartners,
      cloudSucceeded: true,
    });
  } catch {
    const cached = loadRuleEngineSnapshotSync();
    return resolvePublicPartnersFromCloud({
      firestorePartners: [],
      cloudSucceeded: false,
      cachedPartners: cached.source === 'nuvem' || cached.source === 'cache_local' ? cached.partnersPublic : null,
      fallbackSeeds: SEED_PARTNERS.filter((p) => p.full.recomendadoAosClientes).map((p) => p.pub),
    });
  }
}

export async function fetchVisaCatalogPublic(): Promise<{
  categories: VisaCategory[];
  requirements: VisaRequirement[];
  legalSources: LegalSource[];
}> {
  try {
    const [catSnap, reqSnap, legSnap] = await Promise.all([
      safeGetDocs(query(collection(db, 'visaCategories'), where('ativo', '==', true), limit(100))),
      safeGetDocs(query(collection(db, 'visaRequirements'), where('peso', '>=', 1), limit(300))),
      safeGetDocs(
        query(
          collection(db, 'legalSources'),
          where('statusVigencia', 'in', ['Vigente', 'Alterada', 'Revogada', 'A verificar']),
          limit(150),
        ),
      ),
    ]);
    const rawCategories = catSnap.empty
      ? SEED_VISA_CATEGORIES
      : catSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VisaCategory, 'id'>) }));
    const rawRequirements = reqSnap.empty
      ? SEED_VISA_REQUIREMENTS
      : reqSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VisaRequirement, 'id'>) }));
    const rawLegalSources = legSnap.empty
      ? SEED_LEGAL_SOURCES
      : legSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LegalSource, 'id'>) }));

    // Mesclar novos itens oficiais do seed (PDI, SII, Art. 40, requisitos) sem sobrescrever customizações da equipe
    const merged = mergeWithOfficialSeedCatalog(
      rawLegalSources,
      rawCategories,
      rawRequirements,
      SEED_LEGAL_SOURCES,
      SEED_VISA_CATEGORIES,
      SEED_VISA_REQUIREMENTS,
    );

    // Auto-reparar código 15 (Reciprocidade Internacional/Mercosul) sempre como Verificado
    const mercosulSeed = SEED_VISA_CATEGORIES.find((v) => v.codigo === '15')!;
    const repairedCategories = merged.categories.map((c) => (c.codigo === '15' ? { ...c, ...mercosulSeed, id: c.id } : c));
    return { categories: repairedCategories, requirements: merged.requirements, legalSources: merged.legalSources };
  } catch {
    return {
      categories: SEED_VISA_CATEGORIES,
      requirements: SEED_VISA_REQUIREMENTS,
      legalSources: SEED_LEGAL_SOURCES,
    };
  }
}

export async function fetchActiveDiagnosticRules(): Promise<DiagnosticRuleVersion> {
  try {
    const q = query(collection(db, 'diagnosticRuleVersions'), where('ativa', '==', true), limit(10));
    const snap = await safeGetDocs(q);
    if (snap.empty) return DEFAULT_DIAGNOSTIC_RULE_VERSION;
    const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DiagnosticRuleVersion, 'id'>) }));
    rows.sort((a, b) => (b.dataPublicacao || '').localeCompare(a.dataPublicacao || ''));
    return rows[0] || DEFAULT_DIAGNOSTIC_RULE_VERSION;
  } catch {
    return DEFAULT_DIAGNOSTIC_RULE_VERSION;
  }
}

export async function fetchAllDiagnosticRuleVersions(): Promise<DiagnosticRuleVersion[]> {
  try {
    const snap = await safeGetDocs(query(collection(db, 'diagnosticRuleVersions'), limit(30)));
    if (snap.empty) return [DEFAULT_DIAGNOSTIC_RULE_VERSION];
    const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DiagnosticRuleVersion, 'id'>) }));
    return rows.sort((a, b) => (b.createdAt || b.dataPublicacao || '').localeCompare(a.createdAt || a.dataPublicacao || ''));
  } catch {
    return [DEFAULT_DIAGNOSTIC_RULE_VERSION];
  }
}

export async function publishDiagnosticRuleVersion(
  nextVersion: DiagnosticRuleVersion,
  previousActiveVersion: DiagnosticRuleVersion | null,
  role: UserRole,
): Promise<void> {
  if (!isEffectiveAdmin(role)) throw new Error('Somente administradores podem publicar versões de regras.');
  const now = new Date().toISOString();
  const payload: DiagnosticRuleVersion = sanitizeFirestoreData({
    ...nextVersion,
    ativa: true,
    createdAt: nextVersion.createdAt || now,
  });
  await executeValidatedAdminWrite(`diagnosticRuleVersions/${nextVersion.id}`, OperationType.WRITE, async () => {
    const existingVersions = await fetchAllDiagnosticRuleVersions().catch(() => []);
    await Promise.all(
      existingVersions
        .filter((v) => v.ativa && v.id !== nextVersion.id)
        .map((v) =>
          setDoc(doc(db, 'diagnosticRuleVersions', v.id), sanitizeFirestoreData({ ...v, ativa: false }), { merge: true }),
        ),
    );
    await setDoc(doc(db, 'diagnosticRuleVersions', nextVersion.id), payload);
  });
  await registrarAuditoria(
    'Publicar Versão Regras',
    'diagnosticRuleVersions',
    nextVersion.id,
    'versao_regras',
    previousActiveVersion ? { versao: previousActiveVersion.versao, regrasCount: previousActiveVersion.regras.length } : null,
    { versao: payload.versao, resumoMudanca: payload.resumoMudanca, publicadoPor: payload.publicadoPor },
    'admin',
  );
}
