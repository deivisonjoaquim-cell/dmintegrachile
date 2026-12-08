import type {
  B2BProspect,
  B2BProspectStatus,
  B2BTrackedDeliveryRecord,
  B2BTrackingSummaryResponse,
} from '../types/domain';
import { computeOpenRatePercentage } from './b2bCadenceEngine';
import { isCorporateEmailDomain, normalizeProspectEmail } from './b2bProspection';

export type B2BEngagementStatus =
  | 'convertido'
  | 'respondeu'
  | 'alto_engajamento'
  | 'abriu_email'
  | 'sem_abertura'
  | 'nao_enviado';

export type B2BOpenRateBand = 'alta' | 'media' | 'zero' | 'sem_envio';

export const B2B_ENGAGEMENT_LABELS: Record<B2BEngagementStatus, string> = {
  convertido: 'Parceiro Convertido',
  respondeu: 'Respondeu',
  alto_engajamento: 'Alto Engajamento (2+ leituras)',
  abriu_email: 'Abriu E-mail',
  sem_abertura: 'Enviado · Sem Abertura',
  nao_enviado: 'Ainda Não Enviado',
};

export const B2B_OPEN_RATE_BAND_LABELS: Record<B2BOpenRateBand, string> = {
  alta: 'Alta (>= 50%)',
  media: 'Parcial (1%–49%)',
  zero: 'Sem abertura (0%)',
  sem_envio: 'Sem envio',
};

