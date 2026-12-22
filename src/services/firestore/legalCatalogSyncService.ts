import { collection, doc, limit, query, setDoc } from "firebase/firestore";
import { db } from "../../firebase";
import {
  DEFAULT_EMPRESA_CONFIG,
  SEED_LEGAL_SOURCES,
  SEED_VISA_CATEGORIES,
  SEED_VISA_REQUIREMENTS,
} from "../../data/seeds";
import type { EmpresaConfig, LegalSource, UserRole, VisaCategory, VisaRequirement } from "../../types/domain";
import { registrarAuditoria } from "../../utils/audit";
import { safeGetDoc, safeGetDocs } from "../../utils/firestoreQuotaGuard";
import { validateEmpresaConfigPayload } from "../../utils/firestoreUtils";
import { buildOfficialLegalCatalogDiff } from "../../utils/legalSync";
import type { RuleEngineDecisionLog } from "../../utils/offlineRuleEngineStore";
import { stripUndefined } from "./core";

export async function syncOfficialLegalCatalog(
  role: UserRole,
): Promise<{ updatedSources: number; updatedVisas: number; updatedRequirements: number }> {
  if (role !== 'admin' && role !== 'consultor') {
    throw new Error('Somente administradores ou consultores podem sincronizar a Base Legal oficial.');
  }

  const [legSnap, visaSnap, reqSnap] = await Promise.all([
    safeGetDocs(query(collection(db, 'legalSources'), limit(150))),
    safeGetDocs(query(collection(db, 'visaCategories'), limit(100))),
    safeGetDocs(query(collection(db, 'visaRequirements'), limit(300))),
  ]);

  const currentSources = legSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LegalSource, 'id'>) }));
  const currentVisas = visaSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VisaCategory, 'id'>) }));
  const currentRequirements = reqSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VisaRequirement, 'id'>) }));

  const { sourcesToUpsert, visasToUpsert, requirementsToUpsert } = buildOfficialLegalCatalogDiff(
    currentSources,
    currentVisas,
    SEED_LEGAL_SOURCES,
    SEED_VISA_CATEGORIES,
    currentRequirements,
    SEED_VISA_REQUIREMENTS,
  );

  const nowIso = new Date().toISOString();
  const todayIso = nowIso.slice(0, 10);

  await Promise.all([
    ...sourcesToUpsert.map((src) =>
      setDoc(doc(db, 'legalSources', src.id), stripUndefined({ ...src, updatedAt: nowIso }), { merge: true }),
    ),
    ...visasToUpsert.map((visa) =>
      setDoc(doc(db, 'visaCategories', visa.id), stripUndefined({ ...visa, updatedAt: nowIso }), { merge: true }),
    ),
    ...requirementsToUpsert.map((req) =>
      setDoc(doc(db, 'visaRequirements', req.id), stripUndefined({ ...req, updatedAt: nowIso }), { merge: true }),
    ),
  ]);

  if (
    role === 'admin' &&
    (sourcesToUpsert.length > 0 || visasToUpsert.length > 0 || requirementsToUpsert.length > 0)
  ) {
    try {
      const cfgRef = doc(db, 'config', 'empresa');
      const cfgSnap = await safeGetDoc(cfgRef);
      const currentCfg = cfgSnap.exists() ? (cfgSnap.data() as Partial<EmpresaConfig>) : DEFAULT_EMPRESA_CONFIG;
      await setDoc(
        cfgRef,
        validateEmpresaConfigPayload({
          ...currentCfg,
          ultimaRevisaoNormativa: todayIso,
        }),
      );
    } catch {
      // non-blocking metadata timestamp update
    }
  }

  await registrarAuditoria(
    'Sincronizar Base Legal Oficial SERMIG/BCN',
    'legalSources',
    'catalogo_sermig',
    'sincronizar_base_legal',
    {
      totalNormas: currentSources.length,
      totalVistos: currentVisas.length,
      totalRequisitos: currentRequirements.length,
    },
    {
      updatedSources: sourcesToUpsert.length,
      updatedVisas: visasToUpsert.length,
      updatedRequirements: requirementsToUpsert.length,
    },
    role,
  );

  return {
    updatedSources: sourcesToUpsert.length,
    updatedVisas: visasToUpsert.length,
    updatedRequirements: requirementsToUpsert.length,
  };
}

export async function syncRuleEngineDecisionLogToFirestore(
  log: RuleEngineDecisionLog,
  role?: UserRole,
): Promise<void> {
  await registrarAuditoria(
    'Decisão Motor de Regras',
    'diagnosticSessions',
    log.sessionToken || log.id,
    'motor_regras_offline',
    undefined,
    {
      mode: log.mode,
      origin: log.origin,
      ruleVersion: log.ruleVersion,
      subcategoriaRecomendada: log.subcategoriaRecomendada,
      notaViabilidade: log.notaViabilidade,
      confianca: log.confianca,
    },
    role || 'cliente',
  );
}
