import type {
  BackupAutomationPolicy,
  BackupCollectionKey,
  BackupFrequency,
  BackupIntegrityResult,
  ClientBackupChunk,
  ClientBackupSnapshot,
} from '../types/domain';

export const BACKUP_SCHEMA_VERSION = 1;
export const MAX_BACKUP_CHUNK_BYTES = 580_000;
export const MAX_INLINE_DATA_URL_CHARS = 4_096;

export const CORE_IMMIGRATION_COLLECTIONS: BackupCollectionKey[] = [
  'clients',
  'dependents',
  'cases',
  'caseDocuments',
  'deadlines',
  'viabilityAssessments',
  'generatedDocuments',
];

export const FINANCIAL_BACKUP_COLLECTIONS: BackupCollectionKey[] = [
  'caseFinancials',
  'financialRecords',
];

export const DEFAULT_BACKUP_POLICY: BackupAutomationPolicy = {
  enabled: false,
  frequency: 'daily',
  preferredHourBr: 3,
  retentionCount: 14,
  includeFinancials: true,
  updatedAt: new Date(0).toISOString(),
};

export function getCollectionsForBackupPolicy(
  policy: Pick<BackupAutomationPolicy, 'includeFinancials'>,
): BackupCollectionKey[] {
  return policy.includeFinancials
    ? [...CORE_IMMIGRATION_COLLECTIONS, ...FINANCIAL_BACKUP_COLLECTIONS]
    : [...CORE_IMMIGRATION_COLLECTIONS];
}

export function getFrequencyIntervalMs(frequency: BackupFrequency): number {
  switch (frequency) {
    case 'every_6h':
      return 6 * 60 * 60 * 1000;
    case 'every_12h':
      return 12 * 60 * 60 * 1000;
    case 'weekly':
      return 7 * 24 * 60 * 60 * 1000;
    case 'daily':
    default:
      return 24 * 60 * 60 * 1000;
  }
}

export function computeNextBackupRunAt(
  policy: Pick<BackupAutomationPolicy, 'frequency' | 'lastRunAt' | 'preferredHourBr'>,
  now: Date = new Date(),
): string {
  const intervalMs = getFrequencyIntervalMs(policy.frequency);
  const lastMs = policy.lastRunAt ? Date.parse(policy.lastRunAt) : Number.NaN;
  if (Number.isFinite(lastMs)) {
    const nextFromLast = lastMs + intervalMs;
    if (nextFromLast > now.getTime()) {
      return new Date(nextFromLast).toISOString();
    }
    return new Date(now.getTime() + intervalMs).toISOString();
  }
  const safeHourBr = Math.min(23, Math.max(0, Math.floor(Number(policy.preferredHourBr) || 3)));
  // America/Sao_Paulo is UTC-3 (standard year-round since 2019)
  const utcHour = (safeHourBr + 3) % 24;
  const candidate = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), utcHour, 0, 0, 0),
  );
  if (candidate.getTime() <= now.getTime()) {
    candidate.setTime(candidate.getTime() + intervalMs);
  }
  return candidate.toISOString();
}

export function isBackupDue(
  policy: Pick<BackupAutomationPolicy, 'enabled' | 'frequency' | 'lastRunAt' | 'nextScheduledRunAt'>,
  now: Date = new Date(),
): boolean {
  if (!policy.enabled) return false;
  const nowMs = now.getTime();
  const lastMs = policy.lastRunAt ? Date.parse(policy.lastRunAt) : Number.NaN;
  if (!Number.isFinite(lastMs)) {
    return true;
  }
  const intervalMs = getFrequencyIntervalMs(policy.frequency);
  if (nowMs - lastMs >= intervalMs) {
    return true;
  }
  if (policy.nextScheduledRunAt) {
    const nextMs = Date.parse(policy.nextScheduledRunAt);
    if (Number.isFinite(nextMs) && nowMs >= nextMs) {
      return true;
    }
  }
  return false;
}

export function canonicalizeValue(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((item) => canonicalizeValue(item));
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(obj).sort()) {
      const v = obj[key];
      if (v !== undefined) {
        sorted[key] = canonicalizeValue(v);
      }
    }
    return sorted;
  }
  return value;
}

export function canonicalStringify(value: unknown): string {
  return JSON.stringify(canonicalizeValue(value));
}

function utf8Bytes(input: string): Uint8Array {
  return new TextEncoder().encode(input);
}

export function byteLengthUtf8(input: string): number {
  return utf8Bytes(input).byteLength;
}

/**
 * Pure SHA-256 implementation using Web Crypto API (supported in modern browsers and Node 18+).
 */
