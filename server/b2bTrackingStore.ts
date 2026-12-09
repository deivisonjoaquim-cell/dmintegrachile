import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  B2BCampaignStepStats,
  B2BCampaignTrackingStats,
  B2BDeliveryTransport,
  B2BTrackedDeliveryRecord,
  B2BTrackingSummaryResponse,
} from '../src/types/domain.ts';
import { computeOpenRatePercentage } from '../src/utils/b2bCadenceEngine.ts';
import { assertPathInsideBaseDir } from './imagePreprocessor.ts';

const TRACKING_SUBDIR = 'b2b-tracking';
const TRACKING_FILENAME = 'tracking-events.json';
const MAX_STORED_RECORDS = 5000;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{12,64}$/;

/**
 * Valid 1x1 transparent GIF (43 bytes) returned by the open-tracking pixel endpoint.
 */
export const TRANSPARENT_1X1_GIF_BUFFER = Buffer.from(
  'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
  'base64',
);

interface TrackingStoreFile {
  version: 1;
  records: B2BTrackedDeliveryRecord[];
}

export function isValidTrackingToken(token: unknown): token is string {
  return typeof token === 'string' && TOKEN_PATTERN.test(token);
}

export function generateTrackingToken(): string {
  return crypto.randomBytes(18).toString('base64url');
}

export function classifyMailClientFamily(userAgent?: string | null): string {
  const ua = String(userAgent || '').toLowerCase();
  if (!ua) return 'Cliente de E-mail';
  if (ua.includes('googleimageproxy')) return 'Gmail';
  if (ua.includes('applewebkit') && (ua.includes('iphone') || ua.includes('ipad') || ua.includes('mac os'))) {
    return 'Apple Mail';
  }
  if (ua.includes('outlook') || ua.includes('microsoft') || ua.includes('ms-office')) {
    return 'Outlook';
  }
  if (ua.includes('yahoo') || ua.includes('yimg')) return 'Yahoo Mail';
  if (ua.includes('thunderbird')) return 'Thunderbird';
  if (ua.includes('dm-admin-test')) return 'Teste do Painel';
  return 'Web / Desktop';
}

function getTrackingPaths(uploadDir: string): { dir: string; filePath: string; tmpPath: string } {
  const dir = path.resolve(uploadDir, TRACKING_SUBDIR);
  try {
    fs.mkdirSync(dir, { recursive: true });
  } catch {
    // Ignore read-only environments
  }
  const filePath = assertPathInsideBaseDir(path.join(dir, TRACKING_FILENAME), dir);
  const tmpPath = assertPathInsideBaseDir(path.join(dir, `${TRACKING_FILENAME}.tmp`), dir);
  return { dir, filePath, tmpPath };
}

function readTrackingStore(uploadDir: string): TrackingStoreFile {
  const { filePath } = getTrackingPaths(uploadDir);
  if (!fs.existsSync(filePath)) {
    return { version: 1, records: [] };
  }
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Partial<TrackingStoreFile>;
    const records = Array.isArray(raw.records)
      ? raw.records.filter(
          (item): item is B2BTrackedDeliveryRecord =>
            Boolean(item) && typeof item.token === 'string' && isValidTrackingToken(item.token),
        )
      : [];
    return { version: 1, records };
  } catch {
    return { version: 1, records: [] };
  }
}

function writeTrackingStore(uploadDir: string, store: TrackingStoreFile): void {
  const { filePath, tmpPath } = getTrackingPaths(uploadDir);
  const bounded: TrackingStoreFile = {
    version: 1,
    records: store.records.slice(-MAX_STORED_RECORDS),
  };
  try {
    fs.writeFileSync(tmpPath, JSON.stringify(bounded, null, 2), 'utf8');
    fs.renameSync(tmpPath, filePath);
  } catch {
    // Best-effort persistence on ephemeral / read-only filesystems
  }
}

