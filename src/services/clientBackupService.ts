import { auth, handleFirestoreError, OperationType } from '../firebase';
import {
  sbBatchUpsert,
  sbDeleteDoc,
  sbDeleteMany,
  sbGetDoc,
  sbListDocs,
  sbPatchDoc,
  sbUpsertDoc,
} from '../lib/supabaseDb';
import type {
  BackupAutomationPolicy,
  BackupCollectionKey,
  BackupIntegrityResult,
  BackupTriggerType,
  ClientBackupChunk,
  ClientBackupSnapshot,
  UserProfile,
} from '../types/domain';
import { registrarAuditoria } from '../utils/audit';
import {
  buildBackupArtifact,
  computeExpiredBackupIds,
  computeNextBackupRunAt,
  DEFAULT_BACKUP_POLICY,
  getCollectionsForBackupPolicy,
  reassembleBackupCollections,
  verifyBackupIntegrity,
} from '../utils/clientBackupEngine';
import {
  devE2eDeleteDocument,
  devE2eSaveDocument,
  getDevE2eDataset,
  isDevE2eActive,
} from '../utils/devE2eBridge';
import { sanitizeFirestoreData } from '../utils/firestoreUtils';

const BACKUP_POLICY_PATH = 'config/backupPolicy';
const BACKUP_COLLECTION = 'clientBackups';

function makeBackupId(trigger: BackupTriggerType): string {
  const stamp = new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14);
  const rand = Math.random().toString(36).slice(2, 6);
  const prefix = trigger === 'scheduled_auto' ? 'bkp_auto' : trigger === 'cloud_function' ? 'bkp_fn' : 'bkp_man';
  return `${prefix}_${stamp}_${rand}`;
}

function getE2ePolicy(): BackupAutomationPolicy {
  const ds = getDevE2eDataset();
  const list = (ds.backupPolicy as BackupAutomationPolicy[] | undefined) || [];
  if (list.length > 0) return list[0];
  return {
    ...DEFAULT_BACKUP_POLICY,
    nextScheduledRunAt: computeNextBackupRunAt(DEFAULT_BACKUP_POLICY),
    updatedAt: new Date().toISOString(),
  };
}

export async function fetchBackupPolicyAdmin(): Promise<BackupAutomationPolicy> {
  if (import.meta.env.DEV && isDevE2eActive()) {
    return getE2ePolicy();
  }
  try {
    const raw = await sbGetDoc<Partial<BackupAutomationPolicy>>('config', 'backupPolicy');
    if (!raw) {
      const next = computeNextBackupRunAt(DEFAULT_BACKUP_POLICY);
      return {
        ...DEFAULT_BACKUP_POLICY,
        nextScheduledRunAt: next,
        updatedAt: new Date().toISOString(),
      };
    }
    return {
      enabled: raw.enabled ?? DEFAULT_BACKUP_POLICY.enabled,
      frequency: raw.frequency || DEFAULT_BACKUP_POLICY.frequency,
      preferredHourBr: Number.isFinite(raw.preferredHourBr) ? Number(raw.preferredHourBr) : 3,
      retentionCount: Number.isFinite(raw.retentionCount) ? Number(raw.retentionCount) : 14,
      includeFinancials: raw.includeFinancials ?? true,
      ...(raw.lastRunAt ? { lastRunAt: raw.lastRunAt } : {}),
      ...(raw.lastBackupId ? { lastBackupId: raw.lastBackupId } : {}),
      ...(raw.lastStatus ? { lastStatus: raw.lastStatus } : {}),
      ...(raw.lastError ? { lastError: raw.lastError } : {}),
      nextScheduledRunAt:
        raw.nextScheduledRunAt ||
        computeNextBackupRunAt({
          frequency: raw.frequency || DEFAULT_BACKUP_POLICY.frequency,
          lastRunAt: raw.lastRunAt,
          preferredHourBr: Number.isFinite(raw.preferredHourBr) ? Number(raw.preferredHourBr) : 3,
        }),
      ...(raw.updatedByUid ? { updatedByUid: raw.updatedByUid } : {}),
      ...(raw.updatedByEmail ? { updatedByEmail: raw.updatedByEmail } : {}),
      updatedAt: raw.updatedAt || new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, BACKUP_POLICY_PATH);
  }
}

