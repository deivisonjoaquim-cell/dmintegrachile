import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildClientLinkAttemptKey,
  evaluateClientNotificationSnapshot,
  hasAuthPermissionDelta,
  isActiveStaffProfile,
  isStaffRole,
  resolveSafePortalStage,
  resolveUserProfileFromFirestoreData,
  selectPrimaryClientCase,
  shouldAttemptClientAutoLink,
  shouldShowBlockingPortalSyncLoading,
  shouldWriteUserClientLinkDoc,
} from './authSyncState';

test('resolveUserProfileFromFirestoreData auto-provisions admin and cliente profiles on first login', () => {
  const adminRes = resolveUserProfileFromFirestoreData({
    uid: 'uid_admin',
    email: 'Admin@Example.com ',
    displayName: 'Deivison',
    photoURL: 'https://example.com/p.jpg',
    isAdminEmail: true,
    existingData: null,
    nowIso: '2026-11-27T11:00:00.000Z',
  });
  assert.equal(adminRes.needsCreate, true);
  assert.equal(adminRes.profile.role, 'admin');
  assert.equal(adminRes.profile.status, 'ativo');
  assert.equal(adminRes.profile.email, 'admin@example.com');

  const clientRes = resolveUserProfileFromFirestoreData({
    uid: 'uid_client',
    email: 'cliente@example.com',
    isAdminEmail: false,
    existingData: null,
    nowIso: '2026-11-27T11:00:00.000Z',
  });
  assert.equal(clientRes.needsCreate, true);
  assert.equal(clientRes.profile.role, 'cliente');
  assert.equal(clientRes.profile.status, 'pendente');
});

test('resolveUserProfileFromFirestoreData automatically repairs downgraded admin records on login', () => {
  const repaired = resolveUserProfileFromFirestoreData({
    uid: 'uid_admin',
    email: 'deivisonjoaquim@gmail.com',
    displayName: 'Deivison',
    isAdminEmail: true,
    existingData: {
      email: 'deivisonjoaquim@gmail.com',
      role: 'cliente',
      status: 'pendente',
    },
    nowIso: '2026-11-27T11:00:00.000Z',
  });
  assert.equal(repaired.needsCreate, false);
  assert.equal(repaired.needsAdminRepair, true);
  assert.equal(repaired.profile.role, 'admin');
  assert.equal(repaired.profile.status, 'ativo');
  assert.equal(repaired.profile.uid, 'uid_admin');
});

test('hasAuthPermissionDelta detects role, status, and clientId changes for realtime auto-sync', () => {
  const current = { role: 'cliente' as const, status: 'pendente' as const, clientId: undefined };
  assert.equal(hasAuthPermissionDelta(current, { role: 'cliente', status: 'pendente' }), false);
  assert.equal(hasAuthPermissionDelta(current, { status: 'ativo', clientId: 'cli_123' }), true);
  assert.equal(hasAuthPermissionDelta(current, { role: 'consultor', status: 'ativo' }), true);
  assert.equal(isStaffRole('consultor'), true);
  assert.equal(isStaffRole('cliente'), false);
  assert.equal(isActiveStaffProfile({ role: 'admin', status: 'ativo' }), true);
  assert.equal(isActiveStaffProfile({ role: 'admin', status: 'inativo' }), false);
});

test('shouldAttemptClientAutoLink prevents infinite retry loops for the same uid/client/release state', () => {
  const attempted = new Set<string>();
  const userProfile = { uid: 'uid_cli_1', role: 'cliente' as const, status: 'pendente' as const, clientId: undefined };
  const client = { id: 'cli_99', portalLiberado: true, arquivado: false, userId: '' };

  const first = shouldAttemptClientAutoLink({ userProfile, client, attemptedKeys: attempted });
  assert.equal(first.shouldAttempt, true);
  assert.equal(first.key, buildClientLinkAttemptKey({ uid: 'uid_cli_1', clientId: 'cli_99', portalLiberado: true }));

  attempted.add(first.key!);
  const second = shouldAttemptClientAutoLink({ userProfile, client, attemptedKeys: attempted });
  assert.equal(second.shouldAttempt, false);

  // Already linked and active -> never needs another commit
  const alreadyLinked = shouldAttemptClientAutoLink({
    userProfile: { uid: 'uid_cli_1', role: 'cliente', status: 'ativo', clientId: 'cli_99' },
    client: { id: 'cli_99', portalLiberado: true, arquivado: false, userId: 'uid_cli_1' },
    attemptedKeys: new Set(),
  });
  assert.equal(alreadyLinked.shouldAttempt, false);
});