export function buildSafePublicTrackingPixelUrl(params: {
  token: string;
  env?: Record<string, string | undefined>;
  requestProtocol?: string;
  requestHost?: string;
}): string | null {
  if (!isValidTrackingToken(params.token)) return null;
  const env = params.env ?? process.env;
  const configuredBase = (
    env.APP_PUBLIC_URL ||
    env.PUBLIC_APP_URL ||
    env.APP_URL ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');

  let baseUrl = '';
  if (configuredBase) {
    try {
      const parsed = new URL(configuredBase);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        baseUrl = `${parsed.protocol}//${parsed.host}`;
      }
    } catch {
      baseUrl = '';
    }
  }

  if (!baseUrl && params.requestHost) {
    const cleanHost = String(params.requestHost).trim().toLowerCase();
    // Strict host header validation (hostname + optional port, no slashes/quotes/spaces)
    if (/^[a-z0-9.-]+(?::\d{1,5})?$/.test(cleanHost)) {
      const cleanProto =
        params.requestProtocol === 'http' &&
        (cleanHost.startsWith('localhost') || cleanHost.startsWith('127.0.0.1'))
          ? 'http'
          : 'https';
      baseUrl = `${cleanProto}://${cleanHost}`;
    }
  }

  if (!baseUrl) return null;
  return `${baseUrl}/api/b2b/track/open/${encodeURIComponent(params.token)}.gif`;
}

export function registerB2BTrackedDelivery(
  uploadDir: string,
  input: {
    token?: string;
    campaignId?: string;
    campaignName?: string;
    prospectId?: string;
    prospectName?: string;
    prospectEmpresa?: string;
    to: string;
    subject: string;
    stepOrder?: number;
    stepTitle?: string;
    transport: B2BDeliveryTransport;
    sentAt?: string;
  },
): B2BTrackedDeliveryRecord {
  const token = isValidTrackingToken(input.token) ? input.token : generateTrackingToken();
  const record: B2BTrackedDeliveryRecord = {
    token,
    campaignId: String(input.campaignId || 'avulso').trim().slice(0, 128) || 'avulso',
    campaignName:
      String(input.campaignName || 'Disparo Direto (Estúdio)').trim().slice(0, 180) ||
      'Disparo Direto (Estúdio)',
    prospectId: String(input.prospectId || '').trim().slice(0, 128),
    prospectName: String(input.prospectName || 'Equipo Directivo').trim().slice(0, 160),
    prospectEmpresa: String(input.prospectEmpresa || '').trim().slice(0, 200),
    to: String(input.to || '').trim().toLowerCase().slice(0, 200),
    subject: String(input.subject || '').trim().slice(0, 240),
    stepOrder: Math.max(1, Math.min(5, Math.round(Number(input.stepOrder) || 1))),
    stepTitle: String(input.stepTitle || '1º Contato').trim().slice(0, 120),
    transport: input.transport,
    sentAt: input.sentAt || new Date().toISOString(),
    openCount: 0,
  };

  const store = readTrackingStore(uploadDir);
  const existingIdx = store.records.findIndex((r) => r.token === token);
  if (existingIdx >= 0) {
    store.records[existingIdx] = record;
  } else {
    store.records.push(record);
  }
  writeTrackingStore(uploadDir, store);
  return record;
}

export function recordB2BOpenEvent(
  uploadDir: string,
  token: string,
  userAgent?: string | null,
  openedAtIso: string = new Date().toISOString(),
): { found: boolean; record?: B2BTrackedDeliveryRecord } {
  if (!isValidTrackingToken(token)) {
    return { found: false };
  }

  const store = readTrackingStore(uploadDir);
  const idx = store.records.findIndex((r) => r.token === token);
  if (idx < 0) {
    return { found: false };
  }

  const current = store.records[idx];
  const updated: B2BTrackedDeliveryRecord = {
    ...current,
    openCount: Math.min(10000, (current.openCount || 0) + 1),
    firstOpenedAt: current.firstOpenedAt || openedAtIso,
    lastOpenedAt: openedAtIso,
    lastClientFamily: classifyMailClientFamily(userAgent),
  };

  store.records[idx] = updated;
  writeTrackingStore(uploadDir, store);
  return { found: true, record: updated };
}