export function normalizeB2BSector(nicho?: string | null): string {
  const n = String(nicho || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (
    n.includes('corredora') ||
    n.includes('inmobil') ||
    n.includes('imobil') ||
    n.includes('propiedad') ||
    n.includes('relocation') ||
    n.includes('arriendo')
  ) {
    return 'Imobiliário & Relocation';
  }
  if (
    n.includes('contab') ||
    n.includes('spa') ||
    n.includes('tribut') ||
    n.includes('empresa') ||
    n.includes('auditor')
  ) {
    return 'Contabilidade & Empresas';
  }
  if (
    n.includes('abogad') ||
    n.includes('jurid') ||
    n.includes('legal') ||
    n.includes('derecho') ||
    n.includes('migrac')
  ) {
    return 'Jurídico & Migração';
  }
  if (n.includes('segur') || n.includes('isapre') || n.includes('salud') || n.includes('saude')) {
    return 'Seguros & Saúde';
  }
  if (
    n.includes('rr.hh') ||
    n.includes('rrhh') ||
    n.includes('reclut') ||
    n.includes('recrut') ||
    n.includes('talento') ||
    n.includes('empleo') ||
    n.includes('headhunt')
  ) {
    return 'Recrutamento & RH';
  }
  if (n.includes('mudan') || n.includes('flete') || n.includes('logist')) {
    return 'Mudanças & Logística';
  }
  if (n.includes('cambio') || n.includes('divisa') || n.includes('remesa') || n.includes('finan')) {
    return 'Câmbio & Finanças';
  }
  if (n.includes('coleg') || n.includes('educa') || n.includes('idioma') || n.includes('escuela')) {
    return 'Educação & Idiomas';
  }
  return 'Outros Serviços';
}

export interface B2BProspectEngagementMetrics {
  prospectId: string;
  sector: string;
  sentCount: number;
  uniqueOpenedEmails: number;
  totalOpens: number;
  openRatePct: number;
  openRateBand: B2BOpenRateBand;
  engagementStatus: B2BEngagementStatus;
  engagementLabel: string;
  lastOpenedAt?: string;
  lastClientFamily?: string;
}

export function buildProspectEngagementMap(
  prospects: B2BProspect[],
  trackingSummary: B2BTrackingSummaryResponse | null,
): Map<string, B2BProspectEngagementMetrics> {
  const deliveries = trackingSummary?.recentDeliveries || [];
  const byProspectId = new Map<string, B2BTrackedDeliveryRecord[]>();
  const byEmail = new Map<string, B2BTrackedDeliveryRecord[]>();

  for (const rec of deliveries) {
    if (rec.prospectId) {
      const list = byProspectId.get(rec.prospectId) || [];
      list.push(rec);
      byProspectId.set(rec.prospectId, list);
    }
    const cleanTo = normalizeProspectEmail(rec.to);
    if (cleanTo) {
      const list = byEmail.get(cleanTo) || [];
      list.push(rec);
      byEmail.set(cleanTo, list);
    }
  }

  const out = new Map<string, B2BProspectEngagementMetrics>();

  for (const prospect of prospects) {
    const cleanEmail = normalizeProspectEmail(prospect.email);
    const matchedById = byProspectId.get(prospect.id) || [];
    const matchedByEmail = cleanEmail ? byEmail.get(cleanEmail) || [] : [];

    // Deduplicate matched deliveries by token
    const tokenMap = new Map<string, B2BTrackedDeliveryRecord>();
    for (const r of matchedById) tokenMap.set(r.token, r);
    for (const r of matchedByEmail) tokenMap.set(r.token, r);
    const matchedDeliveries = Array.from(tokenMap.values());

    const trackedSent = matchedDeliveries.length;
    const trackedUniqueOpens = matchedDeliveries.filter((r) => (r.openCount || 0) > 0).length;
    const trackedTotalOpens = matchedDeliveries.reduce((acc, r) => acc + (r.openCount || 0), 0);

    let lastOpenedAt = prospect.openedAt;
    let lastClientFamily: string | undefined;
    for (const r of matchedDeliveries) {
      if (r.lastOpenedAt && (!lastOpenedAt || r.lastOpenedAt > lastOpenedAt)) {
        lastOpenedAt = r.lastOpenedAt;
        lastClientFamily = r.lastClientFamily;
      }
    }

    const fallbackSent =
      trackedSent > 0
        ? trackedSent
        : prospect.enviadoEm || prospect.status === 'Enviado' || prospect.status === 'Respondeu'
          ? Math.max(1, (prospect.followUpCount || 0) + 1)
          : 0;
    const totalOpens = Math.max(trackedTotalOpens, prospect.openCount || 0);
    const uniqueOpenedEmails =
      trackedSent > 0
        ? trackedUniqueOpens
        : totalOpens > 0
          ? Math.min(fallbackSent || 1, 1)
          : 0;

    const openRatePct = computeOpenRatePercentage(uniqueOpenedEmails, fallbackSent);

    let openRateBand: B2BOpenRateBand;
    if (fallbackSent === 0) {
      openRateBand = 'sem_envio';
    } else if (openRatePct >= 50) {
      openRateBand = 'alta';
    } else if (openRatePct > 0) {
      openRateBand = 'media';
    } else {
      openRateBand = 'zero';
    }

    let engagementStatus: B2BEngagementStatus;
    if (prospect.partnerIdConvertido) {
      engagementStatus = 'convertido';
    } else if (prospect.status === 'Respondeu') {
      engagementStatus = 'respondeu';
    } else if (totalOpens >= 2 || (openRatePct >= 75 && totalOpens >= 1)) {
      engagementStatus = 'alto_engajamento';
    } else if (totalOpens >= 1) {
      engagementStatus = 'abriu_email';
    } else if (fallbackSent > 0) {
      engagementStatus = 'sem_abertura';
    } else {
      engagementStatus = 'nao_enviado';
    }

    out.set(prospect.id, {
      prospectId: prospect.id,
      sector: normalizeB2BSector(prospect.nicho),
      sentCount: fallbackSent,
      uniqueOpenedEmails,
      totalOpens,
      openRatePct,
      openRateBand,
      engagementStatus,
      engagementLabel: B2B_ENGAGEMENT_LABELS[engagementStatus],
      lastOpenedAt,
      lastClientFamily,
    });
  }

  return out;
}

export interface B2BTableFilterCriteria {
  query?: string;
  status?: 'Todos' | B2BProspectStatus;
  engagement?: 'Todos' | B2BEngagementStatus;
  openRateBand?: 'Todas' | B2BOpenRateBand;
  sector?: string;
  region?: string;
  niche?: string;
  corporateOnly?: boolean;
}

export function filterB2BProspectsTable(
  prospects: B2BProspect[],
  engagementMap: Map<string, B2BProspectEngagementMetrics>,
  criteria: B2BTableFilterCriteria,
): B2BProspect[] {
  const q = (criteria.query || '').trim().toLowerCase();
  const status = criteria.status || 'Todos';
  const engagement = criteria.engagement || 'Todos';
  const openRateBand = criteria.openRateBand || 'Todas';
  const sector = (criteria.sector || 'Todos').trim();
  const region = (criteria.region || 'Todas').trim();
  const niche = (criteria.niche || 'Todos').trim();

  return prospects.filter((p) => {
    const metrics = engagementMap.get(p.id);
    const resolvedSector = metrics?.sector || normalizeB2BSector(p.nicho);

    if (status !== 'Todos' && p.status !== status) return false;
    if (engagement !== 'Todos' && metrics?.engagementStatus !== engagement) return false;
    if (openRateBand !== 'Todas' && metrics?.openRateBand !== openRateBand) return false;
    if (sector && sector !== 'Todos' && resolvedSector !== sector) return false;
    if (region && region !== 'Todas' && p.regiao !== region) return false;
    if (niche && niche !== 'Todos' && p.nicho !== niche) return false;
    if (criteria.corporateOnly && !isCorporateEmailDomain(p.email)) return false;

    if (!q) return true;
    return (
      p.empresa.toLowerCase().includes(q) ||
      p.email.toLowerCase().includes(q) ||
      p.regiao.toLowerCase().includes(q) ||
      p.nicho.toLowerCase().includes(q) ||
      resolvedSector.toLowerCase().includes(q) ||
      (p.responsavel || '').toLowerCase().includes(q) ||
      (p.notasInternas || '').toLowerCase().includes(q)
    );
  });
}

export interface B2BSectorBreakdownRow {
  sector: string;
  total: number;
  dispatched: number;
  opened: number;
  replied: number;
  converted: number;
  openRatePct: number;
}

export interface B2BEngagementBreakdownRow {
  status: B2BEngagementStatus;
  label: string;
  count: number;
  sharePct: number;
}

export interface B2BRegionBreakdownRow {
  region: string;
  count: number;
}

export interface B2BExecutiveSummary {
  totalProspects: number;
  corporateDomainsCount: number;
  corporateDomainsPct: number;
  dispatchedProspects: number;
  openedProspects: number;
  totalOpensCount: number;
  repliedCount: number;
  convertedCount: number;
  avgOpenRatePct: number;
  responseRatePct: number;
  openedWithoutReplyCount: number;
  bySector: B2BSectorBreakdownRow[];
  byEngagement: B2BEngagementBreakdownRow[];
  topRegions: B2BRegionBreakdownRow[];
  activeFilterLabels: string[];
  highlights: string[];
}

export function describeActiveB2BFilters(criteria: B2BTableFilterCriteria): string[] {
  const labels: string[] = [];
  if (criteria.query?.trim()) labels.push(`Busca: "${criteria.query.trim()}"`);
  if (criteria.status && criteria.status !== 'Todos') labels.push(`Status: ${criteria.status}`);
  if (criteria.engagement && criteria.engagement !== 'Todos') {
    labels.push(`Engajamento: ${B2B_ENGAGEMENT_LABELS[criteria.engagement]}`);
  }
  if (criteria.openRateBand && criteria.openRateBand !== 'Todas') {
    labels.push(`Abertura: ${B2B_OPEN_RATE_BAND_LABELS[criteria.openRateBand]}`);
  }
  if (criteria.sector && criteria.sector !== 'Todos') labels.push(`Setor: ${criteria.sector}`);
  if (criteria.region && criteria.region !== 'Todas') labels.push(`Região: ${criteria.region}`);
  if (criteria.niche && criteria.niche !== 'Todos') labels.push(`Nicho: ${criteria.niche}`);
  if (criteria.corporateOnly) labels.push('Apenas domínios corporativos');
  return labels;
}

export function buildB2BExecutiveSummary(
  prospects: B2BProspect[],
  engagementMap: Map<string, B2BProspectEngagementMetrics>,
  criteria: B2BTableFilterCriteria = {},
): B2BExecutiveSummary {
  const totalProspects = prospects.length;
  let corporateDomainsCount = 0;
  let dispatchedProspects = 0;
  let openedProspects = 0;
  let totalOpensCount = 0;
  let repliedCount = 0;
  let convertedCount = 0;
  let openedWithoutReplyCount = 0;

  const sectorBuckets = new Map<
    string,
    { total: number; dispatched: number; opened: number; replied: number; converted: number }
  >();
  const engagementCounts = new Map<B2BEngagementStatus, number>();
  const regionCounts = new Map<string, number>();

  for (const p of prospects) {
    const m = engagementMap.get(p.id);
    const sector = m?.sector || normalizeB2BSector(p.nicho);
    const eng = m?.engagementStatus || 'nao_enviado';
    const sent = (m?.sentCount || 0) > 0;
    const opened = (m?.totalOpens || 0) > 0;

    if (isCorporateEmailDomain(p.email)) corporateDomainsCount += 1;
    if (sent) dispatchedProspects += 1;
    if (opened) openedProspects += 1;
    totalOpensCount += m?.totalOpens || 0;
    if (p.status === 'Respondeu') repliedCount += 1;
    if (p.partnerIdConvertido) convertedCount += 1;
    if (opened && p.status !== 'Respondeu' && !p.partnerIdConvertido) {
      openedWithoutReplyCount += 1;
    }

    const sb = sectorBuckets.get(sector) || {
      total: 0,
      dispatched: 0,
      opened: 0,
      replied: 0,
      converted: 0,
    };
    sb.total += 1;
    if (sent) sb.dispatched += 1;
    if (opened) sb.opened += 1;
    if (p.status === 'Respondeu') sb.replied += 1;
    if (p.partnerIdConvertido) sb.converted += 1;
    sectorBuckets.set(sector, sb);

    engagementCounts.set(eng, (engagementCounts.get(eng) || 0) + 1);

    const reg = p.regiao?.trim() || 'Chile';
    regionCounts.set(reg, (regionCounts.get(reg) || 0) + 1);
  }

  const avgOpenRatePct = computeOpenRatePercentage(openedProspects, dispatchedProspects);
  const responseRatePct = computeOpenRatePercentage(repliedCount, dispatchedProspects);
  const corporateDomainsPct = computeOpenRatePercentage(corporateDomainsCount, totalProspects);

  const bySector: B2BSectorBreakdownRow[] = Array.from(sectorBuckets.entries())
    .map(([sector, b]) => ({
      sector,
      total: b.total,
      dispatched: b.dispatched,
      opened: b.opened,
      replied: b.replied,
      converted: b.converted,
      openRatePct: computeOpenRatePercentage(b.opened, b.dispatched),
    }))
    .sort((a, b) => b.total - a.total || b.openRatePct - a.openRatePct);

  const orderedEngagementKeys: B2BEngagementStatus[] = [
    'convertido',
    'respondeu',
    'alto_engajamento',
    'abriu_email',
    'sem_abertura',
    'nao_enviado',
  ];
  const byEngagement: B2BEngagementBreakdownRow[] = orderedEngagementKeys.map((status) => {
    const count = engagementCounts.get(status) || 0;
    return {
      status,
      label: B2B_ENGAGEMENT_LABELS[status],
      count,
      sharePct: computeOpenRatePercentage(count, totalProspects),
    };
  });

  const topRegions: B2BRegionBreakdownRow[] = Array.from(regionCounts.entries())
    .map(([region, count]) => ({ region, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  const highlights: string[] = [];
  if (totalProspects === 0) {
    highlights.push('Nenhum prospect encontrado para os filtros aplicados.');
  } else {
    const topSector = bySector[0];
    if (topSector) {
      highlights.push(
        `Setor predominante: ${topSector.sector} (${topSector.total} empresas · ${topSector.openRatePct.toFixed(1)}% de abertura).`,
      );
    }
    if (openedWithoutReplyCount > 0) {
      highlights.push(
        `${openedWithoutReplyCount} empresa(s) já abriram o e-mail e ainda não responderam — prioridade máxima para follow-up consultivo.`,
      );
    }
    const pendingCount = engagementCounts.get('nao_enviado') || 0;
    if (pendingCount > 0) {
      highlights.push(
        `${pendingCount} prospect(s) ainda aguardam o 1º disparo dentro deste recorte.`,
      );
    }
    if (convertedCount > 0 || repliedCount > 0) {
      highlights.push(
        `Conversão ativa no recorte: ${repliedCount} resposta(s) e ${convertedCount} parceiro(s) homologado(s).`,
      );
    }
  }

  return {
    totalProspects,
    corporateDomainsCount,
    corporateDomainsPct,
    dispatchedProspects,
    openedProspects,
    totalOpensCount,
    repliedCount,
    convertedCount,
    avgOpenRatePct,
    responseRatePct,
    openedWithoutReplyCount,
    bySector,
    byEngagement,
    topRegions,
    activeFilterLabels: describeActiveB2BFilters(criteria),
    highlights,
  };
}
