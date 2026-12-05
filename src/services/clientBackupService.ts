import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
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
import {
  clearBackupPolicyCache,
  loadBackupPolicyCache,
  safeGetDoc,
  saveBackupPolicyCache,
} from '../utils/firestoreQuotaGuard';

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
  const initial: BackupAutomationPolicy = {
    ...DEFAULT_BACKUP_POLICY,
    nextScheduledRunAt: computeNextBackupRunAt(DEFAULT_BACKUP_POLICY),
    updatedAt: new Date().toISOString(),
  };
  return initial;
}

export async function fetchBackupPolicyAdmin(options?: { force?: boolean }): Promise<BackupAutomationPolicy> {
  if (import.meta.env.DEV && isDevE2eActive()) {
    return getE2ePolicy();
  }
  if (!options?.force) {
    const cached = loadBackupPolicyCache<BackupAutomationPolicy>();
    if (cached) return cached;
  }
  try {
    const snap = await safeGetDoc(doc(db, 'config', 'backupPolicy'));
    if (!snap.exists()) {
      const next = computeNextBackupRunAt(DEFAULT_BACKUP_POLICY);
      const fallbackPolicy: BackupAutomationPolicy = {
        ...DEFAULT_BACKUP_POLICY,
        enabled: false,
        nextScheduledRunAt: next,
        updatedAt: new Date().toISOString(),
      };
      saveBackupPolicyCache(fallbackPolicy);
      return fallbackPolicy;
    }
    const raw = snap.data() as Partial<BackupAutomationPolicy>;
    const resolved: BackupAutomationPolicy = {
      enabled: raw.enabled ?? false,
      frequency: raw.frequency || DEFAULT_BACKUP_POLICY.frequency,
      preferredHourBr: Number.isFinite(raw.preferredHourBr) ? Number(raw.preferredHourBr) : 3,
      retentionCount: Number.isFinite(raw.retentionCount) ? Number(raw.retentionCount) : 14,
      includeFinancials: raw.includeFinancials ?? true,
      ...(raw.lastRunAt ? { lastRunAt: raw.lastRunAt } : {}),
      ...(raw.lastBackupId ? { lastBackupId: raw.lastBackupId } : {}),
      ...(raw.lastStatus ? { lastStatus: raw.lastStatus } : {}),
      ...(raw.lastError ? { lastError: raw.lastError } : {}),
      nextScheduledRunAt: raw.nextScheduledRunAt || computeNextBackupRunAt({
        frequency: raw.frequency || DEFAULT_BACKUP_POLICY.frequency,
        lastRunAt: raw.lastRunAt,
        preferredHourBr: Number.isFinite(raw.preferredHourBr) ? Number(raw.preferredHourBr) : 3,
      }),
      ...(raw.updatedByUid ? { updatedByUid: raw.updatedByUid } : {}),
      ...(raw.updatedByEmail ? { updatedByEmail: raw.updatedByEmail } : {}),
      updatedAt: raw.updatedAt || new Date().toISOString(),
    };
    saveBackupPolicyCache(resolved);
    return resolved;
  } catch (err) {
    const staleFallback = loadBackupPolicyCache<BackupAutomationPolicy>(24 * 60 * 60 * 1000);
    if (staleFallback) return staleFallback;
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
    await setDoc(doc(db, 'config', 'backupPolicy'), safePolicy);
    clearBackupPolicyCache();
    saveBackupPolicyCache(safePolicy);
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
    const q = query(collection(db, BACKUP_COLLECTION), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      ...(d.data() as ClientBackupSnapshot),
      id: d.id,
    }));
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
    const q = query(collection(db, BACKUP_COLLECTION, backupId, 'chunks'), orderBy('chunkIndex', 'asc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      ...(d.data() as ClientBackupChunk),
      id: d.id,
    }));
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
    const snap = await getDocs(collection(db, collectionName));
    return snap.docs.map((d) => ({
      ...(d.data() as Record<string, unknown>),
      id: d.id,
    }));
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
  const manifestRef = doc(db, BACKUP_COLLECTION, backupId);

  try {
    // Delete chunks in batches of 400 (Firestore batch limit is 500)
    for (let i = 0; i < chunks.length; i += 400) {
      const batch = writeBatch(db);
      for (const ch of chunks.slice(i, i + 400)) {
        batch.delete(doc(db, BACKUP_COLLECTION, backupId, 'chunks', ch.id));
      }
      await batch.commit();
    }
    await deleteDoc(manifestRef);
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
      // Atomic commit of manifest + first chunk batch (satisfies existsAfter Master Gate in rules)
      const firstBatchChunks = artifact.chunks.slice(0, 350);
      const firstBatch = writeBatch(db);
      firstBatch.set(doc(db, BACKUP_COLLECTION, backupId), sanitizeFirestoreData(artifact.manifest));
      for (const ch of firstBatchChunks) {
        firstBatch.set(
          doc(db, BACKUP_COLLECTION, backupId, 'chunks', ch.id),
          sanitizeFirestoreData(ch),
        );
      }
      await firstBatch.commit();

      // Remaining chunks (if any)
      for (let i = 350; i < artifact.chunks.length; i += 350) {
        const batch = writeBatch(db);
        for (const ch of artifact.chunks.slice(i, i + 350)) {
          batch.set(
            doc(db, BACKUP_COLLECTION, backupId, 'chunks', ch.id),
            sanitizeFirestoreData(ch),
          );
        }
        await batch.commit();
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `${BACKUP_COLLECTION}/${backupId}`);
    }
  }

  // Update policy with lastRunAt, lastBackupId, and nextScheduledRunAt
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

  // Enforce retention policy on unpinned snapshots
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
      await updateDoc(doc(db, BACKUP_COLLECTION, snapshot.id), {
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
    await updateDoc(doc(db, BACKUP_COLLECTION, snapshot.id), {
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
