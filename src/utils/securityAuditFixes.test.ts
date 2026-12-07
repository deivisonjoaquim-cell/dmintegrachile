import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canQueryCollection,
  canReadDocument,
  canWriteDocument,
  type DbActorContext,
} from '../../server/localDbAuthz.ts';
import type { LocalDocRecord, LocalSqliteStore } from '../../server/localSqliteDb.ts';
import { enrichBodyWithRemoteAttachment } from '../../server/geminiRoutes.ts';
import { getSafeHref, sanitizeHtml } from './formatters.ts';
import {
  TOOLS_CATALOG,
  TOOL_PILLARS,
  getLocalizedPillarText,
  getLocalizedToolText,
} from './toolsCatalog.ts';
import { SUPPORTED_SITE_LOCALES } from './i18n.ts';

function createMemoryStore(seed: Record<string, Record<string, unknown>>): LocalSqliteStore {
  const map = new Map<string, LocalDocRecord>();
  for (const [docPath, data] of Object.entries(seed)) {
    const parts = docPath.split('/');
    const docId = parts[parts.length - 1];
    const collectionPath = parts.slice(0, -1).join('/');
    map.set(docPath, {
      id: docId,
      path: docPath,
      collectionPath,
      data,
      updatedAt: '2026-01-01T00:00:00.000Z',
    });
  }
  return {
    getDoc(docPath: string) {
      return map.get(docPath) || null;
    },
  } as unknown as LocalSqliteStore;
}

const adminActor: DbActorContext = {
  authenticated: true,
  uid: 'uid-admin',
  email: 'admin@dmintegrachile.com',
  role: 'admin',
  status: 'ativo',
  clientId: null,
  isPrimaryAdmin: true,
};

const consultorActor: DbActorContext = {
  authenticated: true,
  uid: 'uid-consultor',
  email: 'consultor@dmintegrachile.com',
  role: 'consultor',
  status: 'ativo',
  clientId: null,
  isPrimaryAdmin: false,
};

const clientActor: DbActorContext = {
  authenticated: true,
  uid: 'uid-client-1',
  email: 'maria@cliente.test',
  role: 'cliente',
  status: 'ativo',
  clientId: 'cli-1',
  isPrimaryAdmin: false,
};

const anonActor: DbActorContext = {
  authenticated: false,
  uid: '',
  email: '',
  role: 'anon',
  status: 'anon',
  clientId: null,
  isPrimaryAdmin: false,
};

test('localDbAuthz restricts b2bProspects strictly to active admins', () => {
  const store = createMemoryStore({
    'b2bProspects/pros-1': { empresa: 'Corredora Sur', email: 'hola@sur.cl' },
  });

  assert.equal(canQueryCollection(anonActor, 'b2bProspects').allowed, false);
  assert.equal(canQueryCollection(clientActor, 'b2bProspects').allowed, false);
  assert.equal(canQueryCollection(consultorActor, 'b2bProspects').allowed, false);
  assert.equal(canQueryCollection(adminActor, 'b2bProspects').allowed, true);

  assert.equal(canReadDocument(store, consultorActor, 'b2bProspects/pros-1', { empresa: 'Corredora Sur' }).allowed, false);
  assert.equal(canReadDocument(store, adminActor, 'b2bProspects/pros-1', { empresa: 'Corredora Sur' }).allowed, true);

  assert.equal(canWriteDocument(store, consultorActor, 'set', 'b2bProspects/pros-2', { empresa: 'Test' }).allowed, false);
  assert.equal(canWriteDocument(store, clientActor, 'delete', 'b2bProspects/pros-1', undefined).allowed, false);
  assert.equal(canWriteDocument(store, adminActor, 'set', 'b2bProspects/pros-2', { empresa: 'Test' }).allowed, true);
});

test('localDbAuthz blocks self privilege, status, and foreign clientId tampering on users/{uid}', () => {
  const store = createMemoryStore({
    'users/uid-client-1': {
      role: 'cliente',
      status: 'ativo',
      clientId: 'cli-1',
      email: 'maria@cliente.test',
    },
    'users/uid-new': {
      role: 'cliente',
      status: 'ativo',
      clientId: '',
      email: 'novo@cliente.test',
    },
    'clients/cli-1': { userId: 'uid-client-1', email: 'maria@cliente.test' },
    'clients/cli-2': { userId: 'uid-client-2', email: 'outro@cliente.test' },
    'clients/cli-new': { userId: '', email: 'novo@cliente.test' },
  });

  // Tampering role, status, or clientId must be rejected
  assert.equal(
    canWriteDocument(store, clientActor, 'update', 'users/uid-client-1', { role: 'admin' }).allowed,
    false,
  );
  assert.equal(
    canWriteDocument(store, clientActor, 'update', 'users/uid-client-1', { status: 'inativo' }).allowed,
    false,
  );
  assert.equal(
    canWriteDocument(store, clientActor, 'update', 'users/uid-client-1', { clientId: 'cli-2' }).allowed,
    false,
  );

  // Legitimate profile update without changing role/status/clientId is allowed
  assert.equal(
    canWriteDocument(store, clientActor, 'update', 'users/uid-client-1', { nome: 'Maria Silva' }).allowed,
    true,
  );

  // Initial clientId link works ONLY when verified ownership matches email/uid
  const newActor: DbActorContext = {
    authenticated: true,
    uid: 'uid-new',
    email: 'novo@cliente.test',
    role: 'cliente',
    status: 'ativo',
    clientId: null,
    isPrimaryAdmin: false,
  };
  assert.equal(
    canWriteDocument(store, newActor, 'update', 'users/uid-new', { clientId: 'cli-2' }).allowed,
    false,
  );
  assert.equal(
    canWriteDocument(store, newActor, 'update', 'users/uid-new', { clientId: 'cli-new' }).allowed,
    true,
  );
});

