import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  BOOTSTRAP_ADMIN_UID,
  BOOTSTRAP_TOKEN_PREFIX,
  createBootstrapAdminAuthService,
} from './bootstrapAdminAuth.ts';

test('bootstrapAdminAuth — first-run claim hashes with scrypt, locks after claim, and issues verifiable Bearer token', () => {
  let now = 1_700_000_000_000;
  const svc = createBootstrapAdminAuthService({
    getEnvPasscode: () => '',
    isSupabaseConfigured: () => false,
    nowFn: () => now,
    tokenTtlMs: 60_000,
  });

  const initial = svc.getStatus();
  assert.equal(initial.canClaimFirstRun, true);
  assert.equal(initial.canLoginWithPasscode, false);

  // Rejects short password & mismatch
  const shortRes = svc.claimFirstRunPassword({ password: '1234567', confirmPassword: '1234567' });
  assert.equal(shortRes.ok, false);
  if (!shortRes.ok) assert.equal(shortRes.statusCode, 400);

  const mismatchRes = svc.claimFirstRunPassword({
    password: 'StrongPassword#2026',
    confirmPassword: 'OtherPassword#2026',
  });
  assert.equal(mismatchRes.ok, false);
  if (!mismatchRes.ok) assert.equal(mismatchRes.statusCode, 400);

  // First-run claim succeeds
  const claimRes = svc.claimFirstRunPassword({
    password: 'StrongPassword#2026',
    confirmPassword: 'StrongPassword#2026',
  });
  assert.equal(claimRes.ok, true);
  if (!claimRes.ok) throw new Error('expected claim success');
  assert.ok(claimRes.session.token.startsWith(BOOTSTRAP_TOKEN_PREFIX));
  assert.equal(claimRes.session.user.email, BOOTSTRAP_ADMIN_EMAIL);

  // Second claim is locked (409)
  const secondClaim = svc.claimFirstRunPassword({
    password: 'AnotherPassword#2026',
    confirmPassword: 'AnotherPassword#2026',
  });
  assert.equal(secondClaim.ok, false);
  if (!secondClaim.ok) assert.equal(secondClaim.statusCode, 409);

  // Status flips from claim to login
  const afterClaim = svc.getStatus();
  assert.equal(afterClaim.canClaimFirstRun, false);
  assert.equal(afterClaim.canLoginWithPasscode, true);

  // Token verification succeeds, tampered fails, revoked fails, expired fails
  const verified = svc.verifyBearerToken(claimRes.session.token);
  assert.ok(verified);
  assert.equal(verified?.uid, BOOTSTRAP_ADMIN_UID);
  assert.equal(verified?.email, BOOTSTRAP_ADMIN_EMAIL);

  assert.equal(svc.verifyBearerToken(`${claimRes.session.token}x`), null);

  svc.revokeBearerToken(claimRes.session.token);
  assert.equal(svc.verifyBearerToken(claimRes.session.token), null);

  // Login rejects wrong password and accepts claimed password
  const badLogin = svc.loginWithPasscode({ password: 'WrongPassword#2026' });
  assert.equal(badLogin.ok, false);
  if (!badLogin.ok) assert.equal(badLogin.statusCode, 401);

  const goodLogin = svc.loginWithPasscode({ password: 'StrongPassword#2026' });
  assert.equal(goodLogin.ok, true);
  if (!goodLogin.ok) throw new Error('expected login success');
  assert.ok(svc.verifyBearerToken(goodLogin.session.token));

  // Expiration enforced
  now += 61_000;
  assert.equal(svc.verifyBearerToken(goodLogin.session.token), null);
});

test('bootstrapAdminAuth — env passcode always overrides claimed fallback and locks claim', () => {
  let envPasscode = '';
  const svc = createBootstrapAdminAuthService({
    getEnvPasscode: () => envPasscode,
    isSupabaseConfigured: () => false,
  });

  const claimed = svc.claimFirstRunPassword({
    password: 'ClaimedPassword#1',
    confirmPassword: 'ClaimedPassword#1',
  });
  assert.equal(claimed.ok, true);

  // Configure env passcode -> overrides claimed password immediately
  envPasscode = 'EnvOverrideSecret#99';
  assert.equal(svc.getStatus().passcodeConfigured, true);
  assert.equal(svc.getStatus().canClaimFirstRun, false);

  const oldPwdLogin = svc.loginWithPasscode({ password: 'ClaimedPassword#1' });
  assert.equal(oldPwdLogin.ok, false);

  const envPwdLogin = svc.loginWithPasscode({ password: 'EnvOverrideSecret#99' });
  assert.equal(envPwdLogin.ok, true);
});

test('bootstrapAdminAuth — blocks first-run claim when Supabase is already configured', () => {
  const svc = createBootstrapAdminAuthService({
    getEnvPasscode: () => '',
    isSupabaseConfigured: () => true,
  });

  const status = svc.getStatus();
  assert.equal(status.canClaimFirstRun, false);
  assert.equal(status.canLoginWithPasscode, false);

  const res = svc.claimFirstRunPassword({
    password: 'ShouldBeBlocked#1',
    confirmPassword: 'ShouldBeBlocked#1',
  });
  assert.equal(res.ok, false);
  if (!res.ok) assert.equal(res.statusCode, 403);
});