export async function saveBackupPolicyAdmin(
  policy: BackupAutomationPolicy,
  actor?: UserProfile | null,
): Promise<BackupAutomationPolicy> {
  const nowIso = new Date().toISOString();
  const safePolicy: BackupAutomationPolicy = sanitizeFirestoreData({
    enabled: Boolean(policy.enabled),
    frequency: policy.frequency,
    preferredHourBr: Math.min(23, Math.max(0, Math.floor(Number(policy.preferredHourBr) || 3))),
    retentionCount: Math.min(90, Math.max(1, Math.floor(Number(policy.retentionCount) || 14))),
    includeFinancials: Boolean(policy.includeFinancials),
    ...(policy.lastRunAt ? { lastRunAt: policy.lastRunAt } : {}),
    ...(policy.lastBackupId ? { lastBackupId: policy.lastBackupId } : {}),
    ...(policy.lastStatus ? { lastStatus: policy.lastStatus } : {}),
    ...(policy.lastError ? { lastError: policy.lastError.slice(0, 500) } : {}),
    nextScheduledRunAt: computeNextBackupRunAt(policy),
    updatedByUid: actor?.uid || auth.currentUser?.uid || 'admin',
    updatedByEmail: actor?.email || auth.currentUser?.email || 'admin',
    updatedAt: nowIso,
  });

  if (import.meta.env.DEV && isDevE2eActive()) {
    devE2eSaveDocument('backupPolicy', 'backupPolicy', safePolicy as unknown as Record<string, unknown>);
    return safePolicy;
  }

  try {
    await sbUpsertDoc('config', 'backupPolicy', safePolicy as unknown as Record<string, unknown>);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, BACKUP_POLICY_PATH);
  }

  if (actor) {
    await registrarAuditoria(
      'atualizar_politica_backup',
      'config',
      'backupPolicy',
      'politica',
      null,
      `Política de backup ${safePolicy.enabled ? 'ativada' : 'pausada'} (${safePolicy.frequency}, retenção ${safePolicy.retentionCount})`,
      actor.role,
    ).catch(() => undefined);
  }

  return safePolicy;
}