test('getSafeHref blocks unsafe schemes and allows safe web, upload, and data document URLs', () => {
  assert.equal(getSafeHref('javascript:alert(1)'), null);
  assert.equal(getSafeHref('  JaVa\tScRiPt:alert(1)  '), null);
  assert.equal(getSafeHref('vbscript:msgbox(1)'), null);
  assert.equal(getSafeHref('file:///etc/passwd'), null);
  assert.equal(getSafeHref('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(getSafeHref('data:text/html,<script>alert(1)</script>', { allowSafeDataUrl: true }), null);
  assert.equal(getSafeHref('/uploads/../secrets.env'), null);

  assert.equal(getSafeHref('https://serviciomigraciones.cl/tramites'), 'https://serviciomigraciones.cl/tramites');
  assert.equal(getSafeHref('instagram.com/dmintegrachile'), 'https://instagram.com/dmintegrachile');
  assert.equal(getSafeHref('/uploads/contrato-123.pdf'), '/uploads/contrato-123.pdf');
  assert.equal(getSafeHref('mailto:contato@dmintegrachile.com'), null);
  assert.equal(
    getSafeHref('mailto:contato@dmintegrachile.com', { allowMailto: true }),
    'mailto:contato@dmintegrachile.com',
  );
  assert.equal(
    getSafeHref('data:application/pdf;base64,JVBERi0xLjQ=', { allowSafeDataUrl: true }),
    'data:application/pdf;base64,JVBERi0xLjQ=',
  );
  assert.equal(getSafeHref('data:application/pdf;base64,JVBERi0xLjQ='), null);

  const cleaned = sanitizeHtml('<p>Seguro</p><img src=x onerror="alert(1)"><a href="javascript:evil()">x</a>');
  assert.ok(!cleaned.includes('onerror'));
  assert.ok(!cleaned.includes('javascript:'));
});

test('enrichBodyWithRemoteAttachment rejects non-allowlisted hosts and unsafe redirect targets', async () => {
  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;

  try {
    globalThis.fetch = (async () => {
      fetchCalls += 1;
      return new Response(null, {
        status: 302,
        headers: { location: 'http://169.254.169.254/latest/meta-data/' },
      });
    }) as typeof globalThis.fetch;

    // 1. Direct non-allowlisted host never calls fetch
    const blockedHostBody = await enrichBodyWithRemoteAttachment({
      arquivoUrl: 'https://evil.example/document.pdf',
    });
    assert.equal(fetchCalls, 0);
    assert.equal(blockedHostBody.fileBase64, undefined);

    // 2. Allowlisted host redirecting to non-allowlisted IP aborts after 1 call without following redirect
    const redirectBlockedBody = await enrichBodyWithRemoteAttachment({
      arquivoUrl: 'https://firebasestorage.googleapis.com/v0/b/test/o/doc.pdf?alt=media',
    });
    assert.equal(fetchCalls, 1);
    assert.equal(redirectBlockedBody.fileBase64, undefined);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('toolsCatalog provides complete 5-language labels and descriptions for all pillars and tools', () => {
  for (const locale of SUPPORTED_SITE_LOCALES) {
    for (const pillar of TOOL_PILLARS) {
      const text = getLocalizedPillarText(pillar, locale);
      assert.ok(text.label.trim().length > 3, `Missing pillar label for ${pillar.id} in ${locale}`);
      assert.ok(text.summary.trim().length > 10, `Missing pillar summary for ${pillar.id} in ${locale}`);
    }
    for (const tool of TOOLS_CATALOG) {
      const text = getLocalizedToolText(tool, locale);
      assert.ok(text.label.trim().length > 3, `Missing tool label for ${tool.id} in ${locale}`);
      assert.ok(text.shortDesc.trim().length > 8, `Missing tool desc for ${tool.id} in ${locale}`);
    }
  }
});
