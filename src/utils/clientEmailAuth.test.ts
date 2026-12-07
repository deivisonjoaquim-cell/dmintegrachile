import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildClientPortalInviteMessage,
  classifyClientEmailProvider,
  describeClientPortalLinkState,
  evaluatePasswordStrength,
  isEmailVerificationPending,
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

test('shouldRequireEmailVerification never hard-blocks non-Gmail accounts while isEmailVerificationPending tracks optional state', () => {
  assert.equal(shouldRequireEmailVerification(null), false);
  assert.equal(shouldRequireEmailVerification({ emailVerified: false }), false);
  assert.equal(shouldRequireEmailVerification({ emailVerified: true }), false);
  assert.equal(shouldRequireEmailVerification({ emailVerified: false }, true), false);

  assert.equal(isEmailVerificationPending(null), false);
  assert.equal(isEmailVerificationPending({ emailVerified: false }), true);
  assert.equal(isEmailVerificationPending({ emailVerified: true }), false);
  assert.equal(isEmailVerificationPending({ emailVerified: false }, true), false);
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

test('classifyClientEmailProvider distinguishes Gmail from Outlook, iCloud, and corporate domains', () => {
  const gmail = classifyClientEmailProvider('  Maria@GMAIL.com ');
  assert.equal(gmail.isValid, true);
  assert.equal(gmail.isGoogleDomain, true);
  assert.equal(gmail.shortTag, 'Gmail');

  const outlook = classifyClientEmailProvider('carlos@hotmail.com');
  assert.equal(outlook.isValid, true);
  assert.equal(outlook.isGoogleDomain, false);
  assert.equal(outlook.providerLabel, 'Outlook / Hotmail');
  assert.equal(outlook.shortTag, 'Sem Gmail · Senha');

  const icloud = classifyClientEmailProvider('ana@icloud.com');
  assert.equal(icloud.isGoogleDomain, false);
  assert.equal(icloud.providerLabel, 'Apple iCloud');

  const corp = classifyClientEmailProvider('contato@minhaempresa.cl');
  assert.equal(corp.isGoogleDomain, false);
  assert.match(corp.providerLabel, /minhaempresa\.cl/);

  const invalid = classifyClientEmailProvider('');
  assert.equal(invalid.isValid, false);
});

test('describeClientPortalLinkState reports accurate status for Gmail and non-Gmail clients', () => {
  const unlinkedOutlook = describeClientPortalLinkState({ email: 'joao@outlook.com', userId: '' });
  assert.equal(unlinkedOutlook.isNonGoogle, true);
  assert.equal(unlinkedOutlook.isLinked, false);
  assert.match(unlinkedOutlook.statusText, /cria senha/i);

  const linkedOutlook = describeClientPortalLinkState({ email: 'joao@outlook.com', userId: 'uid_123' });
  assert.equal(linkedOutlook.isLinked, true);
  assert.match(linkedOutlook.statusText, /e-mail e senha/i);

  const unlinkedGmail = describeClientPortalLinkState({ email: 'maria@gmail.com' });
  assert.equal(unlinkedGmail.isNonGoogle, false);
  assert.match(unlinkedGmail.statusText, /Google ou senha/i);
});

test('buildClientPortalInviteMessage generates step-by-step immediate password signup instructions for non-Gmail clients', () => {
  const nonGmailMsg = buildClientPortalInviteMessage({
    clientName: 'Carlos Mendes',
    clientEmail: 'CARLOS@HOTMAIL.COM',
    modalityName: 'Consultoria Completa',
    portalUrl: 'https://integrachile.app/acompanhar',
  });
  assert.match(nonGmailMsg, /não é Gmail/i);
  assert.match(nonGmailMsg, /Criar cadastro/);
  assert.match(nonGmailMsg, /carlos@hotmail\.com/);
  assert.match(nonGmailMsg, /acesso é imediato/i);

  const gmailMsg = buildClientPortalInviteMessage({
    clientName: 'Maria Souza',
    clientEmail: 'maria@gmail.com',
    modalityName: 'Consultoria Orientativa',
    portalUrl: 'https://integrachile.app/acompanhar',
  });
  assert.match(gmailMsg, /Google ou criando sua senha/i);
  assert.match(gmailMsg, /maria@gmail\.com/);
});