test('resolveSafePortalStage never traps client in infinite loading when link attempt is exhausted', () => {
  // While still linking -> loading
  assert.equal(
    resolveSafePortalStage({
      authLoading: false,
      portalAccessLoading: false,
      userProfile: { role: 'cliente', status: 'pendente', clientId: undefined },
      portalAccessKind: 'active_paid',
      portalAccessClientId: 'cli_99',
      linkAttemptExhausted: false,
    }),
    'loading',
  );

  // If link attempt was exhausted without updating clientId -> safely resolves to pendente instead of infinite loading
  assert.equal(
    resolveSafePortalStage({
      authLoading: false,
      portalAccessLoading: false,
      userProfile: { role: 'cliente', status: 'pendente', clientId: undefined },
      portalAccessKind: 'active_paid',
      portalAccessClientId: 'cli_99',
      linkAttemptExhausted: true,
    }),
    'pendente',
  );

  // Once clientId matches -> contratado
  assert.equal(
    resolveSafePortalStage({
      authLoading: false,
      portalAccessLoading: false,
      userProfile: { role: 'cliente', status: 'ativo', clientId: 'cli_99' },
      portalAccessKind: 'active_paid',
      portalAccessClientId: 'cli_99',
      linkAttemptExhausted: false,
    }),
    'contratado',
  );
});

test('hasAuthPermissionDelta ignores undefined vs empty string clientId to prevent re-sync loops', () => {
  assert.equal(
    hasAuthPermissionDelta(
      { role: 'cliente', status: 'pendente', clientId: undefined },
      { role: 'cliente', status: 'pendente', clientId: '' },
    ),
    false,
  );
  assert.equal(
    hasAuthPermissionDelta(
      { role: 'cliente', status: 'ativo', clientId: 'cli_1' },
      { role: 'cliente', status: 'ativo', clientId: ' cli_1 ' },
    ),
    false,
  );
  assert.equal(
    hasAuthPermissionDelta(
      { role: 'cliente', status: 'ativo', clientId: 'cli_1' },
      { role: 'cliente', status: 'ativo', clientId: 'cli_2' },
    ),
    true,
  );
});

test('shouldShowBlockingPortalSyncLoading only blocks initial unsynced load for a UID', () => {
  assert.equal(
    shouldShowBlockingPortalSyncLoading({ uid: 'uid_1', lastSyncedUid: null, silent: false }),
    true,
  );
  // Once synced for the same UID, background re-sync must NEVER flash blocking loading
  assert.equal(
    shouldShowBlockingPortalSyncLoading({ uid: 'uid_1', lastSyncedUid: 'uid_1', silent: false }),
    false,
  );
  // Explicit silent mode never blocks even on first load
  assert.equal(
    shouldShowBlockingPortalSyncLoading({ uid: 'uid_2', lastSyncedUid: null, silent: true }),
    false,
  );
  // Switching to a different UID allows initial blocking load when not silent
  assert.equal(
    shouldShowBlockingPortalSyncLoading({ uid: 'uid_2', lastSyncedUid: 'uid_1', silent: false }),
    true,
  );
});

test('shouldWriteUserClientLinkDoc skips redundant Firestore writes when user doc already matches', () => {
  assert.equal(
    shouldWriteUserClientLinkDoc({ hasPersistedUserDoc: true, needsUserDocUpdate: false }),
    false,
  );
  assert.equal(
    shouldWriteUserClientLinkDoc({ hasPersistedUserDoc: false, needsUserDocUpdate: false }),
    true,
  );
  assert.equal(
    shouldWriteUserClientLinkDoc({ hasPersistedUserDoc: true, needsUserDocUpdate: true }),
    true,
  );
});