export async function fetchClientBackupsAdmin(): Promise<ClientBackupSnapshot[]> {
  if (import.meta.env.DEV && isDevE2eActive()) {
    const ds = getDevE2eDataset();
    const list = (ds.clientBackups as ClientBackupSnapshot[] | undefined) || [];
    return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  try {
    return await sbListDocs<ClientBackupSnapshot>(BACKUP_COLLECTION, [], {
      orderBy: { column: 'created_at', ascending: false },
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, BACKUP_COLLECTION);
  }
}

export async function fetchClientBackupChunksAdmin(backupId: string): Promise<ClientBackupChunk[]> {
  if (import.meta.env.DEV && isDevE2eActive()) {
    const ds = getDevE2eDataset();
    const list = (ds.clientBackupChunks as ClientBackupChunk[] | undefined) || [];
    return list
      .filter((c) => c.backupId === backupId)
      .sort((a, b) => a.chunkIndex - b.chunkIndex);
  }

  const chunksPath = `${BACKUP_COLLECTION}/${backupId}/chunks`;
  try {
    return await sbListDocs<ClientBackupChunk>(
      'clientBackupChunks',
      [{ column: 'backup_id', value: backupId }],
      { orderBy: { column: 'chunk_index', ascending: true } },
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, chunksPath);
  }
}

async function readCollectionForBackup(
  collectionName: BackupCollectionKey,
): Promise<Array<Record<string, unknown>>> {
  if (import.meta.env.DEV && isDevE2eActive()) {
    const ds = getDevE2eDataset();
    const list = (ds[collectionName] as Array<Record<string, unknown>> | undefined) || [];
    return list.map((item, idx) => ({ ...item, id: String(item.id || `${collectionName}_${idx}`) }));
  }

  try {
    return await sbListDocs<Record<string, unknown>>(collectionName);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, collectionName);
  }
}

export async function deleteClientBackupAdmin(
  backupId: string,
  actor?: UserProfile | null,
): Promise<void> {
  if (import.meta.env.DEV && isDevE2eActive()) {
    const ds = getDevE2eDataset();
    const chunks = (ds.clientBackupChunks as ClientBackupChunk[] | undefined) || [];
    chunks
      .filter((c) => c.backupId === backupId)
      .forEach((c) => devE2eDeleteDocument('clientBackupChunks', c.id));
    devE2eDeleteDocument('clientBackups', backupId);
    return;
  }

  const chunks = await fetchClientBackupChunksAdmin(backupId);

  try {
    if (chunks.length > 0) {
      await sbDeleteMany(
        'clientBackupChunks',
        chunks.map((c) => c.id),
      );
    }
    await sbDeleteDoc(BACKUP_COLLECTION, backupId);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${BACKUP_COLLECTION}/${backupId}`);
  }

  if (actor) {
    await registrarAuditoria(
      'excluir_backup_clientes',
      BACKUP_COLLECTION,
      backupId,
      'snapshot',
      backupId,
      `Snapshot de backup ${backupId} removido`,
      actor.role,
    ).catch(() => undefined);
  }
}

export async function runClientDataBackupNow(input: {
  triggerType: BackupTriggerType;
  actor: UserProfile;
  policy: BackupAutomationPolicy;
  notes?: string;
}): Promise<{
  manifest: ClientBackupSnapshot;
  updatedPolicy: BackupAutomationPolicy;
  prunedIds: string[];
}> {
  const collectionsIncluded = getCollectionsForBackupPolicy(input.policy);
  const datasets: Partial<Record<BackupCollectionKey, Array<Record<string, unknown>>>> = {};

  for (const colName of collectionsIncluded) {
    datasets[colName] = await readCollectionForBackup(colName);
  }

  const backupId = makeBackupId(input.triggerType);
  const createdAt = new Date().toISOString();
  const actorUid = auth.currentUser?.uid || input.actor.uid;
  const actorEmail = auth.currentUser?.email || input.actor.email;

  const artifact = await buildBackupArtifact({
    backupId,
    triggerType: input.triggerType,
    datasets,
    collectionsIncluded,
    createdByUid: actorUid,
    createdByEmail: actorEmail,
    createdAt,
    notes: input.notes,
  });

  if (import.meta.env.DEV && isDevE2eActive()) {
    devE2eSaveDocument('clientBackups', backupId, artifact.manifest as unknown as Record<string, unknown>);
    for (const ch of artifact.chunks) {
      devE2eSaveDocument('clientBackupChunks', `${backupId}__${ch.id}`, ch as unknown as Record<string, unknown>);
    }
  } else {
    try {
      await sbUpsertDoc(
        BACKUP_COLLECTION,
        backupId,
        sanitizeFirestoreData(artifact.manifest) as unknown as Record<string, unknown>,
      );

      const chunkRecords = artifact.chunks.map((ch) => {
        const uniqueChunkId = ch.id.startsWith(`${backupId}__`) ? ch.id : `${backupId}__${ch.id}`;
        return {
          id: uniqueChunkId,
          data: sanitizeFirestoreData({ ...ch, id: uniqueChunkId }) as unknown as Record<string, unknown>,
        };
      });
      await sbBatchUpsert('clientBackupChunks', chunkRecords);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `${BACKUP_COLLECTION}/${backupId}`);
    }
  }

  const updatedPolicy = await saveBackupPolicyAdmin(
    {
      ...input.policy,
      lastRunAt: createdAt,
      lastBackupId: backupId,
      lastStatus: 'completed',
      lastError: undefined,
    },
    input.actor,
  );

  const allBackups = await fetchClientBackupsAdmin();
  const prunedIds = computeExpiredBackupIds(allBackups, updatedPolicy.retentionCount);
  for (const expiredId of prunedIds) {
    if (expiredId !== backupId) {
      await deleteClientBackupAdmin(expiredId, input.actor).catch(() => undefined);
    }
  }

  await registrarAuditoria(
    input.triggerType === 'scheduled_auto' ? 'backup_automatico_clientes' : 'backup_manual_clientes',
    BACKUP_COLLECTION,
    backupId,
    'snapshot',
    null,
    `Backup ${backupId}: ${artifact.manifest.totalRecords} registros em ${artifact.manifest.chunkCount} bloco(s) · SHA-256 ${artifact.manifest.integrityHashSha256.slice(0, 12)}`,
    input.actor.role,
  ).catch(() => undefined);

  return { manifest: artifact.manifest, updatedPolicy, prunedIds };
}

export async function verifyClientBackupIntegrityAdmin(
  snapshot: ClientBackupSnapshot,
  actor?: UserProfile | null,
): Promise<{ result: BackupIntegrityResult; updatedSnapshot: ClientBackupSnapshot }> {
  const chunks = await fetchClientBackupChunksAdmin(snapshot.id);
  const result = await verifyBackupIntegrity(snapshot, chunks);
  const nowIso = new Date().toISOString();
  const nextStatus = result.valid ? 'verified' : 'failed';

  const updatedSnapshot: ClientBackupSnapshot = {
    ...snapshot,
    status: nextStatus,
    verifiedAt: nowIso,
    updatedAt: nowIso,
  };

  if (import.meta.env.DEV && isDevE2eActive()) {
    devE2eSaveDocument('clientBackups', snapshot.id, updatedSnapshot as unknown as Record<string, unknown>);
  } else {
    try {
      await sbPatchDoc(BACKUP_COLLECTION, snapshot.id, {
        status: nextStatus,
        verifiedAt: nowIso,
        updatedAt: nowIso,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `${BACKUP_COLLECTION}/${snapshot.id}`);
    }
  }

  if (actor) {
    await registrarAuditoria(
      'verificar_integridade_backup',
      BACKUP_COLLECTION,
      snapshot.id,
      'integrityHashSha256',
      snapshot.status,
      `Verificação SHA-256 ${result.valid ? 'Íntegro' : result.status}: ${result.verifiedChunks}/${result.expectedChunks} blocos`,
      actor.role,
    ).catch(() => undefined);
  }

  return { result, updatedSnapshot };
}

export async function togglePinClientBackupAdmin(
  snapshot: ClientBackupSnapshot,
  pinned: boolean,
  actor?: UserProfile | null,
): Promise<ClientBackupSnapshot> {
  const nowIso = new Date().toISOString();
  const updated: ClientBackupSnapshot = {
    ...snapshot,
    pinned,
    updatedAt: nowIso,
  };

  if (import.meta.env.DEV && isDevE2eActive()) {
    devE2eSaveDocument('clientBackups', snapshot.id, updated as unknown as Record<string, unknown>);
    return updated;
  }

  try {
    await sbPatchDoc(BACKUP_COLLECTION, snapshot.id, {
      pinned,
      updatedAt: nowIso,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `${BACKUP_COLLECTION}/${snapshot.id}`);
  }

  if (actor) {
    await registrarAuditoria(
      pinned ? 'proteger_backup_clientes' : 'desproteger_backup_clientes',
      BACKUP_COLLECTION,
      snapshot.id,
      'pinned',
      snapshot.pinned,
      pinned
        ? `Snapshot ${snapshot.id} fixado contra expiração automática`
        : `Proteção de retenção removida do snapshot ${snapshot.id}`,
      actor.role,
    ).catch(() => undefined);
  }

  return updated;
}

export async function exportClientBackupBundleAdmin(
  snapshot: ClientBackupSnapshot,
): Promise<{ filename: string; integrity: BackupIntegrityResult; jsonContent: string }> {
  const chunks = await fetchClientBackupChunksAdmin(snapshot.id);
  const integrity = await verifyBackupIntegrity(snapshot, chunks);
  const collections = reassembleBackupCollections(chunks);

  const bundle = {
    manifest: snapshot,
    integrityCheck: integrity,
    exportedAt: new Date().toISOString(),
    collections,
  };

  const jsonContent = JSON.stringify(bundle, null, 2);
  const filename = `dm-integra-backup-${snapshot.id}.json`;

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return { filename, integrity, jsonContent };
}
