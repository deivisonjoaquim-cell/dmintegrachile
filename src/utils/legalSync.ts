import type { LegalSource, VisaCategory, VisaRequirement } from '../types/domain';
import { parseFlexibleDate } from './formatters';

export const GENERIC_OFFICIAL_URLS = new Set([
  '',
  'https://www.bcn.cl/leychile',
  'https://www.planalto.gov.br',
  'https://www.cnj.jus.br',
  'https://www.mercosur.int',
  'https://serviciomigraciones.cl',
  'https://serviciomigraciones.cl/',
]);

export function isLegalSourceOutdated(source: LegalSource, diasAlerta = 90, nowMs = Date.now()): boolean {
  if (source.statusVigencia === 'Revogada') return false;
  if (!source.ultimaVerificacao) return true;
  const parsed = parseFlexibleDate(source.ultimaVerificacao);
  if (!parsed) return true;
  const diffDays = Math.floor((nowMs - parsed.getTime()) / 86400000);
  return diffDays > diasAlerta;
}

export function countLegalReviewPending(
  sources: LegalSource[],
  diasAlerta = 90,
  nowMs = Date.now(),
): {
  aVerificar: number;
  outdated: number;
  totalAttention: number;
} {
  let aVerificar = 0;
  let outdated = 0;
  let totalAttention = 0;

  for (const s of sources) {
    const needsVerify = s.statusVigencia === 'A verificar';
    const isOutdated = isLegalSourceOutdated(s, diasAlerta, nowMs);
    if (needsVerify) aVerificar += 1;
    if (isOutdated) outdated += 1;
    if (needsVerify || isOutdated) totalAttention += 1;
  }

  return { aVerificar, outdated, totalAttention };
}

export function canSafelyUpgradeSeedSource(existing: LegalSource | undefined, seed: LegalSource): boolean {
  if (!existing) return true;
  if (existing.statusVigencia === 'Alterada' || existing.statusVigencia === 'Revogada') return false;
  if (existing.notasInternasConsultor && existing.notasInternasConsultor.trim().length > 0) return false;
  if (existing.versao && existing.versao !== '1.0') return false;

  const hasGenericUrl = GENERIC_OFFICIAL_URLS.has((existing.linkOficial || '').trim());
  const seedHasSpecificUrl = !GENERIC_OFFICIAL_URLS.has((seed.linkOficial || '').trim());
  const needsStatusUpgrade = existing.statusVigencia === 'A verificar' && seed.statusVigencia === 'Vigente';
  const needsStructuredArticlesUpgrade =
    (seed.artigosEstruturados?.length ?? 0) > (existing.artigosEstruturados?.length ?? 0);
  const needsTitleOrSummaryFix =
    existing.id === 'leg_dec_5852' &&
    existing.titulo.includes('Promulgação Acordo Mercosul') &&
    seed.titulo !== existing.titulo;

  return (
    (hasGenericUrl && seedHasSpecificUrl) ||
    needsStatusUpgrade ||
    needsStructuredArticlesUpgrade ||
    needsTitleOrSummaryFix
  );
}

