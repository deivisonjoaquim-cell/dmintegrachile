import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canQueryCollection,
  canReadDocument,
  canWriteDocument,
  type DbActorContext,
} from '../../server/localDbAuthz.ts';
import {
  applyMergePatch,
  getFieldByPath,
  type LocalDocRecord,
  type LocalSqliteStore,
} from '../../server/localSqliteDb.ts';
import {
  plainTextToExecutiveHtml,
  sendB2BProposalEmail,
} from '../../server/b2bProspectionService.ts';
import { enrichBodyWithRemoteAttachment } from '../../server/geminiRoutes.ts';
import {
  EXPLAINER_CATEGORY_META,
  getLocalizedExplainerCategoryLabel,
  type ExplainerVideoCategory,
} from './explainerVideos.ts';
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

test('plainTextToExecutiveHtml keeps trailing sentence punctuation outside links and escapes HTML', () => {
  const html = plainTextToExecutiveHtml(
    'Visite https://dmintegrachile.com/parceiros. Veja também (https://serviciomigraciones.cl/tramites)! <script>alert(1)</script>',
  );
  assert.ok(
    html.includes('href="https://dmintegrachile.com/parceiros"'),
    'Trailing period must not be captured in href',
  );
  assert.ok(
    html.includes('https://dmintegrachile.com/parceiros</a>.'),
    'Trailing period must remain right after the closing anchor tag',
  );
  assert.ok(
    html.includes('href="https://serviciomigraciones.cl/tramites"'),
    'Trailing parenthesis and exclamation mark must not be captured in href',
  );
  assert.ok(!html.includes('<script>'), 'Raw HTML tags must be escaped');
});

test('sendB2BProposalEmail strips line breaks from subject and handles provider timeouts cleanly', async () => {
  const captured: { payload: Record<string, unknown> | null } = { payload: null };
  const mockFetch = (async (_input: string | URL | Request, init?: RequestInit) => {
    captured.payload = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
    return new Response(JSON.stringify({ id: 'resend_ok_123' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  const result = await sendB2BProposalEmail({
    to: 'contacto@corredoraaustral.cl',
    subject: 'Alianza B2B\r\nBcc: intruder@corredoraaustral.cl',
    body: 'Estimado equipo, nos gustaría proponer una alianza estratégica Brasil-Chile.',
    uploadDir: '/tmp',
    attachPinnedPdf: false,
    env: { RESEND_API_KEY: 're_test_key' },
    fetchFn: mockFetch,
  });

  assert.equal(result.ok, true);
  assert.equal(result.transport, 'resend');
  const sentSubject = String(captured.payload?.subject || '');
  assert.equal(sentSubject, 'Alianza B2B Bcc: intruder@corredoraaustral.cl');
  assert.ok(!sentSubject.includes('\n'));
  assert.ok(!sentSubject.includes('\r'));

  // Simulate AbortError timeout from Resend provider
  const timeoutFetch = (async () => {
    const abortErr = new Error('The operation was aborted');
    abortErr.name = 'AbortError';
    throw abortErr;
  }) as typeof fetch;

  await assert.rejects(
    () =>
      sendB2BProposalEmail({
        to: 'contacto@corredoraaustral.cl',
        subject: 'Alianza B2B Chile',
        body: 'Estimado equipo, nos gustaría proponer una alianza estratégica Brasil-Chile.',
        uploadDir: '/tmp',
        attachPinnedPdf: false,
        env: { RESEND_API_KEY: 're_test_key' },
        fetchFn: timeoutFetch,
      }),
    /Tempo limite excedido ao conectar com a Resend API/,
  );
});

test('localSqliteDb strips dangerous prototype keys on replace writes and ignores inherited properties on queries', () => {
  const payload = JSON.parse(
    '{"nome":"Cliente","__proto__":{"polluted":true},"constructor":{"bad":1},"nested":{"prototype":{"x":1},"ok":42}}',
  ) as Record<string, unknown>;

  const replaced = applyMergePatch(null, payload, 'replace', '2026-01-01T00:00:00.000Z');
  assert.equal(replaced.nome, 'Cliente');
  assert.equal(Object.prototype.hasOwnProperty.call(replaced, '__proto__'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(replaced, 'constructor'), false);
  const nested = replaced.nested as Record<string, unknown>;
  assert.equal(nested.ok, 42);
  assert.equal(Object.prototype.hasOwnProperty.call(nested, 'prototype'), false);

  assert.equal(getFieldByPath(replaced, 'doc-1', 'toString'), undefined);
  assert.equal(getFieldByPath(replaced, 'doc-1', 'constructor'), undefined);
  assert.equal(getFieldByPath(replaced, 'doc-1', '__proto__'), undefined);
  assert.equal(getFieldByPath(replaced, 'doc-1', 'nested.toString'), undefined);
  assert.equal(getFieldByPath(replaced, 'doc-1', 'nested.ok'), 42);
});

test('explainerVideos provides non-empty localized category labels across all 5 locales', () => {
  const categories = Object.keys(EXPLAINER_CATEGORY_META) as ExplainerVideoCategory[];
  for (const locale of SUPPORTED_SITE_LOCALES) {
    for (const cat of categories) {
      const label = getLocalizedExplainerCategoryLabel(cat, locale);
      assert.ok(label.trim().length > 2, `Missing explainer category label for ${cat} in ${locale}`);
    }
  }
});
