import { collection, deleteDoc, doc, limit, query, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import {
  hasCompletedSeedVersion,
  isQuotaCooldownActive,
  isQuotaExceededError,
  markCompletedSeedVersion,
  markQuotaExceeded,
  safeGetDoc,
  safeGetDocs,
  SEED_SCHEMA_VERSION,
} from '../../utils/firestoreQuotaGuard';
import { BRAND_ASSETS, isLegacyOrBrokenBrandUrl } from '../../constants/brandAssets';
import {
  DEFAULT_CONTRATO_TEMPLATE,
  DEFAULT_DIAGNOSTIC_RULE_VERSION,
  DEFAULT_EMPRESA_CONFIG,
  SEED_DOCUMENT_TEMPLATES,
  SEED_LEGAL_SOURCES,
  SEED_MESSAGE_TEMPLATES,
  SEED_PARTNERS,
  SEED_SITE_CONTENT,
  SEED_VISA_CATEGORIES,
  SEED_VISA_REQUIREMENTS,
} from '../../data/seeds';
import type {
  DocumentTemplate,
  EmpresaConfig,
  Partner,
  SiteContent,
  UserRole,
  VisaCategory,
} from '../../types/domain';
import { validateEmpresaConfigPayload } from '../../utils/firestoreUtils';
import { removePartnerFromOfflineSnapshot } from '../../utils/offlineRuleEngineStore';
import {
  findOrphanOrHiddenPublicPartnerIds,
  shouldSeedInitialPartners,
} from '../../utils/partnerCatalogSync';
import { isEffectiveAdmin } from './core';
import {
  CURRENT_ENDERECO_CIDADE,
  CURRENT_EXPERIENCIA_TEXT,
  CURRENT_EXPERIENCIA_TITULO,
  CURRENT_FORMACAO_TEXT,
  CURRENT_FORMACAO_TITULO,
  CURRENT_TERMO_LGPD_LINE,
  getUpgradedDocumentTemplate,
  isLegacyDefaultContractText,
  LEGACY_DIRETOR_CARGOS,
  LEGACY_DIRETOR_NOMES,
  LEGACY_ENDERECO_CIDADES,
  LEGACY_EXPERIENCIA_VALUES,
  LEGACY_FORMACAO_VALUES,
  LEGACY_IMAGE_REPLACEMENTS,
  LEGACY_RAZAO_SOCIAIS,
  LEGACY_RESPONSAVEIS_TECNICOS,
  LEGACY_TERMO_LGPD_LINES,
  normalizeSiteContentAssets,
} from './catalogNormalization';

// =============================================================================
// Idempotent Admin Seed & Auto-repair Cód. 15 (Sentinel-Gated — Zero Repeat Scans)
// =============================================================================
export async function runIdempotentSeedsIfAdmin(
  role: UserRole,
  options?: { force?: boolean },
): Promise<boolean> {
  if (!isEffectiveAdmin(role)) return false;
  if (isQuotaCooldownActive()) return false;
  if (!options?.force && hasCompletedSeedVersion(SEED_SCHEMA_VERSION)) {
    return false;
  }

  let wroteAny = false;
  try {
    const cfgRef = doc(db, 'config', 'empresa');
    const cfgSnap = await safeGetDoc(cfgRef);
    const configAlreadyExisted = cfgSnap.exists();
    const existingData = configAlreadyExisted ? (cfgSnap.data() as Partial<EmpresaConfig>) : null;
    const existingPartnersSeededAt = existingData?.partnersSeededAt;

    const cfgPatch: Record<string, unknown> = {};
    if (configAlreadyExisted && existingData) {
      if (!existingData.partnersSeededAt) {
        cfgPatch.partnersSeededAt = new Date().toISOString();
      }
      if (!existingData.razao_social_cnpj_rut || LEGACY_RAZAO_SOCIAIS.has(existingData.razao_social_cnpj_rut)) {
        cfgPatch.razao_social_cnpj_rut = DEFAULT_EMPRESA_CONFIG.razao_social_cnpj_rut;
      }
      if (!existingData.responsavel_tecnico || LEGACY_RESPONSAVEIS_TECNICOS.has(existingData.responsavel_tecnico)) {
        cfgPatch.responsavel_tecnico = DEFAULT_EMPRESA_CONFIG.responsavel_tecnico;
      }
      if (!existingData.diretorTecnicoNome || LEGACY_DIRETOR_NOMES.has(existingData.diretorTecnicoNome.trim())) {
        cfgPatch.diretorTecnicoNome = DEFAULT_EMPRESA_CONFIG.diretorTecnicoNome;
      }
      if (!existingData.diretorTecnicoCargo || LEGACY_DIRETOR_CARGOS.has(existingData.diretorTecnicoCargo.trim())) {
        cfgPatch.diretorTecnicoCargo = DEFAULT_EMPRESA_CONFIG.diretorTecnicoCargo;
      }
      if (!existingData.diretorTecnicoDocumento || !existingData.diretorTecnicoDocumento.trim()) {
        cfgPatch.diretorTecnicoDocumento = DEFAULT_EMPRESA_CONFIG.diretorTecnicoDocumento;
      }
      if (existingData.endereco_cidade && LEGACY_ENDERECO_CIDADES.has(existingData.endereco_cidade.trim())) {
        cfgPatch.endereco_cidade = CURRENT_ENDERECO_CIDADE;
      }
      if (isLegacyDefaultContractText(existingData.textoContratoPadrao)) {
        cfgPatch.textoContratoPadrao = DEFAULT_CONTRATO_TEMPLATE;
        cfgPatch.textoContratoVersao = '3.0';
      }
      if (typeof existingData.termoLgpd === 'string') {
        const matchedLgpd = LEGACY_TERMO_LGPD_LINES.find((line) => existingData.termoLgpd!.includes(line));
        if (matchedLgpd) {
          cfgPatch.termoLgpd = existingData.termoLgpd.replace(matchedLgpd, CURRENT_TERMO_LGPD_LINE);
          cfgPatch.termoLgpdVersao = '3.0';
        }
      }
      if (isLegacyOrBrokenBrandUrl(existingData.logoUrl)) {
        cfgPatch.logoUrl = BRAND_ASSETS.logoLightPng;
        cfgPatch.layoutConfig = {
          ...(DEFAULT_EMPRESA_CONFIG.layoutConfig || {}),
          ...(existingData.layoutConfig || {}),
          logoAlturaPx: Math.max(44, Number(existingData.layoutConfig?.logoAlturaPx || 46)),
          mostrarNomeComLogo: false,
        };
      }
      if (isLegacyOrBrokenBrandUrl(existingData.logoDarkUrl)) {
        cfgPatch.logoDarkUrl = BRAND_ASSETS.logoDarkPng;
      }
      if (isLegacyOrBrokenBrandUrl(existingData.faviconUrl)) {
        cfgPatch.faviconUrl = BRAND_ASSETS.emblemLightSvg;
      }
      if (
        Array.isArray(existingData.siteDraft) &&
        existingData.siteDraft.some((s) => s?.imagemUrl && Boolean(LEGACY_IMAGE_REPLACEMENTS[s.imagemUrl]))
      ) {
        cfgPatch.siteDraft = normalizeSiteContentAssets(existingData.siteDraft);
      }
    }

    const mercosul = SEED_VISA_CATEGORIES.find((v) => v.codigo === '15')!;
    if (
      !options?.force &&
      configAlreadyExisted &&
      Boolean(existingPartnersSeededAt) &&
      Object.keys(cfgPatch).length === 0
    ) {
      const mercosulSnap = await safeGetDoc(doc(db, 'visaCategories', mercosul.id)).catch(() => null);
      if (mercosulSnap?.exists()) {
        markCompletedSeedVersion(SEED_SCHEMA_VERSION);
        return false;
      }
    }

    if (!configAlreadyExisted) {
      await setDoc(
        cfgRef,
        validateEmpresaConfigPayload({
          ...DEFAULT_EMPRESA_CONFIG,
          partnersSeededAt: new Date().toISOString(),
        }),
      );
      wroteAny = true;
    } else if (existingData && Object.keys(cfgPatch).length > 0) {
      const mergedValidated = validateEmpresaConfigPayload({
        ...existingData,
        ...cfgPatch,
      } as Partial<EmpresaConfig>);
      await setDoc(cfgRef, mergedValidated);
      wroteAny = true;
    }

    const siteSnap = await safeGetDocs(query(collection(db, 'siteContent'), limit(80)));
    if (siteSnap.empty) {
      await Promise.all(
        SEED_SITE_CONTENT.map((s) => setDoc(doc(db, 'siteContent', s.id), { ...s, updatedAt: new Date().toISOString() })),
      );
      wroteAny = true;
    } else {
      const docsToUpgrade = siteSnap.docs.filter((d) => {
        const data = d.data() as Partial<SiteContent>;
        const hasLegacyImg = Boolean(data.imagemUrl && LEGACY_IMAGE_REPLACEMENTS[data.imagemUrl]);
        const meta = (data.metadados || {}) as Record<string, unknown>;
        const formacaoAtual = String(meta.formacao || '').trim();
        const experienciaAtual = String(meta.experiencia || '').trim();
        const hasLegacyFormacao =
          data.secao === 'quem_somos' && (!formacaoAtual || LEGACY_FORMACAO_VALUES.has(formacaoAtual));
        const hasLegacyExperiencia =
          data.secao === 'quem_somos' && (!experienciaAtual || LEGACY_EXPERIENCIA_VALUES.has(experienciaAtual));
        return hasLegacyImg || hasLegacyFormacao || hasLegacyExperiencia;
      });
      if (docsToUpgrade.length > 0) {
        await Promise.all(
          docsToUpgrade.map((d) => {
            const data = d.data() as Partial<SiteContent>;
            const patch: Record<string, unknown> = { updatedAt: new Date().toISOString() };
            const replacementImg = data.imagemUrl ? LEGACY_IMAGE_REPLACEMENTS[data.imagemUrl] : undefined;
            if (replacementImg) {
              patch.imagemUrl = replacementImg;
            }
            const meta = { ...((data.metadados || {}) as Record<string, unknown>) };
            let metaChanged = false;
            const formacaoAtual = String(meta.formacao || '').trim();
            if (data.secao === 'quem_somos' && (!formacaoAtual || LEGACY_FORMACAO_VALUES.has(formacaoAtual))) {
              meta.formacaoTitulo = meta.formacaoTitulo || CURRENT_FORMACAO_TITULO;
              meta.formacao = CURRENT_FORMACAO_TEXT;
              metaChanged = true;
            }
            const experienciaAtual = String(meta.experiencia || '').trim();
            if (data.secao === 'quem_somos' && (!experienciaAtual || LEGACY_EXPERIENCIA_VALUES.has(experienciaAtual))) {
              meta.experienciaTitulo = meta.experienciaTitulo || CURRENT_EXPERIENCIA_TITULO;
              meta.experiencia = CURRENT_EXPERIENCIA_TEXT;
              metaChanged = true;
            }
            if (metaChanged) {
              patch.metadados = meta;
            }
            return updateDoc(doc(db, 'siteContent', d.id), patch);
          }),
        );
        wroteAny = true;
      }
    }

    const mercosulRef = doc(db, 'visaCategories', mercosul.id);
    const mercosulCheck = await safeGetDoc(mercosulRef);
    const existingMercosul = mercosulCheck.exists() ? (mercosulCheck.data() as Partial<VisaCategory>) : null;
    if (
      !existingMercosul ||
      existingMercosul.codigo !== mercosul.codigo ||
      existingMercosul.nomePortugues !== mercosul.nomePortugues ||
      existingMercosul.ativo !== true
    ) {
      await setDoc(mercosulRef, { ...mercosul, updatedAt: new Date().toISOString() }, { merge: true });
      wroteAny = true;
    }

    const visaSnap = await safeGetDocs(query(collection(db, 'visaCategories'), limit(20)));
    if (visaSnap.size < 3) {
      await Promise.all(
        SEED_VISA_CATEGORIES.map((v) =>
          setDoc(doc(db, 'visaCategories', v.id), { ...v, updatedAt: new Date().toISOString() }, { merge: true }),
        ),
      );
      wroteAny = true;
    }

    const reqSnap = await safeGetDocs(query(collection(db, 'visaRequirements'), limit(5)));
    if (reqSnap.empty) {
      await Promise.all(SEED_VISA_REQUIREMENTS.map((r) => setDoc(doc(db, 'visaRequirements', r.id), r)));
      wroteAny = true;
    }

    const legSnap = await safeGetDocs(query(collection(db, 'legalSources'), limit(150)));
    if (legSnap.empty) {
      await Promise.all(
        SEED_LEGAL_SOURCES.map((l) => setDoc(doc(db, 'legalSources', l.id), { ...l, updatedAt: new Date().toISOString() })),
      );
      wroteAny = true;
    } else {
      const existingLegIds = new Set(legSnap.docs.map((d) => d.id));
      const missingSeeds = SEED_LEGAL_SOURCES.filter((s) => !existingLegIds.has(s.id));
      if (missingSeeds.length > 0) {
        await Promise.all(
          missingSeeds.map((l) => setDoc(doc(db, 'legalSources', l.id), { ...l, updatedAt: new Date().toISOString() })),
        );
        wroteAny = true;
      }
    }

    const msgSnap = await safeGetDocs(query(collection(db, 'messageTemplates'), limit(5)));
    if (msgSnap.empty) {
      await Promise.all(SEED_MESSAGE_TEMPLATES.map((m) => setDoc(doc(db, 'messageTemplates', m.id), m)));
      wroteAny = true;
    }

    const docTplSnap = await safeGetDocs(query(collection(db, 'documentTemplates'), limit(80)));
    if (docTplSnap.empty) {
      await Promise.all(SEED_DOCUMENT_TEMPLATES.map((dt) => setDoc(doc(db, 'documentTemplates', dt.id), dt)));
      wroteAny = true;
    } else {
      const tplsToUpgrade = docTplSnap.docs
        .map((d) => ({
          id: d.id,
          upgraded: getUpgradedDocumentTemplate({ id: d.id, ...(d.data() as Partial<DocumentTemplate>) }),
        }))
        .filter((item): item is { id: string; upgraded: DocumentTemplate } => Boolean(item.upgraded));
      if (tplsToUpgrade.length > 0) {
        await Promise.all(
          tplsToUpgrade.map((item) =>
            updateDoc(doc(db, 'documentTemplates', item.id), {
              titulo: item.upgraded.titulo,
              conteudoHtml: item.upgraded.conteudoHtml,
              requerAssinaturaDiretor: item.upgraded.requerAssinaturaDiretor ?? true,
              versaoModelo: item.upgraded.versaoModelo || '2.0',
            }),
          ),
        );
        wroteAny = true;
      }
    }

    const [partSnap, partPubSnap] = await Promise.all([
      safeGetDocs(query(collection(db, 'partners'), limit(150))),
      safeGetDocs(query(collection(db, 'partnersPublic'), limit(150))),
    ]);
    if (
      shouldSeedInitialPartners({
        configAlreadyExisted,
        partnersSeededAt: existingPartnersSeededAt,
        existingPartnersCount: partSnap.size,
        existingPartnersPublicCount: partPubSnap.size,
      })
    ) {
      const nowIso = new Date().toISOString();
      await Promise.all(
        SEED_PARTNERS.flatMap((p) => [
          setDoc(doc(db, 'partners', p.full.id), { ...p.full, createdAt: nowIso }),
          setDoc(doc(db, 'partnersPublic', p.pub.id), { ...p.pub, updatedAt: nowIso }),
        ]),
      );
      wroteAny = true;
    } else if (!partPubSnap.empty) {
      const authoritativePartners = partSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Partial<Partner>),
      }));
      const orphanOrHiddenIds = findOrphanOrHiddenPublicPartnerIds(
        authoritativePartners,
        partPubSnap.docs.map((d) => d.id),
      );
      if (orphanOrHiddenIds.length > 0) {
        await Promise.allSettled(
          orphanOrHiddenIds.map(async (pubId) => {
            await deleteDoc(doc(db, 'partnersPublic', pubId));
            removePartnerFromOfflineSnapshot(pubId);
          }),
        );
        wroteAny = true;
      }
    }

    const rulesSnap = await safeGetDocs(query(collection(db, 'diagnosticRuleVersions'), limit(5)));
    if (rulesSnap.empty) {
      await setDoc(doc(db, 'diagnosticRuleVersions', DEFAULT_DIAGNOSTIC_RULE_VERSION.id), {
        ...DEFAULT_DIAGNOSTIC_RULE_VERSION,
        createdAt: new Date().toISOString(),
      });
      wroteAny = true;
    }

    markCompletedSeedVersion(SEED_SCHEMA_VERSION);
    return wroteAny;
  } catch (err) {
    if (isQuotaExceededError(err)) {
      markQuotaExceeded(err instanceof Error ? err.message : String(err));
    }
    console.warn('Aviso ao executar seed idempotente:', err);
    return wroteAny;
  }
}
