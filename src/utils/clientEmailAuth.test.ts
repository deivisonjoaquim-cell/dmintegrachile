import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluatePasswordStrength,
  mapFirebaseEmailAuthErrorPT,
  shouldRequireEmailVerification,
  validateClientLoginInput,
  validateClientSignupInput,
  validatePasswordResetEmail,
} from './clientEmailAuth';

test('validateClientSignupInput normalizes valid registration data', () => {
  const res = validateClientSignupInput({
    nome: '  Ana   Carolina Silva  ',
    email: '  Ana.Silva@Exemplo.COM ',
    password: 'Senha123!',
    confirmPassword: 'Senha123!',
    lgpdAceito: true,
  });

  assert.equal(res.valid, true);
  assert.deepEqual(res.normalized, {
    nome: 'Ana Carolina Silva',
    email: 'ana.silva@exemplo.com',
    password: 'Senha123!',
  });
});

test('validateClientSignupInput rejects short name, invalid email, mismatched password, and missing LGPD', () => {
  assert.equal(
    validateClientSignupInput({
      nome: 'A',
      email: 'ana@exemplo.com',
      password: 'password1',
      confirmPassword: 'password1',
      lgpdAceito: true,
    }).valid,
    false,
  );

  assert.equal(
    validateClientSignupInput({
      nome: 'Ana Silva',
      email: 'nao-e-email',
      password: 'password1',
      confirmPassword: 'password1',
      lgpdAceito: true,
    }).valid,
    false,
  );

  assert.equal(
    validateClientSignupInput({
      nome: 'Ana Silva',
      email: 'ana@exemplo.com',
      password: 'password1',
      confirmPassword: 'password2',
      lgpdAceito: true,
    }).valid,
    false,
  );

  assert.equal(
    validateClientSignupInput({
      nome: 'Ana Silva',
      email: 'ana@exemplo.com',
      password: 'password1',
      confirmPassword: 'password1',
      lgpdAceito: false,
    }).valid,
    false,
  );
});

test('validateClientLoginInput and validatePasswordResetEmail validate cleanly', () => {
  const loginOk = validateClientLoginInput({ email: 'USER@TEST.COM', password: 'secret' });
  assert.equal(loginOk.valid, true);
  assert.equal(loginOk.normalized?.email, 'user@test.com');

  const loginMissingPass = validateClientLoginInput({ email: 'user@test.com', password: '' });
  assert.equal(loginMissingPass.valid, false);

  const resetOk = validatePasswordResetEmail('  Cliente@Dominio.com.br ');
  assert.equal(resetOk.valid, true);
  assert.equal(resetOk.normalized?.email, 'cliente@dominio.com.br');

  assert.equal(validatePasswordResetEmail('invalido').valid, false);
});

test('evaluatePasswordStrength scores short vs strong passwords accurately', () => {
  assert.equal(evaluatePasswordStrength('12345').meetsMinimum, false);
  assert.equal(evaluatePasswordStrength('abcdef').meetsMinimum, true);
  assert.equal(evaluatePasswordStrength('Chile2026!').score, 4);
});

test('shouldRequireEmailVerification enforces verification only for unverified non-E2E users', () => {
  assert.equal(shouldRequireEmailVerification(null), false);
  assert.equal(shouldRequireEmailVerification({ emailVerified: false }), true);
  assert.equal(shouldRequireEmailVerification({ emailVerified: true }), false);
  assert.equal(shouldRequireEmailVerification({ emailVerified: false }, true), false);
});

test('mapFirebaseEmailAuthErrorPT maps common Firebase error codes to helpful Portuguese messages', () => {
  assert.match(
    mapFirebaseEmailAuthErrorPT({ code: 'auth/email-already-in-use' }, 'signup'),
    /já possui cadastro/i,
  );
  assert.match(
    mapFirebaseEmailAuthErrorPT({ code: 'auth/invalid-credential' }, 'login'),
    /incorretos/i,
  );
  assert.match(
    mapFirebaseEmailAuthErrorPT({ code: 'auth/operation-not-allowed' }, 'signup'),
    /E-mail\/senha/i,
  );
  assert.match(
    mapFirebaseEmailAuthErrorPT({ code: 'auth/too-many-requests' }, 'verify'),
    /Muitas tentativas/i,
  );
});