export async function computeSha256Hex(input: string): Promise<string> {
  const data = utf8Bytes(input);
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('Web Crypto SubtleCrypto indisponível para validação SHA-256.');
  }
  const digest = await subtle.digest('SHA-256', data as BufferSource);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Sanitizes records before backup by replacing oversized inline base64 data URLs
 * with a deterministic SHA-256 reference marker so Firestore's 1MB limit is never exceeded
 * while keeping cryptographic traceability of every attached document/signature.
 */
export async function sanitizeBackupRecord(
  record: Record<string, unknown>,
  maxInlineChars: number = MAX_INLINE_DATA_URL_CHARS,
): Promise<{ record: Record<string, unknown>; omittedInlineBlobs: number }> {
  let omittedInlineBlobs = 0;

  async function walk(val: unknown): Promise<unknown> {
    if (typeof val === 'string') {
      if (val.length > maxInlineChars && /^data:[a-z0-9.+-]+\/[a-z0-9.+-]+;base64,/i.test(val)) {
        omittedInlineBlobs += 1;
        const hash = await computeSha256Hex(val);
        const mime = val.slice(5, val.indexOf(';'));
        return `[OMITTED_INLINE_BLOB:${mime}:len=${val.length}:sha256=${hash.slice(0, 16)}]`;
      }
      return val;
    }
    if (Array.isArray(val)) {
      const out: unknown[] = [];
      for (const item of val) {
        out.push(await walk(item));
      }
      return out;
    }
    if (val && typeof val === 'object') {
      const obj = val as Record<string, unknown>;
      const out: Record<string, unknown> = {};
      for (const key of Object.keys(obj).sort()) {
        const nextVal = obj[key];
        if (nextVal !== undefined) {
          out[key] = await walk(nextVal);
        }
      }
      return out;
    }
    return val;
  }

  const sanitized = (await walk(record)) as Record<string, unknown>;
  return { record: sanitized, omittedInlineBlobs };
}

export interface BuiltBackupArtifact {
  manifest: ClientBackupSnapshot;
  chunks: ClientBackupChunk[];
}

export async function buildBackupArtifact(input: {
  backupId: string;
  triggerType: ClientBackupSnapshot['triggerType'];
  datasets: Partial<Record<BackupCollectionKey, Array<Record<string, unknown>>>>;
  collectionsIncluded: BackupCollectionKey[];
  createdByUid: string;
  createdByEmail: string;
  createdAt?: string;
  notes?: string;
  maxChunkBytes?: number;
}): Promise<BuiltBackupArtifact> {
  const createdAt = input.createdAt || new Date().toISOString();
  const maxChunkBytes = Math.min(MAX_BACKUP_CHUNK_BYTES, Math.max(4_096, input.maxChunkBytes || MAX_BACKUP_CHUNK_BYTES));
  const countsByCollection: Record<string, number> = {};
  const chunks: ClientBackupChunk[] = [];
  let totalRecords = 0;
  let totalBytes = 0;
  let omittedInlineBlobs = 0;
  let chunkIndex = 0;

  const pushChunk = async (
    collectionName: BackupCollectionKey,
    records: Array<Record<string, unknown>>,
  ) => {
    const payload = canonicalStringify({ collection: collectionName, records });
    const bytes = byteLengthUtf8(payload);
    const chunkHashSha256 = await computeSha256Hex(payload);
    const id = `chunk_${String(chunkIndex).padStart(4, '0')}`;
    chunks.push({
      id,
      backupId: input.backupId,
      chunkIndex,
      collectionName,
      recordCount: records.length,
      byteLength: bytes,
      chunkHashSha256,
      payload,
      createdAt,
    });
    totalBytes += bytes;
    chunkIndex += 1;
  };

  for (const colName of input.collectionsIncluded) {
    const rawList = Array.isArray(input.datasets[colName]) ? input.datasets[colName]! : [];
    const sortedRaw = [...rawList].sort((a, b) => String(a.id || '').localeCompare(String(b.id || '')));
    countsByCollection[colName] = sortedRaw.length;
    totalRecords += sortedRaw.length;

    const sanitizedList: Array<Record<string, unknown>> = [];
    for (const item of sortedRaw) {
      const cleaned = await sanitizeBackupRecord(item);
      omittedInlineBlobs += cleaned.omittedInlineBlobs;
      sanitizedList.push(cleaned.record);
    }

    if (sanitizedList.length === 0) {
      await pushChunk(colName, []);
      continue;
    }

    let batch: Array<Record<string, unknown>> = [];
    for (const rec of sanitizedList) {
      const candidateBatch = [...batch, rec];
      const candidatePayload = canonicalStringify({ collection: colName, records: candidateBatch });
      if (batch.length > 0 && byteLengthUtf8(candidatePayload) > maxChunkBytes) {
        await pushChunk(colName, batch);
        batch = [rec];
      } else {
        batch = candidateBatch;
      }
    }
    if (batch.length > 0) {
      await pushChunk(colName, batch);
    }
  }

  const manifestHashSource = chunks
    .map((c) => `${c.chunkIndex}:${c.collectionName}:${c.recordCount}:${c.chunkHashSha256}`)
    .join('\n');
  const integrityHashSha256 = await computeSha256Hex(manifestHashSource);

  const manifest: ClientBackupSnapshot = {
    id: input.backupId,
    triggerType: input.triggerType,
    status: 'completed',
    schemaVersion: BACKUP_SCHEMA_VERSION,
    collectionsIncluded: [...input.collectionsIncluded],
    countsByCollection,
    totalRecords,
    totalBytes,
    chunkCount: chunks.length,
    omittedInlineBlobs,
    integrityAlgorithm: 'SHA-256',
    integrityHashSha256,
    pinned: false,
    ...(input.notes ? { notes: input.notes.slice(0, 400) } : {}),
    createdByUid: input.createdByUid,
    createdByEmail: input.createdByEmail,
    createdAt,
    updatedAt: createdAt,
  };

  return { manifest, chunks };
}