export function buildOfficialLegalCatalogDiff(
  currentSources: LegalSource[],
  currentVisas: VisaCategory[],
  seedSources: LegalSource[],
  seedVisas: VisaCategory[],
  currentRequirements: VisaRequirement[] = [],
  seedRequirements: VisaRequirement[] = [],
): {
  sourcesToUpsert: LegalSource[];
  visasToUpsert: VisaCategory[];
  requirementsToUpsert: VisaRequirement[];
} {
  const existingSourceMap = new Map(currentSources.map((s) => [s.id, s]));
  const sourcesToUpsert: LegalSource[] = [];

  for (const seed of seedSources) {
    const existing = existingSourceMap.get(seed.id);
    if (!existing) {
      sourcesToUpsert.push(seed);
    } else if (canSafelyUpgradeSeedSource(existing, seed)) {
      sourcesToUpsert.push({
        ...existing,
        ...seed,
        favoritoPorUids: existing.favoritoPorUids,
        arquivoPdfUrl: existing.arquivoPdfUrl || seed.arquivoPdfUrl,
        textoIntegral: existing.textoIntegral || seed.textoIntegral,
        historicoVersoes: existing.historicoVersoes,
      });
    }
  }

  const existingVisaMap = new Map(currentVisas.map((v) => [v.id, v]));
  const visasToUpsert: VisaCategory[] = [];

  for (const seedVisa of seedVisas) {
    const existing = existingVisaMap.get(seedVisa.id);
    if (!existing) {
      visasToUpsert.push(seedVisa);
      continue;
    }
    const existingLinks = existing.legalSourceIds || [];
    const seedLinks = seedVisa.legalSourceIds || [];
    const missingLinks = seedLinks.some((id) => !existingLinks.includes(id));
    const needsVerifUpgrade =
      existing.statusVerificacao === 'A verificar' && seedVisa.statusVerificacao === 'Verificado';
    const existingUrlGeneric = GENERIC_OFFICIAL_URLS.has((existing.fonteUrl || '').trim());
    const seedUrlSpecific = !GENERIC_OFFICIAL_URLS.has((seedVisa.fonteUrl || '').trim());
    const needsUrlUpgrade = existingUrlGeneric && seedUrlSpecific;

    if (missingLinks || needsVerifUpgrade || needsUrlUpgrade || existing.codigo === '15') {
      const mergedLinks = Array.from(new Set([...existingLinks, ...seedLinks]));
      visasToUpsert.push({
        ...existing,
        legalSourceIds: mergedLinks,
        statusVerificacao:
          needsVerifUpgrade || existing.codigo === '15' ? seedVisa.statusVerificacao : existing.statusVerificacao,
        ultimaVerificacao:
          needsVerifUpgrade || existing.codigo === '15'
            ? seedVisa.ultimaVerificacao || existing.ultimaVerificacao
            : existing.ultimaVerificacao,
        fonteUrl: needsUrlUpgrade ? seedVisa.fonteUrl : existing.fonteUrl || seedVisa.fonteUrl,
      });
    }
  }

  const existingReqIds = new Set(currentRequirements.map((r) => r.id));
  const requirementsToUpsert: VisaRequirement[] = [];
  for (const seedReq of seedRequirements) {
    if (!existingReqIds.has(seedReq.id)) {
      requirementsToUpsert.push(seedReq);
    }
  }

  return { sourcesToUpsert, visasToUpsert, requirementsToUpsert };
}

/**
 * Mescla o catálogo carregado do Firestore com novas normas, subcategorias e
 * requisitos oficiais presentes no seed, preservando integralmente qualquer
 * documento já personalizado pela equipe no banco.
 */
export function mergeWithOfficialSeedCatalog(
  currentSources: LegalSource[],
  currentVisas: VisaCategory[],
  currentRequirements: VisaRequirement[],
  seedSources: LegalSource[],
  seedVisas: VisaCategory[],
  seedRequirements: VisaRequirement[],
): {
  legalSources: LegalSource[];
  categories: VisaCategory[];
  requirements: VisaRequirement[];
} {
  const diff = buildOfficialLegalCatalogDiff(
    currentSources,
    currentVisas,
    seedSources,
    seedVisas,
    currentRequirements,
    seedRequirements,
  );

  const upgradedSourceMap = new Map(diff.sourcesToUpsert.map((s) => [s.id, s]));
  const seenSourceIds = new Set<string>();
  const legalSources: LegalSource[] = currentSources.map((src) => {
    seenSourceIds.add(src.id);
    return upgradedSourceMap.get(src.id) || src;
  });
  for (const seed of diff.sourcesToUpsert) {
    if (!seenSourceIds.has(seed.id)) {
      seenSourceIds.add(seed.id);
      legalSources.push(seed);
    }
  }

  const upgradedVisaMap = new Map(diff.visasToUpsert.map((v) => [v.id, v]));
  const seenVisaIds = new Set<string>();
  const categories: VisaCategory[] = currentVisas.map((v) => {
    seenVisaIds.add(v.id);
    return upgradedVisaMap.get(v.id) || v;
  });
  for (const seed of diff.visasToUpsert) {
    if (!seenVisaIds.has(seed.id)) {
      seenVisaIds.add(seed.id);
      categories.push(seed);
    }
  }

  const seenReqIds = new Set(currentRequirements.map((r) => r.id));
  const requirements: VisaRequirement[] = [...currentRequirements];
  for (const seedReq of diff.requirementsToUpsert) {
    if (!seenReqIds.has(seedReq.id)) {
      seenReqIds.add(seedReq.id);
      requirements.push(seedReq);
    }
  }

  return { legalSources, categories, requirements };
}