export function getB2BTrackingSummary(uploadDir: string): B2BTrackingSummaryResponse {
  const store = readTrackingStore(uploadDir);
  const campaignsMap: Record<
    string,
    {
      campaignId: string;
      campaignName: string;
      sentCount: number;
      uniqueOpens: number;
      totalOpens: number;
      lastSentAt?: string;
      lastOpenedAt?: string;
      steps: Map<number, B2BCampaignStepStats>;
    }
  > = {};

  let totalSent = 0;
  let totalUniqueOpens = 0;
  let totalOpens = 0;

  for (const rec of store.records) {
    totalSent += 1;
    const isOpened = (rec.openCount || 0) > 0;
    if (isOpened) totalUniqueOpens += 1;
    totalOpens += rec.openCount || 0;

    if (!campaignsMap[rec.campaignId]) {
      campaignsMap[rec.campaignId] = {
        campaignId: rec.campaignId,
        campaignName: rec.campaignName,
        sentCount: 0,
        uniqueOpens: 0,
        totalOpens: 0,
        steps: new Map(),
      };
    }

    const bucket = campaignsMap[rec.campaignId];
    bucket.campaignName = rec.campaignName || bucket.campaignName;
    bucket.sentCount += 1;
    if (isOpened) bucket.uniqueOpens += 1;
    bucket.totalOpens += rec.openCount || 0;
    if (!bucket.lastSentAt || rec.sentAt > bucket.lastSentAt) {
      bucket.lastSentAt = rec.sentAt;
    }
    if (rec.lastOpenedAt && (!bucket.lastOpenedAt || rec.lastOpenedAt > bucket.lastOpenedAt)) {
      bucket.lastOpenedAt = rec.lastOpenedAt;
    }

    const stepKey = rec.stepOrder || 1;
    const stepBucket = bucket.steps.get(stepKey) || {
      stepOrder: stepKey,
      stepTitle: rec.stepTitle || `Etapa ${stepKey}`,
      sentCount: 0,
      uniqueOpens: 0,
      totalOpens: 0,
      openRatePct: 0,
    };
    stepBucket.sentCount += 1;
    if (isOpened) stepBucket.uniqueOpens += 1;
    stepBucket.totalOpens += rec.openCount || 0;
    stepBucket.openRatePct = computeOpenRatePercentage(
      stepBucket.uniqueOpens,
      stepBucket.sentCount,
    );
    bucket.steps.set(stepKey, stepBucket);
  }

  const campaigns: Record<string, B2BCampaignTrackingStats> = {};
  for (const [id, b] of Object.entries(campaignsMap)) {
    campaigns[id] = {
      campaignId: b.campaignId,
      campaignName: b.campaignName,
      sentCount: b.sentCount,
      uniqueOpens: b.uniqueOpens,
      totalOpens: b.totalOpens,
      openRatePct: computeOpenRatePercentage(b.uniqueOpens, b.sentCount),
      lastSentAt: b.lastSentAt,
      lastOpenedAt: b.lastOpenedAt,
      byStep: Array.from(b.steps.values()).sort((a, bStep) => a.stepOrder - bStep.stepOrder),
    };
  }

  const recentDeliveries = [...store.records]
    .sort((a, b) => (b.sentAt || '').localeCompare(a.sentAt || ''))
    .slice(0, 120);

  return {
    ok: true,
    totals: {
      sentCount: totalSent,
      uniqueOpens: totalUniqueOpens,
      totalOpens,
      openRatePct: computeOpenRatePercentage(totalUniqueOpens, totalSent),
    },
    campaigns,
    recentDeliveries,
  };
}