test('evaluateClientNotificationSnapshot prevents cache-to-server refresh storms while catching fresh updates', () => {
  const sessionStart = Date.parse('2026-12-14T10:00:00.000Z');
  const seenIds = new Set<string>();

  // 1) Initial empty cache snapshot must NOT mark initialLoaded so server snapshot won't look like new alerts
  const step1 = evaluateClientNotificationSnapshot({
    items: [],
    fromCache: true,
    initialLoaded: false,
    seenIds,
    sessionStartedAtMs: sessionStart,
    lastRefreshAtMs: 0,
    nowMs: sessionStart + 100,
  });
  assert.equal(step1.nextInitialLoaded, false);
  assert.equal(step1.shouldRefreshPortal, false);

  // 2) Initial server snapshot with historical unread notification seeds seenIds without triggering refresh
  const step2 = evaluateClientNotificationSnapshot({
    items: [{ id: 'n_old', lida: false, createdAt: '2026-12-10T08:00:00.000Z' }],
    fromCache: false,
    initialLoaded: step1.nextInitialLoaded,
    seenIds,
    sessionStartedAtMs: sessionStart,
    lastRefreshAtMs: 0,
    nowMs: sessionStart + 500,
  });
  assert.equal(step2.nextInitialLoaded, true);
  assert.equal(step2.shouldRefreshPortal, false);
  seenIds.add('n_old');

  // 3) Later arrival of another stale historical notification does not trigger refresh
  const step3 = evaluateClientNotificationSnapshot({
    items: [
      { id: 'n_old', lida: false, createdAt: '2026-12-10T08:00:00.000Z' },
      { id: 'n_stale', lida: false, createdAt: '2026-12-13T10:00:00.000Z' },
    ],
    fromCache: false,
    initialLoaded: step2.nextInitialLoaded,
    seenIds,
    sessionStartedAtMs: sessionStart,
    lastRefreshAtMs: 0,
    nowMs: sessionStart + 2000,
  });
  assert.equal(step3.shouldRefreshPortal, false);
  seenIds.add('n_stale');

  // 4) Genuine fresh notification triggers a silent refresh
  const step4 = evaluateClientNotificationSnapshot({
    items: [
      { id: 'n_old', lida: false, createdAt: '2026-12-10T08:00:00.000Z' },
      { id: 'n_fresh_1', lida: false, createdAt: '2026-12-14T10:00:05.000Z' },
    ],
    fromCache: false,
    initialLoaded: step3.nextInitialLoaded,
    seenIds,
    sessionStartedAtMs: sessionStart,
    lastRefreshAtMs: 0,
    nowMs: sessionStart + 6000,
  });
  assert.equal(step4.shouldRefreshPortal, true);
  assert.equal(step4.freshUnreadIds.length, 1);
  step4.freshUnreadIds.forEach((id) => seenIds.add(id));

  // 5) Burst notification 1s later is throttled
  const step5 = evaluateClientNotificationSnapshot({
    items: [
      { id: 'n_fresh_1', lida: false, createdAt: '2026-12-14T10:00:05.000Z' },
      { id: 'n_fresh_2', lida: false, createdAt: '2026-12-14T10:00:06.000Z' },
    ],
    fromCache: false,
    initialLoaded: true,
    seenIds,
    sessionStartedAtMs: sessionStart,
    lastRefreshAtMs: sessionStart + 6000,
    nowMs: sessionStart + 7000,
  });
  assert.equal(step5.shouldRefreshPortal, false);
});

test('selectPrimaryClientCase prefers the case with documents over an empty case', () => {
  const cases = [
    { id: 'case_empty', updatedAt: '2026-12-14T12:00:00.000Z', createdAt: '2026-12-14T12:00:00.000Z' },
    { id: 'case_with_docs', updatedAt: '2026-12-10T12:00:00.000Z', createdAt: '2026-12-10T12:00:00.000Z' },
  ];
  const docs = [{ caseId: 'case_with_docs' }, { caseId: 'case_with_docs' }];
  const picked = selectPrimaryClientCase(cases, docs);
  assert.equal(picked?.id, 'case_with_docs');
  assert.equal(selectPrimaryClientCase([], []), null);
});