export async function verifyBackupIntegrity(
  manifest: Pick<ClientBackupSnapshot, 'chunkCount' | 'integrityHashSha256'>,
  chunks: ClientBackupChunk[],
): Promise<BackupIntegrityResult> {
  const byIndex = new Map<number, ClientBackupChunk>();
  for (const ch of chunks) {
    byIndex.set(ch.chunkIndex, ch);
  }

  const missingChunkIndexes: number[] = [];
  const corruptedChunkIds: string[] = [];
  const orderedLines: string[] = [];
  let verifiedChunks = 0;

  for (let i = 0; i < manifest.chunkCount; i++) {
    const ch = byIndex.get(i);
    if (!ch) {
      missingChunkIndexes.push(i);
      continue;
    }
    const recomputedChunkHash = await computeSha256Hex(ch.payload);
    if (recomputedChunkHash !== ch.chunkHashSha256) {
      corruptedChunkIds.push(ch.id);
    } else {
      verifiedChunks += 1;
    }
    orderedLines.push(`${ch.chunkIndex}:${ch.collectionName}:${ch.recordCount}:${recomputedChunkHash}`);
  }

  const computedManifestHash = await computeSha256Hex(orderedLines.join('\n'));
  if (missingChunkIndexes.length > 0) {
    return {
      valid: false,
      status: 'incomplete',
      expectedManifestHash: manifest.integrityHashSha256,
      computedManifestHash,
      verifiedChunks,
      expectedChunks: manifest.chunkCount,
      corruptedChunkIds,
      missingChunkIndexes,
    };
  }

  const valid =
    corruptedChunkIds.length === 0 && computedManifestHash === manifest.integrityHashSha256;

  return {
    valid,
    status: valid ? 'valid' : 'corrupted',
    expectedManifestHash: manifest.integrityHashSha256,
    computedManifestHash,
    verifiedChunks,
    expectedChunks: manifest.chunkCount,
    corruptedChunkIds,
    missingChunkIndexes,
  };
}

export function reassembleBackupCollections(
  chunks: ClientBackupChunk[],
): Record<string, Array<Record<string, unknown>>> {
  const sorted = [...chunks].sort((a, b) => a.chunkIndex - b.chunkIndex);
  const collections: Record<string, Array<Record<string, unknown>>> = {};
  for (const ch of sorted) {
    const parsed = JSON.parse(ch.payload) as {
      collection: string;
      records: Array<Record<string, unknown>>;
    };
    const key = parsed.collection || ch.collectionName;
    if (!collections[key]) {
      collections[key] = [];
    }
    if (Array.isArray(parsed.records)) {
      collections[key].push(...parsed.records);
    }
  }
  return collections;
}

/**
 * Selects oldest UNPINNED completed/verified backups to prune once count exceeds retentionCount.
 * Pinned backups are never returned for automatic deletion.
 */
export function computeExpiredBackupIds(
  backups: Array<Pick<ClientBackupSnapshot, 'id' | 'createdAt' | 'pinned' | 'status'>>,
  retentionCount: number,
): string[] {
  const safeRetention = Math.max(1, Math.min(90, Math.floor(retentionCount)));
  const eligible = backups
    .filter((b) => !b.pinned && b.status !== 'failed')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  if (eligible.length <= safeRetention) return [];
  return eligible.slice(safeRetention).map((b) => b.id);
}

export function formatBackupBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
