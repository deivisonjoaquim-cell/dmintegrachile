import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_BACKUP_POLICY,
  buildBackupArtifact,
  computeExpiredBackupIds,
  computeNextBackupRunAt,
  isBackupDue,
  reassembleBackupCollections,
  sanitizeBackupRecord,
  verifyBackupIntegrity,
} from './clientBackupEngine';

test('sanitizeBackupRecord strips oversized inline base64 data URLs with deterministic SHA-256 fingerprint', async () => {
  const fakeBase64 = `data:application/pdf;base64,${'A'.repeat(6000)}`;
  const res1 = await sanitizeBackupRecord({ id: 'doc_1', nomeDocumento: 'Passaporte', arquivoUrl: fakeBase64 });
  const res2 = await sanitizeBackupRecord({ id: 'doc_1', nomeDocumento: 'Passaporte', arquivoUrl: fakeBase64 });

  assert.equal(res1.omittedInlineBlobs, 1);
  assert.match(String(res1.record.arquivoUrl), /^\[OMITTED_INLINE_BLOB:application\/pdf:len=\d+:sha256=[a-f0-9]{16}\]$/);
  assert.equal(res1.record.arquivoUrl, res2.record.arquivoUrl);
  assert.equal(res1.record.nomeDocumento, 'Passaporte');
});

test('buildBackupArtifact splits large collections into bounded chunks and passes verifyBackupIntegrity', async () => {
  const clients = Array.from({ length: 18 }, (_, i) => ({
    id: `cli_${String(i).padStart(2, '0')}`,
    nomeCompleto: `Cliente Teste ${i}`,
    email: `cliente${i}@example.com`,
    observacoes: 'X'.repeat(600),
  }));

  const artifact = await buildBackupArtifact({
    backupId: 'bkp_test_001',
    triggerType: 'scheduled_auto',
    collectionsIncluded: ['clients', 'cases'],
    datasets: {
      clients,
      cases: [{ id: 'case_1', clientId: 'cli_00', titulo: 'Mercosul Chile', etapaPipeline: 3 }],
    },
    createdByUid: 'admin_1',
    createdByEmail: 'deivisonjoaquim@gmail.com',
    maxChunkBytes: 4096,
  });

  assert.equal(artifact.manifest.totalRecords, 19);
  assert.ok(artifact.chunks.length >= 3, 'Expected multiple chunks for bounded payload size');
  assert.equal(artifact.manifest.chunkCount, artifact.chunks.length);
  assert.equal(artifact.manifest.countsByCollection.clients, 18);
  assert.equal(artifact.manifest.countsByCollection.cases, 1);

  const check = await verifyBackupIntegrity(artifact.manifest, artifact.chunks);
  assert.equal(check.valid, true);
  assert.equal(check.status, 'valid');
  assert.equal(check.corruptedChunkIds.length, 0);
  assert.equal(check.missingChunkIndexes.length, 0);

  const reassembled = reassembleBackupCollections(artifact.chunks);
  assert.equal(reassembled.clients.length, 18);
  assert.equal(reassembled.cases.length, 1);
});

test('verifyBackupIntegrity detects tampered payload and missing chunks', async () => {
  const artifact = await buildBackupArtifact({
    backupId: 'bkp_test_002',
    triggerType: 'manual_admin',
    collectionsIncluded: ['clients', 'deadlines'],
    datasets: {
      clients: [{ id: 'cli_1', nomeCompleto: 'Ana Silva', email: 'ana@example.com' }],
      deadlines: [{ id: 'dl_1', titulo: 'Subsanación SERMIG', dataLimite: '2026-12-15' }],
    },
    createdByUid: 'admin_1',
    createdByEmail: 'deivisonjoaquim@gmail.com',
  });

  const tamperedChunks = artifact.chunks.map((c, idx) =>
    idx === 0 ? { ...c, payload: c.payload.replace('Ana Silva', 'Ana Altered') } : c,
  );
  const tamperedResult = await verifyBackupIntegrity(artifact.manifest, tamperedChunks);
  assert.equal(tamperedResult.valid, false);
  assert.equal(tamperedResult.status, 'corrupted');
  assert.deepEqual(tamperedResult.corruptedChunkIds, [artifact.chunks[0].id]);

  const incompleteResult = await verifyBackupIntegrity(artifact.manifest, artifact.chunks.slice(0, 1));
  assert.equal(incompleteResult.valid, false);
  assert.equal(incompleteResult.status, 'incomplete');
  assert.deepEqual(incompleteResult.missingChunkIndexes, [1]);
});

test('isBackupDue and computeNextBackupRunAt respect policy enabled flag and frequency', () => {
  const now = new Date('2026-11-29T12:00:00.000Z');
  assert.equal(
    isBackupDue({ enabled: false, frequency: 'daily', lastRunAt: '2026-11-20T12:00:00.000Z' }, now),
    false,
  );
  assert.equal(
    isBackupDue({ enabled: true, frequency: 'daily', lastRunAt: undefined }, now),
    true,
  );
  assert.equal(
    isBackupDue({ enabled: true, frequency: 'daily', lastRunAt: '2026-11-29T06:00:00.000Z' }, now),
    false,
  );
  assert.equal(
    isBackupDue({ enabled: true, frequency: 'every_6h', lastRunAt: '2026-11-29T05:59:00.000Z' }, now),
    true,
  );

  const next = computeNextBackupRunAt(
    { frequency: 'daily', lastRunAt: '2026-11-29T10:00:00.000Z', preferredHourBr: 3 },
    now,
  );
  assert.equal(next, '2026-11-30T10:00:00.000Z');
});

test('computeExpiredBackupIds prunes oldest unpinned snapshots while never deleting pinned ones', () => {
  const expired = computeExpiredBackupIds(
    [
      { id: 'b5', createdAt: '2026-11-29T03:00:00Z', pinned: false, status: 'verified' },
      { id: 'b4', createdAt: '2026-11-28T03:00:00Z', pinned: false, status: 'completed' },
      { id: 'b3', createdAt: '2026-11-27T03:00:00Z', pinned: true, status: 'verified' },
      { id: 'b2', createdAt: '2026-11-26T03:00:00Z', pinned: false, status: 'completed' },
      { id: 'b1', createdAt: '2026-11-25T03:00:00Z', pinned: false, status: 'completed' },
    ],
    2,
  );
  assert.deepEqual(expired, ['b2', 'b1']);
});

test('DEFAULT_BACKUP_POLICY keeps automatic backup disabled (manual-only)', () => {
  assert.equal(DEFAULT_BACKUP_POLICY.enabled, false);
  assert.equal(isBackupDue(DEFAULT_BACKUP_POLICY, new Date('2026-12-05T12:00:00.000Z')), false);
});
