import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  COLLECTION_TABLE_MAP,
  buildSupabaseRow,
  extractDomainDoc,
  normalizeMigrationImportPayload,
  resolveCollectionMeta,
  type LogicalCollection,
} from './supabaseDb';
import {
  SUPABASE_REQUIRED_BUCKETS,
  SUPABASE_REQUIRED_TABLES,
} from '../data/supabaseTables';

const SUPABASE_SCHEMA_SQL = fs.readFileSync(
  path.resolve(process.cwd(), 'supabase', 'schema.sql'),
  'utf8',
);

test('supabaseDb — Schema mapping, row builders, and Firestore migration import normalizer', async (t) => {
  await t.test('maps every LogicalCollection to a required table in SUPABASE_REQUIRED_TABLES', () => {
    const entries = Object.entries(COLLECTION_TABLE_MAP) as Array<
      [LogicalCollection, { table: string; pkColumn: 'id' | 'key' }]
    >;
    assert.equal(entries.length, 38);
    assert.equal(SUPABASE_REQUIRED_TABLES.length, 38);

    const requiredSet = new Set<string>(SUPABASE_REQUIRED_TABLES);
    for (const [col, meta] of entries) {
      assert.equal(requiredSet.has(meta.table), true, `Missing table ${meta.table} for collection ${col}`);
      assert.equal(resolveCollectionMeta(col).table, meta.table);
    }
    assert.throws(() => resolveCollectionMeta('unknownCollection'), /Coleção desconhecida/);
  });

  await t.test('schema SQL declares all 38 tables and both Storage buckets', () => {
    for (const table of SUPABASE_REQUIRED_TABLES) {
      assert.equal(
        SUPABASE_SCHEMA_SQL.includes(`public.${table}`),
        true,
        `SQL schema must define public.${table}`,
      );
    }
    for (const bucket of SUPABASE_REQUIRED_BUCKETS) {
      assert.equal(
        SUPABASE_SCHEMA_SQL.includes(`'${bucket}'`),
        true,
        `SQL schema must seed bucket ${bucket}`,
      );
    }
  });

  await t.test('buildSupabaseRow populates indexed PostgreSQL columns + round-trips via extractDomainDoc', () => {
    const configRow = buildSupabaseRow('config', 'empresa', {
      nome_empresa: 'D&M Integra Chile',
      whatsapp: '+56900000000',
    });
    assert.equal(configRow.key, 'empresa');
    assert.equal(configRow.is_public, true);
    const extractedCfg = extractDomainDoc<Record<string, unknown>>(configRow);
    assert.equal(extractedCfg?.nome_empresa, 'D&M Integra Chile');

    const privateCfgRow = buildSupabaseRow('config', 'bancario', { dados_bancarios_br: 'Banco X' });
    assert.equal(privateCfgRow.key, 'bancario');
    assert.equal(privateCfgRow.is_public, false);

    const userRow = buildSupabaseRow('users', 'uid_001', {
      email: '  DeivisonJoaquim@GMAIL.com ',
      nome: 'Deivison',
      role: 'admin',
      status: 'ativo',
      clientId: 'cli_123',
    });
    assert.equal(userRow.id, 'uid_001');
    assert.equal(userRow.email, 'deivisonjoaquim@gmail.com');
    assert.equal(userRow.role, 'admin');
    assert.equal(userRow.client_id, 'cli_123');
    const extractedUser = extractDomainDoc<Record<string, unknown>>(userRow);
    assert.equal(extractedUser?.uid, 'uid_001');
    assert.equal(extractedUser?.role, 'admin');

    const caseDocRow = buildSupabaseRow('caseDocuments', 'doc_99', {
      caseId: 'case_1',
      clientId: 'cli_1',
      status: 'Aprovado',
      storagePath: 'client_docs/cli_1/case_1/doc_99/file.pdf',
      nomeDocumento: 'Passaporte',
    });
    assert.equal(caseDocRow.case_id, 'case_1');
    assert.equal(caseDocRow.client_id, 'cli_1');
    assert.equal(caseDocRow.storage_path, 'client_docs/cli_1/case_1/doc_99/file.pdf');
    const extractedDoc = extractDomainDoc<Record<string, unknown>>(caseDocRow);
    assert.equal(extractedDoc?.id, 'doc_99');
    assert.equal(extractedDoc?.nomeDocumento, 'Passaporte');
  });

  await t.test('normalizeMigrationImportPayload supports backup bundles, flat objects, and ignores metadata keys', () => {
    const bundle = {
      manifest: { backupId: 'bkp_1' },
      exportedAt: '2026-12-01T00:00:00.000Z',
      collections: {
        clients: [
          { id: 'cli_1', nomeCompleto: 'Maria Silva', email: 'maria@example.com' },
          { id: 'cli_2', nomeCompleto: 'João Souza', email: 'joao@example.com' },
        ],
        config: {
          empresa: { nome_empresa: 'D&M Integra Chile' },
        },
        users: [{ uid: 'u_admin', email: 'deivisonjoaquim@gmail.com', role: 'admin' }],
        unknownLegacyCol: [{ id: 'x1' }],
      },
    };

    const res = normalizeMigrationImportPayload(bundle);
    assert.equal(res.totalRecords, 4);
    assert.equal(res.collections.clients?.length, 2);
    assert.equal(res.collections.config?.length, 1);
    assert.equal(res.collections.config?.[0].id, 'empresa');
    assert.equal(res.collections.users?.[0].id, 'u_admin');
    assert.deepEqual(res.ignoredKeys, ['unknownLegacyCol']);
  });

  await t.test('normalizeMigrationImportPayload rejects invalid empty input', () => {
    assert.throws(() => normalizeMigrationImportPayload(null), /vazio ou em formato inválido/);
    assert.throws(() => normalizeMigrationImportPayload('not-an-object'), /vazio ou em formato inválido/);
  });
});
